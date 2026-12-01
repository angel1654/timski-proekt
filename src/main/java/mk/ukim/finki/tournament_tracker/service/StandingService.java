package mk.ukim.finki.tournament_tracker.service;

import lombok.RequiredArgsConstructor;
import mk.ukim.finki.tournament_tracker.dto.standing.RegisterTeamRequest;
import mk.ukim.finki.tournament_tracker.dto.standing.StandingResponse;
import mk.ukim.finki.tournament_tracker.event.MatchFinishedEvent;
import mk.ukim.finki.tournament_tracker.model.Competition;
import mk.ukim.finki.tournament_tracker.model.Match;
import mk.ukim.finki.tournament_tracker.model.Standing;
import mk.ukim.finki.tournament_tracker.model.Team;
import mk.ukim.finki.tournament_tracker.model.enums.CompetitionStatus;
import mk.ukim.finki.tournament_tracker.repository.CompetitionRepository;
import mk.ukim.finki.tournament_tracker.repository.MatchRepository;
import mk.ukim.finki.tournament_tracker.repository.StandingRepository;
import mk.ukim.finki.tournament_tracker.repository.TeamRepository;
import org.springframework.jdbc.datasource.IsolationLevelDataSourceAdapter;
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

    public StandingResponse registerTeam(Long competitionId, RegisterTeamRequest request)
    {
        Team team = teamRepository.findByTeamCode(request.teamCode())
                .orElseThrow(() -> new IllegalArgumentException("Team not found with code: " + request.teamCode()));
        Competition competition = competitionRepository.findById(competitionId)
                .orElseThrow(() -> new IllegalArgumentException("Competition not found with id: " + competitionId));
        if(!competition.getCompetitionStatus().equals(CompetitionStatus.DRAFT)) {
            throw new IllegalArgumentException("Teams can only be registered while the competition is in DRAFT status");
        }
        if(standingRepository.existsByCompetitionIdAndTeamId(competitionId,team.getId()))
        {
            throw new IllegalArgumentException("Team already registered");
        }
        Standing standing = new Standing(competition,team);
        Standing savedStanding = standingRepository.save(standing);
        return new StandingResponse(savedStanding.getId(), competition.getId(), team.getId(), team.getName(), team.getTeamCode(), savedStanding.getMatchesPlayed(),
                savedStanding.getWins(), savedStanding.getDraws(), savedStanding.getLosses(), savedStanding.getGoalsFor(), savedStanding.getGoalsAgainst(),
                savedStanding.getGoalDifference(),savedStanding.getPoints());
    }

    public List<StandingResponse> getStandingsByCompetitionId(Long competitionId)
    {
        if (!competitionRepository.existsById(competitionId)) {
            throw new IllegalArgumentException("Competition not found with id: " + competitionId);
        }
        return standingRepository.findByCompetitionIdOrderByPointsDescGoalDifferenceDescGoalsForDesc(competitionId).stream().map(standing -> new StandingResponse(
                standing.getId(), standing.getCompetition().getId(), standing.getTeam().getId(), standing.getTeam().getName(), standing.getTeam().getTeamCode(),
                standing.getMatchesPlayed(), standing.getWins(), standing.getDraws(), standing.getLosses(), standing.getGoalsFor(), standing.getGoalsAgainst(),
                standing.getGoalDifference(),standing.getPoints()
        )).toList();
    }
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void onMatchFinished(MatchFinishedEvent event)
    {
        Match match = matchRepository.findById(event.matchId()).orElseThrow(() -> new IllegalArgumentException("Match does not exist"));
        if(match.getCompetition()==null)
        {
            return;
        }
        Competition competition = match.getCompetition();
        Standing homeTeamStanding = standingRepository.findByCompetitionIdAndTeamId(match.getCompetition().getId(),match.getHomeTeam().getId()).orElseThrow(
                () -> new IllegalArgumentException("Invalid standing"));
        Standing awayTeamStanding = standingRepository.findByCompetitionIdAndTeamId(match.getCompetition().getId(),match.getAwayTeam().getId()).orElseThrow(
                () -> new IllegalArgumentException("Invalid standing"));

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
    }
}
