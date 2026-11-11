package mk.ukim.finki.tournament_tracker.repository;

import mk.ukim.finki.tournament_tracker.model.MatchEvent;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface MatchEventRepository extends JpaRepository<MatchEvent, UUID> {
}
