package mk.ukim.finki.tournament_tracker.security;

import lombok.RequiredArgsConstructor;
import mk.ukim.finki.tournament_tracker.model.Competition;
import mk.ukim.finki.tournament_tracker.model.Match;
import mk.ukim.finki.tournament_tracker.model.User;
import mk.ukim.finki.tournament_tracker.model.enums.CompetitionVisibility;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Component;

import java.util.Optional;

@Component
@RequiredArgsConstructor
public class CompetitionAccessValidator {

    private final CurrentUserService currentUserService;

    public void verifyCanReadCompetition(Competition competition, String accessCode) {
        if (competition == null || competition.getCompetitionVisibility() == CompetitionVisibility.PUBLIC) {
            return;
        }

        Optional<User> currentUser = currentUserService.getCurrentUserOptional();
        if (currentUser.isPresent()
                && competition.getCreatedBy() != null
                && competition.getCreatedBy().getId().equals(currentUser.get().getId())) {
            return;
        }

        if (hasMatchingAccessCode(competition, accessCode)) {
            return;
        }

        throw new AccessDeniedException("Valid access code or authorization is required to view this private competition");
    }

    public void verifyCanReadMatch(Match match, String accessCode) {
        Competition competition = match.getCompetition();
        if (competition == null || competition.getCompetitionVisibility() == CompetitionVisibility.PUBLIC) {
            return;
        }

        Optional<User> currentUser = currentUserService.getCurrentUserOptional();
        if (currentUser.isPresent()) {
            Long userId = currentUser.get().getId();
            boolean isCompetitionCreator = competition.getCreatedBy() != null
                    && competition.getCreatedBy().getId().equals(userId);
            boolean isMatchCreator = match.getCreatedBy() != null
                    && match.getCreatedBy().getId().equals(userId);
            boolean isScorekeeper = match.getScorekeeper() != null
                    && match.getScorekeeper().getId().equals(userId);

            if (isCompetitionCreator || isMatchCreator || isScorekeeper) {
                return;
            }
        }

        if (hasMatchingAccessCode(competition, accessCode)) {
            return;
        }

        throw new AccessDeniedException("Valid access code or authorization is required to view this private match");
    }

    private boolean hasMatchingAccessCode(Competition competition, String accessCode) {
        if (accessCode == null || accessCode.isBlank() || competition.getAccessCode() == null) {
            return false;
        }
        return competition.getAccessCode().equalsIgnoreCase(accessCode.trim());
    }
}
