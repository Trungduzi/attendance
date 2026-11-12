import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import * as XLSX from "xlsx";
import axiosInstance from "@/services/api/axios";
import { ExcelDropzone } from "@/components/common/ExcelDropzone";
import { Button } from "@/components/ui/button";

interface Slot { startTiet: number; endTiet: number; startTime: string; endTime: string }
interface PreviewRow { row: number; slot?: Slot; error?: string }

function parseTime(value: unknown): string | null {
  const match = String(value ?? "").trim().match(/^(\d{1,2}):(\d{2})(?::00)?$/);
  if (!match || Number(match[1]) > 23 || Number(match[2]) > 59) return null;
  return `${match[1].padStart(2, "0")}:${match[2]}:00`;
}

export default function ImportLessonTimesPage() {
  const [slots, setSlots] = useState<Slot[]>([]);
  const [rows, setRows] = useState<PreviewRow[]>([]);
  const [filename, setFilename] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState("");
  const load = async () => {
    try { const response = await axiosInstance.get<Slot[]>("/admin/lesson-time-slots", { silent: true }); setSlots(response.data); }
    catch (e) { setError(e instanceof Error ? e.message : "Không tải được khung giờ."); }
  };
  useEffect(() => {
    const controller = new AbortController();
    axiosInstance.get<Slot[]>("/admin/lesson-time-slots", { silent: true, signal: controller.signal })
      .then((response) => setSlots(response.data))
      .catch((e: unknown) => { if (!controller.signal.aborted) setError(e instanceof Error ? e.message : "Không tải được khung giờ."); });
    return () => controller.abort();
  }, []);

  const handleFile = async (file: File) => {
    setFilename(file.name); setError(""); setResult(""); setRows([]);
    try {
      const book = XLSX.read(await file.arrayBuffer(), { type: "array" });
      const sheet = book.Sheets[book.SheetNames[0]];
      const data = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: false, defval: "" });
      const headers = (data[0] ?? []).slice(0, 4).map((value) => String(value).trim().toLocaleLowerCase("vi"));
      if (headers.join("|") !== "tiết bắt đầu|tiết kết thúc|giờ bắt đầu|giờ kết thúc") {
        throw new Error("Sai cột. Hãy dùng file mẫu khung giờ ca học.");
      }
      const parsed = data.slice(1).map((cells, index): PreviewRow | null => {
        if (!cells.some((cell) => String(cell).trim())) return null;
        const startTiet = Number(cells[0]), endTiet = Number(cells[1]);
        const startTime = parseTime(cells[2]), endTime = parseTime(cells[3]);
        if (!Number.isInteger(startTiet) || !Number.isInteger(endTiet) || startTiet < 1 || endTiet < startTiet || !startTime || !endTime || startTime >= endTime)
          return { row: index + 2, error: "Kiểm tra tiết và giờ (HH:mm); giờ kết thúc phải sau giờ bắt đầu." };
        return { row: index + 2, slot: { startTiet, endTiet, startTime, endTime } };
      }).filter((row): row is PreviewRow => row !== null);
      setRows(parsed);
      if (!parsed.length) setError("File chưa có dữ liệu ca học.");
    } catch (e) { setError(e instanceof Error ? e.message : "Không đọc được file Excel. Vui lòng dùng file mẫu .xlsx."); }
  };

  const save = async () => {
    setLoading(true); setError("");
    try {
      const response = await axiosInstance.post<{ slots: number; updatedSchedules: number }>("/admin/lesson-time-slots", { rows: rows.map((row) => row.slot) }, { silent: true });
      setResult(`Đã lưu ${response.data.slots} ca và cập nhật giờ cho ${response.data.updatedSchedules} lịch học.`);
      setRows([]); setFilename(""); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Không thể lưu khung giờ."); }
    finally { setLoading(false); }
  };
  return <div className="mx-auto max-w-5xl space-y-6">
    <div><h1 className="font-serif text-3xl font-semibold">Nhập khung giờ ca học</h1><p className="mt-2 text-sm text-slate-600">Ghép giờ vào lịch học theo đúng tiết bắt đầu và tiết kết thúc.</p></div>
    <nav aria-label="Nhập lịch học" className="flex flex-wrap gap-2"><Link className="rounded-lg border bg-white px-4 py-2 text-sm font-semibold hover:bg-slate-100" to="/admin/import-timetable">Thời khóa biểu</Link><span aria-current="page" className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white">Khung giờ ca học</span></nav>
    <section className="space-y-4 rounded-2xl border bg-white p-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-bold">1. Chọn file Excel</h2><p className="mt-1 text-sm text-slate-600">Các cột: Tiết bắt đầu, Tiết kết thúc, Giờ bắt đầu, Giờ kết thúc. Giờ dùng định dạng HH:mm.</p></div><Button asChild variant="outline" className="min-h-11"><a href="/mau-khung-gio-ca-hoc.xlsx" download>Tải file mẫu</a></Button></div><ExcelDropzone onFile={(file) => void handleFile(file)} accept=".xlsx,.xls" hint="Tiết bắt đầu | Tiết kết thúc | Giờ bắt đầu | Giờ kết thúc" />{filename && <p className="text-sm">File đã chọn: {filename}</p>}</section>
    {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error}</p>}
    {result && <p role="status" className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">{result}</p>}
    {rows.length > 0 && <section className="space-y-4 rounded-2xl border bg-white p-5"><h2 className="font-bold">2. Kiểm tra trước khi lưu</h2><div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr><th className="p-2">Dòng</th><th className="p-2">Tiết</th><th className="p-2">Giờ học</th><th className="p-2">Kiểm tra</th></tr></thead><tbody>{rows.map(({ row, slot, error: rowError }) => <tr className="border-t" key={row}><td className="p-2">{row}</td><td className="p-2">{slot ? `${slot.startTiet}–${slot.endTiet}` : "—"}</td><td className="p-2">{slot ? `${slot.startTime.slice(0, 5)}–${slot.endTime.slice(0, 5)}` : "—"}</td><td className="p-2 text-rose-700">{rowError || "Hợp lệ"}</td></tr>)}</tbody></table></div><p className="text-sm text-slate-600">Các ca cùng cặp tiết sẽ được cập nhật. Lịch đã có và lịch nhập sau sẽ tự nhận giờ khi khớp chính xác cặp tiết.</p><Button className="min-h-11" disabled={loading || rows.some((row) => !!row.error)} onClick={() => void save()}>{loading ? "Đang lưu và đồng bộ…" : "Lưu và đồng bộ lịch học"}</Button></section>}
    <section className="rounded-2xl border bg-white p-5"><h2 className="font-bold">Khung giờ đang áp dụng</h2>{slots.length ? <ul className="mt-3 grid gap-2 sm:grid-cols-2">{slots.map((slot) => <li key={`${slot.startTiet}-${slot.endTiet}`} className="flex justify-between rounded-xl bg-slate-50 px-4 py-3 text-sm"><span>Tiết {slot.startTiet}–{slot.endTiet}</span><strong>{slot.startTime.slice(0, 5)}–{slot.endTime.slice(0, 5)}</strong></li>)}</ul> : <p className="mt-2 text-sm text-slate-600">Chưa có khung giờ. Tải file mẫu và nhập để đồng bộ.</p>}</section>
  </div>;
}
