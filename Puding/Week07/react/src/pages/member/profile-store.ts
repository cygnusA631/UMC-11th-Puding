import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { StateStorage } from "zustand/middleware";

export interface Profile { nickname: string; email: string; bio: string }
interface ProfileState { profile: Profile; saved: boolean; save: (profile: Profile) => void }
const sessionStorage: StateStorage = {
  getItem(key) { try { return window.sessionStorage.getItem(key); } catch { return null; } },
  setItem(key, value) { try { window.sessionStorage.setItem(key, value); } catch { /* Keep in-memory changes usable. */ } },
  removeItem(key) { try { window.sessionStorage.removeItem(key); } catch { /* Storage may be disabled. */ } },
};

export const useProfileStore = create<ProfileState>()(persist((set) => ({
  profile: { nickname: "푸딩", email: "puding@example.com", bio: "영화 속 새로운 이야기를 만나는 걸 좋아해요." },
  saved: false,
  save: (profile) => set({ profile, saved: true }),
}), {
  name: "umcine-week07-profile-demo",
  storage: createJSONStorage(() => sessionStorage),
  partialize: ({ profile, saved }) => ({ profile, saved }),
}));
