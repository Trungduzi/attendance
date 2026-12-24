import { FormSection, PageHeader } from "@/components/common/page-sections";
import { useState } from "react";
import { Upload } from "lucide-react";
import { toast } from "sonner";
import axiosInstance from "@/services/api/axios";
import { ExcelDropzone } from "@/components/common/ExcelDropzone";

type Row = { rowNum: number; code: string; name: string; email: string; errors: string[]; valid: boolean };
type Preview = { totalRows: number; validRows: number; errorRows: number; preview: Row[] };
const columns = "Mã GV | Họ tên | Email";

export default function ImportTeachersPage() {
  const [file, setFile] = useState<File | null>(null); const [preview, setPreview] = useState<Preview | null>(null); const [loading, setLoading] = useState(false); const [saving, setSaving] = useState(false);
  const selectFile = async (chosen: File) => { setFile(chosen); setPreview(null); setLoading(true); try { const body = new FormData(); body.append("file", chosen); const { data } = await axiosInstance.post("/admin/teachers/import", body, { headers: { "Content-Type": "multipart/form-data" } }); setPreview((data as { data?: Preview }).data ?? data as Preview); } catch { /* interceptor */ } finally { setLoading(false); } };
  const confirm = async () => { if (!preview) return; const rows = preview.preview.filter((row) => row.valid).map(({ code, name, email }) => ({ code, name, email })); if (!rows.length) return toast.error("Không có dòng hợp lệ để nhập"); setSaving(true); try { await axiosInstance.post("/admin/teachers/import/confirm", { rows }); setPreview(null); setFile(null); } catch { /* interceptor */ } finally { setSaving(false); } };
  return <div className="min-w-0">
    <PageHeader title="Nhập giảng viên" description={<>Giảng viên đăng nhập bằng mã GV và mật khẩu mặc định <strong>123456</strong>.</>} />
    <FormSection title="Tải tệp dữ liệu" description={columns}>
      <ExcelDropzone onFile={selectFile} hint={columns} disabled={loading || saving} />
      {file && <p className="mt-3 text-sm text-slate-600">File: <strong>{file.name}</strong>{loading && " · Đang kiểm tra…"}</p>}
    </FormSection>
    {preview && <section className="mt-6 workspace-panel p-5 shadow-sm"><div className="flex gap-5 text-sm"><span>Tổng: <strong>{preview.totalRows}</strong></span><span className="text-emerald-700">Hợp lệ: <strong>{preview.validRows}</strong></span><span className="text-rose-700">Lỗi: <strong>{preview.errorRows}</strong></span></div><div className="mt-4 overflow-x-auto rounded-xl border border-slate-200"><table className="w-full text-left text-sm"><thead className="bg-slate-50 text-slate-600"><tr><th className="p-3">Dòng</th><th className="p-3">Mã GV</th><th className="p-3">Họ tên</th><th className="p-3">Email</th><th className="p-3">Kiểm tra</th></tr></thead><tbody>{preview.preview.map((row) => <tr key={row.rowNum} className={row.valid ? "border-t" : "border-t bg-rose-50"}><td className="p-3">{row.rowNum}</td><td className="p-3 font-semibold">{row.code}</td><td className="p-3">{row.name}</td><td className="p-3">{row.email || "—"}</td><td className={row.valid ? "p-3 text-emerald-700" : "p-3 text-rose-700"}>{row.valid ? "Hợp lệ" : row.errors.join(", ")}</td></tr>)}</tbody></table></div><button type="button" onClick={() => void confirm()} disabled={saving || preview.validRows === 0} className="mt-5 ml-auto flex min-h-11 w-fit items-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-white transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"><Upload aria-hidden="true" className="h-4 w-4" />{saving ? "Đang nhập…" : "Xác nhận nhập giảng viên"}</button></section>}
  </div>;
}
