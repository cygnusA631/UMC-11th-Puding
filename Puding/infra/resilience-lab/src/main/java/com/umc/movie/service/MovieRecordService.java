package com.umc.movie.service;

import com.umc.movie.dto.*;
import com.umc.movie.entity.*;
import com.umc.movie.exception.ApiException;
import com.umc.movie.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.beans.factory.annotation.Value;

@Service
@RequiredArgsConstructor
public class MovieRecordService {
    private final MemberRepository members;
    private final RatingRepository ratings;
    private final FavoriteRepository favorites;
    @Value("${lab.optimized-write:false}")
    private boolean optimizedWrite;

    // Controller가 Spring 프록시를 통해 호출한다. 두 INSERT 모두 이 트랜잭션에 참여한다.
    @Transactional
    public MovieRecordResponse create(Long memberId, CreateMovieRecordRequest request) {
        if (optimizedWrite) {
            // getReferenceById supplies only the FK: the database validates membership and uniqueness.
            var member = members.getReferenceById(memberId);
            var rating = ratings.saveAndFlush(new Rating(member, request.movieId(), request.score(), request.comment()));
            FavoriteResponse favorite = request.addToFavorites()
                    ? FavoriteResponse.from(favorites.saveAndFlush(new Favorite(member, request.movieId()))) : null;
            return new MovieRecordResponse(RatingResponse.from(rating), favorite);
        }
        var member = members.findById(memberId).orElseThrow(() -> new ApiException(
                HttpStatus.NOT_FOUND, "MEMBER404_1", "해당 회원을 찾을 수 없습니다."));
        if (ratings.existsByMember_MemberIdAndMovieId(memberId, request.movieId())) {
            throw new ApiException(HttpStatus.CONFLICT, "RATING409_1", "이미 이 영화에 평점을 남기셨습니다.");
        }
        if (request.addToFavorites() && favorites.existsByMember_MemberIdAndMovieId(memberId, request.movieId())) {
            throw new ApiException(HttpStatus.CONFLICT, "FAVORITE409_1", "이미 이 영화를 즐겨찾기하셨습니다.");
        }
        var rating = ratings.saveAndFlush(new Rating(member, request.movieId(), request.score(), request.comment()));
        FavoriteResponse favorite = null;
        if (request.addToFavorites()) {
            // flush는 SQL 실행이며 commit이 아니다. 여기서 실패하면 앞선 rating도 rollback된다.
            favorite = FavoriteResponse.from(favorites.saveAndFlush(new Favorite(member, request.movieId())));
        }
        return new MovieRecordResponse(RatingResponse.from(rating), favorite);
    }
}
