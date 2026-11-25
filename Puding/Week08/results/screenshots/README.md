# 직접 캡처 및 확인 체크리스트

```sh
cd /Users/moongawon/MY_Work/Puding/Week08/react
node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5178
```

브라우저에서 http://127.0.0.1:5178 로 접속한다. 주요 기능은 실제 서버·브라우저에서 확인했다(browser-verification.json 참고). 아래 항목은 사용자가 직접 다시 확인하며 제출용 캡처를 남길 순서다. Network 요청 횟수, Offline·만료 토큰 재현, TMDB 토큰 설정 후 영화 정보 확인은 남아 있다. 노션 필수·선택 미션 토글에 같은 번호로 첨부 위치를 남겼다. 비밀번호와 Authorization/accessToken 전체는 가린다.

| 번호 | 화면 | 확인할 내용 |
| --- | --- | --- |
| ① | /signup | 중복 확인 → 제출 중 비활성화 → 성공, POST /v8/members body/응답 |
| ② | /login → 홈 | 잘못된 비밀번호 오류 후 재시도, 성공 후 닉네임, 새로고침 유지, /login 재접근 시 홈 이동 |
| ③ | 에디터 + /my, /my/edit | (authenticated)/_auth 폴더, beforeLoad·Outlet, 로그아웃 시 /login 이동 |
| ④ | /my/edit + Network | 초기 조회 후 목록 지우기 → PATCH 성공, 헤더 닉네임 변경, 추가 GET /members/me 없음 |
| ⑤ | /movies/550 → /my | 즐겨찾기 POST 성공, GET 여부·목록 갱신 |
| ⑥ | 즐겨찾기 해제 | DELETE 경로의 movieId, GET 재조회, 목록·아이콘·빈 상태 |
| ⑦ | 영화 상세 평점 | POST → PATCH → DELETE와 각 화면 결과, comment 유지 |
| ⑧ | 요청 실패 | Offline 실패·입력 유지·버튼 복구 후 온라인 재시도, 인증 401 시 토큰 제거 |
| ⑨ | 계정 전환 | A에서 로그아웃 → B 로그인, A 캐시가 남지 않음, 로그아웃 상태의 무한 로딩 없음 |
| ⑩ | Network·Query Devtools | setQueryData와 invalidateQueries의 GET 유무 비교 |

- [ ] ①~⑩ 실제 동작 확인·캡처 후 노션 첨부
- [ ] 스터디 인증샷은 기존 인증샷 영역에 별도로 첨부
- [ ] 모바일 폭에서 입력창·버튼·영화 카드가 넘치지 않는지 확인
- [x] 실제 발급 토큰의 sub로 회원별 평점 조회·수정 흐름 확인 (클라이언트의 추출은 인증 검증이 아님)
- [ ] Git 커밋·푸시 후 제출 링크를 채우고 과제 제출

Network 비교 시 페이지 초기 로딩 요청이 끝난 후 로그를 지운다. 창 포커스 전환·새로고침·staleTime 만료로 발생하는 요청은 mutation이 유발한 추가 요청과 구분한다. Offline 테스트가 끝나면 설정을 원래대로 되돌린다.

모의 자동 검사 16개와 실제 브라우저 관찰 기록을 구분한다. 주요 동작이 확인됐더라도 제출용 캡처가 자동으로 첨부된 것은 아니다.
