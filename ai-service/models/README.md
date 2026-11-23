# MiniFASNetV2 liveness model

`MiniFASNetV2.onnx` is the 2.7x 80x80 export from
https://github.com/yakhyo/face-anti-spoofing/releases/download/weights/MiniFASNetV2.onnx,
based on https://github.com/minivision-ai/Silent-Face-Anti-Spoofing.
SHA-256: `b32929adc2d9c34b9486f8c4c7bc97c1b69bc0ea9befefc380e4faae4e463907`.
Upstream: Apache-2.0. See `LICENSE-MiniFASNet.txt`.

This is passive single-image anti-spoofing, not a challenge-response test.
The default threshold is 0.5 and can be changed with `LIVENESS_THRESHOLD`.
Evaluate accuracy on the actual cameras, lighting, printed photos and screen replays
before relying on the threshold for consequential decisions.
