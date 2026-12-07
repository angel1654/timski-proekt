package mk.ukim.finki.tournament_tracker.service;

import lombok.RequiredArgsConstructor;
import mk.ukim.finki.tournament_tracker.dto.user.UserResponse;
import mk.ukim.finki.tournament_tracker.exception.ResourceNotFoundException;
import mk.ukim.finki.tournament_tracker.model.User;
import mk.ukim.finki.tournament_tracker.repository.UserRepository;
import mk.ukim.finki.tournament_tracker.security.CurrentUserService;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class UserService {
    private final UserRepository userRepository;
    private final CurrentUserService currentUserService;

    public UserResponse getCurrentUser() {
        User user = currentUserService.getCurrentUser();
        return mapToResponse(user);
    }

    public UserResponse getUserById(Long id) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + id));
        return mapToResponse(user);
    }

    private UserResponse mapToResponse(User user) {
        return new UserResponse(user.getId(), user.getUsername(), user.getEmail(), user.getCreatedAt());
    }
}
