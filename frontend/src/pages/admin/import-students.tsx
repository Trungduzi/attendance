import { useState } from "react";
import { toast } from "sonner";

import { ExcelDropzone } from "@/components/common/ExcelDropzone";
import axiosInstance from "@/services/axios";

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
    setLoading(true);
    try {
      const form = new FormData();
      form.append("file", f);
      const { data } = await axiosInstance.post<PreviewData>("/admin/students/import", form, {
        headers: { "Content-Type": "multipart/form-data" }
      });
      setPreview(data);
      toast.success(`Đọc ${data.totalRows} dòng, ${data.validRows} hợp lệ`);
    } catch (e: unknown) {
      const msg =
        (e as { message?: string })?.message ||
        (e as { data?: { message?: string } })?.data?.message ||
        "Lỗi đọc file, vui lòng kiểm tra định dạng Excel";
      toast.error(msg);
      setPreview(null);
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = async () => {
    if (!preview || !file) return;
    const validRows = preview.preview.filter((r) => r.valid).map((r) => ({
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
      const { data } = await axiosInstance.post("/admin/students/import/confirm", { rows: validRows }, { headers: { "X-Filename": file.name } });
      toast.success(`Import xong: tạo ${data.created}, cập nhật ${data.updated} - Đã lưu lịch sử ${data.historyId?.slice(0, 8)} - có thể rollback`);
      setPreview(null);
      setFile(null);
    } catch (e: unknown) {
      const msg = (e as { message?: string })?.message || "Import thất bại, đã rollback transaction";
      toast.error(msg);
    } finally {
      setConfirming(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl p-6">
      <h1 className="mb-2 text-2xl font-semibold">Import danh sách sinh viên</h1>
      <p className="mb-4 text-sm text-muted-foreground">Template: MSSV | Họ tên | Lớp | Khóa | Email - MSSV là username, mật khẩu mặc định 123456</p>

      <ExcelDropzone onFile={handleFile} />

      {file && <p className="mt-3 text-sm">File: {file.name} {loading && "(đang đọc...)"}</p>}

      {preview && (
        <div className="mt-6">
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

          <button
            onClick={handleConfirm}
            disabled={confirming || preview.validRows === 0}
            className="mt-4 rounded bg-primary px-6 py-2 text-sm text-primary-foreground disabled:opacity-50"
          >
            {confirming ? "Đang import..." : `Xác nhận import ${preview.validRows} dòng`}
          </button>
        </div>
      )}
    </div>
  );
}

export function Component() {
  return <ImportStudentsPage />;
}
