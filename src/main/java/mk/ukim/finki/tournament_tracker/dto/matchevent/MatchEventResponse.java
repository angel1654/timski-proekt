package mk.ukim.finki.tournament_tracker.dto.matchevent;


import mk.ukim.finki.tournament_tracker.model.enums.EventType;

import java.time.LocalDateTime;
import java.util.UUID;

public record MatchEventResponse(
        UUID id,
        Long matchId,
        Long teamId,
        String teamName,
        Long scorerPlayerId,
        String scorerPlayerName,
        Long assistPlayerId,
        String assistPlayerName,
        EventType eventType,
        Integer pointsAdded,
        Integer matchMinute,
        LocalDateTime createdAt
) {
}
