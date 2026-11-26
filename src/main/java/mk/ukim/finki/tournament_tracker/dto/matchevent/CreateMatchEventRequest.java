package mk.ukim.finki.tournament_tracker.dto.matchevent;

import jakarta.validation.constraints.NotNull;
import mk.ukim.finki.tournament_tracker.model.enums.EventType;

import java.time.LocalDateTime;
import java.util.UUID;

public record CreateMatchEventRequest(
        @NotNull
        UUID id,
        @NotNull
        EventType eventType,
        Long teamId,
        Long scorerPlayerId,
        Long assistPlayerId,
        Integer pointsAdded,
        Integer matchMinute,
        LocalDateTime createdAt
) {
}
