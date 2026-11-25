import { apiClient, MemberRequestError } from "../api-client";
import type { ApiResponse } from "../api-client";

export interface AvailabilityResponse { available: boolean }
export interface SignupRequest { email: string; nickname: string; password: string }
export interface MemberResponse { memberId: number; email: string; nickname: string }

export function checkDuplicate(kind: "email" | "nickname", value: string) {
  return apiClient.get(`members/${kind}/${encodeURIComponent(value)}`).json<AvailabilityResponse>();
}

export async function signup(body: SignupRequest) {
  const response = await apiClient.post("members", { json: body }).json<ApiResponse<MemberResponse>>();
  if (!response.isSuccess) throw new MemberRequestError(response.message, 200, response.code);
  return response.result;
}
