package mk.ukim.finki.tournament_tracker.controller;

import lombok.RequiredArgsConstructor;
import mk.ukim.finki.tournament_tracker.dto.user.UserResponse;
import mk.ukim.finki.tournament_tracker.service.UserService;
import org.springframework.web.bind.annotation.*;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/users")
public class UserController {
    private final UserService userService;

    @GetMapping("/me")
    public UserResponse getCurrentUser() {
        return userService.getCurrentUser();
    }

    @GetMapping("/{id}")
    public UserResponse getUserById(@PathVariable Long id) {
        return userService.getUserById(id);
    }
}
