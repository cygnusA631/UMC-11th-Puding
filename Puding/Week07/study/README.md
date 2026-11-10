# 7주차 Spring Boot — 로그인한 사용자를 구분하기

6주차 Spring Boot 3.5.0 / Java21 / JPA / MySQL 서버를 복사해 JWT 인증을 추가했다. 6주차 코드는 변경하지 않았으며 별도 DB `umc_movie_week07`, 기본 포트 `8087`을 사용한다.

## 실행

MySQL 컨테이너가 실행 중인 상태에서 최초 한 번 `python3 setup_db.py`로 별도 DB를 만든다. 이미 있으면 초기화하지 않는다. `umc_movie`, `umc_movie_week06`을 대상 DB로 지정하면 거절한다.

`.env.example`을 `.env`로 복사한 후 로컬 DB 접속 정보와 새로운 JWT 비밀키를 넣는다. `openssl rand -base64 48`로 임의 키를 만들 수 있다. 실제 비밀키와 `.env`는 Git에 올리지 않는다. HS256 키는 UTF-8 기준 최소32바이트가 필요하다.

```sh
cd /Users/moongawon/MY_Work/Puding/Week07/study
set -a
source .env
set +a
export JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home
./gradlew bootRun --no-daemon
```

`JWT_ACCESS_EXPIRATION` 단위는 초이며 기본3600이다. 선택 만료 미션은60으로 바꾸고 서버를 재시작한 다음 **새로 로그인**해 토큰을 받는다. `JWT_CLOCK_SKEW_SECONDS` 기본값은0이다. 워크북 예시의60초 유예를 사용하면 만료가 최대60초 더 늦게 관찰되므로60초 만료 실습에서는0으로 둔다.

기본 CORS 출처는 `http://localhost:5173`이다. 다른 프론트에서 호출하려면 `APP_CORS_ALLOWED_ORIGINS`에 실제 출처를 설정한다. 인증 등록은 CORS 설정과 분리했으므로 `APP_CORS_ENABLED=false`로 바꾸어도 인증이 해제되지 않는다.

## 구현 API

모든 신규 인증 API와 평점 쓰기는 `{isSuccess,code,message,result}`로 응답한다. 아래 인증 필요한 요청은 `Authorization: Bearer {token}`을 보낸다.

- `POST /auth/login`: `{email,password}` →200, `{nickname,accessToken}`. bcrypt `matches`로 검증한다. 존재하지 않는 이메일과 틀린 비밀번호는 동일한401 `AUTH401_1`이다.
- `GET /members/me`: 인증 필요.200, `{email,nickname,createdAt}`. password는 응답에서 제외한다.
- `PATCH /members/me`: 인증 필요. `{nickname}` →200, 수정한 내 정보. 본인 닉네임 유지는 허용하며 다른 회원 닉네임은409 `MEMBER409_1`이다.
- `POST /ratings`: 인증 필요. `{movieId,score,comment}` →201, 평점 DTO(`ratingId` 포함). 요청에서 `memberId`를 받지 않는다.
- `PATCH /ratings/{ratingId}`: 인증 필요. `{score,comment}` →200, 수정한 평점 DTO. 소유자 검사를 통과해야 한다.
- `DELETE /ratings/{ratingId}`: 인증 필요.200 `COMMON200`, `result:null`. 남의 평점은403 `RATING403_1`, 없는 평점은404 `RATING404_1`이다.

기존 `POST /members`, `GET /members/email/{email}`, `GET /members/nickname/{nickname}`, `GET /members/{memberId}/ratings`는 공개 API다. 기존 경로 기반 평점 쓰기 `/members/{memberId}/ratings...`는 제공하지 않는다. 회원가입의 기존 중복 코드 `MEMBER4091`(이메일), `MEMBER4092`(닉네임)는 유지하고 **이번 주차 내 정보 수정**에는 워크북의 `MEMBER409_1`을 사용한다.

## 인증과 인가

`AuthInterceptor`는 모든 요청을 기본 보호하고 HTTP 메서드까지 일치하는 공개 요청만 통과시킨다. `OPTIONS`는 CORS 사전 요청이므로 통과시킨다. `JwtUtil`이 서명·만료·subject·exp를 검증한 뒤 요청 속성에 회원 ID를 담는다.

`@LoginMember`와 `LoginMemberArgumentResolver`가 요청 속성을 컨트롤러 파라미터로 전달한다. 인증이 필요한 컨트롤러는 JWT 파싱이나 문자열 속성명에 의존하지 않는다. 평점 소유권은 DB를 조회하는 `RatingService.findOwnedRating(memberId,ratingId)`에서 검사한다.

- `AUTH401_1`: 로그인 정보 불일치.
- `AUTH401_2`: 인증 헤더 없음 또는 Bearer 이외의 인증 방식.
- `AUTH401_3`: 형식 오류, 잘못된 서명, 조작한 토큰, 유효하지 않은 subject 또는 exp 누락.
- `AUTH401_4`: 만료.
- `MEMBER404_1`, `MEMBER409_1`, `RATING404_1`, `RATING403_1`, `RATING409_1`: 워크북의 신규 오류 코드.

401에는 `WWW-Authenticate: Bearer` 헤더를 함께 보낸다. 같은 영화 중복 평점은 서비스 사전 검사와 DB UNIQUE 제약으로 함께 막으며, DB에서 감지한 중복도409로 변환한다.

## 검증과 캡처

```sh
# 위의 .env와 JAVA_HOME을 로드한 상태에서
./gradlew test --no-daemon
```

- `MovieAuthApiIntegrationTests`: 실제 MySQL / MockMvc 통합 테스트12개. 회원가입, 로그인 실패 동일 응답, 내 정보와 닉네임 수정,9단계 평점 시나리오,401/403/404/409, 위조·만료, 소유권, 입력 검증, CORS를 검증한다. 테스트 데이터는 트랜잭션 롤백된다.
- `JwtUtilTests`: 고정 시계 기반 단위 테스트5개.60초 TTL과61초 후 만료, 다른 키·payload 변조, 잘못된 subject/exp, 잘못된 설정을 검증한다.
- 실제 HTTP/Postman27개 요청/154개 assertions와 실제62초 대기의 만료 검증5개 요청/25개 assertions가 통과했다.
- 총17개 Gradle 테스트가 통과했다. 요약은 `docs/backend-test-results.json`, 중간 구현 기록은 `docs/mission-record.md`다.
- 실제 HTTP/Postman 검증 결과와 직접 캡처할 안내는 상위 `results`의 별도 백엔드 문서에 정리한다. 테스트 성공은 캡처 첨부나 외부 제출을 의미하지 않는다.

실제 Postman 화면의 로그인200, 토큰 없는401, 다른 회원403, 평점 등록201, 만료 전후 응답은 직접 캡처해 워크북의 표시한 위치에 붙인다. `@LoginMember` 전후 코드 비교와 내 정보200 화면은 `../results/screenshots/06-login-member-comparison.png`, `../results/screenshots/07-login-member-me-200.png`에 저장했다. `jwt.io`에서 payload를 확인하는 수동 체크와 과제 제출은 별도로 진행한다.
