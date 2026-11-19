package mk.ukim.finki.tournament_tracker.dto.standing;


public record StandingResponse(
        Long id,
        Long competitionId,
        Long teamId,
        String teamName,
        String teamCode,
        Integer matchesPlayed,
        Integer wins,
        Integer draws,
        Integer losses,
        Integer goalsFor,
        Integer goalsAgainst,
        Integer goalDifference,
        Integer points
) {
}
