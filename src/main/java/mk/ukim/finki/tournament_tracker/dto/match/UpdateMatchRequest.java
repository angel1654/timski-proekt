package mk.ukim.finki.tournament_tracker.dto.match;

import java.time.LocalDateTime;

public record UpdateMatchRequest(
        Long scorekeeperId,
        String scorekeeperUsername,
        LocalDateTime scheduledAt
) {}
