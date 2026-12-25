import api from "@/services/api/axios";
import { useMutation, useQuery } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";

import { ErrorNotice } from "./teacher/teacher-ui";

export function Restore({
  root,
  student,
  refresh,
  disabled
}: {
  root: string;
  student: string;
  refresh: () => void;
  disabled?: boolean;
}) {
  const action = useMutation({
    mutationFn: () => api.post(root + "/enrollments/" + student + "/restore"),
    onSuccess: refresh
  });
  return (
    <Button variant="outline" disabled={disabled || action.isPending} onClick={() => action.mutate()}>
      Khôi phục
    </Button>
  );
}

export function Withdrawn({ root, refresh }: { root: string; refresh: () => void }) {
  const list = useQuery({
    queryKey: ["teacher", root, "withdrawn"],
    queryFn: async () => (await api.get<{ id: string; name: string; mssv: string }[]>(root + "/withdrawn")).data
  });
  if (list.isError) return <ErrorNotice error={list.error} />;
  if (!list.data?.length) return null;
  return (
    <details>
      <summary className="cursor-pointer">Đã xóa khỏi lớp ({list.data.length})</summary>
      {list.data.map((s) => (
        <div key={s.id} className="flex items-center justify-between gap-2 py-2">
          {s.mssv} · {s.name}
          <Restore root={root} student={s.id} refresh={refresh} />
        </div>
      ))}
    </details>
  );
}
