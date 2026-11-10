# 7주차 Spring Boot 직접 캡처 안내

서버 주소는 `http://localhost:8087`이다. 실제 스크린샷은 이 안내를 따라 직접 촬영한 뒤 Notion의 같은 번호 자리에 넣는다. 기존 프론트엔드 화면 캡처 안내와 별개다.

## Postman 준비

1. Postman에서 `Puding/Week07/results/week07-backend.postman_collection.json`을 Import한다.
2. Collection의 `baseUrl`이 `http://localhost:8087`인지 확인한다.
3. **01 회원 A 가입 → 02 회원 B 가입 → 03 로그인 A → 04 로그인 B** 순서대로 Send한다. 01의 스크립트가 새로운 실습 이메일·닉네임·합성 비밀번호를 만들고, 로그인 스크립트가 다음 요청용 토큰을 저장한다. 파일에 실제 비밀번호나 토큰을 적을 필요가 없다.
4. 05 이후를 아래 순서대로 실행한다. 01을 다시 실행하면 새 계정과 토큰을 받아야 하므로 02~04도 다시 실행한다.

## 필수 캡처 4장

- **[스크린샷 01 — 로그인 성공]** 03 로그인 A 요청의 `POST /auth/login`, `200 OK`, `COMMON200`, `result.nickname`, `result.accessToken`을 함께 촬영한다. 실습용으로 새로 발급한 토큰을 사용한다.
- **[스크린샷 02 — 본인 평점 등록]** 05 본인 평점 등록 요청의 `POST /ratings`, 요청 Body에 `movieId/score/comment`만 있고 `memberId`가 없는 모습, `201 Created`, `COMMON201`, `result.ratingId`를 함께 촬영한다.
- **[스크린샷 03 — 다른 회원의 수정 거절]** 06 중복409와07 본인 수정200을 실행한 뒤,08 다른 회원 토큰 요청에서 `PATCH /ratings/{ratingId}`, `403 Forbidden`, `RATING403_1`을 촬영한다. 요청의 Bearer token은 B의 토큰이다.
- **[스크린샷 04 — 토큰 없는 요청]** 09 요청에서 `GET /members/me`, Authorization이 `No Auth`인 모습, `401 Unauthorized`, `AUTH401_2`를 촬영한다.

이후 10 없는 평점404,11 본인 삭제200,12 재삭제404까지 실행한다. 삭제 성공은204가 아닌200이고 `result`가 `null`이어야 한다. 캡처02·03을 다시 찍으려면 새 회원 시나리오01~08을 다시 실행하면 된다.

## JWT payload 직접 확인

03에서 새로 발급한 실습용 토큰을 jwt.io에서 열고 `sub`, `iat`, `exp`가 보이는 화면을 직접 확인한다. 코드 검증에서는 payload를 로컬에서 디코딩해 `sub`가 가입 결과의 memberId와 같은지, `exp > iat`인지 확인했다. jwt.io 화면 확인은 직접 수행한 뒤 Notion 체크리스트를 표시한다.

## 선택 미션 1 — 실제60초 만료

1. 서버를 중지하고 `JWT_ACCESS_EXPIRATION=60`, `JWT_CLOCK_SKEW_SECONDS=0`으로 재시작한다. 기본 비밀키·DB 환경변수는 서버 실행 안내를 따른다.
2. `Puding/Week07/results/week07-backend-expiry.postman_collection.json`을 Import한다.
3. Collection Runner로01~05를 순서대로 실행한다. 04의 사전 요청 스크립트는62초를 기다린다. Postman 앱의 스크립트 제한 시간이 있다면70000ms 이상으로 설정한다. CLI로 실행할 때는 아래 자동 검증 스크립트가 `--timeout-script 70000`을 적용한다.
4. **[스크린샷 05 — 만료 전/후]** 03의 `200/COMMON200`과04의 `401/AUTH401_4`를 나란히 배치해 촬영한다.05의 미전송 토큰은 `401/AUTH401_2`로 구분된다.
5. 실습 후 서버의 `JWT_ACCESS_EXPIRATION=3600`을 복원하고 재시작한다. 재시작하면 토큰을 다시 발급한다.

## 선택 미션 2 — @LoginMember

- **[스크린샷 06 — 코드 전후]** 워크북의 `@RequestAttribute("memberId") Long memberId` 예시와 구현한 `@LoginMember Long memberId` 컨트롤러를 나란히 촬영한다. 새 컨트롤러에서 문자열 `"memberId"`를 직접 읽는 코드가 사라진 것을 보여준다.
- **[스크린샷 07 — 적용 후 정상 응답]** 메인 Collection의13 `GET /members/me`와14 `PATCH /members/me`에서200과 본인 프로필 응답을 촬영한다.

## 자동 검증 재실행

저장소 루트에서 다음을 실행한다. 결과 JSON에는 요청 상태·응답 코드·assertion 결과만 저장하며 실제 토큰·비밀번호·응답 본문은 남기지 않는다.

```sh
python3 Puding/Week07/results/week07-backend-run.py
# 서버를 TTL60으로 바꾼 뒤에만 실행
python3 Puding/Week07/results/week07-backend-run.py --expiry
```

메인 Collection은27요청154assertion,만료 Collection은5요청25assertion을 기대한다. Postman CLI 계정 로그인이나 외부 결과 업로드 없이 로컬에서 실행한다.
