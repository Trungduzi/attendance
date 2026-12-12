import { AcademicTermPicker } from "./academic-term-picker";
import { Input } from "@/components/ui/input";
import { useAcademicLookups } from "./academic-data";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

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
  const [classFilter, setClassFilter] = useState<string | null>(null);
  const existingCourse = courses.find((item) => item.code === courseCode.trim());
  const name = existingCourse?.name ?? courseName;
  const options = classes.filter((item) => item.termId === termId && item.courseCode === courseCode.trim() && !item.archived);
  const suggestions = classFilter === null ? [] : options.filter((item) =>
    item.code.toLowerCase().includes(classFilter.trim().toLowerCase()));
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
        <fieldset disabled={loading || confirming} className="mb-5">
          <AcademicTermPicker requireTerm value={termId} onChange={(value) => {
            setTermId(value); setClassCode(""); setPreview(null);
          }} />
          <div className="grid gap-4 sm:grid-cols-3">
            <label>Mã học phần
              <Input list="import-courses" placeholder="Chọn hoặc nhập mã" maxLength={50} value={courseCode}
                onChange={(e) => { setCourseCode(e.target.value); setCourseName(""); setClassCode(""); setPreview(null); }} />
              <datalist id="import-courses">{courses.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</datalist>
            </label>
            {existingCourse ? (
              <div className="cursor-default select-none">
                <span id="import-course-name-label">Tên học phần</span>
                <output aria-labelledby="import-course-name-label" className="flex h-11 items-center rounded-xl border border-input bg-slate-100 px-3 text-slate-600 caret-transparent md:text-sm">
                  {existingCourse.name}
                </output>
              </div>
            ) : (
              <label>Tên học phần
                <Input value={name} maxLength={255}
                  onChange={(e) => { setCourseName(e.target.value); setPreview(null); }} />
              </label>
            )}
            <div className="relative" onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) setClassFilter(null);
            }} onKeyDown={(event) => {
              if (event.key === "Escape") setClassFilter(null);
            }}>
              <label htmlFor="import-class-code">Mã lớp học phần</label>
              <Input id="import-class-code" autoComplete="off" placeholder="Chọn lớp hoặc nhập mã mới"
                value={classCode} maxLength={50}
                onFocus={() => setClassFilter("")} onClick={() => setClassFilter("")}
                onChange={(event) => {
                  setClassCode(event.target.value);
                  setClassFilter(event.target.value);
                  setPreview(null);
                }} />
              {suggestions.length > 0 && (
                <ul aria-label="Lớp học phần đã tạo" className="absolute z-20 mt-1 max-h-56 w-full overflow-y-auto rounded-xl border bg-white p-1 shadow-md">
                  {suggestions.map((item) => (
                    <li key={item.code}>
                      <button type="button" className="w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-muted focus-visible:bg-muted"
                        onClick={() => { setClassCode(item.code); setPreview(null); setClassFilter(null); }}>
                        {item.code}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </fieldset>
      )}
      <FormSection title="Tải tệp dữ liệu" description={columns}>
        <ExcelDropzone onFile={(selected) => void previewFile(selected)} hint={course ? "Lớp chưa có sẽ được tạo. Sinh viên đã có trong lớp sẽ được bỏ qua." : columns} disabled={loading || confirming} />
      </FormSection>
      {file && (
        <p className="mt-3 text-sm">
          Tệp: {file.name} {loading && "(đang đọc…)"}{!ready && " · Điền thông tin học kỳ, học phần và lớp để xem trước."}
        </p>
      )}

      {file && !preview && ready && !loading && <Button className="mt-3" onClick={() => void previewFile(file)}>Xem trước danh sách</Button>}
      {preview && (
        <div className="mt-6 workspace-panel p-5 sm:p-6">
          <div className="mb-3 flex gap-4 text-sm">
            <span>Tổng: {preview.totalRows}</span>
            <span className="text-green-600">Hợp lệ: {preview.validRows}</span>
            {course && <span>Bỏ qua: {skipped}</span>}
            <span className="text-red-600">Lỗi: {preview.errorRows}</span>
          </div>

          <div className="overflow-x-auto rounded border">
            <table className="w-full text-sm">
              <thead className="bg-muted">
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
