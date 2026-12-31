import { useEffect, useRef, useState } from "react";
import { CameraOff, RefreshCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";

export function QrScanner({ onScan, onClose }: { onScan: (code: string) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const onScanRef = useRef(onScan);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [paused, setPaused] = useState(() => document.hidden);
  const [ready, setReady] = useState(false);

  useEffect(() => { onScanRef.current = onScan; }, [onScan]);

  useEffect(() => {
    if (paused) return;
    let stream: MediaStream | undefined;
    let stopped = false;
    let animation = 0;
    let lastFrame = 0;
    const canvas = document.createElement("canvas");
    const stop = () => { stopped = true; cancelAnimationFrame(animation); stream?.getTracks().forEach((track) => track.stop()); };
    const pauseWhenHidden = () => { if (document.hidden) { stop(); setPaused(true); setReady(false); } };
    document.addEventListener("visibilitychange", pauseWhenHidden);
    const start = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error("Trình duyệt chưa hỗ trợ camera hoặc trang chưa dùng HTTPS.");
        const { default: jsQR } = await import("jsqr");
        if (stopped) return;
        const acquired = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
        if (stopped) { acquired.getTracks().forEach((track) => track.stop()); return; }
        stream = acquired;
        const element = video.current;
        if (!element) { stop(); return; }
        element.srcObject = stream;
        await element.play();
        if (stopped) return;
        setReady(true);
        stream.getVideoTracks().forEach((track) => track.addEventListener("ended", () => {
          if (!stopped) { stop(); setError("Camera đã ngắt kết nối. Vui lòng mở lại."); }
        }, { once: true }));
        const scan = (now: number) => {
          if (stopped) return;
          if (now - lastFrame >= 200 && element.readyState >= 2 && element.videoWidth && element.videoHeight) {
            lastFrame = now;
            const scale = Math.min(1, 960 / element.videoWidth);
            canvas.width = Math.round(element.videoWidth * scale);
            canvas.height = Math.round(element.videoHeight * scale);
            const context = canvas.getContext("2d", { willReadFrequently: true });
            if (context) {
              context.drawImage(element, 0, 0, canvas.width, canvas.height);
              const frame = context.getImageData(0, 0, canvas.width, canvas.height);
              const result = jsQR(frame.data, frame.width, frame.height, { inversionAttempts: "attemptBoth" });
              if (result?.data) { stop(); onScanRef.current(result.data); return; }
            }
          }
          animation = requestAnimationFrame(scan);
        };
        animation = requestAnimationFrame(scan);
      } catch (e) {
        stream?.getTracks().forEach((track) => track.stop());
        if (!stopped) setError(e instanceof Error && e.name !== "NotAllowedError" ? e.message : "Không mở được camera. Hãy cho phép truy cập camera và thử lại.");
      }
    };
    void start();
    return () => { stop(); document.removeEventListener("visibilitychange", pauseWhenHidden); };
  }, [attempt, paused]);

  return <div className="mt-4 space-y-3 rounded-xl border bg-slate-950 p-3 text-white">
    <div className="flex items-center justify-between gap-3"><p className="text-sm font-semibold">Đưa mã QR của giảng viên vào khung</p><Button variant="ghost" size="icon" onClick={onClose} aria-label="Đóng camera quét mã" className="size-11 text-white hover:text-slate-900"><X aria-hidden="true" /></Button></div>
    {error || paused ? <div role={error ? "alert" : "status"} className="flex items-center gap-2 rounded-lg bg-slate-800 p-4 text-sm"><CameraOff aria-hidden="true" />{error || "Đã tạm dừng camera khi rời trang."}</div> : <div className="relative overflow-hidden rounded-lg bg-black"><video ref={video} className="aspect-video w-full object-cover" autoPlay muted playsInline /><span aria-hidden="true" className="pointer-events-none absolute inset-0 m-auto h-40 w-40 rounded-xl border-2 border-white/80" />{!ready && <p role="status" className="absolute inset-x-0 bottom-4 text-center text-sm">Đang mở camera…</p>}</div>}
    {(error || paused) && <Button variant="outline" className="min-h-11 text-foreground" onClick={() => { setError(""); setReady(false); setPaused(false); setAttempt((value) => value + 1); }}><RefreshCw aria-hidden="true" />Mở lại camera</Button>}
    <p className="text-xs text-slate-300">Camera sẽ tự đóng sau khi đọc được mã. Có thể dán mã bên dưới nếu không quét được.</p>
  </div>;
}
