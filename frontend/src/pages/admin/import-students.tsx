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
}

interface PreviewData {
  totalRows: number;
  validRows: number;
  errorRows: number;
  preview: RowPreview[];
}

export default function ImportStudentsPage() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<PreviewData | null>(null);
  const [loading, setLoading] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const handleFile = async (f: File) => {
    setFile(f);
    setPreview(null);
    setLoading(true);
    try {
      const form = new FormData();
      form.append("file", f);
      const { data } = await axiosInstance.post<PreviewData>("/admin/students/import", form, {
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
    if (!preview || !file) return;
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
        { headers: { "X-Filename": file.name } }
      );
      // Skill: message từ ApiResponse đã được global interceptor toast, không cần toast thủ công
      setPreview(null);
      setFile(null);
    } catch {
      // lỗi đã được global interceptor toast
    } finally {
      setConfirming(false);
    }
  };

  return (
    <div className="min-w-0">
      <PageHeader
        title="Nhập danh sách sinh viên"
        description="Tải danh sách, kiểm tra kết quả và xác nhận trước khi lưu."
      />
      <FormSection title="Tải tệp dữ liệu" description="MSSV | Họ tên | Lớp | Khóa | Email">
        <ExcelDropzone onFile={handleFile} hint="MSSV | Họ tên | Lớp | Khóa | Email" disabled={loading || confirming} />
      </FormSection>
      {file && (
        <p className="mt-3 text-sm">
          File: {file.name} {loading && "(đang đọc...)"}
        </p>
      )}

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
                  <th className="p-2 text-left">Dòng</th>
                  <th className="p-2 text-left">MSSV</th>
                  <th className="p-2 text-left">Họ tên</th>
                  <th className="p-2 text-left">Lớp</th>
                  <th className="p-2 text-left">Khóa</th>
                  <th className="p-2 text-left">Email</th>
                  <th className="p-2 text-left">Lỗi</th>
                </tr>
              </thead>
              <tbody>
                {preview.preview.map((r) => (
                  <tr key={r.rowNum} className={r.valid ? "" : "bg-red-50"}>
                    <td className="p-2">{r.rowNum}</td>
                    <td className="p-2">{r.mssv}</td>
                    <td className="p-2">{r.name}</td>
                    <td className="p-2">{r.className}</td>
                    <td className="p-2">{r.courseYear}</td>
                    <td className="p-2">{r.email}</td>
                    <td className="p-2 text-red-600">{r.errors.join(", ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Button onClick={handleConfirm} disabled={confirming || loading || preview.validRows === 0} className="mt-5 ml-auto flex">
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
