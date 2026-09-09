import { useEffect, useState } from "react";

import { ImportStatusLabel, ImportTypeLabel } from "@/enums/import.enum";
import axiosInstance from "@/services/api/axios";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";

interface History {
  id: string;
  type: string;
  filename: string;
  totalRows: number;
  createdCount: number;
  updatedCount: number;
  errorCount: number;
  status: string;
  createdAt: string;
  rolledBackAt?: string;
}

export default function ImportHistoryPage() {
  const [histories, setHistories] = useState<History[]>([]);
  const [filter, setFilter] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [rolling, setRolling] = useState(false);

  const load = async (type?: string) => {
    setLoading(true);
    try {
      const url = type ? `/admin/imports?type=${type}` : "/admin/imports";
      const { data } = await axiosInstance.get<History[]>(url);
      setHistories(data);
    } catch (e: unknown) {
      toast.error((e as { message?: string })?.message || "Lỗi tải lịch sử");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(filter || undefined);
  }, [filter]);

  const openRollbackDialog = (id: string) => {
    setSelectedId(id);
    setDialogOpen(true);
  };

  const handleRollback = async () => {
    if (!selectedId) return;
    setRolling(true);
    try {
      const { data } = await axiosInstance.post(`/admin/imports/${selectedId}/rollback`);
      toast.success(`Rollback thành công: ${data.reverted} dòng đã khôi phục`);
      setDialogOpen(false);
      load(filter || undefined);
    } catch (e: unknown) {
      toast.error((e as { message?: string })?.message || "Rollback thất bại");
    } finally {
      setRolling(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl p-6">
      <h1 className="mb-1 text-2xl font-semibold">Lịch sử import</h1>
      <p className="mb-4 text-sm text-muted-foreground">
        Mỗi lần import được lưu DB, có thể rollback nếu lỗi. Server @Transactional đảm bảo không lỗi giữa chừng.
      </p>
      <div className="mb-4 flex gap-2">
        <Button
          variant={filter === "" ? "default" : "secondary"}
          size="sm"
          className="cursor-pointer"
          onClick={() => setFilter("")}
        >
          Tất cả
        </Button>
        <Button
          variant={filter === "STUDENT" ? "default" : "secondary"}
          size="sm"
          className="cursor-pointer"
          onClick={() => setFilter("STUDENT")}
        >
          {ImportTypeLabel.STUDENT}
        </Button>
        <Button
          variant={filter === "TIMETABLE" ? "default" : "secondary"}
          size="sm"
          className="cursor-pointer"
          onClick={() => setFilter("TIMETABLE")}
        >
          {ImportTypeLabel.TIMETABLE}
        </Button>
      </div>
      {loading ? (
        <p className="text-sm">Đang tải...</p>
      ) : (
        <div className="overflow-x-auto rounded border">
          <table className="w-full text-sm">
            <thead className="bg-muted">
              <tr>
                <th className="p-2 text-left">Thời gian</th>
                <th className="p-2 text-left">Loại</th>
                <th className="p-2 text-left">File</th>
                <th className="p-2 text-left">Tổng</th>
                <th className="p-2 text-left">Tạo/Cập nhật</th>
                <th className="p-2 text-left">Trạng thái</th>
                <th className="p-2 text-left">Hành động</th>
              </tr>
            </thead>
            <tbody>
              {histories.map((h) => (
                <tr key={h.id} className="border-t">
                  <td className="p-2 text-xs">{new Date(h.createdAt).toLocaleString("vi-VN")}</td>
                  <td className="p-2">{ImportTypeLabel[h.type as keyof typeof ImportTypeLabel] ?? h.type}</td>
                  <td className="p-2">{h.filename}</td>
                  <td className="p-2">{h.totalRows}</td>
                  <td className="p-2">
                    {h.createdCount}/{h.updatedCount}
                  </td>
                  <td className="p-2">
                    <span
                      className={`rounded px-2 py-1 text-xs ${h.status === "ROLLED_BACK" ? "bg-red-100 text-red-700" : "bg-green-100 text-green-700"}`}
                    >
                      {ImportStatusLabel[h.status as keyof typeof ImportStatusLabel] ?? h.status}
                    </span>
                  </td>
                  <td className="p-2">
                    {h.status !== "ROLLED_BACK" && (
                      <Button
                        variant="destructive"
                        size="sm"
                        className="cursor-pointer"
                        onClick={() => openRollbackDialog(h.id)}
                      >
                        Rollback
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
              {histories.length === 0 && (
                <tr>
                  <td colSpan={7} className="p-4 text-center text-sm text-muted-foreground">
                    Chưa có lịch sử
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Xác nhận rollback?</DialogTitle>
            <DialogDescription>
              Dữ liệu đã tạo sẽ bị xóa, dữ liệu cập nhật sẽ được khôi phục về trước khi import. Hành động này không thể
              hoàn tác.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              className="cursor-pointer"
              onClick={() => setDialogOpen(false)}
              disabled={rolling}
            >
              Hủy
            </Button>
            <Button variant="destructive" className="cursor-pointer" onClick={handleRollback} disabled={rolling}>
              {rolling ? "Đang rollback..." : "Xác nhận rollback"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function Component() {
  return <ImportHistoryPage />;
}
