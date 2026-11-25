import { apiClient, unwrap } from "../api-client";
import type { ApiResponse } from "../api-client";

export interface LoginRequest { email: string; password: string }
export interface LoginResult { nickname: string; accessToken: string }
export async function login(body: LoginRequest) {
  return unwrap(await apiClient.post("auth/login", { json: body }).json<ApiResponse<LoginResult>>());
}
