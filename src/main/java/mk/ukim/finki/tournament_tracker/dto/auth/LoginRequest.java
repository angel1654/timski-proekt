package mk.ukim.finki.tournament_tracker.dto.auth;

import com.fasterxml.jackson.annotation.JsonAlias;
import jakarta.validation.constraints.NotBlank;

public record LoginRequest(
        @NotBlank
        @JsonAlias({"usernameOrEmail", "email"})
        String username,
        @NotBlank
        String password
) {}
