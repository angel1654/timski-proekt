package mk.ukim.finki.tournament_tracker.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import mk.ukim.finki.tournament_tracker.model.Match;
import mk.ukim.finki.tournament_tracker.model.enums.MatchStatus;
import mk.ukim.finki.tournament_tracker.repository.MatchRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.List;

@Slf4j
@Component
@RequiredArgsConstructor
public class MatchAutoFinishScheduler {

    private final MatchRepository matchRepository;
    private final MatchService matchService;

    @Value("${match.auto-finish-paused-after-minutes:60}")
    private long autoFinishPausedAfterMinutes;

    @Scheduled(fixedRateString = "${match.auto-finish-check-ms:5000}")
    public void runAutoFinishChecks() {
        autoFinishExpiredLiveMatches();
        autoFinishStalePausedMatches();
    }

    public int autoFinishExpiredLiveMatches() {
        LocalDateTime now = LocalDateTime.now();
        List<Match> liveMatches = matchRepository.findByStatus(MatchStatus.LIVE);

        int finishedCount = 0;
        for (Match match : liveMatches) {
            if (!match.hasReachedTimeLimit(now)) {
                continue;
            }
            try {
                if (matchService.autoFinishExpiredLiveMatch(match.getId())) {
                    finishedCount++;
                    log.info("Auto-finished live match {} after reaching its {} minute time limit",
                            match.getId(), match.getEffectiveDurationMinutes());
                }
            } catch (Exception ex) {
                log.error("Failed to auto-finish expired live match {}", match.getId(), ex);
            }
        }
        return finishedCount;
    }

    public int autoFinishStalePausedMatches() {
        LocalDateTime cutoff = LocalDateTime.now().minusMinutes(autoFinishPausedAfterMinutes);
        List<Match> staleMatches = matchRepository.findByStatusAndPausedAtBefore(MatchStatus.PAUSED, cutoff);

        int finishedCount = 0;
        for (Match match : staleMatches) {
            try {
                if (matchService.autoFinishPausedMatch(match.getId())) {
                    finishedCount++;
                    log.info("Auto-finished match {} after being paused for over {} minutes",
                            match.getId(), autoFinishPausedAfterMinutes);
                }
            } catch (Exception ex) {
                log.error("Failed to auto-finish stale paused match {}", match.getId(), ex);
            }
        }
        return finishedCount;
    }
}
