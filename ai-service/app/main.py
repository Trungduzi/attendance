from fastapi import FastAPI, UploadFile, File, HTTPException
from pydantic import BaseModel
import base64

app = FastAPI(title="AFace AI Service", version="0.1.0")

# Stub for 10 concurrent - real InsightFace loaded when models downloaded
# For Phase 1, return mock to allow BE integration tests
MODEL_LOADED = False

try:
    import insightface
    # handler = insightface.app.FaceAnalysis(name='buffalo_l', providers=['CPUExecutionProvider'])
    # handler.prepare(ctx_id=0, det_size=(640,640))
    # MODEL_LOADED = True
    pass
except Exception as e:
    print(f"InsightFace not ready: {e}")

class VerifyRequest(BaseModel):
    image_base64: str
    reference_embedding: list[float] | None = None

@app.get("/health")
def health():
    return {"status": "ok", "model_loaded": MODEL_LOADED, "workers": 1, "max_concurrent": 10}

@app.post("/enroll")
async def enroll(file: UploadFile = File(...)):
    # TODO: detect 1 face, return 512d embedding
    # mock 512 dims for now
    mock_embedding = [0.01] * 512
    return {"embedding": mock_embedding, "face_detected": True, "mock": True}

@app.post("/verify")
async def verify(req: VerifyRequest):
    # TODO: detect face, cosine similarity
    # mock: always pass for integration
    return {"confidence": 0.85, "passed": True, "distance": 0.15, "mock": True}

@app.post("/liveness")
async def liveness(file: UploadFile = File(...)):
    # TODO: passive liveness
    return {"passed": True, "score": 0.92, "mock": True}
