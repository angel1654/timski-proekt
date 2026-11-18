package mk.ukim.finki.tournament_tracker.dto.competition;

import mk.ukim.finki.tournament_tracker.model.enums.CompetitionStatus;
import mk.ukim.finki.tournament_tracker.model.enums.CompetitionVisibility;
import mk.ukim.finki.tournament_tracker.model.enums.SportType;

import java.time.LocalDateTime;

public record CompetitionResponse(
        Long id,
        String name,
        SportType sportType,
        CompetitionStatus status,
        CompetitionVisibility visibility,
        String accessCode,
        Integer pointsPerWin,
        Integer pointsPerDraw,
        Integer pointsPerLoss,
        Long createdByUserId,
        String createdByUsername,
        LocalDateTime createdAt
) {
}
