package mk.ukim.finki.tournament_tracker.model;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import mk.ukim.finki.tournament_tracker.model.enums.CompetitionStatus;
import mk.ukim.finki.tournament_tracker.model.enums.CompetitionVisibility;
import mk.ukim.finki.tournament_tracker.model.enums.SportType;
import java.time.LocalDateTime;

@Entity
@Getter
@Setter
@NoArgsConstructor
@Table(name = "competitions")
public class Competition {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(nullable = false)
    private String name;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private SportType sportType;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private CompetitionStatus competitionStatus;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private CompetitionVisibility competitionVisibility;
    @Column(unique = true)
    private String accessCode;
    @Column(nullable = false)
    private Integer pointsPerWin = 3;
    @Column(nullable = false)
    private Integer pointsPerDraw = 1;
    @Column(nullable = false)
    private Integer pointsPerLoss = 0;
    @ManyToOne
    @JoinColumn(name = "created_by_user_id", nullable = false)
    private User createdBy;
    @Column(nullable = false)
    private LocalDateTime createdAt;

    public Competition(String name, SportType sportType, CompetitionStatus competitionStatus, CompetitionVisibility competitionVisibility, String accessCode, Integer pointsPerWin,
                       Integer pointsPerDraw, Integer pointsPerLoss, User createdBy, LocalDateTime createdAt) {
        this.name = name;
        this.sportType = sportType;
        this.competitionStatus = competitionStatus;
        this.competitionVisibility = competitionVisibility;
        this.accessCode = accessCode;
        this.pointsPerWin = pointsPerWin;
        this.pointsPerDraw = pointsPerDraw;
        this.pointsPerLoss = pointsPerLoss;
        this.createdBy = createdBy;
        this.createdAt = createdAt;
    }
}
