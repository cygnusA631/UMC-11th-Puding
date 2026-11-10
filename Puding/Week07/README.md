# 7주차 — 인증과 로그인한 사용자 구분

## Spring Boot 백엔드

`study/`는 6주차 서버를 확장한 별도 프로젝트다. 로그인 JWT 발급, 내 정보 조회·수정, 토큰 기반 평점 등록·수정·삭제, 소유권 검증, `@LoginMember`를 구현한다. 기존 6주차 DB와 코드는 유지하고 `umc_movie_week07`을 사용한다. 서버 기본 포트는 `8087`이다.

- [서버 실행과 API 안내](study/README.md)
- [백엔드 미션 기록](study/docs/mission-record.md)
- [백엔드 캡처 순서](results/screenshots/backend-README.md)

백엔드 테스트 17개와 실제 HTTP 요청 32개·assertion 179개가 모두 통과했다. 60초 토큰은 실제 62초를 기다린 뒤 만료 응답을 확인했다. 기본 TTL은 3600초이며, 실습 후 서버와 DB 컨테이너를 종료했다. Postman Import 파일, 검증 JSON, 직접 촬영 안내는 `results/week07-backend-*`와 `results/screenshots/backend-README.md`에 있다. 소스·요청·보고서 묶음은 `results/week07-backend-deliverables.zip`이다.

- [캡처 06 — 어노테이션 적용 전후 코드 비교](results/screenshots/06-login-member-comparison.png)
- [캡처 07 — 내 정보 조회 200 응답](results/screenshots/07-login-member-me-200.png)

## React 프론트

6주차 프론트를 이어 회원가입과 로그인·내 정보 화면을 구현했다. 회원가입은 기존 6주차 Spring 서버에 연결했고, 로그인·내 정보는 7주차 미션 범위인 화면과 입력 상태를 구현했다.

- [프론트 실행·구현 안내](react/README.md)
- [직접 캡처할 위치와 순서](results/screenshots/README.md)
- [실제 API 브라우저 검증 11개 통과](results/week07-browser-verification.json)
- [서버 미연결 오류·입력 유지 검증 6개 통과](results/week07-unavailable-backend-browser-verification.json)

2026-11-10에 실제 서버로 가입 201, 중복 충돌 409 후 새 값으로 재시도 201, 중복 확인의 늦은 응답 무시, 오프라인 복구를 확인했다. 검증 과정에서 합성 테스트 회원 3명을 생성했다. 비밀번호 값과 토큰은 결과 파일에 저장하지 않는다.

필수 화면 캡처 주소는 `http://127.0.0.1:5177/login`, `/my`, `/my/edit`다. 회원가입은 `/signup`에서 확인한다. Figma 원본 대조와 직접 캡처·이미지 첨부는 남아 있다.

과제 코드는 저장소의 `Puding` 브랜치에서 관리한다. 미션 제출은 별도로 진행한다.
