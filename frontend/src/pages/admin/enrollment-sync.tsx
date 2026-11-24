import { useState } from "react";

import axiosInstance from "@/services/api/axios";
import { CheckCircle2, FileSpreadsheet, Upload } from "lucide-react";
import { toast } from "sonner";
import * as XLSX from "xlsx";

import { PageHeader } from "@/components/common/page-sections";
import { ExcelDropzone } from "@/components/common/ExcelDropzone";

import { studyLabels } from "./academic-data";
import { AcademicTermPicker } from "./academic-term-picker";
import { AcademicSelect, Field } from "./academic-ui";

type Row = { mssv: string; lopHP: string };
type SyncResult = {
  created: number;
  skipped: number;
  total: number;
  details: { mssv: string; lopHP: string; status: string; error?: string }[];
};

export default function EnrollmentSyncPage() {
  const [termId, setTermId] = useState("legacy");
  const [studyType, setStudyType] = useState("REGULAR");
  const [rows, setRows] = useState<Row[]>([]);
  const [fileName, setFileName] = useState("");
  const [syncing, setSyncing] = useState(false);
  const [result, setResult] = useState<SyncResult | null>(null);
  const readFile = async (file: File) => {
    try {
      const workbook = XLSX.read(await file.arrayBuffer(), { type: "array" });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      const data = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: "" });
      const parsed = data
        .slice(1)
        .map((cells) => ({ mssv: String(cells[0] ?? "").trim(), lopHP: String(cells[1] ?? "").trim() }))
        .filter((row) => row.mssv && row.lopHP);
      if (!parsed.length) throw new Error("Không tìm thấy dòng hợp lệ. File cần hai cột: MSSV | Lớp HP.");
      setRows([...new Map(parsed.map((row) => [`${row.mssv}|${row.lopHP}`, row])).values()]);
      setFileName(file.name);
      setResult(null);
      toast.success(`Đã đọc ${parsed.length} dòng đăng ký học`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Không thể đọc file Excel");
    }
  };
  const sync = async () => {
    if (!rows.length) return;
    setSyncing(true);
    try {
      const { data } = await axiosInstance.post<SyncResult>("/admin/enrollments/sync", {
        rows,
        termId: termId === "legacy" ? null : termId,
        studyType
      });
      setResult(data);
      if (data.details.some((row) => row.status === "fail"))
        toast.warning("Có dòng chưa đồng bộ. Xem chi tiết lỗi bên dưới.");
      else toast.success("Đã đồng bộ đăng ký học phần");
    } catch {
      // The shared HTTP client displays the server's validation message.
    } finally {
      setSyncing(false);
    }
  };
  return (
    <div className="min-w-0">
      <PageHeader title="Đồng bộ đăng ký học phần" description="Sau khi nhập sinh viên và thời khóa biểu, tải tệp đăng ký để gắn từng sinh viên vào lớp học phần tương ứng." />
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        {[
          ["1", "Sinh viên", "01_Sinh_vien.xlsx"],
          ["2", "Thời khóa biểu", "03_Lich_hoc_theo_buoi.xlsx"],
          ["3", "Đăng ký học", "04_Dang_ky_hoc_phan.xlsx"]
        ].map(([step, title, file]) => (
          <div
            key={step}
            className={`rounded-xl border p-4 ${step === "3" ? "border-brand-300 bg-brand-50" : "border-slate-200 bg-white"}`}
          >
            <p className="text-xs font-bold text-brand-700">BƯỚC {step}</p>
            <p className="mt-1 font-semibold">{title}</p>
            <p className="mt-1 break-all text-xs text-slate-500">{file}</p>
          </div>
        ))}
      </div>
      <section className="mt-6 workspace-panel p-5 shadow-sm">
        <AcademicTermPicker
          value={termId}
          disabled={syncing}
          onChange={(value) => {
            setTermId(value);
            setResult(null);
          }}
        />
        <div className="mb-5 max-w-xl">
          <Field label="Loại đăng ký" id="sync-study-type">
            <AcademicSelect
              id="sync-study-type"
              value={studyType}
              onChange={(e) => setStudyType(e.target.value)}
              disabled={syncing}
            >
              {Object.entries(studyLabels).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </AcademicSelect>
          </Field>
        </div>
        <ExcelDropzone onFile={readFile} hint="Cột 1: MSSV | Cột 2: Lớp HP" />
        {fileName && (
          <p className="mt-4 flex items-center gap-2 text-sm text-slate-600">
            <FileSpreadsheet className="h-4 w-4 text-brand-700" />
            {fileName} · {rows.length} dòng hợp lệ
          </p>
        )}
        {rows.length > 0 && (
          <>
            <div className="mt-5 overflow-hidden rounded-xl border border-slate-200">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">MSSV</th>
                    <th className="px-4 py-3">Lớp học phần</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(0, 12).map((row) => (
                    <tr key={`${row.mssv}-${row.lopHP}`} className="border-t border-slate-100">
                      <td className="px-4 py-3">{row.mssv}</td>
                      <td className="px-4 py-3">{row.lopHP}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {rows.length > 12 && <p className="mt-3 text-sm text-slate-500">Đang xem 12/{rows.length} dòng.</p>}
            <button
              onClick={() => void sync()}
              disabled={syncing}
              className="mt-5 ml-auto flex min-h-11 w-fit items-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-white hover:bg-brand-700 disabled:opacity-60"
            >
              <Upload className="h-4 w-4" />
              {syncing ? "Đang đồng bộ..." : `Xác nhận đồng bộ ${rows.length} dòng`}
            </button>
          </>
        )}
        {result && (
          <div className="mt-5 flex gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
            <CheckCircle2 className="h-5 w-5 shrink-0" />
            <span>
              Hoàn tất: tạo {result.created}, bỏ qua {result.skipped}, tổng {result.total} dòng.
            </span>
          </div>
        )}
        {result?.details.some((row) => row.status === "fail") && (
          <div role="alert" className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <p className="font-semibold">Các dòng chưa đồng bộ</p>
            <ul className="mt-2 max-h-64 space-y-2 overflow-y-auto">
              {result.details
                .filter((row) => row.status === "fail")
                .map((row, index) => (
                  <li key={index}>
                    {row.mssv} · {row.lopHP}: {row.error}
                  </li>
                ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}
