# 8주차 백엔드 직접 캡처

프론트 화면 캡처와 별개다. 먼저 `../../study`가 아니라 **`Puding/Week08/study`**에서 README의 `./run-local.sh test`, `./run-local.sh serve`를 진행한다. 현재 실제 DB·HTTP 실행은 미검증이므로 응답을 확인하면서 촬영한다.

Postman에서 `../week08-backend.postman_collection.json`을 Import하고 baseUrl=`http://localhost:8088`을 확인한다. 01~04로 합성 회원 A/B와 토큰을 준비한다. 비밀번호와 전체 Authorization 토큰은 가린다. 요청 Method·URL·Body·응답 상태·JSON이 함께 보여야 한다.

| 번호 | 실행할 요청 / 화면 | 촬영할 내용 |
| --- | --- | --- |
| ① | 요청 08 | POST /favorites, body movieId만, 201 COMMON201, favoriteId/createdAt |
| ② | 요청 09 | 같은 요청 재전송, 409 FAVORITE409_1 |
| ③ | 요청 10 → 11 | GET /favorites에서 238, 550 최신순 목록 |
| ④ | 요청 07 / 12 | GET /favorites/550 등록 전 false, 등록 후 true |
| ⑤ | 요청 17 → 18 | DELETE 성공 200/result:null, 이후 false |
| ⑥ | 요청 23 | POST /movie-records body와 201, result.rating/favorite 모두 표시 |
| ⑦ | MovieRecordService.java | @Transactional부터 rating/favorite 저장까지, 아래 한 문장 설명 |
| ⑧ | 요청 05 / 15 / 21 | 토큰 없음 401, 다른 회원 관계 삭제 404, movieId=0 입력 오류 400 |
| ⑨ | 요청 24 → 25 → 26 | 평점 중복/즐겨찾기 중복 409와 실패한 영화 238의 평점이 없는 목록. 이것만으로 실제 rollback 증명은 아님 |
| ⑩ | Gradle 검사 보고서 | Week08DatabaseIntegrationTests 두 번째 INSERT 실패 후 rating이 남지 않는 검사 PASS |
| ⑪ | /docs/swagger-ui.html | API 5개, Authorize, 공개 인증 준비 API가 보이는 전체 화면 |
| ⑫ | Swagger POST /movie-records 펼침 | 요청 예시, 201/400/401/404/409 응답 예시 및 Bearer 인증 |

⑦에 붙일 설명: “평점과 즐겨찾기는 한 번의 영화 기록 요청이므로, 둘 중 하나가 실패하면 앞서 저장한 데이터도 rollback하도록 하나의 트랜잭션으로 묶었다.”

- [ ] ①~⑦ 필수 캡처를 노션의 같은 번호에 첨부
- [ ] ⑧~⑩ 실패·검증 보충 캡처 첨부
- [ ] ⑪~⑫ 선택 Swagger 캡처 첨부
- [ ] 스터디 인증샷은 워크북 상단에 별도 첨부
- [ ] 마지막 32~38 요청으로 테스트 즐겨찾기·평점 정리
- [ ] Git 커밋·푸시 후 코드 링크 확인 및 과제 제출

01을 다시 실행하면 새 계정 변수로 바뀐다. 먼저 필요한 캡처를 끝내고 정리 요청까지 실행한 뒤 재시작한다. ⑥의 영화 기록 성공 예시는 movieId=680이며, 문서의 238 예시는 구조 설명용이다.
