package mk.ukim.finki.tournament_tracker.event;

import java.util.UUID;

public record MatchEventRecordedEvent(Long matchId, UUID eventId) {
}
