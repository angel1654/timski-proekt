package mk.ukim.finki.tournament_tracker.service;

import lombok.RequiredArgsConstructor;
import mk.ukim.finki.tournament_tracker.dto.user.CreateUserRequest;
import mk.ukim.finki.tournament_tracker.dto.user.UserResponse;
import mk.ukim.finki.tournament_tracker.model.User;
import mk.ukim.finki.tournament_tracker.repository.UserRepository;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
public class UserService {
    private final UserRepository userRepository;

    public UserResponse createUser(CreateUserRequest request)
    {
        if(userRepository.existsByUsername(request.username()) || userRepository.existsByEmail(request.email()))
        {
            throw new IllegalArgumentException("Username or email is already taken");
        }
        User user = new User(request.username(),request.email(),request.password(), LocalDateTime.now());
        User savedUser = userRepository.save(user);
        return new UserResponse(savedUser.getId(), savedUser.getUsername(), savedUser.getEmail(), savedUser.getCreatedAt());
    }
    public UserResponse getUserById(Long id)
    {
        User user = userRepository.findById(id).orElseThrow(() -> new IllegalArgumentException("User not found"));
        return new UserResponse(user.getId(), user.getUsername(), user.getEmail(), user.getCreatedAt());
    }
}
