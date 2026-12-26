import { RosterHeader } from "../roster-header";
import { useState } from "react";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { UserPlus } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

import { ErrorNotice } from "../teacher/teacher-ui";
import { academicApi, academicRoot } from "./academic-data";
import { Field } from "./academic-ui";

export function AddTeacher() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <UserPlus aria-hidden="true" />
        Thêm giảng viên
      </Button>
      {open && <TeacherDialog close={() => setOpen(false)} />}
    </>
  );
}

function TeacherDialog({ close }: { close: () => void }) {
  const client = useQueryClient();
  const save = useMutation({
    gcTime: 0,
    mutationFn: async (form: FormData) => {
      await academicApi.post(academicRoot + "/teachers", Object.fromEntries(form), { silent: true });
    },
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ["admin", "directory", "/admin/directory/teachers"] }),
        client.invalidateQueries({ queryKey: ["academic", "lookups"] }),
        client.invalidateQueries({ queryKey: ["admin", "stats"] })
      ]);
      toast.success("Đã thêm giảng viên");
      close();
    }
  });

  return (
    <Dialog
      open
      onOpenChange={(next) => {
        if (!next && !save.isPending) close();
      }}
    >
      <DialogContent className="grid-cols-1 p-4 sm:max-w-xl sm:p-6">
        <RosterHeader kind="teacher" title="Thêm giảng viên">
          Giảng viên đăng nhập bằng mã giảng viên và mật khẩu ban đầu bạn đặt.
        </RosterHeader>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            save.mutate(new FormData(event.currentTarget));
          }}
        >
          <fieldset disabled={save.isPending} className="grid min-w-0 gap-4 sm:grid-cols-2">
            <Field label="Mã giảng viên" id="teacher-code">
              <Input
                id="teacher-code"
                placeholder="VD: GV001"
                name="code"
                required
                maxLength={30}
                pattern="[A-Za-z0-9_\-]+"
                title="Chỉ dùng chữ cái không dấu, chữ số, dấu gạch ngang hoặc gạch dưới"
                autoComplete="off"
              />
            </Field>
            <Field label="Họ và tên" id="teacher-name">
              <Input id="teacher-name" placeholder="Nguyễn Minh Anh" name="name" required maxLength={255} pattern=".*\S.*" />
            </Field>
            <Field label="Email (tùy chọn)" id="teacher-email">
              <Input id="teacher-email" placeholder="ten@truong.edu.vn" name="email" type="email" maxLength={255} />
            </Field>
            <Field label="Số điện thoại (tùy chọn)" id="teacher-phone">
              <Input id="teacher-phone" name="phone" type="tel" maxLength={30} />
            </Field>
            <Field label="Mật khẩu ban đầu" id="teacher-password">
              <Input
                id="teacher-password"
                name="password"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                maxLength={72}
                placeholder="Ít nhất 8 ký tự"
              />
            </Field>
          </fieldset>
          {save.isError && <ErrorNotice error={save.error} />}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={save.isPending} onClick={close}>
              Hủy
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? "Đang lưu…" : "Tạo hồ sơ mới"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
