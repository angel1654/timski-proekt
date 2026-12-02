package mk.ukim.finki.tournament_tracker.repository;

import mk.ukim.finki.tournament_tracker.model.Match;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface MatchRepository extends JpaRepository<Match,Long> {
    List<Match> findByCompetitionIdOrderByScheduledAtAsc(Long competitionId);
    boolean existsByCompetitionId(Long competitionId);
}
