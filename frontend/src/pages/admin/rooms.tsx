import { useEffect, useState } from "react";

import axiosInstance from "@/services/api/axios";

interface Room {
  id: string;
  name: string;
  lat: number | null;
  lng: number | null;
  radiusM: number;
}

export default function RoomsPage() {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await axiosInstance.get<Room[]>("/admin/rooms");
      setRooms(data);
    } catch {
      // fallback: rooms from timetable import already created, list via /admin/rooms may not exist yet -> show empty
      setRooms([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="p-6">
      <h1 className="mb-1 text-2xl font-semibold">Phòng học & GPS</h1>
      <p className="mb-4 text-sm text-muted-foreground">
        Mỗi phòng có lat/lng + bán kính cho phép (geofencing). Đồng bộ từ TKB, có thể chỉnh tay.
      </p>
      {loading ? (
        <p className="text-sm">Đang tải...</p>
      ) : rooms.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Chưa có phòng - Import TKB sẽ tự tạo phòng (P301...). Sau đó cấu hình GPS tại đây.
        </p>
      ) : (
        <div className="overflow-x-auto rounded border">
          <table className="w-full text-sm">
            <thead className="bg-muted">
              <tr>
                <th className="p-2 text-left">Phòng</th>
                <th className="p-2 text-left">Lat</th>
                <th className="p-2 text-left">Lng</th>
                <th className="p-2 text-left">Bán kính (m)</th>
              </tr>
            </thead>
            <tbody>
              {rooms.map((r) => (
                <tr key={r.id} className="border-t">
                  <td className="p-2">{r.name}</td>
                  <td className="p-2">{r.lat ?? "-"}</td>
                  <td className="p-2">{r.lng ?? "-"}</td>
                  <td className="p-2">{r.radiusM}</td>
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
  return <RoomsPage />;
}
