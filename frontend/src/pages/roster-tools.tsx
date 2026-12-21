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
      Khôi phục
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
    <details>
      <summary className="cursor-pointer">Đã xóa khỏi lớp ({list.data.length})</summary>
      {list.data.map((s) => (
        <div key={s.id} className="flex items-center justify-between gap-2 py-2">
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
        Thêm buổi học
      </Button>
    );
  return (
    <form
      className="flex w-full flex-wrap items-end gap-3 text-sm"
      onSubmit={(e) => {
        e.preventDefault();
        add.mutate(new FormData(e.currentTarget));
      }}
    >
      <label>
        Ngày học
        <Input required name="date" type="date" />
      </label>
      <label>
        Phòng học
        <Input required name="room" list="lesson-rooms" maxLength={255} placeholder="Chọn hoặc nhập tên phòng mới" />
        <datalist id="lesson-rooms">
          {rooms.data?.map((room) => (
            <option key={room.id} value={room.name} />
          ))}
        </datalist>
      </label>
      <label>
        Tiết đầu
        <Input required name="startTiet" type="number" min={1} max={20} />
      </label>
      <label>
        Tiết cuối
        <Input required name="endTiet" type="number" min={1} max={20} />
      </label>
      <Button disabled={add.isPending}>Lưu buổi học</Button>
      <Button type="button" variant="outline" disabled={add.isPending} onClick={() => setOpen(false)}>
        Hủy
      </Button>
      <p className="w-full text-sm text-slate-600">
        Phòng mới sẽ được tạo khi lưu buổi học. Bạn có thể bổ sung tọa độ trong mục Phòng học & GPS.
      </p>
      {add.isError && <ErrorNotice error={add.error} />}
    </form>
  );
}
