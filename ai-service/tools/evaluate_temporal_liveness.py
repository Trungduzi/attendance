"""Offline research evaluation of 8-frame liveness on labelled video clips.

Run from ai-service: python tools/evaluate_temporal_liveness.py DATASET --output report.json
DATASET contains live/ and spoof/ directories. No videos or filenames are exported.
"""
from __future__ import annotations
import argparse
import hashlib
import json
import math
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from tools.evaluation_support import (EvaluationInputError, dataset_fingerprint,
                                      error_category, runtime_versions)
VIDEO_SUFFIXES = {".mp4", ".mov", ".avi", ".webm", ".mkv"}
THRESHOLDS = {"deepfake": 0.6, "spoof": 0.6, "temporal": 0.8}


def video_files(root):
    for label in ("live", "spoof"):
        folder = root / label
        if not folder.is_dir():
            raise ValueError(f"Missing dataset directory: {folder}")
        for path in sorted(folder.rglob("*")):
            if path.is_file() and path.suffix.lower() in VIDEO_SUFFIXES:
                yield label, path


def evaluate(files, infer):
    rows = {key: {"total": 0, "accepted": 0, "rejected": 0, "unprocessed": 0,
                  "unprocessed_reasons": {}} for key in ("live", "spoof")}
    for label, path in files:
        row = rows[label]
        row["total"] += 1
        try:
            scores = infer(path)
            if any(isinstance(scores.get(k), bool) or not isinstance(scores.get(k), (int, float))
                   or not 0 <= scores[k] <= 1 for k in THRESHOLDS):
                raise ValueError("Invalid scores")
            flagged = any(scores[k] >= v for k, v in THRESHOLDS.items())
            row["rejected" if flagged else "accepted"] += 1
        except Exception as exc:
            row["unprocessed"] += 1
            reason = error_category(exc)
            row["unprocessed_reasons"][reason] = row["unprocessed_reasons"].get(reason, 0) + 1
    for label, key in (("live", "rejected"), ("spoof", "accepted")):
        row = rows[label]
        denominator = row["accepted"] + row["rejected"]
        row["error_rate_processed"] = row[key] / denominator if denominator else None
    return rows


def read_clip(path, cv2):
    cap = cv2.VideoCapture(str(path))
    try:
        if not cap.isOpened():
            raise EvaluationInputError("decode")
        fps = cap.get(cv2.CAP_PROP_FPS)
        count = cap.get(cv2.CAP_PROP_FRAME_COUNT)
        if not math.isfinite(fps) or not math.isfinite(count) or fps <= 0 or count < 2:
            raise EvaluationInputError("timing")
        # The final frame occurs before count / fps; never seek to EOF.
        last_frame_time = (count - 1) / fps
        if last_frame_time < 1.75:
            raise EvaluationInputError("timing")
        # Sample eight frames evenly from a central 1.75-second window.
        start = max(0.0, (last_frame_time - 1.75) / 2)
        result = []
        for i in range(8):
            if not cap.set(cv2.CAP_PROP_POS_MSEC, (start + i * 0.25) * 1000):
                raise EvaluationInputError("timing")
            ok, image = cap.read()
            if not ok or image is None:
                raise EvaluationInputError("decode")
            result.append(image)
        return result
    finally:
        cap.release()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("dataset", type=Path)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--public-manifest", action="store_true",
                        help="Require the exact pinned public sample set before evaluating")
    args = parser.parse_args()
    try:
        files = list(video_files(args.dataset))
    except ValueError as exc:
        parser.error(str(exc))
    if not all(any(label == expected for label, _ in files) for expected in ("live", "spoof")):
        parser.error("both live and spoof directories must contain videos")
    if args.public_manifest:
        from tools.prepare_public_videos import verify_dataset
        try:
            verify_dataset(args.dataset)
        except ValueError as exc:
            parser.error(str(exc))
    import cv2
    import insightface
    from app.temporal_liveness import TemporalLiveness, MODEL_PATH
    detector = insightface.app.FaceAnalysis(name="buffalo_l", allowed_modules=["detection"],
                                          providers=["CPUExecutionProvider"])
    detector.prepare(ctx_id=0, det_size=(640, 640))
    model = TemporalLiveness()

    def infer(path):
        frames = read_clip(path, cv2)
        faces = detector.get(frames[0])
        if len(faces) != 1:
            raise EvaluationInputError("face_count")
        return model.predict(frames, faces[0].bbox)

    report = {"schema_version": 2, "mode": "research_offline_only", "method": "8_frame_temporal_model",
              "thresholds": THRESHOLDS, "model_sha256": hashlib.sha256(MODEL_PATH.read_bytes()).hexdigest(),
              "dataset_sha256": dataset_fingerprint(files), "runtime": runtime_versions(),
              "sampling": {"frames": 8, "interval_seconds": 0.25, "window": "center_using_last_frame_time",
                           "face_crop": "first_frame_bbox_fixed_15_percent_margin"},
              "detector": {"name": "buffalo_l", "size": [640, 640], "provider": "CPUExecutionProvider"},
              "results": evaluate(files, infer),
              "note": "No certification or representative accuracy claim; unprocessed samples are separate."}
    args.output.write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n", encoding="utf8")
    print(f"Saved aggregate report: {args.output}")


if __name__ == "__main__":
    main()
