package com.umc.movie.service;

import com.umc.movie.dto.LoginRequest;
import com.umc.movie.dto.LoginResponse;
import com.umc.movie.entity.Member;
import com.umc.movie.exception.ApiException;
import com.umc.movie.repository.MemberRepository;
import com.umc.movie.util.JwtUtil;
import java.nio.charset.StandardCharsets;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class AuthService {
    private final MemberRepository members;
    private final PasswordEncoder encoder;
    private final JwtUtil jwtUtil;
    private final String dummyHash;

    public AuthService(MemberRepository members, PasswordEncoder encoder, JwtUtil jwtUtil) {
        this.members = members;
        this.encoder = encoder;
        this.jwtUtil = jwtUtil;
        this.dummyHash = encoder.encode("non-user-timing-placeholder");
    }

    public LoginResponse login(LoginRequest request) {
        Member member = members.findByEmail(request.email()).orElse(null);
        // Always perform a password comparison for well-sized input, even for an unknown email.
        boolean validLength = request.password().getBytes(StandardCharsets.UTF_8).length <= 72;
        boolean matches = encoder.matches(validLength ? request.password() : "oversized-input-placeholder",
                member == null ? dummyHash : member.getPassword());
        if (member == null || !validLength || !matches) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "AUTH401_1", "이메일 또는 비밀번호가 올바르지 않습니다.");
        }
        return new LoginResponse(member.getNickname(), jwtUtil.createAccessToken(member.getMemberId(), member.getEmail()));
    }
}
