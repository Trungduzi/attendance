import { useId, useRef, useState } from "react";

import { FileSpreadsheet, Upload } from "lucide-react";

import { Button } from "@/components/ui/button";

interface Props {
  onFile: (file: File) => void;
  accept?: string;
  hint?: string;
  disabled?: boolean;
}
export function ExcelDropzone({
  onFile,
  accept = ".xlsx,.xls",
  hint = "Chọn tệp Excel đúng cấu trúc để kiểm tra dữ liệu trước khi lưu.",
  disabled = false
}: Props) {
  const input = useRef<HTMLInputElement>(null);
  const hintId = useId();
  const [dragOver, setDragOver] = useState(false);
  const select = (files: FileList | null) => {
    if (!disabled && files?.[0]) onFile(files[0]);
  };
  return (
    <div
      onDragOver={(event) => {
        event.preventDefault();
        if (!disabled) setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(event) => {
        event.preventDefault();
        setDragOver(false);
        select(event.dataTransfer.files);
      }}
      className={`flex min-h-56 flex-col items-center justify-center rounded-2xl border border-dashed px-5 py-7 text-center transition-colors ${dragOver ? "border-primary bg-brand-50" : "border-slate-300 bg-slate-50/60"} ${disabled ? "opacity-60" : ""}`}
    >
      <span className="mb-4 grid h-14 w-14 place-items-center rounded-2xl border border-gold-400/25 bg-gold-100/70 text-gold-700">
        <FileSpreadsheet aria-hidden="true" strokeWidth={1.6} className="h-5 w-5" />
      </span>
      <p className="text-sm font-medium text-slate-700">Kéo thả tệp Excel vào đây</p>
      <p id={hintId} className="mt-1 max-w-lg text-xs leading-5 text-slate-500">
        {hint}
      </p>
      <Button
        type="button"
        variant="outline"
        className="mt-4"
        disabled={disabled}
        onClick={() => input.current?.click()}
      >
        <Upload aria-hidden="true" />
        {disabled ? "Đang xử lý…" : "Chọn tệp Excel"}
      </Button>
      <input
        ref={input}
        aria-label="Chọn tệp Excel"
        aria-describedby={hintId}
        type="file"
        accept={accept}
        disabled={disabled}
        className="hidden"
        onChange={(event) => {
          select(event.target.files);
          event.target.value = "";
        }}
      />
    </div>
  );
}
