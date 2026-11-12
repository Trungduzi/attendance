import { useEffect, useRef, useState } from "react";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ImagePlus, ScanFace } from "lucide-react";
import { toast } from "sonner";

import axiosInstance from "@/services/api/axios";
import { Button } from "@/components/ui/button";

interface FaceStatus { enrolled: boolean; hasImage: boolean }

export function StudentFaceReference({ studentId, mssv, name }: { studentId: string; mssv: string; name: string }) {
  const queryClient = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const status = useQuery({
    queryKey: ["admin", "face-status", studentId],
    queryFn: async ({ signal }) => (await axiosInstance.get<FaceStatus>(`/admin/faces/students/${studentId}`, { signal, silent: true })).data,
    retry: false
  });
  const image = useQuery({
    queryKey: ["admin", "face-image", studentId],
    queryFn: async ({ signal }) => (await axiosInstance.get<Blob>(`/admin/faces/students/${studentId}/image`, { signal, silent: true, responseType: "blob" })).data,
    enabled: status.data?.hasImage === true,
    retry: false
  });
  useEffect(() => {
    if (!image.data) return;
    const reader = new FileReader();
    reader.onload = () => setImageUrl(typeof reader.result === "string" ? reader.result : null);
    reader.readAsDataURL(image.data);
    return () => reader.abort();
  }, [image.data]);
  const upload = useMutation({
    mutationFn: async (file: File) => {
      if (!file.type.match(/^image\/(jpeg|png)$/) || file.size > 10 * 1024 * 1024 || file.size === 0)
        throw new Error("Chọn ảnh JPG hoặc PNG có dung lượng tối đa 10 MB.");
      const body = new FormData();
      body.append("mssv", mssv);
      body.append("file", file);
      await axiosInstance.post("/admin/faces/enroll", body, { silent: true, headers: { "Content-Type": "multipart/form-data" } });
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin", "face-status", studentId] }),
        queryClient.invalidateQueries({ queryKey: ["admin", "face-image", studentId] })
      ]);
      toast.success("Đã lưu ảnh mẫu và cập nhật hồ sơ khuôn mặt.");
    }
  });

  return <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7" aria-labelledby="student-face-heading">
    <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
      <div className="grid h-40 w-40 shrink-0 place-items-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
        {image.data && imageUrl && !image.isError ? <img src={imageUrl} alt={`Ảnh khuôn mặt mẫu của ${name}`} className="h-full w-full object-contain" /> : <ScanFace aria-hidden="true" className="h-12 w-12 text-slate-400" />}
      </div>
      <div className="min-w-0 flex-1 space-y-3">
        <div><h2 id="student-face-heading" className="text-lg font-semibold text-slate-950">Ảnh khuôn mặt mẫu</h2><p className="mt-1 text-sm text-slate-600">Ảnh dùng để đăng ký hồ sơ nhận diện khuôn mặt của sinh viên.</p></div>
        {status.isPending ? <p role="status" className="text-sm text-slate-600">Đang tải thông tin ảnh…</p> : status.isError ? <div role="alert" className="text-sm text-rose-700"><p>Không tải được thông tin ảnh: {status.error.message}</p><Button variant="outline" className="mt-2 min-h-11" onClick={() => void status.refetch()}>Thử lại</Button></div> : image.isError ? <div role="alert" className="text-sm text-rose-700"><p>Không tải được ảnh mẫu.</p><Button variant="outline" className="mt-2 min-h-11" onClick={() => void image.refetch()}>Thử lại</Button></div> : image.isPending && status.data?.hasImage ? <p role="status" className="text-sm text-slate-600">Đang tải ảnh…</p> : <p className="text-sm text-slate-700">{status.data?.hasImage ? "Đã lưu ảnh mẫu." : status.data?.enrolled ? "Đã có dữ liệu nhận diện nhưng ảnh cũ chưa được lưu. Vui lòng tải lại ảnh để xem." : "Sinh viên chưa đăng ký khuôn mặt."}</p>}
        <p className="text-xs text-slate-600">Tải ảnh mới sẽ cập nhật cả ảnh mẫu và dữ liệu nhận diện. Dùng ảnh JPG hoặc PNG, tối đa 10 MB.</p>
        <input ref={inputRef} id="student-face-upload" type="file" accept="image/jpeg,image/png" className="sr-only" disabled={upload.isPending || status.isError} onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; if (file) upload.mutate(file); }} />
        <Button type="button" variant="outline" className="min-h-11" disabled={upload.isPending || status.isPending || status.isError} onClick={() => inputRef.current?.click()}><ImagePlus aria-hidden="true" />{upload.isPending ? "Đang xử lý ảnh…" : status.data?.hasImage ? "Cập nhật ảnh mẫu" : "Tải ảnh mẫu lên"}</Button>
        {upload.isError && <p role="alert" className="text-sm text-rose-700">{upload.error.message}</p>}
      </div>
    </div>
  </section>;
}
