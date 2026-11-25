import { useQuery } from "@tanstack/react-query";
import { privateQueries } from "../api/query-options";
import { useAuthStore } from "../stores/auth-store";

export function useMe() {
  const token = useAuthStore((s) => s.accessToken);
  const session = useAuthStore((s) => s.sessionId);
  return useQuery(privateQueries.me(session, Boolean(token)));
}
