import { useId, useRef, useState } from "react";

import { FileSpreadsheet, LoaderCircle, Upload } from "lucide-react";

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
      className={`@container rounded-2xl border border-dashed transition-colors ${dragOver ? "border-primary bg-brand-50" : "border-slate-300 bg-slate-50/70"} ${disabled ? "opacity-70" : ""}`}
    >
      <div className="flex min-h-40 flex-col items-center justify-center gap-3 p-5 text-center @xl:flex-row @xl:gap-5 @xl:px-7 @xl:text-left">
        <span className="grid size-12 shrink-0 place-items-center rounded-xl border border-brand-100 bg-brand-50 text-brand-700">
          <FileSpreadsheet aria-hidden="true" strokeWidth={1.6} className="size-6" />
        </span>
        <div className="min-w-0 @xl:flex-1">
          <p className="font-display text-base font-semibold tracking-tight">
            {dragOver ? "Thả tệp để kiểm tra dữ liệu" : "Kéo thả tệp Excel vào đây"}
          </p>
          <p id={hintId} className="mt-1 text-xs leading-5 text-muted-foreground">
            {hint}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          aria-describedby={hintId}
          disabled={disabled}
          onClick={() => input.current?.click()}
        >
          {disabled ? <LoaderCircle aria-hidden="true" className="animate-spin" /> : <Upload aria-hidden="true" />}
          {disabled ? "Đang xử lý…" : "Chọn tệp Excel"}
        </Button>
      </div>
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
