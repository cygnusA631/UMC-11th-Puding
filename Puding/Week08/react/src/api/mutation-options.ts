import { mutationOptions } from "@tanstack/react-query";
import { signup } from "./members/member-requests";
import { login } from "./auth/login";
import { updateMe } from "./members/me";
import { addFavorite, deleteFavorite } from "./favorites/favorite-requests";
import { createRating, updateRating, deleteRating } from "./ratings/rating-requests";

export const signupOptions = () => mutationOptions({ mutationKey: ["signup"], mutationFn: signup, retry: false, gcTime: 0 });
export const loginOptions = () => mutationOptions({ mutationKey: ["login"], mutationFn: login, retry: false, gcTime: 0 });
export const updateMeOptions = () => mutationOptions({ mutationKey: ["update-me"], mutationFn: updateMe, retry: false });
export const favoriteOptions = () => mutationOptions({ mutationKey: ["favorite"], mutationFn: async ({ movieId, remove }: { movieId: number; remove: boolean }) => {
  if (remove) await deleteFavorite(movieId); else await addFavorite(movieId);
  return { isFavorite: !remove };
}, retry: false });
export const createRatingOptions = () => mutationOptions({ mutationKey: ["create-rating"], mutationFn: createRating, retry: false });
export const updateRatingOptions = () => mutationOptions({ mutationKey: ["update-rating"], mutationFn: updateRating, retry: false });
export const deleteRatingOptions = () => mutationOptions({ mutationKey: ["delete-rating"], mutationFn: deleteRating, retry: false });
