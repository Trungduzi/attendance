import { useState } from "react";

import axiosInstance from "@/services/api/axios";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";

import { ExcelDropzone } from "@/components/common/ExcelDropzone";
import { FormSection, PageHeader } from "@/components/common/page-sections";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface Room {
  id: string;
  name: string;
  lat: number | null;
  lng: number | null;
  radiusM: number;
}

interface RoomPreviewRow {
  rowNum: number;
  name: string;
  lat: number | null;
  lng: number | null;
  radiusM: number;
  mapping: string;
  errors: string[];
  valid: boolean;
}

interface RoomPreview {
  totalRows: number;
  validRows: number;
  errorRows: number;
  preview: RoomPreviewRow[];
}

export default function RoomsPage() {
  const [edit, setEdit] = useState<Room | null>(null);
  const [form, setForm] = useState({ lat: "", lng: "", radiusM: "100", name: "" });
  const [saving, setSaving] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<RoomPreview | null>(null);
  const [importing, setImporting] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const roomsQuery = useQuery({
    queryKey: ["admin", "rooms"],
    queryFn: async ({ signal }) => {
      const { data } = await axiosInstance.get<Room[] | { data: Room[] }>("/admin/rooms", { signal });
      const list = Array.isArray(data) ? data : data.data;
      return Array.isArray(list) ? list : [];
    }
  });
  const rooms = roomsQuery.data ?? [];
  const loading = roomsQuery.isPending;
  const load = () => roomsQuery.refetch();

  const openEdit = (r: Room) => {
    setEdit(r);
    setForm({
      lat: r.lat?.toString() ?? "",
      lng: r.lng?.toString() ?? "",
      radiusM: r.radiusM.toString(),
      name: r.name
    });
  };

  const handleSave = async () => {
    if (!edit) return;
    const lat = form.lat.trim() === "" ? null : Number(form.lat);
    const lng = form.lng.trim() === "" ? null : Number(form.lng);
    const radiusM = Number(form.radiusM);
    if (lat != null && (isNaN(lat) || lat < -90 || lat > 90)) return toast.error("Lat phải từ -90 đến 90");
    if (lng != null && (isNaN(lng) || lng < -180 || lng > 180)) return toast.error("Lng phải từ -180 đến 180");
    if (isNaN(radiusM) || radiusM < 10 || radiusM > 1000) return toast.error("Bán kính 10-1000m");
    if (!form.name.trim()) return toast.error("Tên phòng không được trống");
    setSaving(true);
    try {
      await axiosInstance.put(`/admin/rooms/${edit.id}`, {
        name: form.name.trim(),
        lat,
        lng,
        radiusM
      });
      toast.success("Cập nhật phòng thành công");
      setEdit(null);
      await load();
    } catch (e: unknown) {
      const msg =
        (e as { response?: { data?: { message?: string } }; message?: string })?.response?.data?.message ||
        (e as { message?: string })?.message ||
        "Lưu thất bại";
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleImportFile = async (f: File) => {
    setImportFile(f);
    setImporting(true);
    try {
      const formData = new FormData();
      formData.append("file", f);
      const { data } = await axiosInstance.post("/admin/rooms/import", formData, {
        headers: { "Content-Type": "multipart/form-data" }
      });
      setPreview(data as unknown as RoomPreview);
    } catch {
      setPreview(null);
    } finally {
      setImporting(false);
    }
  };

  const handleConfirmImport = async () => {
    if (!preview) return;
    const rows = preview.preview
      .filter((r) => r.valid)
      .map((r) => ({ name: r.name, lat: r.lat, lng: r.lng, radiusM: r.radiusM }));
    if (rows.length === 0) return toast.error("Không có dòng hợp lệ để import");
    setConfirming(true);
    try {
      await axiosInstance.post("/admin/rooms/import/confirm", { rows });
      setPreview(null);
      setImportFile(null);
      load();
    } catch {
      // lỗi đã được global toast
    } finally {
      setConfirming(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Phòng học & GPS" description="Quản lý phòng học và phạm vi vị trí cho phép điểm danh." />
      <FormSection
        title="Nhập danh sách phòng"
        description="Cấu trúc Excel: Phong | Lat | Lng | Ban kinh (m). Có thể để trống tọa độ khi chưa cấu hình GPS."
      >
        <ExcelDropzone
          disabled={importing || confirming}
          onFile={handleImportFile}
          hint="Cột: Phong | Lat | Lng | Ban kinh (m)"
        />
        {importFile && (
          <p className="mt-3 text-sm">
            File: {importFile.name} {importing && "(đang xử lý...)"}
          </p>
        )}
        {preview && (
          <div className="mt-4">
            <div className="mb-3 flex gap-4 text-sm">
              <span>Tổng: {preview.totalRows}</span>
              <span className="text-green-600">Hợp lệ: {preview.validRows}</span>
              <span className="text-red-600">Lỗi: {preview.errorRows}</span>
            </div>
            <div className="overflow-x-auto rounded border">
              <table className="w-full text-sm">
                <thead className="bg-muted">
                  <tr>
                    <th className="p-2">Dòng</th>
                    <th className="p-2">Phòng</th>
                    <th className="p-2">Lat</th>
                    <th className="p-2">Lng</th>
                    <th className="p-2">Bán kính (m)</th>
                    <th className="p-2">Map DB</th>
                    <th className="p-2">Lỗi</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.preview.map((r) => (
                    <tr key={r.rowNum} className={r.valid ? "" : "bg-red-50"}>
                      <td className="p-2">{r.rowNum}</td>
                      <td className="p-2">{r.name}</td>
                      <td className="p-2">{r.lat ?? "-"}</td>
                      <td className="p-2">{r.lng ?? "-"}</td>
                      <td className="p-2">{r.radiusM}</td>
                      <td className="p-2 text-xs">{r.valid ? r.mapping : "-"}</td>
                      <td className="p-2 text-red-600">{r.errors.join(", ")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Button className="mt-4 cursor-pointer" onClick={handleConfirmImport} disabled={confirming || importing}>
              {confirming ? "Đang lưu..." : `Xác nhận import ${preview.validRows} dòng`}
            </Button>
          </div>
        )}
      </FormSection>

      <div className="workspace-panel p-5 sm:p-6">
        <h2 className="mb-3 text-lg font-semibold">Danh sách phòng</h2>
        {roomsQuery.isError && (
          <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
            Không tải được phòng học.{" "}
            <button className="font-semibold underline" onClick={() => void load()}>
              Thử lại
            </button>
          </p>
        )}
        {loading ? (
          <p className="text-sm">Đang tải...</p>
        ) : rooms.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Chưa có phòng - Import TKB sẽ tạo phòng (P301...), hoặc import file phòng ở trên.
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
                  <th className="p-2 text-left">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {rooms.map((r) => (
                  <tr key={r.id} className="border-t">
                    <td className="p-2">{r.name}</td>
                    <td className="p-2">{r.lat ?? "-"}</td>
                    <td className="p-2">{r.lng ?? "-"}</td>
                    <td className="p-2">{r.radiusM}</td>
                    <td className="p-2">
                      <Button size="sm" variant="outline" className="cursor-pointer" onClick={() => openEdit(r)}>
                        Sửa GPS
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Dialog open={!!edit} onOpenChange={(o) => !o && setEdit(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cấu hình GPS - {edit?.name}</DialogTitle>
            <DialogDescription>Thiết lập tọa độ và bán kính điểm danh của phòng học.</DialogDescription>
          </DialogHeader>
          <div className="grid items-start gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="room-name">Tên phòng</Label>
              <Input
                id="room-name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="P301"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="room-lat">Lat (-90..90)</Label>
              <Input
                id="room-lat"
                value={form.lat}
                onChange={(e) => setForm({ ...form, lat: e.target.value })}
                placeholder="21.028511"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="room-lng">Lng (-180..180)</Label>
              <Input
                id="room-lng"
                value={form.lng}
                onChange={(e) => setForm({ ...form, lng: e.target.value })}
                placeholder="105.804817"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="room-radius">Bán kính (m) 10-1000</Label>
              <Input
                id="room-radius"
                type="number"
                value={form.radiusM}
                onChange={(e) => setForm({ ...form, radiusM: e.target.value })}
              />
              <p className="text-xs text-muted-foreground">Bán kính hợp lệ: 10–1.000 m.</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEdit(null)} disabled={saving}>
              Hủy
            </Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving ? "Đang lưu..." : "Lưu"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function Component() {
  return <RoomsPage />;
}
