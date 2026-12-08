package mk.ukim.finki.tournament_tracker.event;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import mk.ukim.finki.tournament_tracker.dto.match.MatchResponse;
import mk.ukim.finki.tournament_tracker.dto.match.MatchUpdateMessage;
import mk.ukim.finki.tournament_tracker.dto.matchevent.MatchEventResponse;
import mk.ukim.finki.tournament_tracker.dto.standing.StandingResponse;
import mk.ukim.finki.tournament_tracker.model.Match;
import mk.ukim.finki.tournament_tracker.model.MatchEvent;
import mk.ukim.finki.tournament_tracker.model.Standing;
import mk.ukim.finki.tournament_tracker.repository.MatchEventRepository;
import mk.ukim.finki.tournament_tracker.repository.MatchRepository;
import mk.ukim.finki.tournament_tracker.repository.StandingRepository;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.time.LocalDateTime;
import java.util.List;

@Slf4j
@Component
@RequiredArgsConstructor
public class LiveBroadcastListener {

    private final SimpMessagingTemplate messagingTemplate;
    private final MatchRepository matchRepository;
    private final MatchEventRepository matchEventRepository;
    private final StandingRepository standingRepository;

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW, readOnly = true)
    public void onMatchStarted(MatchStartedEvent event) {
        matchRepository.findById(event.matchId()).ifPresent(match -> {
            MatchUpdateMessage payload = new MatchUpdateMessage("MATCH_STARTED", mapMatch(match), null);
            messagingTemplate.convertAndSend("/topic/matches/" + match.getId(), payload);
        });
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW, readOnly = true)
    public void onMatchPaused(MatchPausedEvent event) {
        matchRepository.findById(event.matchId()).ifPresent(match -> {
            MatchUpdateMessage payload = new MatchUpdateMessage("MATCH_PAUSED", mapMatch(match), null);
            messagingTemplate.convertAndSend("/topic/matches/" + match.getId(), payload);
        });
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW, readOnly = true)
    public void onMatchResumed(MatchResumedEvent event) {
        matchRepository.findById(event.matchId()).ifPresent(match -> {
            MatchUpdateMessage payload = new MatchUpdateMessage("MATCH_RESUMED", mapMatch(match), null);
            messagingTemplate.convertAndSend("/topic/matches/" + match.getId(), payload);
        });
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW, readOnly = true)
    public void onMatchEventRecorded(MatchEventRecordedEvent event) {
        matchRepository.findById(event.matchId()).ifPresent(match -> {
            MatchEventResponse eventResponse = matchEventRepository.findById(event.eventId())
                    .map(this::mapMatchEvent)
                    .orElse(null);
            MatchUpdateMessage payload = new MatchUpdateMessage("MATCH_EVENT_RECORDED", mapMatch(match), eventResponse);
            messagingTemplate.convertAndSend("/topic/matches/" + match.getId(), payload);
        });
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW, readOnly = true)
    public void onMatchFinished(MatchFinishedEvent event) {
        matchRepository.findById(event.matchId()).ifPresent(match -> {
            MatchUpdateMessage payload = new MatchUpdateMessage("MATCH_FINISHED", mapMatch(match), null);
            messagingTemplate.convertAndSend("/topic/matches/" + match.getId(), payload);
        });
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW, readOnly = true)
    public void onStandingsUpdated(StandingsUpdatedEvent event) {
        List<StandingResponse> standings = standingRepository
                .findByCompetitionIdOrderByPointsDescGoalDifferenceDescGoalsForDesc(event.competitionId())
                .stream()
                .map(this::mapStanding)
                .toList();
        messagingTemplate.convertAndSend("/topic/competitions/" + event.competitionId() + "/standings", standings);
    }

    private MatchResponse mapMatch(Match match) {
        Long competitionId = match.getCompetition() != null ? match.getCompetition().getId() : null;
        String competitionName = match.getCompetition() != null ? match.getCompetition().getName() : null;
        Long scorekeeperId = match.getScorekeeper() != null ? match.getScorekeeper().getId() : null;
        String scorekeeperUsername = match.getScorekeeper() != null ? match.getScorekeeper().getUsername() : null;

        LocalDateTime now = LocalDateTime.now();
        return new MatchResponse(
                match.getId(),
                match.getHomeScore(),
                match.getAwayScore(),
                competitionId,
                competitionName,
                match.getHomeTeam().getId(),
                match.getHomeTeam().getName(),
                match.getHomeTeam().getTeamCode(),
                match.getAwayTeam().getId(),
                match.getAwayTeam().getName(),
                match.getAwayTeam().getTeamCode(),
                match.getSportType(),
                match.getCreatedBy().getId(),
                match.getCreatedBy().getUsername(),
                scorekeeperId,
                scorekeeperUsername,
                match.getStatus(),
                match.getScheduledAt(),
                match.getCreatedAt(),
                match.getEffectiveDurationMinutes(),
                match.getElapsedSeconds() != null ? match.getElapsedSeconds() : 0L,
                match.calculateCurrentElapsedSeconds(now),
                match.getTimerStartedAt(),
                match.getPausedAt()
        );
    }

    private MatchEventResponse mapMatchEvent(MatchEvent matchEvent) {
        Long teamId = matchEvent.getTeam() != null ? matchEvent.getTeam().getId() : null;
        String teamName = matchEvent.getTeam() != null ? matchEvent.getTeam().getName() : null;
        Long scorerPlayerId = matchEvent.getScorerPlayer() != null ? matchEvent.getScorerPlayer().getId() : null;
        String scorerPlayerName = matchEvent.getScorerPlayer() != null ? matchEvent.getScorerPlayer().getName() : null;
        Long assistPlayerId = matchEvent.getAssistPlayer() != null ? matchEvent.getAssistPlayer().getId() : null;
        String assistPlayerName = matchEvent.getAssistPlayer() != null ? matchEvent.getAssistPlayer().getName() : null;

        return new MatchEventResponse(
                matchEvent.getId(),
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
                matchEvent.getCreatedAt()
        );
    }

    private StandingResponse mapStanding(Standing standing) {
        return new StandingResponse(
                standing.getId(),
                standing.getCompetition().getId(),
                standing.getTeam().getId(),
                standing.getTeam().getName(),
                standing.getTeam().getTeamCode(),
                standing.getMatchesPlayed(),
                standing.getWins(),
                standing.getDraws(),
                standing.getLosses(),
                standing.getGoalsFor(),
                standing.getGoalsAgainst(),
                standing.getGoalDifference(),
                standing.getPoints()
        );
    }
}
