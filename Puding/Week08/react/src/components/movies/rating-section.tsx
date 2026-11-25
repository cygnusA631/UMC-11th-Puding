import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { readMemberId, useAuthStore } from "../../stores/auth-store";
import { useMe } from "../../hooks/use-me";
import { privateQueries, ratingKey } from "../../api/query-options";
import { createRatingOptions, updateRatingOptions, deleteRatingOptions } from "../../api/mutation-options";
import { getMemberRequestError } from "../../api/api-client";
import type { Rating } from "../../api/ratings/rating-requests";
import { buttonStyle, inputStyle, secondaryButtonStyle } from "../../pages/auth/form-styles";

export function RatingSection({ movieId }: { movieId: number }) {
  const token = useAuthStore((s) => s.accessToken);
  const session = useAuthStore((s) => s.sessionId);
  const memberId = readMemberId(token);
  const me = useMe();
  const ratings = useQuery(privateQueries.ratings(session, memberId, Boolean(token) && me.isSuccess));
  const ownRating = ratings.data?.find((rating) => rating.movieId === movieId);
  return <section className="mx-auto w-full max-w-[1000px] px-5 py-10" aria-labelledby="rating-title">
    <h2 id="rating-title" className="mb-5 text-2xl font-bold">내 평점</h2>
    {!token ? <p className="text-sm text-[#68748b]"><Link to="/login" className="text-[#3861e9] underline">로그인</Link>하고 영화에 평점을 남겨 보세요.</p>
      : me.isLoading || ratings.isLoading ? <p role="status">내 평점을 불러오는 중이에요…</p>
      : !memberId ? <p role="alert">토큰에서 회원 번호를 확인할 수 없어요. 다시 로그인해 주세요.</p>
      : me.isError || ratings.isError ? <div role="alert"><p>{getMemberRequestError(me.error || ratings.error).message}</p><button className="mt-2 underline" onClick={() => { if (me.isError) void me.refetch(); else void ratings.refetch(); }}>평점 다시 조회</button></div>
      : ratings.isSuccess && <RatingEditor key={`${movieId}-${ownRating?.ratingId ?? "new"}-${ownRating?.updatedAt ?? ""}`} movieId={movieId} rating={ownRating} session={session} memberId={memberId} />}
  </section>;
}
function RatingEditor({ movieId, rating, session, memberId }: { movieId: number; rating?: Rating; session: string; memberId: number }) {
  const [score, setScore] = useState(rating?.score ?? 5);
  const [comment, setComment] = useState(rating?.comment ?? "");
  const client = useQueryClient();
  const locked = useRef(false);
  const refresh = async () => {
    if (useAuthStore.getState().sessionId === session) await client.invalidateQueries({ queryKey: ratingKey(session, memberId) });
  };
  const onError = async (error: unknown) => {
    if ([403, 404, 409].includes(getMemberRequestError(error).status ?? 0)) await refresh();
  };
  const create = useMutation({ ...createRatingOptions(), onSuccess: refresh, onError });
  const update = useMutation({ ...updateRatingOptions(), onSuccess: refresh, onError });
  const remove = useMutation({ ...deleteRatingOptions(), onSuccess: refresh, onError });
  const pending = create.isPending || update.isPending || remove.isPending;
  const error = create.error || update.error || remove.error;
  const valid = Number.isInteger(score) && score >= 1 && score <= 5 && comment.length <= 500;
  const settled = () => { locked.current = false; };
  const reset = () => { create.reset(); update.reset(); remove.reset(); };
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!valid || pending || locked.current) return;
    locked.current = true; reset();
    // PATCH omits comment => server clears it. Always include the current text.
    const input = { score, comment: comment.trim() };
    if (rating) update.mutate({ ratingId: rating.ratingId, ...input }, { onSettled: settled });
    else create.mutate({ movieId, ...input }, { onSettled: settled });
  }
  return <form onSubmit={submit} className="space-y-5 rounded-xl border border-[#e2e6ed] p-6" aria-busy={pending}>
    {rating ? <p role="status" className="text-sm text-[#3861e9]">저장된 내 평점: {rating.score}점 · {rating.comment || "후기 없음"}</p> : <p className="text-sm text-[#68748b]">아직 남긴 평점이 없어요.</p>}
    <div><label htmlFor="rating-score" className="mb-2 block text-sm font-semibold">별점</label><select id="rating-score" value={score} className={inputStyle} disabled={pending} onChange={(e) => { setScore(Number(e.target.value)); reset(); }}>{[1,2,3,4,5].map((n) => <option key={n} value={n}>{n}점 {"★".repeat(n)}</option>)}</select></div>
    <div><label htmlFor="rating-comment" className="mb-2 block text-sm font-semibold">한 줄 후기</label><textarea id="rating-comment" className={`${inputStyle} min-h-24 py-3`} value={comment} disabled={pending} maxLength={500} onChange={(e) => { setComment(e.target.value); reset(); }} /><p className="mt-1 text-right text-xs text-[#68748b]">{comment.length}/500자</p></div>
    {error && <p role="alert" className="text-sm text-red-700">{getMemberRequestError(error).message}</p>}
    <div className="flex flex-wrap gap-3"><button type="submit" disabled={!valid || pending} className={buttonStyle}>{pending ? "처리 중…" : rating ? "평점 수정" : "평점 등록"}</button>
      {rating && <button type="button" disabled={pending} className={secondaryButtonStyle} onClick={() => {
        if (locked.current || !window.confirm("내 평점을 삭제할까요?")) return;
        locked.current = true; reset(); remove.mutate(rating.ratingId, { onSettled: settled });
      }}>평점 삭제</button>}
    </div>
  </form>;
}
