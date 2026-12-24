import { useEffect, useState } from "react";

import axiosInstance from "@/services/api/axios";
import { Save } from "lucide-react";

import { FormActions, FormSection, PageHeader } from "@/components/common/page-sections";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface Settings {
  teacherRosterManagementEnabled: boolean;
  manualOpenEnabled: boolean;
  minutesBeforeStart: number;
  minutesAfterStart: number;
  reopenEnabled: boolean;
  reopenWithinDays: number;
  reopenDurationMinutes: number;
  maxReopens: number;
}

export default function AttendanceSettingsPage() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    axiosInstance
      .get<Settings>("/admin/attendance-settings", { signal: controller.signal, silent: true })
      .then((response) => setSettings(response.data))
      .catch((e: unknown) => {
        if (!controller.signal.aborted) setError(e instanceof Error ? e.message : "Không tải được cấu hình.");
      });
    return () => controller.abort();
  }, []);
  const save = async () => {
    if (!settings) return;
    const ranges: [number, number, number][] = [
      [settings.minutesBeforeStart, 0, 1440],
      [settings.minutesAfterStart, 0, 1440],
      [settings.reopenWithinDays, 0, 365],
      [settings.reopenDurationMinutes, 1, 1440],
      [settings.maxReopens, 1, 100]
    ];
    if (ranges.some(([value, min, max]) => !Number.isInteger(value) || value < min || value > max)) {
      setError("Vui lòng kiểm tra số phút, số ngày và số lần theo giới hạn bên dưới.");
      return;
    }
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await axiosInstance.put<Settings>("/admin/attendance-settings", settings, { silent: true });
      setSettings(response.data);
      setMessage("Đã lưu cấu hình cho toàn bộ giảng viên.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không thể lưu cấu hình.");
    } finally {
      setSaving(false);
    }
  };
  const numberField = (key: keyof Settings, label: string, min: number, max: number, unit: string, help: string) => (
    <label className="grid min-w-0 content-start gap-2">
      <span className="text-xs font-medium text-slate-700">{label}</span>
      <span className="relative">
        <Input
          type="number"
          min={min}
          max={max}
          step={1}
          value={Number.isNaN(settings?.[key]) ? "" : String(settings?.[key] ?? "")}
          onChange={(event) =>
            setSettings(
              (current) =>
                current && { ...current, [key]: event.target.value === "" ? NaN : Number(event.target.value) }
            )
          }
          className="pr-14"
        />
        <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-slate-400">
          {unit}
        </span>
      </span>
      <span className="min-h-9 text-xs leading-5 text-slate-500">
        {help} · {min}–{max} {unit}
      </span>
    </label>
  );
  const toggle = (key: "manualOpenEnabled" | "reopenEnabled" | "teacherRosterManagementEnabled", label: string) => (
    <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4 border-b pb-3">
      <span className="text-[13px] font-medium text-slate-700">{label}</span>
      <span className="relative inline-flex shrink-0 items-center">
        <input
          type="checkbox"
          role="switch"
          disabled={saving}
          checked={Boolean(settings?.[key])}
          onChange={(event) => setSettings((current) => current && { ...current, [key]: event.target.checked })}
          className="peer sr-only"
        />
        <span className="h-6 w-11 rounded-full bg-slate-300 transition-colors peer-checked:bg-primary peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-primary" />
        <span className="absolute left-1 h-4 w-4 rounded-full bg-white shadow-sm transition-transform peer-checked:translate-x-5" />
      </span>
    </label>
  );
  return (
    <div className="workspace-page">
      <PageHeader
        title="Cấu hình điểm danh"
        description="Thiết lập quyền mở phiên cho toàn bộ giảng viên. Với ca đã có khung giờ, hệ thống tự mở điểm danh trước giờ học 30 phút và tự đóng đúng giờ kết thúc ca."
      />
      {error && (
        <p role="alert" className="rounded-md border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="rounded-md bg-emerald-50 p-4 text-sm text-emerald-800">
          {message}
        </p>
      )}
      {!settings ? (
        <p role="status" className="py-8 text-sm text-slate-500">
          {error ? "Không thể tải cấu hình." : "Đang tải cấu hình…"}
        </p>
      ) : (
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
          className="workspace-panel [&>section]:rounded-none [&>section]:border-0 [&>section]:shadow-none [&>section+section]:border-t"
        >
          <FormSection
            title="Giảng viên chủ động mở phiên"
            description="Giảng viên chỉ được mở phiên lần đầu trong khoảng thời gian cho phép và trước khi ca học kết thúc."
          >
            {toggle("manualOpenEnabled", "Cho phép giảng viên chủ động mở phiên")}
            <fieldset
              disabled={!settings.manualOpenEnabled || saving}
              className="grid gap-x-6 gap-y-4 sm:grid-cols-2 disabled:opacity-50"
            >
              {numberField(
                "minutesBeforeStart",
                "Mở trước giờ bắt đầu",
                0,
                1440,
                "phút",
                "Tính lùi từ giờ bắt đầu ca học"
              )}
              {numberField("minutesAfterStart", "Mở sau giờ bắt đầu", 0, 1440, "phút", "Tính từ giờ bắt đầu ca học")}
            </fieldset>
          </FormSection>
          <FormSection
            title="Mở lại phiên đã đóng"
            description="Nếu mở lại trong giờ học, phiên sẽ đóng chậm nhất khi hết ca. Nếu mở lại sau giờ học, phiên sẽ đóng theo thời lượng bên dưới."
          >
            {toggle("reopenEnabled", "Cho phép giảng viên mở lại phiên")}
            <fieldset
              disabled={!settings.reopenEnabled || saving}
              className="grid gap-x-6 gap-y-4 sm:grid-cols-2 xl:grid-cols-3 disabled:opacity-50"
            >
              {numberField(
                "reopenWithinDays",
                "Thời hạn được mở lại",
                0,
                365,
                "ngày",
                "0: trong ngày học; 1: đến hết ngày kế tiếp"
              )}
              {numberField(
                "reopenDurationMinutes",
                "Thời gian mỗi lần mở lại",
                1,
                1440,
                "phút",
                "Hệ thống tự đóng khi hết thời gian"
              )}
              {numberField("maxReopens", "Số lần mở lại tối đa", 1, 100, "lần", "Giới hạn riêng cho từng ca học")}
            </fieldset>
          </FormSection>
          <FormSection title="Quản lý sinh viên trong lớp" description="Quyền áp dụng cho các lớp được phân công; lịch sử điểm danh vẫn được giữ khi rút đăng ký.">
            {toggle("teacherRosterManagementEnabled", "Cho phép giảng viên thêm và rút sinh viên")}
          </FormSection>
          <FormActions>
            <span className="mr-auto text-xs text-slate-500">Thay đổi áp dụng cho toàn hệ thống.</span>
            <Button type="submit" disabled={saving}>
              <Save aria-hidden="true" />
              {saving ? "Đang lưu…" : "Lưu cấu hình"}
            </Button>
          </FormActions>
        </form>
      )}
    </div>
  );
}
