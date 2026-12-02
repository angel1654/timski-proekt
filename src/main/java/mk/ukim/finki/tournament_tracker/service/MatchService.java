package mk.ukim.finki.tournament_tracker.service;

import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import mk.ukim.finki.tournament_tracker.dto.match.CreateMatchRequest;
import mk.ukim.finki.tournament_tracker.dto.match.GenerateFixturesRequest;
import mk.ukim.finki.tournament_tracker.dto.match.MatchResponse;
import mk.ukim.finki.tournament_tracker.event.MatchFinishedEvent;
import mk.ukim.finki.tournament_tracker.model.*;
import mk.ukim.finki.tournament_tracker.model.enums.CompetitionStatus;
import mk.ukim.finki.tournament_tracker.model.enums.MatchStatus;
import mk.ukim.finki.tournament_tracker.model.enums.SportType;
import mk.ukim.finki.tournament_tracker.repository.*;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Service
@RequiredArgsConstructor
public class MatchService {
    private final MatchRepository matchRepository;
    private final CompetitionRepository competitionRepository;
    private final TeamRepository teamRepository;
    private final UserRepository userRepository;
    private final StandingRepository standingRepository;
    private final ApplicationEventPublisher eventPublisher;

    public MatchResponse createMatch(CreateMatchRequest request)
    {
        Team homeTeam = teamRepository.findByTeamCode(request.homeTeamCode()).orElseThrow(() -> new IllegalArgumentException("The home team code does not exist"));
        Team awayTeam = teamRepository.findByTeamCode(request.awayTeamCode()).orElseThrow(() -> new IllegalArgumentException("The away team code does not exist"));
        if (homeTeam.getId().equals(awayTeam.getId())) {
            throw new IllegalArgumentException("Home team and away team cannot be the same");
        }
        User user = userRepository.findById(request.createdByUserId()).orElseThrow(() -> new IllegalArgumentException("The user does not exist"));
        User scorekeeper = null;
        if(request.scorekeeperId()!=null)
        {
            scorekeeper = userRepository.findById(request.scorekeeperId()).orElseThrow(() -> new IllegalArgumentException("Scorekeeper not found"));
        }
        Competition competition = null;
        SportType sportType;
        if(request.competitionId()!=null)
        {
            competition = competitionRepository.findById(request.competitionId()).orElseThrow(() -> new IllegalArgumentException("Competition does not exist"));
            sportType = competition.getSportType();
            if (competition.getCompetitionStatus() != CompetitionStatus.ACTIVE) {
                throw new IllegalArgumentException("Matches can only be created in an ACTIVE competition");
            }
            if (!standingRepository.existsByCompetitionIdAndTeamId(competition.getId(), homeTeam.getId()) ||
                    !standingRepository.existsByCompetitionIdAndTeamId(competition.getId(), awayTeam.getId())) {
                throw new IllegalArgumentException("Both teams must be registered in the competition");
            }
        }
        else {
            if (request.sportType() == null) {
                throw new IllegalArgumentException("Sport type is required for casual matches");
            }
            sportType = request.sportType();
        }
        Match match = new Match(0,0,competition,homeTeam,awayTeam,user,scorekeeper,sportType, MatchStatus.SCHEDULED,request.scheduledAt(),
                LocalDateTime.now());
        Match savedMatch = matchRepository.save(match);
        return mapToResponse(savedMatch);
    }

    private MatchResponse mapToResponse(Match match) {
        Long competitionId = match.getCompetition() != null ? match.getCompetition().getId() : null;
        String competitionName = match.getCompetition() != null ? match.getCompetition().getName() : null;
        Long scorekeeperId = match.getScorekeeper() != null ? match.getScorekeeper().getId() : null;
        String scorekeeperUsername = match.getScorekeeper() != null ? match.getScorekeeper().getUsername() : null;

        return new MatchResponse(
                match.getId(),
                match.getHomeScore(),
                match.getAwayScore(),
                competitionId,
                competitionName,
                match.getHomeTeam().getId(),
                match.getHomeTeam().getName(),
                match.getAwayTeam().getId(),
                match.getAwayTeam().getName(),
                match.getSportType(),
                match.getCreatedBy().getId(),
                match.getCreatedBy().getUsername(),
                scorekeeperId,
                scorekeeperUsername,
                match.getStatus(),
                match.getScheduledAt(),
                match.getCreatedAt()
        );
    }

    public List<MatchResponse> getMatchesByCompetitionId(Long competitionId)
    {
        if(competitionId==null || !competitionRepository.existsById(competitionId)) {
            throw new IllegalArgumentException("The competition does not exist");
        }
        return matchRepository.findByCompetitionIdOrderByScheduledAtAsc(competitionId).stream().map(this::mapToResponse).toList();
    }

    public MatchResponse getMatchById(Long id)
    {
        Match match = matchRepository.findById(id).orElseThrow(() -> new IllegalArgumentException("Match does not exist"));
        return mapToResponse(match);
    }

    public MatchResponse startMatch(Long matchId)
    {
        Match match = matchRepository.findById(matchId).orElseThrow(() -> new IllegalArgumentException("The match does not exist"));
        if(match.getStatus()!=MatchStatus.SCHEDULED)
        {
            throw new IllegalArgumentException("You can not start the match");
        }
        match.setStatus(MatchStatus.LIVE);
        Match savedMatch =  matchRepository.save(match);
        return mapToResponse(savedMatch);
    }

    @Transactional
    public MatchResponse finishMatch(Long matchId)
    {
        Match match = matchRepository.findById(matchId).orElseThrow(() -> new IllegalArgumentException("The match does not exist"));
        if(match.getStatus()!=MatchStatus.LIVE)
        {
            throw new IllegalArgumentException("Only a LIVE match can be finished");
        }
        match.setStatus(MatchStatus.FINISHED);
        Match savedMatch =  matchRepository.save(match);
        eventPublisher.publishEvent(new MatchFinishedEvent(savedMatch.getId()));
        return mapToResponse(savedMatch);
    }

    @Transactional
    public List<MatchResponse> generateFixtures(Long competitionId, GenerateFixturesRequest request) {
        Competition competition = competitionRepository.findById(competitionId)
                .orElseThrow(() -> new IllegalArgumentException("Competition does not exist"));

        if (competition.getCompetitionStatus() != CompetitionStatus.ACTIVE) {
            throw new IllegalArgumentException("Competition must be ACTIVE");
        }

        if (matchRepository.existsByCompetitionId(competitionId)) {
            throw new IllegalArgumentException("Fixtures already exist for this competition");
        }

        List<Team> teams = new ArrayList<>(
                standingRepository.findByCompetitionIdOrderByPointsDescGoalDifferenceDescGoalsForDesc(competitionId)
                        .stream()
                        .map(Standing::getTeam)
                        .toList()
        );

        if (teams.size() < 2) {
            throw new IllegalArgumentException("Competition must have at least 2 teams to generate fixtures");
        }

        if (teams.size() % 2 != 0) {
            teams.add(null);
        }

        List<Match> firstLeg = new ArrayList<>();
        int totalRounds = teams.size() - 1;
        int matchesPerRound = teams.size() / 2;

        for (int round = 0; round < totalRounds; round++) {
            for (int i = 0; i < matchesPerRound; i++) {
                Team home = teams.get(i);
                Team away = teams.get(teams.size() - 1 - i);

                if (home != null && away != null) {
                    firstLeg.add(new Match(
                            0,
                            0,
                            competition,
                            home,
                            away,
                            competition.getCreatedBy(),
                            null,
                            competition.getSportType(),
                            MatchStatus.SCHEDULED,
                            null,
                            LocalDateTime.now()
                    ));
                }
            }

            Team last = teams.removeLast();
            teams.add(1, last);
        }

        List<Match> allMatches = new ArrayList<>(firstLeg);

        if (request != null && request.doubleRoundRobin()) {
            for (Match m : firstLeg) {
                allMatches.add(new Match(
                        0,
                        0,
                        competition,
                        m.getAwayTeam(),
                        m.getHomeTeam(),
                        competition.getCreatedBy(),
                        null,
                        competition.getSportType(),
                        MatchStatus.SCHEDULED,
                        null,
                        LocalDateTime.now()
                ));
            }
        }

        List<Match> savedMatches = matchRepository.saveAll(allMatches);
        return savedMatches.stream().map(this::mapToResponse).toList();
    }
}
