import assert from "node:assert/strict";
import { mkdtemp, readdir, readFile, writeFile, mkdir, symlink, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { stripTypeScriptTypes } from "node:module";
import { createMockTmdbServer } from "../tests/tmdb-mock-server.mjs";

const root = path.resolve(import.meta.dirname, "..");
const temporary = await mkdtemp(path.join(tmpdir(), "umc-week05-tmdb-tests-"));
const { server, requests } = createMockTmdbServer();
const checks = [];

async function compile(relative) {
  const sourcePath = path.join(root, relative);
  const stat = await import("node:fs/promises").then(fs => fs.stat(sourcePath));
  if (stat.isDirectory()) {
    for (const entry of await readdir(sourcePath)) await compile(path.join(relative, entry));
    return;
  }
  if (!relative.endsWith(".ts")) return;
  const source = (await readFile(sourcePath, "utf8")).replaceAll("import.meta.env", "globalThis.__TMDB_TEST_ENV");
  const output = stripTypeScriptTypes(source, {mode:"transform"})
    .replace(/(from\s*["'])(\.{1,2}\/[^"']+)(["'])/g, (_, prefix, specifier, quote) => `${prefix}${specifier.endsWith(".js") ? specifier : `${specifier}.js`}${quote}`);
  const destination = path.join(temporary, relative.replace(/\.ts$/, ".js"));
  await mkdir(path.dirname(destination), {recursive:true});
  await writeFile(destination, output);
}

async function check(name, execute) {
  await execute();
  checks.push({name,passed:true});
  console.log(`PASS ${name}`);
}

try {
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${server.address().port}/3`;
  globalThis.__TMDB_TEST_ENV = {VITE_TMDB_API_BASE_URL:base,VITE_TMDB_ACCESS_TOKEN:"mock-test-token"};
  await writeFile(path.join(temporary, "package.json"), '{"type":"module"}');
  await symlink(path.join(root, "node_modules"), path.join(temporary, "node_modules"), "dir");
  for (const relative of ["src/config", "src/api/tmdb-client.ts", "src/api/movies", "src/utils/movies"]) await compile(relative);
  const load = relative => import(pathToFileURL(path.join(temporary, relative)).href);
  const config = await load("src/config/env.js");
  const {getMoviesWithFetch} = await load("src/api/movies/get-movies-with-fetch.js");
  const {getMovies} = await load("src/api/movies/get-movies.js");
  const {searchMovies} = await load("src/api/movies/search-movies.js");
  const {getMovieDetail} = await load("src/api/movies/get-movie-detail.js");
  const {getMovieDetailErrorMessage} = await load("src/utils/movies/get-movie-detail-error-message.js");
  const {getMovieErrorMessage} = await load("src/utils/movies/get-movie-error-message.js");
  const images = await load("src/utils/movies/tmdb-image.js");

  await check("Missing token rejects before sending a request", async () => {
    config.env.tmdbAccessToken = "";
    const before = requests.length;
    await assert.rejects(getMovies(), error => error.name === "TmdbConfigError");
    assert.equal(requests.length, before);
    config.env.tmdbAccessToken = "mock-test-token";
  });
  await check("Pure fetch popular request includes query and Bearer header", async () => {
    const result = await getMoviesWithFetch(2);
    assert.equal(result.page, 2); assert.equal(result.results[0].id, 680);
    assert.deepEqual(requests.at(-1), {method:"GET",pathname:"/3/movie/popular",query:{language:"ko-KR",page:"2"},hasBearer:true});
  });
  await check("ky popular response uses results and page metadata", async () => {
    const result = await getMovies({page:1});
    assert.deepEqual(result.results.map(movie => movie.id), [550,155]);
    assert.equal(result.total_pages,2);
  });
  await check("Search preserves Korean and reserved characters in the query", async () => {
    await searchMovies({query:"한글 & 영화",page:1});
    assert.equal(requests.at(-1).query.query, "한글 & 영화");
    assert.equal(requests.at(-1).query.include_adult, "false");
  });
  await check("Empty search result is a successful empty results array", async () => {
    const result = await searchMovies({query:"__empty__"});
    assert.deepEqual(result.results,[]);
  });
  await check("Detail handles nullable images and runtime", async () => {
    const result = await getMovieDetail(155);
    assert.equal(result.id,155); assert.equal(result.poster_path,null); assert.equal(result.runtime,null);
    assert.equal(images.getTmdbPosterUrl(result.poster_path),null);
    assert.equal(images.getTmdbBackdropUrl(null),null);
  });
  await check("Detail 404 is distinguished from other request failures", async () => {
    await assert.rejects(getMovieDetail(999), error => getMovieDetailErrorMessage(error) === "영화를 찾을 수 없어요.");
  });
  await check("Pure fetch HTTP 401 rejects through response.ok handling", async () => {
    config.env.tmdbAccessToken = "invalid-mock-token";
    await assert.rejects(getMoviesWithFetch(), error => getMovieErrorMessage(error).includes("인증"));
    config.env.tmdbAccessToken = "mock-test-token";
  });
  await check("Invalid movie ID is rejected without an HTTP request", async () => {
    const before = requests.length;
    await assert.rejects(getMovieDetail(0), RangeError);
    assert.equal(requests.length,before);
  });
  await check("AbortSignal cancels a pending ky request", async () => {
    const controller = new AbortController();
    const pending = searchMovies({query:"slow",signal:controller.signal});
    setTimeout(() => controller.abort(),20);
    await assert.rejects(pending,error => error.name === "AbortError");
  });
  await writeFile(path.join(root, "../results/tmdb-mock-verification.json"), JSON.stringify({dataSource:"local mock fixtures, NOT live TMDB",checks},null,2)+"\n");
  console.log(`Verified ${checks.length} TMDB API checks against a local mock server.`);
} finally {
  server.closeAllConnections();
  await new Promise(resolve => server.close(resolve));
  await rm(temporary,{recursive:true,force:true});
}
