"""Shared offline evaluation metadata; never includes local paths or images."""
from __future__ import annotations

import hashlib
import importlib.metadata
import json
from pathlib import Path
import platform


class EvaluationInputError(ValueError):
    """An expected input problem, reported as a fixed category instead of raw text."""

    def __init__(self, reason):
        if reason not in {"decode", "timing", "face_count"}:
            raise ValueError("Unknown evaluation error category")
        self.reason = reason
        super().__init__(reason)


def sha256_file(path):
    with Path(path).open("rb") as source:
        return hashlib.file_digest(source, "sha256").hexdigest()


def dataset_fingerprint(files):
    """Stable across path changes and ordering, preserving labels and duplicates."""
    entries = sorted((label, sha256_file(path)) for label, path in files)
    return hashlib.sha256(json.dumps(entries, separators=(",", ":")).encode()).hexdigest()


def runtime_versions():
    result = {"python": platform.python_version()}
    for package in ("numpy", "onnxruntime", "insightface", "opencv-python-headless", "opencv-python"):
        try:
            result[package] = importlib.metadata.version(package)
        except importlib.metadata.PackageNotFoundError:
            pass
    return result


def error_category(error):
    return error.reason if isinstance(error, EvaluationInputError) else "inference_or_validation"
