package mk.ukim.finki.tournament_tracker.dto.match;

import mk.ukim.finki.tournament_tracker.dto.matchevent.MatchEventResponse;

public record MatchUpdateMessage(
        String type,
        MatchResponse match,
        MatchEventResponse event
) {}
