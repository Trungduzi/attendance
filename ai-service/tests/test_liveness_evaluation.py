import importlib.util
from pathlib import Path
import unittest
import hashlib
import tempfile
from unittest.mock import patch

spec = importlib.util.spec_from_file_location("evaluate_liveness", Path(__file__).resolve().parents[1] / "tools" / "evaluate_liveness.py")
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)
from tools import evaluate_temporal_liveness as temporal
from tools import prepare_public_videos as public
from tools.evaluation_support import EvaluationInputError, dataset_fingerprint


class EvaluationTests(unittest.TestCase):
    def test_reports_errors_and_unprocessed_separately(self):
        scores = {"real-ok": (0.9, 1), "real-bad": (0.1, 0), "fake-ok": (0.1, 0), "fake-bad": (0.9, 1)}
        def infer(path):
            if path == "invalid": raise ValueError("bad image")
            return scores[path]
        result = module.evaluate_files([("live", "real-ok"), ("live", "real-bad"), ("live", "invalid"),
                                        ("spoof", "fake-ok"), ("spoof", "fake-bad")], infer, 0.5)
        self.assertEqual(result["live"]["unprocessed"], 1)
        self.assertEqual(result["live"]["error_rate_processed"], 0.5)
        self.assertEqual(result["spoof"]["error_rate_processed"], 0.5)

    def test_unprocessed_only_never_claims_zero_error(self):
        def fail(_path): raise ValueError("bad image")
        result = module.evaluate_files([("spoof", "invalid")], fail, 0.5)
        self.assertIsNone(result["spoof"]["error_rate_processed"])
        self.assertEqual(result["spoof"]["unprocessed"], 1)

    def test_invalid_model_outputs_are_not_counted_as_successful_decisions(self):
        for output in [(float("nan"), 1), (True, 1), (0.9, True), (0.9, "1"), (0.9, 99)]:
            with self.subTest(output=output):
                result = module.evaluate_files([("spoof", "sample")], lambda _: output, 0.5)
                self.assertEqual(result["spoof"]["unprocessed"], 1)
                self.assertIsNone(result["spoof"]["error_rate_processed"])

    def test_temporal_error_categories_never_export_exception_text(self):
        def infer(path):
            if path == "input":
                raise EvaluationInputError("face_count")
            raise RuntimeError("private local path or image contents")
        result = temporal.evaluate([("spoof", "input"), ("spoof", "model")], infer)
        self.assertEqual(result["spoof"]["unprocessed_reasons"],
                         {"face_count": 1, "inference_or_validation": 1})
        self.assertNotIn("private", str(result))
        self.assertIsNone(result["spoof"]["error_rate_processed"])

    def test_temporal_invalid_scores_are_unprocessed(self):
        for score in (float("nan"), float("inf"), -0.1, 1.1, True, None):
            with self.subTest(score=score):
                result = temporal.evaluate([("live", "sample")],
                    lambda _: {"deepfake": score, "spoof": 0.1, "temporal": 0.1})
                self.assertEqual(result["live"]["unprocessed"], 1)

    def test_dataset_fingerprint_ignores_paths_but_detects_labels_and_content(self):
        with tempfile.TemporaryDirectory() as folder:
            a, b = Path(folder) / "one", Path(folder) / "two"
            a.write_bytes(b"frame"); b.write_bytes(b"frame")
            fingerprint = dataset_fingerprint([("live", a)])
            self.assertEqual(fingerprint, dataset_fingerprint([("live", b)]))
            self.assertNotEqual(fingerprint, dataset_fingerprint([("spoof", b)]))
            b.write_bytes(b"modified")
            self.assertNotEqual(fingerprint, dataset_fingerprint([("live", b)]))

    def test_public_dataset_refuses_changed_or_additional_files(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            for label in ("live", "spoof"):
                (root / label).mkdir()
                (root / label / "sample.mp4").write_bytes(b"video")
            samples = [{"path": f"{label}/sample.mp4", "bytes": 5,
                        "sha256": hashlib.sha256(b"video").hexdigest()} for label in ("live", "spoof")]
            with patch.object(public, "manifest", return_value={"samples": samples}):
                public.verify_dataset(root)
                (root / "live" / "sample.mp4").write_bytes(b"other")
                with self.assertRaisesRegex(ValueError, "checksum"):
                    public.verify_dataset(root)
                (root / "live" / "sample.mp4").write_bytes(b"video")
                (root / "spoof" / "extra.mp4").write_bytes(b"video")
                with self.assertRaisesRegex(ValueError, "file set"):
                    public.verify_dataset(root)

    def test_public_prepare_never_overwrites_existing_changed_sample(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            (root / "live").mkdir()
            target = root / "live" / "sample.mp4"
            target.write_bytes(b"my original")
            sample = {"path": "live/sample.mp4", "bytes": 5,
                      "sha256": hashlib.sha256(b"video").hexdigest()}
            with patch.object(public, "manifest", return_value={"samples": [sample]}), \
                 patch.object(public, "urlopen") as fetch:
                with self.assertRaises(ValueError):
                    public.prepare(root)
                fetch.assert_not_called()
                self.assertEqual(target.read_bytes(), b"my original")


class ClipSamplingTests(unittest.TestCase):
    class Capture:
        def __init__(self, fps, count):
            self.fps, self.count = fps, count
            self.seeks, self.released = [], False

        def isOpened(self): return True
        def get(self, prop): return self.fps if prop == 1 else self.count
        def set(self, prop, time): self.seeks.append(time); return True
        def read(self): return True, object()
        def release(self): self.released = True

    @staticmethod
    def cv2(capture):
        from types import SimpleNamespace
        return SimpleNamespace(VideoCapture=lambda _: capture, CAP_PROP_FPS=1,
                               CAP_PROP_FRAME_COUNT=2, CAP_PROP_POS_MSEC=3)

    def test_shortest_valid_window_stays_within_last_frame(self):
        capture = self.Capture(fps=4, count=8)
        self.assertEqual(len(temporal.read_clip("sample", self.cv2(capture))), 8)
        self.assertEqual(capture.seeks, [i * 250 for i in range(8)])
        self.assertTrue(capture.released)

    def test_invalid_timing_always_releases_capture(self):
        for fps, count in [(float("nan"), 8), (4, float("inf")), (0, 8), (4, 7)]:
            with self.subTest(fps=fps, count=count):
                capture = self.Capture(fps, count)
                with self.assertRaises(EvaluationInputError):
                    temporal.read_clip("sample", self.cv2(capture))
                self.assertTrue(capture.released)


if __name__ == "__main__":
    unittest.main()
