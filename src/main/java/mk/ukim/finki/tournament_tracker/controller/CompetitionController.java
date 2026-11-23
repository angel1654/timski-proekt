package mk.ukim.finki.tournament_tracker.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import mk.ukim.finki.tournament_tracker.dto.competition.CompetitionResponse;
import mk.ukim.finki.tournament_tracker.dto.competition.CreateCompetitionRequest;
import mk.ukim.finki.tournament_tracker.service.CompetitionService;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/competitions")
public class CompetitionController {
    private final CompetitionService competitionService;

    @PostMapping
    public CompetitionResponse createCompetition(@Valid @RequestBody CreateCompetitionRequest request)
    {
        return competitionService.createCompetition(request);
    }

    @GetMapping("/{id}")
    public CompetitionResponse getCompetitionById(@PathVariable Long id)
    {
        return competitionService.getCompetitionById(id);
    }

    @GetMapping("/public")
    public List<CompetitionResponse> getPublicCompetitions()
    {
        return competitionService.getPublicCompetitions();
    }

    @PatchMapping("/{id}/start")
    public CompetitionResponse startCompetition(@PathVariable Long id)
    {
        return competitionService.startCompetition(id);
    }
}
