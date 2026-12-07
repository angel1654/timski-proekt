package mk.ukim.finki.tournament_tracker.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import mk.ukim.finki.tournament_tracker.dto.matchevent.CreateMatchEventRequest;
import mk.ukim.finki.tournament_tracker.dto.matchevent.MatchEventResponse;
import mk.ukim.finki.tournament_tracker.service.MatchEventService;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/matches/{matchId}/events")
public class MatchEventController {
    private final MatchEventService matchEventService;

    @PostMapping
    public MatchEventResponse createMatchEvent(@PathVariable Long matchId, @Valid @RequestBody CreateMatchEventRequest request)
    {
        return matchEventService.createMatchEvent(matchId,request);
    }

    @GetMapping
    public List<MatchEventResponse> getMatchEventsByMatchId(
            @PathVariable Long matchId,
            @RequestParam(required = false) String accessCode
    ) {
        return matchEventService.getMatchEventsByMatchId(matchId, accessCode);
    }

    @PostMapping("/batch")
    public List<MatchEventResponse> createMatchEventsBatch(@PathVariable Long matchId, @RequestBody List<@Valid CreateMatchEventRequest> request)
    {
        return matchEventService.createMatchEventsBatch(matchId,request);
    }
}
