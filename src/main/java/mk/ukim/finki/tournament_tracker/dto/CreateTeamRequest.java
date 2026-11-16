package mk.ukim.finki.tournament_tracker.dto;

import jakarta.validation.constraints.NotBlank;

public record CreateTeamRequest(
        @NotBlank
        String name,
        @NotBlank
        String createdByUsername
) {}
