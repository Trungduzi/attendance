import { useCallback, useState } from "react";

interface Props {
  onFile: (file: File) => void;
  accept?: string;
  hint?: string;
}

export function ExcelDropzone({ onFile, accept = ".xlsx,.xls", hint = "Cột: MSSV | Họ tên | Lớp | Khóa | Email" }: Props) {
  const [dragOver, setDragOver] = useState(false);

  const handleFiles = useCallback(
    (files: FileList | null) => {
      if (!files || files.length === 0) return;
      onFile(files[0]);
    },
    [onFile]
  );

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        handleFiles(e.dataTransfer.files);
      }}
      className={`flex flex-col items-center justify-center rounded-lg border-2 border-dashed p-8 text-center ${dragOver ? "border-primary bg-primary/5" : "border-muted-foreground/25"}`}
    >
      <p className="text-sm text-muted-foreground">Kéo thả file Excel hoặc</p>
      <label className="mt-2 cursor-pointer rounded bg-primary px-4 py-2 text-sm text-primary-foreground">
        Chọn file
        <input type="file" accept={accept} className="hidden" onChange={(e) => handleFiles(e.target.files)} />
      </label>
      <p className="mt-2 text-xs text-muted-foreground">Hỗ trợ .xlsx, .xls - {hint}</p>
    </div>
  );
}
