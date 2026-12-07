package mk.ukim.finki.tournament_tracker.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import mk.ukim.finki.tournament_tracker.dto.team.CreateTeamRequest;
import mk.ukim.finki.tournament_tracker.dto.team.TeamResponse;
import mk.ukim.finki.tournament_tracker.service.TeamService;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/teams")
@RequiredArgsConstructor
public class TeamController {
    private final TeamService teamService;

    @PostMapping
    public TeamResponse createTeam(@Valid @RequestBody CreateTeamRequest request) {
        return teamService.createTeam(request);
    }

    @GetMapping("/my")
    public List<TeamResponse> getMyTeams() {
        return teamService.getMyTeams();
    }

    @GetMapping("/{id}")
    public TeamResponse getTeamById(@PathVariable Long id) {
        return teamService.getTeamById(id);
    }
}
