import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { loginOptions } from "../api/mutation-options";
import { useAuthStore } from "../stores/auth-store";

export function useLoginMutation() {
  const client = useQueryClient();
  const navigate = useNavigate();
  return useMutation({ ...loginOptions(), onSuccess: async (response) => {
    useAuthStore.getState().setAccessToken(response.accessToken);
    await client.invalidateQueries({ queryKey: ["members", "me"] });
    await navigate({ to: "/" });
  } });
}
