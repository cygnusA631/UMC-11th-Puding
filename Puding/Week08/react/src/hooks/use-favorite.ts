import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { favoriteOptions } from "../api/mutation-options";
import { favoriteKey, privateQueries } from "../api/query-options";
import { useAuthStore } from "../stores/auth-store";

export function useFavorite(movieId: number) {
  const token = useAuthStore((s) => s.accessToken);
  const session = useAuthStore((s) => s.sessionId);
  const client = useQueryClient();
  const query = useQuery(privateQueries.favoriteStatus(session, movieId, Boolean(token)));
  const mutation = useMutation({ ...favoriteOptions(), onSuccess: async () => {
    if (useAuthStore.getState().sessionId === session) await client.invalidateQueries({ queryKey: favoriteKey(session) });
  }, onError: async () => {
    // A 409/404 may mean another tab changed the favorite. Reconcile with the server.
    if (useAuthStore.getState().sessionId === session) await client.invalidateQueries({ queryKey: favoriteKey(session) });
  } });
  return { query, mutation, loggedIn: Boolean(token) };
}
