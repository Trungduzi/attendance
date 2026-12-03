"""Bounded camera image and buffalo_l embedding validation before inference."""
import io
import json
import warnings

import cv2
import numpy as np
from fastapi import HTTPException
from PIL import Image, UnidentifiedImageError

MAX_IMAGE_BYTES = 1_200_000
MAX_IMAGE_PIXELS = 12_000_000
MAX_IMAGE_SIDE = 4096
EMBEDDING_SIZE = 512


def decode_image(content: bytes, maximum_bytes=MAX_IMAGE_BYTES):
    if not content or len(content) > maximum_bytes:
        raise HTTPException(400, "Ảnh khuôn mặt trống hoặc vượt kích thước cho phép")
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            with Image.open(io.BytesIO(content)) as header:
                width, height = header.size
                if (header.format not in {"JPEG", "PNG", "WEBP"}
                        or getattr(header, "is_animated", False)
                        or min(width, height) < 32 or max(width, height) > MAX_IMAGE_SIDE
                        or width * height > MAX_IMAGE_PIXELS):
                    raise ValueError("Unsupported image dimensions or format")
                header.verify()
        image = cv2.imdecode(np.frombuffer(content, np.uint8), cv2.IMREAD_COLOR)
        if image is None or max(image.shape[:2]) > MAX_IMAGE_SIDE:
            raise ValueError("Cannot decode image")
        return image
    except (ValueError, OSError, SyntaxError, UnidentifiedImageError,
            Image.DecompressionBombError, Image.DecompressionBombWarning, cv2.error) as exc:
        raise HTTPException(400, "Ảnh không hợp lệ. Vui lòng dùng ảnh JPEG, PNG hoặc WebP từ camera.") from exc


def valid_embedding(value):
    # Booleans and numeric strings are not model output or a stored face vector.
    if not isinstance(value, (list, np.ndarray)) or len(value) != EMBEDDING_SIZE:
        raise ValueError("Expected a buffalo_l embedding")
    if any(isinstance(item, (bool, str)) for item in value):
        raise ValueError("Invalid embedding values")
    vector = np.asarray(value, dtype=np.float64)
    if vector.shape != (EMBEDDING_SIZE,) or not np.isfinite(vector).all():
        raise ValueError("Invalid embedding shape or values")
    norm = np.linalg.norm(vector)
    if not np.isfinite(norm) or norm < 1e-12:
        raise ValueError("Invalid embedding norm")
    return vector / norm


def reference_vector(raw):
    try:
        if not isinstance(raw, str) or len(raw) > 32_000:
            raise ValueError("Invalid reference")
        return valid_embedding(json.loads(raw))
    except (ValueError, TypeError, OverflowError) as exc:
        raise HTTPException(400, "Hồ sơ khuôn mặt tham chiếu không hợp lệ") from exc
