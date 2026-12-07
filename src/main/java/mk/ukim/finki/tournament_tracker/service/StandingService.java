package mk.ukim.finki.tournament_tracker.service;

import lombok.RequiredArgsConstructor;
import mk.ukim.finki.tournament_tracker.dto.standing.RegisterTeamRequest;
import mk.ukim.finki.tournament_tracker.dto.standing.StandingResponse;
import mk.ukim.finki.tournament_tracker.event.MatchFinishedEvent;
import mk.ukim.finki.tournament_tracker.event.StandingsUpdatedEvent;
import mk.ukim.finki.tournament_tracker.exception.ResourceNotFoundException;
import mk.ukim.finki.tournament_tracker.model.Competition;
import mk.ukim.finki.tournament_tracker.model.Match;
import mk.ukim.finki.tournament_tracker.model.Standing;
import mk.ukim.finki.tournament_tracker.model.Team;
import mk.ukim.finki.tournament_tracker.model.User;
import mk.ukim.finki.tournament_tracker.model.enums.CompetitionStatus;
import mk.ukim.finki.tournament_tracker.repository.CompetitionRepository;
import mk.ukim.finki.tournament_tracker.repository.MatchRepository;
import mk.ukim.finki.tournament_tracker.repository.StandingRepository;
import mk.ukim.finki.tournament_tracker.repository.TeamRepository;
import mk.ukim.finki.tournament_tracker.security.CompetitionAccessValidator;
import mk.ukim.finki.tournament_tracker.security.CurrentUserService;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;

import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.util.List;

@Service
@RequiredArgsConstructor
public class StandingService {
    private final StandingRepository standingRepository;
    private final TeamRepository teamRepository;
    private final CompetitionRepository competitionRepository;
    private final MatchRepository matchRepository;
    private final CurrentUserService currentUserService;
    private final CompetitionAccessValidator competitionAccessValidator;
    private final ApplicationEventPublisher eventPublisher;

    public StandingResponse registerTeam(Long competitionId, RegisterTeamRequest request)
    {
        User currentUser = currentUserService.getCurrentUser();
        Competition competition = competitionRepository.findById(competitionId)
                .orElseThrow(() -> new ResourceNotFoundException("Competition not found with id: " + competitionId));
        if (!competition.getCreatedBy().getId().equals(currentUser.getId())) {
            throw new AccessDeniedException("Only the competition creator can register teams");
        }
        Team team = teamRepository.findByTeamCode(request.teamCode())
                .orElseThrow(() -> new ResourceNotFoundException("Team not found with code: " + request.teamCode()));
        if(!competition.getCompetitionStatus().equals(CompetitionStatus.DRAFT)) {
            throw new IllegalArgumentException("Teams can only be registered while the competition is in DRAFT status");
        }
        if(standingRepository.existsByCompetitionIdAndTeamId(competitionId,team.getId()))
        {
            throw new IllegalArgumentException("Team already registered");
        }
        Standing standing = new Standing(competition,team);
        Standing savedStanding = standingRepository.save(standing);
        return mapToResponse(savedStanding);
    }

    public List<StandingResponse> getStandingsByCompetitionId(Long competitionId, String accessCode)
    {
        Competition competition = competitionRepository.findById(competitionId)
                .orElseThrow(() -> new ResourceNotFoundException("Competition not found with id: " + competitionId));
        competitionAccessValidator.verifyCanReadCompetition(competition, accessCode);
        return standingRepository.findByCompetitionIdOrderByPointsDescGoalDifferenceDescGoalsForDesc(competitionId).stream()
                .map(this::mapToResponse)
                .toList();
    }

    private StandingResponse mapToResponse(Standing standing) {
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

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void onMatchFinished(MatchFinishedEvent event)
    {
        Match match = matchRepository.findById(event.matchId())
                .orElseThrow(() -> new ResourceNotFoundException("Match not found with id: " + event.matchId()));
        if(match.getCompetition()==null)
        {
            return;
        }
        Competition competition = match.getCompetition();
        Standing homeTeamStanding = standingRepository.findByCompetitionIdAndTeamId(match.getCompetition().getId(),match.getHomeTeam().getId())
                .orElseThrow(() -> new ResourceNotFoundException("Standing not found for home team in competition"));
        Standing awayTeamStanding = standingRepository.findByCompetitionIdAndTeamId(match.getCompetition().getId(),match.getAwayTeam().getId())
                .orElseThrow(() -> new ResourceNotFoundException("Standing not found for away team in competition"));

        Integer homeTeamMatchesPlayed = homeTeamStanding.getMatchesPlayed();
        Integer awayTeamMatchesPlayed = awayTeamStanding.getMatchesPlayed();
        homeTeamStanding.setMatchesPlayed(homeTeamMatchesPlayed+1);
        awayTeamStanding.setMatchesPlayed(awayTeamMatchesPlayed+1);

        Integer homeScore = homeTeamStanding.getGoalsFor();
        Integer awayScore = awayTeamStanding.getGoalsFor();
        homeTeamStanding.setGoalsFor(homeScore+match.getHomeScore());
        awayTeamStanding.setGoalsFor(awayScore+match.getAwayScore());

        Integer homeGoalsAgainst = homeTeamStanding.getGoalsAgainst();
        Integer awayGoalsAgainst = awayTeamStanding.getGoalsAgainst();
        homeTeamStanding.setGoalsAgainst(homeGoalsAgainst + match.getAwayScore());
        awayTeamStanding.setGoalsAgainst(awayGoalsAgainst + match.getHomeScore());

        Integer homeGoalDifference = homeTeamStanding.getGoalDifference();
        Integer awayGoalDifference = awayTeamStanding.getGoalDifference();
        homeTeamStanding.setGoalDifference(homeGoalDifference + match.getHomeScore() - match.getAwayScore());
        awayTeamStanding.setGoalDifference(awayGoalDifference + match.getAwayScore() - match.getHomeScore());

        if(match.getHomeScore()>match.getAwayScore())
        {
            Integer homeWins = homeTeamStanding.getWins();
            homeTeamStanding.setWins(homeWins+1);
            Integer awayLoss = awayTeamStanding.getLosses();
            awayTeamStanding.setLosses(awayLoss+1);
            homeTeamStanding.setPoints(homeTeamStanding.getPoints()+competition.getPointsPerWin());
            awayTeamStanding.setPoints(awayTeamStanding.getPoints()+competition.getPointsPerLoss());
        }
        else if(match.getAwayScore()>match.getHomeScore())
        {
            Integer awayWins = awayTeamStanding.getWins();
            awayTeamStanding.setWins(awayWins+1);
            Integer homeLoss = homeTeamStanding.getLosses();
            homeTeamStanding.setLosses(homeLoss+1);
            awayTeamStanding.setPoints(awayTeamStanding.getPoints()+competition.getPointsPerWin());
            homeTeamStanding.setPoints(homeTeamStanding.getPoints()+competition.getPointsPerLoss());
        }
        else {
            Integer homeDraw = homeTeamStanding.getDraws();
            homeTeamStanding.setDraws(homeDraw+1);
            Integer awayDraw = awayTeamStanding.getDraws();
            awayTeamStanding.setDraws(awayDraw+1);
            homeTeamStanding.setPoints(homeTeamStanding.getPoints()+competition.getPointsPerDraw());
            awayTeamStanding.setPoints(awayTeamStanding.getPoints()+competition.getPointsPerDraw());
        }

        standingRepository.save(homeTeamStanding);
        standingRepository.save(awayTeamStanding);
        eventPublisher.publishEvent(new StandingsUpdatedEvent(competition.getId()));
    }
}
