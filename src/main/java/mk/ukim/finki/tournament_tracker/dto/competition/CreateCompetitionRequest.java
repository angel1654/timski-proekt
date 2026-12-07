package mk.ukim.finki.tournament_tracker.dto.competition;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import mk.ukim.finki.tournament_tracker.model.enums.CompetitionVisibility;
import mk.ukim.finki.tournament_tracker.model.enums.SportType;

public record CreateCompetitionRequest(
        @NotBlank
        String name,
        @NotNull
        SportType sportType,
        @NotNull
        CompetitionVisibility competitionVisibility
) {}
