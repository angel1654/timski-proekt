package mk.ukim.finki.tournament_tracker.service;

import lombok.RequiredArgsConstructor;
import mk.ukim.finki.tournament_tracker.dto.auth.AuthResponse;
import mk.ukim.finki.tournament_tracker.dto.auth.LoginRequest;
import mk.ukim.finki.tournament_tracker.dto.auth.RegisterRequest;
import mk.ukim.finki.tournament_tracker.dto.user.UserResponse;
import mk.ukim.finki.tournament_tracker.model.User;
import mk.ukim.finki.tournament_tracker.repository.UserRepository;
import mk.ukim.finki.tournament_tracker.security.JwtService;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final AuthenticationManager authenticationManager;

    public AuthResponse register(RegisterRequest request) {
        if (userRepository.existsByUsername(request.username()) || userRepository.existsByEmail(request.email())) {
            throw new IllegalArgumentException("Username or email is already taken");
        }

        User user = new User(
                request.username(),
                request.email(),
                passwordEncoder.encode(request.password()),
                LocalDateTime.now()
        );
        User savedUser = userRepository.save(user);
        String token = jwtService.generateToken(savedUser);
        return new AuthResponse(token, mapToUserResponse(savedUser));
    }

    public AuthResponse login(LoginRequest request) {
        authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(request.username(), request.password())
        );

        User user = userRepository.findByUsername(request.username())
                .or(() -> userRepository.findByEmail(request.username()))
                .orElseThrow(() -> new BadCredentialsException("Invalid username/email or password"));

        String token = jwtService.generateToken(user);
        return new AuthResponse(token, mapToUserResponse(user));
    }

    private UserResponse mapToUserResponse(User user) {
        return new UserResponse(user.getId(), user.getUsername(), user.getEmail(), user.getCreatedAt());
    }
}
