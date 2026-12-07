package mk.ukim.finki.tournament_tracker.service;

import lombok.RequiredArgsConstructor;
import mk.ukim.finki.tournament_tracker.dto.player.CreatePlayerRequest;
import mk.ukim.finki.tournament_tracker.dto.player.PlayerResponse;
import mk.ukim.finki.tournament_tracker.exception.ResourceNotFoundException;
import mk.ukim.finki.tournament_tracker.model.Player;
import mk.ukim.finki.tournament_tracker.model.Team;
import mk.ukim.finki.tournament_tracker.model.User;
import mk.ukim.finki.tournament_tracker.repository.PlayerRepository;
import mk.ukim.finki.tournament_tracker.repository.TeamRepository;
import mk.ukim.finki.tournament_tracker.security.CurrentUserService;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
@RequiredArgsConstructor
public class PlayerService {
    private final PlayerRepository playerRepository;
    private final TeamRepository teamRepository;
    private final CurrentUserService currentUserService;

    public PlayerResponse createPlayer(CreatePlayerRequest request) {
        User currentUser = currentUserService.getCurrentUser();
        Team team = teamRepository.findByTeamCode(request.teamCode())
                .orElseThrow(() -> new ResourceNotFoundException("Team not found with code: " + request.teamCode()));
        if (!team.getCreatedBy().getId().equals(currentUser.getId())) {
            throw new AccessDeniedException("Only the team creator can add players to this team");
        }
        Player player = new Player(request.name(), team, request.shirtNumber());
        Player savedPlayer = playerRepository.save(player);
        return mapToResponse(savedPlayer);
    }

    public PlayerResponse getPlayerById(Long id) {
        Player player = playerRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Player not found with id: " + id));
        return mapToResponse(player);
    }

    public List<PlayerResponse> getPlayersByTeamId(Long teamId) {
        if (!teamRepository.existsById(teamId)) {
            throw new ResourceNotFoundException("Team not found with id: " + teamId);
        }
        return playerRepository.findByTeamId(teamId).stream()
                .map(this::mapToResponse)
                .toList();
    }

    private PlayerResponse mapToResponse(Player player) {
        Team team = player.getTeam();
        return new PlayerResponse(
                player.getId(),
                player.getName(),
                team.getName(),
                team.getId(),
                team.getTeamCode(),
                player.getShirtNumber()
        );
    }
}
