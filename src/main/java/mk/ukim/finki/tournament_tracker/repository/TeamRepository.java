package mk.ukim.finki.tournament_tracker.repository;

import mk.ukim.finki.tournament_tracker.model.Team;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface TeamRepository extends JpaRepository<Team, Long> {
    boolean existsByTeamCode(String teamCode);
    Optional<Team> findByTeamCode(String teamCode);
    List<Team> findByCreatedByIdOrderByCreatedAtDesc(Long userId);
}
