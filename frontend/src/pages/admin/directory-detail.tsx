import { useEffect, useState } from "react";

import axiosInstance from "@/services/api/axios";
import { ArrowLeft, ChevronRight, KeyRound, Lock, Save, Unlock } from "lucide-react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";

import { FormActions } from "@/components/common/page-sections";

import { type Assignment, assignmentGroup } from "./directory-assignments";
import { StudentFaceReference } from "./student-face-reference";

type Kind = "students" | "teachers" | "classes";
type RecordData = Record<string, string | number | boolean | Assignment[] | undefined> & { assignments?: Assignment[] };

const config: Record<
  Kind,
  { label: string; listPath: string; fields: { key: string; label: string; editable: boolean }[] }
> = {
  students: {
    label: "Sinh viên",
    listPath: "/admin/students",
    fields: [
      { key: "mssv", label: "MSSV", editable: false },
      { key: "name", label: "Họ tên", editable: true },
      { key: "className", label: "Lớp hành chính", editable: true },
      { key: "courseYear", label: "Khóa", editable: true },
      { key: "email", label: "Email", editable: true },
      { key: "username", label: "Tài khoản đăng nhập", editable: false },
      { key: "enrollmentCount", label: "Số lớp học phần", editable: false }
    ]
  },
  teachers: {
    label: "Giảng viên",
    listPath: "/admin/teachers",
    fields: [
      { key: "code", label: "Mã GV", editable: false },
      { key: "name", label: "Họ tên", editable: true },
      { key: "email", label: "Email", editable: true },
      { key: "phone", label: "Số điện thoại", editable: true },
      { key: "username", label: "Tài khoản đăng nhập", editable: false },
      { key: "classCount", label: "Số lớp phụ trách", editable: false }
    ]
  },
  classes: {
    label: "Lớp học phần",
    listPath: "/admin/course-classes",
    fields: [
      { key: "code", label: "Mã lớp HP", editable: false },
      { key: "courseCode", label: "Mã môn", editable: false },
      { key: "courseName", label: "Tên môn", editable: false },
      { key: "teacherCode", label: "Mã GV phụ trách", editable: true },
      { key: "teacherName", label: "Giảng viên hiện tại", editable: false },
      { key: "studentCount", label: "Số sinh viên", editable: false }
    ]
  }
};

export default function DirectoryDetailPage() {
  const { pathname } = useLocation();
  return <DirectoryDetailForm key={pathname} />;
}

function DirectoryDetailForm() {
  const { id } = useParams();
  const { pathname } = useLocation();
  const routeSegment = pathname.split("/")[2];
  const kind: Kind | undefined =
    routeSegment === "course-classes"
      ? "classes"
      : routeSegment === "students"
        ? "students"
        : routeSegment === "teachers"
          ? "teachers"
          : undefined;
  const page = kind ? config[kind] : undefined;
  const navigate = useNavigate();
  const [data, setData] = useState<RecordData | null>(null);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      const { data: response } = await axiosInstance.get("/admin/directory/" + kind + "/" + id);
      setData((response as { data?: RecordData }).data ?? (response as RecordData));
    } catch {
      navigate(page?.listPath ?? "/admin");
    }
  };

  useEffect(() => {
    if (!page || !id) return;
    const controller = new AbortController();
    axiosInstance
      .get("/admin/directory/" + kind + "/" + id, { signal: controller.signal })
      .then(({ data: response }) => {
        if (!controller.signal.aborted) setData(response.data ?? response);
      })
      .catch(() => {
        if (!controller.signal.aborted) navigate(page.listPath);
      });
    return () => controller.abort();
  }, [kind, id, page, navigate]);

  if (!page || !data) return <p className="py-12 text-sm text-slate-500">Đang tải hồ sơ…</p>;

  const save = async () => {
    setSaving(true);
    try {
      const changes = Object.fromEntries(page.fields.filter((field) => field.editable).map((field) => [field.key, data[field.key]]));
      await axiosInstance.put("/admin/directory/" + kind + "/" + id, changes);
      await load();
    } catch {
      /* interceptor */
    } finally {
      setSaving(false);
    }
  };

  const accountAction = async (action: "reset-password" | "account-status") => {
    if (kind === "classes") return;
    if (action === "reset-password" && !window.confirm("Đặt lại mật khẩu về 123456?")) return;
    try {
      if (action === "account-status")
        await axiosInstance.patch("/admin/directory/" + kind + "/" + id + "/account-status", {
          enabled: !data?.enabled
        });
      else await axiosInstance.post("/admin/directory/" + kind + "/" + id + "/reset-password");
      toast.success(
        action === "reset-password"
          ? "Mật khẩu đã đặt lại thành 123456"
          : data?.enabled
            ? "Đã khóa tài khoản"
            : "Đã mở khóa tài khoản"
      );
      await load();
    } catch {
      /* interceptor */
    }
  };

  return (
    <div className="min-w-0">
      <Link
        to={page?.listPath}
        className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-slate-600 transition hover:text-slate-950"
      >
        <ArrowLeft aria-hidden="true" className="h-4 w-4" />
        Quay lại danh sách
      </Link>
      <div className="mt-4 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="mt-1 text-[28px] font-bold text-slate-950">
            {page?.label}: {String(data?.name ?? data?.code ?? "—")}
          </h1>
          <p className="mt-2 text-sm text-slate-600">Cập nhật dữ liệu cơ bản và trạng thái tài khoản từ một nơi.</p>
        </div>
        {kind !== "classes" && (
          <span
            className={
              data?.enabled === false
                ? "rounded-sm bg-rose-100 px-3 py-1.5 text-sm font-bold text-rose-800"
                : "rounded-sm bg-emerald-100 px-3 py-1.5 text-sm font-bold text-emerald-800"
            }
          >
            {data?.enabled === false ? "Đã khóa" : "Đang hoạt động"}
          </span>
        )}
      </div>
      <section className="mt-6 overflow-hidden workspace-panel">
        <div className="grid items-start gap-x-6 gap-y-5 p-5 sm:grid-cols-2 sm:p-6">
          {page?.fields?.map((field) => (
            <label key={field.key} className="block text-xs font-medium text-slate-700">
              {field.label}
              <input
                type={field.key === "phone" ? "tel" : "text"}
                maxLength={field.key === "phone" ? 30 : undefined}
                value={String(data?.[field.key] ?? "")}
                disabled={!field.editable}
                onChange={(event) => setData({ ...data, [field.key]: event.target.value })}
                className="mt-2 min-h-11 w-full rounded-lg border border-input bg-white px-3 text-sm font-normal text-slate-950 outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-100 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-50 disabled:text-slate-500"
              />
            </label>
          ))}
        </div>
        <FormActions>
          <button
            type="button"
            onClick={() => void save()}
            disabled={saving}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-white transition hover:bg-brand-700 disabled:opacity-60"
          >
            <Save aria-hidden="true" className="h-4 w-4" />
            {saving ? "Đang lưu…" : "Lưu thay đổi"}
          </button>
        </FormActions>
      </section>
      {data.assignments && (
        <div className="mt-6 grid items-start gap-4 lg:grid-cols-2">
          {[false, true].map((completed) => {
            const rows = assignmentGroup(data.assignments!, completed);
            const title = kind === "students"
              ? (completed ? "Lớp đã học" : "Lớp đang theo học")
              : (completed ? "Lớp đã phụ trách" : "Lớp đang phụ trách");
            return (
              <section key={title} className="workspace-panel overflow-hidden">
                <h2 className="flex items-center justify-between border-b px-5 py-4 text-base font-semibold">
                  {title}<span className="text-sm text-slate-500">{rows.length} lớp</span>
                </h2>
                {rows.length === 0 ? (
                  <p className="p-5 text-sm text-slate-500">{completed ? "Chưa có lớp đã kết thúc." : (kind === "students" ? "Hiện chưa có lớp đang theo học." : "Hiện chưa có lớp đang phụ trách.")}</p>
                ) : (
                  <ul className="divide-y">
                    {rows.map((item) => (
                      <li key={item.id}>
                        <Link to={`/admin/course-classes/${item.id}`} className="flex items-center justify-between gap-4 px-5 py-4 hover:bg-slate-50 focus-visible:bg-slate-50">
                          <span>
                            <span className="block font-semibold text-primary">{item.courseName} ({item.code})</span>
                            <span className="mt-1 block text-xs text-slate-600">
                              {item.term ? [item.academicYear, item.term].filter(Boolean).join(" · ") : "Chưa phân kỳ"}
                              {item.state === "UPCOMING" && " · Sắp bắt đầu"}
                              {item.state === "NO_SCHEDULE" && " · Chưa có lịch"}
                            </span>
                          </span>
                          <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-slate-500" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      )}
      {kind === "students" && id && (
        <StudentFaceReference
          key={id}
          studentId={id}
          mssv={String(data.mssv ?? "")}
          name={String(data.name ?? "sinh viên")}
        />
      )}
      {kind !== "classes" && (
        <section className="mt-6 rounded-2xl border border-rose-200 bg-white p-5 shadow-sm sm:p-7">
          <h2 className="text-lg font-semibold text-slate-950">Quản lý tài khoản</h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">
            Các hành động này tác động trực tiếp đến khả năng đăng nhập của người dùng.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <button
              onClick={() => void accountAction("reset-password")}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 px-4 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
            >
              <KeyRound aria-hidden="true" className="h-4 w-4" />
              Đặt lại mật khẩu
            </button>
            <button
              onClick={() => void accountAction("account-status")}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 text-sm font-bold text-amber-900 transition hover:bg-amber-100"
            >
              {data?.enabled === false ? (
                <Unlock aria-hidden="true" className="h-4 w-4" />
              ) : (
                <Lock aria-hidden="true" className="h-4 w-4" />
              )}
              {data?.enabled === false ? "Mở khóa tài khoản" : "Khóa tài khoản"}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
