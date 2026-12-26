import { useState } from "react";

import { formatSchoolDate } from "@/pages/teacher/teacher-data";
import { ErrorNotice } from "@/pages/teacher/teacher-ui";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import dayjs from "dayjs";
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
import { Input } from "@/components/ui/input";

import { type ClassItem, type Lesson, academicApi, academicRoot, useTerms } from "./academic-data";
import { Field } from "./academic-ui";

export type LessonAction = { kind: "add" | "edit" | "delete"; lessons: Lesson[] };

function recurringDates(start: string, end: string, weekdays: number[]) {
  if (!start || !end) return [];
  const first = dayjs(start);
  const days = dayjs(end).diff(first, "day") + 1;
  if (days > 366 || days < 1) return [];
  return Array.from({ length: days }, (_, i) => first.add(i, "day"))
    .filter((d) => weekdays.includes(d.day()))
    .map((d) => d.format("YYYY-MM-DD"));
}

type Props = {
  courseClass: ClassItem;
  action: LessonAction;
  onClose: () => void;
  onSaved: () => Promise<void>;
};

export function LessonDialog({ courseClass, action: { kind, lessons }, onClose, onSaved }: Props) {
  const deleting = kind === "delete";
  const adding = kind === "add";
  const bulk = lessons.length > 1;
  const single = lessons.length === 1 ? lessons[0] : null;
  const [weekly, setWeekly] = useState(false);
  const [date, setDate] = useState(single?.date ?? "");
  const [until, setUntil] = useState("");
  const [weekdays, setWeekdays] = useState<number[] | null>(null);
  const [shift, setShift] = useState("");
  const days = weekdays ?? (date ? [dayjs(date).day()] : []);
  const dates = weekly ? recurringDates(date, until, days) : [date];
  const term = useTerms().data?.find((t) => t.id === courseClass.termId);
  const client = useQueryClient();
  const rooms = useQuery({
    queryKey: ["admin", "rooms"],
    enabled: !deleting,
    queryFn: async ({ signal }) => {
      type Room = { id: string; name: string };
      const { data } = await academicApi.get<Room[] | { data: Room[] }>("/admin/rooms", { signal, silent: true });
      return Array.isArray(data) ? data : data.data;
    }
  });
  const count = adding ? dates.length : lessons.length;
  const title = adding ? "Thêm buổi học" : `${deleting ? "Xóa" : "Sửa"} ${bulk ? count + " buổi học" : "buổi học"}`;
  const save = useMutation({
    mutationFn: async (form: FormData) => {
      const url = `${academicRoot}/classes/${courseClass.id}/lessons`;
      const scheduleIds = lessons.map((l) => l.scheduleId);
      if (deleting) return academicApi.delete(url, { data: { scheduleIds }, silent: true });

      const room = String(form.get("room") ?? "").trim();
      const startTiet = Number(form.get("startTiet"));
      const endTiet = Number(form.get("endTiet"));
      if (!bulk && !room) throw new Error("Vui lòng nhập phòng học.");
      if (Boolean(startTiet) !== Boolean(endTiet)) throw new Error("Hãy nhập cả tiết đầu và tiết cuối.");
      if (endTiet < startTiet) throw new Error("Tiết cuối phải bằng hoặc sau tiết đầu.");
      if (adding) {
        if (!count) throw new Error("Hãy chọn ít nhất một ngày học trong khoảng thời gian này.");
        const lesson = { room, startTiet, endTiet };
        return weekly
          ? academicApi.post(url + "/batch", { ...lesson, dates }, { silent: true })
          : academicApi.post(url, { ...lesson, date }, { silent: true });
      }
      const changes = {
        ...(single && date !== single.date && { date }),
        ...(bulk && Number(shift) !== 0 && { shiftDays: Number(shift) }),
        ...(room && room !== single?.roomName && { room }),
        ...(startTiet && (startTiet !== single?.startTiet || endTiet !== single?.endTiet) && { startTiet, endTiet })
      };
      if (!Object.keys(changes).length) throw new Error("Hãy chọn ít nhất một thông tin cần thay đổi.");
      return academicApi.patch(url, { scheduleIds, ...changes }, { silent: true });
    },
    onSuccess: async () => {
      void client.invalidateQueries({ queryKey: ["admin", "rooms"] });
      void client.invalidateQueries({ queryKey: ["student"] });
      toast.success(
        `Đã ${adding ? "thêm" : deleting ? "xóa" : "cập nhật"} ${count} buổi học của lớp ${courseClass.code}.`
      );
      await onSaved();
    }
  });
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !save.isPending) onClose();
      }}
    >
      <DialogContent className="grid-cols-1 p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle className="leading-snug">
            {title}
            {deleting ? "?" : ""}
          </DialogTitle>
          <DialogDescription className="wrap-anywhere">
            {courseClass.code} · {courseClass.courseName}
            {term && (
              <span className="mt-1 block text-xs">
                Học kỳ từ {formatSchoolDate(term.startDate)} đến {formatSchoolDate(term.endDate)}
              </span>
            )}
          </DialogDescription>
        </DialogHeader>
        <form
          className="min-w-0 space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (!save.isPending) save.mutate(new FormData(event.currentTarget));
          }}
        >
          {(deleting || bulk) && (
            <ul className="max-h-32 divide-y overflow-y-auto rounded-xl border bg-muted/40 px-3 text-xs leading-5">
              {lessons.map((l) => (
                <li key={l.scheduleId} className="flex flex-wrap items-center justify-between gap-x-2 py-2">
                  <span className="font-semibold tabular-nums">
                    {formatSchoolDate(l.date)}
                    {!deleting &&
                      Number(shift) !== 0 &&
                      ` → ${dayjs(l.date).add(Number(shift), "day").format("DD/MM/YYYY")}`}
                  </span>
                  <span className="wrap-anywhere">
                    Tiết {l.startTiet}–{l.endTiet} · {l.roomName || "—"}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {deleting ? (
            <p className="text-sm leading-6">
              Bạn sẽ xóa {count} buổi trên khỏi thời khóa biểu của lớp. Thao tác này không thể hoàn tác.
            </p>
          ) : (
            <fieldset disabled={save.isPending} className="min-w-0 space-y-4">
              {adding && (
                <div
                  className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1"
                  role="group"
                  aria-label="Cách thêm buổi học"
                >
                  {["Một ngày", "Lặp hằng tuần"].map((label, i) => (
                    <button
                      type="button"
                      key={label}
                      aria-pressed={weekly === Boolean(i)}
                      onClick={() => {
                        setWeekly(Boolean(i));
                        save.reset();
                      }}
                      className="min-h-11 rounded-lg px-2 text-[13px] font-medium text-slate-600 hover:text-primary aria-pressed:bg-white aria-pressed:text-primary aria-pressed:shadow-sm"
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}
              {bulk ? (
                <Field
                  id="lesson-shift"
                  label="Dịch lịch (số ngày)"
                  hint="Nhập 7 để dời sau một tuần, -7 để dời sớm một tuần. Để trống các mục cần giữ nguyên."
                >
                  <Input
                    id="lesson-shift"
                    name="shiftDays"
                    type="number"
                    min={-365}
                    max={365}
                    placeholder="Giữ nguyên ngày"
                    value={shift}
                    onChange={(e) => setShift(e.target.value)}
                  />
                </Field>
              ) : (
                <div className={weekly ? "grid gap-3 sm:grid-cols-2" : ""}>
                  <Field id="lesson-date" label={weekly ? "Từ ngày" : "Ngày học"}>
                    <Input
                      id="lesson-date"
                      name="date"
                      type="date"
                      required
                      min={term?.startDate}
                      max={term?.endDate}
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                    />
                  </Field>
                  {weekly && (
                    <Field id="lesson-until" label="Đến hết ngày">
                      <Input
                        id="lesson-until"
                        name="until"
                        type="date"
                        required
                        min={date || term?.startDate}
                        max={
                          date
                            ? [dayjs(date).add(365, "day").format("YYYY-MM-DD"), term?.endDate].sort()[0]
                            : term?.endDate
                        }
                        value={until}
                        onChange={(e) => setUntil(e.target.value)}
                      />
                    </Field>
                  )}
                </div>
              )}
              {weekly && (
                <fieldset>
                  <legend className="mb-2 text-xs font-semibold text-slate-700">Ngày học trong tuần</legend>
                  <div className="flex flex-wrap gap-2">
                    {[1, 2, 3, 4, 5, 6, 0].map((day) => (
                      <button
                        type="button"
                        key={day}
                        aria-pressed={days.includes(day)}
                        aria-label={day ? "Thứ " + (day + 1) : "Chủ nhật"}
                        className="min-h-11 min-w-11 flex-1 rounded-lg border text-[13px] font-semibold transition-colors hover:border-primary aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-white"
                        onClick={() => setWeekdays(days.includes(day) ? days.filter((d) => d !== day) : [...days, day])}
                      >
                        {day ? "T" + (day + 1) : "CN"}
                      </button>
                    ))}
                  </div>
                  {date && until && (
                    <p role="status" className="mt-2 text-xs leading-5 text-slate-600">
                      {count
                        ? `${count} buổi · ${formatSchoolDate(dates[0])} đến ${formatSchoolDate(dates[count - 1])}`
                        : "Không có buổi học trong khoảng đã chọn."}
                    </p>
                  )}
                </fieldset>
              )}
              <Field id="lesson-room" label="Phòng học" hint="Nếu phòng chưa có, hệ thống sẽ tạo phòng mới khi lưu.">
                <Input
                  id="lesson-room"
                  name="room"
                  required={!bulk}
                  maxLength={255}
                  list="lesson-rooms"
                  defaultValue={single?.roomName ?? ""}
                  placeholder={bulk ? "Giữ nguyên phòng" : "Chọn hoặc nhập tên phòng"}
                />
                <datalist id="lesson-rooms">
                  {rooms.data?.map((r) => (
                    <option key={r.id} value={r.name} />
                  ))}
                </datalist>
              </Field>
              <div className="grid grid-cols-2 gap-3">
                {(["startTiet", "endTiet"] as const).map((name) => (
                  <Field key={name} id={name} label={name === "startTiet" ? "Tiết đầu" : "Tiết cuối"}>
                    <Input
                      id={name}
                      name={name}
                      type="number"
                      min={1}
                      max={20}
                      required={!bulk}
                      defaultValue={single?.[name] ?? ""}
                      placeholder={bulk ? "Giữ nguyên" : "1–20"}
                    />
                  </Field>
                ))}
              </div>
            </fieldset>
          )}
          {save.isError && <ErrorNotice error={save.error} />}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={save.isPending} onClick={onClose}>
              Hủy
            </Button>
            <Button type="submit" variant={deleting ? "destructive" : "default"} disabled={save.isPending}>
              {save.isPending
                ? "Đang xử lý…"
                : deleting
                  ? `Xóa ${count} buổi`
                  : (weekly && count > 0) || bulk
                    ? `Lưu ${count} buổi`
                    : "Lưu buổi học"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
