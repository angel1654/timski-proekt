package mk.ukim.finki.tournament_tracker.dto.team;

import jakarta.validation.constraints.NotBlank;

public record CreateTeamRequest(
        @NotBlank
        String name,
        @NotBlank
        String createdByUsername
) {}
