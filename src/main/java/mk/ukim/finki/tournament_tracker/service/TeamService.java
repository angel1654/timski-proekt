package mk.ukim.finki.tournament_tracker.service;

import lombok.RequiredArgsConstructor;
import mk.ukim.finki.tournament_tracker.dto.team.CreateTeamRequest;
import mk.ukim.finki.tournament_tracker.dto.team.TeamResponse;
import mk.ukim.finki.tournament_tracker.model.Team;
import mk.ukim.finki.tournament_tracker.model.User;
import mk.ukim.finki.tournament_tracker.repository.TeamRepository;
import mk.ukim.finki.tournament_tracker.repository.UserRepository;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class TeamService {
    private final TeamRepository teamRepository;
    private final UserRepository userRepository;

    public TeamResponse createTeam(CreateTeamRequest request)
    {
        User user = userRepository.findByUsername(request.createdByUsername()).orElseThrow(() -> new IllegalArgumentException("The username does not exist"));
        String code = UUID.randomUUID().toString().substring(0,6).toUpperCase();
        while(teamRepository.existsByTeamCode(code))
        {
            code = UUID.randomUUID().toString().substring(0,6).toUpperCase();
        }
        Team team = new Team(request.name(),code, LocalDateTime.now(), user);
        Team savedTeam = teamRepository.save(team);
        return new TeamResponse(savedTeam.getId(), savedTeam.getName(), savedTeam.getTeamCode(), savedTeam.getCreatedAt(), user.getId(), user.getUsername());
    }

    public TeamResponse getTeamById(Long id)
    {
        Team team = teamRepository.findById(id).orElseThrow(() -> new IllegalArgumentException("You must enter an id"));
        User user =  team.getCreatedBy();
        return new TeamResponse(team.getId(),team.getName(),team.getTeamCode(),team.getCreatedAt(),user.getId(), user.getUsername());
    }
}
