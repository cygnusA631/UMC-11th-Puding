import { queryOptions } from "@tanstack/react-query";
import { getMe } from "./members/me";
import { getFavorites, getFavoriteStatus } from "./favorites/favorite-requests";
import { getRatings } from "./ratings/rating-requests";

export const memberKey = (session: string) => ["members", "me", session] as const;
export const favoriteKey = (session: string) => ["favorites", session] as const;
export const ratingKey = (session: string, memberId: number | null) => ["ratings", session, memberId] as const;
const privateOptions = { meta: { private: true }, retry: false as const, staleTime: 5 * 60 * 1000 };
export const privateQueries = {
  me: (session: string, enabled: boolean) => queryOptions({ ...privateOptions, queryKey: memberKey(session), queryFn: ({ signal }) => getMe(signal), enabled }),
  favorites: (session: string, enabled: boolean) => queryOptions({ ...privateOptions, queryKey: [...favoriteKey(session), "list"], queryFn: ({ signal }) => getFavorites(signal), enabled }),
  favoriteStatus: (session: string, movieId: number, enabled: boolean) => queryOptions({ ...privateOptions, queryKey: [...favoriteKey(session), "status", movieId], queryFn: ({ signal }) => getFavoriteStatus(movieId, signal), enabled }),
  ratings: (session: string, memberId: number | null, enabled: boolean) => queryOptions({ ...privateOptions, queryKey: ratingKey(session, memberId), queryFn: ({ signal }) => getRatings(memberId!, signal), enabled: enabled && memberId !== null }),
};
