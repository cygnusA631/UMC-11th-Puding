# 7주차 — 인증 개념과 회원가입, 로그인·내 정보 화면

Week06 프론트를 기반으로 회원가입 API 연동과 로그인·프로필 화면을 추가했다. 기존 UMCine의 흰 배경·파란색 강조와 공통 헤더를 이어 사용한다. Figma 원본과의 픽셀 단위 일치는 확인하지 않았다.

## 실행

```sh
cd /Users/moongawon/MY_Work/Puding/Week07/react
pnpm install --frozen-lockfile
pnpm dev
```

현재 작업 환경은 Week06의 설치된 의존성을 Week07 내부에 복사해 재사용했다. 의존성 사전 검사로 불필요한 재설치가 시도되는 환경에서는 설치된 도구를 직접 실행할 수 있다. 이 방식으로 타입 검사와 빌드를 확인했다.

```sh
node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5177
# 별도 터미널
node node_modules/typescript/bin/tsc --noEmit
node node_modules/vite/bin/vite.js build
node scripts/verify-week07.mjs
```

접속 주소는 `http://127.0.0.1:5177/signup`, `/login`, `/my`, `/my/edit`다. 회원가입 외의 세 화면은 서버와 TMDB 토큰 없이 사용할 수 있다.

회원 API의 기본 주소는 `/api/`이며 Vite가 `http://localhost:8080`으로 프록시한다. 서버가 8086이라면 `API_PROXY_TARGET=http://127.0.0.1:8086 node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5177`로 실행한다. `.env.local`에 설정할 때는 `.env.example`을 참고한다. 회원 API 요청은 브라우저와 같은 origin의 `/api`로 보내므로 기존 Spring 서버의 CORS 허용 목록을 변경할 필요가 없다. Vite 개발·미리보기 서버를 사용하지 않는 배포에서는 `/api` 역방향 프록시를 별도로 설정해야 한다.

## 구현 범위

- `/signup`: 이메일 형식·254자 제한, 닉네임 2~12자, 영문 대소문자·숫자·허용 특수문자 포함 8자 이상 비밀번호, 비밀번호 확인 일치를 검사한다.
- 이메일·닉네임 중복 확인은 각각 `GET /members/email/{email}`, `GET /members/nickname/{nickname}`의 직접 응답 `{ available }`을 사용한다. 경로 값은 `encodeURIComponent`로 인코딩한다.
- 중복 확인 중 입력을 변경할 수 있다. 필드별 요청 버전을 증가시키고 이전 결과를 초기화해 늦게 도착한 응답이 현재 값의 사용 가능 상태를 덮어쓰지 못하게 한다. 제출 시 확인한 값과 현재 입력값도 비교한다.
- `POST /members`에는 `email`, `nickname`, `password`만 전송한다. 응답의 `{ isSuccess, code, message, result }`를 읽는다. 비밀번호 확인 값은 전송하지 않는다.
- 중복 확인 두 개를 통과해야 가입 버튼을 활성화한다. 제출 중 입력·버튼을 비활성화하고 동기적인 ref 잠금도 적용한다. ky 자동 재시도는 0회다. 실패하면 입력값을 유지하고 진행 상태를 복구해 다시 요청할 수 있다. 이메일·닉네임 충돌 코드가 오면 해당 중복 확인 결과를 무효화한다. 성공하면 입력값을 비우고 완료 안내와 로그인 화면 링크를 표시한다.
- `/login`: 제어 입력과 입력 확인 안내만 구현했다. 로그인 API 요청·토큰 발급·인증 상태 변경은 없다.
- `/my`, `/my/edit`: 합성 프로필의 조회·수정·취소 화면이다. 저장해야 조회 화면에 반영되고, 취소하면 변경되지 않는다. 수정값은 현재 탭의 `sessionStorage`에 보관해 새로고침 후에도 표시한다. 서버 조회·수정 요청은 보내지 않는다.
- 선택 미션: 프로필 화면·편집 화면·프로필 상태를 `src/pages/member/`로 묶었다. `/my/edit`는 파일 라우트의 `my_.edit.tsx`로 연결하며 인증 가드나 프로필 전용 layout은 구현하지 않았다.

## 핵심 파일

- `src/pages/auth/signup-page.tsx`: 입력 검증, 중복 확인 결과 무효화, 제출 상태와 오류 복구.
- `src/api/api-client.ts`, `src/api/members/member-requests.ts`: ky 공통 설정과 회원 요청. `baseUrl` 끝 `/`를 유지하며 endpoint 앞 `/`는 붙이지 않는다.
- `src/pages/auth/login-page.tsx`: 로그인 화면.
- `src/pages/member/`: 조회·편집 화면 및 세션 안에서 사용하는 예시 프로필 상태.
- `src/routes/signup.tsx`, `login.tsx`, `my.tsx`, `my_.edit.tsx`: 각 화면의 진입 경로.

`src/routeTree.gen.ts`는 TanStack Router가 생성한다. 새 라우트를 추가한 직후 타입 검사에서 해당 경로가 없다는 오류가 나오면 Vite를 실행해 라우트 트리를 생성한 뒤 다시 확인한다. 생성 파일을 수동으로 고치지 않는다.

## 검증 결과

2026-11-10 실제 회원 서버를 연결한 Chrome 검증 11개가 모두 통과했다. 가입 201, 중복 충돌 409(`MEMBER4091`) 후 새 값으로 재시도 201, 중복 제출 차단, 늦은 중복 확인 응답 무시, 오프라인 복구와 모바일 화면을 확인했다. 합성 테스트 회원 3명이 생성됐으며, 보고서에는 비밀번호 값이나 토큰을 기록하지 않는다.

- `../results/week07-browser-verification.json`: 실제 API 전체 검증 11개 통과.
- `../results/week07-unavailable-backend-browser-verification.json`: 실제 서버 미연결 프록시 502 상황의 입력 유지·버튼 복구 등 6개 통과. 이후 서버 실행 후의 복구는 전체 검증에서 확인했다.

화면만 검증할 때는 `node scripts/verify-week07.mjs --ui-only`를 실행한다. 전체 검증은 실행 중인 실제 회원 서버를 사전 확인하고 진행한다. `--unavailable-backend`는 회원 서버 연결이 끊긴 상태를 확인하는 별도 모드이므로 정상 실행 중인 서버를 대상으로 사용하지 않는다.

직접 캡처할 화면은 상위 `results/screenshots/README.md`와 Notion 미션 기록을 참고한다. 제출용 이미지는 직접 촬영·첨부한다.
