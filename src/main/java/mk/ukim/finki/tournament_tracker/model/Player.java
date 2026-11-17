package mk.ukim.finki.tournament_tracker.model;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Getter
@Setter
@NoArgsConstructor
@Table(name = "players")
public class Player {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(nullable = false)
    private String name;
    @ManyToOne
    @JoinColumn(name = "team_id", nullable = false)
    private Team team;
    private Integer shirtNumber;

    public Player(String name, Team team, Integer shirtNumber) {
        this.name = name;
        this.team = team;
        this.shirtNumber = shirtNumber;
    }
}
