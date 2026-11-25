# 8주차 백엔드 미션 기록

워크북: https://app.notion.com/p/f9a5056fdfa983e1a40b011c074c3cf3

## 미션 기록

### 1. 진행 범위와 현재 상태

**선택 스택:** Spring Boot 3.5.0 / Java 21 / JPA / MySQL. 7주차 인증 코드를 기반으로 `Puding/Week08/study`를 만들었다. 기존 React 작업은 별도로 유지하며, 백엔드 기본 포트는 8088, DB는 `umc_movie_week08`이다.

| 항목 | 상태 | 근거 |
| --- | --- | --- |
| 필수 API 5개 | 코드 구현 완료 | Controller·Service·Repository·DTO |
| 전체 Java 소스 | 컴파일 성공 | Java 21, 기존 의존성 캐시 사용 |
| DB 없는 검사 | 18개 통과 / 실패 0 | 신규 계약 13개 + 기존 JWT 5개 |
| Postman 요청 | 40개 작성, lint 통과 | 오류 0 / 경고 0, 실서버 assertion 135개 준비 |
| 실제 MySQL commit/rollback·동시 요청 | 확인 전 | 통합 검사 4개 준비, 실행 환경 제한 |
| 실제 HTTP·Swagger 화면 | 확인 전 | 서버 실행 후 검증 필요 |
| 제출용 스크린샷·Git 푸시·과제 제출 | 직접 수행 예정 | 아래 체크리스트 |

> 
**검증 범위:** 18개 검사는 실제 Controller/Service와 MockMvc를 사용하지만 Repository는 mock이다. MySQL이나 실제 HTTP 서버를 실행한 결과가 아니다. Colima 설정 파일 쓰기 및 Gradle 내부 소켓 생성이 현재 실행 환경에서 거부되어 DB 통합 검증과 화면 확인은 남겨 두었다.


### 2. 중간 구현 과정

1. **7주차 기반 확인:** JWT 서명·만료 검증, 기본 경로 보호, `@LoginMember`, 공통 응답, Member/Rating/Favorite 테이블을 확인했다.
2. **주차별 분리:** 별도 Week08 프로젝트와 DB 이름을 만들었다. `setup_db.py`는 기존 주차 DB를 대상에서 제외하고 이미 있는 DB를 초기화하지 않는다.
3. **Favorite 연결:** 기존 `BaseTimeEntity` 상속과 회원 연관관계, `uk_favorite_member_movie` 제약을 유지하고 생성자를 추가했다. TMDB movieId는 외부 식별자이며 로컬 movie 테이블 FK가 아니다.
4. **Repository 작성:** 회원 ID + 영화 ID로 존재 여부·단건을 조회하고, 본인 목록은 favoriteId 내림차순으로 조회한다.
5. **즐겨찾기 API 작성:** 등록·목록·여부·해제를 연결하고 DTO 검증, 404/409 오류, 성공 응답을 적용했다.
6. **영화 기록 작성:** 전용 Service의 `@Transactional` 안에서 rating과 favorite를 저장한다. false 분기에서는 평점만 저장하고 기존 즐겨찾기는 유지한다.
7. **DB 오류 처리 보완:** 기존 전역 핸들러에 즐겨찾기 UNIQUE 이름 매핑을 추가해 DB 중복도 `FAVORITE409_1`로 응답하도록 했다.
8. **문서·검사 준비:** OpenAPI 명세와 Swagger UI, Postman 40요청, DB 없는 검사와 실제 DB 검사를 각각 작성했다. 컴파일·계약 검사·Postman lint를 실행했다.

### 3. API 구현 정리

| Method | URL | 요청 내용 | 성공 결과 |
| --- | --- | --- | --- |
| POST | /favorites | movieId | 201, favoriteId/movieId/createdAt |
| GET | /favorites | 없음 | 200, 본인 최신순 목록 또는 [] |
| GET | /favorites/{movieId} | 양의 movieId | 200, isFavorite true/false |
| DELETE | /favorites/{movieId} | 양의 movieId | 200, result:null |
| POST | /movie-records | movieId, score, comment, addToFavorites | 201, rating/favorite |

신규 API는 모두 `Authorization: Bearer {token}`이 필요하다. 정상 요청에는 memberId를 보내지 않는다. 테스트에서는 악의적으로 추가한 body/query memberId가 토큰의 회원을 덮어쓰지 못하는지도 검사했다.

- 중복 즐겨찾기: `409 FAVORITE409_1`
- 없는 본인 즐겨찾기 해제: `404 FAVORITE404_1`
- 중복 평점: `409 RATING409_1`
- 토큰 없음/오류/만료: `401 AUTH401_2 / AUTH401_3 / AUTH401_4`
- 잘못된 movieId·score·필수 필드: `400 COMMON400`

다른 회원에게만 있는 즐겨찾기는 내 관계가 아니므로 해제 시 404다. 다른 회원도 동일 영화를 자신의 즐겨찾기로 등록할 수 있다.

### 4. 핵심 코드와 설계 이유

```java
// 인증된 회원은 @LoginMember로 받고 Body에는 movieId만 둔다.
public ResponseEntity<ApiResponse<FavoriteResponse>> create(
        @LoginMember Long memberId,
        @Valid @RequestBody CreateFavoriteRequest request)

// 두 테이블의 저장을 하나의 Service 트랜잭션으로 묶는다.
@Transactional
public MovieRecordResponse create(Long memberId, CreateMovieRecordRequest request) {
    // 회원 조회 + 평점/즐겨찾기 중복 검사
    var rating = ratings.saveAndFlush(
            new Rating(member, request.movieId(), request.score(), request.comment()));
    FavoriteResponse favorite = null;
    if (request.addToFavorites()) {
        favorite = FavoriteResponse.from(
                favorites.saveAndFlush(new Favorite(member, request.movieId())));
    }
    return new MovieRecordResponse(RatingResponse.from(rating), favorite);
}
```

위 코드는 핵심 부분을 발췌한 것으로, 생략한 회원 조회·중복 검사는 실제 소스에 포함되어 있다. **두 번째 저장이 실패할 때 첫 저장도 취소하려고 하나의 트랜잭션으로 묶었다.** `saveAndFlush()`는 SQL을 실행하지만 commit하지 않는다. 예외를 잡아 성공처럼 반환하지 않는다.

실제 DB rollback 검사는 먼저 favorite를 만든 뒤 사전 검사만 false로 고정하여, rating INSERT 후 favorite의 실제 UNIQUE 위반을 일으키도록 작성했다. 검사 메서드에는 `@Transactional`을 붙이지 않아 테스트의 자동 rollback이 실제 서비스 동작을 가리지 않게 했다. **이 검사는 작성·컴파일만 완료했고 MySQL 실행은 아직 하지 못했다.**

### 5. 실행과 재현

사용자 터미널에서:

```sh
cd /Users/moongawon/MY_Work/Puding/Week08/study
./run-local.sh test
./run-local.sh serve
```

첫 명령은 DB 통합 검사를 포함한 전체 검사, 두 번째는 서버 실행이다. 기존 Week02 MySQL 컨테이너와 Week07 환경 설정이 있으면 스크립트가 별도 Week08 DB 및 새 JWT 키를 준비한다. 기존 설정 파일이 없으면 README의 .env.example 안내를 따른다. 서버 실행 터미널은 켜 둔다.

다른 터미널에서:

```sh
cd /Users/moongawon/MY_Work
python3 Puding/Week08/results/week08-backend-run.py
```

Postman에는 `Puding/Week08/results/week08-backend.postman_collection.json`을 Import하고 **01~40을 순서대로** 실행한다. 01~04는 합성 회원 A/B와 토큰을 준비한다. 32~38은 이번 실행의 즐겨찾기·평점을 정리하며 합성 회원 2명은 남는다. 응답·토큰 원문은 검증 보고서에 저장하지 않는다.

### 6. 선택 미션 — Swagger 문서화

- 주소: [Swagger UI](http://localhost:8088/docs/swagger-ui.html)
- 명세: [OpenAPI JSON](http://localhost:8088/docs/openapi.json)
- 신규 API 5개의 Method, URL, 요청 필드·예시, 상태별 성공/실패 code, Bearer 인증을 작성했다.
- 회원가입과 로그인은 공개 API로 표시했다. 문서 GET 두 경로만 인증 예외이며 실제 즐겨찾기·영화 기록은 계속 보호된다.
- 정적 OpenAPI 3.0.3 + 공식 Swagger UI 배포 번들을 사용한다. UI의 CDN 파일을 읽으려면 인터넷 연결이 필요하다.
- 문서 파일 작성 완료. **실제 Swagger 화면 렌더링과 Try it out은 서버 실행 후 확인한다.** 예시 JSON은 실행 캡처가 아니다.

### 7. 코드와 결과 파일

로컬 기준 경로는 `/Users/moongawon/MY_Work/Puding/Week08`이다.

| 파일 | 역할 |
| --- | --- |
| study/src/main/java/com/umc/movie/service/FavoriteService.java | 즐겨찾기 생성·조회·삭제 |
| study/src/main/java/com/umc/movie/service/MovieRecordService.java | 두 저장의 트랜잭션 경계 |
| study/src/main/java/com/umc/movie/exception/ApiExceptionHandler.java | DB 중복을 공통 409로 변환 |
| study/src/test/java/com/umc/movie/Week08ContractTests.java | DB 없는 계약 검사 |
| study/src/test/java/com/umc/movie/Week08DatabaseIntegrationTests.java | 실제 DB commit/rollback 검사 준비 |
| results/week08-backend-offline-verification.json | 18개 검사 통과 근거 |
| results/week08-backend.postman_collection.json | Postman Import 파일 |
| results/screenshots/backend-README.md | 캡처 위치·순서 |

**코드 제출 링크 — 아직 Git 푸시 전이므로 푸시 후 확인:** [Week08 Spring Boot 코드](https://github.com/cygnusA631/UMC-11th-Puding/tree/Puding/Puding/Week08/study)

### 8. 직접 캡처하고 붙일 자리

요청 Method·URL·Body, 응답 상태·JSON이 함께 보이게 촬영한다. 비밀번호와 전체 토큰은 가린다. ①~⑦은 필수 제출 자료, ⑧~⑩은 실패·검증 보충, ⑪~⑫는 선택 Swagger 미션이다.

> 
**① 즐겨찾기 등록 — 이미지 첨부 자리**
Postman 08: POST /favorites, movieId만 있는 Body, 201 COMMON201, favoriteId/createdAt.


> 
**② 중복 등록 — 이미지 첨부 자리**
Postman 09: 같은 영화 재등록, 409 FAVORITE409_1.


> 
**③ 내 즐겨찾기 목록 — 이미지 첨부 자리**
Postman 10 → 11: GET /favorites, 238·550 최신순 목록.


> 
**④ 등록 전후 여부 — 이미지 첨부 자리**
Postman 07과 12: isFavorite가 false → true인 두 응답.


> 
**⑤ 즐겨찾기 해제 — 이미지 첨부 자리**
Postman 17 → 18: DELETE 200, result:null, 이후 isFavorite:false.


> 
**⑥ 영화 기록 저장 — 이미지 첨부 자리**
Postman 23: movieId=680, score=5, addToFavorites=true와 201 응답의 rating/favorite.


> 
**⑦ 트랜잭션 핵심 코드 — 이미지 첨부 자리**
MovieRecordService.java의 @Transactional과 두 저장 부분을 촬영한다.

설명: 평점과 즐겨찾기는 한 번의 영화 기록 요청이므로, 둘 중 하나가 실패하면 앞서 저장한 데이터도 rollback하도록 하나의 트랜잭션으로 묶었다.


> 
**⑧ 인증·소유권·입력 실패 — 이미지 첨부 자리**
Postman 05 / 15 / 21: 토큰 없는 401, 다른 회원 관계 해제 404, movieId=0의 400.


> 
**⑨ 중복 영화 기록 — 이미지 첨부 자리**
Postman 24 → 25 → 26: RATING409_1, FAVORITE409_1, 238 평점이 없는 목록. 이 사전 검사 결과만으로 실제 rollback을 증명했다고 쓰지 않는다.


> 
**⑩ 실제 DB rollback 검사 — 실행 후 이미지 첨부 자리**
./run-local.sh test 실행 후 Week08DatabaseIntegrationTests의 두 번째 INSERT 실패·첫 INSERT 취소 검사 PASS를 촬영한다. 현재는 실행 전이다.


> 
**⑪ Swagger 전체 화면 — 이미지 첨부 자리**
신규 API 5개, Authorize, 공개 인증 준비 API가 보이게 촬영한다.


> 
**⑫ Swagger 요청·응답 예시 — 이미지 첨부 자리**
POST /movie-records를 펼쳐 요청 예시와 201/400/401/404/409 응답 예시를 촬영한다.


- [ ] 실제 DB 검사 및 HTTP 40요청/135assertion 실행 결과 확인
- [ ] ①~⑦ 필수 스크린샷 첨부
- [ ] ⑧~⑩ 보충 검증 캡처 첨부
- [ ] ⑪~⑫ 선택 미션 캡처 첨부
- [ ] 스터디 인증샷은 워크북 상단에 별도 첨부
- [ ] Git 커밋·푸시 후 코드 링크 확인
- [ ] UMC 피드백 시스템에 제출


# 핵심 키워드

## 1. 트랜잭션(Transaction)

여러 DB 작업을 하나의 성공·실패 단위로 묶는 것이다. 이번 미션에서는 평점과 즐겨찾기를 함께 남기는 `POST /movie-records`가 한 단위다. 두 저장이 모두 성공해야 최종 반영하고, 중간에 실패하면 앞선 변경도 취소한다.

Spring에서는 `MovieRecordService.create()`에 `@Transactional`을 붙였다. Controller가 Spring 프록시를 통해 이 메서드를 호출하면서 트랜잭션이 적용된다. 같은 클래스 안에서 `this.create()`처럼 호출하면 기본 프록시 방식에서는 적용되지 않는다.

기본 전파 속성은 `REQUIRED`다. 이미 바깥 트랜잭션이 있으면 참여하고 없으면 새로 시작한다. 따라서 다른 Service를 연속 호출하는 것 자체가 문제라기보다, 두 작업을 감싸는 바깥 트랜잭션이 있는지가 중요하다.

[공식 문서 — Spring @Transactional](https://docs.spring.io/spring-framework/reference/data-access/transaction/declarative/annotations.html)


## 2. commit / rollback

- **commit:** 트랜잭션의 변경을 최종 확정한다.
- **rollback:** 트랜잭션에서 수행한 변경을 취소한다.
- **flush:** 영속성 컨텍스트의 변경을 SQL로 DB에 보내는 단계다. 최종 확정인 commit과 다르다.

이번 코드에서 rating을 `saveAndFlush()`한 뒤 favorite 저장이 실패하더라도, 두 작업이 같은 트랜잭션이라면 rating도 취소되어야 한다. Spring의 기본 설정은 `RuntimeException`과 `Error`가 밖으로 전파될 때 rollback한다. 모든 checked exception이 자동 rollback되는 것은 아니며 필요하면 `rollbackFor`를 지정한다. 예외를 잡고 정상 반환하면 의도한 실패 전파가 사라질 수 있다.

[공식 문서 — Spring rollback 규칙](https://docs.spring.io/spring-framework/reference/data-access/transaction/declarative/rolling-back.html)


## 3. 원자성(Atomicity)

트랜잭션 안의 작업을 **모두 반영하거나 모두 취소하는 성질**이다. “평점 + 즐겨찾기”를 요청했는데 평점만 남는 부분 성공을 막는다.

중복 요청을 사전 검사에서 거절하는 테스트는 저장 자체가 시작되지 않은 경우다. 실제 rollback을 입증하려면 **첫 번째 INSERT가 실행된 후 두 번째 INSERT를 실패시키고**, 트랜잭션이 끝난 뒤 새 조회에서 첫 데이터도 없는지 확인해야 한다. 이를 위한 `Week08DatabaseIntegrationTests`를 작성했으며 실제 MySQL 실행은 남아 있다.

[공식 문서 — MySQL InnoDB와 ACID](https://dev.mysql.com/doc/refman/8.4/en/mysql-acid.html)


## 4. ACID

| 성질 | 의미 | 이번 미션에 적용 |
| --- | --- | --- |
| A — Atomicity, 원자성 | 전부 성공하거나 전부 취소 | 평점과 즐겨찾기 동시 저장 |
| C — Consistency, 일관성 | 정의한 무결성 규칙을 만족하는 상태로 전이 | 회원 FK, score 범위, 복합 UNIQUE 유지 |
| I — Isolation, 격리성 | 동시 트랜잭션의 상호 영향을 격리 수준에 따라 제어 | 사전 조회 뒤 다른 요청이 끼어들 수 있다는 점 고려 |
| D — Durability, 지속성 | commit한 변경을 지속적으로 보존 | DB의 로그·저장 설정이 뒷받침하는 확정 데이터 보존 |

트랜잭션이 자동으로 모든 요청을 완전히 순차 실행시키는 것은 아니다. 격리 수준과 제약 조건을 함께 고려해야 한다. 일관성도 DB가 서비스 규칙을 스스로 추론한다는 뜻이 아니라, 개발자가 정의한 제약과 로직이 함께 지킨다는 의미다.

[공식 문서 — MySQL InnoDB와 ACID](https://dev.mysql.com/doc/refman/8.4/en/mysql-acid.html)


## 5. UNIQUE 제약 조건

동일한 키 값의 중복 저장을 DB에서 막는다. 즐겨찾기는 영화 하나가 아니라 **회원과 영화의 관계**이므로 `(member_id, movie_id)`를 한 쌍으로 묶는다.

```sql
CONSTRAINT uk_favorite_member_movie UNIQUE (member_id, movie_id)
```

회원 A와 회원 B가 각각 영화 550을 즐겨찾기하는 것은 허용하지만, A가 영화 550을 두 번 등록하는 것은 거절한다. `movie_id`만 UNIQUE로 만들면 다른 회원의 정상 등록까지 막게 된다.

서버의 `exists` 사전 검사는 명확한 409 응답을 주기 위한 것이고, DB 제약은 두 요청이 동시에 사전 검사를 통과해도 중복 행을 막는 안전장치다. 이번 구현은 DB 제약 위반도 `409 FAVORITE409_1`로 변환한다.

[공식 문서 — MySQL UNIQUE 인덱스](https://dev.mysql.com/doc/refman/8.4/en/create-index.html)


## 6. 낙관적 잠금(Optimistic Locking)

데이터를 읽은 뒤 다른 트랜잭션이 먼저 수정했는지 저장 시점에 확인하는 방식이다. JPA에서는 일반적으로 엔티티의 `@Version` 필드를 사용한다.

예를 들어 두 요청이 version=3인 평점을 읽었을 때, 첫 요청이 수정하여 version=4가 되면 두 번째 요청은 오래된 version=3을 기준으로 덮어쓰지 못하도록 충돌을 감지한다. 따라서 수정 내용이 사라지는 lost update를 방지하는 데 쓰인다.

**낙관적 잠금은 동일한 즐겨찾기 행의 중복 INSERT를 막는 복합 UNIQUE와 목적이 다르다.** 이번 미션에서는 개념을 정리했으며 `@Version`을 실제 엔티티에 추가하지는 않았다. 충돌 발생 시 재조회·재시도 정책도 별도로 설계해야 한다.

[공식 문서 — Jakarta Persistence 3.4.1·3.4.2](https://jakarta.ee/specifications/persistence/3.1/jakarta-persistence-spec-3.1.html)


# 학습 정리

> 
**1. 평점만 저장되고 즐겨찾기가 저장되지 않으면 왜 문제인가?**

사용자가 요청한 작업은 “평점과 즐겨찾기를 함께 저장”하는 하나의 행동이다. 일부만 저장되면 사용자는 실패 메시지를 보고 다시 요청하지만, 이미 남은 평점 때문에 중복 오류를 만날 수도 있다. 두 저장을 하나의 트랜잭션으로 묶어 부분 성공을 방지해야 한다.

**2. 서버 중복 검사와 DB UNIQUE를 함께 두는 이유는?**

서버 검사는 중복 상황을 서비스 오류 코드로 안내한다. 하지만 동시에 들어온 요청이 모두 “없음”을 확인할 수 있으므로 사전 검사만으로는 부족하다. DB의 복합 UNIQUE가 최종 중복을 막고, 제약 위반도 공통 409 응답으로 처리해야 한다.

**이번 구현에서 정리한 흐름**

토큰 검증 → 회원 ID 전달 → 입력·중복 검사 → 두 저장 → commit 또는 rollback의 책임을 구분했다. 특히 flush와 commit을 혼동하지 않아야 한다. DB 없는 계약 검사 18개는 통과했으며, 실제 MySQL에서 두 번째 INSERT 실패 후 첫 INSERT까지 취소되는지는 준비한 통합 테스트로 추가 확인해야 한다.


# 트러블 슈팅

## ⚡이슈 No.1 — 즐겨찾기 DB 중복 오류 매핑 누락 보완

**이슈**

7주차 예외 핸들러를 확인하니 회원·평점 UNIQUE는 처리하지만 `uk_favorite_member_movie`는 처리하지 않았다. 그대로 확장하면 사전 검사 이후에 발생한 DB 즐겨찾기 중복이 기본 500으로 분류될 수 있었다. 실제 동시 요청으로 관측한 장애가 아니라 **코드 검토에서 발견한 누락**이다.

**문제**

서비스의 exists 사전 검사만으로 동시 중복 요청을 막을 수 없다. DB UNIQUE가 중복을 차단하더라도 해당 제약 이름을 서비스 오류 코드로 변환해야 한다.

**해결**

`ApiExceptionHandler.handleIntegrity()`에 `uk_favorite_member_movie → 409 FAVORITE409_1` 매핑을 추가했다. 제약 이름에 테이블 접두사가 포함되는 형태까지 단위 검사로 확인했다. 실제 MySQL 동시 요청 검증은 아직 수행하지 않았다.

**참고레퍼런스**

- [MySQL UNIQUE](https://dev.mysql.com/doc/refman/8.4/en/create-index.html)
- 구현: `study/src/main/java/com/umc/movie/exception/ApiExceptionHandler.java`


## ⚡이슈 No.2 — 정상 요청을 기대한 계약 검사에서 400 발생

**이슈**

토큰의 회원 ID를 body/query의 memberId로 덮어쓸 수 없는지 검사할 때, 정상 201 대신 400이 나왔다.

**문제**

DB 없는 standalone MockMvc 검사에서 직접 만든 ObjectMapper가 기본적으로 알 수 없는 필드를 거절했다. 실제 Spring Boot의 기본 설정과 달라, 무시되어야 하는 추가 memberId 필드가 JSON 오류로 처리됐다. 테스트 환경 설정 차이였다.

**해결**

검사 ObjectMapper에 `FAIL_ON_UNKNOWN_PROPERTIES=false`를 적용해 기존 Spring Boot 기본 설정과 맞췄다. `ACCEPT_FLOAT_AS_INT=false`는 운영 설정과 동일하게 유지했다. 수정 후 body/query memberId=999를 넣어도 실제 저장에 사용되는 회원은 토큰의 7번 회원임을 확인했다. 전체 DB 없는 검사 18개가 통과했다.

추가로 실패를 강제로 주입하는 mock 재설정에서 기존 Answer가 먼저 실행되는 문제는 `when(...).thenThrow(...)` 대신 `doThrow(...).when(...)`으로 수정했다.

**참고레퍼런스**

- 구현·검증: `study/src/test/java/com/umc/movie/Week08ContractTests.java`
- 검사 결과: `results/week08-backend-offline-verification.json`


## ⚡이슈 No.3 — DB·Gradle 실행 환경 제한

**이슈**

MySQL용 Docker/Colima 소켓이 없었고, Colima 시작 시 설정 파일 쓰기가 `Operation not permitted`로 실패했다. Gradle도 내부 FileLockContentionHandler 소켓 생성에서 같은 권한 오류로 실행되지 않았다.

**문제**

현재 실행 환경의 파일·소켓 제한이다. API의 비즈니스 로직이나 DB 비밀번호 오류로 확인된 것은 아니다.

**해결 및 현재 상태**

Java 21의 javac와 기존 의존성 캐시를 사용해 전체 운영·테스트 소스를 컴파일했다. Mockito는 오프라인 검사에서 인터페이스 proxy mock maker를 사용해 Java agent 부착 없이 동작시켰다. 서버 소켓과 DB가 필요 없는 계약 검사 13개·JWT 검사 5개를 통과했다.

**제한은 아직 해소되지 않았다.** 실제 MySQL rollback, HTTP 요청, Swagger UI는 미검증이다. 사용자의 일반 터미널에서 재현할 `./run-local.sh test`, `./run-local.sh serve`, Postman 검증 실행 파일을 준비했다. 실행하지 않은 항목을 완료 처리하지 않았다.

**참고레퍼런스**

- 실행 안내: `study/README.md`
- 오프라인 검사: `study/scripts/offline-check.py`
- 실제 요청 검사: `results/week08-backend-run.py`


## ⚡이슈 No.4 — 사전 중복 검사와 실제 rollback 증명을 구분

**이슈**

이미 즐겨찾기한 영화를 영화 기록으로 다시 요청하면 409가 발생하지만, 이 응답만으로 “평점 저장 후 rollback되었다”고 결론내릴 수 없었다.

**문제**

중복 사전 검사가 두 INSERT보다 먼저 실행되므로 해당 시나리오는 저장 전 거절이다. 또한 테스트 자체의 `@Transactional` 자동 rollback에 기대면 서비스 트랜잭션이 실제로 동작하는지 가릴 수 있다.

**해결**

별도 DB 통합 테스트에서 favorite의 사전 검사 결과만 false로 고정했다. 실제 rating INSERT 후 실제 favorite INSERT가 UNIQUE 위반으로 실패하게 하고, 서비스 호출 종료 뒤 rating이 없고 기존 favorite는 유지되는지 조회하도록 작성했다. 검사 클래스에는 `@Transactional`을 붙이지 않았다. 준비한 테스트는 컴파일되었으나 **실제 DB 실행은 아직 남아 있다.**

**참고레퍼런스**

- [Spring rollback 규칙](https://docs.spring.io/spring-framework/reference/data-access/transaction/declarative/rolling-back.html)
- `study/src/test/java/com/umc/movie/Week08DatabaseIntegrationTests.java`


