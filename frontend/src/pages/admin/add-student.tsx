import { useEffect, useState } from "react";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { UserPlus } from "lucide-react";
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

import { RosterImport } from "../roster-import";
import { ErrorNotice } from "../teacher/teacher-ui";
import { academicRoot, academicApi as api, studyLabels } from "./academic-data";
import { AcademicSelect, Field } from "./academic-ui";

type Target = {
  createOnly?: boolean;
  course?: { id: string; code: string };
  group?: string | null;
  year?: string | null;
  disabled?: boolean;
};
type Student = { id: string; name: string; mssv: string; className: string; courseYear: string };
export function AddStudent(props: Target) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button disabled={props.disabled} onClick={() => setOpen(true)}>
        <UserPlus />
        Thêm sinh viên
      </Button>
      {open && <StudentDialog {...props} close={() => setOpen(false)} />}
    </>
  );
}

function NewStudentFields({ initialCode, createOnly }: { initialCode: string; createOnly?: boolean }) {
  const [mssv, setMssv] = useState(initialCode);
  const [customEmail, setCustomEmail] = useState<string | null>(null);
  const defaultEmail = mssv.trim() ? `${mssv.trim()}@actvn.edu.vn` : "";

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="MSSV" id="new-code">
        <Input
          id="new-code"
          name="mssv"
          required
          maxLength={20}
          value={mssv}
          onChange={(e) => setMssv(e.target.value)}
        />
      </Field>
      <Field label="Họ và tên" id="new-name">
        <Input name="name" id="new-name" required maxLength={255} />
      </Field>
      <div className={createOnly ? "sm:col-span-2" : undefined}>
        <Field label="Email (tùy chọn)" id="new-email">
          <Input
            name="email"
            id="new-email"
            type="email"
            maxLength={255}
            placeholder="MSSV@actvn.edu.vn"
            value={customEmail ?? defaultEmail}
            onChange={(e) => setCustomEmail(e.target.value)}
          />
          {customEmail !== null && defaultEmail && (
            <button
              type="button"
              className="text-xs font-medium text-primary underline"
              onClick={() => setCustomEmail(null)}
            >
              Dùng lại email theo MSSV
            </button>
          )}
        </Field>
      </div>
      {!createOnly && (
        <Field label="Mật khẩu ban đầu" id="new-password">
          <Input
            type="password"
            autoComplete="new-password"
            name="password"
            id="new-password"
            required
            minLength={8}
            placeholder="Ít nhất 8 ký tự"
          />
        </Field>
      )}
    </div>
  );
}

function StudentDialog({ course, group, year, createOnly, close }: Target & { close: () => void }) {
  const client = useQueryClient();
  const [mode, setMode] = useState(createOnly ? "new" : "existing");
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [selected, select] = useState<Student | null>(null);
  const [importing, setImporting] = useState(false);
  const [target, setTarget] = useState(group || "");
  const [cohort, setCohort] = useState(year || "");
  const [confirmed, confirm] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setQ(search.trim()), 250);
    return () => clearTimeout(timer);
  }, [search]);
  const results = useQuery({
    queryKey: ["admin", "directory", "lookup", q],
    enabled: mode === "existing" && !!q && !selected,
    queryFn: async ({ signal }) =>
      (await api.get<Student[]>("/admin/directory/students", { params: { q }, silent: true, signal })).data
  });
  const existing = mode === "existing";
  const transfer =
    !course &&
    existing &&
    selected &&
    ((selected.className && selected.className !== target.trim()) ||
      (selected.courseYear && selected.courseYear !== cohort.trim()));
  const save = useMutation({
    mutationFn: async (form: FormData) => {
      const studyType = form.get("studyType");
      const data = { className: target.trim(), courseYear: cohort.trim() };
      if (mode === "new") {
        await api.post(
          academicRoot + "/students",
          { ...Object.fromEntries(form), ...data, courseClassId: course?.id },
          { silent: true }
        );
        return "Đã tạo hồ sơ" + (course ? " và thêm vào lớp " + course.code : "");
      }
      if (course) {
        const mssvs = [selected!.mssv];
        const { data: result } = await api.post<{ created: number; skipped: number }>(
          academicRoot + "/classes/" + course.id + "/enrollments",
          { mssvs, studyType },
          { silent: true }
        );
        return result.created
          ? "Đã thêm " + result.created + " sinh viên vào " + course.code
          : "Sinh viên đã có trong lớp";
      }
      await api.patch(
        academicRoot + "/students/" + selected!.id + "/administrative-class",
        { ...data, confirmTransfer: confirmed },
        { silent: true }
      );
      return "Đã xếp sinh viên vào lớp " + data.className;
    },
    onSuccess: async (message) => {
      await Promise.all(
        [["academic"], ["teacher"], ["admin", "directory"]].map((queryKey) => client.invalidateQueries({ queryKey }))
      );
      toast.success(message);
      close();
    }
  });
  return (
    <Dialog
      open
      onOpenChange={(v) => {
        if (!v && !save.isPending && !importing) close();
      }}
    >
      <DialogContent
        className={
          mode === "bulk"
            ? "max-h-[92dvh] grid-cols-1 p-4 sm:max-w-3xl sm:p-6"
            : "max-h-[90dvh] overflow-y-auto sm:max-w-xl"
        }
      >
        <DialogHeader>
          <DialogTitle>Thêm sinh viên{course || group ? " vào " + (course?.code || group) : ""}</DialogTitle>
          <DialogDescription>
            {createOnly
              ? "Sinh viên đăng nhập bằng MSSV và mật khẩu mặc định 123456."
              : course
                ? "Đăng ký học phần không làm thay đổi lớp hành chính."
                : "Mỗi sinh viên thuộc một lớp hành chính. Các đăng ký học phần được giữ nguyên."}
          </DialogDescription>
        </DialogHeader>
        {!createOnly && (
          <div className="flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1">
            {[
              ["existing", "Tìm sinh viên"],
              ["new", "Tạo hồ sơ mới"],
              ...(course ? [["bulk", "MSSV / Excel"]] : [])
            ].map(([key, label]) => (
              <Button
                type="button"
                key={key}
                variant={mode === key ? "default" : "ghost"}
                aria-pressed={mode === key}
                disabled={save.isPending || importing}
                className="flex-1"
                onClick={() => {
                  setMode(key);
                  save.reset();
                  confirm(false);
                }}
              >
                {label}
              </Button>
            ))}
          </div>
        )}
        {course && mode === "bulk" ? (
          <RosterImport
            key={course.id}
            courseId={course.id}
            code={course.code}
            saving={importing}
            setSaving={setImporting}
            close={close}
          />
        ) : (
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              save.mutate(new FormData(event.currentTarget));
            }}
          >
            {existing && (
              <div className="space-y-2">
                <Field label="Tìm theo MSSV hoặc họ tên" id="student-search">
                  <Input
                    id="student-search"
                    placeholder="Nhập MSSV hoặc họ tên"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      select(null);
                      confirm(false);
                      save.reset();
                    }}
                  />
                </Field>
                {selected ? (
                  <div className="rounded-lg border bg-slate-50 p-3 text-sm">
                    <strong>
                      {selected.name} · {selected.mssv}
                    </strong>
                    <p>
                      {selected.className || "Chưa xếp lớp"} · {selected.courseYear || "Chưa có khóa"}
                    </p>
                  </div>
                ) : (
                  search.trim() &&
                  (q !== search.trim() || results.isPending ? (
                    <p role="status">Đang tìm…</p>
                  ) : results.isError ? (
                    <ErrorNotice error={results.error} />
                  ) : results.data.length ? (
                    <div className="max-h-48 divide-y overflow-auto rounded-lg border">
                      {results.data.slice(0, 30).map((s) => (
                        <button
                          type="button"
                          key={s.id}
                          className="block w-full p-3 text-left text-sm hover:bg-slate-50"
                          onClick={() => {
                            select(s);
                            confirm(false);
                            if (!group) setCohort(year || s.courseYear || "");
                          }}
                        >
                          <strong>
                            {s.name} · {s.mssv}
                          </strong>
                          <br />
                          {s.className || "Chưa xếp lớp"} · {s.courseYear || "Chưa có khóa"}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm">Không tìm thấy sinh viên. Chọn “Tạo hồ sơ mới” để nhập thông tin.</p>
                  ))
                )}
              </div>
            )}
            {course && mode === "new" && (
              <div
                role="note"
                className="space-y-1 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm leading-6 text-amber-950"
              >
                <p className="font-semibold">Chỉ tạo hồ sơ mới khi sinh viên chưa có trong hệ thống</p>
                <p>
                  Khi bạn xác nhận, hệ thống sẽ tạo hồ sơ và tài khoản mới cho sinh viên, sau đó tự động thêm sinh viên
                  vào lớp học phần <strong>{course.code}</strong>.
                </p>
                <p>
                  Nếu sinh viên đã có hồ sơ, hãy chọn <strong>Tìm sinh viên</strong>.
                </p>
              </div>
            )}
            {mode === "new" && (
              <NewStudentFields
                initialCode={/^[a-zA-Z0-9_-]{1,20}$/.test(search) ? search : ""}
                createOnly={createOnly}
              />
            )}
            {(!course || mode === "new") && (
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label={course ? "Lớp hành chính (tùy chọn)" : "Lớp hành chính"} id="student-group">
                  <Input
                    id="student-group"
                    required={!course}
                    maxLength={100}
                    readOnly={!!group}
                    value={target}
                    onChange={(e) => {
                      setTarget(e.target.value);
                      confirm(false);
                    }}
                  />
                </Field>
                <Field label="Khóa" id="student-year">
                  <Input
                    id="student-year"
                    maxLength={20}
                    readOnly={!!group}
                    value={cohort}
                    onChange={(e) => {
                      setCohort(e.target.value);
                      confirm(false);
                    }}
                  />
                </Field>
              </div>
            )}
            {transfer && (
              <label className="flex items-center gap-2 rounded-lg bg-amber-50 p-3 text-sm">
                <input required type="checkbox" checked={confirmed} onChange={(e) => confirm(e.target.checked)} />
                Xác nhận thay đổi lớp hoặc khóa hiện tại của sinh viên.
              </label>
            )}
            {course && (
              <Field label="Loại đăng ký" id="study-type">
                <AcademicSelect name="studyType" id="study-type">
                  {Object.entries(studyLabels).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </AcademicSelect>
              </Field>
            )}
            {save.isError && <ErrorNotice error={save.error} />}
            <DialogFooter>
              <Button type="button" variant="outline" disabled={save.isPending} onClick={close}>
                Hủy
              </Button>
              <Button type="submit" disabled={save.isPending || (existing && !selected)}>
                {save.isPending
                  ? "Đang lưu…"
                  : createOnly
                    ? "Tạo hồ sơ mới"
                    : mode === "new"
                      ? "Tạo hồ sơ mới và thêm vào lớp"
                      : "Thêm vào lớp"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
