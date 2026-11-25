import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

interface AuthStore {
  accessToken: string | null;
  // A cache namespace, not a credential. Never put the token in query keys.
  sessionId: string;
  setAccessToken: (token: string | null) => void;
}

export const useAuthStore = create<AuthStore>()(persist((set) => ({
  accessToken: null,
  sessionId: crypto.randomUUID(),
  setAccessToken: (accessToken) => set({ accessToken, sessionId: crypto.randomUUID() }),
}), {
  name: "umcine-auth-store",
  storage: createJSONStorage(() => localStorage),
  skipHydration: true,
  partialize: ({ accessToken }) => ({ accessToken }),
}));

// Only selects the URL for a public ratings query; signature/ownership are verified by the server.
export function readMemberId(token: string | null): number | null {
  try {
    const payload = token?.split(".")[1];
    if (!payload) return null;
    const base64 = payload.replace(/-/g, "+").replace(/_/g, "/");
    const { sub } = JSON.parse(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "=")));
    const id = typeof sub === "number" || typeof sub === "string" ? Number(sub) : NaN;
    return Number.isSafeInteger(id) && id > 0 ? id : null;
  } catch { return null; }
}
