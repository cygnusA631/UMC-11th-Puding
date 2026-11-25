import { useNavigate } from "@tanstack/react-router";
import { useRef } from "react";
import { useFavorite } from "../../hooks/use-favorite";
import { getMemberRequestError } from "../../api/api-client";
import type { Movie } from "../../types/movie";
import { cn } from "../../utils/cn";

interface BookmarkButtonProps { movie: Pick<Movie, "id" | "title">; variant?: "card" | "default" | "detail"; className?: string }
export function BookmarkButton({ movie, variant = "default", className }: BookmarkButtonProps) {
  const { query, mutation, loggedIn } = useFavorite(movie.id);
  const navigate = useNavigate();
  const locked = useRef(false);
  const saved = query.data?.isFavorite ?? false;
  const pending = mutation.isPending || (loggedIn && query.isLoading);
  const label = saved ? "즐겨찾기 해제" : "즐겨찾기 추가";
  const error = mutation.error || query.error;
  return <span className={cn("inline-flex flex-col gap-1", variant === "card" && "absolute right-2.5 top-2.5", className)}>
    <button type="button" disabled={pending} aria-pressed={saved} aria-label={`${movie.title} ${label}`} className={cn("inline-flex min-h-10 items-center justify-center gap-2 rounded-md border px-3 py-2 text-sm font-semibold disabled:opacity-50", saved ? "border-[#3861e9] bg-[#3861e9] text-white" : "border-[#d5d9e2] bg-white text-[#3861e9]")} onClick={() => {
      if (!loggedIn) { void navigate({ to: "/login" }); return; }
      if (query.isError) { void query.refetch(); return; }
      if (!query.data || pending || locked.current) return;
      locked.current = true;
      mutation.mutate({ movieId: movie.id, remove: saved }, { onSettled: () => { locked.current = false; } });
    }}>
      <img className={cn("h-5 w-5", saved && "brightness-0 invert")} src={saved ? "/icons/bookmark.svg" : "/icons/bookmark-outline.svg"} alt="" />
      {variant !== "card" && <span>{pending ? "확인 중…" : query.isError ? "다시 조회" : label}</span>}
    </button>
    {error && <span role="alert" className="max-w-64 rounded bg-white p-2 text-xs text-red-700">{getMemberRequestError(error).message}</span>}
  </span>;
}
