import { apiClient, unwrap } from "../api-client";
import type { ApiResponse } from "../api-client";
import { authApi } from "../auth-api";

export interface Rating { ratingId: number; movieId: number; score: number; comment: string | null; createdAt: string; updatedAt: string }
export interface RatingInput { movieId: number; score: number; comment?: string }
// This endpoint is the exception: a plain array, not { result: [...] }.
export function getRatings(memberId: number, signal?: AbortSignal) {
  return apiClient.get(`members/${memberId}/ratings`, { signal }).json<Rating[]>();
}
export async function createRating(body: RatingInput) {
  return unwrap(await authApi.post("ratings", { json: body }).json<ApiResponse<Rating>>());
}
export async function updateRating({ ratingId, ...body }: Omit<RatingInput, "movieId"> & { ratingId: number }) {
  return unwrap(await authApi.patch(`ratings/${ratingId}`, { json: body }).json<ApiResponse<Rating>>());
}
export async function deleteRating(ratingId: number) {
  return unwrap(await authApi.delete(`ratings/${ratingId}`).json<ApiResponse<null>>());
}
