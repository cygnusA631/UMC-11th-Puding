import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMe } from "../../hooks/use-me";
import { useAuthStore } from "../../stores/auth-store";
import { privateQueries } from "../../api/query-options";
import { movieQueries } from "../../api/movies/movie-query-options";
import { getMemberRequestError } from "../../api/api-client";
import { BookmarkButton } from "../../components/movies/bookmark-button";
import { toMovieDetail } from "../../utils/movies/movie-adapter";

function FavoriteCard({ movieId }: { movieId: number }) {
  const query = useQuery(movieQueries.detail(movieId));
  const movie = query.data ? toMovieDetail(query.data) : null;
  const title = movie?.title ?? `영화 #${movieId}`;
  return <li className="flex items-center gap-4 rounded-xl border border-[#e2e6ed] p-4">
    {movie?.posterPath && <img src={movie.posterPath} alt="" className="h-24 w-16 rounded object-cover" />}
    <div className="min-w-0 flex-1"><Link to="/movies/$movieId" params={{ movieId: String(movieId) }} className="font-semibold hover:underline">{title}</Link>
      {query.isError && <p className="mt-1 text-xs text-[#68748b]">영화 정보를 불러오지 못했어요. 즐겨찾기 기록은 유지돼요.</p>}
    </div><BookmarkButton movie={{ id: movieId, title }} />
  </li>;
}

export function ProfilePage() {
  const me = useMe();
  const token = useAuthStore((s) => s.accessToken);
  const session = useAuthStore((s) => s.sessionId);
  const favorites = useQuery(privateQueries.favorites(session, Boolean(token)));
  if (!me.data) return null;
  return <main className="mx-auto w-full max-w-[880px] flex-1 px-5 py-12">
    <div className="mb-8 flex items-center justify-between"><h1 className="text-3xl font-bold">마이페이지</h1><Link to="/my/edit" className="text-sm font-semibold text-[#3861e9]">내 정보 수정 →</Link></div>
    <section className="rounded-2xl border border-[#e2e6ed] p-7" aria-label="내 정보">
      <h2 className="text-2xl font-bold">{me.data.nickname}</h2><p className="mt-3 break-all text-[#68748b]">{me.data.email}</p><p className="mt-3 text-xs text-[#68748b]">가입일 {new Date(me.data.createdAt).toLocaleDateString("ko-KR")}</p>
    </section>
    <section className="mt-10" aria-labelledby="favorites-title"><h2 id="favorites-title" className="mb-5 text-xl font-bold">내 즐겨찾기</h2>
      {favorites.isLoading && <p role="status">즐겨찾기를 불러오는 중이에요…</p>}
      {favorites.isError && <div role="alert"><p>{getMemberRequestError(favorites.error).message}</p><button className="mt-2 underline" onClick={() => void favorites.refetch()}>즐겨찾기 다시 조회</button></div>}
      {favorites.isSuccess && (favorites.data.length ? <ul className="space-y-3">{favorites.data.map((f) => <FavoriteCard key={f.favoriteId} movieId={f.movieId} />)}</ul> : <p className="rounded-xl bg-[#f3f5fb] p-6 text-sm text-[#68748b]">즐겨찾기한 영화가 없어요. 영화 상세에서 마음에 드는 영화를 추가해 보세요.</p>)}
    </section>
  </main>;
}
