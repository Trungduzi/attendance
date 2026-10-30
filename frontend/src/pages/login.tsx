import { useState } from "react";

import { login } from "@/services/api/auth.service";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, Eye, EyeOff, ShieldCheck } from "lucide-react";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { z } from "zod";

const schema = z.object({
  username: z.string().min(1, "Vui lòng nhập tên đăng nhập hoặc MSSV"),
  password: z.string().min(1, "Vui lòng nhập mật khẩu")
});

type FormValues = z.infer<typeof schema>;

export default function LoginPage() {
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormValues>({ resolver: zodResolver(schema) });

  const onSubmit = async (values: FormValues) => {
    try {
      const data = await login(values);
      toast.success("Đăng nhập thành công");
      navigate(data.role === "ADMIN" ? "/admin" : data.role === "TEACHER" ? "/teacher" : "/student");
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : "Không thể đăng nhập. Vui lòng thử lại.");
    }
  };

  return <main className="grid min-h-screen bg-slate-50 lg:grid-cols-[1.1fr_0.9fr]">
    <section className="relative hidden overflow-hidden bg-slate-950 p-12 text-white lg:flex lg:flex-col lg:justify-between">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_15%_10%,rgba(14,165,233,0.22),transparent_30%),radial-gradient(circle_at_88%_74%,rgba(59,130,246,0.18),transparent_26%)]" />
      <div className="relative flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-xl bg-white text-slate-950"><ShieldCheck aria-hidden="true" className="h-6 w-6" /></span><span><strong className="block text-lg">AFace</strong><span className="text-sm text-slate-300">Hệ thống điểm danh học vụ</span></span></div>
      <div className="relative max-w-xl"><p className="mb-5 text-sm font-bold uppercase tracking-[0.2em] text-sky-300">Điểm danh minh bạch</p><h1 className="font-serif text-5xl font-semibold leading-[1.06] tracking-tight">Mỗi buổi học đều có một bản ghi đáng tin cậy.</h1><p className="mt-6 max-w-lg text-lg leading-8 text-slate-300">Kết nối lịch học, lớp học phần và xác thực khuôn mặt trong một cổng làm việc an toàn cho nhà trường.</p></div>
      <div className="relative grid grid-cols-3 gap-3 border-t border-white/15 pt-6 text-sm text-slate-300"><span><b className="block text-xl text-white">01</b>Dữ liệu đầu kỳ</span><span><b className="block text-xl text-white">02</b>Điểm danh trực tiếp</span><span><b className="block text-xl text-white">03</b>Báo cáo rõ ràng</span></div>
    </section>
    <section className="flex items-center justify-center p-5 sm:p-10">
      <form noValidate onSubmit={handleSubmit(onSubmit)} className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-9">
        <div className="mb-8 lg:hidden"><div className="mb-5 flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-slate-900 text-white"><ShieldCheck aria-hidden="true" className="h-5 w-5" /></span><span><strong className="block">AFace</strong><span className="text-xs text-slate-500">Hệ thống điểm danh</span></span></div></div>
        <p className="text-sm font-bold uppercase tracking-[0.14em] text-sky-700">Chào mừng trở lại</p><h2 className="mt-2 font-serif text-3xl font-semibold text-slate-950">Đăng nhập</h2><p className="mt-2 text-sm leading-6 text-slate-500">Dùng tài khoản do nhà trường cấp để truy cập đúng không gian làm việc của bạn.</p>
        <div className="mt-7 space-y-5"><label className="block text-sm font-semibold text-slate-800">Tên đăng nhập hoặc MSSV<input autoComplete="username" {...register("username")} aria-invalid={Boolean(errors.username)} className="mt-2 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-sky-600 focus:ring-2 focus:ring-sky-100" placeholder="Ví dụ: sv001" /></label>{errors.username && <p className="-mt-3 text-sm text-rose-700" role="alert">{errors.username.message}</p>}
          <label className="block text-sm font-semibold text-slate-800">Mật khẩu<span className="relative mt-2 block"><input autoComplete="current-password" type={showPassword ? "text" : "password"} {...register("password")} aria-invalid={Boolean(errors.password)} className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 pr-12 text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-sky-600 focus:ring-2 focus:ring-sky-100" placeholder="Nhập mật khẩu" /><button type="button" onClick={() => setShowPassword((value) => !value)} className="absolute right-1 top-0 grid h-11 w-11 place-items-center rounded-lg text-slate-500 hover:bg-slate-100" aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}>{showPassword ? <EyeOff aria-hidden="true" className="h-4 w-4" /> : <Eye aria-hidden="true" className="h-4 w-4" />}</button></span></label>{errors.password && <p className="-mt-3 text-sm text-rose-700" role="alert">{errors.password.message}</p>}</div>
        <button disabled={isSubmitting} className="mt-7 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 text-sm font-bold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60">{isSubmitting ? "Đang xác thực..." : <>Tiếp tục <ArrowRight aria-hidden="true" className="h-4 w-4" /></>}</button>
        <p className="mt-5 text-center text-xs leading-5 text-slate-500">Không thể đăng nhập? Liên hệ Phòng Đào tạo hoặc quản trị viên của đơn vị.</p>
      </form>
    </section>
  </main>;
}
