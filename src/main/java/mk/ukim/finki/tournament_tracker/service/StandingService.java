package mk.ukim.finki.tournament_tracker.service;

import lombok.RequiredArgsConstructor;
import mk.ukim.finki.tournament_tracker.dto.standing.RegisterTeamRequest;
import mk.ukim.finki.tournament_tracker.dto.standing.StandingResponse;
import mk.ukim.finki.tournament_tracker.model.Competition;
import mk.ukim.finki.tournament_tracker.model.Standing;
import mk.ukim.finki.tournament_tracker.model.Team;
import mk.ukim.finki.tournament_tracker.model.enums.CompetitionStatus;
import mk.ukim.finki.tournament_tracker.repository.CompetitionRepository;
import mk.ukim.finki.tournament_tracker.repository.StandingRepository;
import mk.ukim.finki.tournament_tracker.repository.TeamRepository;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
@RequiredArgsConstructor
public class StandingService {
    private final StandingRepository standingRepository;
    private final TeamRepository teamRepository;
    private final CompetitionRepository competitionRepository;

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
}
