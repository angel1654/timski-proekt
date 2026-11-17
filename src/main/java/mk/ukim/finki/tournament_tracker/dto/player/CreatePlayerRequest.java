package mk.ukim.finki.tournament_tracker.dto.player;

import jakarta.validation.constraints.NotBlank;

public record CreatePlayerRequest(
        @NotBlank
        String name,
        @NotBlank
        String teamCode,
        Integer shirtNumber
) {
}
