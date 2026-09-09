import { useEffect, useState } from "react";

import axiosInstance from "@/services/api/axios";
import { toast } from "sonner";

interface Schedule {
  id: string;
  date: string;
  startTiet: number;
  endTiet: number;
  courseCode: string;
  courseName: string;
  classCode: string;
  teacherName: string;
  roomName: string;
}

export default function StudentSchedulePage() {
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [date, setDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await axiosInstance.get<Schedule[]>(`/student/schedules${date ? `?date=${date}` : ""}`);
      setSchedules(data);
    } catch (e: unknown) {
      toast.error((e as { message?: string })?.message || "Lỗi tải lịch");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [date]);

  return (
    <div className="mx-auto max-w-5xl p-6">
      <h1 className="mb-1 text-2xl font-semibold">Lịch học</h1>
      <p className="mb-4 text-sm text-muted-foreground">
        Lấy từ Enrollment + Schedule - Sinh viên xem lịch theo ngày/tuần
      </p>
      <div className="mb-4 flex gap-2">
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="rounded border p-2 text-sm"
        />
        <button onClick={() => setDate("")} className="rounded border px-3 py-2 text-sm">
          Tất cả
        </button>
        <button onClick={load} className="rounded bg-primary px-4 py-2 text-sm text-primary-foreground cursor-pointer">
          Tải lại
        </button>
      </div>
      {loading ? (
        <p className="text-sm">Đang tải...</p>
      ) : schedules.length === 0 ? (
        <p className="text-sm text-muted-foreground">Chưa có lịch - cần Admin đồng bộ Enrollment</p>
      ) : (
        <div className="overflow-x-auto rounded border">
          <table className="w-full text-sm">
            <thead className="bg-muted">
              <tr>
                <th className="p-2">Ngày</th>
                <th className="p-2">Lớp HP</th>
                <th className="p-2">Môn</th>
                <th className="p-2">Tiết</th>
                <th className="p-2">Phòng</th>
                <th className="p-2">GV</th>
              </tr>
            </thead>
            <tbody>
              {schedules.map((s) => (
                <tr key={s.id} className="border-t">
                  <td className="p-2">{s.date}</td>
                  <td className="p-2">{s.classCode}</td>
                  <td className="p-2">{s.courseName}</td>
                  <td className="p-2">
                    {s.startTiet}-{s.endTiet}
                  </td>
                  <td className="p-2">{s.roomName}</td>
                  <td className="p-2">{s.teacherName}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function Component() {
  return <StudentSchedulePage />;
}
