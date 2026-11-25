# 8주차 — TanStack Query로 서버에 데이터 요청하기

## Spring Boot 백엔드 — 서비스의 핵심 기능 만들기

- [백엔드 구현·실행 안내](study/README.md)
- [백엔드 미션 기록](study/docs/mission-record.md)
- [백엔드 캡처 체크리스트](results/screenshots/backend-README.md)
- [백엔드 Notion 워크북](https://app.notion.com/p/f9a5056fdfa983e1a40b011c074c3cf3)

즐겨찾기 API 4개와 영화 기록 API, 복합 UNIQUE 오류 처리, Swagger 문서를 구현했다. Java 전체 소스 컴파일과 DB 없는 검사 18개, Postman 요청 40개 lint가 통과했다. 실행 환경의 Colima 파일 권한·Gradle 내부 소켓 제한으로 실제 MySQL rollback/HTTP/Swagger 브라우저 확인은 남아 있다. `study/run-local.sh`와 Postman 검증 요청을 준비했으며 제출용 캡처·Git 푸시·과제 제출은 별도다.

## React 프론트 — TanStack Query

7주차 React 앱을 기반으로 인증·회원 정보·즐겨찾기·평점 API를 연결했다. 코드와 기록은 이 Week08 폴더에서 관리한다.

- [실행 및 구현 안내](react/README.md)
- [캡처 체크리스트](results/screenshots/README.md)
- [모의 HTTP 자동 검사 결과](results/automated-checks.json)
- [실제 API 브라우저 검증 결과](results/browser-verification.json)
- [Notion 워크북](https://app.notion.com/p/f505056fdfa982ef835701d0fc17a672)

## 완료와 남은 작업

- 구현: 회원가입 useMutation, 로그인·토큰 저장, 공통 인증 Layout, 내 정보 조회·수정, 즐겨찾기 4개 API, 평점 조회·등록·수정·삭제.
- 선택 미션: invalidateQueries/setQueryData 비교, mutationOptions 분리.
- 검증: 프로덕션 빌드, TypeScript 검사, 모의 HTTP 기반 자동 검사 16개 통과.
- 실제 확인: 가입·로그인·닉네임 수정·즐겨찾기 추가/해제·평점 등록/수정/삭제·새로고침 유지·로그아웃·계정 전환. 390px 로그인·마이페이지 폭과 마이페이지 시각 배치 확인.
- 미확인: TMDB 토큰 설정 후 영화 정보, Network의 정확한 상태·요청 횟수, Offline·토큰 만료 브라우저 재현.
- 직접 수행: 캡처 10개 첨부, Git 커밋·푸시와 과제 제출.

에이전트 실행 환경에서는 listen EPERM이 발생했지만, 사용자 터미널에서 서버를 실행한 뒤 실제 API 브라우저 검증을 진행했다. 모의 자동 검사와 실제 브라우저 확인은 별도 보고서로 구분한다. 합성 테스트 계정 2개를 사용했고 테스트 즐겨찾기·평점은 제거했으며 마지막에는 로그아웃했다. 비밀번호·토큰은 보고서에 기록하지 않았다.
