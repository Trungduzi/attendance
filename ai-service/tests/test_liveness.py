import io
import json
import unittest
from types import SimpleNamespace
from unittest.mock import patch

import cv2
import numpy as np
from fastapi import HTTPException, UploadFile

# Unit tests provide their own face handlers and never download buffalo_l.
with patch("insightface.app.FaceAnalysis", side_effect=RuntimeError("offline unit test")):
    from app import main

REFERENCE = json.dumps([1.] + [0.] * 511)

def uploads(values=(120, 130, 140)):
    return [UploadFile(filename="face.png", file=io.BytesIO(cv2.imencode(".png", np.full((200, 200, 3), v, np.uint8))[1].tobytes())) for v in values]


class FakeModel:
    def __init__(self, logits):
        self.logits = logits
        self.tensor = None

    def get_inputs(self):
        return [SimpleNamespace(name="input")]

    def run(self, _outputs, inputs):
        self.tensor = inputs["input"]
        return [np.array([self.logits], dtype=np.float32)]


class LivenessTests(unittest.TestCase):
    def test_preprocess_and_live_class(self):
        model = FakeModel([0, 8, 0])
        image = np.full((200, 200, 3), 128, dtype=np.uint8)
        with patch.object(main, "LIVENESS_MODEL", model):
            score, label = main.liveness_score(image, [60, 60, 140, 140])
        self.assertEqual(label, 1)
        self.assertGreater(score, 0.99)
        self.assertEqual(model.tensor.shape, (1, 3, 80, 80))
        self.assertEqual(float(model.tensor.max()), 128)

    def test_rejects_missing_model(self):
        with patch.object(main, "MODEL_LOADED", True), patch.object(main, "handler", object()), patch.object(main, "LIVENESS_MODEL", None):
            with self.assertRaises(HTTPException) as error:
                main.liveness(UploadFile(filename="face.jpg", file=io.BytesIO(b"data")))
        self.assertEqual(error.exception.status_code, 503)

    def test_health_reports_unavailable_if_liveness_missing(self):
        with patch.object(main, "MODEL_LOADED", True), patch.object(main, "LIVENESS_MODEL", None):
            self.assertEqual(main.health().status_code, 503)

    def test_rejects_fake_and_accepts_live(self):
        image = np.full((200, 200, 3), 128, dtype=np.uint8)
        _, jpeg = cv2.imencode(".jpg", image)
        handler = SimpleNamespace(get=lambda _: [SimpleNamespace(bbox=[60, 60, 140, 140])])
        for logits, expected in [([8, 0, 0], False), ([0, 8, 0], True)]:
            with self.subTest(logits=logits), patch.object(main, "MODEL_LOADED", True), patch.object(main, "handler", handler), patch.object(main, "LIVENESS_MODEL", FakeModel(logits)):
                result = main.liveness(UploadFile(filename="face.jpg", file=io.BytesIO(jpeg.tobytes())))
                self.assertEqual(result["passed"], expected)

    def test_sequence_checks_each_frame_for_liveness_and_identity(self):
        image = np.full((200, 200, 3), 128, dtype=np.uint8)
        _, jpeg = cv2.imencode(".jpg", image)
        face = SimpleNamespace(bbox=[60, 60, 140, 140], normed_embedding=np.array([1.] + [0.] * 511))
        handler = SimpleNamespace(get=lambda _: [face])
        files = uploads()
        with patch.object(main, "MODEL_LOADED", True), patch.object(main, "handler", handler), patch.object(main, "LIVENESS_MODEL", FakeModel([0, 8, 0])):
            result = main.verify_sequence(files, REFERENCE)
        self.assertTrue(result["passed"])
        self.assertEqual(result["frames_checked"], 3)

    def test_sequence_rejects_a_spoof_frame(self):
        image = np.full((200, 200, 3), 128, dtype=np.uint8)
        _, jpeg = cv2.imencode(".jpg", image)
        face = SimpleNamespace(bbox=[60, 60, 140, 140], normed_embedding=np.array([1.] + [0.] * 511))
        handler = SimpleNamespace(get=lambda _: [face])
        files = [UploadFile(filename="face.jpg", file=io.BytesIO(jpeg.tobytes())) for _ in range(3)]
        with patch.object(main, "MODEL_LOADED", True), patch.object(main, "handler", handler), patch.object(main, "LIVENESS_MODEL", FakeModel([8, 0, 0])):
            result = main.verify_sequence(files, REFERENCE)
        self.assertEqual(result, {"passed": False, "reason": "liveness"})

    def test_rejects_frozen_pixels_even_when_file_encoding_differs(self):
        from PIL import Image, PngImagePlugin
        image = Image.new("RGB", (200, 200), (128, 128, 128))
        files = []
        for i in range(3):
            info = PngImagePlugin.PngInfo()
            info.add_text("frame", str(i))
            data = io.BytesIO()
            image.save(data, format="PNG", pnginfo=info)
            data.seek(0)
            files.append(UploadFile(filename="face.png", file=data))
        face = SimpleNamespace(bbox=[60, 60, 140, 140], normed_embedding=np.array([1.] + [0.] * 511))
        with patch.object(main, "MODEL_LOADED", True), patch.object(main, "handler", SimpleNamespace(get=lambda _: [face])), patch.object(main, "LIVENESS_MODEL", FakeModel([0, 8, 0])):
            self.assertEqual(main.verify_sequence(files, REFERENCE), {"passed": False, "reason": "duplicate_frames"})

    def test_single_verify_cannot_bypass_liveness(self):
        face = SimpleNamespace(bbox=[60, 60, 140, 140], normed_embedding=np.array([1.] + [0.] * 511))
        with patch.object(main, "MODEL_LOADED", True), patch.object(main, "handler", SimpleNamespace(get=lambda _: [face])), patch.object(main, "LIVENESS_MODEL", FakeModel([8, 0, 0])):
            result = main.verify(uploads()[0], REFERENCE)
        self.assertFalse(result["passed"])
        self.assertEqual(result["reason"], "liveness")

    def test_inference_busy_and_failed_request_release_slot(self):
        with patch.object(main, "MODEL_LOADED", True), patch.object(main, "handler", object()), patch.object(main, "LIVENESS_MODEL", object()):
            with main.inference():
                with self.assertRaises(HTTPException) as error:
                    main.liveness(uploads()[0])
                self.assertEqual(error.exception.status_code, 503)
                self.assertEqual(error.exception.headers["Retry-After"], "2")
            with self.assertRaises(HTTPException):
                with main.inference():
                    raise RuntimeError("failed inference")
            with main.inference():
                pass

    def test_edge_crop_preserves_trained_field_of_view(self):
        image = np.zeros((200, 200, 3), np.uint8)
        image[:, :, 0] = np.arange(200, dtype=np.uint8)
        model = FakeModel([0, 8, 0])
        with patch.object(main, "LIVENESS_MODEL", model):
            main.liveness_score(image, [0, 60, 60, 140])
        # 60-wide face scales by min(199/80, 2.7)=2.4875 => 150-pixel crop.
        # Clipping instead of shifting used to produce only ~105 pixels here.
        self.assertGreater(float(model.tensor[0, 0].max()), 145)

    def test_sequence_requires_same_dimensions_and_all_frames_match(self):
        face = SimpleNamespace(bbox=[60, 60, 140, 140], normed_embedding=np.array([1.] + [0.] * 511))
        with patch.object(main, "MODEL_LOADED", True), patch.object(main, "handler", SimpleNamespace(get=lambda _: [face])), patch.object(main, "LIVENESS_MODEL", FakeModel([0, 8, 0])):
            files = uploads()
            files[1] = UploadFile(filename="face.png", file=io.BytesIO(cv2.imencode(".png", np.full((201, 200, 3), 130, np.uint8))[1].tobytes()))
            self.assertEqual(main.verify_sequence(files, REFERENCE)["reason"], "inconsistent_frames")
            other = SimpleNamespace(bbox=face.bbox, normed_embedding=np.array([0., 1.] + [0.] * 510))
            with patch.object(main, "exactly_one_face", side_effect=[face, other]):
                self.assertEqual(main.verify_sequence(uploads(), REFERENCE)["reason"], "face_mismatch")


if __name__ == "__main__":
    unittest.main()
