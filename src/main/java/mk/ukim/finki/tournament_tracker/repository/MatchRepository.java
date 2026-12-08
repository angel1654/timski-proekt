package mk.ukim.finki.tournament_tracker.repository;

import mk.ukim.finki.tournament_tracker.model.Match;
import mk.ukim.finki.tournament_tracker.model.enums.CompetitionVisibility;
import mk.ukim.finki.tournament_tracker.model.enums.MatchStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;

public interface MatchRepository extends JpaRepository<Match, Long> {
    List<Match> findByCompetitionIdOrderByScheduledAtAsc(Long competitionId);
    boolean existsByCompetitionId(Long competitionId);

    @Query("SELECT m FROM Match m JOIN m.competition c WHERE c.competitionVisibility = :visibility ORDER BY m.scheduledAt ASC, m.createdAt DESC")
    List<Match> findByCompetitionVisibility(@Param("visibility") CompetitionVisibility visibility);

    @Query("SELECT m FROM Match m JOIN m.competition c WHERE c.competitionVisibility = :visibility AND m.status = :status ORDER BY m.scheduledAt ASC, m.createdAt DESC")
    List<Match> findByCompetitionVisibilityAndStatus(
            @Param("visibility") CompetitionVisibility visibility,
            @Param("status") MatchStatus status
    );

    @Query("SELECT DISTINCT m FROM Match m LEFT JOIN m.scorekeeper sk WHERE m.createdBy.id = :userId OR sk.id = :userId ORDER BY m.createdAt DESC")
    List<Match> findMyMatches(@Param("userId") Long userId);

    @Query("SELECT DISTINCT m FROM Match m LEFT JOIN m.scorekeeper sk WHERE (m.createdBy.id = :userId OR sk.id = :userId) AND m.status = :status ORDER BY m.createdAt DESC")
    List<Match> findMyMatchesByStatus(
            @Param("userId") Long userId,
            @Param("status") MatchStatus status
    );

    List<Match> findByStatus(MatchStatus status);

    List<Match> findByStatusAndPausedAtBefore(MatchStatus status, LocalDateTime cutoff);

    void deleteByCompetitionId(Long competitionId);
}
