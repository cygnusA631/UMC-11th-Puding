import { authApi } from "../auth-api";
import { unwrap } from "../api-client";
import type { ApiResponse } from "../api-client";

export interface MemberInfo { email: string; nickname: string; createdAt: string }
export async function getMe(signal?: AbortSignal) {
  return unwrap(await authApi.get("members/me", { signal }).json<ApiResponse<MemberInfo>>());
}
export async function updateMe(body: { nickname: string }) {
  return unwrap(await authApi.patch("members/me", { json: body }).json<ApiResponse<MemberInfo>>());
}
