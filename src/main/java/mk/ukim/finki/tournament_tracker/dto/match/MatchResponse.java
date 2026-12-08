package mk.ukim.finki.tournament_tracker.dto.match;

import mk.ukim.finki.tournament_tracker.model.enums.MatchStatus;
import mk.ukim.finki.tournament_tracker.model.enums.SportType;

import java.time.LocalDateTime;

public record MatchResponse(
    Long id,
    Integer homeScore,
    Integer awayScore,
    Long competitionId,
    String competitionName,
    Long homeTeamId,
    String homeTeamName,
    String homeTeamCode,
    Long awayTeamId,
    String awayTeamName,
    String awayTeamCode,
    SportType sportType,
    Long createdById,
    String createdByUsername,
    Long scorekeeperId,
    String scorekeeperUsername,
    MatchStatus status,
    LocalDateTime scheduledAt,
    LocalDateTime createdAt,
    Integer durationMinutes,
    Long elapsedSeconds,
    Long currentElapsedSeconds,
    LocalDateTime timerStartedAt,
    LocalDateTime pausedAt
) {
}
