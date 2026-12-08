package mk.ukim.finki.tournament_tracker.service;

import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import mk.ukim.finki.tournament_tracker.dto.matchevent.CreateMatchEventRequest;
import mk.ukim.finki.tournament_tracker.dto.matchevent.MatchEventResponse;
import mk.ukim.finki.tournament_tracker.event.MatchEventRecordedEvent;
import mk.ukim.finki.tournament_tracker.exception.ResourceNotFoundException;
import mk.ukim.finki.tournament_tracker.model.Match;
import mk.ukim.finki.tournament_tracker.model.MatchEvent;
import mk.ukim.finki.tournament_tracker.model.Player;
import mk.ukim.finki.tournament_tracker.model.Team;
import mk.ukim.finki.tournament_tracker.model.User;
import mk.ukim.finki.tournament_tracker.model.enums.EventType;
import mk.ukim.finki.tournament_tracker.model.enums.MatchStatus;
import mk.ukim.finki.tournament_tracker.repository.MatchEventRepository;
import mk.ukim.finki.tournament_tracker.repository.MatchRepository;
import mk.ukim.finki.tournament_tracker.repository.PlayerRepository;
import mk.ukim.finki.tournament_tracker.repository.TeamRepository;
import mk.ukim.finki.tournament_tracker.security.CompetitionAccessValidator;
import mk.ukim.finki.tournament_tracker.security.CurrentUserService;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.Optional;

@Service
@RequiredArgsConstructor
public class MatchEventService {
    private final MatchEventRepository matchEventRepository;
    private final MatchRepository matchRepository;
    private final TeamRepository teamRepository;
    private final PlayerRepository playerRepository;
    private final CurrentUserService currentUserService;
    private final CompetitionAccessValidator competitionAccessValidator;
    private final ApplicationEventPublisher eventPublisher;

    @Transactional
    public MatchEventResponse createMatchEvent(Long matchId, CreateMatchEventRequest request)
    {
        User currentUser = currentUserService.getCurrentUser();
        Team team = null;
        Player scorerPlayer = null;
        Player assistPlayer = null;
        Integer pointsAdded = 0;
        Match match = matchRepository.findById(matchId)
                .orElseThrow(() -> new ResourceNotFoundException("Match not found with id: " + matchId));
        if (!canOperateMatch(match, currentUser)) {
            throw new AccessDeniedException("Only the match creator or assigned scorekeeper can record match events");
        }
        if (match.getStatus() == MatchStatus.PAUSED) {
            throw new IllegalArgumentException("Match is currently paused. Resume the match to record events");
        }
        if (match.getStatus() != MatchStatus.LIVE) {
            throw new IllegalArgumentException("You can only create an event for a live match");
        }
        if (match.hasReachedTimeLimit(LocalDateTime.now())) {
            throw new IllegalArgumentException("Match has reached its regulation time limit and is finishing");
        }
        Optional<MatchEvent> existingEvent = matchEventRepository.findById(request.id());
        if (existingEvent.isPresent()) {
            if (!existingEvent.get().getMatch().getId().equals(matchId)) {
                throw new IllegalArgumentException("Event ID already exists for another match");
            }
            return mapToResponse(existingEvent.get());
        }
        if(request.teamId()!=null)
        {
            team = teamRepository.findById(request.teamId())
                    .orElseThrow(() -> new ResourceNotFoundException("Team not found with id: " + request.teamId()));
            if(!request.teamId().equals(match.getHomeTeam().getId()) && !request.teamId().equals(match.getAwayTeam().getId()))
            {
                throw new IllegalArgumentException("The team is not in the match");
            }
        }
        if(request.scorerPlayerId()!=null)
        {
            scorerPlayer = playerRepository.findById(request.scorerPlayerId())
                    .orElseThrow(() -> new ResourceNotFoundException("Player not found with id: " + request.scorerPlayerId()));
            if(team==null || !scorerPlayer.getTeam().getId().equals(team.getId()))
            {
                throw new IllegalArgumentException("Scorer does not belong to the team");
            }
        }
        if(request.assistPlayerId()!=null)
        {
            assistPlayer = playerRepository.findById(request.assistPlayerId())
                    .orElseThrow(() -> new ResourceNotFoundException("Player not found with id: " + request.assistPlayerId()));
            if(scorerPlayer==null || !assistPlayer.getTeam().getId().equals(team.getId()) || assistPlayer.getId().equals(scorerPlayer.getId()))
            {
                throw new IllegalArgumentException("Invalid assist player");
            }
        }
        if(request.eventType()==EventType.GOAL || request.eventType()==EventType.POINT)
        {
            if (request.pointsAdded() == null || request.pointsAdded() <= 0)
            {
                throw new IllegalArgumentException("Added points do not match the category");
            }
            pointsAdded = request.pointsAdded();
            if(request.teamId()==null)
            {
                throw new IllegalArgumentException("Team is missing");
            }
            if(Objects.equals(request.teamId(), match.getHomeTeam().getId()))
            {
                Integer score = match.getHomeScore();
                match.setHomeScore(score+request.pointsAdded());
            }
            else if(Objects.equals(request.teamId(), match.getAwayTeam().getId()))
            {
                Integer score = match.getAwayScore();
                match.setAwayScore(score+request.pointsAdded());
            }
            else
            {
                throw new IllegalArgumentException("The team is not in the match");
            }
            matchRepository.save(match);
        }
        LocalDateTime now = LocalDateTime.now();
        LocalDateTime localDateTime = request.createdAt() != null ? request.createdAt() : now;
        Integer resolvedMinute = request.matchMinute() != null
                ? request.matchMinute()
                : match.calculateCurrentMatchMinute(now);
        MatchEvent matchEvent = new MatchEvent(request.id(), match, team, scorerPlayer, assistPlayer, request.eventType(), pointsAdded, resolvedMinute,
                localDateTime);
        MatchEvent savedMatchEvent = matchEventRepository.save(matchEvent);
        eventPublisher.publishEvent(new MatchEventRecordedEvent(matchId, savedMatchEvent.getId()));
        return mapToResponse(savedMatchEvent);
    }

    private MatchEventResponse mapToResponse(MatchEvent matchEvent)
    {
        Long teamId = matchEvent.getTeam() != null ? matchEvent.getTeam().getId() : null;
        String teamName = matchEvent.getTeam() != null ? matchEvent.getTeam().getName() : null;
        Long scorerPlayerId = matchEvent.getScorerPlayer() != null ? matchEvent.getScorerPlayer().getId() : null;
        String scorerPlayerName = matchEvent.getScorerPlayer() != null ? matchEvent.getScorerPlayer().getName() : null;
        Long assistPlayerId = matchEvent.getAssistPlayer() != null ? matchEvent.getAssistPlayer().getId(): null;
        String assistPlayerName = matchEvent.getAssistPlayer() != null ? matchEvent.getAssistPlayer().getName() : null;
        return new MatchEventResponse(matchEvent.getId(),
                matchEvent.getMatch().getId(),
                teamId,
                teamName,
                scorerPlayerId,
                scorerPlayerName,
                assistPlayerId,
                assistPlayerName,
                matchEvent.getEventType(),
                matchEvent.getPointsAdded(),
                matchEvent.getMatchMinute(),
                matchEvent.getCreatedAt());
    }

    public List<MatchEventResponse> getMatchEventsByMatchId(Long matchId, String accessCode)
    {
        Match match = matchRepository.findById(matchId)
                .orElseThrow(() -> new ResourceNotFoundException("Match not found with id: " + matchId));
        competitionAccessValidator.verifyCanReadMatch(match, accessCode);
        return matchEventRepository.findByMatchIdOrderByCreatedAtDesc(matchId).stream().map(this::mapToResponse).toList();
    }

    @Transactional
    public List<MatchEventResponse> createMatchEventsBatch(Long matchId, List<CreateMatchEventRequest> requests)
    {
        User currentUser = currentUserService.getCurrentUser();
        Match match = matchRepository.findById(matchId)
                .orElseThrow(() -> new ResourceNotFoundException("Match not found with id: " + matchId));
        if (!canOperateMatch(match, currentUser)) {
            throw new AccessDeniedException("Only the match creator or assigned scorekeeper can record match events");
        }
        List<MatchEventResponse> responses = new ArrayList<>();
        for(CreateMatchEventRequest request : requests)
        {
            responses.add(createMatchEvent(matchId,request));
        }
        return responses;
    }

    private boolean canOperateMatch(Match match, User user) {
        boolean isCreator = match.getCreatedBy() != null && match.getCreatedBy().getId().equals(user.getId());
        boolean isScorekeeper = match.getScorekeeper() != null && match.getScorekeeper().getId().equals(user.getId());
        return isCreator || isScorekeeper;
    }
}
