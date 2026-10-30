import { useState } from "react";

import { Archive, CheckCircle2, FileArchive, Upload } from "lucide-react";
import { toast } from "sonner";

import axiosInstance from "@/services/api/axios";

type ImportRow = { mssv?: string; file: string; success: boolean; message?: string };
type ImportResult = { total: number; success: number; failed: number; results: ImportRow[] };

export default function ImportFacesPage() {
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);

  const submit = async () => {
    if (!file) return toast.error("Chọn một file ZIP ảnh khuôn mặt");
    setUploading(true);
    setResult(null);
    try {
      const body = new FormData();
      body.append("file", file);
      const { data } = await axiosInstance.post("/admin/faces/import-zip", body, { headers: { "Content-Type": "multipart/form-data" } });
      setResult((data as { data?: ImportResult }).data ?? data as ImportResult);
    } catch {
      // Axios interceptor shows API errors.
    } finally {
      setUploading(false);
    }
  };

  return <div className="mx-auto max-w-5xl">
    <div className="mb-7"><p className="text-sm font-bold uppercase tracking-[0.14em] text-sky-700">Dữ liệu sinh trắc học</p><h1 className="mt-1 font-serif text-3xl font-semibold text-slate-950">Nhập hồ sơ khuôn mặt hàng loạt</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Tải một file ZIP để tạo hoặc thay thế hồ sơ khuôn mặt cho toàn bộ sinh viên trong một lần.</p></div>
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
      <div className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
        <div><h2 className="text-lg font-semibold text-slate-950">Chuẩn bị file ZIP</h2><ol className="mt-3 space-y-2 text-sm leading-6 text-slate-600"><li><strong className="text-slate-800">1.</strong> Mỗi ảnh là một sinh viên, đặt tên đúng theo MSSV.</li><li><strong className="text-slate-800">2.</strong> Ví dụ: <code className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-800">22110001.jpg</code>, <code className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-800">22110002.png</code>.</li><li><strong className="text-slate-800">3.</strong> Nén toàn bộ ảnh thành một file <code className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-800">ho_so_khuon_mat.zip</code> rồi tải lên.</li></ol><p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm leading-6 text-amber-900">Mỗi ảnh phải có đúng một khuôn mặt rõ nét. Hệ thống sẽ thay embedding cũ nếu MSSV đã có hồ sơ.</p></div>
        <label className="flex min-h-52 cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center transition hover:border-sky-500 hover:bg-sky-50 focus-within:ring-2 focus-within:ring-sky-600"><span className="grid h-12 w-12 place-items-center rounded-xl bg-white text-sky-700 shadow-sm"><FileArchive aria-hidden="true" className="h-6 w-6" /></span><strong className="mt-3 text-sm text-slate-900">{file?.name ?? "Chọn file ZIP"}</strong><span className="mt-1 text-sm leading-6 text-slate-500">{file ? (file.size / 1024 / 1024).toFixed(1) + " MB" : "Tối đa 1.000 ảnh, mỗi ảnh tối đa 10 MB"}</span><input type="file" accept=".zip,application/zip" className="sr-only" onChange={(event) => setFile(event.target.files?.[0] ?? null)} /></label>
      </div>
      <button type="button" onClick={() => void submit()} disabled={uploading || !file} className="mt-6 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 text-sm font-bold text-white transition hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"><Upload aria-hidden="true" className="h-4 w-4" />{uploading ? "Đang tạo hồ sơ…" : "Nhập file ZIP"}</button>
    </section>
    {result && <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex flex-wrap items-center gap-4"><span className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-700"><CheckCircle2 aria-hidden="true" className="h-5 w-5" />Thành công: {result.success}/{result.total}</span>{result.failed > 0 && <span className="text-sm font-semibold text-rose-700">Cần kiểm tra: {result.failed}</span>}</div><div className="mt-4 overflow-x-auto rounded-xl border border-slate-200"><table className="w-full text-left text-sm"><thead className="bg-slate-50 text-slate-600"><tr><th className="p-3">MSSV</th><th className="p-3">File</th><th className="p-3">Kết quả</th></tr></thead><tbody>{result.results.map((row) => <tr key={row.file} className="border-t border-slate-100"><td className="p-3 font-medium text-slate-900">{row.mssv ?? "—"}</td><td className="p-3 text-slate-600">{row.file}</td><td className={row.success ? "p-3 text-emerald-700" : "p-3 text-rose-700"}>{row.success ? "Đã tạo hồ sơ" : row.message}</td></tr>)}</tbody></table></div></section>}
    <details className="mt-5 rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600"><summary className="cursor-pointer font-semibold text-slate-800"><Archive aria-hidden="true" className="mr-2 inline h-4 w-4" />Cần bổ sung một ảnh lẻ?</summary><p className="mt-2 leading-6">Hãy chuẩn bị một ZIP chỉ chứa ảnh đó, vẫn đặt tên theo MSSV. Không cần nhập lại từng người trên biểu mẫu.</p></details>
  </div>;
}
