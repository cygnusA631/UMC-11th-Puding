package com.umc.movie.dto;
import java.time.LocalDateTime;
import com.umc.movie.entity.Member;
public record MemberInfoResponse(String email, String nickname, LocalDateTime createdAt) {
    public static MemberInfoResponse from(Member member) {
        return new MemberInfoResponse(member.getEmail(), member.getNickname(), member.getCreatedAt());
    }
}
