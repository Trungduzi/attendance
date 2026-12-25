import { useState } from "react";

import { AppError } from "@/core/http/errors";
import { changeAdminPassword } from "@/services/api/auth.service";
import * as Dialog from "@radix-ui/react-dialog";
import { Eye, EyeOff, KeyRound, X } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const labels = {
  currentPassword: "Mật khẩu hiện tại",
  newPassword: "Mật khẩu mới",
  confirmPassword: "Xác nhận mật khẩu mới"
};
type Field = keyof typeof labels;
type Values = Record<Field, string>;

function validateNewPassword(value: string, values: Values) {
  if (!value.trim() || Array.from(value).length < 15) return "Mật khẩu mới cần ít nhất 15 ký tự.";
  if (new TextEncoder().encode(value).length > 72) return "Mật khẩu vượt quá 72 byte. Hãy dùng cụm từ ngắn hơn.";
  if (value === values.currentPassword) return "Mật khẩu mới phải khác mật khẩu hiện tại.";
  return true;
}

export function AdminPasswordDialog({ compact, username }: { compact: boolean; username: string }) {
  const [open, setOpen] = useState(false);
  const [visible, setVisible] = useState<Partial<Record<Field, boolean>>>({});
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting, touchedFields }
  } = useForm<Values>({ mode: "onTouched" });

  const fields = [
    register("currentPassword", {
      deps: touchedFields.newPassword ? "newPassword" : undefined,
      validate: (value) => Boolean(value.trim()) || "Vui lòng nhập mật khẩu hiện tại."
    }),
    register("newPassword", {
      deps: touchedFields.confirmPassword ? "confirmPassword" : undefined,
      validate: validateNewPassword
    }),
    register("confirmPassword", {
      required: "Vui lòng nhập lại mật khẩu mới.",
      validate: (value, values) => value === values.newPassword || "Mật khẩu xác nhận không khớp."
    })
  ];

  const submit = async ({ currentPassword, newPassword }: Values) => {
    try {
      await changeAdminPassword(currentPassword, newPassword);
      toast.success("Đã đổi mật khẩu. Vui lòng đăng nhập lại bằng mật khẩu mới.");
    } catch (error) {
      if (error instanceof AppError && error.status === 400) {
        setError("currentPassword", { message: error.message }, { shouldFocus: true });
      } else {
        setError("root", { message: "Không thể đổi mật khẩu. Vui lòng thử lại." });
      }
    }
  };

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (isSubmitting) return;
        if (!next) {
          reset();
          setVisible({});
        }
        setOpen(next);
      }}
    >
      <div className="shrink-0 px-3 py-2">
        <Dialog.Trigger
          title={compact ? "Đổi mật khẩu" : undefined}
          className={`workspace-nav-link w-full ${compact ? "workspace-nav-link-compact" : ""}`}
        >
          <KeyRound aria-hidden="true" size={18} strokeWidth={1.7} />
          <span className={compact ? "sr-only" : undefined}>Đổi mật khẩu</span>
        </Dialog.Trigger>
      </div>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[70] grid grid-cols-1 place-items-center overflow-y-auto bg-slate-950/40 p-4 backdrop-blur-sm">
          <Dialog.Content className="relative w-full min-w-0 max-w-md rounded-3xl border bg-white p-4 text-foreground shadow-xl sm:p-6">
            <header className="flex items-center gap-3 pr-8">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-primary">
                <KeyRound aria-hidden="true" size={21} />
              </span>
              <div className="min-w-0">
                <Dialog.Title className="font-display text-xl font-bold">Đổi mật khẩu</Dialog.Title>
                <Dialog.Description className="text-sm text-muted-foreground [overflow-wrap:anywhere]">
                  Tài khoản {username}
                </Dialog.Description>
              </div>
            </header>
            <form noValidate onSubmit={handleSubmit(submit)} className="mt-6 space-y-4">
              <input hidden readOnly autoComplete="username" name="username" value={username} />
              {fields.map((field) => {
                const name = field.name;
                const id = `admin-${name}`;
                const error = errors[name]?.message;
                const hint = name === "newPassword" ? "Dùng ít nhất 15 ký tự, khác mật khẩu hiện tại." : null;
                const VisibilityIcon = visible[name] ? EyeOff : Eye;
                return (
                  <div key={name}>
                    <label className="mb-2 block text-[13px] font-semibold" htmlFor={id}>
                      {labels[name]}
                    </label>
                    <div className="relative">
                      <Input
                        {...field}
                        id={id}
                        required
                        readOnly={isSubmitting}
                        type={visible[name] ? "text" : "password"}
                        autoComplete={name === "currentPassword" ? "current-password" : "new-password"}
                        autoCapitalize="none"
                        spellCheck={false}
                        aria-invalid={Boolean(error)}
                        aria-describedby={error || hint ? `${id}-help` : undefined}
                        className="pr-12 aria-invalid:border-primary"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="absolute top-0 right-0 text-muted-foreground hover:text-primary"
                        aria-label={`${visible[name] ? "Ẩn" : "Hiện"} ${labels[name].toLowerCase()}`}
                        onClick={() => setVisible((prev) => ({ ...prev, [name]: !prev[name] }))}
                      >
                        <VisibilityIcon aria-hidden="true" />
                      </Button>
                    </div>
                    {(error || hint) && (
                      <p
                        id={`${id}-help`}
                        className={`mt-1.5 text-xs leading-5 ${error ? "text-rose-700" : "text-muted-foreground"}`}
                        role={error ? "alert" : undefined}
                      >
                        {error || hint}
                      </p>
                    )}
                  </div>
                );
              })}
              <p className="text-[13px] leading-5 text-muted-foreground">
                Sau khi lưu, bạn cần đăng nhập lại trên tất cả thiết bị.
              </p>
              {errors.root && (
                <p role="alert" className="text-sm text-rose-700">
                  {errors.root.message}
                </p>
              )}
              <div className="flex justify-end gap-2 border-t pt-4">
                <Dialog.Close asChild>
                  <Button type="button" variant="outline" disabled={isSubmitting}>
                    Hủy
                  </Button>
                </Dialog.Close>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? "Đang lưu…" : "Lưu mật khẩu"}
                </Button>
              </div>
            </form>
            <Dialog.Close asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Đóng"
                disabled={isSubmitting}
                className="absolute right-2 top-2 text-muted-foreground"
              >
                <X aria-hidden="true" />
              </Button>
            </Dialog.Close>
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
