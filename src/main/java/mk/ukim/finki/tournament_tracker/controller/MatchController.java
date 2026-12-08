package mk.ukim.finki.tournament_tracker.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import mk.ukim.finki.tournament_tracker.dto.match.CreateMatchRequest;
import mk.ukim.finki.tournament_tracker.dto.match.GenerateFixturesRequest;
import mk.ukim.finki.tournament_tracker.dto.match.MatchResponse;
import mk.ukim.finki.tournament_tracker.dto.match.UpdateMatchRequest;
import mk.ukim.finki.tournament_tracker.model.enums.MatchStatus;
import mk.ukim.finki.tournament_tracker.service.MatchService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/matches")
public class MatchController {

    private final MatchService matchService;

    @PostMapping
    public MatchResponse createMatch(@Valid @RequestBody CreateMatchRequest request) {
        return matchService.createMatch(request);
    }

    @GetMapping("/my")
    public List<MatchResponse> getMyMatches(@RequestParam(required = false) MatchStatus status) {
        return matchService.getMyMatches(status);
    }

    @GetMapping("/public")
    public List<MatchResponse> getPublicMatches(@RequestParam(required = false) MatchStatus status) {
        return matchService.getPublicMatches(status);
    }

    @GetMapping("/live")
    public List<MatchResponse> getLivePublicMatches() {
        return matchService.getLivePublicMatches();
    }

    @GetMapping("/competition/{competitionId}")
    public List<MatchResponse> getMatchesByCompetitionId(
            @PathVariable Long competitionId,
            @RequestParam(required = false) String accessCode
    ) {
        return matchService.getMatchesByCompetitionId(competitionId, accessCode);
    }

    @GetMapping("/{matchId}")
    public MatchResponse getMatchById(
            @PathVariable Long matchId,
            @RequestParam(required = false) String accessCode
    ) {
        return matchService.getMatchById(matchId, accessCode);
    }

    @PatchMapping("/{matchId}")
    public MatchResponse updateMatch(@PathVariable Long matchId, @RequestBody UpdateMatchRequest request) {
        return matchService.updateMatch(matchId, request);
    }

    @DeleteMapping("/{matchId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteMatch(@PathVariable Long matchId) {
        matchService.deleteMatch(matchId);
    }

    @PatchMapping("/{matchId}/start")
    public MatchResponse startMatch(@PathVariable Long matchId) {
        return matchService.startMatch(matchId);
    }

    @PatchMapping("/{matchId}/pause")
    public MatchResponse pauseMatch(@PathVariable Long matchId) {
        return matchService.pauseMatch(matchId);
    }

    @PatchMapping("/{matchId}/resume")
    public MatchResponse resumeMatch(@PathVariable Long matchId) {
        return matchService.resumeMatch(matchId);
    }

    @PatchMapping("/{matchId}/finish")
    public MatchResponse finishMatch(@PathVariable Long matchId) {
        return matchService.finishMatch(matchId);
    }

    @PostMapping("/competition/{competitionId}/generate")
    public List<MatchResponse> generateFixtures(
            @PathVariable Long competitionId,
            @RequestBody(required = false) GenerateFixturesRequest request
    ) {
        return matchService.generateFixtures(competitionId, request);
    }
}
