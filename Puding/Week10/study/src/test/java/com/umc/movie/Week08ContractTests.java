package com.umc.movie;

import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.umc.movie.controller.*;
import com.umc.movie.dto.*;
import com.umc.movie.entity.*;
import com.umc.movie.exception.*;
import com.umc.movie.interceptor.AuthInterceptor;
import com.umc.movie.repository.*;
import com.umc.movie.resolver.LoginMemberArgumentResolver;
import com.umc.movie.service.*;
import com.umc.movie.util.JwtUtil;
import java.sql.SQLException;
import java.time.LocalDateTime;
import java.util.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.MockMakers;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.MediaType;
import org.springframework.http.converter.json.MappingJackson2HttpMessageConverter;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

// DB 미사용 계약 검사. 실제 SQL, commit/rollback, 동시성 검증으로 해석하지 않는다.
class Week08ContractTests {
    MemberRepository members;
    FavoriteRepository favorites;
    RatingRepository ratings;
    MovieRecordService records;
    FavoriteService service;
    MockMvc mvc;
    Member member;
    String token;
    AuthInterceptor interceptor;

    @BeforeEach void setup() {
        members = mock(MemberRepository.class, withSettings().mockMaker(MockMakers.PROXY));
        favorites = mock(FavoriteRepository.class, withSettings().mockMaker(MockMakers.PROXY));
        ratings = mock(RatingRepository.class, withSettings().mockMaker(MockMakers.PROXY));
        member = new Member("unit@example.com", "not-a-real-password", "단위검사");
        ReflectionTestUtils.setField(member, "memberId", 7L);
        when(members.findById(7L)).thenReturn(Optional.of(member));
        when(favorites.saveAndFlush(any())).thenAnswer(call -> {
            Favorite f = call.getArgument(0); ReflectionTestUtils.setField(f, "favoriteId", 10L);
            ReflectionTestUtils.setField(f, "createdAt", LocalDateTime.of(2026,11,16,22,0)); return f;
        });
        when(ratings.saveAndFlush(any())).thenAnswer(call -> {
            Rating r = call.getArgument(0); ReflectionTestUtils.setField(r, "ratingId", 20L); return r;
        });
        service = new FavoriteService(favorites, members);
        records = new MovieRecordService(members, ratings, favorites);
        JwtUtil jwt = new JwtUtil("unit-test-only-secret-with-at-least-32-bytes", 3600, 0);
        token = jwt.createAccessToken(7L, member.getEmail());
        interceptor = new AuthInterceptor(jwt);
        ObjectMapper mapper = new ObjectMapper().findAndRegisterModules()
                .disable(DeserializationFeature.ACCEPT_FLOAT_AS_INT)
                .disable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES);
        mvc = MockMvcBuilders.standaloneSetup(new FavoriteController(service), new MovieRecordController(records))
                .setControllerAdvice(new ApiExceptionHandler()).addInterceptors(interceptor)
                .setCustomArgumentResolvers(new LoginMemberArgumentResolver())
                .setMessageConverters(new MappingJackson2HttpMessageConverter(mapper)).build();
    }

    @Test void everyNewRouteRequiresAuthentication() throws Exception {
        mvc.perform(post("/favorites").contentType(MediaType.APPLICATION_JSON).content("{\"movieId\":550}"))
                .andExpect(status().isUnauthorized()).andExpect(jsonPath("$.code").value("AUTH401_2"));
        mvc.perform(get("/favorites")).andExpect(status().isUnauthorized());
        mvc.perform(get("/favorites/550")).andExpect(status().isUnauthorized());
        mvc.perform(delete("/favorites/550")).andExpect(status().isUnauthorized());
        mvc.perform(post("/movie-records")).andExpect(status().isUnauthorized());
        verifyNoInteractions(favorites, ratings);
    }

    @Test void favoriteRegistrationUsesTokenAndReturns201() throws Exception {
        mvc.perform(post("/favorites?memberId=999").header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"movieId\":550,\"memberId\":999}"))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.code").value("COMMON201"))
                .andExpect(jsonPath("$.result.movieId").value(550)).andExpect(jsonPath("$.result.favoriteId").value(10))
                .andExpect(jsonPath("$.result.createdAt").exists());
        verify(favorites).saveAndFlush(argThat(f -> f.getMember().getMemberId().equals(7L)));
        verify(members, never()).findById(999L);
    }

    @Test void duplicateFavoriteIs409WithoutSaving() throws Exception {
        when(favorites.existsByMember_MemberIdAndMovieId(7L,550L)).thenReturn(true);
        mvc.perform(post("/favorites").header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"movieId\":550}"))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("FAVORITE409_1"));
        verify(favorites, never()).saveAndFlush(any());
    }

    @Test void emptyListAndUnregisteredStatusAreNormal200() throws Exception {
        mvc.perform(get("/favorites").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk()).andExpect(jsonPath("$.result").isArray()).andExpect(jsonPath("$.result").isEmpty());
        mvc.perform(get("/favorites/550").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk()).andExpect(jsonPath("$.result.isFavorite").value(false));
        when(favorites.existsByMember_MemberIdAndMovieId(7L,550L)).thenReturn(true);
        mvc.perform(get("/favorites/550").header("Authorization", "Bearer " + token))
                .andExpect(jsonPath("$.result.isFavorite").value(true));
        verify(favorites).findByMember_MemberIdOrderByFavoriteIdDesc(7L);
    }

    @Test void deleteIsScopedToTokenAndReturns200NullOr404() throws Exception {
        Favorite favorite = new Favorite(member,550L);
        when(favorites.findByMember_MemberIdAndMovieId(7L,550L)).thenReturn(Optional.of(favorite));
        mvc.perform(delete("/favorites/550").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk()).andExpect(jsonPath("$.code").value("COMMON200"))
                .andExpect(content().json("{\"result\":null}"));
        verify(favorites).delete(favorite);
        mvc.perform(delete("/favorites/551").header("Authorization", "Bearer " + token))
                .andExpect(status().isNotFound()).andExpect(jsonPath("$.code").value("FAVORITE404_1"));
    }

    @Test void rejectsMissingZeroNegativeFractionalAndMalformedMovieIds() throws Exception {
        for (String body : List.of("{}", "{\"movieId\":0}", "{\"movieId\":-1}", "{\"movieId\":1.5}", "{\"movieId\":\"bad\"}")) {
            mvc.perform(post("/favorites").header("Authorization", "Bearer " + token)
                            .contentType(MediaType.APPLICATION_JSON).content(body))
                    .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("COMMON400"));
        }
        for (String id : List.of("0","-1","bad")) {
            mvc.perform(get("/favorites/" + id).header("Authorization", "Bearer " + token)).andExpect(status().isBadRequest());
        }
        verify(favorites, never()).saveAndFlush(any());
    }

    @Test void recordCreatesRatingAndFavoriteWithSameIdentity() throws Exception {
        mvc.perform(post("/movie-records").header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"movieId\":238,\"score\":5,\"comment\":\"기록\",\"addToFavorites\":true,\"memberId\":999}"))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.result.rating.ratingId").value(20))
                .andExpect(jsonPath("$.result.favorite.favoriteId").value(10));
        verify(ratings).saveAndFlush(argThat(r -> r.getMember()==member && r.getMovieId()==238L));
        verify(favorites).saveAndFlush(argThat(f -> f.getMember()==member && f.getMovieId()==238L));
    }

    @Test void falseFlagStoresOnlyRatingEvenWithExistingFavorite() throws Exception {
        when(favorites.existsByMember_MemberIdAndMovieId(7L,238L)).thenReturn(true);
        mvc.perform(post("/movie-records").header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"movieId\":238,\"score\":4,\"addToFavorites\":false}"))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.result.rating.score").value(4))
                .andExpect(content().json("{\"result\":{\"favorite\":null}}"));
        verifyNoInteractions(favorites);
    }

    @Test void recordDuplicateChecksHaveSpecificCodesAndNoPartialWrite() {
        var request = new CreateMovieRecordRequest(238L,5,null,true);
        when(ratings.existsByMember_MemberIdAndMovieId(7L,238L)).thenReturn(true);
        assertThatThrownBy(() -> records.create(7L,request)).isInstanceOfSatisfying(ApiException.class,
                e -> assertThat(e.getCode()).isEqualTo("RATING409_1"));
        when(ratings.existsByMember_MemberIdAndMovieId(7L,238L)).thenReturn(false);
        when(favorites.existsByMember_MemberIdAndMovieId(7L,238L)).thenReturn(true);
        assertThatThrownBy(() -> records.create(7L,request)).isInstanceOfSatisfying(ApiException.class,
                e -> assertThat(e.getCode()).isEqualTo("FAVORITE409_1"));
        verify(ratings,never()).saveAndFlush(any());
        verify(favorites,never()).saveAndFlush(any());
    }

    @Test void recordValidatesScoreAndRequiredBoolean() throws Exception {
        for (String body : List.of("{\"movieId\":238,\"score\":0,\"addToFavorites\":true}",
                "{\"movieId\":238,\"score\":6,\"addToFavorites\":true}","{\"movieId\":238,\"score\":5}")) {
            mvc.perform(post("/movie-records").header("Authorization", "Bearer " + token)
                            .contentType(MediaType.APPLICATION_JSON).content(body)).andExpect(status().isBadRequest());
        }
        verifyNoInteractions(ratings, favorites);
    }

    @Test void databaseFavoriteConstraintIsMappedTo409() {
        var cause = new org.hibernate.exception.ConstraintViolationException("duplicate", new SQLException("duplicate"), "favorite.uk_favorite_member_movie");
        var response = new ApiExceptionHandler().handleIntegrity(new DataIntegrityViolationException("failed",cause),new MockHttpServletRequest("POST","/favorites"));
        assertThat(response.getStatusCode().value()).isEqualTo(409);
        assertThat(response.getBody().code()).isEqualTo("FAVORITE409_1");
    }

    @Test void secondWriteFailureEscapesServiceForTransactionInterceptor() {
        doThrow(new DataIntegrityViolationException("forced test failure")).when(favorites).saveAndFlush(any());
        assertThatThrownBy(() -> records.create(7L,new CreateMovieRecordRequest(238L,5,null,true)))
                .isInstanceOf(DataIntegrityViolationException.class);
        verify(ratings).saveAndFlush(any());
        // 실제 rollback의 증명은 Week08DatabaseIntegrationTests에서 별도로 수행한다.
    }

    @Test void onlyDocumentationGetIsPublic() throws Exception {
        for (String path : List.of("/docs/swagger-ui.html", "/docs/openapi.json")) {
            assertThat(interceptor.preHandle(new MockHttpServletRequest("GET",path),null,null)).isTrue();
            assertThatThrownBy(() -> interceptor.preHandle(new MockHttpServletRequest("POST",path),null,null)).isInstanceOf(ApiException.class);
        }
    }
}
