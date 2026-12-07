package mk.ukim.finki.tournament_tracker.service;

import lombok.RequiredArgsConstructor;
import mk.ukim.finki.tournament_tracker.dto.team.CreateTeamRequest;
import mk.ukim.finki.tournament_tracker.dto.team.TeamResponse;
import mk.ukim.finki.tournament_tracker.exception.ResourceNotFoundException;
import mk.ukim.finki.tournament_tracker.model.Team;
import mk.ukim.finki.tournament_tracker.model.User;
import mk.ukim.finki.tournament_tracker.repository.TeamRepository;
import mk.ukim.finki.tournament_tracker.security.CurrentUserService;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class TeamService {
    private final TeamRepository teamRepository;
    private final CurrentUserService currentUserService;

    public TeamResponse createTeam(CreateTeamRequest request) {
        User user = currentUserService.getCurrentUser();
        String code = UUID.randomUUID().toString().substring(0, 6).toUpperCase();
        while (teamRepository.existsByTeamCode(code)) {
            code = UUID.randomUUID().toString().substring(0, 6).toUpperCase();
        }
        Team team = new Team(request.name(), code, LocalDateTime.now(), user);
        Team savedTeam = teamRepository.save(team);
        return mapToResponse(savedTeam);
    }

    public TeamResponse getTeamById(Long id) {
        Team team = teamRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Team not found with id: " + id));
        return mapToResponse(team);
    }

    public List<TeamResponse> getMyTeams() {
        User currentUser = currentUserService.getCurrentUser();
        return teamRepository.findByCreatedByIdOrderByCreatedAtDesc(currentUser.getId()).stream()
                .map(this::mapToResponse)
                .toList();
    }

    private TeamResponse mapToResponse(Team team) {
        User user = team.getCreatedBy();
        return new TeamResponse(
                team.getId(),
                team.getName(),
                team.getTeamCode(),
                team.getCreatedAt(),
                user.getId(),
                user.getUsername()
        );
    }
}
