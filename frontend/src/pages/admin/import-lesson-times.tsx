import { useState } from "react";

import axiosInstance from "@/services/api/axios";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil } from "lucide-react";
import * as XLSX from "xlsx";

import { ExcelDropzone } from "@/components/common/ExcelDropzone";
import { PageHeader } from "@/components/common/page-sections";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

import { Field } from "./academic-ui";
import { ScheduleImportNav } from "./schedule-import-nav";

interface Slot {
  startTiet: number;
  endTiet: number;
  startTime: string;
  endTime: string;
}
interface PreviewRow {
  row: number;
  slot?: Slot;
  error?: string;
}
const slotUrl = "/admin/lesson-time-slots";
const slotKey = ["admin", "lesson-time-slots"] as const;

function parseTime(value: unknown): string | null {
  const match = String(value ?? "")
    .trim()
    .match(/^(\d{1,2}):(\d{2})(?::00)?$/);
  if (!match || Number(match[1]) > 23 || Number(match[2]) > 59) return null;
  return `${match[1].padStart(2, "0")}:${match[2]}:00`;
}

function AppliedSlot({
  slot,
  previous,
  next,
  loading,
  onSave
}: {
  slot: Slot;
  previous?: Slot;
  next?: Slot;
  loading: boolean;
  onSave: (changes: Slot) => Promise<void>;
}) {
  const { startTiet, endTiet } = slot;
  const initialStart = slot.startTime.slice(0, 5);
  const initialEnd = slot.endTime.slice(0, 5);
  const [open, setOpen] = useState(false);
  const [start, setStart] = useState(initialStart);
  const [end, setEnd] = useState(initialEnd);
  const [error, setError] = useState("");
  const changed = start !== initialStart || end !== initialEnd;
  const validation =
    !start || !end
      ? "Nhập đủ giờ bắt đầu và giờ kết thúc."
      : start >= end
        ? "Giờ kết thúc phải sau giờ bắt đầu."
        : previous && start < previous.endTime.slice(0, 5)
          ? `Giờ bắt đầu phải từ ${previous.endTime.slice(0, 5)} để không trùng ca trước.`
          : next && end > next.startTime.slice(0, 5)
            ? `Giờ kết thúc muộn nhất là ${next.startTime.slice(0, 5)} để không trùng ca sau.`
            : "";

  return (
    <li className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3">
      <div>
        <span className="text-sm font-medium text-slate-600">
          Tiết {startTiet}–{endTiet}
        </span>
        <strong className="block tabular-nums">
          {initialStart}–{initialEnd}
        </strong>
      </div>
      <Dialog
        open={open}
        onOpenChange={(value) => {
          if (loading) return;
          if (value) {
            setStart(initialStart);
            setEnd(initialEnd);
            setError("");
          }
          setOpen(value);
        }}
      >
        <DialogTrigger asChild>
          <Button
            variant="outline"
            size="sm"
            disabled={loading}
            aria-label={`Chỉnh sửa giờ tiết ${startTiet}–${endTiet}`}
          >
            <Pencil aria-hidden />
            Chỉnh sửa
          </Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Chỉnh sửa khung giờ tiết {startTiet}–{endTiet}
            </DialogTitle>
            <DialogDescription>
              Thay đổi này áp dụng cho các lịch học có cùng cặp tiết. Nếu giờ kết thúc mới đã qua, hệ thống sẽ tự chốt
              phiên đang mở.
            </DialogDescription>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={async (event) => {
              event.preventDefault();
              if (loading || !changed || validation) return;
              setError("");
              try {
                const startTime = parseTime(start);
                const endTime = parseTime(end);
                if (!startTime || !endTime) {
                  setError("Vui lòng nhập giờ theo định dạng HH:mm.");
                  return;
                }
                await onSave({ startTiet, endTiet, startTime, endTime });
                setOpen(false);
              } catch (e) {
                setError(e instanceof Error ? e.message : "Không thể lưu khung giờ. Vui lòng thử lại.");
              }
            }}
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <Field id="slot-start" label="Giờ bắt đầu">
                <Input
                  type="time"
                  id="slot-start"
                  required
                  disabled={loading}
                  value={start}
                  onChange={(e) => {
                    setStart(e.target.value);
                    setError("");
                  }}
                />
              </Field>
              <Field id="slot-end" label="Giờ kết thúc">
                <Input
                  type="time"
                  id="slot-end"
                  required
                  disabled={loading}
                  value={end}
                  onChange={(e) => {
                    setEnd(e.target.value);
                    setError("");
                  }}
                />
              </Field>
            </div>
            {(validation || error) && (
              <p role="alert" className="text-sm text-rose-700">
                {validation || error}
              </p>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" disabled={loading} onClick={() => setOpen(false)}>
                Hủy
              </Button>
              <Button type="submit" disabled={loading || !changed || !!validation}>
                {loading ? "Đang lưu…" : "Lưu thay đổi"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </li>
  );
}

export default function ImportLessonTimesPage() {
  const client = useQueryClient();
  const slots = useQuery({
    queryKey: slotKey,
    queryFn: async ({ signal }) => (await axiosInstance.get<Slot[]>(slotUrl, { silent: true, signal })).data
  });
  const [rows, setRows] = useState<PreviewRow[]>([]);
  const [filename, setFilename] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState("");

  const handleFile = async (file: File) => {
    setFilename(file.name);
    setError("");
    setResult("");
    setRows([]);
    try {
      const book = XLSX.read(await file.arrayBuffer(), { type: "array" });
      const sheet = book.Sheets[book.SheetNames[0]];
      const data = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: false, defval: "" });
      const headers = (data[0] ?? []).slice(0, 4).map((value) => String(value).trim().toLocaleLowerCase("vi"));
      if (headers.join("|") !== "tiết bắt đầu|tiết kết thúc|giờ bắt đầu|giờ kết thúc") {
        throw new Error("Kiểm tra tên và thứ tự bốn cột theo hướng dẫn trong ô tải tệp.");
      }
      const parsed = data
        .slice(1)
        .map((cells, index): PreviewRow | null => {
          if (!cells.some((cell) => String(cell).trim())) return null;
          const startTiet = Number(cells[0]),
            endTiet = Number(cells[1]);
          const startTime = parseTime(cells[2]),
            endTime = parseTime(cells[3]);
          if (
            !Number.isInteger(startTiet) ||
            !Number.isInteger(endTiet) ||
            startTiet < 1 ||
            endTiet < startTiet ||
            !startTime ||
            !endTime ||
            startTime >= endTime
          )
            return { row: index + 2, error: "Kiểm tra tiết và giờ (HH:mm); giờ kết thúc phải sau giờ bắt đầu." };
          return { row: index + 2, slot: { startTiet, endTiet, startTime, endTime } };
        })
        .filter((row): row is PreviewRow => row !== null);
      setRows(parsed);
      if (!parsed.length) setError("File chưa có dữ liệu ca học.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không đọc được file Excel. Vui lòng chọn file .xlsx hoặc .xls.");
    }
  };

  const save = async (edited?: Slot) => {
    setLoading(true);
    setResult("");
    if (!edited) setError("");
    try {
      const payload = edited ? [edited] : rows.map((row) => row.slot);
      const { data } = await axiosInstance.post<{ slots: number; updatedSchedules: number }>(
        slotUrl,
        { rows: payload },
        { silent: true }
      );
      if (edited) {
        setResult(
          `Đã lưu giờ tiết ${edited.startTiet}–${edited.endTiet} và cập nhật ${data.updatedSchedules} lịch học.`
        );
      } else {
        setResult(`Đã lưu ${data.slots} ca và cập nhật giờ cho ${data.updatedSchedules} lịch học.`);
        setRows([]);
        setFilename("");
      }
      await Promise.all(
        [slotKey, ["academic"], ["teacher"], ["student"]].map((queryKey) => client.invalidateQueries({ queryKey }))
      );
    } catch (e) {
      if (edited) throw e;
      setError(e instanceof Error ? e.message : "Không thể lưu khung giờ.");
    } finally {
      setLoading(false);
    }
  };
  return (
    <div className="min-w-0 space-y-6">
      <PageHeader
        title="Khung giờ ca học"
        description="Nhập nhiều ca từ Excel hoặc chỉnh sửa từng ca trong danh sách đang áp dụng."
      />
      <ScheduleImportNav />
      <section className="space-y-4 workspace-panel p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-bold">1. Chọn file Excel</h2>
            {/* <p className="mt-1 text-sm text-slate-600">
              Các cột: Tiết bắt đầu, Tiết kết thúc, Giờ bắt đầu, Giờ kết thúc. Giờ dùng định dạng HH:mm.
            </p> */}
          </div>
        </div>
        <ExcelDropzone
          disabled={loading}
          onFile={(file) => void handleFile(file)}
          accept=".xlsx,.xls"
          hint="Tiết bắt đầu | Tiết kết thúc | Giờ bắt đầu | Giờ kết thúc"
        />
        {filename && <p className="text-sm">File đã chọn: {filename}</p>}
      </section>
      {error && (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          {error}
        </p>
      )}
      {rows.length > 0 && (
        <section className="space-y-4 workspace-panel p-5">
          <h2 className="font-bold">2. Kiểm tra trước khi lưu</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr>
                  <th className="p-2">Dòng</th>
                  <th className="p-2">Tiết</th>
                  <th className="p-2">Giờ học</th>
                  <th className="p-2">Kiểm tra</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ row, slot, error: rowError }) => (
                  <tr className="border-t" key={row}>
                    <td className="p-2">{row}</td>
                    <td className="p-2">{slot ? `${slot.startTiet}–${slot.endTiet}` : "—"}</td>
                    <td className="p-2">{slot ? `${slot.startTime.slice(0, 5)}–${slot.endTime.slice(0, 5)}` : "—"}</td>
                    <td className={rowError ? "p-2 text-rose-700" : "p-2 text-emerald-700"}>{rowError || "Hợp lệ"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-sm text-slate-600">
            Các ca cùng cặp tiết sẽ được cập nhật. Lịch đã có và lịch nhập sau sẽ tự nhận giờ khi khớp chính xác cặp
            tiết.
          </p>
          <Button
            className="min-h-11"
            disabled={loading || rows.some((row) => !!row.error)}
            onClick={() => void save()}
          >
            {loading ? "Đang lưu và đồng bộ…" : "Lưu và đồng bộ lịch học"}
          </Button>
        </section>
      )}
      <section className="workspace-panel space-y-3 p-5">
        <h2 className="font-bold">Khung giờ đang áp dụng</h2>
        {result && (
          <p role="status" className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">
            {result}
          </p>
        )}
        {slots.isPending ? (
          <p role="status">Đang tải khung giờ…</p>
        ) : slots.isError ? (
          <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-rose-700">
            {slots.error.message}
            <Button variant="outline" onClick={() => void slots.refetch()}>
              Thử lại
            </Button>
          </div>
        ) : slots.data.length ? (
          <ul className="grid gap-3 md:grid-cols-2">
            {slots.data.map((slot, index, list) => (
              <AppliedSlot
                key={`${slot.startTiet}-${slot.endTiet}`}
                slot={slot}
                previous={list[index - 1]}
                next={list[index + 1]}
                loading={loading}
                onSave={save}
              />
            ))}
          </ul>
        ) : (
          <p className="text-sm text-slate-600">Chưa có khung giờ. Nhập file Excel để đồng bộ lịch học.</p>
        )}
      </section>
    </div>
  );
}
