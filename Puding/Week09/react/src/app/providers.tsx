"use client";

import { useEffect, useState } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "../config/query-client";
import { useAuthStore } from "../stores/auth-store";

export function Providers({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const unsubscribe = useAuthStore.subscribe((state, previous) => {
      if (state.sessionId === previous.sessionId) return;
      const privateQueries = { predicate: (q: { meta?: Record<string, unknown> }) => q.meta?.private === true };
      void queryClient.cancelQueries(privateQueries);
      queryClient.removeQueries(privateQueries);
    });
    void Promise.resolve(useAuthStore.persist.rehydrate()).finally(() => setReady(true));
    function sync(event: StorageEvent) {
      if (event.key !== null && event.key !== "umcine-auth-store") return;
      let token = null;
      try { token = JSON.parse(event.newValue ?? "null")?.state?.accessToken; } catch {}
      const next = typeof token === "string" ? token : null;
      if (next !== useAuthStore.getState().accessToken) useAuthStore.getState().setAccessToken(next);
    }
    window.addEventListener("storage", sync);
    return () => { unsubscribe(); window.removeEventListener("storage", sync); };
  }, []);
  return <QueryClientProvider client={queryClient}>{ready ? children : <p role="status">화면을 준비하고 있어요…</p>}</QueryClientProvider>;
}
