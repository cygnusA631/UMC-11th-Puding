import http from "node:http";

export const fixtureMovie = (id = 550, title = "자동 검증용 영화 A") => ({
  id, title, original_title: `Fixture ${id}`,
  overview: "실제 TMDB 응답이 아닌 자동 검증용 데이터입니다.",
  poster_path: null, backdrop_path: null, release_date: "2026-01-01",
  vote_average: 7.8, vote_count: 100, genre_ids: [28],
});

export function createMockTmdbServer() {
  const requests = [];
  const server = http.createServer(async (request, response) => {
    const url = new URL(request.url ?? "/", "http://localhost");
    response.setHeader("Access-Control-Allow-Origin", "*");
    response.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type");
    response.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
    response.setHeader("Content-Type", "application/json; charset=utf-8");
    if (request.method === "OPTIONS") { response.writeHead(204); response.end(); return; }
    // Record request shape for tests; never persist Authorization values.
    requests.push({ method: request.method, pathname: url.pathname, query: Object.fromEntries(url.searchParams), hasBearer: request.headers.authorization?.startsWith("Bearer ") ?? false });
    const send = (status, body) => { response.writeHead(status); response.end(JSON.stringify(body)); };
    if (request.headers.authorization !== "Bearer mock-test-token") {
      send(401, { status_code: 7, status_message: "Mock: invalid test token" }); return;
    }
    if (url.pathname === "/3/movie/popular" || url.pathname === "/3/search/movie") {
      const page = Number(url.searchParams.get("page") ?? "1");
      if (!Number.isInteger(page) || page < 1 || page > 500) { send(400, {status_message:"Invalid page"}); return; }
      const query = url.searchParams.get("query") ?? "";
      if (query === "slow") await new Promise(resolve => setTimeout(resolve, 900));
      const results = query === "__empty__" ? [] : page === 2
        ? [fixtureMovie(680, "자동 검증용 영화 C")]
        : [fixtureMovie(550), fixtureMovie(155, "자동 검증용 영화 B")];
      send(200, {page, results, total_pages: results.length ? 2 : 0, total_results: results.length ? 3 : 0}); return;
    }
    const detail = url.pathname.match(/^\/3\/movie\/(\d+)$/);
    if (detail && [550, 155, 680].includes(Number(detail[1]))) {
      const id = Number(detail[1]);
      send(200, {...fixtureMovie(id), genres:[{id:28,name:"액션"}], runtime: id === 155 ? null : 125, tagline:"자동 검증용 상세 정보"}); return;
    }
    send(404, {status_code:34, status_message:"Mock: resource not found"});
  });
  return {server, requests};
}

if (process.argv[1] && import.meta.url === new URL(process.argv[1], "file:").href) {
  const {server} = createMockTmdbServer();
  server.listen(Number(process.env.MOCK_PORT ?? 18081), "127.0.0.1", () => {
    console.log("TMDB MOCK server (fixtures, not live TMDB): http://localhost:18081/3");
  });
}
