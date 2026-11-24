import { useState } from "react";
import type { RefObject } from "react";

import { CameraOff, RefreshCw } from "lucide-react";
import Webcam from "react-webcam";

import { Button } from "@/components/ui/button";

import "./student.css";

interface StudentCameraProps {
  cameraRef: RefObject<Webcam | null>;
  captured?: string | null;
  onReadyChange: (ready: boolean) => void;
}

export function StudentCamera({ cameraRef, captured, onReadyChange }: StudentCameraProps) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  return (
    <div className="student-camera">
      <Webcam
        key={attempt}
        ref={cameraRef}
        audio={false}
        mirrored
        screenshotFormat="image/jpeg"
        videoConstraints={{ facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } }}
        className={captured ? "invisible" : ""}
        onLoadedData={() => {
          setState("ready");
          onReadyChange(true);
        }}
        onUserMediaError={() => {
          setState("error");
          onReadyChange(false);
        }}
      />
      {captured ? (
        <img src={captured} alt="Ảnh khuôn mặt vừa chụp" />
      ) : state === "ready" ? (
        <span className="student-camera-guide" aria-hidden="true" />
      ) : (
        <div className="student-camera-message">
          {state === "error" ? (
            <>
              <CameraOff aria-hidden="true" size={26} />
              <p role="alert">Chưa mở được camera. Hãy cấp quyền camera trong trình duyệt rồi thử lại.</p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setState("loading");
                  setAttempt((value) => value + 1);
                }}
              >
                <RefreshCw aria-hidden="true" />
                Mở lại camera
              </Button>
            </>
          ) : (
            <p role="status">Đang mở camera…</p>
          )}
        </div>
      )}
    </div>
  );
}
