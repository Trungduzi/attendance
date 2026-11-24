import { ScheduleImportNav } from "./schedule-import-nav";
import { useState } from "react";

import axiosInstance from "@/services/api/axios";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";

import { ExcelDropzone } from "@/components/common/ExcelDropzone";
import { FormSection, PageHeader } from "@/components/common/page-sections";
import { Button } from "@/components/ui/button";

import { AcademicTermPicker } from "./academic-term-picker";

interface Preview {
  totalRows: number;
  validRows: number;
  errorRows: number;
  preview: Array<{
    rowNum: number;
    maHP: string;
    tenHP: string;
    lopHP: string;
    giaoVien: string;
    ngay: string;
    tietBD: string;
    tietKT: string;
    phong: string;
    errors: string[];
    mapping: { course: string; courseClass: string; teacher: string; room: string; schedule: string };
    valid: boolean;
  }>;
}

export default function ImportTimetablePage() {
  const [params] = useSearchParams();
  const [termId, setTermId] = useState(params.get("termId") || "legacy");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [loading, setLoading] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const handleFile = async (f: File) => {
    setFile(f);
    setPreview(null);
    setLoading(true);
    try {
      const form = new FormData();
      form.append("file", f);
      if (termId !== "legacy") form.append("termId", termId);
      const { data } = await axiosInstance.post<Preview>("/admin/timetable/import", form, {
        headers: { "Content-Type": "multipart/form-data" }
      });
      setPreview(data);
    } catch {
      setPreview(null);
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = async () => {
    if (!preview || !file) return;
    const rows = preview.preview
      .filter((r) => r.valid)
      .map((r) => ({
        maHP: r.maHP,
        tenHP: r.tenHP,
        lopHP: r.lopHP,
        giaoVien: r.giaoVien,
        ngay: r.ngay,
        tietBD: r.tietBD,
        tietKT: r.tietKT,
        phong: r.phong
      }));
    if (rows.length === 0) return toast.error("Không có dòng hợp lệ");
    setConfirming(true);
    try {
      await axiosInstance.post(
        "/admin/timetable/import/confirm",
        { rows, termId: termId === "legacy" ? null : termId },
        { headers: { "X-Filename": file.name } }
      );
      setPreview(null);
      setFile(null);
    } catch {
      // lỗi đã được global toast
    } finally {
      setConfirming(false);
    }
  };

  return (
    <div className="min-w-0">
      <PageHeader title="Nhập thời khóa biểu" description="Cập nhật lịch học, giảng viên và phòng học từ tệp Excel." />
      <ScheduleImportNav />
      <FormSection
        title="Tải tệp dữ liệu"
        description="Mã HP | Tên HP | Lớp HP | Giáo viên | Ngày | Tiết BD | Tiết KT | Phòng"
      >
        <AcademicTermPicker
          value={termId}
          disabled={loading || confirming}
          onChange={(value) => {
            setTermId(value);
            setFile(null);
            setPreview(null);
          }}
        />
        <ExcelDropzone
          key={termId}
          onFile={handleFile}
          hint="Mã HP | Tên HP | Lớp HP | Giáo viên | Ngày | Tiết BD | Tiết KT | Phòng"
          disabled={loading || confirming}
        />
      </FormSection>
      {file && (
        <p className="mt-3 text-sm">
          File: {file.name} {loading && "(đang xử lý...)"}
        </p>
      )}
      {loading && !file && <p className="mt-3 text-sm text-muted-foreground">Đang xử lý file trên server...</p>}
      {preview && (
        <div className="mt-6 workspace-panel p-5 sm:p-6">
          <div className="mb-3 flex gap-4 text-sm">
            <span>Tổng: {preview.totalRows}</span>
            <span className="text-green-600">Hợp lệ: {preview.validRows}</span>
            <span className="text-red-600">Lỗi: {preview.errorRows}</span>
          </div>
          <div className="overflow-x-auto rounded border">
            <table className="w-full text-sm">
              <thead className="bg-muted">
                <tr>
                  <th className="p-2">Dòng</th>
                  <th className="p-2">Mã HP</th>
                  <th className="p-2">Lớp HP</th>
                  <th className="p-2">GV</th>
                  <th className="p-2">Ngày</th>
                  <th className="p-2">Phòng</th>
                  <th className="p-2">Map DB</th>
                  <th className="p-2">Lỗi</th>
                </tr>
              </thead>
              <tbody>
                {preview.preview.map((r) => (
                  <tr key={r.rowNum} className={r.valid ? "" : "bg-red-50"}>
                    <td className="p-2">{r.rowNum}</td>
                    <td className="p-2">{r.maHP}</td>
                    <td className="p-2">{r.lopHP}</td>
                    <td className="p-2">{r.giaoVien}</td>
                    <td className="p-2">{r.ngay}</td>
                    <td className="p-2">{r.phong}</td>
                    <td className="p-2 text-xs">
                      {r.valid ? `${r.mapping.course}/${r.mapping.courseClass}/${r.mapping.teacher}` : "-"}
                    </td>
                    <td className="p-2 text-red-600">{r.errors.join(", ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Button
            onClick={handleConfirm}
            disabled={confirming || loading || preview.validRows === 0}
            className="mt-5 ml-auto flex"
          >
            {confirming ? "Đang lưu (transaction)..." : `Xác nhận import ${preview.validRows} dòng`}
          </Button>
        </div>
      )}
    </div>
  );
}

export function Component() {
  return <ImportTimetablePage />;
}
