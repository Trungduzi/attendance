import { useState } from "react";

import { login } from "@/services/api/auth.service";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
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
    <main className="grid min-h-dvh place-items-center bg-background sm:p-6">
      <div className="grid w-full max-w-lg bg-white sm:overflow-hidden sm:rounded-3xl sm:border sm:shadow-[0_12px_48px_-28px_#38202b38] lg:max-w-[1060px] lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
        <section className="login-story hidden flex-col items-start justify-between gap-16 p-10 text-white lg:flex xl:p-12">
          <AFaceBrand light />
          <div>
            <h2 className="font-display text-[40px] leading-tight font-bold tracking-tight">Quản lý điểm danh</h2>
            <p className="mt-3 max-w-sm text-sm leading-6 text-white/90">
              Lịch học, lớp học phần và kết quả điểm danh dành cho sinh viên, giảng viên và phòng Đào tạo.
            </p>
          </div>
        </section>
        <section className="flex min-h-dvh items-center justify-center px-5 py-8 sm:min-h-0 sm:px-10 sm:py-12 lg:px-14 lg:py-16">
          <form noValidate onSubmit={handleSubmit(onSubmit)} className="w-full max-w-[380px]">
            <div className="mb-8 lg:hidden">
              <AFaceBrand />
            </div>
            <header className="border-b pb-4">
              <h1 className="font-display text-[30px] font-bold tracking-tight text-slate-900">Đăng nhập AFace</h1>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Sử dụng tài khoản được cấp hoặc mã số sinh viên.
              </p>
            </header>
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
        </section>
      </div>
    </main>
  );
}
