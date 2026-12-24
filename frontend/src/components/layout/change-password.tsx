import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Eye, EyeOff, KeyRound } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import api from "@/services/api/axios";
import { useCurrentUserStore } from "@/store/current-user.store";

function PasswordField({ name, label }: { name: string; label: string }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="space-y-2">
      <label htmlFor={name} className="text-sm font-medium">
        {label}
      </label>
      <div className="relative">
        <Input
          id={name}
          name={name}
          required
          type={visible ? "text" : "password"}
          autoComplete={
            name === "currentPassword" ? "current-password" : "new-password"
          }
          className="pr-12"
        />
        <button
          type="button"
          aria-label={(visible ? "Ẩn " : "Hiện ") + label.toLowerCase()}
          className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-xl text-slate-500 hover:text-primary"
          onClick={() => setVisible(!visible)}
        >
          {visible ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
      </div>
    </div>
  );
}

export function ChangePassword() {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const client = useQueryClient();
  const navigate = useNavigate();
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const currentPassword = String(form.get("currentPassword"));
    const newPassword = String(form.get("newPassword"));
    if (
      !newPassword.trim() ||
      [...newPassword].length < 8 ||
      new TextEncoder().encode(newPassword).length > 72
    )
      return setError("Mật khẩu mới cần ít nhất 8 ký tự và tối đa 72 byte.");
    if (currentPassword === newPassword)
      return setError("Mật khẩu mới phải khác mật khẩu hiện tại.");
    if (newPassword !== form.get("confirmation"))
      return setError("Hai lần nhập mật khẩu mới chưa khớp.");
    setBusy(true);
    setError("");
    try {
      await api.post(
        "/auth/change-password",
        { currentPassword, newPassword },
        { silent: true },
      );
      setOpen(false);
      useCurrentUserStore.getState().setCurrentUserState({ user: null });
      client.clear();
      navigate("/login", { replace: true });
      toast.success("Đã đổi mật khẩu. Vui lòng đăng nhập lại.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Chưa đổi được mật khẩu. Vui lòng thử lại.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!busy) {
          setOpen(value);
          setError("");
        }
      }}
    >
      <DialogTrigger asChild>
        <button
          type="button"
          aria-label="Đổi mật khẩu"
          title="Đổi mật khẩu"
          className="grid size-11 shrink-0 place-items-center rounded-xl text-white/80 hover:bg-white/10 hover:text-white"
        >
          <KeyRound size={18} aria-hidden="true" />
        </button>
      </DialogTrigger>
      <DialogContent className="grid-cols-1 sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl">
            <KeyRound className="size-5 text-primary" />
            Đổi mật khẩu
          </DialogTitle>
          <DialogDescription>
            Sau khi đổi, bạn cần đăng nhập lại trên các thiết bị.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={submit}
          onInput={() => setError("")}
        >
          <fieldset className="min-w-0 space-y-4" disabled={busy}>
            <PasswordField name="currentPassword" label="Mật khẩu hiện tại" />
            <PasswordField name="newPassword" label="Mật khẩu mới" />
            <p className="-mt-2 text-xs text-slate-600">
              Dùng ít nhất 8 ký tự và khác mật khẩu hiện tại.
            </p>
            <PasswordField name="confirmation" label="Xác nhận mật khẩu mới" />
          </fieldset>
          {error && (
            <p
              role="alert"
              className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800"
            >
              {error}
            </p>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => setOpen(false)}
            >
              Hủy
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? "Đang lưu…" : "Đổi mật khẩu"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
