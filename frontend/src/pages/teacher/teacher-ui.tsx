import { useState } from "react";

import { AlertCircle, CalendarDays, MapPin, Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { errorMessage, formatSchoolDate, formatSchoolTime } from "./teacher-data";
import type { AttendanceRow, AttendanceStatus, TeacherSession } from "./teacher-data";
import { AttendanceImageDialog } from "./attendance-image-dialog";
import { AttendanceAdjustmentDialog } from "./attendance-adjustment-dialog";

const statusLabels: Record<AttendanceStatus, string> = {
  PRESENT: "Có mặt",
  LATE: "Đi muộn",
  ABSENT: "Vắng",
  PENDING: "Chưa điểm danh",
  RETRY: "Điểm danh lại"
};
const statusStyles: Record<AttendanceStatus, string> = {
  PRESENT: "bg-emerald-50 text-emerald-800",
  LATE: "bg-amber-50 text-amber-800",
  ABSENT: "bg-rose-50 text-rose-800",
  PENDING: "bg-slate-100 text-slate-600",
  RETRY: "bg-amber-50 text-amber-800"
};

export function ErrorNotice({ error, retry }: { error: unknown; retry?: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
    >
      <AlertCircle aria-hidden="true" className="h-5 w-5 shrink-0" />
      <p className="min-w-0 flex-1">{errorMessage(error)}</p>
      {retry && (
        <Button className="min-h-11" variant="outline" onClick={retry}>
          Thử lại
        </Button>
      )}
    </div>
  );
}

export function SessionBadge({ status }: { status: "OPEN" | "CLOSED" }) {
  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-xs font-bold ${status === "OPEN" ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-600"}`}
    >
      {status === "OPEN" ? "Đang điểm danh" : "Đã kết thúc"}
    </span>
  );
}

export function SessionHeading({ session }: { session: TeacherSession }) {
  return (
    <div className="min-w-0 space-y-2">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-xl font-bold">{session.courseName || session.courseCode || "Buổi học"}</h2>
        <SessionBadge status={session.status} />
      </div>
      <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-600">
        <span className="font-semibold text-slate-900">{session.classCode}</span>
        <span className="inline-flex items-center gap-1.5">
          <CalendarDays aria-hidden="true" className="h-4 w-4" />
          {formatSchoolDate(session.date)} · Tiết {session.startTiet}–{session.endTiet}
          {session.startTime && session.endTime && ` · ${session.startTime.slice(0, 5)}–${session.endTime.slice(0, 5)}`}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <MapPin aria-hidden="true" className="h-4 w-4" />
          {session.roomName || "Chưa có phòng"}
        </span>
      </div>
    </div>
  );
}

export function AttendanceStats({ records }: { records: AttendanceRow[]; closed: boolean }) {
  const present = records.filter((r) => r.status === "PRESENT" || r.status === "LATE").length;
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-4 xl:grid-cols-5">
      {[
        { label: "Tổng sinh viên", value: records.length, color: "text-slate-950" },
        { label: "Đã điểm danh", value: present, color: "text-emerald-700" },
        { label: "Chưa điểm danh", value: records.filter((r) => r.status === "PENDING").length, color: "text-slate-700" },
        { label: "Vắng", value: records.filter((r) => r.status === "ABSENT").length, color: "text-rose-700" },
        { label: "Điểm danh lại", value: records.filter((r) => r.status === "RETRY").length, color: "text-amber-700" }
      ].map((item) => (
        <div key={item.label} className="rounded-2xl border border-slate-200 bg-white p-3 sm:p-5">
          <p className="text-xs text-slate-600 sm:text-sm">{item.label}</p>
          <p className={`mt-1 text-3xl font-bold tabular-nums ${item.color}`}>{item.value}</p>
        </div>
      ))}
    </div>
  );
}

export function AttendanceTable({ records, closed }: { records: AttendanceRow[]; closed: boolean }) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("ALL");
  const [selectedImage, setSelectedImage] = useState<AttendanceRow | null>(null);
  const [adjusting, setAdjusting] = useState<AttendanceRow | null>(null);
  const filtered = records.filter((r) => {
    const matches = `${r.mssv} ${r.name}`.toLocaleLowerCase("vi").includes(search.trim().toLocaleLowerCase("vi"));
    return (
      matches &&
      (filter === "ALL" || (filter === "PRESENT" ? r.status === "PRESENT" || r.status === "LATE" : r.status === filter))
    );
  });
  const badge = (r: AttendanceRow) => (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${statusStyles[r.status]}`}>
      {statusLabels[r.status]}
    </span>
  );
  const face = (r: AttendanceRow) =>
    r.faceConfidence == null ? "Chưa xác thực" : `${(r.faceConfidence * 100).toFixed(1)}%`;
  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <div className="space-y-4 p-4 sm:p-5">
        <div>
          <h2 className="font-bold">Danh sách sinh viên</h2>
          <p className="mt-1 text-sm text-slate-600">
            {closed
              ? "Kết quả đã lưu khi kết thúc buổi điểm danh."
              : "Kết quả tự cập nhật. Sinh viên chưa điểm danh sẽ được ghi nhận vắng khi kết thúc."}
          </p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <label htmlFor="attendance-search" className="sr-only">
              Tìm tên hoặc mã sinh viên
            </label>
            <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-slate-500" />
            <Input
              id="attendance-search"
              className="min-h-11 pl-9"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm tên hoặc mã sinh viên"
            />
          </div>
          <div>
            <label htmlFor="attendance-status" className="sr-only">
              Lọc trạng thái điểm danh
            </label>
            <select
              id="attendance-status"
              className="min-h-11 w-full rounded-md border border-input bg-white px-3 text-sm sm:w-48"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="ALL">Tất cả trạng thái</option>
              <option value="PRESENT">Đã điểm danh</option>
              <option value={closed ? "ABSENT" : "PENDING"}>{closed ? "Vắng" : "Chưa điểm danh"}</option>
              {!closed && <option value="ABSENT">Vắng (giảng viên điều chỉnh)</option>}
              <option value="RETRY">Điểm danh lại</option>
            </select>
          </div>
        </div>
        <p className="text-xs text-slate-500" aria-live="polite">
          Hiển thị {filtered.length} / {records.length} sinh viên · Giờ Việt Nam
        </p>
      </div>
      {filtered.length === 0 ? (
        <p className="border-t bg-slate-50 px-5 py-10 text-center text-sm text-slate-600">
          {records.length
            ? "Không tìm thấy sinh viên phù hợp."
            : "Chưa có sinh viên trong danh sách lớp. Vui lòng kiểm tra với phòng Đào tạo."}
        </p>
      ) : (
        <>
          <div className="divide-y border-t md:hidden">
            {filtered.map((r) => (
              <article key={r.studentId} className="space-y-3 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold">{r.name}</p>
                    <p className="text-sm text-slate-600">{r.mssv}</p>
                  </div>
                  {badge(r)}
                </div>
                <dl className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <dt className="text-slate-500">Giờ điểm danh</dt>
                    <dd>{formatSchoolTime(r.createdAt)}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Khuôn mặt</dt>
                    <dd>{face(r)}</dd>
                  </div>
                </dl>
                {r.hasAttendanceImage ? <Button variant="outline" className="min-h-11" onClick={() => setSelectedImage(r)}>Xem ảnh điểm danh</Button> : (r.status === "PRESENT" || r.status === "LATE") && <p className="text-xs text-slate-500">Không có ảnh điểm danh được lưu</p>}
                {r.manualOverride && <p className="text-xs text-slate-600">Giảng viên điều chỉnh: {r.manualReason}</p>}
                {r.status === "RETRY" && r.hasAttendanceImage && <p className="text-xs text-slate-600">Ảnh và giờ bên trên thuộc lượt trước.</p>}
                <Button variant="outline" className="min-h-11" onClick={() => setAdjusting(r)}>Điều chỉnh trạng thái</Button>
              </article>
            ))}
          </div>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Kết quả điểm danh sinh viên</caption>
              <thead className="border-y bg-slate-50 text-slate-600">
                <tr>
                  {["Sinh viên", "Trạng thái", "Giờ điểm danh", "Khoảng cách", "Khuôn mặt", "Ảnh điểm danh", "Thao tác"].map((label) => (
                    <th key={label} scope="col" className="px-5 py-3 font-semibold">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                {filtered.map((r) => (
                  <tr key={r.studentId} className="hover:bg-slate-50">
                    <td className="px-5 py-4">
                      <p className="font-semibold">{r.name}</p>
                      <p className="text-xs text-slate-500">{r.mssv}</p>
                    </td>
                    <td className="px-5 py-4">{badge(r)}{r.manualOverride && <p className="mt-1 max-w-48 break-words text-xs text-slate-600">Giảng viên điều chỉnh: {r.manualReason}</p>}{r.status === "RETRY" && r.hasAttendanceImage && <p className="mt-1 text-xs text-slate-500">Ảnh và giờ của lượt trước</p>}</td>
                    <td className="px-5 py-4 tabular-nums">{formatSchoolTime(r.createdAt)}</td>
                    <td className="px-5 py-4">{r.distanceM == null ? "—" : `${r.distanceM.toFixed(0)} m`}</td>
                    <td className="px-5 py-4">{face(r)}</td>
                    <td className="px-5 py-4">{r.hasAttendanceImage ? <Button variant="outline" className="min-h-11" onClick={() => setSelectedImage(r)}>Xem ảnh<span className="sr-only"> điểm danh của {r.name}</span></Button> : <span className="text-slate-500">Không có ảnh</span>}</td>
                    <td className="px-5 py-4"><Button variant="outline" className="min-h-11" onClick={() => setAdjusting(r)}>Điều chỉnh<span className="sr-only"> trạng thái của {r.name}</span></Button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      {selectedImage && <AttendanceImageDialog record={selectedImage} onClose={() => setSelectedImage(null)} />}
      {adjusting && <AttendanceAdjustmentDialog record={adjusting} onClose={() => setAdjusting(null)} />}
    </section>
  );
}
