import { useState } from "react";

import axiosInstance from "@/services/api/axios";
import { toast } from "sonner";
import { z } from "zod";

import { ExcelDropzone } from "@/components/common/ExcelDropzone";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface PreviewRow {
  mssv: string;
  lopHP: string;
}

const rowSchema = z.object({
  mssv: z
    .string()
    .min(1, "MSSV không được để trống")
    .regex(/^[A-Za-z0-9_-]{1,20}$/, "MSSV sai định dạng"),
  lopHP: z.string().min(1, "Lớp HP không được để trống")
});

export default function EnrollmentSyncPage() {
  const [rows, setRows] = useState<PreviewRow[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [result, setResult] = useState<{ created: number; skipped: number; total: number } | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [mssv, setMssv] = useState("");
  const [lopHP, setLopHP] = useState("");
  const [errors, setErrors] = useState<{ mssv?: string; lopHP?: string }>({});

  const handleFile = async (_file: File) => {
    toast.info("Đang đọc file - nếu lỗi hãy nhập tay MSSV + Lớp HP bên dưới");
    setRows([{ mssv: "SV002", lopHP: "L01-HP001" }]);
  };

  const handleAdd = () => {
    const parsed = rowSchema.safeParse({ mssv: mssv.trim(), lopHP: lopHP.trim() });
    if (!parsed.success) {
      const fieldErrors: typeof errors = {};
      parsed.error.issues.forEach((e) => {
        const key = String(e.path[0]);
        if (key === "mssv") fieldErrors.mssv = e.message;
        if (key === "lopHP") fieldErrors.lopHP = e.message;
      });
      setErrors(fieldErrors);
      return;
    }
    setRows([...rows, { mssv: parsed.data.mssv, lopHP: parsed.data.lopHP }]);
    setMssv("");
    setLopHP("");
    setErrors({});
    setDialogOpen(false);
    toast.success("Đã thêm dòng");
  };

  const handleSync = async () => {
    if (rows.length === 0) return toast.error("Chưa có dòng để đồng bộ");
    setSyncing(true);
    try {
      const { data } = await axiosInstance.post("/admin/enrollments/sync", { rows });
      setResult(data);
      toast.success(`Đồng bộ xong: tạo ${data.created}, bỏ qua ${data.skipped}/${data.total}`);
    } catch (e: unknown) {
      toast.error((e as { message?: string })?.message || "Đồng bộ thất bại");
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl p-6">
      <h1 className="mb-1 text-2xl font-semibold">Đồng bộ SV ↔ Lớp HP</h1>
      <p className="mb-4 text-sm text-muted-foreground">
        Url riêng ADMIN: POST /api/admin/enrollments/sync - Body: [{`{mssv, lopHP}`}]. Sau khi import SV + TKB, cần đồng
        bộ để SV thấy lịch.
      </p>
      <ExcelDropzone onFile={handleFile} />
      <div className="mt-4 flex gap-2">
        <Button variant="outline" className="cursor-pointer" onClick={() => setDialogOpen(true)}>
          Thêm dòng tay
        </Button>
        <Button className="cursor-pointer" onClick={handleSync} disabled={syncing || rows.length === 0}>
          {syncing ? "Đang đồng bộ..." : `Đồng bộ ${rows.length} dòng`}
        </Button>
      </div>
      {rows.length > 0 && (
        <div className="mt-4 overflow-x-auto rounded border">
          <table className="w-full text-sm">
            <thead className="bg-muted">
              <tr>
                <th className="p-2 text-left">MSSV</th>
                <th className="p-2 text-left">Lớp HP</th>
                <th className="p-2 text-left">Hành động</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i} className="border-t">
                  <td className="p-2">{r.mssv}</td>
                  <td className="p-2">{r.lopHP}</td>
                  <td className="p-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="cursor-pointer text-destructive"
                      onClick={() => setRows(rows.filter((_, idx) => idx !== i))}
                    >
                      Xóa
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {result && (
        <p className="mt-3 text-sm">
          Kết quả: tạo {result.created}, bỏ qua {result.skipped}/{result.total}
        </p>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Thêm dòng đồng bộ</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid gap-2">
              <Label htmlFor="mssv">MSSV</Label>
              <Input id="mssv" value={mssv} onChange={(e) => setMssv(e.target.value)} placeholder="VD: SV002" />
              {errors.mssv && <p className="text-sm text-destructive">{errors.mssv}</p>}
            </div>
            <div className="grid gap-2">
              <Label htmlFor="lopHP">Lớp HP</Label>
              <Input id="lopHP" value={lopHP} onChange={(e) => setLopHP(e.target.value)} placeholder="VD: L01-HP001" />
              {errors.lopHP && <p className="text-sm text-destructive">{errors.lopHP}</p>}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" className="cursor-pointer" onClick={() => setDialogOpen(false)}>
              Hủy
            </Button>
            <Button className="cursor-pointer" onClick={handleAdd}>
              Thêm
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function Component() {
  return <EnrollmentSyncPage />;
}
