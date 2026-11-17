package mk.ukim.finki.tournament_tracker.service;

import lombok.RequiredArgsConstructor;
import mk.ukim.finki.tournament_tracker.dto.player.CreatePlayerRequest;
import mk.ukim.finki.tournament_tracker.dto.player.PlayerResponse;
import mk.ukim.finki.tournament_tracker.model.Player;
import mk.ukim.finki.tournament_tracker.model.Team;
import mk.ukim.finki.tournament_tracker.repository.PlayerRepository;
import mk.ukim.finki.tournament_tracker.repository.TeamRepository;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
@RequiredArgsConstructor
public class PlayerService {
    private final PlayerRepository playerRepository;
    private final TeamRepository teamRepository;

    public PlayerResponse createPlayer(CreatePlayerRequest request)
    {
        Team team = teamRepository.findByTeamCode(request.teamCode()).orElseThrow(() -> new IllegalArgumentException("The team code does not exist"));
        Player player = new Player(request.name(),team,request.shirtNumber());
        Player savedPlayer = playerRepository.save(player);
        return new PlayerResponse(savedPlayer.getId(),savedPlayer.getName(),team.getName(),team.getId(),team.getTeamCode(),savedPlayer.getShirtNumber());
    }

    public PlayerResponse getPlayerById(Long id)
    {
        Player player = playerRepository.findById(id).orElseThrow(() -> new IllegalArgumentException("The id does not exist"));
        Team team = player.getTeam();
        return new PlayerResponse(player.getId(),player.getName(),team.getName(),team.getId(),team.getTeamCode(),player.getShirtNumber());
    }

    public List<PlayerResponse> getPlayersByTeamId(Long teamId)
    {
        Team team = teamRepository.findById(teamId)
                .orElseThrow(() -> new IllegalArgumentException("The team id does not exist"));
        return playerRepository.findByTeamId(teamId).stream().map(player -> new PlayerResponse(player.getId(),
                player.getName(),
                team.getName(),
                team.getId(),
                team.getTeamCode(),
                player.getShirtNumber())).toList();
    }
}
