import { create } from "zustand";

export interface CurrentUser {
  id: string;
  username: string;
  role: "ADMIN" | "TEACHER" | "STUDENT";
  access_token: string;
}

interface CurrentUserState {
  user: CurrentUser | null;
  isLoading: boolean;
  setCurrentUserState: (updated: Partial<CurrentUserState>) => void;
}

export const useCurrentUserStore = create<CurrentUserState>()((set) => ({
  user: null,
  isLoading: false,
  setCurrentUserState: (updated) => set((state) => ({ ...state, ...updated }))
}));
