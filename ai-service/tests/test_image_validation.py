import io
import json
import unittest
from unittest.mock import patch

import numpy as np
from fastapi import HTTPException
from PIL import Image
from app.image_validation import decode_image, reference_vector, MAX_IMAGE_BYTES


class ImageValidationTests(unittest.TestCase):
    def test_bounds_are_checked_before_pixel_decode(self):
        output = io.BytesIO()
        Image.new("RGB", (5000, 40)).save(output, format="PNG")
        for data in (b"", b"x" * (MAX_IMAGE_BYTES + 1), b"not an image", output.getvalue()):
            with self.subTest(size=len(data)), patch("app.image_validation.cv2.imdecode") as decoder:
                with self.assertRaises(HTTPException) as error:
                    decode_image(data)
                self.assertEqual(error.exception.status_code, 400)
                decoder.assert_not_called()

    def test_jpeg_png_webp_and_bgr_contract(self):
        for fmt in ("JPEG", "PNG", "WEBP"):
            output = io.BytesIO()
            Image.new("RGB", (64, 48), (200, 100, 10)).save(output, format=fmt)
            image = decode_image(output.getvalue())
            self.assertEqual(image.shape, (48, 64, 3))
            self.assertGreater(int(image[0, 0, 2]), int(image[0, 0, 0]))

    def test_embedding_rejects_wrong_shape_non_finite_bool_and_zero(self):
        for vector in ([1, 0], [0.] * 512, [float("nan")] * 512,
                       [float("inf")] * 512, [True] * 512, [[1.]] * 512, ["1"] * 512):
            with self.subTest(vector=str(vector)[:30]), self.assertRaises(HTTPException) as error:
                reference_vector(json.dumps(vector))
            self.assertEqual(error.exception.status_code, 400)
        result = reference_vector(json.dumps([2.] + [0.] * 511))
        self.assertTrue(np.isfinite(result).all())
        self.assertAlmostEqual(float(np.linalg.norm(result)), 1.)


if __name__ == "__main__":
    unittest.main()
