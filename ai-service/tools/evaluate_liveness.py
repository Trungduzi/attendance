"""Evaluate the existing local passive liveness model on labelled camera images.

Run from ai-service: python tools/evaluate_liveness.py DATASET --output report.json
The dataset contains live/ and spoof/ directories; spoof may contain subdirectories.
Only aggregate counts and scores are exported, never images or filenames.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import math
import os
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from tools.evaluation_support import dataset_fingerprint, error_category, runtime_versions

IMAGE_SUFFIXES = {".jpg", ".jpeg", ".png", ".bmp", ".webp"}


def evaluate_files(files, infer, threshold):
    results = {label: {"total": 0, "accepted": 0, "rejected": 0, "unprocessed": 0,
                       "unprocessed_reasons": {}} for label in ("live", "spoof")}
    for label, path in files:
        row = results[label]
        row["total"] += 1
        try:
            score, winning_class = infer(path)
            if isinstance(score, bool) or not math.isfinite(score) or not 0 <= score <= 1:
                raise ValueError("Invalid score")
            if isinstance(winning_class, bool) or winning_class not in (0, 1, 2):
                raise ValueError("Invalid model class")
        except Exception as exc:
            row["unprocessed"] += 1
            reason = error_category(exc)
            row["unprocessed_reasons"][reason] = row["unprocessed_reasons"].get(reason, 0) + 1
            continue
        row["accepted" if winning_class == 1 and score >= threshold else "rejected"] += 1
    # Unprocessed samples are shown separately and are not silently treated as successes.
    for label, error_key in (("live", "rejected"), ("spoof", "accepted")):
        row = results[label]
        processed = row["accepted"] + row["rejected"]
        row["error_rate_processed"] = row[error_key] / processed if processed else None
    return results


def image_files(root):
    for label in ("live", "spoof"):
        folder = root / label
        if not folder.is_dir():
            raise ValueError(f"Missing dataset directory: {folder}")
        for path in sorted(folder.rglob("*")):
            if path.is_file() and path.suffix.lower() in IMAGE_SUFFIXES:
                yield label, path


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("dataset", type=Path)
    parser.add_argument("--threshold", type=float, default=0.5)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    if not 0 < args.threshold <= 1:
        parser.error("threshold must be in (0, 1]")
    try:
        files = list(image_files(args.dataset))
    except ValueError as exc:
        parser.error(str(exc))
    if not files or not all(any(label == expected for label, _ in files) for expected in ("live", "spoof")):
        parser.error("both live and spoof directories must contain images")
    from app import main as ai
    if not ai.MODEL_LOADED or ai.LIVENESS_MODEL is None:
        raise SystemExit("Face detection or liveness model is unavailable")

    def infer(path):
        # imdecode supports Unicode paths on Windows.
        image = ai.cv2.imdecode(ai.np.fromfile(path, dtype=ai.np.uint8), ai.cv2.IMREAD_COLOR)
        if image is None:
            raise ValueError("Invalid image")
        face = ai.exactly_one_face(image)
        return ai.liveness_score(image, face.bbox)

    # Identify the actual configured model without saving images or individual predictions.
    default_path = Path(__file__).resolve().parents[1] / "models" / "MiniFASNetV2.onnx"
    model_path = Path(os.getenv("LIVENESS_MODEL_PATH", str(default_path)))
    model_hash = hashlib.sha256(model_path.read_bytes()).hexdigest() if model_path.is_file() else None
    report = {"schema_version": 2, "method": "single_image_passive", "threshold": args.threshold, "model_sha256": model_hash,
              "dataset_sha256": dataset_fingerprint(files), "runtime": runtime_versions(),
              "results": evaluate_files(files, infer, args.threshold),
              "note": "Rates are descriptive for this dataset, not certification; unprocessed samples are separate."}
    args.output.write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Saved aggregate report: {args.output}")


if __name__ == "__main__":
    main()
