package mk.ukim.finki.tournament_tracker.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import mk.ukim.finki.tournament_tracker.dto.standing.RegisterTeamRequest;
import mk.ukim.finki.tournament_tracker.dto.standing.StandingResponse;
import mk.ukim.finki.tournament_tracker.service.StandingService;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/competitions")
public class StandingController {
    private final StandingService standingService;

    @PostMapping("/{competitionId}/teams")
    public StandingResponse registerTeam(@PathVariable Long competitionId,@Valid @RequestBody RegisterTeamRequest request)
    {
        return standingService.registerTeam(competitionId,request);
    }

    @GetMapping("/{competitionId}/standings")
    public List<StandingResponse> getStandingsByCompetitionId(
            @PathVariable Long competitionId,
            @RequestParam(required = false) String accessCode
    ) {
        return standingService.getStandingsByCompetitionId(competitionId, accessCode);
    }
}
