import { login } from "@/services/api/auth.service";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { z } from "zod";

const schema = z.object({
  username: z.string().min(1, "Nhập username/MSSV"),
  password: z.string().min(1, "Nhập mật khẩu")
});

type FormValues = z.infer<typeof schema>;

export default function LoginPage() {
  const navigate = useNavigate();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting }
  } = useForm<FormValues>({ resolver: zodResolver(schema) });

  const onSubmit = async (values: FormValues) => {
    try {
      const data = await login(values);
      toast.success(`Đăng nhập thành công: ${data.role}`);
      if (data.role === "ADMIN") navigate("/admin");
      else if (data.role === "TEACHER") navigate("/teacher");
      else navigate("/student");
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Đăng nhập thất bại";
      toast.error(msg);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted">
      <form onSubmit={handleSubmit(onSubmit)} className="w-full max-w-sm rounded-lg bg-white p-6 shadow">
        <h1 className="mb-1 text-xl font-semibold">Đăng nhập điểm danh</h1>
        <p className="mb-4 text-sm text-muted-foreground">admin / teacher01 / sv001 - pass 123456</p>
        <input
          {...register("username")}
          placeholder="Username / MSSV"
          className="mb-1 w-full rounded border p-2 text-sm"
        />
        {errors.username && <p className="mb-2 text-sm text-red-500">{errors.username.message}</p>}
        <input
          {...register("password")}
          type="password"
          placeholder="Mật khẩu"
          className="mb-1 w-full rounded border p-2 text-sm"
        />
        {errors.password && <p className="mb-2 text-sm text-red-500">{errors.password.message}</p>}
        <button
          disabled={isSubmitting}
          className="mt-2 w-full rounded bg-primary p-2 text-sm text-primary-foreground disabled:opacity-50"
        >
          {isSubmitting ? "Đang đăng nhập..." : "Đăng nhập"}
        </button>
        <p className="mt-3 text-xs text-muted-foreground">
          Token được lưu HttpOnly + readable cookie (js-cookie) để reload không mất phiên.
        </p>
      </form>
    </div>
  );
}
