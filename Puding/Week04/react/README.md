# UMCine — 4주차 Web Storage · Zustand

3주차 영화 앱을 별도 프로젝트로 이어서, 목록·검색·상세 화면의 북마크를 Zustand로 공유하고 `localStorage`에 저장합니다. 영화 데이터와 이미지·아이콘, TanStack Router 라우팅, Tailwind CSS 스타일은 이전 주차를 이어서 사용합니다.

## 실행

Node.js 22와 pnpm 11 기준입니다.

```sh
cd /Users/moongawon/MY_Work/Puding/Week04/react
pnpm install --frozen-lockfile
pnpm dev --port 5173 --strictPort
```

브라우저에서 `http://127.0.0.1:5173`을 엽니다. `pnpm typecheck`는 타입 검사, `pnpm build`는 타입 검사와 프로덕션 빌드를 수행합니다.

## 사용

- `/`: 영화 목록에서 북마크를 추가하거나 해제합니다.
- `/search?query=스파이더맨`: 검색 결과에서도 같은 영화의 북마크 상태를 확인하고 변경합니다.
- `/movies/1`: 영화 상세 화면에서도 북마크를 추가하거나 해제합니다.

북마크는 영화 ID 목록으로 저장됩니다. 어느 화면에서 변경해도 다른 화면에 같은 상태가 표시되며, 새로고침하거나 같은 브라우저에서 다시 열어도 복원됩니다. 검색어는 기존과 같이 URL의 `query`에 저장합니다.

## 핵심 구조

- `src/stores/bookmark-store.ts`: `bookmarkedIds`와 `toggleBookmark`, 저장·복원 설정
- `src/components/movies/bookmark-button.tsx`: 목록·검색·상세에서 공통으로 사용하는 북마크 버튼
- `src/utils/storage.ts`: 저장소 접근 오류와 잘못된 JSON 처리
- `src/pages/movies`: 각 화면과 공통 북마크 버튼 연결

## 저장 확인과 초기화

개발자 도구의 Application → Local Storage → `http://127.0.0.1:5173`에서 `umcine-bookmark-store` 키를 확인합니다. 예를 들어 영화 ID `1`만 북마크했다면 `{"state":{"bookmarkedIds":[1]},"version":1}`이 저장됩니다. 값을 처음부터 다시 확인하려면 이 키만 삭제한 다음 페이지를 새로고침합니다. 북마크가 없는 상태로 시작합니다.

`localStorage`는 프로토콜·호스트·포트를 포함한 origin별로 나뉩니다. `localhost:5173`, `127.0.0.1:5173`, 다른 포트의 저장소는 서로 다르므로 복원과 캡처는 같은 주소에서 확인합니다. 브라우저가 저장소 접근을 차단하면 현재 화면의 북마크 변경은 동작하지만 다음 실행까지 저장되지 않을 수 있습니다.

## 미션 기록

[미션 기록](docs/mission-record.md)에 요구사항, 핵심 코드와 검증 결과를 정리했습니다. 사용자가 직접 캡처할 수 있도록 목록·검색·상세·저장값·복원·삭제 후 초기화의 이미지 삽입 구역 6개를 남겼습니다.

2026-10-06 `pnpm install --frozen-lockfile`과 `pnpm build`가 통과했습니다. Chrome에서 화면 간 공유, 새로고침·브라우저 재실행 후 복원, 저장 키 삭제 후 초기화 등 15개 검증을 통과했습니다.
