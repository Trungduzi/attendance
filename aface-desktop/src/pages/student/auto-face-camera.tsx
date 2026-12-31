import { useEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import { CameraOff, LoaderCircle, RefreshCw, ScanFace } from "lucide-react";
import Webcam from "react-webcam";
import { Button } from "@/components/ui/button";
import "./student.css";

interface Props {
  cameraRef: RefObject<Webcam | null>;
  enabled: boolean;
  submitting: boolean;
  ticket: string;
  failed: boolean;
  blockedReason: string;
  onVideo: (video: Blob) => void;
}

const WINDOW_SECONDS = 20;
const RECORDING_MS = 2400;
const MAX_VIDEO_BYTES = 6_000_000;

export function AutoFaceCamera({ cameraRef, enabled, submitting, ticket, failed, blockedReason, onVideo }: Props) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<"loading" | "ready" | "error" | "unsupported">("loading");
  const [visible, setVisible] = useState(() => !document.hidden);
  const [recordedMs, setRecordedMs] = useState(0);
  const [clock, setClock] = useState({ ticket, seconds: WINDOW_SECONDS });
  const remaining = clock.ticket === ticket ? clock.seconds : WINDOW_SECONDS;
  const expired = remaining === 0;
  const sent = useRef(false);
  const activeStream = useRef<MediaStream | null>(null);
  const [hint, setHint] = useState("Đang mở camera…");
  const callback = useRef(onVideo);
  useEffect(() => { callback.current = onVideo; }, [onVideo]);

  useEffect(() => {
    const visibilityChanged = () => {
      setVisible(!document.hidden);
      setRecordedMs(0);
      if (!document.hidden) { setState("loading"); setHint("Đang mở lại camera…"); }
    };
    document.addEventListener("visibilitychange", visibilityChanged);
    return () => document.removeEventListener("visibilitychange", visibilityChanged);
  }, []);

  // A new ticket allows a new recording, never a replay of the previous blob.
  useEffect(() => {
    sent.current = false;
  }, [ticket, attempt]);

  // Limit camera time independently of the request timeout. A slow response
  // still counts, but the preview must not stay open while waiting indefinitely.
  useEffect(() => {
    if (state !== "ready" || !enabled || !visible || expired) return;
    const end = Date.now() + WINDOW_SECONDS * 1000;
    const id = window.setInterval(() => {
      const seconds = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      if (seconds === 0) setState("loading");
      setClock(previous => previous.ticket === ticket && previous.seconds === seconds ? previous : { ticket, seconds });
    }, 250);
    return () => window.clearInterval(id);
  }, [ticket, state, enabled, visible, expired, attempt]);

  useEffect(() => {
    if (state !== "ready" || !enabled || submitting || failed || expired || !visible || sent.current) return;
    let cancelled = false;
    let timer = 0;
    let recordingTimer = 0;
    let detector: import("@mediapipe/tasks-vision").FaceLandmarker | undefined;
    let recorder: MediaRecorder | undefined;
    let recordingStartedAt = 0;
    let lastQualityAt = 0;
    let finishing = false;
    let stable = 0;
    let lastVideoTime = -1;
    let lastVideoUpdate = performance.now();
    let previousCenter: { x: number; y: number } | undefined;
    const discardRecording = () => {
      window.clearTimeout(recordingTimer);
      if (recorder) {
        recorder.ondataavailable = null; recorder.onstop = null; recorder.onerror = null;
        if (recorder.state !== "inactive") recorder.stop();
        recorder = undefined;
      }
      finishing = false;
    };
    const fail = (message: string) => {
      discardRecording();
      if (!cancelled) { setHint(message); setState("error"); setRecordedMs(0); }
    };

    const reset = (message: string) => {
      discardRecording();
      stable = 0; previousCenter = undefined;
      setRecordedMs(0); setHint(message);
    };
    const run = async () => {
      try {
        setRecordedMs(0);
        if (typeof MediaRecorder === "undefined") {
          setHint("Trình duyệt chưa hỗ trợ quét video. Hãy dùng Chrome, Edge hoặc Safari phiên bản mới.");
          setState("unsupported"); return;
        }
        const mimeType = ["video/webm;codecs=vp8", "video/webm;codecs=vp9", "video/webm", "video/mp4"].find((type) => MediaRecorder.isTypeSupported(type));
        if (!mimeType) {
          setHint("Thiết bị chưa hỗ trợ định dạng video cần thiết. Hãy dùng trình duyệt khác để quét.");
          setState("unsupported"); return;
        }
        setHint("Đang chuẩn bị quét khuôn mặt…");
        const { FaceLandmarker, FilesetResolver } = await import("@mediapipe/tasks-vision");
        if (cancelled) return;
        const assets = await FilesetResolver.forVisionTasks("/face-scan/wasm");
        if (cancelled) return;
        detector = await FaceLandmarker.createFromOptions(assets, {
          baseOptions: { modelAssetPath: "/face-scan/face_landmarker.task", delegate: "CPU" },
          runningMode: "VIDEO", numFaces: 2
        });
        if (cancelled) { detector.close(); detector = undefined; return; }
        lastVideoUpdate = performance.now();
        const startRecording = () => {
          const stream = activeStream.current;
          if (!stream?.getVideoTracks().some((track) => track.readyState === "live")) {
            fail("Camera đã ngắt kết nối. Vui lòng mở lại camera."); return;
          }
          if (stream.getAudioTracks().length) {
            fail("Camera phải tắt âm thanh trước khi quét."); return;
          }
          const current = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 1_000_000 });
          recorder = current;
          const chunks: Blob[] = [];
          let bytes = 0;
          current.ondataavailable = (event) => {
            if (cancelled || recorder !== current || !event.data.size) return;
            bytes += event.data.size;
            if (bytes > MAX_VIDEO_BYTES) { fail("Đoạn quét vượt dung lượng cho phép. Vui lòng thử lại."); return; }
            chunks.push(event.data);
          };
          current.onerror = () => fail("Không thu được video từ camera. Vui lòng mở lại camera.");
          current.onstop = () => {
            if (cancelled || recorder !== current || document.hidden) return;
            if (!finishing) {
              reset("Video bị gián đoạn. Giữ mặt trong khung để quét lại.");
              return;
            }
            const blob = new Blob(chunks, { type: current.mimeType || mimeType });
            if (!blob.size || blob.size > MAX_VIDEO_BYTES) { fail("Không thu được video hợp lệ. Vui lòng thử lại."); return; }
            sent.current = true;
            window.clearTimeout(timer);
            setRecordedMs(RECORDING_MS);
            setHint("Đã thu xong video. Đang gửi xác thực…");
            callback.current(blob);
          };
          current.start(250);
          recordingStartedAt = performance.now();
          recordingTimer = window.setTimeout(() => {
            if (cancelled || recorder !== current) return;
            if (document.hidden || performance.now() - lastQualityAt > 800) {
              reset("Giữ khuôn mặt ổn định để hệ thống quét lại."); return;
            }
            finishing = true;
            if (current.state !== "inactive") current.stop();
          }, RECORDING_MS);
        };
        const scan = () => {
          if (cancelled || !detector || document.hidden || sent.current) return;
          try {
            const video = cameraRef.current?.video;
            const now = performance.now();
            if (!video || video.readyState < 2 || video.currentTime === lastVideoTime) {
              if (now - lastVideoUpdate > 7000) { fail("Camera không gửi hình mới. Hãy mở lại camera."); return; }
              timer = window.setTimeout(scan, 200); return;
            }
            lastVideoTime = video.currentTime;
            lastVideoUpdate = now;
            const faces = detector.detectForVideo(video, now).faceLandmarks;
            if (faces.length !== 1) {
              reset(faces.length > 1 ? "Chỉ để một khuôn mặt trong khung." : "Đưa mặt vào giữa khung và kiểm tra ánh sáng.");
            } else {
              const points = faces[0];
              const xs = points.map((p) => p.x), ys = points.map((p) => p.y);
              const left = Math.min(...xs), right = Math.max(...xs), top = Math.min(...ys), bottom = Math.max(...ys);
              const center = { x: (left + right) / 2, y: (top + bottom) / 2 };
              const centered = left > 0.05 && right < 0.95 && top > 0.05 && bottom < 0.95;
              if (right - left < 0.22 || !centered) {
                reset(right - left < 0.22 ? "Đưa mặt lại gần camera hơn." : "Đưa toàn bộ khuôn mặt vào giữa khung.");
              } else if (previousCenter && Math.hypot(center.x - previousCenter.x, center.y - previousCenter.y) > 0.08) {
                reset("Giữ điện thoại và khuôn mặt ổn định một chút.");
              } else {
                previousCenter = center;
                stable += 1;
                lastQualityAt = performance.now();
                setHint(recorder ? "Đang quét video, giữ khuôn mặt trong khung…" : "Giữ khuôn mặt ổn định để bắt đầu quét…");
                if (stable >= 3 && !recorder && !finishing) startRecording();
                if (recorder) setRecordedMs(Math.min(RECORDING_MS, performance.now() - recordingStartedAt));
              }
            }
            timer = window.setTimeout(scan, 200);
          } catch { fail("Không thể đọc camera. Vui lòng thử lại."); }
        };
        scan();
      } catch {
        fail("Không tải được công cụ quét khuôn mặt. Vui lòng thử lại.");
      }
    };
    void run();
    return () => { cancelled = true; discardRecording(); window.clearTimeout(timer); detector?.close(); detector = undefined; };
  }, [state, enabled, submitting, failed, expired, visible, cameraRef, attempt, ticket]);

  const cameraActive = enabled && visible && !expired && state !== "error" && state !== "unsupported";
  useEffect(() => {
    if (!cameraActive) activeStream.current?.getTracks().forEach((track) => track.stop());
    return () => { activeStream.current?.getTracks().forEach((track) => track.stop()); activeStream.current = null; };
  }, [cameraActive]);
  const message = submitting ? "Đang xác thực video. Không cần giữ nguyên tư thế."
    : !visible ? "Đã tạm dừng camera. Quay lại trang để tiếp tục."
    : !enabled ? blockedReason
    : failed ? "Chọn Quét lại để ghi một video mới."
    : expired ? "Hết 20 giây. Chưa gửi video. Bạn có thể mở lại camera."
    : hint;
  const retryCamera = () => {
    setClock({ ticket, seconds: WINDOW_SECONDS });
    setState("loading");
    setHint("Đang mở camera…");
    setAttempt(value => value + 1);
  };
  return <div className="space-y-3" aria-busy={submitting}>
    <div className="student-camera student-face-camera">
      {cameraActive && <Webcam key={attempt} ref={cameraRef} audio={false} mirrored screenshotFormat="image/jpeg" screenshotQuality={0.8}
        videoConstraints={{ facingMode: "user", width: { ideal: 960, max: 1280 }, height: { ideal: 720, max: 1280 }, frameRate: { ideal: 24, max: 30 } }}
        onUserMedia={(stream) => { if (activeStream.current !== stream) activeStream.current?.getTracks().forEach((track) => track.stop()); activeStream.current = stream; }}
        onLoadedData={() => { setClock({ ticket, seconds: WINDOW_SECONDS }); setState("ready"); }} onUserMediaError={() => { setState("error"); setHint("Không mở được camera. Hãy cấp quyền camera rồi thử lại."); }} />}
      {cameraActive && state === "ready" ? <>
        {!submitting && !failed && <span className="student-camera-guide" aria-hidden="true" />}
        <span className="absolute right-3 top-3 rounded-full bg-black/70 px-3 py-1 text-xs font-semibold tabular-nums text-white" role="timer">Camera · {remaining}s</span>
        <span className="absolute inset-x-3 bottom-3 rounded-xl bg-black/75 px-3 py-2 text-center text-sm text-white">{message}</span>
      </> : <div className="student-camera-message">{submitting ? <LoaderCircle aria-hidden="true" className="motion-safe:animate-spin" size={28} /> : state === "error" ? <CameraOff aria-hidden="true" size={28} /> : <ScanFace aria-hidden="true" size={28} />}<p>{message}</p></div>}
    </div>
    <div className="flex items-start justify-between gap-3">
      <p role={state === "error" ? "alert" : "status"} className="text-sm leading-6 text-muted-foreground">{message}</p>
      {cameraActive && state === "ready" && !submitting && !failed && <span className="shrink-0 rounded-md bg-muted px-2 py-1 text-xs font-semibold tabular-nums" aria-hidden="true">{Math.min(2.4, recordedMs / 1000).toFixed(1)} / 2,4 giây</span>}
    </div>
    {cameraActive && state === "ready" && !submitting && !failed && <progress aria-label="Tiến trình thu video khuôn mặt" max={RECORDING_MS} value={recordedMs} className="student-scan-progress" />}
    <p className="text-xs leading-5 text-muted-foreground">Chỉ ghi video ngắn để xác thực, không ghi âm. Trường hợp cần kiểm tra thêm sẽ gửi giảng viên duyệt.</p>
    {(state === "error" || expired) && enabled && visible && !submitting && !failed && (
      <Button variant="outline" className="min-h-11" onClick={retryCamera}><RefreshCw aria-hidden="true" />Mở lại camera</Button>
    )}
  </div>;
}
