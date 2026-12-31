import { useState } from "react";

import axiosInstance from "@/services/api/axios";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";

import type { AttendanceRow } from "./teacher-data";

export function AttendanceAdjustmentDialog({ record, onClose }: { record: AttendanceRow; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<"PRESENT" | "LATE" | "ABSENT" | "RETRY">(
    record.status === "LATE"
      ? "LATE"
      : record.status === "RETRY"
        ? "RETRY"
        : record.status === "PRESENT"
          ? "PRESENT"
          : "ABSENT"
  );
  const [reason, setReason] = useState("");
  const update = useMutation({
    mutationFn: async () => {
      await axiosInstance.put(
        `/teacher/sessions/${record.sessionId}/students/${record.studentId}/attendance`,
        { status, reason: reason.trim() },
        { silent: true }
      );
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["teacher"] });
      await queryClient.invalidateQueries({ queryKey: ["academic"] });
      toast.success("Đã lưu điều chỉnh điểm danh.");
      onClose();
    }
  });
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !update.isPending) onClose();
      }}
    >
      <DialogContent className="max-w-[calc(100%_-_2rem)] sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Điều chỉnh điểm danh</DialogTitle>
          <DialogDescription>
            {record.name} · {record.mssv}. Thay đổi được lưu kèm người thực hiện và lý do.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <label htmlFor="adjust-status" className="text-sm font-semibold">
              Trạng thái mới
            </label>
            <select
              id="adjust-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as "PRESENT" | "LATE" | "ABSENT" | "RETRY")}
              className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
            >
              <option value="PRESENT">Có mặt</option>
              <option value="LATE">Đi muộn</option>
              <option value="ABSENT">Vắng</option>
              <option value="RETRY">Yêu cầu điểm danh lại</option>
            </select>
            {status === "RETRY" && (
              <p className="text-xs text-slate-600">
                Sinh viên cần gửi ảnh mới khi phiên đang mở. Nếu phiên đã đóng, hãy mở lại phiên để sinh viên thực hiện.
              </p>
            )}
          </div>
          <div className="space-y-2">
            <label htmlFor="adjust-reason" className="text-sm font-semibold">
              Lý do điều chỉnh
            </label>
            <textarea
              id="adjust-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={1000}
              rows={3}
              placeholder="Ví dụ: Đã xác minh sinh viên có mặt"
              className="w-full rounded-lg border border-slate-300 bg-white p-3 text-sm"
              required
            />
            <p className="text-xs text-slate-600">Lý do sẽ được lưu trong báo cáo và lịch sử điều chỉnh.</p>
          </div>
          {update.isError && (
            <p role="alert" className="text-sm text-rose-700">
              {update.error.message}
            </p>
          )}
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" className="min-h-11" disabled={update.isPending} onClick={onClose}>
            Hủy
          </Button>
          <Button className="min-h-11" disabled={!reason.trim() || update.isPending} onClick={() => update.mutate()}>
            {update.isPending ? "Đang lưu…" : "Lưu điều chỉnh"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
