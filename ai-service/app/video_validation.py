"""Decode a short local camera upload; never accept a URL or retain the clip."""
import math
import tempfile
from pathlib import Path

import cv2
import numpy as np
from fastapi import HTTPException

MAX_VIDEO_BYTES = 6 * 1024 * 1024
FRAME_COUNT = 8


def decode_video(content):
    if not content or len(content) > MAX_VIDEO_BYTES:
        raise HTTPException(400, "Video trống hoặc vượt 6 MB. Vui lòng quét lại.")
    if content.startswith(b"\x1a\x45\xdf\xa3"):
        suffix = ".webm"
    elif len(content) >= 12 and content[4:8] == b"ftyp":
        suffix = ".mp4"
    else:
        raise HTTPException(400, "Cần video WebM hoặc MP4 từ camera.")
    # Closing before opening through OpenCV also works on Windows.
    with tempfile.TemporaryDirectory(prefix="aface-scan-") as folder:
        path = Path(folder) / ("capture" + suffix)
        path.write_bytes(content)
        cap = cv2.VideoCapture(str(path), cv2.CAP_FFMPEG)
        try:
            return sample_capture(cap)
        finally:
            cap.release()


def sample_capture(cap):
    if not cap.isOpened():
        raise HTTPException(400, "Không đọc được video camera. Vui lòng thử lại.")
    width, height = cap.get(cv2.CAP_PROP_FRAME_WIDTH), cap.get(cv2.CAP_PROP_FRAME_HEIGHT)
    if not all(math.isfinite(x) and 64 <= x <= 1920 for x in (width, height)) or width * height > 2_100_000:
        raise HTTPException(400, "Kích thước video không hợp lệ.")
    frames = []
    first_time = previous_time = None
    shape = None
    count = 0
    while True:
        ok, frame = cap.read()
        if not ok:
            break
        count += 1
        if count > 240 or frame is None or frame.size == 0:
            raise HTTPException(400, "Video quá dài hoặc không hợp lệ.")
        if shape is not None and shape != frame.shape:
            raise HTTPException(400, "Video thay đổi kích thước trong lúc quét.")
        shape = frame.shape
        if frame.ndim != 3 or frame.shape[2] != 3 or max(shape[:2]) > 1920 or shape[0] * shape[1] > 2_100_000:
            raise HTTPException(400, "Kích thước video không hợp lệ.")
        timestamp = cap.get(cv2.CAP_PROP_POS_MSEC) / 1000
        if not math.isfinite(timestamp) or timestamp < 0:
            raise HTTPException(400, "Không xác định được thời gian video.")
        if first_time is None:
            first_time = timestamp
        if previous_time is not None and (timestamp <= previous_time or timestamp - previous_time > 0.5):
            raise HTTPException(400, "Video bị gián đoạn. Vui lòng giữ camera mở và quét lại.")
        elapsed = timestamp - first_time
        if elapsed > 4:
            raise HTTPException(400, "Video chỉ được dài tối đa 4 giây.")
        previous_time = timestamp
        # Exactly eight chronological samples, matching the model's 0.25 s spacing.
        if len(frames) < FRAME_COUNT and elapsed + .001 >= len(frames) * .25:
            scale = min(1., 960 / max(shape[:2]))
            sample = cv2.resize(frame, (round(shape[1] * scale), round(shape[0] * scale))) if scale < 1 else frame.copy()
            frames.append(np.ascontiguousarray(sample))
    if len(frames) != FRAME_COUNT or previous_time is None or previous_time - first_time < 1.9:
        raise HTTPException(400, "Video quá ngắn. Vui lòng giữ mặt trong khung khoảng 3 giây.")
    return frames
