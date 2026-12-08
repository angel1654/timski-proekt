package mk.ukim.finki.tournament_tracker.model.enums;

import lombok.Getter;

@Getter
public enum SportType {
    FUTSAL(60),
    BASKETBALL(40),
    HANDBALL(60);

    private final int defaultDurationMinutes;

    SportType(int defaultDurationMinutes) {
        this.defaultDurationMinutes = defaultDurationMinutes;
    }
}
