// 적용 전 — 워크북 방식의 비교 예시
// 실제 과거 커밋이 아니라 비교를 위해 재구성한 코드입니다.

@GetMapping("/me")
public ApiResponse<MemberInfoResponse> getMyInfo(
        @RequestAttribute(AuthInterceptor.MEMBER_ID)
        Long memberId) {
    return ApiResponse.ok("회원 정보를 조회했습니다.",
            memberService.getMyInfo(memberId));
}

// 적용 후 실제 코드는 오른쪽 MemberController.java의
// @LoginMember Long memberId 부분을 확인합니다.
