from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
import json
import os
from pathlib import Path
import numpy as np
import onnxruntime as ort

app = FastAPI(title="AFace AI Service", version="0.2.0")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_credentials=True, allow_methods=["*"], allow_headers=["*"])

MODEL_LOADED = False
handler = None

try:
    import insightface
    import cv2
    handler = insightface.app.FaceAnalysis(name="buffalo_l", providers=["CPUExecutionProvider"])
    handler.prepare(ctx_id=0, det_size=(640, 640))
    MODEL_LOADED = True
    print("InsightFace buffalo_l loaded")
except Exception as exc:
    print(f"InsightFace unavailable: {exc}")

LIVENESS_MODEL = None
LIVENESS_THRESHOLD = float(os.getenv("LIVENESS_THRESHOLD", "0.5"))
try:
    if not 0 < LIVENESS_THRESHOLD <= 1:
        raise ValueError("LIVENESS_THRESHOLD must be in (0, 1]")
    model_path = Path(os.getenv("LIVENESS_MODEL_PATH", str(Path(__file__).resolve().parent.parent / "models" / "MiniFASNetV2.onnx")))
    LIVENESS_MODEL = ort.InferenceSession(str(model_path), providers=["CPUExecutionProvider"])
    print("MiniFASNetV2 liveness loaded")
except Exception as exc:
    print(f"Liveness unavailable: {exc}")

def require_model():
    if handler is None or not MODEL_LOADED:
        raise HTTPException(status_code=503, detail="Mô hình nhận diện khuôn mặt chưa sẵn sàng")

def image_from_upload(content: bytes):
    image = cv2.imdecode(np.frombuffer(content, np.uint8), cv2.IMREAD_COLOR)
    if image is None:
        raise HTTPException(status_code=400, detail="Không đọc được ảnh")
    return image

def exactly_one_face(image):
    faces = handler.get(image)
    if len(faces) == 0:
        raise HTTPException(status_code=422, detail="Không phát hiện khuôn mặt")
    if len(faces) > 1:
        raise HTTPException(status_code=422, detail="Phát hiện nhiều khuôn mặt; chỉ một người được phép xuất hiện")
    return faces[0]

def cosine_similarity(first, second):
    first, second = np.array(first, dtype=np.float32), np.array(second, dtype=np.float32)
    denominator = np.linalg.norm(first) * np.linalg.norm(second)
    return 0.0 if denominator == 0 else float(np.dot(first, second) / denominator)

def liveness_score(image, bbox):
    """MiniFASNetV2: 2.7x BGR crop, 80x80, raw 0..255 floats; class 1 is live."""
    height, width = image.shape[:2]
    x1, y1, x2, y2 = (float(v) for v in bbox)
    box_w, box_h = x2 - x1, y2 - y1
    if box_w <= 0 or box_h <= 0 or not np.isfinite([x1, y1, x2, y2]).all():
        raise HTTPException(status_code=422, detail="Không xác định được khuôn mặt để kiểm tra")
    scale = min((height - 1) / box_h, (width - 1) / box_w, 2.7)
    center_x, center_y = (x1 + x2) / 2, (y1 + y2) / 2
    left = max(0, int(center_x - box_w * scale / 2))
    top = max(0, int(center_y - box_h * scale / 2))
    right = min(width - 1, int(center_x + box_w * scale / 2))
    bottom = min(height - 1, int(center_y + box_h * scale / 2))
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
    ready = MODEL_LOADED and LIVENESS_MODEL is not None
    return JSONResponse(status_code=200 if ready else 503, content={"status": "ok" if ready else "unavailable", "model_loaded": MODEL_LOADED, "liveness_loaded": LIVENESS_MODEL is not None, "workers": 1})

@app.post("/enroll")
async def enroll(file: UploadFile = File(...)):
    require_model()
    face = exactly_one_face(image_from_upload(await file.read()))
    embedding = face.normed_embedding if hasattr(face, "normed_embedding") else face.embedding
    return {"embedding": embedding.tolist(), "face_detected": True}

@app.post("/verify")
async def verify(file: UploadFile = File(...), reference_embedding: str = Form(...)):
    require_model()
    face = exactly_one_face(image_from_upload(await file.read()))
    try:
        reference = json.loads(reference_embedding)
    except json.JSONDecodeError as exc:
        raise HTTPException(status_code=400, detail="Embedding tham chiếu không hợp lệ") from exc
    embedding = face.normed_embedding if hasattr(face, "normed_embedding") else face.embedding
    similarity = cosine_similarity(embedding, reference)
    return {"confidence": similarity, "passed": similarity > 0.45, "distance": 1 - similarity}

@app.post("/liveness")
async def liveness(file: UploadFile = File(...)):
    require_model()
    if LIVENESS_MODEL is None:
        raise HTTPException(status_code=503, detail="Mô hình kiểm tra người thật chưa sẵn sàng")
    image = image_from_upload(await file.read())
    face = exactly_one_face(image)
    try:
        score, label = liveness_score(image, face.bbox)
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=503, detail="Không thể kiểm tra người thật") from exc
    return {"passed": label == 1 and score >= LIVENESS_THRESHOLD, "score": score, "method": "passive_minifasnet_v2"}
