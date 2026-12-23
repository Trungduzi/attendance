import { CalendarPlus, RotateCcw } from "lucide-react";
import { Dialog, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { RosterHeader } from "./roster-header";
import { useState } from "react";

import api from "@/services/api/axios";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { ErrorNotice } from "./teacher/teacher-ui";

export function Restore({
  root,
  student,
  refresh,
  disabled
}: {
  root: string;
  student: string;
  refresh: () => void;
  disabled?: boolean;
}) {
  const action = useMutation({
    mutationFn: () => api.post(root + "/enrollments/" + student + "/restore"),
    onSuccess: refresh
  });
  return (
    <Button variant="outline" disabled={disabled || action.isPending} onClick={() => action.mutate()}>
      <RotateCcw aria-hidden="true" /> Khôi phục
    </Button>
  );
}

export function Withdrawn({ root, refresh }: { root: string; refresh: () => void }) {
  const list = useQuery({
    queryKey: ["teacher", root, "withdrawn"],
    queryFn: async () => (await api.get<{ id: string; name: string; mssv: string }[]>(root + "/withdrawn")).data
  });
  if (list.isError) return <ErrorNotice error={list.error} />;
  if (!list.data?.length) return null;
  return (
    <details className="rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm">
      <summary className="cursor-pointer py-3 font-semibold text-slate-700">Đã xóa khỏi lớp ({list.data.length})</summary>
      {list.data.map((s) => (
        <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 border-t py-2">
          {s.mssv} · {s.name}
          <Restore root={root} student={s.id} refresh={refresh} />
        </div>
      ))}
    </details>
  );
}

export function LessonForm({ root, refresh }: { root: string; refresh: () => void }) {
  const [open, setOpen] = useState(false);
  const client = useQueryClient();
  const rooms = useQuery({
    queryKey: ["admin", "rooms"],
    enabled: open,
    queryFn: async ({ signal }) => {
      type Room = { id: string; name: string };
      const { data } = await api.get<Room[] | { data: Room[] }>("/admin/rooms", { signal, silent: true });
      return Array.isArray(data) ? data : data.data;
    }
  });
  const add = useMutation({
    mutationFn: (data: FormData) =>
      api.post(
        root + "/lessons",
        {
          date: data.get("date"),
          room: data.get("room"),
          startTiet: Number(data.get("startTiet")),
          endTiet: Number(data.get("endTiet"))
        },
        { silent: true }
      ),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["admin", "rooms"] });
      setOpen(false);
      refresh();
    }
  });
  if (!open)
    return (
      <Button
        onClick={() => {
          add.reset();
          setOpen(true);
        }}
      >
        <CalendarPlus aria-hidden="true" /> Thêm buổi học
      </Button>
    );
  return (
    <Dialog open onOpenChange={(next) => { if (!add.isPending) setOpen(next); }}>
      <DialogContent className="grid-cols-1 p-4 sm:max-w-xl sm:p-6">
        <RosterHeader kind="lesson" title="Thêm buổi học">
          Chọn ngày, phòng và khoảng tiết của buổi học.
        </RosterHeader>
        <form className="space-y-4 text-sm" onSubmit={(e) => {
          e.preventDefault();
          add.mutate(new FormData(e.currentTarget));
        }}>
          <fieldset disabled={add.isPending} className="grid min-w-0 grid-cols-2 gap-4 text-xs font-semibold text-slate-700 [&_input]:mt-2 [&_input]:font-normal">
            <label className="col-span-2">Ngày học<Input required name="date" type="date" /></label>
            <label className="col-span-2">Phòng học
              <Input required name="room" list="lesson-rooms" maxLength={255} placeholder="Chọn hoặc nhập tên phòng mới" />
              <datalist id="lesson-rooms">
                {rooms.data?.map((room) => <option key={room.id} value={room.name} />)}
              </datalist>
            </label>
            <label>Tiết đầu<Input required name="startTiet" type="number" min={1} max={20} /></label>
            <label>Tiết cuối<Input required name="endTiet" type="number" min={1} max={20} /></label>
          </fieldset>
          <p className="rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-600">
            Phòng mới sẽ được tạo khi lưu buổi học. Bạn có thể bổ sung tọa độ trong mục Phòng học & GPS.
          </p>
          {add.isError && <ErrorNotice error={add.error} />}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={add.isPending} onClick={() => setOpen(false)}>Hủy</Button>
            <Button type="submit" disabled={add.isPending}>{add.isPending ? "Đang lưu…" : "Lưu buổi học"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
