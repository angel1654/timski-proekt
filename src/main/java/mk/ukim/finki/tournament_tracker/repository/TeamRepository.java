package mk.ukim.finki.tournament_tracker.repository;

import mk.ukim.finki.tournament_tracker.model.Team;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TeamRepository extends JpaRepository<Team,Long> {
}
