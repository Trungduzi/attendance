"""Research video adapter: uncertain results require human review, never bypass PAD."""
from pathlib import Path
import hashlib
import numpy as np
import cv2
import onnxruntime as ort

MODEL_PATH = Path(__file__).resolve().parents[1] / "models" / "mtl_face_auth.onnx"
MODEL_SHA256 = "e0223a229e2100def4c5d638bee16f8a385f048676c0ca155c5cb819ce50a138"
MEAN = np.array([0.485, 0.456, 0.406], dtype=np.float32)
STD = np.array([0.229, 0.224, 0.225], dtype=np.float32)


def prepare_frames(frames, bbox):
    """Use the reference's fixed first-face box, 15% margin, RGB/ImageNet normalization."""
    if len(frames) != 8:
        raise ValueError("Expected exactly eight frames")
    height, width = frames[0].shape[:2]
    coords = np.asarray(bbox, dtype=np.float32)
    if coords.shape != (4,) or not np.isfinite(coords).all():
        raise ValueError("Invalid bounding box")
    x1, y1, x2, y2 = coords
    bw, bh = x2 - x1, y2 - y1
    if bw <= 0 or bh <= 0 or width < 2 or height < 2:
        raise ValueError("Invalid bounding box")
    side = min(max(bw, bh) * 1.3, width, height)
    cx, cy = (x1 + x2) / 2, (y1 + y2) / 2
    left = max(0, min(cx - side / 2, width - side))
    top = max(0, min(cy - side / 2, height - side))
    left, top, side = int(left), int(top), int(side)
    if side < 2:
        raise ValueError("Invalid crop")
    result = []
    for frame in frames:
        if frame is None or frame.shape[:2] != (height, width):
            raise ValueError("Inconsistent frame dimensions")
        crop = frame[top:top + side, left:left + side]
        rgb = cv2.cvtColor(cv2.resize(crop, (224, 224)), cv2.COLOR_BGR2RGB).astype(np.float32) / 255
        result.append(((rgb - MEAN) / STD).transpose(2, 0, 1))
    return np.ascontiguousarray(np.stack(result)[None], dtype=np.float32)


class TemporalLiveness:
    def __init__(self, path=MODEL_PATH):
        with Path(path).open("rb") as source:
            if hashlib.file_digest(source, "sha256").hexdigest() != MODEL_SHA256:
                raise ValueError("Research model checksum mismatch")
        options = ort.SessionOptions()
        options.intra_op_num_threads = 2
        options.inter_op_num_threads = 1
        self.session = ort.InferenceSession(str(path), sess_options=options, providers=["CPUExecutionProvider"])
        if self.session.get_inputs()[0].shape != [1, 8, 3, 224, 224]:
            raise ValueError("Unexpected model input shape")

    def predict(self, frames, bbox):
        tensor = prepare_frames(frames, bbox)
        outputs = self.session.run(None, {self.session.get_inputs()[0].name: tensor})
        names = [item.name for item in self.session.get_outputs()]
        logits = {name: np.asarray(value).reshape(-1) for name, value in zip(names, outputs)}
        names = ("deepfake_logit", "spoof_logit", "temp_logit")
        if any(name not in logits or logits[name].size != 1 or not np.isfinite(logits[name]).all() for name in names):
            raise ValueError("Invalid model output")
        # Stable sigmoid avoids overflow on large logits.
        scores = {name: float(1 / (1 + np.exp(-np.clip(logits[name][0], -80, 80)))) for name in names}
        return {"deepfake": scores["deepfake_logit"], "spoof": scores["spoof_logit"], "temporal": scores["temp_logit"]}
