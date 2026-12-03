from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.responses import JSONResponse
from contextlib import contextmanager
import hashlib
import base64
import os
import threading
from pathlib import Path
import cv2
import numpy as np
import onnxruntime as ort
from app.image_validation import MAX_IMAGE_BYTES, decode_image, reference_vector, valid_embedding
from app.video_validation import MAX_VIDEO_BYTES, decode_video
from app.temporal_liveness import TemporalLiveness

app = FastAPI(title="AFace AI Service", version="0.3.0")
# Internal service: browser clients use the authenticated backend API.
inference_slot = threading.BoundedSemaphore(1)

MODEL_LOADED = False
handler = None
runtime_options = ort.SessionOptions()
runtime_options.intra_op_num_threads = 2
runtime_options.inter_op_num_threads = 1

try:
    import insightface
    handler = insightface.app.FaceAnalysis(name="buffalo_l", allowed_modules=["detection", "recognition"], providers=["CPUExecutionProvider"], sess_options=runtime_options)
    handler.prepare(ctx_id=0, det_size=(640, 640))
    MODEL_LOADED = True
    print("InsightFace buffalo_l loaded")
except Exception as exc:
    print(f"InsightFace unavailable: {exc}")

LIVENESS_MODEL = None
LIVENESS_THRESHOLD = None
try:
    LIVENESS_THRESHOLD = float(os.getenv("LIVENESS_THRESHOLD", "0.5"))
    if not 0 < LIVENESS_THRESHOLD <= 1:
        raise ValueError("LIVENESS_THRESHOLD must be in (0, 1]")
    model_path = Path(os.getenv("LIVENESS_MODEL_PATH", str(Path(__file__).resolve().parent.parent / "models" / "MiniFASNetV2.onnx")))
    LIVENESS_MODEL = ort.InferenceSession(str(model_path), sess_options=runtime_options, providers=["CPUExecutionProvider"])
    print("MiniFASNetV2 liveness loaded")
except Exception as exc:
    print(f"Liveness unavailable: {exc}")

TEMPORAL_MODEL = None
try:
    TEMPORAL_MODEL = TemporalLiveness()
    print("Temporal video model loaded (uncertain results require teacher review)")
except Exception as exc:
    print(f"Temporal model unavailable: {exc}")

def require_model():
    if handler is None or not MODEL_LOADED:
        raise HTTPException(status_code=503, detail="Mô hình nhận diện khuôn mặt chưa sẵn sàng")

def image_from_upload(content: bytes):
    return decode_image(content)

@contextmanager
def inference(liveness_required=True):
    require_model()
    if liveness_required and LIVENESS_MODEL is None:
        raise HTTPException(503, "Mô hình kiểm tra người thật chưa sẵn sàng")
    # CPU work runs on FastAPI's worker thread, keeping health checks responsive.
    # Bound concurrency rather than queuing many large face requests in memory.
    if not inference_slot.acquire(blocking=False):
        raise HTTPException(503, "Dịch vụ xác thực đang bận. Vui lòng thử lại.", headers={"Retry-After": "2"})
    try:
        yield
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(503, "Không thể xác thực khuôn mặt. Vui lòng thử lại.") from exc
    finally:
        inference_slot.release()

def read_image(file, maximum_bytes=10 * 1024 * 1024):
    return decode_image(file.file.read(maximum_bytes + 1), maximum_bytes)

def exactly_one_face(image):
    faces = handler.get(image)
    if len(faces) == 0:
        raise HTTPException(status_code=422, detail="Không phát hiện khuôn mặt")
    if len(faces) > 1:
        raise HTTPException(status_code=422, detail="Phát hiện nhiều khuôn mặt; chỉ một người được phép xuất hiện")
    return faces[0]

def cosine_similarity(first, second):
    return float(np.clip(np.dot(valid_embedding(first), valid_embedding(second)), -1, 1))

def face_embedding(face):
    return valid_embedding(face.normed_embedding if hasattr(face, "normed_embedding") else face.embedding)

def liveness_score(image, bbox):
    """MiniFASNetV2: 2.7x BGR crop, 80x80, raw 0..255 floats; class 1 is live."""
    height, width = image.shape[:2]
    x1, y1, x2, y2 = (float(v) for v in bbox)
    box_w, box_h = x2 - x1, y2 - y1
    if box_w <= 0 or box_h <= 0 or not np.isfinite([x1, y1, x2, y2]).all():
        raise HTTPException(status_code=422, detail="Không xác định được khuôn mặt để kiểm tra")
    scale = min((height - 1) / box_h, (width - 1) / box_w, 2.7)
    center_x, center_y = (x1 + x2) / 2, (y1 + y2) / 2
    # Preserve the trained crop size by shifting it inside the image at edges.
    # Clipping both edges independently changes the field of view of MiniFASNet.
    crop_w, crop_h = box_w * scale, box_h * scale
    left_f = max(0, min(center_x - crop_w / 2, width - 1 - crop_w))
    top_f = max(0, min(center_y - crop_h / 2, height - 1 - crop_h))
    left, top = int(left_f), int(top_f)
    right, bottom = int(left_f + crop_w), int(top_f + crop_h)
    crop = image[top:bottom + 1, left:right + 1]
    if crop.size == 0:
        raise HTTPException(status_code=422, detail="Không xác định được khuôn mặt để kiểm tra")
    tensor = np.ascontiguousarray(cv2.resize(crop, (80, 80)).transpose(2, 0, 1)[None], dtype=np.float32)
    logits = np.asarray(LIVENESS_MODEL.run(None, {LIVENESS_MODEL.get_inputs()[0].name: tensor})[0], dtype=np.float32).reshape(-1)
    if logits.shape != (3,) or not np.isfinite(logits).all():
        raise RuntimeError("Invalid liveness model output")
    probabilities = np.exp(logits - logits.max())
    probabilities /= probabilities.sum()
    return float(probabilities[1]), int(np.argmax(probabilities))

@app.get("/health")
def health():
    ready = MODEL_LOADED and LIVENESS_MODEL is not None and TEMPORAL_MODEL is not None
    return JSONResponse(status_code=200 if ready else 503, content={"status": "ok" if ready else "unavailable", "model_loaded": MODEL_LOADED, "liveness_loaded": LIVENESS_MODEL is not None, "workers": 1, "liveness_method": "minifasnet_v2_and_mtl_video", "temporal_model_enabled": TEMPORAL_MODEL is not None, "uncertain_policy": "teacher_review"})

@app.post("/verify-video")
def verify_video(file: UploadFile = File(...), reference_embedding: str = Form(...)):
    reference = reference_vector(reference_embedding)
    if TEMPORAL_MODEL is None:
        raise HTTPException(503, "Mô hình kiểm tra video chưa sẵn sàng")
    with inference():
        frames = decode_video(file.file.read(MAX_VIDEO_BYTES + 1))
        return check_video_frames(frames, reference)

def check_video_frames(frames, reference):
    if len(frames) != 8:
        raise ValueError("Expected eight video frames")
    confidences, scores, hashes = [], [], set()
    first_bbox = None
    passive_passed = True
    for frame in frames:
        digest = hashlib.sha256(frame.tobytes()).digest()
        if digest in hashes:
            return {"passed": False, "reason": "duplicate_frames"}
        hashes.add(digest)
        face = exactly_one_face(frame)
        confidence = cosine_similarity(face_embedding(face), reference)
        if confidence <= .45:
            return {"passed": False, "reason": "face_mismatch"}
        if first_bbox is None:
            first_bbox = face.bbox
        score, label = liveness_score(frame, face.bbox)
        passive_passed = passive_passed and label == 1 and score >= LIVENESS_THRESHOLD
        confidences.append(confidence)
        scores.append(score)
    temporal = TEMPORAL_MODEL.predict(frames, first_bbox)
    if any(not np.isfinite(temporal[key]) or not 0 <= temporal[key] <= 1 for key in ("deepfake", "spoof", "temporal")):
        raise RuntimeError("Invalid temporal output")
    temporal_passed = all(np.isfinite(temporal[key]) and 0 <= temporal[key] < threshold
                          for key, threshold in (("deepfake", .6), ("spoof", .6), ("temporal", .8)))
    passed = bool(passive_passed and temporal_passed)
    # Always produce the evidence image from server-decoded video, never a separate client photo.
    ok, jpeg = cv2.imencode(".jpg", frames[len(frames) // 2], [cv2.IMWRITE_JPEG_QUALITY, 82])
    if not ok:
        raise RuntimeError("Cannot encode evidence image")
    return {"passed": passed, "reason": None if passed else "review_required",
            "review_required": not passed, "confidence": min(confidences),
            "liveness_score": min(scores), "frames_checked": len(frames),
            "temporal_scores": temporal, "review_image": base64.b64encode(jpeg).decode("ascii")}

@app.post("/enroll")
def enroll(file: UploadFile = File(...)):
    # Admin reference-photo import is deliberately separate from live verification.
    with inference(liveness_required=False):
        face = exactly_one_face(read_image(file))
        return {"embedding": face_embedding(face).tolist(), "face_detected": True}

@app.post("/verify")
def verify(file: UploadFile = File(...), reference_embedding: str = Form(...)):
    reference = reference_vector(reference_embedding)
    with inference():
        image = read_image(file)
        face = exactly_one_face(image)
        score, label = liveness_score(image, face.bbox)
        similarity = cosine_similarity(face_embedding(face), reference)
        live = label == 1 and score >= LIVENESS_THRESHOLD
        return {"confidence": similarity, "passed": live and similarity > 0.45,
                "distance": 1 - similarity, "liveness_score": score,
                "reason": "liveness" if not live else "face_mismatch" if similarity <= 0.45 else None}

@app.post("/liveness")
def liveness(file: UploadFile = File(...)):
    with inference():
        image = read_image(file)
        face = exactly_one_face(image)
        score, label = liveness_score(image, face.bbox)
        return {"passed": label == 1 and score >= LIVENESS_THRESHOLD, "score": score, "method": "passive_minifasnet_v2"}

@app.post("/verify-sequence")
def verify_sequence(files: list[UploadFile] = File(...), reference_embedding: str = Form(...)):
    if len(files) < 3 or len(files) > 5:
        raise HTTPException(status_code=400, detail="Cần từ 3 đến 5 khung hình")
    reference = reference_vector(reference_embedding)
    with inference():
        return check_sequence(files, reference)

def check_sequence(files, reference):
    confidences, live_scores = [], []
    seen_pixels = set()
    dimensions = None
    for file in files:
        image = read_image(file, MAX_IMAGE_BYTES)
        if dimensions is not None and dimensions != image.shape:
            return {"passed": False, "reason": "inconsistent_frames"}
        dimensions = image.shape
        digest = hashlib.sha256(image.tobytes()).digest()
        if digest in seen_pixels:
            return {"passed": False, "reason": "duplicate_frames"}
        seen_pixels.add(digest)
        face = exactly_one_face(image)
        try:
            live_score, label = liveness_score(image, face.bbox)
            embedding = face_embedding(face)
            confidence = cosine_similarity(embedding, reference)
            if not np.isfinite(confidence):
                raise ValueError("invalid similarity")
        except HTTPException:
            raise
        except Exception as exc:
            raise HTTPException(status_code=503, detail="Không thể xác thực khuôn mặt") from exc
        if label != 1 or live_score < LIVENESS_THRESHOLD:
            return {"passed": False, "reason": "liveness"}
        if confidence <= 0.45:
            return {"passed": False, "reason": "face_mismatch"}
        confidences.append(confidence)
        live_scores.append(live_score)
    return {"passed": True, "confidence": min(confidences), "liveness_score": min(live_scores), "frames_checked": len(files)}
