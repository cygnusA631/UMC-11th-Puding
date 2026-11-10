# 4주차 Web Storage · Zustand 미션 기록

- [원문 워크북](https://app.notion.com/p/4-Web-Storage-Zustand-d165056fdfa98304b03b81b0cc937b24?source=copy_link)
- 작업일: 2026-10-06
- 실행 주소: `http://127.0.0.1:5173`

## 수행 내용

3주차 영화 앱을 `Week04/react`로 복사해 북마크 상태를 Zustand store로 옮겼습니다. 목록에서만 관리하던 화면 내부 상태를 제거하고 목록·검색·상세가 같은 영화 ID를 기준으로 북마크를 읽고 변경하도록 구성했습니다. 공통 `BookmarkButton`은 선택 여부에 따라 아이콘, `북마크 추가/해제` 이름, `aria-pressed`를 바꿉니다.

Zustand `persist`로 영화 ID 배열을 `localStorage`의 `umcine-bookmark-store` 키에 저장합니다. `partialize`로 `bookmarkedIds`만 저장하고 `merge`로 복원 시 실행 함수를 유지합니다. 새로고침 또는 같은 주소로 재접속하면 저장된 ID를 복원하며, 저장 키를 삭제하고 새로고침하면 빈 북마크 상태로 시작합니다. 기존 영화 데이터의 초기 북마크 값도 제거해 새 사용자는 모두 해제된 상태로 시작합니다.

잘못된 JSON이나 저장소 접근 오류는 `safeLocalStorage`에서 처리합니다. 복원할 ID는 현재 영화 데이터에 있는 정수만 허용하고 중복을 제거합니다. 브라우저가 저장을 차단해도 현재 화면에서 북마크를 변경할 수 있습니다.

## 핵심 코드

[bookmark-store.ts](../src/stores/bookmark-store.ts)의 상태 변경과 저장 설정입니다. `readBookmarkedIds`는 같은 파일에서 복원 값의 형태·영화 ID를 검증하고 중복을 제거합니다.

```ts
export const useBookmarkStore = create<BookmarkState>()(
  persist<BookmarkState, [], [], PersistedBookmarks>(
    (set) => ({
      bookmarkedIds: [],
      toggleBookmark: (movieId) => {
        if (!knownMovieIds.has(movieId)) return;

        set((state) => ({
          bookmarkedIds: state.bookmarkedIds.includes(movieId)
            ? state.bookmarkedIds.filter((id) => id !== movieId)
            : [...state.bookmarkedIds, movieId],
        }));
      },
    }),
    {
      name: BOOKMARK_STORAGE_KEY, // "umcine-bookmark-store"
      version: 1,
      storage: createJSONStorage(() => safeLocalStorage),
      partialize: (state) => ({ bookmarkedIds: state.bookmarkedIds }),
      merge: (persistedState, currentState) => ({
        ...currentState,
        bookmarkedIds: readBookmarkedIds(persistedState),
      }),
    },
  ),
);
```

[bookmark-button.tsx](../src/components/movies/bookmark-button.tsx)는 영화 하나의 선택 상태와 변경 함수를 selector로 구독합니다. 이 컴포넌트를 목록 카드·검색 결과·상세 화면에서 재사용합니다.

```tsx
const isBookmarked = useBookmarkStore((state) => state.bookmarkedIds.includes(movie.id));
const toggleBookmark = useBookmarkStore((state) => state.toggleBookmark);
```

저장 예시:

```json
{"state":{"bookmarkedIds":[1]},"version":1}
```

## 검증 기록

2026-10-06 확인 결과입니다. Chrome의 별도 프로필을 사용한 브라우저 검증 15개가 모두 통과했습니다.

- `pnpm install --frozen-lockfile`: 잠금 파일 기준 의존성 설치 통과.
- `pnpm build`: TypeScript 검사와 Vite 프로덕션 빌드 통과.
- 초기 북마크는 빈 배열입니다. 목록에서 영화 ID `1`, `3`을 추가했을 때 `{"state":{"bookmarkedIds":[1,3]},"version":1}`이 저장되었습니다.
- 목록 → 검색 → 상세 → 목록으로 이동하면서 같은 북마크 상태가 유지되었습니다. 검색에서 해제해도 상세로 이동하지 않았고, 검색·상세에서 해제한 결과가 목록에도 반영되었습니다.
- 새로고침 후 복원, 브라우저 프로세스를 완전히 종료하고 같은 프로필로 재실행한 후 복원을 확인했습니다. `umcine-bookmark-store` 키 삭제 후 새로고침하면 모두 해제되었습니다.
- 잘못된 JSON과 배열이 아닌 저장 값에서도 화면이 정상 실행되었습니다. 중복·문자열·음수·소수·존재하지 않는 ID는 제외하고 유효한 ID만 복원했습니다. 저장 값의 문자열이 `toggleBookmark` 실행 함수를 덮어쓰지 않았습니다.
- 저장소 읽기·쓰기에서 `SecurityError`가 발생하도록 재현해도 실행 중인 앱의 북마크 변경과 라우트 이동이 동작했습니다. 저장이 차단된 상황에서는 다음 실행까지의 유지가 보장되지 않습니다.
- 없는 영화 상세에서 안내가 표시되었습니다. 목록·검색은 390/700/1000/1440px에서 가로 넘침이 없었고, 브라우저 Console 오류·경고도 없었습니다.

아래 캡처 구역에는 이미지를 아직 넣지 않았습니다. 사용자가 직접 촬영한 이미지로 채우면 됩니다.

## 직접 캡처할 화면

아래 구역은 사용자가 직접 촬영한 이미지를 삽입하는 자리입니다. 모든 화면은 같은 브라우저의 `http://127.0.0.1:5173`에서 확인합니다. 저장소를 처음부터 비우려면 Application → Local Storage에서 `umcine-bookmark-store` 키만 삭제한 뒤 새로고침합니다.

### 1. 목록에서 북마크 추가

`/`에서 `스파이더맨: 브랜드 뉴 데이`의 북마크를 켭니다. 영화 제목과 활성 북마크 아이콘이 함께 보이도록 촬영합니다. 다음 검색·상세 화면에서도 같은 영화로 비교합니다.

> **이미지 삽입 위치:** 목록에서 영화 북마크가 활성화된 화면

<!-- 여기에 목록 북마크 추가 캡처를 삽입하세요. -->

### 2. 검색 결과에 상태 공유

`/search?query=스파이더맨`으로 이동합니다. 목록에서 선택한 영화의 북마크가 검색 결과에서도 활성화되어 있는지 확인합니다. 검색어·결과 영화 제목·북마크 버튼이 함께 보이도록 촬영합니다.

> **이미지 삽입 위치:** 검색 결과에 동일한 북마크가 반영된 화면

<!-- 여기에 검색 결과 북마크 공유 캡처를 삽입하세요. -->

### 3. 상세에서 북마크 해제

`/movies/1`로 이동해 북마크를 해제합니다. 영화 제목과 해제된 버튼이 보이도록 촬영합니다. 목록과 검색 결과로 돌아가 같은 영화의 북마크도 해제되었는지 확인합니다. 다음 저장·복원 캡처를 위해 다시 켭니다.

> **이미지 삽입 위치:** 상세 화면에서 북마크를 해제한 상태

<!-- 여기에 상세 북마크 해제 캡처를 삽입하세요. -->

### 4. Application에서 저장된 JSON 확인

북마크를 다시 켠 상태에서 개발자 도구의 Application → Local Storage → `http://127.0.0.1:5173`을 엽니다. `umcine-bookmark-store` 키와 영화 ID가 포함된 JSON 값이 보이도록 촬영합니다. 영화 1편만 선택했다면 배열에 해당 영화 ID `1`이 들어 있습니다.

> **이미지 삽입 위치:** 저장 키와 북마크 ID 배열이 보이는 Application 화면

<!-- 여기에 localStorage JSON 캡처를 삽입하세요. -->

### 5. 새로고침·브라우저 재실행 후 복원

북마크가 켜진 상태에서 페이지를 새로고침합니다. 이어서 브라우저를 완전히 종료하고 같은 프로필로 다시 실행해 `http://127.0.0.1:5173`을 엽니다. 두 경우 모두 선택 상태가 유지되는지 확인합니다. 복원된 영화 제목·활성 아이콘·주소가 함께 보이도록 촬영합니다. 두 장을 넣어도 됩니다.

> **이미지 삽입 위치:** 새로고침 후 복원 화면, 브라우저 재실행 후 복원 화면

<!-- 여기에 새로고침 및 브라우저 재실행 복원 캡처를 삽입하세요. -->

### 6. 저장 키 삭제 후 빈 상태

Application → Local Storage에서 `umcine-bookmark-store` 키만 삭제한 뒤 페이지를 새로고침합니다. 모든 영화의 북마크가 해제되었는지 확인합니다. 키를 지우는 장면과 초기화된 목록 화면을 함께 남기면 확인하기 쉽습니다.

> **이미지 삽입 위치:** 저장 키 삭제 및 새로고침 후 북마크가 없는 화면

<!-- 여기에 저장 키 삭제 및 빈 상태 캡처를 삽입하세요. -->

## 확인하며 배운 점

화면별 `useState`는 화면 간 이동 시 같은 영화의 상태를 공유하기 어렵습니다. Zustand store를 각 화면에서 구독하면 북마크 변경이 공통 상태에 반영됩니다. `persist`는 이 상태를 브라우저 저장소에 기록해 새로고침 후에도 복원합니다.

`localStorage`는 문자열로 저장하므로 JSON 형태를 사용합니다. 저장소는 프로토콜·호스트·포트를 포함한 origin별로 나뉘고, 일반 모드에서는 브라우저 세션 이후에도 남습니다. 저장 키를 삭제해도 현재 실행 중인 store는 즉시 사라지지 않으므로, 빈 상태를 확인할 때 새로고침합니다. 저장 데이터가 없을 때의 초기값을 빈 배열로 두어 삭제 후 초기화를 보장합니다.

- [Zustand persist 공식 문서](https://zustand.docs.pmnd.rs/reference/middlewares/persist)
- [MDN localStorage](https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage)
- [MDN Web Storage 사용](https://developer.mozilla.org/en-US/docs/Web/API/Web_Storage_API/Using_the_Web_Storage_API)
