package mk.ukim.finki.tournament_tracker.repository;

import mk.ukim.finki.tournament_tracker.model.Match;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MatchRepository extends JpaRepository<Match,Long> {
}
