package com.umc.movie;

import com.umc.movie.exception.ApiException;
import com.umc.movie.util.JwtUtil;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Date;
import org.junit.jupiter.api.Test;
import static org.assertj.core.api.Assertions.*;

class JwtUtilTests {
    private static final String SECRET = "test-only-random-looking-secret-with-at-least-32-bytes";
    private static final Instant NOW = Instant.parse("2026-11-10T00:00:00Z");
    private JwtUtil at(long second) {
        return new JwtUtil(SECRET, 60, 0, Clock.fixed(NOW.plusSeconds(second), ZoneOffset.UTC));
    }

    @Test void validTokenHasSubjectEmailAndSixtySecondTtl() {
        String token = at(0).createAccessToken(7L, "test@example.com");
        var claims = Jwts.parser().verifyWith(Keys.hmacShaKeyFor(SECRET.getBytes(StandardCharsets.UTF_8)))
                .clock(() -> Date.from(NOW)).build().parseSignedClaims(token).getPayload();
        assertThat(claims.getSubject()).isEqualTo("7");
        assertThat(claims.get("email", String.class)).isEqualTo("test@example.com");
        assertThat(claims.getExpiration().toInstant()).isEqualTo(NOW.plusSeconds(60));
        assertThat(at(59).getMemberId(token)).isEqualTo(7L);
    }

    @Test void expiryAfterSixtySecondsHasDistinctAuth4014() {
        String token = at(0).createAccessToken(7L, "test@example.com");
        assertThatThrownBy(() -> at(61).getMemberId(token)).isInstanceOfSatisfying(ApiException.class,
                error -> assertThat(error.getCode()).isEqualTo("AUTH401_4"));
    }

    @Test void tamperedPayloadAndDifferentSigningKeyAreRejected() {
        String token = at(0).createAccessToken(7L, "test@example.com");
        String[] parts = token.split("\\.");
        int position = parts[1].length() / 2;
        char replacement = parts[1].charAt(position) == 'A' ? 'B' : 'A';
        parts[1] = parts[1].substring(0, position) + replacement + parts[1].substring(position + 1);
        String tampered = String.join(".", parts);
        assertInvalid(tampered);
        String other = new JwtUtil("different-test-only-secret-at-least-32-bytes", 60, 0,
                Clock.fixed(NOW, ZoneOffset.UTC)).createAccessToken(7L, "test@example.com");
        assertInvalid(other);
    }

    @Test void malformedUnsignedMissingExpiryAndInvalidSubjectsAreRejected() {
        assertInvalid("not.a.jwt");
        assertInvalid("");
        var key = Keys.hmacShaKeyFor(SECRET.getBytes(StandardCharsets.UTF_8));
        assertInvalid(Jwts.builder().subject("7").signWith(key).compact());
        for (String subject : new String[]{"0", "-1", "abc", "9223372036854775808"}) {
            assertInvalid(Jwts.builder().subject(subject).expiration(Date.from(NOW.plusSeconds(60)))
                    .signWith(key).compact());
        }
        assertInvalid(Jwts.builder().subject("7").expiration(Date.from(NOW.plusSeconds(60))).compact());
    }

    @Test void invalidConfigurationFailsAtStartup() {
        assertThatThrownBy(() -> new JwtUtil("short", 60, 0, Clock.systemUTC())).isInstanceOf(RuntimeException.class);
        assertThatThrownBy(() -> new JwtUtil(SECRET, 0, 0, Clock.systemUTC())).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> new JwtUtil(SECRET, 60, -1, Clock.systemUTC())).isInstanceOf(IllegalArgumentException.class);
    }

    private void assertInvalid(String token) {
        assertThatThrownBy(() -> at(0).getMemberId(token)).isInstanceOfSatisfying(ApiException.class,
                error -> assertThat(error.getCode()).isEqualTo("AUTH401_3"));
    }
}
