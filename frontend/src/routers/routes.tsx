import { createBrowserRouter, Navigate, Outlet } from "react-router-dom";

import { useCurrentUserStore } from "@/store/current-user.store";

function getHomeByRole(role?: string) {
  if (role === "ADMIN") return "/admin";
  if (role === "TEACHER") return "/teacher";
  if (role === "STUDENT") return "/student";
  return "/login";
}

function PrivateGuard({ children }: { children: React.ReactNode }) {
  const user = useCurrentUserStore((s) => s.user);
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function GuestGuard({ children }: { children: React.ReactNode }) {
  const user = useCurrentUserStore((s) => s.user);
  if (user) return <Navigate to={getHomeByRole(user.role)} replace />;
  return <>{children}</>;
}

function RoleGuard({ roles, children }: { roles: string[]; children: React.ReactNode }) {
  const user = useCurrentUserStore((s) => s.user);
  if (!user) return <Navigate to="/login" replace />;
  if (!roles.includes(user.role)) return <Navigate to={getHomeByRole(user.role)} replace />;
  return <>{children}</>;
}

function RootRedirect() {
  const user = useCurrentUserStore((s) => s.user);
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={getHomeByRole(user.role)} replace />;
}

const router = createBrowserRouter([
  {
    path: "/login",
    element: (
      <GuestGuard>
        <Outlet />
      </GuestGuard>
    ),
    children: [{ index: true, lazy: async () => ({ Component: (await import("@/pages/login")).default }) }]
  },
  {
    path: "/",
    element: (
      <PrivateGuard>
        <Outlet />
      </PrivateGuard>
    ),
    children: [
      { index: true, element: <RootRedirect /> },
      {
        path: "admin",
        element: (
          <RoleGuard roles={["ADMIN"]}>
            <Outlet />
          </RoleGuard>
        ),
        children: [
          {
            lazy: async () => ({ Component: (await import("@/components/layout/admin-layout")).default }),
            children: [
              { index: true, lazy: async () => ({ Component: (await import("@/pages/admin/dashboard")).default }) },
              { path: "assistant", element: <Navigate to="/admin" replace /> },
              { path: "students", lazy: async () => ({ Component: (await import("@/pages/admin/students")).default }) },
              { path: "students/:id", lazy: async () => ({ Component: (await import("@/pages/admin/directory-detail")).default }) },
              { path: "teachers", lazy: async () => ({ Component: (await import("@/pages/admin/teachers")).default }) },
              { path: "teachers/:id", lazy: async () => ({ Component: (await import("@/pages/admin/directory-detail")).default }) },
              { path: "course-classes", lazy: async () => ({ Component: (await import("@/pages/admin/course-classes")).default }) },
              { path: "course-classes/:id", lazy: async () => ({ Component: (await import("@/pages/admin/academic-class-detail")).default }) },
              { path: "academic-terms", lazy: async () => ({ Component: (await import("@/pages/admin/academic-terms")).default }) },
              { path: "administrative-classes", lazy: async () => ({ Component: (await import("@/pages/admin/administrative-classes")).default }) },
              { path: "import-administrative-students", lazy: async () => ({ Component: (await import("@/pages/admin/import-students")).AdministrativeImport }) },
              { path: "import-students", lazy: async () => ({ Component: (await import("@/pages/admin/import-students")).default }) },
              { path: "import-teachers", lazy: async () => ({ Component: (await import("@/pages/admin/import-teachers")).default }) },
              { path: "import-faces", lazy: async () => ({ Component: (await import("@/pages/admin/import-faces")).default }) },
              { path: "import-timetable", lazy: async () => ({ Component: (await import("@/pages/admin/import-timetable")).default }) },
              { path: "import-lesson-times", lazy: async () => ({ Component: (await import("@/pages/admin/import-lesson-times")).default }) },
              { path: "import-history", lazy: async () => ({ Component: (await import("@/pages/admin/import-history")).default }) },
              { path: "enrollment-sync", lazy: async () => ({ Component: (await import("@/pages/admin/enrollment-sync")).default }) },
              { path: "rooms", lazy: async () => ({ Component: (await import("@/pages/admin/rooms")).default }) },
              { path: "attendance-settings", lazy: async () => ({ Component: (await import("@/pages/admin/attendance-settings")).default }) },
              { path: "reports", lazy: async () => ({ Component: (await import("@/pages/admin/reports")).default }) }
            ]
          }
        ]
      },
      {
        path: "teacher",
        element: (
          <RoleGuard roles={["TEACHER"]}>
            <Outlet />
          </RoleGuard>
        ),
        children: [
          {
            lazy: async () => ({ Component: (await import("@/components/layout/teacher-layout")).default }),
            children: [
              { index: true, lazy: async () => ({ Component: (await import("@/pages/teacher/schedule")).default }) },
              { path: "classes", lazy: async () => ({ Component: (await import("@/pages/teacher/classes")).default }) },
              { path: "classes/:id", lazy: async () => ({ Component: (await import("@/pages/teacher/class-detail")).default }) },
              { path: "classes/:id/students/:studentId", lazy: async () => ({ Component: (await import("@/pages/teacher/class-student-detail")).default }) },
              { path: "session/:id", lazy: async () => ({ Component: (await import("@/pages/teacher/session")).default }) },
              { path: "attendance-history", lazy: async () => ({ Component: (await import("@/pages/teacher/attendance-history")).default }) },
              { path: "reports", lazy: async () => ({ Component: (await import("@/pages/teacher/reports")).default }) },
              { path: "requests", lazy: async () => ({ Component: (await import("@/pages/teacher/requests")).default }) }
            ]
          }
        ]
      },
      {
        path: "student",
        element: (
          <RoleGuard roles={["STUDENT"]}>
            <Outlet />
          </RoleGuard>
        ),
        children: [
          {
            lazy: async () => ({ Component: (await import("@/components/layout/student-layout")).default }),
            children: [
              { index: true, lazy: async () => ({ Component: (await import("@/pages/student/schedule")).default }) },
              { path: "attend", lazy: async () => ({ Component: (await import("@/pages/student/attend")).default }) },
              { path: "attendance-history", lazy: async () => ({ Component: (await import("@/pages/student/attendance-history")).default }) },
              { path: "requests", lazy: async () => ({ Component: (await import("@/pages/student/requests")).default }) },
              { path: "face-enroll", lazy: async () => ({ Component: (await import("@/pages/student/face-enroll")).default }) }
            ]
          }
        ]
      }
    ]
  },
  { path: "*", element: <Navigate to="/login" replace /> }
]);

export default router;
