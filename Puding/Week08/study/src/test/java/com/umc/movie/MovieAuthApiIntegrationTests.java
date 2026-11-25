package com.umc.movie;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.umc.movie.entity.Member;
import com.umc.movie.entity.Rating;
import com.umc.movie.repository.MemberRepository;
import com.umc.movie.repository.RatingRepository;
import com.umc.movie.util.JwtUtil;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class MovieAuthApiIntegrationTests {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;
    @Autowired MemberRepository members;
    @Autowired RatingRepository ratings;
    @Autowired PasswordEncoder encoder;
    @Autowired JwtUtil jwt;
    @Value("${jwt.secret}") String secret;
    private Member owner;
    private Member other;
    private String tokenA;
    private String tokenB;
    private static final String PASSWORD = "Umc!1234";

    @BeforeEach void prepareMembers() {
        String suffix = suffix();
        owner = members.saveAndFlush(new Member("a" + suffix + "@example.com", encoder.encode(PASSWORD), "본인" + suffix));
        other = members.saveAndFlush(new Member("b" + suffix + "@example.com", encoder.encode(PASSWORD), "타인" + suffix));
        tokenA = jwt.createAccessToken(owner.getMemberId(), owner.getEmail());
        tokenB = jwt.createAccessToken(other.getMemberId(), other.getEmail());
    }

    @Test void workbookNineStepsCompleteWithExactStatusCodesAndOwnership() throws Exception {
        // Steps1/2: fixture A/B are independent members; both authenticate through the login endpoint.
        String a = login(owner.getEmail(), PASSWORD);
        String b = login(other.getEmail(), PASSWORD);
        MvcResult created = mvc.perform(post("/ratings").header("Authorization", "Bearer " + a)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"movieId\":550,\"score\":5,\"comment\":\"원본\"}"))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.code").value("COMMON201"))
                .andExpect(jsonPath("$.result.ratingId").isNumber()).andReturn();
        long id = body(created).at("/result/ratingId").asLong();
        mvc.perform(post("/ratings").header("Authorization", "Bearer " + a).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"movieId\":550,\"score\":4}"))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("RATING409_1"));
        mvc.perform(patch("/ratings/{id}", id).header("Authorization", "Bearer " + a)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"score\":3,\"comment\":\"수정\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.result.score").value(3));
        mvc.perform(patch("/ratings/{id}", id).header("Authorization", "Bearer " + b)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"score\":1}"))
                .andExpect(status().isForbidden()).andExpect(jsonPath("$.code").value("RATING403_1"));
        mvc.perform(get("/members/me")).andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("AUTH401_2"));
        mvc.perform(delete("/ratings/{id}", Long.MAX_VALUE).header("Authorization", "Bearer " + a))
                .andExpect(status().isNotFound()).andExpect(jsonPath("$.code").value("RATING404_1"));
        mvc.perform(delete("/ratings/{id}", id).header("Authorization", "Bearer " + a))
                .andExpect(status().isOk()).andExpect(jsonPath("$.code").value("COMMON200"))
                .andExpect(jsonPath("$.result").isEmpty());
        assertThat(ratings.existsById(id)).isFalse();
    }

    @Test void wrongEmailAndWrongPasswordHaveIdenticalFailureResponse() throws Exception {
        MvcResult unknown = mvc.perform(post("/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("email", "missing@example.com", "password", PASSWORD))))
                .andExpect(status().isUnauthorized()).andExpect(header().string("WWW-Authenticate", "Bearer"))
                .andExpect(jsonPath("$.code").value("AUTH401_1")).andReturn();
        MvcResult wrong = mvc.perform(post("/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("email", owner.getEmail(), "password", "wrong"))))
                .andExpect(status().isUnauthorized()).andReturn();
        assertThat(body(unknown)).isEqualTo(body(wrong));
    }

    @Test void loginValidatesPresenceWithoutApplyingSignupPasswordPolicy() throws Exception {
        String suffix = suffix();
        Member legacy = members.saveAndFlush(new Member(suffix + "@example.com", encoder.encode("legacy"), "과거" + suffix));
        login(legacy.getEmail(), "legacy");
        mvc.perform(post("/auth/login").contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("COMMON400"));
        mvc.perform(post("/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("email", owner.getEmail(), "password", "A".repeat(73)))))
                .andExpect(status().isUnauthorized()).andExpect(jsonPath("$.code").value("AUTH401_1"));
    }

    @Test void missingWrongSchemeMalformedAndExpiredTokensAreDistinct() throws Exception {
        for (String path : new String[]{"/members/me", "/new-protected-route"}) {
            mvc.perform(get(path)).andExpect(status().isUnauthorized())
                    .andExpect(header().string("WWW-Authenticate", "Bearer"))
                    .andExpect(jsonPath("$.code").value("AUTH401_2"));
        }
        mvc.perform(post("/ratings").contentType(MediaType.APPLICATION_JSON).content("{\"movieId\":550,\"score\":5}"))
                .andExpect(status().isUnauthorized()).andExpect(jsonPath("$.code").value("AUTH401_2"));
        mvc.perform(get("/members/me").header("Authorization", "Basic invalid"))
                .andExpect(status().isUnauthorized()).andExpect(jsonPath("$.code").value("AUTH401_2"));
        mvc.perform(get("/members/me").header("Authorization", "Bearer broken.token.value"))
                .andExpect(status().isUnauthorized()).andExpect(jsonPath("$.code").value("AUTH401_3"));
        String expired = Jwts.builder().subject(owner.getMemberId().toString())
                .expiration(Date.from(Instant.now().minusSeconds(120)))
                .signWith(Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8))).compact();
        mvc.perform(get("/members/me").header("Authorization", "Bearer " + expired))
                .andExpect(status().isUnauthorized()).andExpect(jsonPath("$.code").value("AUTH401_4"));
    }

    @Test void tamperedPayloadIsRejectedBeforeController() throws Exception {
        String[] parts = tokenA.split("\\.");
        int index = parts[1].length() / 2;
        parts[1] = parts[1].substring(0, index) + (parts[1].charAt(index) == 'A' ? 'B' : 'A') + parts[1].substring(index + 1);
        mvc.perform(get("/members/me").header("Authorization", "Bearer " + String.join(".", parts)))
                .andExpect(status().isUnauthorized()).andExpect(jsonPath("$.code").value("AUTH401_3"));
    }

    @Test void loginMemberResolverReturnsOnlyOwnPublicInfo() throws Exception {
        mvc.perform(get("/members/me").header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk()).andExpect(jsonPath("$.result.email").value(owner.getEmail()))
                .andExpect(jsonPath("$.result.nickname").value(owner.getNickname()))
                .andExpect(jsonPath("$.result.createdAt").isString())
                .andExpect(jsonPath("$.result.password").doesNotExist())
                .andExpect(jsonPath("$.result.memberId").doesNotExist());
        mvc.perform(get("/members/me").header("Authorization", "bearer " + tokenB))
                .andExpect(status().isOk()).andExpect(jsonPath("$.result.email").value(other.getEmail()));
    }

    @Test void nicknameUpdateAllowsUnchangedButRejectsOtherMemberAndInvalidValues() throws Exception {
        mvc.perform(patch("/members/me").header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON).content(json(Map.of("nickname", owner.getNickname()))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.result.nickname").value(owner.getNickname()));
        mvc.perform(patch("/members/me").header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON).content(json(Map.of("nickname", other.getNickname()))))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("MEMBER409_1"));
        for (String nickname : new String[]{"", "a", "가".repeat(13)}) {
            mvc.perform(patch("/members/me").header("Authorization", "Bearer " + tokenA)
                            .contentType(MediaType.APPLICATION_JSON).content(json(Map.of("nickname", nickname))))
                    .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("COMMON400"));
        }
        String changed = "수정" + suffix();
        mvc.perform(patch("/members/me").header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON).content(json(Map.of("nickname", changed))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.result.nickname").value(changed));
        assertThat(members.findById(other.getMemberId()).orElseThrow().getNickname()).isEqualTo(other.getNickname());
    }

    @Test void otherMemberCannotDeleteAndFailedWritesLeaveDataUnchanged() throws Exception {
        Rating rating = ratings.saveAndFlush(new Rating(owner, 550L, 5, "유지"));
        mvc.perform(delete("/ratings/{id}", rating.getRatingId()).header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isForbidden()).andExpect(jsonPath("$.code").value("RATING403_1"));
        mvc.perform(patch("/ratings/{id}", rating.getRatingId()).header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"score\":6}"))
                .andExpect(status().isBadRequest());
        assertThat(ratings.findById(rating.getRatingId()).orElseThrow().getScore()).isEqualTo(5);
    }

    @Test void memberIdInBodyCannotOverrideTokenIdentityAndLegacyWritePathIsGone() throws Exception {
        MvcResult response = mvc.perform(post("/ratings").header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON).content(json(Map.of("memberId", other.getMemberId(), "movieId", 900, "score", 5))))
                .andExpect(status().isCreated()).andReturn();
        long id = body(response).at("/result/ratingId").asLong();
        assertThat(ratings.findById(id).orElseThrow().getMember().getMemberId()).isEqualTo(owner.getMemberId());
        mvc.perform(post("/members/{id}/ratings", owner.getMemberId()).header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"movieId\":901,\"score\":5}"))
                .andExpect(status().isMethodNotAllowed());
    }

    @Test void signupBcryptLimitAndPublicReadCompatibilityRemain() throws Exception {
        String suffix = suffix();
        MvcResult response = mvc.perform(post("/members").contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("email", suffix + "@example.com", "password", PASSWORD, "nickname", "가입" + suffix))))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.result.password").doesNotExist()).andReturn();
        Member saved = members.findById(body(response).at("/result/memberId").asLong()).orElseThrow();
        assertThat(saved.getPassword()).hasSize(60).isNotEqualTo(PASSWORD);
        assertThat(encoder.matches(PASSWORD, saved.getPassword())).isTrue();
        mvc.perform(post("/members").contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("email", suffix() + "@example.com", "password", "Aa1!" + "가".repeat(23), "nickname", "초과" + suffix()))))
                .andExpect(status().isBadRequest());
        mvc.perform(get("/members/email/{email}", owner.getEmail())).andExpect(status().isOk())
                .andExpect(content().json("{\"available\":false}"));
        mvc.perform(get("/members/nickname/{nickname}", owner.getNickname())).andExpect(status().isOk())
                .andExpect(content().json("{\"available\":false}"));
        mvc.perform(get("/members/{id}/ratings", owner.getMemberId())).andExpect(status().isOk());
    }

    @Test void ratingValidationRejectsFractionalOutOfRangeAndInvalidIds() throws Exception {
        long before = ratings.count();
        for (String json : new String[]{"{}", "{\"movieId\":0,\"score\":3}", "{\"movieId\":550,\"score\":0}",
                "{\"movieId\":550,\"score\":6}", "{\"movieId\":550,\"score\":1.5}", "{\"movieId\":550.5,\"score\":3}",
                "{\"movieId\":550,\"score\":\"no\"}"}) {
            mvc.perform(post("/ratings").header("Authorization", "Bearer " + tokenA).contentType(MediaType.APPLICATION_JSON).content(json))
                    .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("COMMON400"));
        }
        for (String id : new String[]{"0", "-1", "abc"}) {
            mvc.perform(delete("/ratings/{id}", id).header("Authorization", "Bearer " + tokenA))
                    .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("COMMON400"));
        }
        assertThat(ratings.count()).isEqualTo(before);
    }

    @Test void corsPreflightAllowsAuthorizationWithoutToken() throws Exception {
        mvc.perform(options("/ratings/1").header("Origin", "http://localhost:5173")
                        .header("Access-Control-Request-Method", "PATCH")
                        .header("Access-Control-Request-Headers", "authorization,content-type"))
                .andExpect(status().isOk()).andExpect(header().string("Access-Control-Allow-Origin", "http://localhost:5173"));
    }

    private String login(String email, String password) throws Exception {
        MvcResult response = mvc.perform(post("/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("email", email, "password", password))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.code").value("COMMON200"))
                .andExpect(jsonPath("$.result.accessToken").isString()).andReturn();
        return body(response).at("/result/accessToken").asText();
    }
    private String suffix() { return UUID.randomUUID().toString().replace("-", "").substring(0, 8); }
    private String json(Object value) throws Exception { return mapper.writeValueAsString(value); }
    private JsonNode body(MvcResult result) throws Exception { return mapper.readTree(result.getResponse().getContentAsString()); }
}
