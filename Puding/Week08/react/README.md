# UMCine Week08

## 실행

```sh
cd /Users/moongawon/MY_Work/Puding/Week08/react
pnpm install --frozen-lockfile
pnpm dev
```

현재 작업 환경에는 Week07의 의존성을 복사해 두었다. 패키지 매니저 실행이 어려우면 다음 명령을 사용할 수 있다.

```sh
node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5178
```

- 회원가입: http://127.0.0.1:5178/signup
- 로그인: http://127.0.0.1:5178/login
- 마이페이지: http://127.0.0.1:5178/my
- 내 정보 수정: http://127.0.0.1:5178/my/edit
- 영화 상세: http://127.0.0.1:5178/movies/550

기본 회원 API는 https://workbook.devnoco.com/v8/ 이다. [8주차 OpenAPI](https://workbook.devnoco.com/docs/v8-json)를 기준으로 구현했다. 이전 7주차 로컬 서버에는 즐겨찾기 API가 없으므로 그대로 연결하면 해당 기능을 사용할 수 없다.

`.env.local`에서 `VITE_API_BASE_URL`을 변경할 수 있다. 브라우저의 교차 출처 요청을 피하려면 `VITE_API_BASE_URL=/api`로 지정하면 Vite 개발 서버가 참조 서버의 /v8로 프록시한다. 기본 설정은 브라우저가 HTTPS 참조 서버에 직접 요청한다. 사용자 서버를 연결할 때는 `API_PROXY_TARGET`을 그 서버 주소로 변경한다. 배포에서 /api를 사용할 경우 역방향 프록시가 필요하다.

영화 정보는 TMDB API를 사용한다. `.env.example`을 참고해 본인의 `VITE_TMDB_ACCESS_TOKEN`을 설정한다. TMDB 요청 실패 시 영화 정보 오류를 표시하며, 유효한 영화 번호가 있다면 즐겨찾기·평점 영역은 별도로 표시한다. 빈 영화 제목을 임의의 성공 데이터로 대체하지 않는다.

## 상태와 API

- 폼 입력: useState. 요청 상태: useMutation. 토큰: Zustand persist. 회원 정보·즐겨찾기·평점: query 캐시.
- authApi: 최신 토큰을 요청 직전에 Bearer 헤더에 추가. 현재 세션의 401은 토큰 제거. 이전 세션의 늦은 응답은 거부.
- 세션 교체: private query를 취소·삭제하고 router를 무효화한다. query key에 비밀이 아닌 임시 sessionId를 포함한다.
- 내 정보: 같은 query를 헤더·마이페이지·수정 페이지에서 사용. 닉네임만 PATCH로 전송하고 성공 응답을 setQueryData로 반영.
- 즐겨찾기: 목록과 영화별 여부를 서버로 조회. 변경 후 해당 세션의 query key를 무효화한다. DELETE 경로 값은 movieId다.
- 평점: GET /members/{memberId}/ratings는 공통 응답이 아닌 배열이다. JWT sub는 조회 URL 구성에만 사용한다. 인증·인가 검증은 서버 책임이다.
- 평점 쓰기: score 1~5 정수, comment 500자 이하. PATCH 때 현재 comment도 포함해 생략에 따른 내용 소실을 방지한다.
- 빠른 중복 제출은 isPending과 ref로 차단한다. 실패 시 입력을 유지하고 다시 제출할 수 있다. ky 및 mutation 자동 재시도는 비활성화했다.
- 로그아웃은 로컬 토큰 제거이며 별도 서버 로그아웃 API는 제공되지 않는다.

## 라우트

`(authenticated)` 그룹 안의 `_auth.tsx`가 beforeLoad와 Outlet을 담당한다. `my.tsx`와 `my_.edit.tsx`는 그 layout을 공유하며 URL은 /my, /my/edit다. 수정 화면은 마이페이지 컴포넌트의 자식으로 중첩하지 않는다.

`routeTree.gen.ts`는 자동 생성된다. 라우트 파일을 바꾸면 Vite를 실행하거나 빌드해 생성한 뒤 타입 검사를 한다.

## 검증

```sh
node node_modules/vite/bin/vite.js build
node node_modules/typescript/bin/tsc --noEmit
node scripts/verify-week08.mjs
```

2026-11-16 세 명령이 통과했다. test-suite.ts는 실제 API 요청 함수와 TanStack Query Observer를 사용하되 fetch를 메모리 내 모의 응답으로 바꾼다. 포트를 열지 않고 외부 계정도 만들지 않는다.

16개 검사는 요청 형식, 응답 해제, Bearer 헤더, JWT sub 오류, 같은 세션/이전 세션의 401, 늦은 성공 응답, 비활성 query 로딩 상태, 활성/비활성 캐시 무효화, 직접 캐시 수정의 GET 횟수, 세션별 캐시 분리, mutation 실패 후 재시도와 업무 실패 응답을 확인한다. 보고서에는 토큰·비밀번호를 기록하지 않는다.

**후속 실제 브라우저 검증:** 사용자 터미널에서 개발 서버를 실행한 뒤 참조 서버와 실제 연결하여 가입·로그인 실패/재시도·새로고침 유지·닉네임 수정·즐겨찾기 추가/해제·평점 등록/수정/삭제·로그아웃·계정 전환을 확인했다. 390px 로그인·마이페이지에서 가로 넘침이 없고 마이페이지 배치를 확인했다. 결과는 [browser-verification.json](../results/browser-verification.json)에 있다.

TMDB 토큰은 미설정되어 영화 제목·포스터 조회는 미확인이다. 영화 ID 550으로 즐겨찾기와 평점 기능을 확인했다. 실제 Network 요청 횟수·HTTP 상태, Offline 복구·토큰 만료의 브라우저 재현과 제출용 캡처도 남아 있다. [캡처 가이드](../results/screenshots/README.md)를 참고한다. 에이전트 실행 환경의 listen 제한 자체는 그대로이며 서버는 사용자가 실행한 프로세스다.
