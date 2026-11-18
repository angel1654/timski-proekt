package mk.ukim.finki.tournament_tracker.dto.competition;

import mk.ukim.finki.tournament_tracker.model.enums.CompetitionVisibility;
import mk.ukim.finki.tournament_tracker.model.enums.SportType;

public record CreateCompetitionRequest(
        String name,
        SportType sportType,
        CompetitionVisibility competitionVisibility,
        Long userId
) {
}
