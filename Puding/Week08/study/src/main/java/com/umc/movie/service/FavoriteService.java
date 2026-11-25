package com.umc.movie.service;

import com.umc.movie.dto.*;
import com.umc.movie.entity.Favorite;
import com.umc.movie.exception.ApiException;
import com.umc.movie.repository.*;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class FavoriteService {
    private final FavoriteRepository favorites;
    private final MemberRepository members;

    @Transactional
    public FavoriteResponse create(Long memberId, CreateFavoriteRequest request) {
        var member = members.findById(memberId).orElseThrow(() -> new ApiException(
                HttpStatus.NOT_FOUND, "MEMBER404_1", "해당 회원을 찾을 수 없습니다."));
        if (favorites.existsByMember_MemberIdAndMovieId(memberId, request.movieId())) {
            throw new ApiException(HttpStatus.CONFLICT, "FAVORITE409_1", "이미 이 영화를 즐겨찾기하셨습니다.");
        }
        // 사전 검사 이후의 동시 요청도 DB 복합 UNIQUE 제약으로 차단한다.
        return FavoriteResponse.from(favorites.saveAndFlush(new Favorite(member, request.movieId())));
    }

    public List<FavoriteResponse> getMyFavorites(Long memberId) {
        return favorites.findByMember_MemberIdOrderByFavoriteIdDesc(memberId)
                .stream().map(FavoriteResponse::from).toList();
    }

    public FavoriteStatusResponse getStatus(Long memberId, Long movieId) {
        return new FavoriteStatusResponse(favorites.existsByMember_MemberIdAndMovieId(memberId, movieId));
    }

    @Transactional
    public void delete(Long memberId, Long movieId) {
        // movieId만으로 찾지 않는다. 토큰의 회원 ID까지 일치하는 관계만 삭제한다.
        var favorite = favorites.findByMember_MemberIdAndMovieId(memberId, movieId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "FAVORITE404_1", "즐겨찾기한 영화를 찾을 수 없습니다."));
        favorites.delete(favorite);
    }
}
