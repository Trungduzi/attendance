import { ErrorNotice } from "@/pages/teacher/teacher-ui";
import { Link } from "react-router-dom";

import { useTerms } from "./academic-data";
import { AcademicSelect, Field } from "./academic-ui";

export function AcademicTermPicker({
  value,
  onChange,
  disabled,
  requireTerm = false
}: {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  requireTerm?: boolean;
}) {
  const terms = useTerms();
  return (
    <div className="mb-5 max-w-xl space-y-3">
      <Field
        label="Học kỳ nhận dữ liệu"
        id="import-term"
        hint="Mã lớp chỉ được đối chiếu trong học kỳ này. Chọn đúng kỳ để không trộn lớp giữa các năm."
      >
        <AcademicSelect
          id="import-term"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled || terms.isPending || terms.isError}
        >
          {requireTerm ? <option value="">Chọn học kỳ</option> : <option value="legacy">Chưa phân kỳ · Dữ liệu cũ</option>}
          {terms.data
            ?.filter((t) => !t.closed)
            .map((t) => (
              <option key={t.id} value={t.id}>
                {t.academicYear} · {t.name}
              </option>
            ))}
        </AcademicSelect>
      </Field>
      {terms.isError && <ErrorNotice error={terms.error} retry={() => void terms.refetch()} />}
      <Link
        className="inline-flex min-h-11 items-center text-xs font-semibold text-primary hover:underline"
        to="/admin/academic-terms"
      >
        Quản lý năm học & học kỳ
      </Link>
    </div>
  );
}
