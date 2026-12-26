export type Assignment = {
  id: string;
  code: string;
  courseName: string;
  academicYear: string | null;
  term: string | null;
  state: "ACTIVE" | "UPCOMING" | "NO_SCHEDULE" | "COMPLETED";
};

export function assignmentGroup(assignments: Assignment[], completed: boolean) {
  return assignments.filter((item) => (item.state === "COMPLETED") === completed);
}
