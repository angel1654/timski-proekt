package mk.ukim.finki.tournament_tracker.dto.team;

import java.time.LocalDateTime;

public record TeamResponse(
        Long id,
        String name,
        String teamCode,
        LocalDateTime createdAt,
        Long createdByUserId,
        String createdByUsername
) {}
