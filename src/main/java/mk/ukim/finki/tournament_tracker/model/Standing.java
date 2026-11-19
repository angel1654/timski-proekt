package mk.ukim.finki.tournament_tracker.model;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Getter
@Setter
@NoArgsConstructor
@Table(
        name = "standings",
        uniqueConstraints = {
                @UniqueConstraint(columnNames = {"competition_id", "team_id"})
        }
)
public class Standing {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne
    @JoinColumn(name = "competition_id", nullable = false)
    private Competition competition;
    @ManyToOne
    @JoinColumn(name = "team_id", nullable = false)
    private Team team;
    @Column(nullable = false)
    private Integer matchesPlayed=0;
    @Column(nullable = false)
    private Integer wins=0;
    @Column(nullable = false)
    private Integer draws=0;
    @Column(nullable = false)
    private Integer losses=0;
    @Column(nullable = false)
    private Integer goalsFor=0;
    @Column(nullable = false)
    private Integer goalsAgainst=0;
    @Column(nullable = false)
    private Integer points=0;
    @Column(nullable = false)
    private Integer goalDifference=0;

    public Standing(Competition competition, Team team) {
        this.competition = competition;
        this.team = team;
    }
}
