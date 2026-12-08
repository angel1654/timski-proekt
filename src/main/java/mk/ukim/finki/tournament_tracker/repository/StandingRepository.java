package mk.ukim.finki.tournament_tracker.repository;

import mk.ukim.finki.tournament_tracker.model.Standing;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface StandingRepository extends JpaRepository<Standing,Long> {
    List<Standing> findByCompetitionIdOrderByPointsDescGoalDifferenceDescGoalsForDesc(Long competitionId);
    Optional<Standing> findByCompetitionIdAndTeamId(Long competitionId, Long teamId);
    boolean existsByCompetitionIdAndTeamId(Long competitionId, Long teamId);
    long countByCompetitionId(Long competitionId);
    void deleteByCompetitionId(Long competitionId);
}
