# 8주차 Spring Boot — 즐겨찾기와 영화 기록

7주차 인증 서버를 이어 `Favorite` CRUD와 `MovieRecordService` 트랜잭션을 구현했다. 기본 DB는 `umc_movie_week08`, 포트는 `8088`이다. 기존 주차 소스·DB는 수정하지 않는다.

## 검증 상태

- Java 21로 전체 운영 소스와 테스트 소스 컴파일 성공.
- DB 없는 검사 18개 통과: 새 계약 검사 13개 + 기존 JWT 검사 5개. 실제 Controller/Service와 MockMvc를 사용하고 Repository는 mock이다.
- Postman v3 요청 40개 lint 통과: 오류 0, 경고 0. 실서버 실행 시 assertion 135개를 기대한다.
- **실제 MySQL·HTTP 실행과 Swagger UI 렌더링은 미검증**이다. 현재 실행 환경에서는 Colima 설정 파일 쓰기와 Gradle의 내부 소켓 생성이 거부됐다. 단위 검사 성공은 DB rollback의 증거가 아니다.
- 실제 DB 검사 4개를 준비했다. 특히 두 번째 INSERT에서 실제 UNIQUE 위반을 발생시킨 뒤 이미 flush한 rating이 남지 않는지 확인한다. 이 테스트 자체에는 `@Transactional`을 붙이지 않는다.

검사 결과: [오프라인 검증 JSON](../results/week08-backend-offline-verification.json)

## 사용자 터미널에서 실행

기존 Week02 MySQL 컨테이너 `umc-week02-mysql`과 Week07 `.env`가 있으면 아래 스크립트가 DB 시작, 별도 Week08 DB 생성, 새 JWT 키 준비를 수행한다. 기존 DB가 있으면 초기화하지 않는다. `.env`가 이미 있으면 덮어쓰지 않는다.

```sh
cd /Users/moongawon/MY_Work/Puding/Week08/study
# DB 통합 검사를 포함한 전체 검사
./run-local.sh test
# 검사 후 서버 실행 — 이 터미널은 켜 둔다
./run-local.sh serve
```

Week07 `.env`가 없다면 `.env.example`을 `.env`로 복사하고 DB 비밀번호와 새로운 JWT_SECRET(UTF-8 32bytes 이상)을 입력한다. DB_NAME은 `umc_movie_week08`, SERVER_PORT는 `8088`을 사용한다. 기본 실행 스크립트는 기존 Colima/MySQL 환경에 맞춰져 있다.

별도 터미널에서 실제 HTTP 검사:

```sh
cd /Users/moongawon/MY_Work
python3 Puding/Week08/results/week08-backend-run.py
```

Postman 앱에는 `../results/week08-backend.postman_collection.json`을 Import한다. **01~40을 순서대로** 실행하면 합성 계정 2개와 토큰을 생성한다. 32~38은 이번 실행에서 만든 즐겨찾기·평점을 정리한다. 계정 2개는 남으며 회원 삭제 API는 새로 만들지 않았다. 실제 비밀번호·토큰은 파일에 넣지 않고, 결과 보고서에는 상태·assertion 결과만 저장한다.

## API

모든 신규 API는 `Authorization: Bearer {token}`이 필요하다. URL/Body/Query의 memberId를 인증 근거로 사용하지 않고 `@LoginMember`로 검증된 토큰의 회원 ID를 받는다.

| Method | URL | 요청 | 성공 |
| --- | --- | --- | --- |
| POST | /favorites | movieId | 201 COMMON201 |
| GET | /favorites | 없음 | 200, 내 목록 최신순 / 빈 배열 |
| GET | /favorites/{movieId} | 양의 movieId | 200, isFavorite true/false |
| DELETE | /favorites/{movieId} | 양의 movieId | 200 COMMON200, result:null |
| POST | /movie-records | movieId, score, comment, addToFavorites | 201, rating/favorite |

영화 기록에서 `addToFavorites=false`는 평점만 새로 저장한다. 기존 즐겨찾기를 삭제하지 않으며 응답의 favorite는 null이다. `comment`는 선택이고 나머지 세 필드는 필수다. score는 1~5다.

- 미인증: 401 AUTH401_2, 잘못된 토큰: AUTH401_3, 만료: AUTH401_4.
- 중복 즐겨찾기: 409 FAVORITE409_1. 없는 내 즐겨찾기 삭제: 404 FAVORITE404_1.
- 중복 평점: 409 RATING409_1. 입력 오류: 400 COMMON400.
- `uk_favorite_member_movie` 제약 위반도 공통 핸들러에서 409로 변환한다.

## 트랜잭션

`MovieRecordService.create()`가 두 저장을 하나의 `@Transactional`로 묶는다. 사전 중복 검사 후 rating을 saveAndFlush하고 favorite를 saveAndFlush한다. **flush는 commit이 아니다.** 두 번째 저장의 예외를 삼키지 않아 Spring 트랜잭션 경계까지 전파한다. 기본 전파 REQUIRED, 기본 rollback 대상은 RuntimeException/Error다.

## 선택 미션: Swagger UI

서버 실행 후 <http://localhost:8088/docs/swagger-ui.html>을 연다. OpenAPI 3.0.3 명세는 `/docs/openapi.json`이다. Method/URL/요청 예시/상태별 응답 code/Bearer 인증/공개 API를 문서화했다. 이 두 문서 GET만 인증 예외다.

Swagger UI는 공식 배포 번들을 CDN에서 읽으므로 인터넷 연결이 필요하다. 정적 OpenAPI 명세를 직접 관리하며 Springdoc 자동 생성 방식은 아니다. API 변경 시 명세도 함께 수정해야 한다. 문서 내 예시는 실제 응답 캡처가 아니다.

## 핵심 파일

- [Favorite 엔티티](src/main/java/com/umc/movie/entity/Favorite.java)
- [FavoriteService](src/main/java/com/umc/movie/service/FavoriteService.java)
- [MovieRecordService](src/main/java/com/umc/movie/service/MovieRecordService.java)
- [회원별 Repository 조회](src/main/java/com/umc/movie/repository/FavoriteRepository.java)
- [예외 처리](src/main/java/com/umc/movie/exception/ApiExceptionHandler.java)
- [실제 DB 롤백 검사](src/test/java/com/umc/movie/Week08DatabaseIntegrationTests.java)
- [직접 캡처 안내](../results/screenshots/backend-README.md)

서버 없는 재검사: `python3 scripts/offline-check.py`. 기존 Gradle 의존성 캐시가 필요하며 임시 폴더에서 컴파일·DB 없는 검사를 수행한다. Git 커밋·푸시와 과제 제출은 별도다.
