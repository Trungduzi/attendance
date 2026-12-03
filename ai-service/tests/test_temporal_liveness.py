import importlib.util
from pathlib import Path
import unittest
import tempfile
import numpy as np
from app.temporal_liveness import MODEL_PATH, TemporalLiveness, prepare_frames

spec = importlib.util.spec_from_file_location("temporal_eval", Path(__file__).resolve().parents[1] / "tools" / "evaluate_temporal_liveness.py")
evaluation = importlib.util.module_from_spec(spec)
spec.loader.exec_module(evaluation)


class TemporalLivenessTests(unittest.TestCase):
    def test_input_rgb_normalization_and_dimensions(self):
        image = np.zeros((100, 120, 3), dtype=np.uint8)
        image[:, :, 2] = 255  # BGR red
        result = prepare_frames([image] * 8, [30, 20, 80, 80])
        self.assertEqual(result.shape, (1, 8, 3, 224, 224))
        self.assertAlmostEqual(float(result[0, 0, 0, 0, 0]), (1 - .485) / .229, places=4)
        self.assertAlmostEqual(float(result[0, 0, 2, 0, 0]), -0.406 / .225, places=4)

    def test_invalid_frames_and_bbox_are_rejected(self):
        image = np.zeros((100, 100, 3), dtype=np.uint8)
        with self.assertRaises(ValueError): prepare_frames([image] * 7, [10, 10, 80, 80])
        with self.assertRaises(ValueError): prepare_frames([image] * 8, [20, 20, 10, 10])
        with self.assertRaises(ValueError): prepare_frames([image] * 7 + [np.zeros((99, 100, 3), np.uint8)], [10, 10, 80, 80])

    @unittest.skipUnless(MODEL_PATH.is_file(), "research model not present")
    def test_real_model_output_contract(self):
        model = TemporalLiveness()
        image = np.zeros((100, 100, 3), dtype=np.uint8)
        scores = model.predict([image] * 8, [10, 10, 90, 90])
        self.assertEqual(set(scores), {"deepfake", "spoof", "temporal"})
        self.assertTrue(all(0 <= score <= 1 for score in scores.values()))

    def test_model_checksum_is_verified_before_loading(self):
        with tempfile.TemporaryDirectory() as folder:
            model = Path(folder) / "invalid.onnx"
            model.write_bytes(b"incorrect model")
            with self.assertRaisesRegex(ValueError, "checksum"):
                TemporalLiveness(model)

    def test_evaluation_counts_false_decisions_and_missing_separately(self):
        def infer(path):
            if path == "invalid": raise ValueError()
            return {"deepfake": 0., "spoof": 0.9 if path == "high" else 0.1, "temporal": 0.1}
        result = evaluation.evaluate([("live", "high"), ("live", "invalid"), ("spoof", "low")], infer)
        self.assertEqual(result["live"]["error_rate_processed"], 1.0)
        self.assertEqual(result["live"]["unprocessed"], 1)
        self.assertEqual(result["spoof"]["error_rate_processed"], 1.0)


if __name__ == "__main__":
    unittest.main()
