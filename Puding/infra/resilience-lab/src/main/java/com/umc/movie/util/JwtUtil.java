package com.umc.movie.util;

import com.umc.movie.exception.ApiException;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.ExpiredJwtException;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Date;
import javax.crypto.SecretKey;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

@Component
public class JwtUtil {
    private final SecretKey secretKey;
    private final Duration expiration;
    private final Clock clock;
    private final long clockSkewSeconds;

    @Autowired
    public JwtUtil(@Value("${jwt.secret}") String secret,
                   @Value("${jwt.access-expiration}") long accessExpiration,
                   @Value("${jwt.clock-skew-seconds:0}") long clockSkewSeconds) {
        this(secret, accessExpiration, clockSkewSeconds, Clock.systemUTC());
    }

    // A controlled clock makes expiration boundary tests deterministic, without waiting.
    public JwtUtil(String secret, long accessExpiration, long clockSkewSeconds, Clock clock) {
        if (accessExpiration <= 0 || clockSkewSeconds < 0) {
            throw new IllegalArgumentException("JWT expiration must be positive and clock skew nonnegative");
        }
        this.secretKey = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
        this.expiration = Duration.ofSeconds(accessExpiration);
        this.clockSkewSeconds = clockSkewSeconds;
        this.clock = clock;
    }

    public String createAccessToken(Long memberId, String email) {
        Instant now = clock.instant();
        return Jwts.builder().subject(String.valueOf(memberId)).claim("email", email)
                .issuedAt(Date.from(now)).expiration(Date.from(now.plus(expiration)))
                .signWith(secretKey, Jwts.SIG.HS256).compact();
    }

    public Long getMemberId(String token) {
        try {
            Claims claims = Jwts.parser().verifyWith(secretKey)
                    .clock(() -> Date.from(clock.instant())).clockSkewSeconds(clockSkewSeconds)
                    .build().parseSignedClaims(token).getPayload();
            if (claims.getExpiration() == null) throw new IllegalArgumentException("Missing exp");
            Long memberId = Long.valueOf(claims.getSubject());
            if (memberId <= 0) throw new IllegalArgumentException("Invalid subject");
            return memberId;
        } catch (ExpiredJwtException exception) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "AUTH401_4",
                    "토큰이 만료되었습니다. 다시 로그인해주세요.");
        } catch (JwtException | IllegalArgumentException exception) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "AUTH401_3", "유효하지 않은 토큰입니다.");
        }
    }
}
