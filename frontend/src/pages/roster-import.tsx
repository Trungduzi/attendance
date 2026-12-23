import { type FormEvent, useRef, useState } from "react";

import api from "@/services/api/axios";
import { useQueryClient } from "@tanstack/react-query";
import { FileSpreadsheet } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

import { academicRoot, studyLabels } from "./admin/academic-data";
import { AcademicSelect, Field } from "./admin/academic-ui";
import { type RosterRow, readRosterExcel } from "./roster-excel";
import { errorMessage } from "./teacher/teacher-data";

type Existing = {
  mssv: string;
  active: boolean;
  name?: string;
  className?: string | null;
  courseYear?: string | null;
  hasClass?: boolean;
};
type Preview = { existing: Existing[]; missing: string[] };
type Review = { filename: string; existing: Existing[]; missing: RosterRow[] };
type ImportProps = {
  courseId: string;
  code: string;
  teacher?: boolean;
  saving: boolean;
  setSaving: (busy: boolean) => void;
  close: () => void;
};

const fields = [
  ["name", "Họ và tên", 255],
  ["className", "Lớp hành chính", 100],
  ["courseYear", "Khóa", 20],
  ["email", "Email", 255]
] as const;

function ProposedStudent({
  row,
  checked,
  toggle,
  teacher
}: {
  row: RosterRow;
  checked: boolean;
  toggle: () => void;
  teacher: boolean;
}) {
  const [draft, setDraft] = useState(() => ({ ...row, email: row.email || row.mssv + "@actvn.edu.vn" }));
  return (
    <li className="px-3">
      <label className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 py-2">
        {!teacher && (
          <input
            type="checkbox"
            className="size-4 accent-primary"
            checked={checked}
            onChange={toggle}
            aria-label={"Tạo hồ sơ " + row.mssv}
          />
        )}
        <strong>{row.mssv}</strong>
        <span className="min-w-0 flex-1 break-words">{draft.name || "Thiếu họ tên"}</span>
        {!checked && draft.className && <span>{draft.className}</span>}
      </label>
      {checked && (
        <div className="grid gap-2 pb-3 sm:grid-cols-2">
          {fields.map(([key, label, max]) => (
            <Field key={key} id={key + "-" + row.mssv} label={label + (key === "name" ? " *" : "")}>
              <Input
                id={key + "-" + row.mssv}
                name={key + "-" + row.mssv}
                type={key === "email" ? "email" : "text"}
                required={key === "name"}
                maxLength={max}
                value={draft[key]}
                onChange={(event) => setDraft({ ...draft, [key]: event.target.value })}
              />
            </Field>
          ))}
        </div>
      )}
    </li>
  );
}

export function RosterImport({ courseId, code, teacher = false, saving, setSaving, close }: ImportProps) {
  const client = useQueryClient();
  const root = (teacher ? "/teacher/classes/" : academicRoot + "/classes/") + courseId + "/enrollments";
  const [codes, setCodes] = useState("");
  const [review, setReview] = useState<Review | null>(null);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState("");
  const password = useRef<HTMLInputElement>(null);
  const [selected, setSelected] = useState(new Set<string>());
  const available = review?.existing.filter((s) => !s.active).map((s) => s.mssv) ?? [];
  const assigned = review?.existing.filter((s) => s.className?.trim() || s.hasClass).length ?? 0;
  const missing = review?.missing ?? [];
  const newCodes = missing.map((s) => s.mssv);
  const toCreate = teacher ? [] : newCodes.filter((id) => selected.has(id));
  const mssvs = review ? available.filter((id) => selected.has(id)) : codes.split(/[\s,;]+/).filter(Boolean);
  const count = mssvs.length + toCreate.length;

  function reset() {
    setError("");
    setReview(null);
    setSelected(new Set());
  }
  async function preview(file: File) {
    reset();
    setReading(true);
    try {
      const rows = await readRosterExcel(file, code);
      const byCode = new Map(rows.map((row) => [row.mssv, row]));
      const { data } = await api.post<Preview>(
        root + "/preview",
        { mssvs: rows.map((row) => row.mssv) },
        { silent: true }
      );
      const existing = data.existing.map((s) => ({ ...s, name: s.name || byCode.get(s.mssv)?.name }));
      setSelected(new Set(existing.filter((s) => !s.active).map((s) => s.mssv)));
      setReview({ filename: file.name, existing, missing: data.missing.map((id) => byCode.get(id)!) });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setReading(false);
    }
  }

  function toggle(ids: string[]) {
    setSelected((prev) => {
      const next = new Set(prev);
      const remove = ids.every((id) => prev.has(id));
      for (const id of ids) {
        if (remove) next.delete(id);
        else next.add(id);
      }
      return next;
    });
    setError("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!count || reading || saving) return;
    const form = new FormData(event.currentTarget);
    const studyType = form.get("studyType");
    const newStudents = toCreate.map((mssv) => ({
      mssv,
      ...Object.fromEntries(fields.map(([key]) => [key, String(form.get(key + "-" + mssv) ?? "").trim()]))
    }));
    const confirmation = password.current?.value;
    if (password.current) password.current.value = "";
    setSaving(true);
    setError("");
    try {
      const confirmImport = review && !teacher;
      const { data } = await api.post<{ created: number; skipped: number; newProfiles?: number }>(
        root + (confirmImport ? "/confirm" : ""),
        confirmImport ? { mssvs, studyType, newStudents, password: confirmation } : { mssvs, studyType },
        { silent: true, timeout: newStudents.length ? 300000 : 60000 }
      );
      await Promise.all(
        [["academic"], ["teacher"], ["admin", "directory"]].map((queryKey) => client.invalidateQueries({ queryKey }))
      );
      toast.success(
        (data.newProfiles ? "Đã tạo " + data.newProfiles + " hồ sơ và thêm " : "Đã thêm ") +
          data.created +
          " sinh viên vào " +
          code +
          (data.skipped ? ". Bỏ qua " + data.skipped + " sinh viên đã đăng ký." : "")
      );
      close();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="min-w-0 space-y-4 text-sm" onSubmit={submit}>
      <fieldset disabled={saving} className="min-w-0 space-y-4">
        {!review ? (
          <>
            <label className="relative flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-center transition-colors hover:border-emerald-500 hover:bg-emerald-50/50 focus-within:ring-2 focus-within:ring-primary">
              <FileSpreadsheet aria-hidden="true" className="size-7 text-emerald-700" />
              <span className="font-semibold text-slate-900">{reading ? "Đang đọc tệp…" : "Chọn hoặc kéo tệp Excel vào đây"}</span>
              <span className="text-xs text-slate-600">.xlsx, .xls · Bắt buộc có cột MSSV</span>
              <input
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                id="excel-roster"
                type="file"
                accept=".xlsx,.xls"
                disabled={reading}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void preview(file);
                  event.target.value = "";
                }}
              />
            </label>
            <p className="text-xs leading-5 text-slate-600">
              Có thể thêm Họ tên, Lớp hành chính, Khóa và Email. Nếu có cột Lớp HP, chỉ lấy sinh viên của lớp đang mở.
            </p>
            {reading ? (
              <p role="status">Đang đối chiếu MSSV với hệ thống…</p>
            ) : (
              <Field label="Hoặc nhập MSSV đã có hồ sơ" id="codes">
                <textarea
                  id="codes"
                  rows={4}
                  placeholder="Mỗi mã một dòng hoặc cách nhau bằng dấu phẩy"
                  className="min-h-24 w-full resize-y rounded-xl border border-input p-3 outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
                  value={codes}
                  onChange={(e) => {
                    setCodes(e.target.value);
                    setError("");
                  }}
                />
              </Field>
            )}
          </>
        ) : (
          <>
            <div className="flex min-w-0 items-center gap-3 rounded-xl bg-slate-100 p-3 font-medium" role="status">
              <FileSpreadsheet className="size-5 shrink-0 text-emerald-700" aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate" title={review.filename}>
                {review.filename}
              </span>
              <span className="shrink-0 text-xs font-medium">{review.existing.length + missing.length} MSSV</span>
              <Button type="button" variant="outline" size="sm" onClick={reset}>
                Đổi tệp
              </Button>
            </div>
            <section className="overflow-hidden rounded-xl border">
              <div className="flex flex-wrap items-center justify-between gap-x-2 bg-emerald-50 px-3 py-1 text-emerald-900">
                <h3 className="py-2 font-semibold">Đã có hồ sơ ({review.existing.length})</h3>
                {!!available.length && (
                  <Button type="button" variant="ghost" size="sm" onClick={() => toggle(available)}>
                    {mssvs.length === available.length ? "Bỏ chọn tất cả" : "Chọn tất cả"}
                  </Button>
                )}
              </div>
              {!!review.existing.length && (
                <p className="px-3 pt-2 text-xs text-slate-600">
                  {assigned} đã có lớp hành chính · {review.existing.length - assigned} chưa xếp lớp ·{" "}
                  {review.existing.length - available.length} đã đăng ký học phần
                </p>
              )}
              <ul className="max-h-48 divide-y overflow-y-auto">
                {review.existing.map((s) => (
                  <li key={s.mssv}>
                    <label className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2">
                      <input
                        type="checkbox"
                        disabled={s.active}
                        checked={selected.has(s.mssv)}
                        className="size-4 accent-primary"
                        aria-label={"Thêm " + s.mssv}
                        onChange={() => toggle([s.mssv])}
                      />
                      <span className="min-w-0 flex-1 break-words">
                        <strong>{s.mssv}</strong> {s.name}
                      </span>
                      <span className="text-xs text-slate-600">
                        {s.className?.trim() || (s.hasClass ? "Đã có lớp hành chính" : "Chưa xếp lớp hành chính")}
                        {s.courseYear && " · " + s.courseYear}
                      </span>
                      {s.active && <span className="rounded-full bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-800">Đã đăng ký</span>}
                    </label>
                  </li>
                ))}
              </ul>
              {!!review.existing.length && (
                <p className="border-t px-3 py-2 text-xs text-slate-600">
                  Đã chọn {mssvs.length} sinh viên. Hệ thống giữ nguyên hồ sơ và bỏ qua sinh viên đã đăng ký.
                </p>
              )}
            </section>
            <section className="overflow-hidden rounded-xl border">
              <div className="flex flex-wrap items-center justify-between gap-x-2 bg-amber-50 px-3 py-1 text-amber-950">
                <h3 className="py-2 font-semibold">Chưa có trong hệ thống ({missing.length})</h3>
                {!teacher && !!missing.length && (
                  <Button type="button" size="sm" variant="ghost" onClick={() => toggle(newCodes)}>
                    {toCreate.length === missing.length ? "Bỏ chọn tạo mới" : "Chọn tạo tất cả"}
                  </Button>
                )}
              </div>
              {!!missing.length && (
                <p className="px-3 py-2 text-xs leading-5 text-slate-700">
                  {teacher ? (
                    "Hãy đề nghị quản trị viên tạo hồ sơ cho các MSSV này trước khi đăng ký học phần."
                  ) : (
                    <>
                      Đề xuất tạo hồ sơ mới cho các MSSV dưới đây. Chọn sinh viên và bổ sung họ tên nếu thiếu.{" "}
                      <strong>Tạo mới cần mật khẩu xác nhận của quản trị viên.</strong>
                    </>
                  )}
                </p>
              )}
              <ul className="max-h-72 divide-y overflow-y-auto">
                {missing.map((row) => (
                  <ProposedStudent
                    key={row.mssv}
                    row={row}
                    checked={selected.has(row.mssv)}
                    toggle={() => toggle([row.mssv])}
                    teacher={teacher}
                  />
                ))}
              </ul>
            </section>
            {!!toCreate.length && (
              <div className="space-y-2 rounded-xl bg-amber-50 p-3 text-amber-950">
                <p>
                  Hệ thống sẽ tạo <strong>{toCreate.length} hồ sơ và tài khoản mới</strong> với mật khẩu mặc định
                  123456, sau đó thêm vào lớp <strong>{code}</strong>.
                </p>
                <Field label="Mật khẩu xác nhận của quản trị viên" id="import-password">
                  <Input ref={password} type="password" id="import-password" autoComplete="current-password" required />
                </Field>
              </div>
            )}
          </>
        )}
        <Field label="Loại đăng ký" id="study-type">
          <AcademicSelect name="studyType" id="study-type">
            {Object.entries(studyLabels).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </AcademicSelect>
        </Field>
      </fieldset>
      {error && (
        <p className="rounded-lg bg-rose-50 p-3 text-rose-800" role="alert">
          {error}
        </p>
      )}
      <DialogFooter>
        <Button type="button" variant="outline" disabled={saving} onClick={close}>
          Hủy
        </Button>
        <Button type="submit" className="whitespace-normal" disabled={!count || reading || saving}>
          {saving
            ? "Đang lưu…"
            : toCreate.length
              ? "Tạo " + toCreate.length + " hồ sơ và thêm " + count + " sinh viên"
              : review
                ? "Thêm " + count + " sinh viên vào lớp"
                : "Thêm vào lớp"}
        </Button>
      </DialogFooter>
    </form>
  );
}
