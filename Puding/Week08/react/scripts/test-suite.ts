import assert from "node:assert/strict";
import { QueryClient, QueryObserver, MutationObserver } from "@tanstack/react-query";
import { signup, checkDuplicate } from "../src/api/members/member-requests";
import { login } from "../src/api/auth/login";
import { getMe, updateMe } from "../src/api/members/me";
import { getFavorites, getFavoriteStatus, addFavorite, deleteFavorite } from "../src/api/favorites/favorite-requests";
import { getRatings, createRating, updateRating, deleteRating } from "../src/api/ratings/rating-requests";
import { useAuthStore, readMemberId } from "../src/stores/auth-store";
import { getMemberRequestError, unwrap } from "../src/api/api-client";
import { privateQueries, memberKey, favoriteKey } from "../src/api/query-options";
import { loginOptions } from "../src/api/mutation-options";

export async function runTests() {
  const originalFetch = globalThis.fetch;
  const requests: { path: string; method: string; body?: unknown; authorization: string | null }[] = [];
  const checks: { name: string; passed: boolean }[] = [];
  const member = { email: "qa@example.com", nickname: "테스트회원", createdAt: "2026-11-16T00:00:00Z" };
  const rating = { ratingId: 12, movieId: 550, score: 4, comment: "좋아요", createdAt: member.createdAt, updatedAt: member.createdAt };
  const favorite = { favoriteId: 3, movieId: 550, createdAt: member.createdAt };
  const token = `e30.${btoa(JSON.stringify({ sub: "42" }))}.test-only`;
  const tokenB = `e30.${btoa(JSON.stringify({ sub: "43" }))}.test-only`;
  let failure: number | null = null;
  let delayed: { entered: () => void; resume: Promise<void> } | null = null;
  const wrap = (result: unknown) => ({ isSuccess: true, code: "COMMON200", message: "성공", result });
  globalThis.fetch = async (input: RequestInfo | URL) => {
    const req = input as Request;
    const path = new URL(req.url).pathname.replace(/^\/v8/, "");
    const body = req.method === "GET" || req.method === "DELETE" ? undefined : await req.clone().json();
    requests.push({ path, method: req.method, body, authorization: req.headers.get("Authorization") });
    if (delayed) { const wait = delayed; delayed = null; wait.entered(); await wait.resume; }
    if (failure) return new Response(JSON.stringify({ isSuccess: false, code: failure === 401 ? "AUTH401_4" : "COMMON500", message: "검증용 오류", result: null }), { status: failure, headers: { "content-type": "application/json" } });
    let result: unknown;
    if (path.startsWith("/members/email/") || path.startsWith("/members/nickname/")) result = { available: true };
    else if (path === "/auth/login") result = wrap({ accessToken: token, nickname: member.nickname });
    else if (path === "/members") result = wrap({ memberId: 42, ...member });
    else if (path === "/members/me") result = wrap(req.method === "PATCH" ? { ...member, nickname: body.nickname } : member);
    else if (path === "/members/42/ratings") result = [rating];
    else if (path === "/favorites/550") result = wrap(req.method === "DELETE" ? null : { isFavorite: true });
    else if (path === "/favorites") result = wrap(req.method === "GET" ? [favorite] : favorite);
    else if (path === "/ratings" || path === "/ratings/12") result = wrap(req.method === "DELETE" ? null : rating);
    else throw new Error(`Unexpected endpoint ${req.method} ${path}`);
    return new Response(JSON.stringify(result), { status: 200, headers: { "content-type": "application/json" } });
  };
  const check = async (name: string, fn: () => unknown | Promise<unknown>) => {
    await fn(); checks.push({ name, passed: true }); console.log(`PASS ${name}`);
  };
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  try {
    await check("회원가입 body와 중복 확인의 직접 응답", async () => {
      assert.equal((await checkDuplicate("email", "qa+1@example.com")).available, true);
      await signup({ email: member.email, nickname: member.nickname, password: "Synthetic!9" });
      assert.deepEqual(Object.keys(requests.at(-1)!.body as object).sort(), ["email", "nickname", "password"]);
      assert.equal(requests.at(-1)!.authorization, null);
      assert.equal(requests.at(-2)!.path, "/members/email/qa%2B1%40example.com");
    });
    await check("로그인 result와 JWT sub 조회용 추출", async () => {
      assert.equal((await login({ email: member.email, password: "Synthetic!9" })).accessToken, token);
      assert.equal(readMemberId(token), 42); assert.equal(readMemberId("invalid"), null);
      assert.equal(readMemberId(`a.${btoa('{"sub":-1}')}.b`), null);
    });
    useAuthStore.getState().setAccessToken(token);
    await check("내 정보 Bearer 헤더 및 닉네임만 수정", async () => {
      assert.deepEqual(await getMe(), member);
      assert.equal(requests.at(-1)!.authorization, `Bearer ${token}`);
      assert.equal((await updateMe({ nickname: "수정회원" })).nickname, "수정회원");
      assert.deepEqual(requests.at(-1)!.body, { nickname: "수정회원" });
    });
    await check("즐겨찾기 네 API와 movieId 삭제 경로", async () => {
      assert.deepEqual(await getFavorites(), [favorite]);
      assert.equal((await getFavoriteStatus(550)).isFavorite, true);
      assert.deepEqual(await addFavorite(550), favorite);
      assert.equal(await deleteFavorite(550), null);
      assert.equal(requests.at(-1)!.path, "/favorites/550");
    });
    await check("평점 배열 조회 및 등록 수정 삭제 계약", async () => {
      assert.deepEqual(await getRatings(42), [rating]);
      assert.equal((await createRating({ movieId: 550, score: 4, comment: "좋아요" })).ratingId, 12);
      await updateRating({ ratingId: 12, score: 5, comment: "후기 유지" });
      assert.deepEqual(requests.at(-1)!.body, { score: 5, comment: "후기 유지" });
      assert.equal(await deleteRating(12), null);
    });
    await check("같은 세션의 401은 토큰 제거, 자동 재시도 없음", async () => {
      failure = 401; const before = requests.length;
      await assert.rejects(getMe()); assert.equal(useAuthStore.getState().accessToken, null);
      assert.equal(requests.length - before, 1); failure = null;
    });
    await check("로그인 401은 공개 클라이언트에서 처리", async () => {
      useAuthStore.getState().setAccessToken(token); failure = 401;
      await assert.rejects(login({ email: member.email, password: "Wrong!9" }));
      assert.equal(useAuthStore.getState().accessToken, token); failure = null;
    });
    await check("이전 로그인 요청의 늦은 401이 새 로그인 해제하지 않음", async () => {
      let start!: () => void, resume!: () => void;
      const entered = new Promise<void>((r) => { start = r; });
      delayed = { entered: start, resume: new Promise<void>((r) => { resume = r; }) };
      failure = 401; const oldRequest = getMe(); await entered;
      useAuthStore.getState().setAccessToken(tokenB); resume();
      await assert.rejects(oldRequest); assert.equal(useAuthStore.getState().accessToken, tokenB); failure = null;
    });
    await check("이전 세션의 늦은 성공 응답도 캐시로 전달하지 않음", async () => {
      let start!: () => void, resume!: () => void;
      const entered = new Promise<void>((r) => { start = r; });
      delayed = { entered: start, resume: new Promise<void>((r) => { resume = r; }) };
      const oldRequest = updateMe({ nickname: "이전회원" }); await entered;
      useAuthStore.getState().setAccessToken(token); resume(); await assert.rejects(oldRequest);
    });
    await check("토큰 없음: 인증 요청 차단 및 disabled query 실제 로딩 아님", async () => {
      useAuthStore.getState().setAccessToken(null); const before = requests.length;
      await assert.rejects(getMe()); assert.equal(requests.length, before);
      const observer = new QueryObserver(client, privateQueries.me("logged-out", false));
      const stop = observer.subscribe(() => {});
      assert.equal(observer.getCurrentResult().isPending, true);
      assert.equal(observer.getCurrentResult().isLoading, false); stop();
    });
    useAuthStore.getState().setAccessToken(token);
    await check("setQueryData: 활성 내 정보 캐시 갱신, 추가 GET 0회", async () => {
      const options = privateQueries.me("compare", true);
      await client.fetchQuery(options);
      const observer = new QueryObserver(client, options); const stop = observer.subscribe(() => {});
      const before = requests.length;
      client.setQueryData(memberKey("compare"), { ...member, nickname: "즉시갱신" });
      assert.equal(observer.getCurrentResult().data?.nickname, "즉시갱신");
      assert.equal(requests.length, before); stop();
    });
    await check("invalidateQueries: 활성 즐겨찾기 재조회 GET 1회", async () => {
      const options = privateQueries.favorites("compare", true);
      await client.fetchQuery(options);
      const observer = new QueryObserver(client, options); const stop = observer.subscribe(() => {});
      const before = requests.length;
      await client.invalidateQueries({ queryKey: favoriteKey("compare") });
      assert.equal(requests.length - before, 1); stop();
    });
    await check("비활성 캐시 무효화는 즉시 요청 없이 다음 구독 때 조회", async () => {
      const options = privateQueries.favorites("inactive", true); await client.fetchQuery(options);
      const before = requests.length; await client.invalidateQueries({ queryKey: favoriteKey("inactive") });
      assert.equal(requests.length, before);
      assert.equal(client.getQueryState(options.queryKey)?.isInvalidated, true);
      const observer = new QueryObserver(client, options);
      let stop = () => {};
      await new Promise<void>((resolve) => { stop = observer.subscribe((r) => { if (r.isSuccess && !r.isFetching) resolve(); }); });
      assert.equal(requests.length - before, 1); stop();
    });
    await check("세션별 query key 분리 및 private 캐시만 제거", async () => {
      client.setQueryData(memberKey("A"), member);
      assert.equal(client.getQueryData(memberKey("B")), undefined);
      client.setQueryData(["movies", "detail", 550], { title: "공개 영화" });
      await client.fetchQuery(privateQueries.me("private", true));
      await client.cancelQueries({ predicate: (q) => q.meta?.private === true });
      client.removeQueries({ predicate: (q) => q.meta?.private === true });
      assert.equal(client.getQueryData(memberKey("private")), undefined);
      assert.ok(client.getQueryData(["movies", "detail", 550]));
    });
    await check("mutation 실패 상태에서 재시도 성공 상태로 복구", async () => {
      const mutation = new MutationObserver(client, loginOptions()); const stop = mutation.subscribe(() => {});
      failure = 500;
      await assert.rejects(mutation.mutate({ email: member.email, password: "Synthetic!9" }));
      assert.equal(mutation.getCurrentResult().isError, true);
      assert.equal(mutation.getCurrentResult().isPending, false);
      assert.equal(getMemberRequestError(mutation.getCurrentResult().error).status, 500);
      failure = null;
      await mutation.mutate({ email: member.email, password: "Synthetic!9" });
      assert.equal(mutation.getCurrentResult().isSuccess, true); stop();
    });
    await check("HTTP 200이어도 isSuccess false는 실패로 처리", () => {
      assert.throws(() => unwrap({ isSuccess: false, code: "FAIL", message: "실패", result: null }));
    });
    return { testedAt: new Date().toISOString(), mode: "in-process mock fetch + real TanStack Query observers", liveServerVerified: false, browserVerified: false, checks, requestCount: requests.length, credentialsRecorded: false };
  } finally { globalThis.fetch = originalFetch; client.clear(); }
}
