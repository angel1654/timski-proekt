package mk.ukim.finki.tournament_tracker.model;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import mk.ukim.finki.tournament_tracker.model.enums.EventType;

import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Getter
@Setter
@NoArgsConstructor
@Table(name = "match_events")
public class MatchEvent {
    @Id
    private UUID id;
    @ManyToOne
    @JoinColumn(name = "match_id", nullable = false)
    private Match match;
    @ManyToOne
    @JoinColumn(name = "team_id",nullable = true)
    private Team team;
    @ManyToOne
    @JoinColumn(name = "scorer_player_id",nullable = true)
    private Player scorerPlayer;
    @ManyToOne
    @JoinColumn(name = "assist_player_id",nullable = true)
    private Player assistPlayer;
    @Column(nullable = false)
    @Enumerated(value = EnumType.STRING)
    private EventType eventType;
    @Column(nullable = false)
    private Integer pointsAdded = 0;
    @Column(nullable = true)
    private Integer matchMinute;
    @Column(nullable = false)
    private LocalDateTime createdAt;

    public MatchEvent(UUID id, Match match, Team team, Player scorerPlayer, Player assistPlayer, EventType eventType, Integer pointsAdded, Integer matchMinute, LocalDateTime createdAt) {
        this.id = id;
        this.match = match;
        this.team = team;
        this.scorerPlayer = scorerPlayer;
        this.assistPlayer = assistPlayer;
        this.eventType = eventType;
        this.pointsAdded = pointsAdded;
        this.matchMinute = matchMinute;
        this.createdAt = createdAt;
    }
}
