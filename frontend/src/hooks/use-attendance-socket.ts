import { useEffect } from "react";

import socketService from "@/services/api/socket";
import { useCurrentUserStore } from "@/store/current-user.store";

export interface AttendanceSocketPayload {
  type: string;
  sessionId: string;
  studentId?: string;
  mssv?: string;
  name?: string;
  status?: string;
  distanceM?: number;
  faceConfidence?: number;
  createdAt?: string;
}

export function useAttendanceSocket(sessionId: string | undefined, onMessage: (payload: AttendanceSocketPayload) => void) {
  useEffect(() => {
    if (!sessionId) return;
    const token = useCurrentUserStore.getState().user?.access_token;
    // derive WSS URL fallback if not set: use VITE_BASE_BE
    const wssEnv = (import.meta.env.VITE_WSS_URL as string | undefined) || "";
    if (!wssEnv) {
      // patch socketService brokerURL fallback dynamically: if SOCKET_URL is falsy, socketService will use ws://localhost:8080/ws
      // but socket.ts already reads at import time, so we ensure fallback via window
      // we rely on connect patching SOCKET_URL if needed - handled in socket.ts update
    }
    socketService.connect(token);
    const topic = `/topic/session/${sessionId}`;
    const name = `attendance-${sessionId}`;
    const handler = (body: unknown) => {
      onMessage(body as AttendanceSocketPayload);
    };
    socketService.on<AttendanceSocketPayload>({ topic, name, callback: handler });
    return () => {
      socketService.off(topic, name);
    };
  }, [sessionId, onMessage]);
}
