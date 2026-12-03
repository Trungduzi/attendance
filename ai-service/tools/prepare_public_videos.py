"""Fetch the pinned public smoke-test clips, keeping media outside the repository.

Usage: python tools/prepare_public_videos.py PATH_OUTSIDE_REPOSITORY
Existing files are checked and never overwritten. Source terms are in the manifest.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path
import sys
import tempfile
from urllib.request import urlopen

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from tools.evaluation_support import sha256_file

MANIFEST_PATH = Path(__file__).with_name("public_video_manifest.json")


def manifest():
    return json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))


def verify_sample(path, sample):
    if not path.is_file() or path.stat().st_size != sample["bytes"] or sha256_file(path) != sample["sha256"]:
        raise ValueError("Public sample missing or checksum mismatch; the dataset was not evaluated")


def verify_dataset(root):
    from tools.evaluate_temporal_liveness import video_files
    root = Path(root).resolve()
    samples = manifest()["samples"]
    expected = {root / sample["path"] for sample in samples}
    actual = {path.resolve() for _, path in video_files(root)}
    if expected != actual:
        raise ValueError("Public dataset file set differs from the pinned manifest")
    for sample in samples:
        verify_sample(root / sample["path"], sample)


def prepare(root):
    root = Path(root).resolve()
    repository = Path(__file__).resolve().parents[2]
    if root == repository or repository in root.parents:
        raise ValueError("Use a dataset folder outside the repository to keep face videos out of Git")
    samples = manifest()["samples"]
    for index, sample in enumerate(samples, start=1):
        destination = root / sample["path"]
        if destination.exists():
            verify_sample(destination, sample)
            print(f"Verified {index}/{len(samples)}")
            continue
        destination.parent.mkdir(parents=True, exist_ok=True)
        # Temporary file stays beside the destination for atomic creation without overwrite.
        with tempfile.TemporaryDirectory(prefix=".download-", dir=destination.parent) as folder:
            partial = Path(folder) / "video.part"
            with urlopen(sample["url"], timeout=60) as response, partial.open("wb") as output:
                size = 0
                while chunk := response.read(1024 * 1024):
                    size += len(chunk)
                    if size > sample["bytes"]:
                        raise ValueError("Public sample exceeds its expected size")
                    output.write(chunk)
            verify_sample(partial, sample)
            # Windows rename fails on existing destinations; hard-link also preserves that
            # behavior on POSIX and never overwrites a concurrently created file.
            destination.hardlink_to(partial)
        print(f"Downloaded and verified {index}/{len(samples)}")
    verify_dataset(root)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("destination", type=Path)
    args = parser.parse_args()
    try:
        prepare(args.destination)
    except (ValueError, OSError) as exc:
        parser.error(str(exc))
    print("Pinned public dataset ready; run evaluate_temporal_liveness.py with --public-manifest")


if __name__ == "__main__":
    main()
