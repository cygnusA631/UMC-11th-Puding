package com.umc.movie;

import com.umc.movie.dto.*;
import com.umc.movie.entity.*;
import com.umc.movie.exception.ApiException;
import com.umc.movie.repository.*;
import com.umc.movie.service.*;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

class Week09ServiceTests {
    final MemberRepository members = mock(MemberRepository.class);
    final FavoriteRepository favorites = mock(FavoriteRepository.class);
    final RatingRepository ratings = mock(RatingRepository.class);
    final FavoriteService favoriteService = new FavoriteService(favorites, members);
    final RatingService ratingService = new RatingService(members, ratings);
    final Member owner = mock(Member.class);

    @Test void newFavoriteReturnsRequestedMovie() {
        when(members.findById(1L)).thenReturn(Optional.of(owner));
        when(favorites.saveAndFlush(any())).thenAnswer(call -> call.getArgument(0));
        assertThat(favoriteService.create(1L, new CreateFavoriteRequest(550L)).movieId()).isEqualTo(550L);
    }

    @Test void duplicateFavoriteConflictsBeforeSaving() {
        when(members.findById(1L)).thenReturn(Optional.of(owner));
        when(favorites.saveAndFlush(any())).thenAnswer(call -> call.getArgument(0));
        when(favorites.existsByMember_MemberIdAndMovieId(1L, 550L)).thenReturn(true);
        assertThatThrownBy(() -> favoriteService.create(1L, new CreateFavoriteRequest(550L)))
                .isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.getCode()).isEqualTo("FAVORITE409_1"));
        verify(favorites, never()).saveAndFlush(any());
    }

    @Test void duplicateRatingIsRejectedWithRating409() {
        when(members.findById(1L)).thenReturn(Optional.of(owner));
        when(ratings.existsByMember_MemberIdAndMovieId(1L, 550L)).thenReturn(true);
        assertThatThrownBy(() -> ratingService.create(1L, new CreateRatingRequest(550L, 5, null)))
                .isInstanceOfSatisfying(ApiException.class, e -> {
                    assertThat(e.getStatus().value()).isEqualTo(409);
                    assertThat(e.getCode()).isEqualTo("RATING409_1");
                });
    }

    @Test void editingAnotherMembersRatingIsForbidden() {
        when(owner.getMemberId()).thenReturn(1L);
        when(ratings.findById(9L)).thenReturn(Optional.of(new Rating(owner, 550L, 5, null)));
        assertThatThrownBy(() -> ratingService.update(2L, 9L, new UpdateRatingRequest(2, null)))
                .isInstanceOfSatisfying(ApiException.class, e -> {
                    assertThat(e.getStatus().value()).isEqualTo(403);
                    assertThat(e.getCode()).isEqualTo("RATING403_1");
                });
    }
}
