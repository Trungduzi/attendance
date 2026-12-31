import { AcademicTermPicker } from "./academic-term-picker";
import { Input } from "@/components/ui/input";
import { useAcademicLookups } from "./academic-data";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ChevronDown, Plus } from "lucide-react";
import { useRef, useState } from "react";

import axiosInstance from "@/services/api/axios";
import { toast } from "sonner";

import { ExcelDropzone } from "@/components/common/ExcelDropzone";
import { FormSection, PageHeader } from "@/components/common/page-sections";
import { Button } from "@/components/ui/button";

interface RowPreview {
  rowNum: number;
  mssv: string;
  name: string;
  className: string;
  courseYear: string;
  email: string;
  errors: string[];
  valid: boolean;
  newClass: boolean;
  skipReason?: string;
}

interface PreviewData {
  totalRows: number;
  validRows: number;
  errorRows: number;
  preview: RowPreview[];
}

export default function ImportStudentsPage() {
  const lookups = useAcademicLookups();
  const classes = useQuery({
    queryKey: ["admin", "directory", "course-class-options"],
    queryFn: async ({ signal }) =>
      (await axiosInstance.get<ClassOption[]>("/admin/directory/students/course-classes", { signal })).data
  });
  return <StudentImport course courses={lookups.data?.courses} classes={classes.data} />;
}

export function AdministrativeImport() {
  return <StudentImport course={false} />;
}

type ClassOption = { code: string; courseCode: string; termId: string; archived: boolean };
type CourseOption = { code: string; name: string };

function CodePicker({ kind, options, value, onChange, disabled }: {
  kind: "course" | "class";
  options: { code: string; name?: string }[];
  value: string;
  onChange: (code: string) => void;
  disabled?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [creating, setCreating] = useState(false);
  const [filter, setFilter] = useState<string | null>(null);
  const [active, setActive] = useState(-1);
  const id = `import-${kind}-code`;
  const isCourse = kind === "course";
  const title = isCourse ? "Học phần đã có trong hệ thống" : "Lớp đã có trong hệ thống";
  const label = isCourse ? "học phần" : "lớp học phần";
  const open = filter !== null;
  const query = filter?.trim().toLowerCase();
  const matches = query
    ? options.filter(({ code, name }) => code.toLowerCase().includes(query) || name?.toLowerCase().includes(query))
    : options;

  function setSearch(text: string | null) {
    setFilter(text);
    setActive(-1);
  }

  function choose(index: number) {
    const selected = matches[index];
    setCreating(!selected);
    setSearch(null);
    if (!selected || selected.code !== value) onChange(selected?.code ?? "");
    input.current?.focus();
  }

  return (
    <div className="min-w-0">
      <label htmlFor={id}>Mã {label}</label>
      <div className="relative">
        <Input
          ref={input}
          id={id}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={open ? `${id}-list` : undefined}
          aria-activedescendant={open && active >= 0 ? `${id}-${active}` : undefined}
          autoComplete="off"
          placeholder={open ? (isCourse ? "Tìm theo mã hoặc tên học phần" : "Tìm mã lớp học phần")
            : creating ? `Nhập mã ${label} mới` : `Chọn ${label}`}
          disabled={disabled}
          className="pr-11 disabled:bg-slate-100"
          value={filter ?? value}
          maxLength={creating && !open ? 50 : undefined}
          onClick={() => {
            if (!creating && !open) setSearch("");
          }}
          onBlur={() => setSearch(null)}
          onChange={(event) => {
            if (creating && !open) onChange(event.target.value);
            else setSearch(event.target.value);
          }}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return;
            if (event.key === "Escape") setSearch(null);
            if (event.key === "Enter" && open && active >= 0) {
              event.preventDefault();
              choose(active);
            }
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              if (!open) setFilter("");
              if (event.key === "ArrowDown") setActive((active + 1) % (matches.length + 1));
              else setActive(active <= 0 ? matches.length : active - 1);
            }
          }}
        />
        <button
          type="button"
          tabIndex={-1}
          disabled={disabled}
          aria-label={`Chọn ${label} có sẵn`}
          className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-slate-600 hover:text-primary disabled:opacity-50"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            input.current?.focus();
            setSearch(open ? null : "");
          }}
        >
          <ChevronDown aria-hidden="true" className={`size-4 transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
        {open && (
          <div
            id={`${id}-list`}
            role="listbox"
            aria-label={title}
            className="absolute top-full z-20 mt-1 w-full overflow-hidden rounded-xl border bg-white shadow-lg"
            onMouseDown={(event) => event.preventDefault()}
          >
            <div className="border-b bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-700">{title}</div>
            <div className="max-h-52 overflow-y-auto p-1">
              {matches.length === 0 && (
                <p className="px-2 py-3 text-sm text-muted-foreground">
                  {query ? "Không tìm thấy kết quả" : `Chưa có ${label} nào`}
                </p>
              )}
              {matches.map(({ code, name }, index) => (
                <div
                  key={code}
                  id={`${id}-${index}`}
                  role="option"
                  aria-selected={code === value}
                  ref={active === index ? (node) => node?.scrollIntoView?.({ block: "nearest" }) : undefined}
                  className={`flex min-h-10 cursor-pointer items-center justify-between gap-2 rounded-lg px-2 py-2 text-sm wrap-anywhere hover:bg-accent ${active === index ? "bg-accent" : ""}`}
                  onClick={() => choose(index)}
                >
                  <span>
                    <span className="font-medium">{code}</span>
                    {name && <span className="block text-xs text-muted-foreground">{name}</span>}
                  </span>
                  {code === value && <Check aria-hidden="true" className="size-4 shrink-0 text-primary" />}
                </div>
              ))}
            </div>
            <div
              id={`${id}-${matches.length}`}
              role="option"
              aria-selected={false}
              className={`flex min-h-11 cursor-pointer items-center gap-2 border-t px-3 text-sm font-semibold text-primary hover:bg-accent ${active === matches.length ? "bg-accent" : ""}`}
              onClick={() => choose(matches.length)}
            >
              <Plus aria-hidden="true" className="size-4" />
              Tạo {label} mới
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function StudentImport({ course, courses = [], classes = [] }: {
  course: boolean; courses?: CourseOption[]; classes?: ClassOption[];
}) {
  const cache = useQueryClient();
  const classLabel = course ? "Lớp học phần" : "Lớp hành chính";
  const columns = course ? "MSSV | Họ tên | Khóa | Email" : `MSSV | Họ tên | ${classLabel} | Khóa | Email`;
  const [termId, setTermId] = useState("");
  const [courseCode, setCourseCode] = useState("");
  const [courseName, setCourseName] = useState("");
  const [classCode, setClassCode] = useState("");
  const existingCourse = courses.find((item) => item.code === courseCode.trim());
  const name = existingCourse?.name ?? courseName;
  const classOptions = classes.filter((item) => item.termId === termId && item.courseCode === courseCode.trim() && !item.archived);
  const showForm = !course || Boolean(termId);
  const ready = !course || Boolean(termId && courseCode.trim() && name.trim() && classCode.trim());
  const params = course ? { course, termId, courseCode: courseCode.trim(), courseName: name.trim(), classCode: classCode.trim() } : { course };
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<PreviewData | null>(null);
  const [loading, setLoading] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const skipped = preview ? preview.totalRows - preview.errorRows - preview.validRows : 0;
  const previewFile = async (f: File) => {
    setFile(f);
    setPreview(null);
    if (!ready) return;
    setLoading(true);
    try {
      const form = new FormData();
      form.append("file", f);
      const { data } = await axiosInstance.post<PreviewData>("/admin/students/import", form, {
        params,
        headers: { "Content-Type": "multipart/form-data" }
      });
      setPreview(data);
      // Skill: chỉ hiện message từ ApiResponse qua global interceptor, không toast preview thủ công
    } catch {
      setPreview(null);
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = async () => {
    if (!preview || !file || !ready) return;
    const validRows = preview.preview
      .filter((r) => r.valid)
      .map((r) => ({
        mssv: r.mssv,
        name: r.name,
        className: r.className,
        courseYear: r.courseYear,
        email: r.email
      }));
    if (validRows.length === 0) {
      toast.error("Không có dòng hợp lệ để import");
      return;
    }
    setConfirming(true);
    try {
      await axiosInstance.post(
        "/admin/students/import/confirm",
        { rows: validRows },
        { params, headers: { "X-Filename": file.name } }
      );
      // Skill: message từ ApiResponse đã được global interceptor toast, không cần toast thủ công
      setPreview(null);
      setFile(null);
      if (course) {
        void cache.invalidateQueries({ queryKey: ["academic"] });
        void cache.invalidateQueries({ queryKey: ["admin", "directory"] });
      }
    } catch {
      // lỗi đã được global interceptor toast
    } finally {
      setConfirming(false);
    }
  };

  return (
    <div className="min-w-0">
      <PageHeader
        title={`Sinh viên & ${classLabel.toLowerCase()}`}
        description="Tải danh sách, kiểm tra kết quả và xác nhận trước khi lưu."
      />
      {course && (
        <AcademicTermPicker
          requireTerm
          value={termId}
          disabled={loading || confirming}
          onChange={(value) => {
            setTermId(value);
            setClassCode("");
            setPreview(null);
          }}
        />
      )}
      {course && showForm && (
        <fieldset disabled={loading || confirming} className="@container mb-5 min-w-0 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 text-sm [&_input]:bg-white [&_label]:mb-2 [&_label]:block [&_label]:font-medium">
          <div className="grid gap-4 @2xl:grid-cols-2 @4xl:grid-cols-3">
            <CodePicker
              kind="course"
              options={courses}
              value={courseCode}
              onChange={(code) => {
                setCourseCode(code);
                setCourseName("");
                setClassCode("");
                setPreview(null);
              }}
            />
            {existingCourse ? (
              <div className="cursor-default select-none">
                <span id="import-course-name-label">Tên học phần</span>
                <output aria-labelledby="import-course-name-label" className="flex h-11 items-center rounded-xl border border-input bg-slate-100 px-3 text-slate-600 caret-transparent md:text-sm">
                  {existingCourse.name}
                </output>
              </div>
            ) : (
              <label>Tên học phần
                <Input value={name} maxLength={255} disabled={!courseCode.trim()} className="disabled:bg-slate-100"
                  onChange={(e) => { setCourseName(e.target.value); setPreview(null); }} />
              </label>
            )}
            <CodePicker
              key={`${termId}-${courseCode}`}
              kind="class"
              disabled={!courseCode.trim()}
              options={classOptions}
              value={classCode}
              onChange={(code) => {
                setClassCode(code);
                setPreview(null);
              }}
            />
          </div>
        </fieldset>
      )}
      {showForm && (
        <FormSection title="Tải tệp dữ liệu" description={columns}>
          <ExcelDropzone onFile={(selected) => void previewFile(selected)} hint={course ? "Lớp chưa có sẽ được tạo. Sinh viên đã có trong lớp sẽ được bỏ qua." : columns} disabled={loading || confirming} />
        </FormSection>
      )}
      {showForm && file && (
        <p className="mt-3 text-sm">
          Tệp: {file.name} {loading && "(đang đọc…)"}{!ready && " · Điền thông tin học phần và lớp để xem trước."}
        </p>
      )}

      {file && !preview && ready && !loading && <Button className="mt-3" onClick={() => void previewFile(file)}>Xem trước danh sách</Button>}
      {preview && (
        <div className="mt-6 workspace-panel p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap gap-2 text-sm font-medium tabular-nums [&>span]:rounded-lg [&>span]:px-3 [&>span]:py-2">
            <span className="bg-slate-100">Tổng: {preview.totalRows}</span>
            <span className="bg-emerald-50 text-emerald-800">Hợp lệ: {preview.validRows}</span>
            {course && <span className="bg-amber-50 text-amber-900">Bỏ qua: {skipped}</span>}
            <span className="bg-rose-50 text-rose-800">Lỗi: {preview.errorRows}</span>
          </div>

          <div className="max-h-[50vh] overflow-auto rounded-xl border">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-slate-100 text-xs text-slate-700">
                <tr>
                  <th className="p-2 text-left">Dòng</th>
                  <th className="p-2 text-left">MSSV</th>
                  <th className="p-2 text-left">Họ tên</th>
                  <th className="p-2 text-left">{classLabel}</th>
                  <th className="p-2 text-left">Khóa</th>
                  <th className="p-2 text-left">Email</th>
                  <th className="p-2 text-left">Kết quả</th>
                </tr>
              </thead>
              <tbody>
                {preview.preview.map((r) => (
                  <tr key={r.rowNum} className={r.errors.length ? "bg-red-50" : ""}>
                    <td className="p-2">{r.rowNum}</td>
                    <td className="p-2">{r.mssv}</td>
                    <td className="p-2">{r.name}</td>
                    <td className="p-2">{r.className}{course && r.newClass && r.valid && <span className="ml-2 text-xs text-primary">Sẽ tạo lớp</span>}</td>
                    <td className="p-2">{r.courseYear}</td>
                    <td className="p-2">{r.email}</td>
                    <td className="p-2">{r.skipReason ? `Bỏ qua · ${r.skipReason}` : r.errors.join(", ") || (course ? "Thêm vào lớp" : "Hợp lệ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Button onClick={handleConfirm} disabled={confirming || loading || preview.validRows === 0 || !ready} className="mt-5 ml-auto flex">
            {confirming ? "Đang import..." : `Xác nhận import ${preview.validRows} dòng`}
          </Button>
        </div>
      )}
    </div>
  );
}

export function Component() {
  return <ImportStudentsPage />;
}
