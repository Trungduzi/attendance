import { useState } from "react";

import { ImportStatusLabel, ImportTypeLabel } from "@/enums/import.enum";
import axiosInstance from "@/services/api/axios";
import { useQuery, useQueryClient } from "@tanstack/react-query";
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
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<string>("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [rolling, setRolling] = useState(false);

  const historyQuery = useQuery({
    queryKey: ["admin", "imports", filter],
    queryFn: async ({ signal }) => {
      const { data } = await axiosInstance.get<History[]>("/admin/imports", {
        params: filter ? { type: filter } : undefined,
        signal
      });
      return data;
    }
  });
  const histories = historyQuery.data ?? [];
  const loading = historyQuery.isPending;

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
      await queryClient.invalidateQueries({ queryKey: ["admin", "imports"] });
    } catch (e: unknown) {
      toast.error((e as { message?: string })?.message || "Rollback thất bại");
    } finally {
      setRolling(false);
    }
  };

  return (
    <div className="min-w-0">
      <h1 className="mb-1 text-2xl font-semibold">Lịch sử import</h1>
      <p className="mb-4 text-sm text-muted-foreground">
        Xem kết quả từng lần nhập dữ liệu và hoàn tác khi cần điều chỉnh.
      </p>
      <div className="mb-4 flex flex-wrap gap-2">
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
      {historyQuery.isError && (
        <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          Không tải được lịch sử.{" "}
          <button className="font-semibold underline" onClick={() => void historyQuery.refetch()}>
            Thử lại
          </button>
        </p>
      )}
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
