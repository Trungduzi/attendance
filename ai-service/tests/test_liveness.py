import asyncio
import io
import unittest
from types import SimpleNamespace
from unittest.mock import patch

import cv2
import numpy as np
from fastapi import HTTPException, UploadFile

from app import main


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
                asyncio.run(main.liveness(UploadFile(filename="face.jpg", file=io.BytesIO(b"data"))))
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
                result = asyncio.run(main.liveness(UploadFile(filename="face.jpg", file=io.BytesIO(jpeg.tobytes()))))
                self.assertEqual(result["passed"], expected)


if __name__ == "__main__":
    unittest.main()
