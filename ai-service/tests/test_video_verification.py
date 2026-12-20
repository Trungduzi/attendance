import io
import unittest
from types import SimpleNamespace
from unittest.mock import patch
import cv2
import numpy as np
from fastapi import HTTPException, UploadFile
# Unit tests provide their own face handlers and never download buffalo_l.
with patch("insightface.app.FaceAnalysis", side_effect=RuntimeError("offline unit test")):
    from app import main
from app.video_validation import decode_video, sample_capture, MAX_VIDEO_BYTES


class FakeCapture:
    def __init__(self, times, width=320): self.times=times; self.index=-1; self.width=width
    def isOpened(self): return True
    def get(self, key):
        if key==cv2.CAP_PROP_FRAME_WIDTH: return self.width
        if key==cv2.CAP_PROP_FRAME_HEIGHT: return 240
        if key==cv2.CAP_PROP_POS_MSEC: return self.times[self.index]*1000
        return 0
    def read(self):
        self.index+=1
        if self.index>=len(self.times): return False,None
        return True,np.full((240,self.width,3),self.index%256,np.uint8)


class VideoValidationTests(unittest.TestCase):
    def test_samples_eight_frames_using_real_timestamps(self):
        frames=sample_capture(FakeCapture([i/20 for i in range(49)]))
        self.assertEqual(len(frames),8)
        self.assertEqual([int(f[0,0,0]) for f in frames],list(range(0,40,5)))

    def test_rejects_bad_timing_dimensions_and_unbounded_content(self):
        for cap in (FakeCapture([0,.1,.1]),FakeCapture([0,1]),FakeCapture([i/20 for i in range(30)]),FakeCapture([i/20 for i in range(100)]),FakeCapture([0],4000)):
            with self.assertRaises(HTTPException): sample_capture(cap)
        for content in (b'',b'not a video',b'X'*(MAX_VIDEO_BYTES+1)):
            with self.assertRaises(HTTPException): decode_video(content)


class VideoDecisionTests(unittest.TestCase):
    def setUp(self):
        self.reference=np.array([1.]+[0.]*511)
        self.face=SimpleNamespace(bbox=[30,30,170,170],normed_embedding=self.reference)
        self.frames=[np.full((200,200,3),i*20,np.uint8) for i in range(8)]

    def decide(self, temporal, live=(.9,1)):
        with patch.object(main,'exactly_one_face',return_value=self.face),patch.object(main,'liveness_score',return_value=live),patch.object(main,'TEMPORAL_MODEL',SimpleNamespace(predict=lambda *args:temporal)):
            return main.check_video_frames(self.frames,self.reference)

    def test_only_all_checks_can_approve_and_evidence_is_server_decoded(self):
        import base64
        result=self.decide({'deepfake':.1,'spoof':.1,'temporal':.1})
        self.assertTrue(result['passed']);self.assertFalse(result['review_required']);self.assertEqual(result['frames_checked'],8)
        image=cv2.imdecode(np.frombuffer(base64.b64decode(result['review_image']),np.uint8),cv2.IMREAD_COLOR)
        self.assertAlmostEqual(float(image.mean()),80,delta=1)

    def test_uncertain_temporal_or_passive_goes_to_review_not_present(self):
        for scores,live in (({'deepfake':.6,'spoof':.1,'temporal':.1},(.9,1)),({'deepfake':.1,'spoof':.1,'temporal':.1},(.1,0))):
            result=self.decide(scores,live)
            self.assertFalse(result['passed']);self.assertTrue(result['review_required']);self.assertEqual(result['reason'],'review_required')

    def test_bad_identity_or_frozen_video_cannot_create_review_evidence(self):
        with patch.object(main,'exactly_one_face',return_value=self.face),patch.object(main,'liveness_score',return_value=(.9,1)):
            mismatch=main.check_video_frames(self.frames,np.array([0.,1.]+[0.]*510))
            duplicate=main.check_video_frames([self.frames[0]]*8,self.reference)
        self.assertEqual(mismatch,{'passed':False,'reason':'face_mismatch'})
        self.assertEqual(duplicate,{'passed':False,'reason':'duplicate_frames'})

    def test_corrupt_temporal_output_is_not_a_review_or_success(self):
        with self.assertRaises(RuntimeError): self.decide({'deepfake':float('nan'),'spoof':.1,'temporal':.1})

    def test_video_endpoint_requires_model_even_when_other_models_ready(self):
        import json
        with patch.object(main,'TEMPORAL_MODEL',None):
            with self.assertRaises(HTTPException) as error: main.verify_video(UploadFile(filename='video.webm',file=io.BytesIO(b'bad')),json.dumps(self.reference.tolist()))
        self.assertEqual(error.exception.status_code,503)


if __name__=='__main__': unittest.main()
