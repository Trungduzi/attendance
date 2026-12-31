import { useState } from "react";

import { cn } from "@/lib/utils";
import { login } from "@/services/api/auth.service";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  LifeBuoy,
  LoaderCircle,
  LockKeyhole,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { z } from "zod";

import { AFaceBrand } from "@/components/common/aface-brand";

const schema = z.object({
  username: z.string().min(1, "Vui lòng nhập tên đăng nhập hoặc MSSV"),
  password: z.string().min(1, "Vui lòng nhập mật khẩu"),
});

type FormValues = z.infer<typeof schema>;

const storyHighlights = [
  "Nhận diện khuôn mặt",
  "Theo dõi theo tiết học",
  "Báo cáo trực quan",
];

const fieldClass = (invalid: boolean) =>
  cn(
    "h-12 w-full rounded-xl border bg-white text-base text-slate-900 shadow-[0_1px_2px_#28252c0a] outline-none transition-[border-color,box-shadow,background-color] placeholder:text-slate-400 focus:ring-4 sm:text-sm",
    invalid
      ? "border-rose-300 bg-rose-50/30 focus:border-rose-500 focus:ring-rose-100"
      : "border-input hover:border-slate-300 focus:border-primary focus:ring-brand-100",
  );

export default function LoginPage() {
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) });

  const onSubmit = async (values: FormValues) => {
    try {
      const data = await login(values);
      toast.success("Đăng nhập thành công");
      navigate(
        data.role === "ADMIN"
          ? "/admin"
          : data.role === "TEACHER"
            ? "/teacher"
            : "/student",
      );
    } catch (error: unknown) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Không thể đăng nhập. Vui lòng thử lại.",
      );
    }
  };

  return (
    <main className="relative isolate grid min-h-dvh place-items-center overflow-hidden bg-[#f4f1ee] px-4 py-6 sm:px-6 sm:py-10">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10"
      >
        <div className="absolute -left-32 -top-32 h-[26rem] w-[26rem] rounded-full bg-brand-200/45 blur-3xl" />
        <div className="absolute -bottom-40 -right-24 h-[30rem] w-[30rem] rounded-full bg-gold-400/25 blur-3xl" />
      </div>

      <div className="grid w-full max-w-[1040px] overflow-hidden rounded-[28px] border border-white/70 bg-white shadow-[0_28px_80px_-36px_#38122259,0_2px_8px_#28252c0d] lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)]">
        <section className="login-story relative hidden flex-col justify-between gap-12 p-10 text-white lg:flex xl:p-12">
          <AFaceBrand light />
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-gold-100 backdrop-blur-sm">
              <ShieldCheck
                aria-hidden="true"
                className="h-3.5 w-3.5 text-gold-400"
              />
              Điểm danh thông minh
            </p>
            <h2 className="mt-5 font-display text-[40px] leading-[1.1] font-bold tracking-tight text-balance">
              Quản lý điểm danh<span className="text-gold-400">.</span>
            </h2>
            <p className="mt-4 max-w-sm text-sm leading-6 text-white/85">
              Lịch học, lớp học phần và kết quả điểm danh dành cho sinh viên,
              giảng viên và phòng Đào tạo.
            </p>
            <ul className="mt-8 flex flex-wrap gap-2">
              {storyHighlights.map((item) => (
                <li
                  key={item}
                  className="rounded-lg border border-white/15 bg-white/10 px-2.5 py-1.5 text-xs font-medium text-white/90 backdrop-blur-sm"
                >
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-white/50">
            AFace · Smart Attendance
          </p>
        </section>

        <section className="flex items-center justify-center px-5 py-10 sm:px-10 sm:py-12 lg:px-14 xl:px-16">
          <form
            noValidate
            onSubmit={handleSubmit(onSubmit)}
            className="w-full max-w-[380px]"
          >
            <div className="mb-8 lg:hidden">
              <AFaceBrand />
            </div>

            <header>
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">
                Chào mừng trở lại
              </p>
              <h1 className="font-display text-[30px] leading-tight font-bold tracking-tight text-slate-900">
                Đăng nhập AFace
              </h1>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Sử dụng tài khoản được cấp hoặc mã số sinh viên.
              </p>
            </header>

            <div className="mt-7 space-y-5">
              <div>
                <label
                  htmlFor="login-username"
                  className="mb-2 block text-[13px] font-semibold text-slate-700"
                >
                  Tên đăng nhập hoặc MSSV
                </label>
                <div className="group relative">
                  <span
                    className={cn(
                      "pointer-events-none absolute inset-y-0 left-0 grid w-11 place-items-center transition-colors",
                      errors.username
                        ? "text-rose-500"
                        : "text-slate-400 group-focus-within:text-primary",
                    )}
                  >
                    <UserRound
                      aria-hidden="true"
                      className="h-[18px] w-[18px]"
                    />
                  </span>
                  <input
                    id="login-username"
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                    {...register("username")}
                    aria-invalid={Boolean(errors.username)}
                    aria-describedby={
                      errors.username ? "username-error" : undefined
                    }
                    className={cn(
                      fieldClass(Boolean(errors.username)),
                      "pl-11 pr-4",
                    )}
                    placeholder="Nhập tên đăng nhập"
                  />
                </div>
                {errors.username && (
                  <p
                    id="username-error"
                    className="mt-2 flex items-center gap-1.5 text-xs font-medium text-rose-700"
                    role="alert"
                  >
                    <AlertCircle
                      aria-hidden="true"
                      className="h-3.5 w-3.5 shrink-0"
                    />
                    {errors.username.message}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="mb-2 block text-[13px] font-semibold text-slate-700"
                >
                  Mật khẩu
                </label>
                <div className="group relative">
                  <span
                    className={cn(
                      "pointer-events-none absolute inset-y-0 left-0 grid w-11 place-items-center transition-colors",
                      errors.password
                        ? "text-rose-500"
                        : "text-slate-400 group-focus-within:text-primary",
                    )}
                  >
                    <LockKeyhole
                      aria-hidden="true"
                      className="h-[18px] w-[18px]"
                    />
                  </span>
                  <input
                    id="login-password"
                    autoComplete="current-password"
                    type={showPassword ? "text" : "password"}
                    {...register("password")}
                    aria-invalid={Boolean(errors.password)}
                    aria-describedby={
                      errors.password ? "password-error" : undefined
                    }
                    className={cn(
                      fieldClass(Boolean(errors.password)),
                      "pl-11 pr-24",
                    )}
                    placeholder="Nhập mật khẩu"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                    aria-pressed={showPassword}
                    aria-controls="login-password"
                    title={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                    className={cn(
                      "absolute right-1.5 top-1/2 inline-flex h-9 -translate-y-1/2 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-offset-1",
                      showPassword
                        ? "bg-brand-50 text-brand-700"
                        : "text-slate-500 hover:bg-slate-100 hover:text-slate-800",
                    )}
                  >
                    {showPassword ? (
                      <EyeOff aria-hidden="true" className="h-4 w-4" />
                    ) : (
                      <Eye aria-hidden="true" className="h-4 w-4" />
                    )}
                    <span aria-hidden="true">
                      {showPassword ? "Ẩn" : "Hiện"}
                    </span>
                  </button>
                </div>
                {errors.password && (
                  <p
                    id="password-error"
                    className="mt-2 flex items-center gap-1.5 text-xs font-medium text-rose-700"
                    role="alert"
                  >
                    <AlertCircle
                      aria-hidden="true"
                      className="h-3.5 w-3.5 shrink-0"
                    />
                    {errors.password.message}
                  </p>
                )}
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="mt-6 flex h-12 w-full items-center justify-center gap-2.5 rounded-xl bg-primary px-4 text-sm font-semibold text-white shadow-[0_12px_24px_-12px_#c6223c99] transition-[background-color,transform,box-shadow] hover:bg-brand-700 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 disabled:active:scale-100"
            >
              {isSubmitting ? (
                <>
                  <LoaderCircle
                    aria-hidden="true"
                    className="h-4 w-4 animate-spin"
                  />
                  Đang xác thực…
                </>
              ) : (
                <>
                  Đăng nhập
                  <ArrowRight aria-hidden="true" className="h-4 w-4" />
                </>
              )}
            </button>

            <div className="mt-8 flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/80 p-4">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white text-primary shadow-[0_1px_3px_#28252c1a]">
                <LifeBuoy aria-hidden="true" className="h-4 w-4" />
              </span>
              <p className="text-xs leading-5 text-slate-500">
                Cần hỗ trợ đăng nhập?
                <span className="block font-medium text-slate-700">
                  Liên hệ phòng Đào tạo hoặc quản trị viên.
                </span>
              </p>
            </div>
          </form>
        </section>
      </div>
    </main>
  );
}
