package mk.ukim.finki.tournament_tracker.repository;

import mk.ukim.finki.tournament_tracker.model.Competition;
import mk.ukim.finki.tournament_tracker.model.enums.CompetitionVisibility;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CompetitionRepository extends JpaRepository<Competition, Long> {
    boolean existsByAccessCode(String accessCode);
    Optional<Competition> findByAccessCode(String accessCode);
    List<Competition> findByCompetitionVisibility(CompetitionVisibility competitionVisibility);
    List<Competition> findByCreatedByIdOrderByCreatedAtDesc(Long userId);
}
