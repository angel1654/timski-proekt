package mk.ukim.finki.tournament_tracker.dto.user;


import java.time.LocalDateTime;

public record UserResponse(
        Long id,
        String username,
        String email,
        LocalDateTime createdAt
) {}
