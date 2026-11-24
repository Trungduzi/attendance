import { useState } from "react";

import { formatSchoolDate } from "@/pages/teacher/teacher-data";
import { ErrorNotice } from "@/pages/teacher/teacher-ui";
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

import { type Lesson, academicApi, academicRoot } from "./academic-data";
import { Field } from "./academic-ui";

export function AcademicReconcile({
  classId,
  lesson,
  onClose,
  onSaved
}: {
  classId: string;
  lesson: Lesson;
  onClose: () => void;
  onSaved: (sessionId: string) => void;
}) {
  const [present, setPresent] = useState("");
  const [late, setLate] = useState("");
  const [absent, setAbsent] = useState("");
  const [reason, setReason] = useState("");
  const [verified, setVerified] = useState(false);
  const client = useQueryClient();
  const entries = [
    ...present
      .split(/[\s,;]+/)
      .filter(Boolean)
      .map((mssv) => ({ mssv, status: "PRESENT" })),
    ...late
      .split(/[\s,;]+/)
      .filter(Boolean)
      .map((mssv) => ({ mssv, status: "LATE" })),
    ...absent
      .split(/[\s,;]+/)
      .filter(Boolean)
      .map((mssv) => ({ mssv, status: "ABSENT" }))
  ];
  const save = useMutation({
    mutationFn: async () =>
      (
        await academicApi.post<{ sessionId: string }>(
          `${academicRoot}/classes/${classId}/schedules/${lesson.scheduleId}/reconcile`,
          { reason, entries },
          { silent: true }
        )
      ).data,
    onSuccess: async (data) => {
      await client.invalidateQueries({ queryKey: ["academic"] });
      await client.invalidateQueries({ queryKey: ["teacher"] });
      toast.success("Đã lưu biên bản điểm danh bổ sung");
      onSaved(data.sessionId);
      onClose();
    }
  });
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !save.isPending) onClose();
      }}
    >
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Lập biên bản điểm danh bổ sung</DialogTitle>
          <DialogDescription>
            Buổi {formatSchoolDate(lesson.date)} · Tiết {lesson.startTiet}–{lesson.endTiet}. Dành cho buổi chưa có phiên
            điểm danh, đã được admin xác minh.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
        >
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-6 text-amber-900">
            Nhập đầy đủ danh sách thực tế của buổi học. Chỉ các MSSV bên dưới được ghi vào biên bản; sinh viên không có
            trong biên bản sẽ không bị tự đánh dấu vắng. Mỗi MSSV chỉ thuộc một trạng thái.
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              { key: "present", label: "MSSV có mặt", value: present, set: setPresent },
              { key: "late", label: "MSSV đi muộn", value: late, set: setLate },
              { key: "absent", label: "MSSV vắng", value: absent, set: setAbsent }
            ].map((f) => (
              <Field
                key={f.key}
                label={f.label}
                id={`reconcile-${f.key}`}
                hint="Mỗi mã một dòng hoặc cách bằng dấu phẩy."
              >
                <textarea
                  id={`reconcile-${f.key}`}
                  rows={6}
                  className="w-full rounded-xl border border-input p-3 text-sm"
                  value={f.value}
                  onChange={(e) => {
                    f.set(e.target.value);
                    setVerified(false);
                  }}
                />
              </Field>
            ))}
          </div>
          <Field label="Lý do và căn cứ xác minh" id="reconcile-reason">
            <textarea
              id="reconcile-reason"
              rows={3}
              required
              maxLength={1000}
              className="w-full rounded-xl border border-input p-3 text-sm"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Ví dụ: Đối chiếu danh sách ký tên của buổi học…"
            />
          </Field>
          <label className="flex items-start gap-3 rounded-xl border p-3 text-sm leading-6">
            <input
              type="checkbox"
              className="mt-1"
              checked={verified}
              onChange={(e) => setVerified(e.target.checked)}
            />
            Đã kiểm tra đầy đủ danh sách {entries.length} sinh viên và xác nhận kết quả theo biên bản thực tế.
          </label>
          {save.isError && <ErrorNotice error={save.error} />}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={save.isPending} onClick={onClose}>
              Hủy
            </Button>
            <Button type="submit" disabled={save.isPending || !verified || !entries.length || !reason.trim()}>
              {save.isPending ? "Đang lưu…" : "Chốt biên bản bổ sung"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
