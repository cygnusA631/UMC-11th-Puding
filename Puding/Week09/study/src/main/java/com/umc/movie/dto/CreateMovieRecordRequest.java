package com.umc.movie.dto;

import jakarta.validation.constraints.*;

public record CreateMovieRecordRequest(
        @NotNull(message = "영화 ID는 필수입니다.") @Positive(message = "영화 ID는 양수여야 합니다.")
        Long movieId,
        @NotNull(message = "별점은 필수입니다.") @Min(1) @Max(5)
        Integer score,
        String comment,
        @NotNull(message = "즐겨찾기 추가 여부는 필수입니다.")
        Boolean addToFavorites
) {}
