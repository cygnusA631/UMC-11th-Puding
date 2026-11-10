# 4주차 Spring ORM·API 실습

3주차 Spring 프로젝트를 이어서 도서 API에 JPA Entity, 연관 관계, 요청·응답 DTO를 적용한 실습입니다. Java 21, Spring Boot 3.5.0, Gradle, MySQL을 사용합니다. 3주차의 분류별 도서 조회와 대여 등록 API도 계속 사용할 수 있도록 유지합니다.

## 실행 준비

2주차 스키마와 초기 데이터를 복사해 만든 **`umc_week03_library`** DB를 그대로 사용합니다. 3주차에서 추가한 도서와 대여도 이 DB에 남아 있으므로 스키마·초기 데이터를 다시 적재하지 마세요. DB가 아직 없다면 [3주차 실행 안내](../../Week03/study/README.md)에 따라 MySQL을 준비하고 3주차 프로젝트에서 `python3 setup_db.py`를 한 번 실행합니다. 이 컴퓨터의 MySQL 연결 주소는 `127.0.0.1:13306`이며, 다른 환경에서는 포트를 알맞게 바꿔야 합니다.

이 컴퓨터에는 기존 MySQL 비밀번호를 사용하는 `.env`가 준비되어 있습니다. 다른 컴퓨터에서는 `.env.example`을 복사하고 `DB_PW`를 본인의 비밀번호로 설정합니다. `.env`는 Git에 포함되지 않습니다.

```sh
cd /Users/moongawon/MY_Work/Puding/Week04/study
cp -n .env.example .env
# macOS Homebrew로 Java 21을 설치한 경우
export JAVA_HOME="$(brew --prefix openjdk@21)/libexec/openjdk.jdk/Contents/Home"
set -a
source .env
set +a
./gradlew test --no-daemon
./gradlew bootRun
```

Java 21이 이미 설정된 환경이라면 `JAVA_HOME` 줄은 생략할 수 있습니다. 이 컴퓨터에서 DB 연결이 실패하면 `colima start`와 `docker start umc-week02-mysql`로 MySQL을 시작한 뒤 다시 실행합니다. 서버 주소는 `http://localhost:8080`입니다. 기본 경로 `/`가 404여도 API 경로 `/books`로 요청하면 됩니다.

## API 사용

- `GET /books`: 전체 도서를 응답 DTO로 반환합니다. 기존 스키마에 생성 시각 열이 없어 `book_id` 내림차순을 등록 최신순으로 사용합니다.
- `GET /books?keyword=검색어`: 제목에 검색어가 들어간 도서를 최신순으로 반환합니다. 결과가 없으면 HTTP 200과 빈 배열을 반환합니다.
- `POST /books`: `categoryId`, `title`, `description`을 받아 도서를 등록하고 HTTP 201과 응답 DTO를 반환합니다. 제목이 비어 있거나 공백뿐이거나 100자를 넘으면 HTTP 400, 존재하지 않는 분류 ID면 HTTP 404를 반환합니다.
- `GET /books/category/{categoryId}`: 3주차의 분류별 도서 조회 경로이며 도서 ID 오름차순을 유지합니다.
- `POST /rentals`: 3주차의 도서 대여 등록 경로입니다. `userId`와 `bookId`를 받으며 DB에 새 대여를 기록합니다.

도서와 분류는 JPA `Book` ↔ `Category`의 다대일(`@ManyToOne`) 관계로 연결합니다. 요청 DTO에서 입력값을 검증하고, 응답 DTO는 `bookId`, `title`, `description`, `categoryName`, `isAvailable`을 반환합니다. JPA는 기존 스키마를 `ddl-auto: validate`로 확인합니다. 도서 등록과 대여 등록 요청은 실제 DB를 변경하므로 반복 실행할 때 행이 늘어납니다.

```sh
curl -i http://localhost:8080/books
curl -i 'http://localhost:8080/books?keyword=ORM'
curl -i -X POST http://localhost:8080/books \
  -H 'Content-Type: application/json' \
  -d '{"categoryId":1,"title":"UMC 4주차 ORM 화면 캡처","description":"ORM으로 도서 등록하기"}'
curl -i -X POST http://localhost:8080/books \
  -H 'Content-Type: application/json' \
  -d '{"categoryId":1,"title":" ","description":"제목 검증"}'
curl -i -X POST http://localhost:8080/books \
  -H 'Content-Type: application/json' \
  -d '{"categoryId":99999999,"title":"없는 분류 테스트","description":"분류 ID 검증"}'
curl -i 'http://localhost:8080/books?keyword=__umc_week04_no_match_20261003__'
curl -i http://localhost:8080/books/category/1
curl -i -X POST http://localhost:8080/rentals \
  -H 'Content-Type: application/json' \
  -d '{"userId":1,"bookId":1}'
```

2026-10-03 Java 21에서 `./gradlew test --no-daemon`의 6개 테스트가 통과했습니다. 같은 날 포트 18080에서 실제 HTTP 요청으로 도서 목록·등록·검증 오류·검색 및 3주차 API를 확인했으며, 등록한 도서 `bookId=9`와 대여 1건은 기존 DB에 남아 있습니다. 사용자가 화면을 캡처할 때는 기본 포트 8080에서 서버를 실행해도 됩니다.

3주차에는 `JdbcTemplate`의 SQL 문자열로 `book` 테이블을 직접 조회하고 저장했습니다. 4주차에는 `Book` Entity와 JPA Repository를 통해 같은 테이블을 객체로 다루며, 도서가 속한 분류를 `@ManyToOne`으로 표현합니다. SQL 방식은 조회 조건과 결과 열을 직접 통제하기 쉽지만, SQL과 행·객체 매핑을 개발자가 작성해야 합니다. ORM 방식은 반복되는 저장·조회 및 관계 매핑을 줄여 주지만, 실제 생성되는 쿼리와 연관 객체 로딩을 이해하고 확인해야 합니다.

요구사항 분해, 검증 기록, 직접 찍어야 하는 화면 목록은 [미션 기록](docs/mission-record.md)에 정리했습니다.
