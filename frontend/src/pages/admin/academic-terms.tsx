import { useState } from "react";

import { formatSchoolDate } from "@/pages/teacher/teacher-data";
import { ErrorNotice } from "@/pages/teacher/teacher-ui";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowUpRight, LockKeyhole, Plus, UnlockKeyhole } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { toast } from "sonner";

import { PageHeader } from "@/components/common/page-sections";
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

import { type Term, academicApi, academicRoot, useTerms } from "./academic-data";
import { AcademicEmpty, Field } from "./academic-ui";

export default function AcademicTermsPage() {
  const terms = useTerms();
  const client = useQueryClient();
  const location = useLocation();
  const [creating, setCreating] = useState(location.state?.createTerm === true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [locking, setLocking] = useState<Term | null>(null);
  const [form, setForm] = useState({ academicYear: "", name: "", startDate: "", endDate: "" });
  const refresh = async () => {
    await client.invalidateQueries({ queryKey: ["academic"] });
  };
  const create = useMutation({
    mutationFn: () =>
      academicApi.request({
        method: editingId ? "PUT" : "POST",
        url: `${academicRoot}/terms${editingId ? `/${editingId}` : ""}`,
        data: { ...form, academicYear: form.academicYear.trim().replace(/\s*[–—-]\s*/g, "-"), name: form.name.trim() },
        silent: true
      }),
    onSuccess: async () => {
      await refresh();
      setCreating(false);
      setForm({ academicYear: "", name: "", startDate: "", endDate: "" });
      toast.success(editingId ? "Đã cập nhật học kỳ" : "Đã tạo học kỳ");
    }
  });
  const lock = useMutation({
    mutationFn: () =>
      academicApi.patch(`${academicRoot}/terms/${locking!.id}`, { closed: !locking!.closed }, { silent: true }),
    onSuccess: async () => {
      await refresh();
      setLocking(null);
      toast.success("Đã cập nhật trạng thái học kỳ");
    }
  });
  const years = [...new Set(terms.data?.map((t) => t.academicYear))];
  return (
    <div className="workspace-page">
      <PageHeader
        title="Năm học & học kỳ"
        description="Mở các đợt học chính, học hè hoặc học lại. Mỗi đợt có thời gian riêng để phân tách lớp và lịch sử điểm danh."
        actions={
          <Button
            onClick={() => {
              create.reset();
              setEditingId(null);
              setForm({ academicYear: "", name: "", startDate: "", endDate: "" });
              setCreating(true);
            }}
          >
            <Plus />
            Tạo học kỳ
          </Button>
        }
      />
      <div className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm leading-6 text-amber-900">
        Năm học → Học kỳ / đợt học → Lớp học phần → Buổi điểm danh. Sinh viên học lại đăng ký vào lớp mở ở học kỳ mới
        bằng cùng MSSV.
      </div>
      {terms.isError && <ErrorNotice error={terms.error} retry={() => void terms.refetch()} />}
      {terms.isPending && <AcademicEmpty>Đang tải học kỳ…</AcademicEmpty>}
      {terms.data?.length === 0 && (
        <section className="workspace-panel">
          <AcademicEmpty>
            Chưa có học kỳ. Tạo học kỳ đầu tiên, sau đó mở lớp hoặc phân kỳ cho các lớp hiện có.
          </AcademicEmpty>
          <div className="pb-6 text-center">
            <Button asChild variant="outline">
              <Link to="/admin/course-classes?termId=legacy">Xem các lớp chưa phân kỳ</Link>
            </Button>
          </div>
        </section>
      )}
      {years.map((year) => (
        <section key={year} className="workspace-panel overflow-hidden">
          <div className="flex items-center justify-between border-b px-5 py-4">
            <h2 className="text-lg font-bold">{year}</h2>
            <span className="text-xs text-slate-500">
              {terms.data?.filter((t) => t.academicYear === year).length} học kỳ / đợt học
            </span>
          </div>
          <div className="divide-y">
            {terms.data
              ?.filter((t) => t.academicYear === year)
              .map((term) => (
                <div key={term.id} className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                  <div>
                    <div className="flex flex-wrap items-center gap-3">
                      <h3 className="font-semibold">{term.name}</h3>
                      <span
                        className={`rounded-sm px-2.5 py-1 text-[11px] font-semibold ${term.closed ? "bg-slate-100 text-slate-600" : "bg-emerald-50 text-emerald-800"}`}
                      >
                        {term.closed ? "Đã khóa" : "Đang quản lý"}
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-slate-500">
                      {formatSchoolDate(term.startDate)} — {formatSchoolDate(term.endDate)}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button asChild variant="outline">
                      <Link to={`/admin/course-classes?termId=${term.id}`}>
                        Xem lớp
                        <ArrowUpRight />
                      </Link>
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={() => {
                        lock.reset();
                        setLocking(term);
                      }}
                    >
                      {term.closed ? <UnlockKeyhole /> : <LockKeyhole />}
                      {term.closed ? "Mở khóa" : "Khóa học kỳ"}
                    </Button>
                    <Button
                      variant="ghost"
                      disabled={term.closed}
                      onClick={() => {
                        create.reset();
                        setEditingId(term.id);
                        setForm({
                          academicYear: term.academicYear,
                          name: term.name,
                          startDate: term.startDate,
                          endDate: term.endDate
                        });
                        setCreating(true);
                      }}
                    >
                      Chỉnh sửa
                    </Button>
                  </div>
                </div>
              ))}
          </div>
        </section>
      ))}
      {creating && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open && !create.isPending) setCreating(false);
          }}
        >
          <DialogContent className="max-h-[90dvh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editingId ? "Chỉnh sửa học kỳ / đợt học" : "Tạo học kỳ / đợt học"}</DialogTitle>
              <DialogDescription>
                Có thể tạo học kỳ chính, học hè hoặc đợt học bổ sung trong cùng năm học.
              </DialogDescription>
            </DialogHeader>
            <form
              className="space-y-5"
              onSubmit={(e) => {
                e.preventDefault();
                if (!form.name.trim() || !form.academicYear.trim()) {
                  toast.error("Vui lòng nhập năm học và tên học kỳ");
                  return;
                }
                create.mutate();
              }}
            >
              <datalist id="academic-years">
                {years.map((year) => (
                  <option key={year} value={year} />
                ))}
              </datalist>
              <datalist id="term-names">
                {["Học kỳ 1", "Học kỳ 2", "Học kỳ hè"].map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
              <div className="grid gap-4 sm:grid-cols-2">
                {(
                  [
                    { key: "academicYear", label: "Năm học", placeholder: "VD: 2026-2027", type: "text", max: 30 },
                    { key: "name", label: "Tên học kỳ / đợt", placeholder: "VD: Học kỳ 1", type: "text", max: 80 },
                    { key: "startDate", label: "Ngày bắt đầu", type: "date" },
                    { key: "endDate", label: "Ngày kết thúc", type: "date" }
                  ] as const
                ).map((f) => (
                  <Field key={f.key} id={`term-${f.key}`} label={f.label}>
                    <Input
                      id={`term-${f.key}`}
                      list={f.key === "academicYear" ? "academic-years" : f.key === "name" ? "term-names" : undefined}
                      type={f.type}
                      required
                      maxLength={"max" in f ? f.max : undefined}
                      placeholder={"placeholder" in f ? f.placeholder : undefined}
                      min={f.key === "endDate" ? form.startDate : undefined}
                      value={form[f.key]}
                      onChange={(e) => setForm({ ...form, [f.key]: e.currentTarget.value })}
                    />
                  </Field>
                ))}
              </div>
              {create.isError && <ErrorNotice error={create.error} />}
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setCreating(false)} disabled={create.isPending}>
                  Hủy
                </Button>
                <Button type="submit" disabled={create.isPending}>
                  {create.isPending ? "Đang lưu…" : editingId ? "Lưu học kỳ" : "Tạo học kỳ"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}
      {locking && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open && !lock.isPending) setLocking(null);
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {locking.closed ? "Mở khóa" : "Khóa"} {locking.name}
              </DialogTitle>
              <DialogDescription>
                {locking.closed
                  ? "Cho phép tiếp tục quản lý lớp, đăng ký học và mở phiên điểm danh."
                  : "Dừng mở lớp, sửa đăng ký học và mở phiên mới. Báo cáo vẫn xem được; điều chỉnh điểm danh vẫn lưu người thực hiện và lý do."}
              </DialogDescription>
            </DialogHeader>
            {lock.isError && <ErrorNotice error={lock.error} />}
            <DialogFooter>
              <Button variant="outline" onClick={() => setLocking(null)} disabled={lock.isPending}>
                Hủy
              </Button>
              <Button disabled={lock.isPending} onClick={() => lock.mutate()}>
                {lock.isPending ? "Đang lưu…" : locking.closed ? "Mở khóa học kỳ" : "Khóa học kỳ"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
