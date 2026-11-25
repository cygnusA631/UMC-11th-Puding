import ky, { HTTPError } from "ky";
import { env } from "../config/env";

export const apiClient = ky.create({
  baseUrl: env.apiBaseUrl,
  timeout: 10_000,
  // A member creation must never be retried automatically.
  retry: 0,
});

export interface ApiResponse<T> {
  isSuccess: boolean;
  code: string;
  message: string;
  result: T;
}

export function unwrap<T>(response: ApiResponse<T>): T {
  if (!response.isSuccess) throw new MemberRequestError(response.message, 200, response.code);
  return response.result;
}

export class MemberRequestError extends Error {
  constructor(message: string, public status: number | null, public code?: string) {
    super(message);
    this.name = "MemberRequestError";
  }
}

export function getMemberRequestError(error: unknown): MemberRequestError {
  if (error instanceof MemberRequestError) return error;
  if (error instanceof HTTPError) {
    const body = error.data;
    const result = typeof body === "object" && body !== null
      ? body as { message?: unknown; code?: unknown }
      : null;
    return new MemberRequestError(
      typeof result?.message === "string" ? result.message : `요청에 실패했어요. (HTTP ${error.response.status})`,
      error.response.status,
      typeof result?.code === "string" ? result.code : undefined,
    );
  }
  return new MemberRequestError("서버에 연결하지 못했어요. 연결 상태를 확인하고 다시 시도해 주세요.", null);
}
