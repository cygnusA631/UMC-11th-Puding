import { authApi } from "../auth-api";
import { unwrap } from "../api-client";
import type { ApiResponse } from "../api-client";

export interface Favorite { favoriteId: number; movieId: number; createdAt: string }
export interface FavoriteStatus { isFavorite: boolean }
export async function getFavorites(signal?: AbortSignal) {
  return unwrap(await authApi.get("favorites", { signal }).json<ApiResponse<Favorite[]>>());
}
export async function getFavoriteStatus(movieId: number, signal?: AbortSignal) {
  return unwrap(await authApi.get(`favorites/${movieId}`, { signal }).json<ApiResponse<FavoriteStatus>>());
}
export async function addFavorite(movieId: number) {
  return unwrap(await authApi.post("favorites", { json: { movieId } }).json<ApiResponse<Favorite>>());
}
export async function deleteFavorite(movieId: number) {
  return unwrap(await authApi.delete(`favorites/${movieId}`).json<ApiResponse<null>>());
}
