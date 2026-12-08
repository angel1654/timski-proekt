package mk.ukim.finki.tournament_tracker.model;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import mk.ukim.finki.tournament_tracker.model.enums.MatchStatus;
import mk.ukim.finki.tournament_tracker.model.enums.SportType;

import java.time.Duration;
import java.time.LocalDateTime;

@Entity
@Getter
@Setter
@NoArgsConstructor
@Table(name = "matches")
public class Match {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Integer homeScore = 0;

    @Column(nullable = false)
    private Integer awayScore = 0;

    @ManyToOne
    @JoinColumn(name = "competition_id", nullable = true)
    private Competition competition;

    @ManyToOne
    @JoinColumn(name = "home_team_id", nullable = false)
    private Team homeTeam;

    @ManyToOne
    @JoinColumn(name = "away_team_id", nullable = false)
    private Team awayTeam;

    @ManyToOne
    @JoinColumn(name = "created_by_user_id", nullable = false)
    private User createdBy;

    @ManyToOne
    @JoinColumn(name = "scorekeeper_id", nullable = true)
    private User scorekeeper;

    @Column(nullable = false)
    @Enumerated(EnumType.STRING)
    private SportType sportType;

    @Column(nullable = false)
    @Enumerated(EnumType.STRING)
    private MatchStatus status;

    private LocalDateTime scheduledAt;

    @Column(nullable = false)
    private LocalDateTime createdAt;

    // Nullable at DB level so hibernate ddl-auto=update safely adds columns to existing PostgreSQL tables
    private Integer durationMinutes;

    private Long elapsedSeconds = 0L;

    private LocalDateTime timerStartedAt;

    private LocalDateTime pausedAt;

    public Match(
            Integer homeScore,
            Integer awayScore,
            Competition competition,
            Team homeTeam,
            Team awayTeam,
            User createdBy,
            User scorekeeper,
            SportType sportType,
            MatchStatus status,
            LocalDateTime scheduledAt,
            LocalDateTime createdAt
    ) {
        this.homeScore = homeScore;
        this.awayScore = awayScore;
        this.competition = competition;
        this.homeTeam = homeTeam;
        this.awayTeam = awayTeam;
        this.createdBy = createdBy;
        this.scorekeeper = scorekeeper;
        this.sportType = sportType;
        this.status = status;
        this.scheduledAt = scheduledAt;
        this.createdAt = createdAt;
        this.durationMinutes = sportType != null ? sportType.getDefaultDurationMinutes() : 60;
        this.elapsedSeconds = 0L;
    }

    public int getEffectiveDurationMinutes() {
        if (this.durationMinutes != null && this.durationMinutes > 0) {
            return this.durationMinutes;
        }
        return this.sportType != null ? this.sportType.getDefaultDurationMinutes() : 60;
    }

    public long getDurationSeconds() {
        return getEffectiveDurationMinutes() * 60L;
    }

    public long calculateRawElapsedSeconds(LocalDateTime now) {
        long base = this.elapsedSeconds != null ? this.elapsedSeconds : 0L;
        if (this.status == MatchStatus.LIVE && this.timerStartedAt != null) {
            long running = Duration.between(this.timerStartedAt, now).getSeconds();
            return base + Math.max(0L, running);
        }
        return base;
    }

    public boolean hasReachedTimeLimit(LocalDateTime now) {
        return this.status == MatchStatus.LIVE && calculateRawElapsedSeconds(now) >= getDurationSeconds();
    }

    public long calculateCurrentElapsedSeconds(LocalDateTime now) {
        return Math.min(calculateRawElapsedSeconds(now), getDurationSeconds());
    }

    public int calculateCurrentMatchMinute(LocalDateTime now) {
        long totalSeconds = calculateCurrentElapsedSeconds(now);
        return Math.min(getEffectiveDurationMinutes(), (int) (totalSeconds / 60L) + 1);
    }
}
