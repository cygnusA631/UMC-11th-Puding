# UMCine — 5주차 TMDB·Spring Boot API 연결

영화 목록·검색·상세 화면은 TMDB 요청 함수에, `/members`(내 정보)는 Spring Boot의 닉네임·이메일 중복 확인과 회원별 평점 조회에 연결했습니다. TMDB는 순수 fetch 실습과 ky 2.2.0 인스턴스를 사용합니다. 이전 정적 영화 배열은 화면의 대체 데이터로 사용하지 않습니다.

본인 토큰 설정과 개발 서버 재시작 후 **실제 TMDB 연동을 확인했습니다**. 인기 목록 1·2페이지 각 20편, 인셉션 검색 3건, 상세·빈 검색·404의 HTTP 검증 6건을 통과했습니다. 실제 브라우저에서도 fetch 응답, 목록·검색·상세와 새로고침을 확인했습니다.

## 실행

백엔드와 MySQL을 먼저 준비한 뒤 실행합니다. Node.js 22, pnpm 11 기준입니다.

```sh
cd /Users/moongawon/MY_Work/Puding/Week05/react
pnpm install --frozen-lockfile
cp -n .env.example .env.local
npm run dev
```

브라우저에서 **http://localhost:5173/members**를 엽니다. `127.0.0.1:5173`은 `localhost:5173`과 다른 출처이므로 기본 CORS 허용 목록에 없습니다. 개발 서버는 5173 포트가 사용 중이면 다른 포트로 이동하지 않고 종료합니다.

API 주소 기본값은 `http://localhost:8080`입니다. 변경할 때 `.env.example`을 `.env.local`로 복사해 `VITE_API_BASE_URL`을 수정하고 개발 서버를 재시작합니다. 프록시를 거치지 않고 브라우저가 백엔드를 직접 호출하므로 CORS 설정 전후를 확인할 수 있습니다.

영화 API를 확인하려면 [TMDB 인증 안내](https://developer.themoviedb.org/docs/authentication-application)에 따라 발급받은 본인 API Read Access Token을 `.env.local`의 `VITE_TMDB_ACCESS_TOKEN`에 입력합니다. `VITE_TMDB_API_BASE_URL` 기본값은 `https://api.themoviedb.org/3`입니다. 파일 수정 후 개발 서버를 다시 시작합니다. Vite 환경 변수는 클라이언트에 노출되므로 이 파일은 Git에서 제외하고, Network 캡처에서도 토큰 값은 가립니다.

영화 목록 `/`, 검색 `/search?query=검색어&page=1`, 상세 `/movies/영화ID`, 순수 fetch 실습 `/api-practice`를 사용할 수 있습니다. 목록과 검색은 `page`를 URL에 반영하고, 상세는 양의 정수 ID만 요청합니다. 각 화면은 로딩·오류·빈 결과·성공을 구분하며 오류 시 다시 시도 버튼을 제공합니다. 이미지와 상영 시간 정보가 없는 경우에는 안내를 표시합니다.

```sh
npm run typecheck
npm run build
```

## TMDB 검증 결과와 모의 테스트

2026-10-28 `pnpm build`가 TypeScript 검사와 Vite 빌드(172 modules transformed)를 통과했습니다. Node.js 22.19에서 아래 검증도 10개 모두 통과했습니다.

```sh
node scripts/verify-tmdb.mjs
```

검증은 로컬 모의 응답으로 누락 토큰, fetch 요청 설정, ky 목록·검색·상세, 빈 결과, null 이미지·runtime, 404·401, 잘못된 ID와 요청 취소를 확인합니다. 브라우저에서도 URL 직접 접근·새로고침·페이지 이동·검색·북마크 유지와 fetch 응답을 확인했습니다. 실제 TMDB에 인증 없이 보낸 요청의 401은 별도로 기록했으며, 이것을 정상 연동 성공으로 취급하지 않습니다.

기록은 `../results/tmdb-mock-verification.json`, `tmdb-browser-verification.json`, `tmdb-unauthenticated-check.json`에 있습니다. 모의 서버를 직접 실행하려면 다음과 같이 별도 터미널 두 개를 사용합니다. 화면에는 “자동 검증용” 영화가 표시됩니다.

```sh
# 터미널 1: 테스트용 API
node tests/tmdb-mock-server.mjs
```

```sh
# 터미널 2: 테스트용 프론트
VITE_TMDB_API_BASE_URL=http://localhost:18081/3 VITE_TMDB_ACCESS_TOKEN=mock-test-token npm run dev -- --port 5174
```

`http://localhost:5174`는 모의 검증 전용이며, 실제 TMDB 캡처는 본인 토큰을 설정한 정상 서버 `http://localhost:5173`에서 진행합니다.

## 사용자가 직접 캡처할 화면

프론트 워크북은 실제 TMDB 토큰 설정 후 인기 목록·검색·상세의 화면과 Network 요청 URL·상태·응답을 직접 촬영합니다. `/api-practice`에서 순수 fetch 요청도 확인합니다. 현재 모의 데이터 화면을 실제 TMDB 연동 인증으로 제출하지 않습니다. 핵심 코드는 [프론트 워크북](https://app.notion.com/p/fab5056fdfa9835796420171c6d9ae1e)에 코드 블록으로 수록했습니다.

`/members` 화면에서 다음 버튼을 눌러 확인합니다. 각 결과의 **요청·응답 자세히 보기**를 펼치면 실제 GET URL·HTTP 상태·JSON을 함께 캡처할 수 있습니다. 이 목록의 스크린샷은 사용자가 직접 촬영하여 워크북에 첨부합니다.

1. 닉네임 `수현`으로 중복 확인 → 이미 사용 중, `available: false`.
2. 닉네임 `푸딩테스트`로 중복 확인 → 사용 가능, `available: true`.
3. 이메일 `noco@umc.com`으로 중복 확인 → 이미 사용 중, `available: false`.
4. 이메일 `puding-test@example.com`으로 중복 확인 → 사용 가능, `available: true`.
5. 회원 번호 `1`로 평점 불러오기 → 영화 155, 550 순서의 평점 2개. 응답은 `ratingId` 내림차순입니다.
6. 회원 번호 `999`로 조회 → 존재하지 않는 회원, HTTP 404.
7. CORS를 끈 서버에서 버튼 클릭 → 응답을 읽을 수 없다는 안내. 개발자 도구 Console의 CORS 오류와 Network의 요청 URL도 함께 캡처합니다. CORS를 켜고 다시 실행한 후 같은 화면에서 정상 응답을 캡처합니다.

브라우저의 입력 검증 때문에 닉네임 2~12자·이메일 형식·양의 정수 회원 번호를 만족해야 요청이 전송됩니다. 서버 자체의 400 응답 검증은 Postman으로 별도 수행할 수 있습니다. 입력값은 `encodeURIComponent`로 경로에 넣으며 한글이나 이메일을 큰따옴표로 감싸지 않습니다.

## 주요 파일

- `src/api/member-api.ts`: API 기본 주소, 직접 fetch 요청, HTTP/JSON/연결 오류 처리.
- `src/pages/members/member-page.tsx`: 닉네임·이메일 확인 폼, 회원 평점 목록, 요청·응답 상세.
- `src/routes/members.tsx`: `/members` 라우트.
- `src/components/layout/header.tsx`: 내 정보·회원가입 준비 화면 이동.
- `vite.config.ts`: localhost:5173 실습을 위한 고정 포트 설정.
- `src/api/tmdb-client.ts`, `src/api/movies/`: 순수 fetch, ky 인스턴스, TMDB 응답 모델과 세 endpoint.
- `src/utils/movies/`: 응답 adapter, 이미지 URL, HTTP 오류 안내.
- `src/pages/api-practice-page.tsx`: 순수 fetch 요청 실습 화면.

실제 회원가입·로그인·평점 등록/수정/삭제는 이번 주차에 구현하지 않습니다. 회원 번호를 직접 입력해 시드 데이터의 평점을 조회합니다. 새 북마크는 TMDB 영화 ID와 별도 저장 키를 사용하며 기존 로컬 데모의 북마크 데이터는 원래 저장 키에 남겨둡니다.

API 설정·모의 검증·실제 TMDB 검증 결과는 [프론트 워크북](https://app.notion.com/p/fab5056fdfa9835796420171c6d9ae1e)의 미션 기록에 정리했습니다.

실제 검증 기록: `../results/tmdb-live-verification.json`, `../results/tmdb-live-browser-verification.json`. 기존 모의 검증 기록은 토큰 설정 전 단계의 이력입니다. 제출용 스크린샷은 사용자가 직접 촬영·첨부합니다.
