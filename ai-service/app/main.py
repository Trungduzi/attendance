from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware
import numpy as np

app = FastAPI(title="AFace AI Service", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

MODEL_LOADED = False
handler = None

try:
    import insightface
    import cv2
    # Thử load buffalo_l, nếu chưa có model sẽ tự download lần đầu (cần internet)
    handler = insightface.app.FaceAnalysis(name='buffalo_l', providers=['CPUExecutionProvider'])
    handler.prepare(ctx_id=0, det_size=(640, 640))
    MODEL_LOADED = True
    print("InsightFace buffalo_l loaded, 1 worker 10 concurrent ready")
except Exception as e:
    print(f"InsightFace not ready, fallback mock: {e}")
    handler = None
    MODEL_LOADED = False

def cosine_sim(a, b):
    a = np.array(a, dtype=np.float32)
    b = np.array(b, dtype=np.float32)
    denom = (np.linalg.norm(a) * np.linalg.norm(b))
    if denom == 0:
        return 0.0
    return float(np.dot(a, b) / denom)

@app.get("/health")
def health():
    return {"status": "ok", "model_loaded": MODEL_LOADED, "workers": 1, "max_concurrent": 10}

@app.post("/enroll")
async def enroll(file: UploadFile = File(...)):
    try:
        content = await file.read()
        if handler is not None:
            import cv2
            import numpy as np
            nparr = np.frombuffer(content, np.uint8)
            img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
            if img is None:
                raise HTTPException(status_code=400, detail="Không đọc được ảnh")
            faces = handler.get(img)
            if len(faces) == 0:
                return {"embedding": [], "face_detected": False, "mock": False, "error": "Không phát hiện khuôn mặt"}
            if len(faces) > 1:
                return {"embedding": [], "face_detected": False, "mock": False, "error": "Phát hiện nhiều khuôn mặt, vui lòng chỉ 1 người"}
            emb = faces[0].normed_embedding if hasattr(faces[0], 'normed_embedding') else faces[0].embedding
            emb_list = emb.tolist() if hasattr(emb, 'tolist') else list(emb)
            return {"embedding": emb_list, "face_detected": True, "mock": False}
        else:
            # mock cho 10 concurrent khi chưa có model
            mock_embedding = [0.01] * 512
            return {"embedding": mock_embedding, "face_detected": True, "mock": True}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Lỗi enroll: {str(e)}")

@app.post("/verify")
async def verify(file: UploadFile = File(...), reference_embedding: str = Form(None)):
    try:
        content = await file.read()
        if handler is not None and reference_embedding:
            import cv2, json
            nparr = np.frombuffer(content, np.uint8)
            img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
            if img is None:
                raise HTTPException(status_code=400, detail="Không đọc được ảnh")
            faces = handler.get(img)
            if len(faces) == 0:
                return {"confidence": 0.0, "passed": False, "distance": 1.0, "mock": False, "error": "Không phát hiện khuôn mặt"}
            emb = faces[0].normed_embedding if hasattr(faces[0], 'normed_embedding') else faces[0].embedding
            emb_list = emb.tolist() if hasattr(emb, 'tolist') else list(emb)
            ref = json.loads(reference_embedding) if isinstance(reference_embedding, str) else reference_embedding
            sim = cosine_sim(emb_list, ref)
            passed = sim > 0.45
            return {"confidence": sim, "passed": passed, "distance": 1 - sim, "mock": False}
        else:
            # mock luôn pass để test 10 concurrent
            return {"confidence": 0.85, "passed": True, "distance": 0.15, "mock": True}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Lỗi verify: {str(e)}")

@app.post("/liveness")
async def liveness(file: UploadFile = File(...)):
    # Passive liveness mock - luôn pass cho 10 concurrent, sau này có thể thêm blink check
    return {"passed": True, "score": 0.92, "mock": True}
