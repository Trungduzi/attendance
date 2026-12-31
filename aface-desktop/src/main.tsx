import React from "react";

import router from "@/routers/routes";
import axiosInstance from "@/services/api/axios";
import { useCurrentUserStore } from "@/store/current-user.store";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import ReactDOM from "react-dom/client";
import { RouterProvider } from "react-router-dom";
import { Toaster } from "sonner";

import "./index.css";

const queryClient = new QueryClient();

async function trySilentRefresh() {
  if (useCurrentUserStore.getState().user) return;
  try {
    const { data } = await axiosInstance.post("/auth/refresh", {}, { timeout: 8000 });
    useCurrentUserStore.getState().setCurrentUserState({
      user: {
        id: data.id ?? data.username ?? "unknown",
        username: data.username,
        role: data.role,
        access_token: data.accessToken
      }
    });
  } catch {
  }
}
void trySilentRefresh().finally(() =>
  ReactDOM.createRoot(document.getElementById("root")!).render(
    <React.StrictMode>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
        <Toaster richColors position="top-right" />
      </QueryClientProvider>
    </React.StrictMode>
  )
);
