package mk.ukim.finki.tournament_tracker.dto.auth;

import mk.ukim.finki.tournament_tracker.dto.user.UserResponse;

public record AuthResponse(
        String token,
        UserResponse user
) {}
