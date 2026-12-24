import { useState } from "react";

import { ErrorNotice } from "@/pages/teacher/teacher-ui";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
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
import { Input } from "@/components/ui/input";

import { type ClassItem, academicApi, academicRoot, useAcademicLookups, useTerms } from "./academic-data";
import { AcademicSelect, Field } from "./academic-ui";

export function AcademicClassForm({
  item,
  initialTerm,
  onClose,
  onSaved
}: {
  item?: ClassItem;
  initialTerm?: string;
  onClose: () => void;
  onSaved?: (id: string) => void;
}) {
  const terms = useTerms();
  const lookups = useAcademicLookups();
  const client = useQueryClient();
  const [form, setForm] = useState({
    termId: item?.termId || initialTerm || "",
    code: item?.code || "",
    courseCode: item?.courseCode || "",
    courseName: item?.courseName || "",
    teacherId: item?.teacherId || "",
    capacity: item?.capacity?.toString() || "",
    warningPercent: item?.warningPercent?.toString() || "20"
  });
  const change = (key: keyof typeof form, value: string) => setForm((f) => ({ ...f, [key]: value }));
  const save = useMutation({
    mutationFn: async () => {
      const body = {
        ...form,
        teacherId: form.teacherId || null,
        capacity: form.capacity ? Number(form.capacity) : null,
        warningPercent: Number(form.warningPercent)
      };
      return (
        await academicApi.request<{ id: string }>({
          method: item ? "PUT" : "POST",
          url: `${academicRoot}/classes${item ? `/${item.id}` : ""}`,
          data: body,
          silent: true
        })
      ).data;
    },
    onSuccess: async (value) => {
      await client.invalidateQueries({ queryKey: ["academic"] });
      await client.invalidateQueries({ queryKey: ["teacher"] });
      await client.invalidateQueries({ queryKey: ["admin", "directory"] });
      toast.success(item ? "Đã cập nhật lớp học phần" : "Đã mở lớp học phần");
      onClose();
      onSaved?.(value.id);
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
          <DialogTitle>{item ? "Thiết lập lớp học phần" : "Mở lớp học phần"}</DialogTitle>
          <DialogDescription>
            Mỗi lớp thuộc một học kỳ. Cùng mã lớp có thể mở lại ở học kỳ khác và giữ lịch sử riêng.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
          className="space-y-5"
        >
          {(terms.isError || lookups.isError) && <ErrorNotice error={terms.error || lookups.error} />}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Field label="Năm học · Học kỳ" id="class-term">
                <AcademicSelect
                  id="class-term"
                  required
                  value={form.termId}
                  disabled={!!item?.termId || terms.isPending}
                  onChange={(e) => change("termId", e.target.value)}
                >
                  <option value="">Chọn học kỳ</option>
                  {terms.data
                    ?.filter((t) => !t.closed || t.id === item?.termId)
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.academicYear} · {t.name}
                        {t.closed ? " · Đã khóa" : ""}
                      </option>
                    ))}
                </AcademicSelect>
              </Field>
              {!item?.termId && (
                <p className="mt-2 text-sm text-muted-foreground">
                  {terms.data?.length === 0 && "Chưa có học kỳ nào. "}
                  <Link
                    to="/admin/academic-terms"
                    state={{ createTerm: true }}
                    className="font-semibold text-primary underline underline-offset-4"
                  >
                    Tạo học kỳ
                  </Link>
                </p>
              )}
            </div>
            <Field label="Mã lớp học phần" id="class-code">
              <Input
                id="class-code"
                required
                maxLength={50}
                placeholder="VD: AT101-01"
                value={form.code}
                onChange={(e) => change("code", e.target.value)}
              />
            </Field>
            <Field label="Mã học phần" id="class-course">
              <Input
                id="class-course"
                required
                maxLength={50}
                list="course-options"
                disabled={!!item}
                placeholder="VD: AT101"
                value={form.courseCode}
                onChange={(e) => {
                  const found = lookups.data?.courses.find((c) => c.code === e.target.value);
                  setForm((f) => ({ ...f, courseCode: e.target.value, courseName: found?.name || f.courseName }));
                }}
              />
              <datalist id="course-options">
                {lookups.data?.courses.map((c) => (
                  <option key={c.id} value={c.code}>
                    {c.name}
                  </option>
                ))}
              </datalist>
            </Field>
            <div className="sm:col-span-2">
              <Field label="Tên học phần" id="class-course-name" hint="Học phần đã có sẽ dùng tên trong danh mục.">
                <Input
                  id="class-course-name"
                  required
                  maxLength={255}
                  disabled={!!item || !!lookups.data?.courses.find((c) => c.code === form.courseCode)}
                  value={form.courseName}
                  onChange={(e) => change("courseName", e.target.value)}
                />
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Field label="Giảng viên phụ trách" id="class-teacher">
                <AcademicSelect
                  id="class-teacher"
                  value={form.teacherId}
                  onChange={(e) => change("teacherId", e.target.value)}
                >
                  <option value="">Chưa phân công</option>
                  {lookups.data?.teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.code} · {t.name}
                    </option>
                  ))}
                </AcademicSelect>
              </Field>
            </div>
            <Field label="Sức chứa tối đa" id="class-capacity" hint="Để trống nếu chưa giới hạn sĩ số.">
              <Input
                id="class-capacity"
                type="number"
                min={1}
                max={10000}
                value={form.capacity}
                onChange={(e) => change("capacity", e.target.value)}
              />
            </Field>
            <Field
              label="Cảnh báo khi tỷ lệ vắng từ (%)"
              id="class-warning"
              hint="Tính trên buổi đã chốt của từng sinh viên; không tự kết luận cấm thi."
            >
              <Input
                id="class-warning"
                required
                type="number"
                min={1}
                max={100}
                value={form.warningPercent}
                onChange={(e) => change("warningPercent", e.target.value)}
              />
            </Field>
          </div>
          {save.isError && <ErrorNotice error={save.error} />}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={save.isPending} onClick={onClose}>
              Hủy
            </Button>
            <Button type="submit" disabled={save.isPending || !form.termId || terms.isError || lookups.isError}>
              {save.isPending ? "Đang lưu…" : "Lưu lớp học phần"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
