package mk.ukim.finki.tournament_tracker.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import mk.ukim.finki.tournament_tracker.dto.competition.CompetitionResponse;
import mk.ukim.finki.tournament_tracker.dto.competition.CreateCompetitionRequest;
import mk.ukim.finki.tournament_tracker.service.CompetitionService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/competitions")
public class CompetitionController {
    private final CompetitionService competitionService;

    @PostMapping
    public CompetitionResponse createCompetition(@Valid @RequestBody CreateCompetitionRequest request) {
        return competitionService.createCompetition(request);
    }

    @GetMapping("/public")
    public List<CompetitionResponse> getPublicCompetitions() {
        return competitionService.getPublicCompetitions();
    }

    @GetMapping("/my")
    public List<CompetitionResponse> getMyCompetitions() {
        return competitionService.getMyCompetitions();
    }

    @GetMapping("/code/{accessCode}")
    public CompetitionResponse getCompetitionByAccessCode(@PathVariable String accessCode) {
        return competitionService.getCompetitionByAccessCode(accessCode);
    }

    @GetMapping("/{id}")
    public CompetitionResponse getCompetitionById(
            @PathVariable Long id,
            @RequestParam(required = false) String accessCode
    ) {
        return competitionService.getCompetitionById(id, accessCode);
    }

    @PatchMapping("/{id}/start")
    public CompetitionResponse startCompetition(@PathVariable Long id) {
        return competitionService.startCompetition(id);
    }

    @PatchMapping("/{id}/complete")
    public CompetitionResponse completeCompetition(@PathVariable Long id) {
        return competitionService.completeCompetition(id);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteCompetition(@PathVariable Long id) {
        competitionService.deleteCompetition(id);
    }
}
