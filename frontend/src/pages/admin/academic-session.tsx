import { useState } from "react";

import { teacherApi, useTeacherSession } from "@/pages/teacher/teacher-data";
import { AttendanceStats, AttendanceTable, ErrorNotice, SessionHeading } from "@/pages/teacher/teacher-ui";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Download, RefreshCw } from "lucide-react";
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

import { saveBlob } from "./academic-data";

export function AcademicSession({ id, locked }: { id: string; locked: boolean }) {
  const detail = useTeacherSession(id);
  const client = useQueryClient();
  const [action, setAction] = useState<"close" | "reopen" | null>(null);
  const change = useMutation({
    mutationFn: () => (action === "close" ? teacherApi.close(id) : teacherApi.reopen(id)),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["teacher"] });
      await client.invalidateQueries({ queryKey: ["academic"] });
      setAction(null);
      toast.success("Đã cập nhật phiên điểm danh");
    }
  });
  const exportFile = useMutation({
    mutationFn: () => teacherApi.export(id),
    onSuccess: (blob) => saveBlob(blob, `diem-danh-${detail.data?.session.classCode}-${detail.data?.session.date}.xlsx`)
  });
  if (detail.isPending)
    return (
      <p role="status" className="p-8 text-center text-sm text-slate-500">
        Đang tải kết quả buổi học…
      </p>
    );
  if (detail.isError) return <ErrorNotice error={detail.error} retry={() => void detail.refetch()} />;
  const { session, records } = detail.data;
  return (
    <div className="space-y-5">
      <section className="workspace-panel space-y-4 p-5">
        <SessionHeading session={session} />
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => exportFile.mutate()} disabled={exportFile.isPending}>
            <Download />
            {exportFile.isPending ? "Đang tải…" : "Excel buổi học"}
          </Button>
          <Button variant="outline" disabled={detail.isFetching} onClick={() => void detail.refetch()}>
            <RefreshCw />
            Cập nhật
          </Button>
          {session.status === "OPEN" ? (
            <Button
              variant="outline"
              onClick={() => {
                change.reset();
                setAction("close");
              }}
            >
              Kết thúc điểm danh
            </Button>
          ) : session.canReopen && !locked ? (
            <Button
              variant="outline"
              onClick={() => {
                change.reset();
                setAction("reopen");
              }}
            >
              Mở lại điểm danh
            </Button>
          ) : null}
        </div>
        <p className="text-xs leading-6 text-slate-500">
          {session.status === "OPEN"
            ? "Kết quả đang cập nhật. Khi kết thúc, danh sách sinh viên và các trường hợp vắng được lưu lại."
            : "Danh sách của buổi đã chốt được giữ nguyên khi sĩ số lớp thay đổi. Mọi điều chỉnh cần lý do và được ghi vào lịch sử."}
        </p>
        {exportFile.isError && <ErrorNotice error={exportFile.error} />}
      </section>
      <AttendanceStats records={records} closed={session.status === "CLOSED"} />
      <AttendanceTable records={records} closed={session.status === "CLOSED"} />
      {action && (action === "close" ? session.status === "OPEN" : session.canReopen && !locked) && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open && !change.isPending) setAction(null);
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{action === "close" ? "Kết thúc buổi điểm danh" : "Mở lại buổi điểm danh"}</DialogTitle>
              <DialogDescription>
                {action === "close"
                  ? "Sinh viên chưa điểm danh trong danh sách của buổi sẽ được ghi nhận vắng. Có thể đối soát và điều chỉnh kèm lý do sau khi chốt."
                  : "Mở lại theo thời gian cho phép trong cấu hình điểm danh; danh sách sinh viên của buổi vẫn được giữ nguyên."}
              </DialogDescription>
            </DialogHeader>
            {change.isError && <ErrorNotice error={change.error} />}
            <DialogFooter>
              <Button variant="outline" disabled={change.isPending} onClick={() => setAction(null)}>
                Hủy
              </Button>
              <Button disabled={change.isPending} onClick={() => change.mutate()}>
                {change.isPending ? "Đang xử lý…" : "Xác nhận"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
