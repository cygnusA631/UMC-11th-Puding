import { useMutation, useQueryClient } from "@tanstack/react-query";
import { updateMeOptions } from "../api/mutation-options";
import { memberKey } from "../api/query-options";
import { useAuthStore } from "../stores/auth-store";

export function useUpdateMeMutation() {
  const client = useQueryClient();
  const session = useAuthStore((s) => s.sessionId);
  return useMutation({ ...updateMeOptions(), onMutate: () => client.cancelQueries({ queryKey: memberKey(session) }), onSuccess: (member) => {
    if (useAuthStore.getState().sessionId === session) client.setQueryData(memberKey(session), member);
  } });
}
