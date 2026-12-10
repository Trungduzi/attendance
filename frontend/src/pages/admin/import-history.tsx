import { useState } from "react";

import { ImportStatusLabel, ImportTypeLabel } from "@/enums/import.enum";
import axiosInstance from "@/services/api/axios";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { History as HistoryIcon, Undo2 } from "lucide-react";
import { toast } from "sonner";

import { PageHeader } from "@/components/common/page-sections";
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
      toast.success(`Đã hoàn tác: ${data.reverted} dòng đã khôi phục`);
      setDialogOpen(false);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin"] }),
        queryClient.invalidateQueries({ queryKey: ["academic"] })
      ]);
    } catch (e: unknown) {
      toast.error((e as { message?: string })?.message || "Không thể hoàn tác");
    } finally {
      setRolling(false);
    }
  };

  return (
    <div className="workspace-page">
      <PageHeader
        title="Lịch sử nhập dữ liệu"
        description="Tra cứu kết quả nhập sinh viên và thời khóa biểu, hoàn tác lần nhập khi cần."
      />
      <section className="workspace-panel">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b px-4 py-3 sm:px-5">
          <h2 className="font-display flex items-center gap-2.5 text-base font-bold">
            <HistoryIcon aria-hidden="true" className="size-[18px] text-muted-foreground" />
            Nhật ký nhập liệu
          </h2>
          <div
            role="group"
            aria-label="Lọc theo loại tệp"
            className="flex flex-wrap gap-x-1"
          >
            {[["", "Tất cả"], ...Object.entries(ImportTypeLabel)].map(([value, label]) => (
              <button
                type="button"
                key={value}
                aria-pressed={filter === value}
                onClick={() => setFilter(value)}
                className={`min-h-11 border-b-2 px-3 text-xs font-semibold transition-colors ${filter === value ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:bg-muted hover:text-foreground"}`}
              >
                {label}
              </button>
            ))}
          </div>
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
          <p role="status" className="p-8 text-center text-sm text-muted-foreground">
            Đang tải lịch sử…
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead className="bg-muted text-xs text-slate-600">
                <tr>
                  <th scope="col" className="whitespace-nowrap px-4 py-3.5 text-left font-semibold">
                    Thời gian
                  </th>
                  <th scope="col" className="whitespace-nowrap px-4 py-3.5 text-left font-semibold">
                    Loại
                  </th>
                  <th scope="col" className="whitespace-nowrap px-4 py-3.5 text-left font-semibold">
                    Tệp dữ liệu
                  </th>
                  <th scope="col" className="whitespace-nowrap px-4 py-3.5 text-left font-semibold">
                    Tổng
                  </th>
                  <th scope="col" className="whitespace-nowrap px-4 py-3.5 text-left font-semibold">
                    Tạo/Cập nhật
                  </th>
                  <th scope="col" className="whitespace-nowrap px-4 py-3.5 text-left font-semibold">
                    Trạng thái
                  </th>
                  <th scope="col" className="whitespace-nowrap px-4 py-3.5 text-left font-semibold">
                    Hành động
                  </th>
                </tr>
              </thead>
              <tbody>
                {histories.map((h) => (
                  <tr key={h.id} className="border-t">
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-muted-foreground">
                      {new Date(h.createdAt).toLocaleString("vi-VN")}
                    </td>
                    <td className="px-4 py-3">{ImportTypeLabel[h.type as keyof typeof ImportTypeLabel] ?? h.type}</td>
                    <td className="min-w-40 break-all px-4 py-3 font-semibold">{h.filename}</td>
                    <td className="px-4 py-3">{h.totalRows}</td>
                    <td className="px-4 py-3">
                      {h.createdCount}/{h.updatedCount}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex whitespace-nowrap rounded-sm px-2 py-1 text-xs font-medium ${h.status === "ROLLED_BACK" ? "bg-amber-50 text-amber-800" : "bg-emerald-50 text-emerald-800"}`}
                      >
                        {h.status === "ROLLED_BACK"
                          ? "Đã hoàn tác"
                          : (ImportStatusLabel[h.status as keyof typeof ImportStatusLabel] ?? h.status)}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {h.status !== "ROLLED_BACK" && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="cursor-pointer"
                          onClick={() => openRollbackDialog(h.id)}
                        >
                          <Undo2 aria-hidden="true" /> Hoàn tác
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
                {!historyQuery.isError && histories.length === 0 && (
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
      </section>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Hoàn tác lần nhập này?</DialogTitle>
            <DialogDescription>
              Dữ liệu đã tạo sẽ bị xóa, dữ liệu cập nhật sẽ được khôi phục về thời điểm trước khi nhập. Hành động này
              không thể hoàn tác.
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
              {rolling ? "Đang hoàn tác…" : "Xác nhận hoàn tác"}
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
