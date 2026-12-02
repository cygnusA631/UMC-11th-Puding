package com.umc.movie;

import com.umc.movie.entity.Member;
import com.umc.movie.repository.*;
import com.umc.movie.util.JwtUtil;
import java.util.UUID;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
class Week09HttpTests {
    @Autowired MockMvc mvc;
    @Autowired MemberRepository members;
    @Autowired RatingRepository ratings;
    @Autowired JwtUtil jwt;
    String bearer;
    Long memberId;
    static final String FAVORITE = "{\"movieId\":550}";
    static final String RATING = "{\"movieId\":550,\"score\":5}";

    @BeforeEach void createMember() {
        String id = UUID.randomUUID().toString();
        Member member = members.saveAndFlush(new Member(id + "@example.org", "test-hash", id));
        memberId = member.getMemberId();
        bearer = "Bearer " + jwt.createAccessToken(memberId, member.getEmail());
    }

    ResultActions create(String path, String body, boolean authorized) throws Exception {
        var request = post(path).contentType("application/json").content(body);
        if (authorized) request.header("Authorization", bearer);
        return mvc.perform(request);
    }

    @Test void anonymousFavoriteRequiresLogin() throws Exception {
        create("/favorites", FAVORITE, false).andExpect(status().isUnauthorized()).andExpect(jsonPath("$.code").value("AUTH401_2"));
    }
    @Test void signedInFavoriteIsCreated() throws Exception {
        create("/favorites", FAVORITE, true).andExpect(status().isCreated()).andExpect(jsonPath("$.result.movieId").value(550));
    }
    @Test void repeatedFavoriteReturnsConflict() throws Exception {
        create("/favorites", FAVORITE, true).andExpect(status().isCreated());
        create("/favorites", FAVORITE, true).andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("FAVORITE409_1"));
    }
    @Test void unregisteredMovieIsNotFavorite() throws Exception {
        mvc.perform(get("/favorites/550").header("Authorization", bearer)).andExpect(status().isOk())
                .andExpect(jsonPath("$.result.isFavorite").value(false));
    }
    @Test void anonymousRatingRequiresLogin() throws Exception {
        create("/ratings", RATING, false).andExpect(status().isUnauthorized()).andExpect(jsonPath("$.code").value("AUTH401_2"));
    }
    @Test void signedInRatingIsCreated() throws Exception {
        create("/ratings", RATING, true).andExpect(status().isCreated()).andExpect(jsonPath("$.code").value("COMMON201"));
    }
    @Test void duplicateFavoriteRecordLeavesRatingCountUnchanged() throws Exception {
        create("/favorites", FAVORITE, true).andExpect(status().isCreated());
        long before = ratings.count();
        create("/movie-records", "{\"movieId\":550,\"score\":5,\"addToFavorites\":true}", true)
                .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("FAVORITE409_1"));
        assertThat(ratings.count()).isEqualTo(before);
        assertThat(ratings.existsByMember_MemberIdAndMovieId(memberId, 550L)).isFalse();
    }
}
