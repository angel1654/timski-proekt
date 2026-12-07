package mk.ukim.finki.tournament_tracker.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import mk.ukim.finki.tournament_tracker.dto.player.CreatePlayerRequest;
import mk.ukim.finki.tournament_tracker.dto.player.PlayerResponse;
import mk.ukim.finki.tournament_tracker.service.PlayerService;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/players")
public class PlayerController {
    private final PlayerService playerService;

    @PostMapping
    public PlayerResponse createPlayer(@Valid @RequestBody CreatePlayerRequest request)
    {
        return playerService.createPlayer(request);
    }

    @GetMapping("/{id}")
    public PlayerResponse getPlayerById(@PathVariable Long id)
    {
        return playerService.getPlayerById(id);
    }

    @GetMapping("/team/{teamId}")
    public List<PlayerResponse> getPlayersByTeamId(@PathVariable Long teamId)
    {
        return playerService.getPlayersByTeamId(teamId);
    }

}
