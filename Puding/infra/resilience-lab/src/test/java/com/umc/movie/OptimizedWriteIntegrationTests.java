package com.umc.movie;

import com.umc.movie.dto.CreateMovieRecordRequest;
import com.umc.movie.entity.*;
import com.umc.movie.repository.*;
import com.umc.movie.service.MovieRecordService;
import jakarta.persistence.EntityManagerFactory;
import java.util.UUID;
import org.hibernate.SessionFactory;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.transaction.PlatformTransactionManager;
import static org.assertj.core.api.Assertions.*;

@SpringBootTest(properties={"lab.optimized-write=true", "spring.jpa.properties.hibernate.generate_statistics=true"})
class OptimizedWriteIntegrationTests {
    @Autowired MemberRepository members;
    @Autowired RatingRepository ratings;
    @Autowired FavoriteRepository favorites;
    @Autowired MovieRecordService records;
    @Autowired EntityManagerFactory emf;
    @Autowired PlatformTransactionManager tm;
    Member member;

    @BeforeEach void setup() {
        var id = UUID.randomUUID().toString();
        member = members.saveAndFlush(new Member(id+"@test.local", "test-only-hash", id));
    }
    @AfterEach void cleanup() {
        new TransactionTemplate(tm).executeWithoutResult(tx -> {
            favorites.deleteAll(favorites.findByMember_MemberIdOrderByFavoriteIdDesc(member.getMemberId()));
            ratings.deleteAll(ratings.findByMember_MemberIdOrderByRatingIdDesc(member.getMemberId()));
            members.deleteById(member.getMemberId());
        });
    }
    @Test void successfulWriteUsesTwoStatementsAndPersistsBothRows() {
        var stats = emf.unwrap(SessionFactory.class).getStatistics();
        stats.clear();
        var response = records.create(member.getMemberId(), new CreateMovieRecordRequest(99001L,5,"optimized",true));
        assertThat(stats.getPrepareStatementCount()).isEqualTo(2);
        assertThat(ratings.existsById(response.rating().ratingId())).isTrue();
        assertThat(favorites.existsById(response.favorite().favoriteId())).isTrue();
    }
    @Test void secondInsertFailureRollsBackFirstInsert() {
        favorites.saveAndFlush(new Favorite(member,99002L));
        assertThatThrownBy(() -> records.create(member.getMemberId(), new CreateMovieRecordRequest(99002L,5,"rollback",true)))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThat(ratings.existsByMember_MemberIdAndMovieId(member.getMemberId(),99002L)).isFalse();
        assertThat(favorites.existsByMember_MemberIdAndMovieId(member.getMemberId(),99002L)).isTrue();
    }
    @Test void databaseRejectsMissingMember() {
        assertThatThrownBy(() -> records.create(Long.MAX_VALUE, new CreateMovieRecordRequest(99003L,5,null,true)))
                .isInstanceOf(DataIntegrityViolationException.class);
    }
}
