package mk.ukim.finki.tournament_tracker.service;

import lombok.RequiredArgsConstructor;
import mk.ukim.finki.tournament_tracker.dto.competition.CompetitionResponse;
import mk.ukim.finki.tournament_tracker.dto.competition.CreateCompetitionRequest;
import mk.ukim.finki.tournament_tracker.exception.ResourceNotFoundException;
import mk.ukim.finki.tournament_tracker.model.Competition;
import mk.ukim.finki.tournament_tracker.model.Match;
import mk.ukim.finki.tournament_tracker.model.User;
import mk.ukim.finki.tournament_tracker.model.enums.CompetitionStatus;
import mk.ukim.finki.tournament_tracker.model.enums.CompetitionVisibility;
import mk.ukim.finki.tournament_tracker.model.enums.SportType;
import mk.ukim.finki.tournament_tracker.repository.CompetitionRepository;
import mk.ukim.finki.tournament_tracker.repository.MatchEventRepository;
import mk.ukim.finki.tournament_tracker.repository.MatchRepository;
import mk.ukim.finki.tournament_tracker.repository.StandingRepository;
import mk.ukim.finki.tournament_tracker.security.CompetitionAccessValidator;
import mk.ukim.finki.tournament_tracker.security.CurrentUserService;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class CompetitionService {
    private final CompetitionRepository competitionRepository;
    private final StandingRepository standingRepository;
    private final MatchRepository matchRepository;
    private final MatchEventRepository matchEventRepository;
    private final CurrentUserService currentUserService;
    private final CompetitionAccessValidator competitionAccessValidator;

    public CompetitionResponse createCompetition(CreateCompetitionRequest request) {
        User user = currentUserService.getCurrentUser();
        String accessCode = null;
        if (request.competitionVisibility() == CompetitionVisibility.PRIVATE) {
            accessCode = UUID.randomUUID().toString().substring(0, 6).toUpperCase();
            while (competitionRepository.existsByAccessCode(accessCode)) {
                accessCode = UUID.randomUUID().toString().substring(0, 6).toUpperCase();
            }
        }
        int win = 3, draw = 1, loss = 0;
        if (request.sportType() == SportType.BASKETBALL) {
            win = 2;
            draw = 0;
            loss = 1;
        }
        Competition competition = new Competition(
                request.name(),
                request.sportType(),
                CompetitionStatus.DRAFT,
                request.competitionVisibility(),
                accessCode,
                win,
                draw,
                loss,
                user,
                LocalDateTime.now()
        );
        Competition savedCompetition = competitionRepository.save(competition);
        return mapToResponse(savedCompetition);
    }

    public CompetitionResponse startCompetition(Long id) {
        User currentUser = currentUserService.getCurrentUser();
        Competition competition = competitionRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Competition not found with id: " + id));
        if (!competition.getCreatedBy().getId().equals(currentUser.getId())) {
            throw new AccessDeniedException("Only the competition creator can start this competition");
        }
        if (competition.getCompetitionStatus() != CompetitionStatus.DRAFT) {
            throw new IllegalArgumentException("Only competitions in DRAFT status can be started");
        }
        if (standingRepository.countByCompetitionId(id) < 2) {
            throw new IllegalArgumentException("At least 2 teams must be registered before starting a competition");
        }
        competition.setCompetitionStatus(CompetitionStatus.ACTIVE);
        Competition savedCompetition = competitionRepository.save(competition);
        return mapToResponse(savedCompetition);
    }

    public CompetitionResponse completeCompetition(Long id) {
        User currentUser = currentUserService.getCurrentUser();
        Competition competition = competitionRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Competition not found with id: " + id));
        if (!competition.getCreatedBy().getId().equals(currentUser.getId())) {
            throw new AccessDeniedException("Only the competition creator can complete this competition");
        }
        if (competition.getCompetitionStatus() != CompetitionStatus.ACTIVE) {
            throw new IllegalArgumentException("Only competitions in ACTIVE status can be completed");
        }
        competition.setCompetitionStatus(CompetitionStatus.COMPLETED);
        Competition savedCompetition = competitionRepository.save(competition);
        return mapToResponse(savedCompetition);
    }

    @Transactional
    public void deleteCompetition(Long id) {
        User currentUser = currentUserService.getCurrentUser();
        Competition competition = competitionRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Competition not found with id: " + id));
        if (!competition.getCreatedBy().getId().equals(currentUser.getId())) {
            throw new AccessDeniedException("Only the competition creator can delete this competition");
        }
        if (competition.getCompetitionStatus() != CompetitionStatus.DRAFT
                && competition.getCompetitionStatus() != CompetitionStatus.COMPLETED) {
            throw new IllegalArgumentException("Only DRAFT or COMPLETED competitions can be deleted. Complete the competition first");
        }
        List<Long> matchIds = matchRepository.findByCompetitionIdOrderByScheduledAtAsc(id).stream()
                .map(Match::getId)
                .toList();
        if (!matchIds.isEmpty()) {
            matchEventRepository.deleteByMatchIdIn(matchIds);
        }
        matchRepository.deleteByCompetitionId(id);
        standingRepository.deleteByCompetitionId(id);
        competitionRepository.delete(competition);
    }

    public CompetitionResponse getCompetitionById(Long id, String accessCode) {
        Competition competition = competitionRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Competition not found with id: " + id));
        competitionAccessValidator.verifyCanReadCompetition(competition, accessCode);
        return mapToResponse(competition);
    }

    public CompetitionResponse getCompetitionByAccessCode(String accessCode) {
        String normalizedCode = accessCode != null ? accessCode.trim().toUpperCase() : "";
        Competition competition = competitionRepository.findByAccessCode(normalizedCode)
                .filter(c -> c.getCompetitionVisibility() == CompetitionVisibility.PRIVATE)
                .orElseThrow(() -> new ResourceNotFoundException("Private competition not found with access code: " + accessCode));
        return mapToResponse(competition);
    }

    public List<CompetitionResponse> getPublicCompetitions() {
        return competitionRepository.findByCompetitionVisibility(CompetitionVisibility.PUBLIC).stream()
                .map(this::mapToResponse)
                .toList();
    }

    public List<CompetitionResponse> getMyCompetitions() {
        User currentUser = currentUserService.getCurrentUser();
        return competitionRepository.findByCreatedByIdOrderByCreatedAtDesc(currentUser.getId()).stream()
                .map(this::mapToResponse)
                .toList();
    }

    private CompetitionResponse mapToResponse(Competition competition) {
        return new CompetitionResponse(
                competition.getId(),
                competition.getName(),
                competition.getSportType(),
                competition.getCompetitionStatus(),
                competition.getCompetitionVisibility(),
                competition.getAccessCode(),
                competition.getPointsPerWin(),
                competition.getPointsPerDraw(),
                competition.getPointsPerLoss(),
                competition.getCreatedBy().getId(),
                competition.getCreatedBy().getUsername(),
                competition.getCreatedAt()
        );
    }
}
