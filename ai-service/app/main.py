from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware
import json
import numpy as np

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

@app.get("/health")
def health():
    return {"status": "ok" if MODEL_LOADED else "unavailable", "model_loaded": MODEL_LOADED, "workers": 1}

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
    raise HTTPException(status_code=501, detail="Liveness chưa được triển khai; không thể dùng để xác thực")
