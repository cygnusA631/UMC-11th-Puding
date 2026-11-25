import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { loginOptions } from "../api/mutation-options";
import { useAuthStore } from "../stores/auth-store";

export function useLoginMutation() {
  const client = useQueryClient();
  const router = useRouter();
  return useMutation({ ...loginOptions(), onSuccess: async (response) => {
    useAuthStore.getState().setAccessToken(response.accessToken);
    await client.invalidateQueries({ queryKey: ["members", "me"] });
    router.push("/");
  } });
}
