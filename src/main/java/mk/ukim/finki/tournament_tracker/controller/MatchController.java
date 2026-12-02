package mk.ukim.finki.tournament_tracker.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import mk.ukim.finki.tournament_tracker.dto.match.CreateMatchRequest;
import mk.ukim.finki.tournament_tracker.dto.match.GenerateFixturesRequest;
import mk.ukim.finki.tournament_tracker.dto.match.MatchResponse;
import mk.ukim.finki.tournament_tracker.service.MatchService;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/matches")
public class MatchController {

    private final MatchService matchService;

    @PostMapping
    public MatchResponse createMatch(@Valid @RequestBody CreateMatchRequest request)
    {
        return matchService.createMatch(request);
    }

    @GetMapping("/competition/{competitionId}")
    public List<MatchResponse> getMatchesByCompetitionId(@PathVariable Long competitionId)
    {
        return matchService.getMatchesByCompetitionId(competitionId);
    }

    @GetMapping("/{matchId}")
    public MatchResponse getMatchById(@PathVariable Long matchId)
    {
        return matchService.getMatchById(matchId);
    }

    @PatchMapping("/{matchId}/start")
    public MatchResponse startMatch(@PathVariable Long matchId)
    {
        return matchService.startMatch(matchId);
    }

    @PatchMapping("/{matchId}/finish")
    public MatchResponse finishMatch(@PathVariable Long matchId)
    {
        return matchService.finishMatch(matchId);
    }
    @PostMapping("/competition/{competitionId}/generate")
    public List<MatchResponse> generateFixtures(@PathVariable Long competitionId, @RequestBody(required = false) GenerateFixturesRequest request) {
        return matchService.generateFixtures(competitionId, request);
    }
}
