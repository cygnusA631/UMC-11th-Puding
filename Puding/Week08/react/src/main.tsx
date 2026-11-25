import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createRouter, RouterProvider } from "@tanstack/react-router";
import { QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { queryClient } from "./config/query-client";
import { routeTree } from "./routeTree.gen";
import "./index.css";
import { useAuthStore } from "./stores/auth-store";

const router = createRouter({ routeTree });

useAuthStore.subscribe((state, previous) => {
  if (state.sessionId === previous.sessionId) return;
  void queryClient.cancelQueries({ predicate: (query) => query.meta?.private === true });
  queryClient.removeQueries({ predicate: (query) => query.meta?.private === true });
  void router.invalidate();
});

window.addEventListener("storage", (event) => {
  if (event.key !== "umcine-auth-store" && event.key !== null) return;
  try {
    const token = event.newValue ? JSON.parse(event.newValue).state?.accessToken : null;
    const next = typeof token === "string" ? token : null;
    if (next !== useAuthStore.getState().accessToken) useAuthStore.getState().setAccessToken(next);
  } catch { useAuthStore.getState().setAccessToken(null); }
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
      <ReactQueryDevtools initialIsOpen={false} />
    </QueryClientProvider>
  </StrictMode>,
);
