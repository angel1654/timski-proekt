package mk.ukim.finki.tournament_tracker.dto.match;

import jakarta.validation.constraints.NotBlank;
import mk.ukim.finki.tournament_tracker.model.enums.SportType;

import java.time.LocalDateTime;

public record CreateMatchRequest(
        Long competitionId,
        @NotBlank
        String homeTeamCode,
        @NotBlank
        String awayTeamCode,
        Long scorekeeperId,
        String scorekeeperUsername,
        SportType sportType,
        LocalDateTime scheduledAt
) {}
