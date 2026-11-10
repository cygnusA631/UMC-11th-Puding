# 4주차 Spring ORM·API 미션 기록

## 3주차 과제와의 연결

3주차에는 `umc_week03_library` DB에 `JdbcTemplate`과 Raw SQL로 도서 목록·등록, 분류별 조회, 대여 등록 API를 구현했다. 4주차는 그 프로젝트와 DB를 이어 사용하며 도서 기능에 ORM과 DTO를 도입한다. 기존 데이터와 API 경로를 유지하므로 3주차와 4주차 결과를 같은 DB에서 확인할 수 있다. 도서·대여 등록 요청은 그 DB를 실제로 변경한다.

## 요구사항을 나누고 적용한 과정

1. `book.category_id`가 `category.category_id`를 참조하는 기존 스키마를 기준으로 `Book`과 `Category` Entity를 구성하고, 도서에서 분류로 가는 `@ManyToOne` 관계를 표현한다. 스키마를 새로 적재하거나 3주차 데이터를 초기화하지 않는다.
2. 도서 조회는 Entity를 그대로 반환하는 대신 응답 DTO로 변환한다. 생성 시각 열이 없으므로 `book_id` 내림차순을 등록 최신순의 기준으로 사용한다.
3. 도서 등록은 요청 DTO로 `categoryId`, `title`, `description`을 받고 제목 등의 필수 입력을 검증한다. 유효하지 않은 제목은 HTTP 400, 존재하지 않는 분류는 HTTP 404로 처리하며 정상 등록은 HTTP 201로 응답한다.
4. 선택 검색 기능으로 `GET /books?keyword=`를 제공한다. 검색어가 있을 때 제목을 대상으로 검색하며, 일치하는 도서가 없으면 빈 배열을 반환한다.
5. 3주차의 `GET /books/category/{categoryId}`와 `POST /rentals` 경로를 유지한다. 변경된 도서 저장·조회 방식이 기존 사용 흐름에도 영향을 주지 않는지 함께 확인한다.

## Raw SQL과 ORM 비교

3주차 `JdbcTemplate` 방식에서는 `SELECT`·`INSERT` SQL과 `?` 파라미터, 조회 결과를 다루는 코드를 직접 작성했다. 4주차 JPA 방식에서는 `Book`·`Category` Entity가 테이블과 관계를 나타내고, Repository가 저장·조회 작업을 담당한다. Raw SQL은 실행할 쿼리가 코드에 드러나 조건과 결과를 직접 조정하기 쉽다. ORM은 행과 객체 사이의 반복 작업을 줄여 주지만, 다대일 관계를 읽을 때 발생하는 실제 SQL과 로딩 시점을 점검해야 한다. 요청·응답 DTO는 DB 구조와 API 계약을 분리하고, 요청 검증과 응답 필드 관리를 명확하게 한다.

## 실행·검증 기록

- 2026-10-03(현지 시각), Java 21에서 `./gradlew test --no-daemon` 통과: 기존 애플리케이션 컨텍스트 테스트 1개와 `BookApiIntegrationTests` 5개, 총 6개다. 기존 3주차 DB에 연결했고, JPA의 `ddl-auto: validate`로 테이블 매핑을 확인했다. 분류별 조회가 3주차처럼 도서 ID 오름차순을 유지하는지도 검증했다.
- 같은 날 포트 18080의 실제 서버에서 `GET /books`는 HTTP 200과 `bookId` 5, 4, 3, 2, 1 순서를 반환했다. 이어 `POST /books`는 HTTP 201과 새 도서 `bookId=9`, 제목 `UMC 4주차 ORM 실습 검증 2026-10-03`, `categoryName=문학`, `isAvailable=true`를 반환했다.
- 키워드 일치 검색은 HTTP 200과 도서 ID 9를 반환했고, 일치하지 않는 검색은 HTTP 200과 `[]`를 반환했다. 공백 제목은 HTTP 400·`INVALID_REQUEST`, 없는 분류 ID `99999999`는 HTTP 404·`CATEGORY_NOT_FOUND`를 반환했다.
- 기존 경로 `GET /books/category/1`은 HTTP 200과 새 도서 ID 9가 포함된 목록을 반환했다. `POST /rentals`에 `userId=1`, `bookId=9`를 보내 HTTP 201을 확인했다. 실제 POST 요청으로 추가된 도서와 대여 행은 기존 `umc_week03_library` DB에 남아 있다.
- 위 결과로 도서·분류 Entity 관계, DTO 응답과 검증, 최신순 조회, 도서 등록, 키워드 검색, 기존 분류 조회·대여 등록 경로의 동작을 확인했다.
- Postman 화면 캡처: **사용자 직접 촬영·첨부 대기**. 캡처 파일은 아직 저장소에 반영되지 않았다.

## 문제 해결 (Issue → Problem → Solution)

- **Issue:** 첫 `./gradlew test --no-daemon` 실행이 실패했다.
- **Problem:** Colima와 MySQL 컨테이너가 중지돼 DB 연결을 만들 수 없었다.
- **Solution:** `colima start`와 `docker start umc-week02-mysql`로 DB를 시작한 뒤 테스트를 다시 실행해 6개가 모두 통과했다.

## 사용자가 직접 캡처할 화면

핵심 코드 증빙은 GitHub 링크를 대신해 `entity/Book.java`, `entity/Category.java`, `dto/CreateBookRequest.java`, `dto/BookResponse.java`, `repository/BookRepository.java`, `repository/CategoryRepository.java`, `service/BookService.java`, `controller/BookController.java`를 캡처해 첨부한다. 모두 `src/main/java/com/umc/study` 아래에 있다.

각 화면에서 요청 메서드·URL, POST의 JSON 본문, 응답 상태 코드와 응답 본문이 한눈에 보이도록 캡처한다. 이미 DB에 저장된 도서 `bookId=9`, 제목 `UMC 4주차 ORM 실습 검증 2026-10-03`을 목록·검색 화면에 사용할 수 있다. 등록 성공 화면을 직접 찍으려면 Postman에서 새 제목으로 POST를 다시 보내야 하며, 그 요청은 DB에 새 행을 추가한다.

1. **전체 목록 성공:** `GET /books` → HTTP 200. `bookId=9`가 이전 도서보다 앞에 오는 최신순을 보여 준다. 새 도서를 더 등록했다면 그 도서가 맨 앞에 올 수 있다.
2. **도서 등록 성공:** `POST /books` → HTTP 201. `categoryId=1`, 새 제목, `description`을 담은 JSON 본문과 반환된 `bookId`, `categoryName`, `isAvailable`을 함께 보여 준다.
3. **제목 검증 오류:** `POST /books`에서 공백 제목 입력 → HTTP 400과 `INVALID_REQUEST`.
4. **없는 분류 오류:** `POST /books`에서 실제로 존재하지 않는 `categoryId=99999999` 입력 → HTTP 404와 `CATEGORY_NOT_FOUND`.
5. **키워드 검색 성공:** `GET /books?keyword=ORM` → HTTP 200과 `bookId=9`가 포함된 목록. 새로 등록한 제목으로 검색해도 된다.
6. **키워드 검색 빈 결과:** `GET /books?keyword=__umc_week04_no_match_20261003__` → HTTP 200과 `[]`.

3주차 기능이 계속 동작하는 근거도 함께 제출하려면 `GET /books/category/1`의 HTTP 200과 `POST /rentals`의 HTTP 201 화면을 추가할 수 있다. 대여 등록은 `userId=1`, `bookId=9`로 요청할 수 있으며, 다시 보내면 DB에 대여 행이 추가된다.
