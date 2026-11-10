import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium, expect } from "@playwright/test";

const base = process.env.APP_BASE_URL || "http://127.0.0.1:5177";
const api = process.env.MEMBER_BASE_URL || "http://127.0.0.1:8080";
const uiOnly = process.argv.includes("--ui-only");
const unavailableBackend = process.argv.includes("--unavailable-backend");
const qaScreenshots = process.argv.includes("--qa-screenshots");
const runId = String(Date.now()).slice(-8);
const account = (prefix) => ({ email: `week7-${prefix}${runId}@example.com`, nickname: `${prefix}${runId}` });
const password = "Week7!Test9";
const checks = [];
const requests = [];
const errors = [];
const failures = [];
const createdMembers = [];
let failure;
let backendPreflight = null;
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || "chrome", headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 1100 } });
const page = await context.newPage();
page.on("pageerror", (error) => errors.push(error.message));
page.on("request", (request) => {
  const url = new URL(request.url());
  if (!url.pathname.startsWith("/api/")) return;
  const entry = { method: request.method(), pathname: url.pathname, status: null };
  if (request.method() === "POST") {
    const body = request.postDataJSON();
    entry.bodyKeys = Object.keys(body).sort();
    assert.deepEqual(entry.bodyKeys, ["email", "nickname", "password"]);
    entry.email = body.email;
    entry.nickname = body.nickname;
    assert.equal("passwordConfirm" in body, false);
  }
  request.week7Entry = entry;
  requests.push(entry);
});
page.on("response", (response) => {
  if (response.request().week7Entry) response.request().week7Entry.status = response.status();
});
page.on("requestfailed", (request) => {
  if (!request.week7Entry) return;
  request.week7Entry.failure = request.failure()?.errorText;
  failures.push({ pathname: request.week7Entry.pathname, error: request.failure()?.errorText });
});
const check = async (name, run) => {
  const evidence = await run();
  checks.push({ name, passed: true, ...(evidence ? { evidence } : {}) });
  console.log(`PASS ${name}`);
};
const field = (name) => page.getByLabel(name, { exact: true });
const signupButton = () => page.getByRole("button", { name: "가입하기", exact: true });
async function fillSignup(values) {
  await field("이메일").fill(values.email);
  await field("닉네임").fill(values.nickname);
  await field("비밀번호").fill(password);
  await field("비밀번호 확인").fill(password);
}
async function checkBoth() {
  await page.getByRole("button", { name: "이메일 중복 확인", exact: true }).click();
  await expect(page.getByText("사용할 수 있는 이메일이에요.", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "닉네임 중복 확인", exact: true }).click();
  await expect(page.getByText("사용할 수 있는 닉네임이에요.", { exact: true })).toBeVisible();
  await expect(signupButton()).toBeEnabled();
}
async function registerDirect(values) {
  const response = await fetch(`${api}/members`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ ...values, password }),
  });
  assert.equal(response.status, 201);
  const body = await response.json();
  assert.equal(body.isSuccess, true);
  assert.equal("password" in body.result, false);
  createdMembers.push({ ...values, memberId: body.result.memberId, source: "real API conflict setup" });
}

try {
  if (!uiOnly && !unavailableBackend) {
    await check("실제 회원 API 사전 확인: 중복 확인 응답과 연결 상태", async () => {
      const url = `${api}/members/email/${encodeURIComponent(`week7-health-${runId}@example.com`)}`;
      backendPreflight = { checkedAt: new Date().toISOString(), url, success: false };
      try {
        const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
        backendPreflight.status = response.status;
        assert.equal(response.status, 200, "Member backend must respond with HTTP 200 before full browser verification");
        const body = await response.json();
        assert.equal(typeof body.available, "boolean", "Member backend must return a boolean available field");
        backendPreflight.success = true;
        backendPreflight.availableIsBoolean = true;
      } catch (error) {
        backendPreflight.error = error.message;
        throw error;
      }
      return backendPreflight;
    });
  }
  await check("로그인 화면: 제어 입력과 마스킹, 실제 인증 요청 없음", async () => {
    await page.goto(`${base}/login`);
    await expect(page.getByRole("heading", { name: "로그인", exact: true })).toBeVisible();
    await field("이메일").fill("screen@example.com");
    await field("비밀번호").fill(password);
    await expect(field("이메일")).toHaveValue("screen@example.com");
    await expect(field("비밀번호")).toHaveAttribute("type", "password");
    const before = requests.length;
    await page.getByRole("button", { name: "로그인", exact: true }).click();
    await expect(page.getByRole("status")).toContainText("API");
    assert.equal(requests.length, before);
    return { apiRequests: 0, passwordMasked: true };
  });
  await check("내 정보: 수정 취소, 저장값 반영과 같은 탭 새로고침 유지", async () => {
    await page.goto(`${base}/my`);
    await expect(page.getByRole("heading", { name: "내 정보", exact: true })).toBeVisible();
    await page.getByRole("link", { name: "정보 수정", exact: true }).click();
    await expect(page).toHaveURL(`${base}/my/edit`);
    const originalNickname = await field("닉네임").inputValue();
    await field("닉네임").fill("취소확인");
    await page.getByRole("link", { name: "취소", exact: true }).click();
    await expect(page.getByText(originalNickname, { exact: true })).toBeVisible();
    await page.getByRole("link", { name: "정보 수정", exact: true }).click();
    await field("닉네임").fill("푸딩7주차");
    await field("이메일").fill("profile-week7@example.com");
    await field("자기소개").fill("입력값이 조회 화면에 반영되는지 확인했어요.");
    const before = requests.length;
    await page.getByRole("button", { name: "저장하기", exact: true }).click();
    await expect(page).toHaveURL(`${base}/my`);
    await expect(page.getByText("푸딩7주차", { exact: true })).toBeVisible();
    await expect(page.getByText("입력값이 조회 화면에 반영되는지 확인했어요.", { exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByText("푸딩7주차", { exact: true })).toBeVisible();
    assert.equal(requests.length, before);
    return { persistedAcrossReload: true, apiRequests: 0, storage: "same-tab sessionStorage UI data" };
  });
  await check("회원가입 형식 검증: 오류 표시와 제출 차단", async () => {
    await page.goto(`${base}/signup`);
    await expect(signupButton()).toBeDisabled();
    await field("이메일").fill("invalid");
    await field("닉네임").fill("a");
    await field("비밀번호").fill("weak");
    await field("비밀번호 확인").fill("different");
    for (const label of ["이메일", "닉네임", "비밀번호", "비밀번호 확인"]) {
      await expect(field(label)).toHaveAttribute("aria-invalid", "true");
    }
    await expect(signupButton()).toBeDisabled();
  });
  if (!uiOnly && !unavailableBackend) {
  const successAccount = account("s");
  await check("중복 확인: 늦은 응답 무시 및 입력 수정 시 확인 결과 초기화", async () => {
    await fillSignup(successAccount);
    let release;
    const gate = new Promise((resolve) => { release = resolve; });
    await page.route("**/api/members/email/**", async (route) => { await gate; await route.continue(); });
    const sent = page.waitForRequest((request) => request.url().includes("/members/email/"));
    await page.getByRole("button", { name: "이메일 중복 확인", exact: true }).click();
    await sent;
    await expect(page.getByRole("button", { name: "이메일 중복 확인", exact: true })).toBeDisabled();
    const received = page.waitForResponse((response) => response.url().includes("/members/email/"));
    await field("이메일").fill(`changed-${successAccount.email}`);
    release();
    const staleResponse = await received;
    assert.equal(staleResponse.status(), 200);
    assert.equal((await staleResponse.json()).available, true);
    await staleResponse.finished();
    await page.waitForTimeout(100);
    await page.unroute("**/api/members/email/**");
    await expect(page.getByText("사용할 수 있는 이메일이에요.", { exact: true })).toHaveCount(0);
    await expect(field("이메일")).toHaveValue(`changed-${successAccount.email}`);
    await expect(signupButton()).toBeDisabled();
    await field("이메일").fill(successAccount.email);
    await checkBoth();
    await field("닉네임").fill(`x${runId}`);
    await expect(page.getByText("사용할 수 있는 닉네임이에요.", { exact: true })).toHaveCount(0);
    await expect(signupButton()).toBeDisabled();
    await field("닉네임").fill(successAccount.nickname);
    await page.getByRole("button", { name: "닉네임 중복 확인", exact: true }).click();
    await expect(signupButton()).toBeEnabled();
    return { realRequestDelayedAtBrowser: true, staleResultApplied: false };
  });
  await check("실제 회원가입 201: 요청 중 잠금, 중복 제출 차단, 비밀번호 확인 제외", async () => {
    let release;
    const gate = new Promise((resolve) => { release = resolve; });
    await page.route("**/api/members", async (route) => { await gate; await route.continue(); });
    const before = requests.filter((request) => request.method === "POST").length;
    const sent = page.waitForRequest((request) => request.method() === "POST" && request.url().endsWith("/api/members"));
    await signupButton().click();
    await sent;
    await expect(page.getByRole("button", { name: "가입 중…", exact: true })).toBeDisabled();
    await expect(field("이메일")).toBeDisabled();
    await page.locator("form").evaluate((form) => form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
    const received = page.waitForResponse((response) => response.request().method() === "POST" && response.url().endsWith("/api/members"));
    release();
    const response = await received;
    assert.equal(response.status(), 201);
    const body = await response.json();
    assert.equal(body.isSuccess, true);
    assert.equal("password" in body.result, false);
    createdMembers.push({ ...successAccount, memberId: body.result.memberId, source: "real browser signup" });
    await expect(page.getByRole("status")).toContainText("회원가입이 완료됐어요.");
    await page.unroute("**/api/members");
    assert.equal(requests.filter((request) => request.method === "POST").length - before, 1);
    return { status: response.status(), postCount: 1, bodyKeys: ["email", "nickname", "password"], responseHasPassword: false };
  });
  await check("이미 등록된 이메일·닉네임의 available:false와 제출 차단", async () => {
    await page.goto(`${base}/signup`);
    await fillSignup(successAccount);
    await page.getByRole("button", { name: "이메일 중복 확인", exact: true }).click();
    await expect(page.getByRole("alert")).toContainText("이미 사용 중인 이메일");
    await page.getByRole("button", { name: "닉네임 중복 확인", exact: true }).click();
    await expect(page.getByText("이미 사용 중인 닉네임이에요.", { exact: true })).toBeVisible();
    await expect(signupButton()).toBeDisabled();
  });
  await check("실제 409 충돌 후 입력 유지, 새 값 확인과 재시도로 201 복구", async () => {
    const raceAccount = account("r");
    await fillSignup(raceAccount);
    await checkBoth();
    await registerDirect(raceAccount);
    const received = page.waitForResponse((response) => response.request().method() === "POST" && response.url().endsWith("/api/members"));
    await signupButton().click();
    const response = await received;
    assert.equal(response.status(), 409);
    const body = await response.json();
    await expect(page.getByRole("alert").first()).toBeVisible();
    await expect(field("이메일")).toHaveValue(raceAccount.email);
    await expect(field("비밀번호")).toHaveValue(password);
    await expect(field("이메일")).toBeEnabled();
    const retryAccount = account("t");
    await fillSignup(retryAccount);
    await checkBoth();
    const retryResponse = page.waitForResponse((result) => result.request().method() === "POST" && result.url().endsWith("/api/members"));
    await signupButton().click();
    const success = await retryResponse;
    assert.equal(success.status(), 201);
    const successBody = await success.json();
    createdMembers.push({ ...retryAccount, memberId: successBody.result.memberId, source: "browser retry after conflict" });
    await expect(page.getByRole("status")).toContainText("회원가입이 완료됐어요.");
    return { conflictStatus: 409, code: body.code, message: body.message, retryStatus: 201, retainedInputs: true };
  });
  await check("오프라인 중복 확인 실패 안내와 온라인 재시도 복구", async () => {
    await page.goto(`${base}/signup`);
    await fillSignup(account("o"));
    await context.setOffline(true);
    await page.getByRole("button", { name: "이메일 중복 확인", exact: true }).click();
    await expect(page.getByRole("alert")).toContainText("서버에 연결하지 못했어요.");
    await expect(signupButton()).toBeDisabled();
    await expect(field("이메일")).toHaveValue(account("o").email);
    await context.setOffline(false);
    await page.getByRole("button", { name: "이메일 중복 확인", exact: true }).click();
    await expect(page.getByText("사용할 수 있는 이메일이에요.", { exact: true })).toBeVisible();
    return { fault: "Chrome context offline; no fake response", retryRecovered: true };
  });
  }
  if (unavailableBackend) {
    await check("회원 서버 연결 실패: 실제 프록시 오류 안내, 입력 유지와 재시도 버튼 복구", async () => {
      await page.goto(`${base}/signup`);
      const values = account("u");
      await fillSignup(values);
      const received = page.waitForResponse((response) => response.url().includes("/api/members/email/"));
      await page.getByRole("button", { name: "이메일 중복 확인", exact: true }).click();
      const response = await received;
      const status = response.status();
      assert.ok([500, 502, 503].includes(status), `Expected a proxy failure status, received ${status}`);
      await expect(page.getByRole("alert")).toHaveText(`요청에 실패했어요. (HTTP ${status})`);
      await expect(field("이메일")).toHaveValue(values.email);
      await expect(field("비밀번호")).toHaveValue(password);
      await expect(page.getByRole("button", { name: "이메일 중복 확인", exact: true })).toBeEnabled();
      await expect(signupButton()).toBeDisabled();
      const retried = page.waitForResponse((result) => result.url().includes("/api/members/email/"));
      await page.getByRole("button", { name: "이메일 중복 확인", exact: true }).click();
      const retryStatus = (await retried).status();
      assert.ok([500, 502, 503].includes(retryStatus), `Expected a proxy failure on retry, received ${retryStatus}`);
      await expect(page.getByRole("alert")).toHaveText(`요청에 실패했어요. (HTTP ${retryStatus})`);
      await expect(page.getByRole("button", { name: "이메일 중복 확인", exact: true })).toBeEnabled();
      return { status, retryStatus, source: "Actual Vite proxy response; no simulated response supplied", retainedInputs: true, retryButtonRestored: true, successfulRecovery: "not verified; both requests failed at the proxy" };
    });
  }
  await check("390px 모바일에서 로그인·회원가입·내 정보 화면 가로 넘침 없음", async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    for (const pathname of ["/login", "/signup", "/my", "/my/edit"]) {
      await page.goto(`${base}${pathname}`);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, pathname);
    }
  });
  if (qaScreenshots) {
    await page.screenshot({ path: "/private/tmp/week07-qa-profile-mobile.png", fullPage: true });
    await page.setViewportSize({ width: 1440, height: 1100 });
    await page.goto(`${base}/signup`);
    await page.screenshot({ path: "/private/tmp/week07-qa-signup.png", fullPage: true });
    await page.goto(`${base}/login`);
    await page.screenshot({ path: "/private/tmp/week07-qa-login.png", fullPage: true });
  }
  assert.deepEqual(errors, []);
  checks.push({ name: "브라우저 미처리 런타임 오류 없음", passed: true });
} catch (error) {
  failure = error;
  throw error;
} finally {
  await context.setOffline(false).catch(() => {});
  await browser.close();
  await mkdir(new URL("../../results/", import.meta.url), { recursive: true });
  await writeFile(new URL(`../../results/week07-${uiOnly ? "ui-" : unavailableBackend ? "unavailable-backend-" : ""}browser-verification.json`, import.meta.url), JSON.stringify({
    verifiedAt: new Date().toISOString(), timezone: "Asia/Seoul", success: !failure,
    dataSource: uiOnly ? "Local frontend UI only; no backend result claimed" : unavailableBackend ? "Actual Vite proxy failure responses; observed HTTP statuses recorded per request; no membership success claimed" : backendPreflight?.success ? "Actual member API; read-only availability preflight passed; no simulated API responses. Database internals are not asserted by this browser report." : "Member API preflight did not succeed; full backend verification not established",
    backendPreflight, checks, errors, requests, expectedNetworkFailures: failures, createdMembers,
    ...(failure ? { failure: failure.message } : {}),
    notes: ["Passwords and auth tokens are not saved in this report.", "Delay tests pause then continue the real browser request.", "Login and profile are UI-only mission scope; no authentication is claimed.", "No submission screenshots were captured."],
  }, null, 2) + "\n");
}
