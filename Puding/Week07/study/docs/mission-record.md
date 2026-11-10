# 7주차 백엔드 미션 기록

작성일:2026-11-10. 원본: 노션7주차 로그인한 사용자를 구분하기 워크북.

## 1. 기존 코드 조사와 환경 분리

6주차의 회원가입과 평점 CRUD, 공통 응답 및 `ApiExceptionHandler`를 확인했다. 기존 코드에서 memberId를 URL로 받는 구조는 요청자 신원을 증명하지 못한다. 이를 토큰에서 얻은 신원으로 대체하기 위해 `Week07/study`를 별도로 만들고 MySQL DB `umc_movie_week07`을 생성했다. 기존 주차 DB는 초기화하지 않았다.

## 2. 로그인과 JWT

JJWT0.12.6의 api/impl/jackson 의존성을 추가했다. JWT 서명키는 환경 변수로만 받으며 HS256 서명을 사용한다. 토큰은 `sub`에 회원 ID 문자열, `email`, `iat`, `exp`를 담는다. `JwtUtil`은 서명 검증 후 만료·subject·exp를 검사한다. 로그인 서비스는 bcrypt 해시와 평문을 `matches`로 비교하고, 없는 이메일과 틀린 비밀번호 모두401 `AUTH401_1`을 반환한다. 없는 이메일에도 dummy bcrypt 비교를 수행한다. 로그인 단계에 가입 비밀번호 복잡도 규칙은 적용하지 않는다.

## 3. 공통 인증 관문과 내 정보

`AuthInterceptor`를 모든 경로에 등록했다. 공개 API는 경로뿐 아니라 메서드까지 일치할 때만 열고 CORS `OPTIONS`는 통과시킨다. 인증 실패는 공통 예외 처리기로 전달해 기존 응답 형태를 유지한다. 401에 `WWW-Authenticate: Bearer`도 추가했다. 토큰에서 얻은 회원 ID로만 내 정보를 조회/수정하며 엔티티 대신 password 없는 DTO를 응답한다. 닉네임 중복 검사에서 본인을 제외한다.

## 4. 평점 쓰기 변경과 인가

평점 쓰기를 `/ratings` 및 `/ratings/{ratingId}`로 옮기고 요청자 ID 경로를 제거했다. 서비스 인자 순서를 `(memberId,ratingId)`로 통일했다. 평점이 없으면404 `RATING404_1`, 존재하지만 다른 사람의 것이면403 `RATING403_1`을 반환한다. 중복은409 `RATING409_1`이다. 등록/수정은 평점 DTO를 반환하고 삭제는200과 `result:null`을 반환하도록 바꿨다. 공개 평점 목록 조회는 유지했다.

## 5. 선택 미션 — @LoginMember

적용 전 워크북 예시:

```java
public ResponseEntity<ApiResponse<MemberInfoResponse>> getMyInfo(
    @RequestAttribute(AuthInterceptor.MEMBER_ID) Long memberId
) { /* ... */ }
```

적용 후 실제 코드:

```java
@GetMapping("/me")
public ApiResponse<MemberInfoResponse> getMyInfo(@LoginMember Long memberId) {
    return ApiResponse.ok("회원 정보를 조회했습니다.", memberService.getMyInfo(memberId));
}
```

`@LoginMember`는 런타임 파라미터 어노테이션이며 resolver가 요청 속성을 읽는다. `AuthWebConfig.addArgumentResolvers`에 등록했다. 내 정보와 평점 쓰기 컨트롤러에 적용했고 정상 응답은 통합 테스트 및 실제 HTTP로 검증했다. 코드 비교와 API 화면 캡처는 직접 첨부한다.

## 6. 검증 기록

Gradle17개 테스트가 통과했다. 실제 MySQL 통합12개와 JWT 단위5개다. 워크북9단계의 회원 A/B→각각 로그인→A 등록→중복409→A 수정→B 수정403→토큰 없는401→없는 평점404→A 삭제200을 검증했다. 인증 실패와 소유권 실패를 서로 다른 코드로 확인했고 변조·만료 및 입력 오류를 추가 검증했다.

고정 시계 단위 테스트에서는60초 만료 설정의 토큰을59초에 검증하면 성공하고61초에 검증하면 `AUTH401_4`임을 확인했다. 실제 서버도60초로 재시작해62초를 실제로 기다린 뒤 만료 전200과 만료 후401 `AUTH401_4`, 토큰 없는401 `AUTH401_2`를 확인했다. 선택 만료 검증5개 요청/25개 assertions가 모두 통과했다. 기본 서버 설정은 검증 후3600초로 복구했다. 필수 실제 HTTP 검증은27개 요청/154개 assertions가 통과했다. 자세한 기록은 상위 `results` 보고서를 기준으로 한다. `jwt.io` 직접 확인과 스크린샷은 자동 검증과 별개로 남아 있다.

## 7. 문제와 해결

- 워크북의 `clockSkewSeconds(60)`은60초 토큰에 추가60초 유예를 준다.60초 후 바로 만료 확인을 기대하는 선택 미션과 어긋나므로 기본 유예0으로 설정하고 환경 변수로 분리했다.
-6주차는 등록 result가 숫자 ID, 삭제가204였다.7주차에는 등록/수정 result를 평점 DTO로, 삭제를200/result:null로 변경해 공통 응답을 유지했다.
- 닉네임 사전 중복 검사에서 신규 코드를 반환하더라도 DB UNIQUE 경합에서 기존 `MEMBER4092`가 나올 수 있다. 전역 처리기에서 PATCH 충돌은 `MEMBER409_1`, 회원가입은 기존 `MEMBER4092`로 구분했다.
- CORS용 설정 클래스는 비활성화될 수 있으므로 인증 등록은 별도 `AuthWebConfig`로 분리했다.

## 직접 첨부할 자료

필수4종(로그인200, 토큰 없는401, 남의 평점403, 평점 등록201), 선택2종(만료 전후, 어노테이션 전후/정상 응답), 스터디 인증샷을 노션의 안내된 자리에 넣는다. 어노테이션 코드 비교와 내 정보200 캡처는 상위 `results/screenshots`의06·07 PNG로 저장했다. 실제 비밀번호와 JWT 비밀키는 캡처하지 않는다. 토큰 확인에는 실습 계정의 짧은 만료 토큰을 사용한다. 과제 제출은 별도 단계다.
