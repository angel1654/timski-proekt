package mk.ukim.finki.tournament_tracker.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import mk.ukim.finki.tournament_tracker.dto.user.CreateUserRequest;
import mk.ukim.finki.tournament_tracker.dto.user.UserResponse;
import mk.ukim.finki.tournament_tracker.service.UserService;
import org.springframework.web.bind.annotation.*;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/users")
public class UserController {
    private final UserService userService;

    @PostMapping
    public UserResponse createUser(@Valid @RequestBody CreateUserRequest createUserRequest)
    {
        return userService.createUser(createUserRequest);
    }
    @GetMapping("{id}")
    public UserResponse getUserById(@PathVariable Long id)
    {
        return userService.getUserById(id);
    }
}
