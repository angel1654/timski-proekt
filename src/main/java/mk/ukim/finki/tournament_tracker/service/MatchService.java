package mk.ukim.finki.tournament_tracker.service;

import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import mk.ukim.finki.tournament_tracker.dto.match.CreateMatchRequest;
import mk.ukim.finki.tournament_tracker.dto.match.GenerateFixturesRequest;
import mk.ukim.finki.tournament_tracker.dto.match.MatchResponse;
import mk.ukim.finki.tournament_tracker.dto.match.UpdateMatchRequest;
import mk.ukim.finki.tournament_tracker.event.MatchFinishedEvent;
import mk.ukim.finki.tournament_tracker.event.MatchPausedEvent;
import mk.ukim.finki.tournament_tracker.event.MatchResumedEvent;
import mk.ukim.finki.tournament_tracker.event.MatchStartedEvent;
import mk.ukim.finki.tournament_tracker.exception.ResourceNotFoundException;
import mk.ukim.finki.tournament_tracker.model.*;
import mk.ukim.finki.tournament_tracker.model.enums.CompetitionStatus;
import mk.ukim.finki.tournament_tracker.model.enums.CompetitionVisibility;
import mk.ukim.finki.tournament_tracker.model.enums.MatchStatus;
import mk.ukim.finki.tournament_tracker.model.enums.SportType;
import mk.ukim.finki.tournament_tracker.repository.*;
import mk.ukim.finki.tournament_tracker.security.CompetitionAccessValidator;
import mk.ukim.finki.tournament_tracker.security.CurrentUserService;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.security.access.AccessDeniedException;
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
    private final MatchEventRepository matchEventRepository;
    private final ApplicationEventPublisher eventPublisher;
    private final CurrentUserService currentUserService;
    private final CompetitionAccessValidator competitionAccessValidator;

    public MatchResponse createMatch(CreateMatchRequest request)
    {
        User user = currentUserService.getCurrentUser();
        Team homeTeam = teamRepository.findByTeamCode(request.homeTeamCode())
                .orElseThrow(() -> new ResourceNotFoundException("Home team not found with code: " + request.homeTeamCode()));
        Team awayTeam = teamRepository.findByTeamCode(request.awayTeamCode())
                .orElseThrow(() -> new ResourceNotFoundException("Away team not found with code: " + request.awayTeamCode()));
        if (homeTeam.getId().equals(awayTeam.getId())) {
            throw new IllegalArgumentException("Home team and away team cannot be the same");
        }
        User scorekeeper = resolveScorekeeper(request.scorekeeperId(), request.scorekeeperUsername());
        Competition competition = null;
        SportType sportType;
        if(request.competitionId()!=null)
        {
            competition = competitionRepository.findById(request.competitionId())
                    .orElseThrow(() -> new ResourceNotFoundException("Competition not found with id: " + request.competitionId()));
            if (!competition.getCreatedBy().getId().equals(user.getId())) {
                throw new AccessDeniedException("Only the competition creator can create matches in this competition");
            }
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

    public List<MatchResponse> getMatchesByCompetitionId(Long competitionId, String accessCode)
    {
        if (competitionId == null) {
            throw new ResourceNotFoundException("Competition not found with id: null");
        }
        Competition competition = competitionRepository.findById(competitionId)
                .orElseThrow(() -> new ResourceNotFoundException("Competition not found with id: " + competitionId));
        competitionAccessValidator.verifyCanReadCompetition(competition, accessCode);
        return matchRepository.findByCompetitionIdOrderByScheduledAtAsc(competitionId).stream().map(this::mapToResponse).toList();
    }

    public MatchResponse getMatchById(Long id, String accessCode)
    {
        Match match = matchRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Match not found with id: " + id));
        competitionAccessValidator.verifyCanReadMatch(match, accessCode);
        return mapToResponse(match);
    }

    @Transactional
    public MatchResponse startMatch(Long matchId)
    {
        User currentUser = currentUserService.getCurrentUser();
        Match match = matchRepository.findById(matchId)
                .orElseThrow(() -> new ResourceNotFoundException("Match not found with id: " + matchId));
        if (!canOperateMatch(match, currentUser)) {
            throw new AccessDeniedException("Only the match creator or assigned scorekeeper can start this match");
        }
        if(match.getStatus()!=MatchStatus.SCHEDULED)
        {
            throw new IllegalArgumentException("You can not start the match");
        }
        match.setStatus(MatchStatus.LIVE);
        match.setDurationMinutes(match.getEffectiveDurationMinutes());
        match.setElapsedSeconds(0L);
        match.setTimerStartedAt(LocalDateTime.now());
        match.setPausedAt(null);
        Match savedMatch = matchRepository.save(match);
        eventPublisher.publishEvent(new MatchStartedEvent(savedMatch.getId()));
        return mapToResponse(savedMatch);
    }

    @Transactional
    public MatchResponse pauseMatch(Long matchId)
    {
        User currentUser = currentUserService.getCurrentUser();
        Match match = matchRepository.findById(matchId)
                .orElseThrow(() -> new ResourceNotFoundException("Match not found with id: " + matchId));
        if (!canOperateMatch(match, currentUser)) {
            throw new AccessDeniedException("Only the match creator or assigned scorekeeper can pause this match");
        }
        if (match.getStatus() != MatchStatus.LIVE) {
            throw new IllegalArgumentException("Only a LIVE match can be paused");
        }
        LocalDateTime now = LocalDateTime.now();
        match.setElapsedSeconds(match.calculateCurrentElapsedSeconds(now));
        match.setTimerStartedAt(null);
        match.setPausedAt(now);
        match.setStatus(MatchStatus.PAUSED);
        Match savedMatch = matchRepository.save(match);
        eventPublisher.publishEvent(new MatchPausedEvent(savedMatch.getId()));
        return mapToResponse(savedMatch);
    }

    @Transactional
    public MatchResponse resumeMatch(Long matchId)
    {
        User currentUser = currentUserService.getCurrentUser();
        Match match = matchRepository.findById(matchId)
                .orElseThrow(() -> new ResourceNotFoundException("Match not found with id: " + matchId));
        if (!canOperateMatch(match, currentUser)) {
            throw new AccessDeniedException("Only the match creator or assigned scorekeeper can resume this match");
        }
        if (match.getStatus() != MatchStatus.PAUSED) {
            throw new IllegalArgumentException("Only a PAUSED match can be resumed");
        }
        match.setStatus(MatchStatus.LIVE);
        match.setTimerStartedAt(LocalDateTime.now());
        match.setPausedAt(null);
        Match savedMatch = matchRepository.save(match);
        eventPublisher.publishEvent(new MatchResumedEvent(savedMatch.getId()));
        return mapToResponse(savedMatch);
    }

    @Transactional
    public MatchResponse finishMatch(Long matchId)
    {
        User currentUser = currentUserService.getCurrentUser();
        Match match = matchRepository.findById(matchId)
                .orElseThrow(() -> new ResourceNotFoundException("Match not found with id: " + matchId));
        if (!canOperateMatch(match, currentUser)) {
            throw new AccessDeniedException("Only the match creator or assigned scorekeeper can finish this match");
        }
        if (match.getStatus() != MatchStatus.LIVE && match.getStatus() != MatchStatus.PAUSED) {
            throw new IllegalArgumentException("Only a LIVE or PAUSED match can be finished");
        }
        LocalDateTime now = LocalDateTime.now();
        match.setElapsedSeconds(match.calculateCurrentElapsedSeconds(now));
        match.setTimerStartedAt(null);
        match.setPausedAt(null);
        match.setStatus(MatchStatus.FINISHED);
        Match savedMatch = matchRepository.save(match);
        eventPublisher.publishEvent(new MatchFinishedEvent(savedMatch.getId()));
        return mapToResponse(savedMatch);
    }

    @Transactional
    public boolean autoFinishPausedMatch(Long matchId) {
        Match match = matchRepository.findById(matchId).orElse(null);
        if (match == null || match.getStatus() != MatchStatus.PAUSED) {
            return false;
        }
        match.setTimerStartedAt(null);
        match.setPausedAt(null);
        match.setStatus(MatchStatus.FINISHED);
        Match savedMatch = matchRepository.save(match);
        eventPublisher.publishEvent(new MatchFinishedEvent(savedMatch.getId()));
        return true;
    }

    @Transactional
    public boolean autoFinishExpiredLiveMatch(Long matchId) {
        Match match = matchRepository.findById(matchId).orElse(null);
        LocalDateTime now = LocalDateTime.now();
        if (match == null || !match.hasReachedTimeLimit(now)) {
            return false;
        }
        match.setElapsedSeconds(match.getDurationSeconds());
        match.setTimerStartedAt(null);
        match.setPausedAt(null);
        match.setStatus(MatchStatus.FINISHED);
        Match savedMatch = matchRepository.save(match);
        eventPublisher.publishEvent(new MatchFinishedEvent(savedMatch.getId()));
        return true;
    }

    @Transactional
    public List<MatchResponse> generateFixtures(Long competitionId, GenerateFixturesRequest request) {
        User currentUser = currentUserService.getCurrentUser();
        Competition competition = competitionRepository.findById(competitionId)
                .orElseThrow(() -> new ResourceNotFoundException("Competition not found with id: " + competitionId));
        if (!competition.getCreatedBy().getId().equals(currentUser.getId())) {
            throw new AccessDeniedException("Only the competition creator can generate fixtures");
        }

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

    @Transactional
    public MatchResponse updateMatch(Long matchId, UpdateMatchRequest request) {
        User currentUser = currentUserService.getCurrentUser();
        Match match = matchRepository.findById(matchId)
                .orElseThrow(() -> new ResourceNotFoundException("Match not found with id: " + matchId));
        if (!match.getCreatedBy().getId().equals(currentUser.getId())) {
            throw new AccessDeniedException("Only the match creator can update this match");
        }
        if (match.getStatus() == MatchStatus.FINISHED) {
            throw new IllegalArgumentException("Cannot update a finished match");
        }
        if (request != null) {
            User resolvedScorekeeper = resolveScorekeeper(request.scorekeeperId(), request.scorekeeperUsername());
            if (resolvedScorekeeper != null) {
                match.setScorekeeper(resolvedScorekeeper);
            }
            if (request.scheduledAt() != null) {
                match.setScheduledAt(request.scheduledAt());
            }
        }
        Match savedMatch = matchRepository.save(match);
        return mapToResponse(savedMatch);
    }

    @Transactional
    public void deleteMatch(Long matchId) {
        User currentUser = currentUserService.getCurrentUser();
        Match match = matchRepository.findById(matchId)
                .orElseThrow(() -> new ResourceNotFoundException("Match not found with id: " + matchId));
        if (!match.getCreatedBy().getId().equals(currentUser.getId())) {
            throw new AccessDeniedException("Only the match creator can delete this match");
        }
        if (match.getStatus() != MatchStatus.SCHEDULED && match.getStatus() != MatchStatus.FINISHED) {
            throw new IllegalArgumentException("Only SCHEDULED (draft) or FINISHED matches can be deleted");
        }
        matchEventRepository.deleteByMatchId(matchId);
        matchRepository.delete(match);
    }

    public List<MatchResponse> getMyMatches(MatchStatus status) {
        User currentUser = currentUserService.getCurrentUser();
        List<Match> matches = status != null
                ? matchRepository.findMyMatchesByStatus(currentUser.getId(), status)
                : matchRepository.findMyMatches(currentUser.getId());
        return matches.stream().map(this::mapToResponse).toList();
    }

    public List<MatchResponse> getPublicMatches(MatchStatus status) {
        List<Match> matches = status != null
                ? matchRepository.findByCompetitionVisibilityAndStatus(CompetitionVisibility.PUBLIC, status)
                : matchRepository.findByCompetitionVisibility(CompetitionVisibility.PUBLIC);
        return matches.stream().map(this::mapToResponse).toList();
    }

    public List<MatchResponse> getLivePublicMatches() {
        return matchRepository.findByCompetitionVisibilityAndStatus(CompetitionVisibility.PUBLIC, MatchStatus.LIVE)
                .stream()
                .map(this::mapToResponse)
                .toList();
    }

    private User resolveScorekeeper(Long scorekeeperId, String scorekeeperUsername) {
        User byId = null;
        if (scorekeeperId != null) {
            byId = userRepository.findById(scorekeeperId)
                    .orElseThrow(() -> new ResourceNotFoundException("Scorekeeper not found with id: " + scorekeeperId));
        }

        User byUsername = null;
        if (scorekeeperUsername != null && !scorekeeperUsername.isBlank()) {
            String trimmed = scorekeeperUsername.trim();
            byUsername = userRepository.findByUsername(trimmed)
                    .orElseThrow(() -> new ResourceNotFoundException("Scorekeeper not found with username: " + trimmed));
        }

        if (byId != null && byUsername != null && !byId.getId().equals(byUsername.getId())) {
            throw new IllegalArgumentException("scorekeeperId and scorekeeperUsername refer to different users");
        }

        return byUsername != null ? byUsername : byId;
    }

    private boolean canOperateMatch(Match match, User user) {
        boolean isCreator = match.getCreatedBy() != null && match.getCreatedBy().getId().equals(user.getId());
        boolean isScorekeeper = match.getScorekeeper() != null && match.getScorekeeper().getId().equals(user.getId());
        return isCreator || isScorekeeper;
    }
}
