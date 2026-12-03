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

## Local evaluation

With consent, prepare camera-captured test images under `dataset/live/` and
`dataset/spoof/`. Include printed photos and screen replays made with different
devices, lighting, people, and cameras. Do not commit biometric images to Git.
From `ai-service`, run:

```powershell
python tools/evaluate_liveness.py <dataset-path> --threshold 0.5 --output <report-path.json>
```

The report contains aggregate counts, the model hash, and error rates among
processed images. Undetected, multiple-face and unreadable samples are counted
separately. This is a single-image diagnostic, not video testing, injection
resistance testing, a representative accuracy estimate, or a certification.

## Local 8-frame model and teacher review

`mtl_face_auth.onnx` is a research model from
https://huggingface.co/shahriarhd/mtl-face-auth, revision
`bbae7482f28a9d7142a8f122a3bce105106df669`, MIT per its model card.
SHA-256: `e0223a229e2100def4c5d638bee16f8a385f048676c0ca155c5cb819ce50a138`.
The author explicitly does not recommend it as a production security control.
The lab application runs it alongside InsightFace and MiniFASNetV2 on video
uploaded to `/verify-video`. ONNX Runtime 1.20.1 supports its IR 10 format;
the checksum-pinned model is included in the AI Docker image. Eight frames at
250 ms intervals are decoded on the server from a short WebM/MP4 clip.
Health is ready only when all three models load.

Automatic attendance requires matching identity on all frames and passing
both passive and temporal checks. MTL thresholds remain the published values:
deepfake < 0.6, spoof < 0.6, temporal < 0.8. Matching identity with a flagged
liveness result creates a separate PENDING review; it never grants automatic
attendance. The assigned teacher must verify the student and record a reason
to approve presence or mark absence. A still extracted from the video assists
identity review, but does not establish liveness; no original video is retained.
Invalid videos, mismatched identity and unavailable inference are rejected.

A preliminary public-video check accepted 2 of 7 real videos and rejected 5;
it rejected 4 of 5 spoof videos and could not process one. Three sampled windows
of one real video were all flagged. The sample is small and is not an accuracy
estimate. The review path handles uncertain results for the lab; it is not
evidence that the model is reliable or that manual review catches every attack.
Validate on the actual cameras before relying on automatic decisions.

Put consented videos under `dataset/live/` and `dataset/spoof/`, then run:

```powershell
python tools/evaluate_temporal_liveness.py <dataset-path> --output <report-path.json>
```

This samples eight frames over 1.75 seconds from each video. The report records
aggregate outcomes and unprocessed counts, not video or filenames. A small
sample cannot establish security, and recorded video cannot test trusted camera
capture or injection resistance.

### Reproduce the public-video smoke test

The pinned sample manifest is `tools/public_video_manifest.json`; it records
upstream revisions, SHA-256, sizes, source label evidence and usage terms.
Read those terms before reusing or redistributing the media. Keep downloaded
face videos outside the repository. From `ai-service`:

```powershell
python tools/prepare_public_videos.py "$env:TEMP/aface-video-labelled"
python tools/evaluate_temporal_liveness.py "$env:TEMP/aface-video-labelled" --public-manifest --output "$env:TEMP/aface-video-report.json"
```

Existing changed files are never overwritten. `--public-manifest` refuses a
missing, changed or additional clip. The checked-in `tools/public_video_report.json`
records the actual runtime, model and dataset hashes, sampling protocol, and
sanitized unprocessed reasons. The reproduced result is 2 accepted / 5 rejected
real clips and 0 accepted / 4 rejected / 1 undetected spoof clips. These are
smoke-test counts, not an estimate of deployment accuracy.

## Additional experimental temporal model

The MIT-licensed research checkpoint from
https://github.com/VinayBR03/Face-Liveness-Detection was also tested offline
using its reference ONNX video preprocessing and zero-filled sensor inputs.
On the same small public set, it accepted 7 of 7 real videos but also accepted
4 of 5 spoof videos. Its preprocessing differs from the 8-frame test above,
and the sample is too small for a general accuracy estimate. This checkpoint is
not included in the application or used for attendance decisions.
