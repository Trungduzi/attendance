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
