package mk.ukim.finki.tournament_tracker.repository;

import mk.ukim.finki.tournament_tracker.model.Competition;
import mk.ukim.finki.tournament_tracker.model.enums.CompetitionVisibility;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CompetitionRepository extends JpaRepository<Competition,Long> {
    boolean existsByAccessCode(String accessCode);
    List<Competition> findByCompetitionVisibility(CompetitionVisibility competitionVisibility);
}
