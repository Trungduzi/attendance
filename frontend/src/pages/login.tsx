import { useState } from "react";

import { login } from "@/services/api/auth.service";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, CalendarDays, Check, Eye, EyeOff, ScanFace, ShieldCheck } from "lucide-react";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { z } from "zod";

import { AFaceBrand } from "@/components/common/aface-brand";

const schema = z.object({
  username: z.string().min(1, "Vui lòng nhập tên đăng nhập hoặc MSSV"),
  password: z.string().min(1, "Vui lòng nhập mật khẩu")
});

type FormValues = z.infer<typeof schema>;

export default function LoginPage() {
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting }
  } = useForm<FormValues>({ resolver: zodResolver(schema) });

  const onSubmit = async (values: FormValues) => {
    try {
      const data = await login(values);
      toast.success("Đăng nhập thành công");
      navigate(data.role === "ADMIN" ? "/admin" : data.role === "TEACHER" ? "/teacher" : "/student");
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : "Không thể đăng nhập. Vui lòng thử lại.");
    }
  };

  return (
    <main className="grid min-h-dvh bg-background lg:grid-cols-[0.95fr_1.05fr]">
      <section className="login-story relative m-5 hidden min-h-[720px] flex-col overflow-hidden rounded-[28px] bg-primary p-10 text-white lg:flex xl:p-12">
        <AFaceBrand light />
        <div className="relative z-[1] mt-16">
          <p className="mb-5 text-[11px] font-medium uppercase tracking-[0.2em] text-white/75">
            Ít thao tác hơn. Nhiều kết nối hơn.
          </p>
          <h1 className="font-display text-[44px] font-bold leading-[1.2] tracking-[-0.045em] xl:text-[52px]">
            Mỗi buổi học.
            <br />
            <span className="text-gold-100">Đều có bạn.</span>
          </h1>
          <p className="mt-5 max-w-sm text-sm leading-7 text-white/80">
            Không gian của bạn để theo dõi lịch học, kết nối lớp học và điểm danh thuận tiện hơn.
          </p>
        </div>
        <div
          aria-hidden="true"
          className="relative mx-auto my-10 flex h-[230px] w-full max-w-sm items-center justify-center"
        >
          <div className="absolute h-52 w-52 rotate-[16deg] rounded-[40px] border border-white/15" />
          <div className="absolute h-52 w-52 -rotate-[8deg] rounded-[40px] border border-white/20 bg-white/5" />
          <div className="relative grid h-40 w-40 place-items-center rounded-[32px] border border-white/25 bg-white/10">
            <ScanFace strokeWidth={0.9} className="h-24 w-24 text-white" />
            <span className="absolute -bottom-3 -right-3 grid h-12 w-12 place-items-center rounded-2xl border-[5px] border-primary bg-gold-400 text-gold-700">
              <Check className="h-5 w-5" strokeWidth={3} />
            </span>
          </div>
          <div className="absolute -left-1 bottom-3 flex items-center gap-3 rounded-2xl bg-white p-3.5 text-foreground shadow-xl shadow-brand-950/10">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-gold-100 text-gold-700">
              <CalendarDays className="h-5 w-5" />
            </span>
            <span>
              <span className="block text-xs font-semibold">Lịch học trong tầm tay</span>
              <span className="mt-1 block text-[10px] text-muted-foreground">Sẵn sàng cho mỗi ngày</span>
            </span>
          </div>
          <div className="absolute -right-2 top-1 rounded-xl border border-white/25 bg-primary px-3 py-2.5 text-xs">
            <span className="mr-2 inline-block h-1.5 w-1.5 rounded-full bg-gold-400" />
            Nhận diện khuôn mặt
          </div>
        </div>
        <div className="relative z-[1] mt-auto flex flex-wrap gap-x-6 gap-y-2 border-t border-white/20 pt-5 text-[11px] text-white/75">
          <span>Quản trị viên</span>
          <span>Giảng viên</span>
          <span>Sinh viên</span>
        </div>
      </section>
      <section className="relative flex min-h-dvh flex-col items-center justify-center px-6 py-10 sm:px-10 lg:px-14">
        <form noValidate onSubmit={handleSubmit(onSubmit)} className="w-full max-w-[380px]">
          <div className="mb-12 lg:hidden">
            <AFaceBrand />
          </div>
          <span className="mb-6 grid h-12 w-12 place-items-center rounded-2xl border bg-white">
            <ShieldCheck aria-hidden="true" className="h-6 w-6 text-primary" strokeWidth={1.5} />
          </span>
          <p className="workspace-eyebrow">CHÀO MỪNG TRỞ LẠI</p>
          <h2 className="font-display text-[32px] font-bold tracking-tight text-slate-900">Đăng nhập AFace</h2>
          <p className="mt-2 text-sm leading-6 text-slate-500">
            Một ngày mới, mọi thứ đã sẵn sàng.
            <br />
            Đăng nhập để mở không gian của bạn.
          </p>
          <div className="mt-7 space-y-5">
            <div>
              <label htmlFor="login-username" className="mb-2 block text-xs font-semibold text-slate-700">
                Tên đăng nhập hoặc MSSV
              </label>
              <input
                id="login-username"
                autoComplete="username"
                {...register("username")}
                aria-invalid={Boolean(errors.username)}
                aria-describedby={errors.username ? "username-error" : undefined}
                className="h-12 w-full rounded-xl border border-input bg-white px-4 text-base text-slate-900 outline-none placeholder:text-slate-400 focus:border-primary focus:ring-2 focus:ring-brand-100 sm:text-sm"
                placeholder="Nhập tên đăng nhập"
              />
              {errors.username && (
                <p id="username-error" className="mt-2 text-xs text-rose-700" role="alert">
                  {errors.username.message}
                </p>
              )}
            </div>
            <div>
              <label htmlFor="login-password" className="mb-2 block text-xs font-semibold text-slate-700">
                Mật khẩu
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  autoComplete="current-password"
                  type={showPassword ? "text" : "password"}
                  {...register("password")}
                  aria-invalid={Boolean(errors.password)}
                  aria-describedby={errors.password ? "password-error" : undefined}
                  className="h-12 w-full rounded-xl border border-input bg-white pl-4 pr-12 text-base text-slate-900 outline-none placeholder:text-slate-400 focus:border-primary focus:ring-2 focus:ring-brand-100 sm:text-sm"
                  placeholder="Nhập mật khẩu"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  className="absolute right-0 top-0 grid h-12 w-12 place-items-center rounded-xl text-slate-500 hover:text-primary"
                  aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                >
                  {showPassword ? (
                    <EyeOff aria-hidden="true" className="h-4 w-4" />
                  ) : (
                    <Eye aria-hidden="true" className="h-4 w-4" />
                  )}
                </button>
              </div>
              {errors.password && (
                <p id="password-error" className="mt-2 text-xs text-rose-700" role="alert">
                  {errors.password.message}
                </p>
              )}
            </div>
          </div>
          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-6 flex h-12 w-full items-center justify-center gap-3 rounded-xl bg-primary px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? (
              "Đang xác thực…"
            ) : (
              <>
                Đăng nhập
                <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </>
            )}
          </button>
          <p className="mt-8 border-t pt-6 text-center text-xs leading-6 text-slate-500">
            Cần hỗ trợ đăng nhập?
            <br />
            <span className="font-medium text-slate-700">Liên hệ phòng Đào tạo hoặc quản trị viên.</span>
          </p>
        </form>
        <p className="mt-12 text-[11px] text-muted-foreground lg:absolute lg:bottom-8 lg:mt-0">
          AFace · Không gian điểm danh thông minh
        </p>
      </section>
    </main>
  );
}
