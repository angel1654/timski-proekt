package mk.ukim.finki.tournament_tracker.dto.standing;

import jakarta.validation.constraints.NotBlank;

public record RegisterTeamRequest(
        @NotBlank
        String teamCode
) {
}
