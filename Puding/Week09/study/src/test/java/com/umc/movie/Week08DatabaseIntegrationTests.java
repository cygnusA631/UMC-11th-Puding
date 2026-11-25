package com.umc.movie;

import com.umc.movie.dto.*;
import com.umc.movie.entity.*;
import com.umc.movie.repository.*;
import com.umc.movie.service.*;
import java.util.*;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

@SpringBootTest
class Week08DatabaseIntegrationTests {
    @Autowired MemberRepository members;
    @Autowired RatingRepository ratings;
    @MockitoSpyBean FavoriteRepository favorites;
    @Autowired FavoriteService favoriteService;
    @Autowired MovieRecordService records;
    @Autowired PlatformTransactionManager transactionManager;
    Member a;
    Member b;

    @BeforeEach void setup() {
        String id = UUID.randomUUID().toString();
        a = members.saveAndFlush(new Member("a"+id+"@example.com","test-only-hash","a"+id));
        b = members.saveAndFlush(new Member("b"+id+"@example.com","test-only-hash","b"+id));
    }

    @AfterEach void cleanOwnFixtures() {
        reset(favorites);
        new TransactionTemplate(transactionManager).executeWithoutResult(tx -> {
            for (Member m : List.of(a,b)) {
                favorites.deleteAll(favorites.findByMember_MemberIdOrderByFavoriteIdDesc(m.getMemberId()));
                ratings.deleteAll(ratings.findByMember_MemberIdOrderByRatingIdDesc(m.getMemberId()));
                members.deleteById(m.getMemberId());
            }
        });
    }

    @Test void committedRecordPersistsBothRows() {
        var response = records.create(a.getMemberId(),new CreateMovieRecordRequest(238L,5,"commit",true));
        assertThat(ratings.existsById(response.rating().ratingId())).isTrue();
        assertThat(favorites.existsById(response.favorite().favoriteId())).isTrue();
    }

    @Test void secondInsertUniqueViolationRollsBackAlreadyFlushedRating() {
        var existing = favoriteService.create(a.getMemberId(), new CreateFavoriteRequest(238L));
        // 사전 검사 직후 경쟁 요청이 저장한 상황을 재현한다. INSERT 자체는 실제 MySQL에서 수행한다.
        doReturn(false).when(favorites).existsByMember_MemberIdAndMovieId(a.getMemberId(),238L);
        assertThatThrownBy(() -> records.create(a.getMemberId(),new CreateMovieRecordRequest(238L,5,"rollback",true)))
                .isInstanceOf(DataIntegrityViolationException.class);
        // 테스트 자체에 @Transactional을 붙이지 않는다. 서비스 트랜잭션 종료 뒤 새 조회로 검사한다.
        assertThat(ratings.existsByMember_MemberIdAndMovieId(a.getMemberId(),238L)).isFalse();
        assertThat(favorites.findById(existing.favoriteId())).isPresent();
    }

    @Test void memberScopedUniquenessOrderingAndDeleteIsolation() {
        favoriteService.create(a.getMemberId(), new CreateFavoriteRequest(550L));
        favoriteService.create(a.getMemberId(), new CreateFavoriteRequest(238L));
        favoriteService.create(b.getMemberId(), new CreateFavoriteRequest(550L));
        assertThat(favoriteService.getMyFavorites(a.getMemberId())).extracting(FavoriteResponse::movieId).containsExactly(238L,550L);
        favoriteService.delete(b.getMemberId(),550L);
        assertThat(favoriteService.getStatus(a.getMemberId(),550L).isFavorite()).isTrue();
        assertThat(favoriteService.getMyFavorites(b.getMemberId())).isEmpty();
    }

    @Test void falseFlagDoesNotRemoveExistingFavorite() {
        favoriteService.create(a.getMemberId(),new CreateFavoriteRequest(550L));
        var response = records.create(a.getMemberId(),new CreateMovieRecordRequest(550L,4,null,false));
        assertThat(response.favorite()).isNull();
        assertThat(favoriteService.getStatus(a.getMemberId(),550L).isFavorite()).isTrue();
    }
}
