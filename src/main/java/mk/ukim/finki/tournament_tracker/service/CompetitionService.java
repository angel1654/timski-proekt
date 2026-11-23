package mk.ukim.finki.tournament_tracker.service;

import lombok.RequiredArgsConstructor;
import mk.ukim.finki.tournament_tracker.dto.competition.CompetitionResponse;
import mk.ukim.finki.tournament_tracker.dto.competition.CreateCompetitionRequest;
import mk.ukim.finki.tournament_tracker.model.Competition;
import mk.ukim.finki.tournament_tracker.model.User;
import mk.ukim.finki.tournament_tracker.model.enums.CompetitionStatus;
import mk.ukim.finki.tournament_tracker.model.enums.CompetitionVisibility;
import mk.ukim.finki.tournament_tracker.model.enums.SportType;
import mk.ukim.finki.tournament_tracker.repository.CompetitionRepository;
import mk.ukim.finki.tournament_tracker.repository.StandingRepository;
import mk.ukim.finki.tournament_tracker.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.web.bind.annotation.PostMapping;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class CompetitionService {
    private final CompetitionRepository competitionRepository;
    private final UserRepository userRepository;
    private final StandingRepository standingRepository;

    public CompetitionResponse createCompetition(CreateCompetitionRequest request)
    {
        User user = userRepository.findById(request.userId()).orElseThrow(() -> new IllegalArgumentException("The id does not exist"));
        String accessCode = null;
        if (request.competitionVisibility() == CompetitionVisibility.PRIVATE) {
            accessCode = UUID.randomUUID().toString().substring(0, 6).toUpperCase();
            while (competitionRepository.existsByAccessCode(accessCode)) {
                accessCode = UUID.randomUUID().toString().substring(0, 6).toUpperCase();
            }
        }
        int win=3,draw=1,loss=0;
        if(request.sportType()== SportType.BASKETBALL)
        {
            win=2;
            draw=0;
            loss=1;
        }
        Competition competition = new Competition(request.name(),request.sportType(), CompetitionStatus.DRAFT,request.competitionVisibility(),accessCode,win,draw,
                loss,user, LocalDateTime.now());
        Competition savedCompetition = competitionRepository.save(competition);
        return new CompetitionResponse(savedCompetition.getId(),savedCompetition.getName(),savedCompetition.getSportType(),savedCompetition.getCompetitionStatus(),
                savedCompetition.getCompetitionVisibility(), savedCompetition.getAccessCode(),savedCompetition.getPointsPerWin(),savedCompetition.getPointsPerDraw(),
                savedCompetition.getPointsPerLoss(),user.getId(), user.getUsername(), savedCompetition.getCreatedAt());
    }

    public CompetitionResponse startCompetition(Long id)
    {
        Competition competition = competitionRepository.findById(id).orElseThrow(() -> new IllegalArgumentException("The competition does not exist"));
        if(competition.getCompetitionStatus()!=CompetitionStatus.DRAFT)
        {
            throw new IllegalArgumentException("Only competitions in DRAFT status can be started");
        }
        if(standingRepository.countByCompetitionId(id)<2)
        {
            throw new IllegalArgumentException("At least 2 teams must be registered before starting a competition");
        }
        competition.setCompetitionStatus(CompetitionStatus.ACTIVE);
        Competition savedCompetition = competitionRepository.save(competition);
        return new CompetitionResponse(savedCompetition.getId(),savedCompetition.getName(),savedCompetition.getSportType(),savedCompetition.getCompetitionStatus(),
                savedCompetition.getCompetitionVisibility(), savedCompetition.getAccessCode(),savedCompetition.getPointsPerWin(),savedCompetition.getPointsPerDraw(),
                savedCompetition.getPointsPerLoss(),savedCompetition.getCreatedBy().getId(), savedCompetition.getCreatedBy().getUsername(), savedCompetition.getCreatedAt());
    }

    public CompetitionResponse getCompetitionById(Long id)
    {
        Competition competition = competitionRepository.findById(id).orElseThrow(() -> new IllegalArgumentException("The id does not exist"));
        return new CompetitionResponse(competition.getId(),competition.getName(),competition.getSportType(),competition.getCompetitionStatus(),
                competition.getCompetitionVisibility(), competition.getAccessCode(),competition.getPointsPerWin(),competition.getPointsPerDraw(),
                competition.getPointsPerLoss(),competition.getCreatedBy().getId(), competition.getCreatedBy().getUsername(), competition.getCreatedAt());
    }

    public List<CompetitionResponse> getPublicCompetitions()
    {
        return competitionRepository.findByCompetitionVisibility(CompetitionVisibility.PUBLIC).stream().map(competition -> new CompetitionResponse(competition.getId(),
                competition.getName(),competition.getSportType(),competition.getCompetitionStatus(), competition.getCompetitionVisibility(), competition.getAccessCode(),
                competition.getPointsPerWin(),competition.getPointsPerDraw(), competition.getPointsPerLoss(),competition.getCreatedBy().getId(), competition.getCreatedBy().getUsername(),
                competition.getCreatedAt())).toList();
    }
}
