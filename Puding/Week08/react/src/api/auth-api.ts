import { apiClient, MemberRequestError } from "./api-client";
import { useAuthStore } from "../stores/auth-store";

export const authApi = apiClient.extend({
  hooks: {
    beforeRequest: [({ request }) => {
      const token = useAuthStore.getState().accessToken;
      if (!token) throw new MemberRequestError("로그인이 필요해요.", 401);
      request.headers.set("Authorization", `Bearer ${token}`);
    }],
    afterResponse: [({ request, response }) => {
      const current = useAuthStore.getState();
      // A delayed response from the previous login must not clear/update the new session.
      if (request.headers.get("Authorization") !== `Bearer ${current.accessToken}`) {
        throw new MemberRequestError("로그인 정보가 변경됐어요. 다시 시도해 주세요.", 401);
      }
      if (response.status === 401) current.setAccessToken(null);
    }],
  },
});
