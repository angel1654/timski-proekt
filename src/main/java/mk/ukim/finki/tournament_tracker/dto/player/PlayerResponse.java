package mk.ukim.finki.tournament_tracker.dto.player;

public record PlayerResponse(
        Long id,
        String name,
        String teamName,
        Long teamId,
        String teamCode,
        Integer shirtNumber
)
{}
