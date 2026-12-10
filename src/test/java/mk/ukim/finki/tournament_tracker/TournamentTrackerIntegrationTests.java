package mk.ukim.finki.tournament_tracker;

import com.jayway.jsonpath.JsonPath;
import mk.ukim.finki.tournament_tracker.dto.auth.LoginRequest;
import mk.ukim.finki.tournament_tracker.dto.auth.RegisterRequest;
import mk.ukim.finki.tournament_tracker.dto.competition.CreateCompetitionRequest;
import mk.ukim.finki.tournament_tracker.dto.match.CreateMatchRequest;
import mk.ukim.finki.tournament_tracker.dto.match.GenerateFixturesRequest;
import mk.ukim.finki.tournament_tracker.dto.match.MatchUpdateMessage;
import mk.ukim.finki.tournament_tracker.dto.match.UpdateMatchRequest;
import mk.ukim.finki.tournament_tracker.dto.matchevent.CreateMatchEventRequest;
import mk.ukim.finki.tournament_tracker.dto.player.CreatePlayerRequest;
import mk.ukim.finki.tournament_tracker.dto.standing.RegisterTeamRequest;
import mk.ukim.finki.tournament_tracker.dto.team.CreateTeamRequest;
import mk.ukim.finki.tournament_tracker.model.Match;
import mk.ukim.finki.tournament_tracker.model.User;
import mk.ukim.finki.tournament_tracker.model.enums.CompetitionVisibility;
import mk.ukim.finki.tournament_tracker.model.enums.EventType;
import mk.ukim.finki.tournament_tracker.model.enums.SportType;
import mk.ukim.finki.tournament_tracker.repository.*;
import mk.ukim.finki.tournament_tracker.security.RateLimiterService;
import mk.ukim.finki.tournament_tracker.service.MatchAutoFinishScheduler;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import tools.jackson.databind.ObjectMapper;

import java.time.LocalDateTime;
import java.util.*;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.atLeastOnce;
import static org.mockito.Mockito.reset;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
class TournamentTrackerIntegrationTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private MatchEventRepository matchEventRepository;

    @Autowired
    private MatchRepository matchRepository;

    @Autowired
    private StandingRepository standingRepository;

    @Autowired
    private PlayerRepository playerRepository;

    @Autowired
    private CompetitionRepository competitionRepository;

    @Autowired
    private TeamRepository teamRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private MatchAutoFinishScheduler matchAutoFinishScheduler;

    @Autowired
    private RateLimiterService rateLimiterService;

    @MockitoSpyBean
    private SimpMessagingTemplate messagingTemplate;

    @BeforeEach
    void setUp() {
        matchEventRepository.deleteAll();
        matchRepository.deleteAll();
        standingRepository.deleteAll();
        playerRepository.deleteAll();
        competitionRepository.deleteAll();
        teamRepository.deleteAll();
        userRepository.deleteAll();
        rateLimiterService.clearAll();
        reset(messagingTemplate);
    }

    @Test
    void authJwtAndBolaAuthorization_enforcesOwnershipAndScorekeeperPermissions() throws Exception {
        mockMvc.perform(post("/api/teams")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new CreateTeamRequest("Unauthorized FC"))))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401));

        AuthSession owner = registerUser("owner", "owner@example.com", "password123");
        AuthSession intruder = registerUser("intruder", "intruder@example.com", "password123");

        User ownerEntity = userRepository.findByUsername("owner").orElseThrow();
        assertThat(ownerEntity.getPasswordHash()).isNotEqualTo("password123");
        assertThat(ownerEntity.getPasswordHash()).startsWith("$2");

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new LoginRequest("owner", "password123"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andExpect(jsonPath("$.user.username").value("owner"));

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new LoginRequest("owner@example.com", "password123"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty());

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new LoginRequest("owner", "wrongpass"))))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401));

        TeamInfo teamA = createTeam(owner.token(), "Alpha FC");
        TeamInfo teamB = createTeam(owner.token(), "Beta FC");
        CompetitionInfo privateComp = createCompetition(owner.token(), "Secret Cup", SportType.FUTSAL, CompetitionVisibility.PRIVATE);
        assertThat(privateComp.accessCode()).hasSize(6);

        mockMvc.perform(post("/api/players")
                        .header("Authorization", bearer(intruder.token()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new CreatePlayerRequest("Rogue Player", teamA.teamCode(), 9))))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403));

        mockMvc.perform(post("/api/competitions/{id}/teams", privateComp.id())
                        .header("Authorization", bearer(intruder.token()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new RegisterTeamRequest(teamA.teamCode()))))
                .andExpect(status().isForbidden());

        registerTeam(owner.token(), privateComp.id(), teamA.teamCode());
        registerTeam(owner.token(), privateComp.id(), teamB.teamCode());

        mockMvc.perform(patch("/api/competitions/{id}/start", privateComp.id())
                        .header("Authorization", bearer(intruder.token())))
                .andExpect(status().isForbidden());

        startCompetition(owner.token(), privateComp.id());

        mockMvc.perform(post("/api/matches/competition/{id}/generate", privateComp.id())
                        .header("Authorization", bearer(intruder.token()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new GenerateFixturesRequest(false))))
                .andExpect(status().isForbidden());

        mockMvc.perform(patch("/api/competitions/{id}/complete", privateComp.id())
                        .header("Authorization", bearer(intruder.token())))
                .andExpect(status().isForbidden());

        Long matchId = createMatch(owner.token(), privateComp.id(), teamA.teamCode(), teamB.teamCode(), null, SportType.FUTSAL);

        mockMvc.perform(get("/api/competitions/public"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));

        mockMvc.perform(get("/api/matches/public"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));

        mockMvc.perform(get("/api/competitions/{id}", privateComp.id()))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/competitions/code/{code}", privateComp.accessCode()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(privateComp.id()))
                .andExpect(jsonPath("$.name").value("Secret Cup"));

        mockMvc.perform(get("/api/competitions/my").header("Authorization", bearer(owner.token())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1));
        mockMvc.perform(get("/api/competitions/my").header("Authorization", bearer(intruder.token())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));
        mockMvc.perform(get("/api/teams/my").header("Authorization", bearer(owner.token())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2));

        mockMvc.perform(patch("/api/matches/{id}/start", matchId)
                        .header("Authorization", bearer(intruder.token())))
                .andExpect(status().isForbidden());

        mockMvc.perform(patch("/api/matches/{id}", matchId)
                        .header("Authorization", bearer(intruder.token()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new UpdateMatchRequest(intruder.userId(), null, LocalDateTime.now().plusHours(2)))))
                .andExpect(status().isForbidden());

        LocalDateTime scheduledTime = LocalDateTime.of(2026, 12, 20, 18, 0);
        mockMvc.perform(patch("/api/matches/{id}", matchId)
                        .header("Authorization", bearer(owner.token()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new UpdateMatchRequest(intruder.userId(), null, scheduledTime))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.scorekeeperId").value(intruder.userId()))
                .andExpect(jsonPath("$.scorekeeperUsername").value("intruder"));

        mockMvc.perform(patch("/api/matches/{id}/start", matchId)
                        .header("Authorization", bearer(intruder.token())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("LIVE"));

        CreateMatchEventRequest goalEvent = new CreateMatchEventRequest(
                UUID.randomUUID(), EventType.GOAL, teamA.id(), null, null, 1, 10, LocalDateTime.now()
        );
        mockMvc.perform(post("/api/matches/{id}/events", matchId)
                        .header("Authorization", bearer(intruder.token()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(goalEvent)))
                .andExpect(status().isOk());

        mockMvc.perform(patch("/api/matches/{id}/finish", matchId)
                        .header("Authorization", bearer(intruder.token())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("FINISHED"));

        mockMvc.perform(patch("/api/competitions/{id}/complete", privateComp.id())
                        .header("Authorization", bearer(owner.token())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("COMPLETED"));
    }

    @Test
    void matchEventIdempotency_singleAndBatchRetriesDoNotDoubleCountAndRejectCrossMatchReuse() throws Exception {
        AuthSession user = registerUser("scorer", "scorer@example.com", "password123");
        TeamInfo home = createTeam(user.token(), "Home United");
        TeamInfo away = createTeam(user.token(), "Away Rovers");
        Long playerId = createPlayer(user.token(), "Star Striker", home.teamCode(), 10);

        Long match1Id = createMatch(user.token(), null, home.teamCode(), away.teamCode(), null, SportType.BASKETBALL);
        Long match2Id = createMatch(user.token(), null, home.teamCode(), away.teamCode(), null, SportType.BASKETBALL);
        startMatch(user.token(), match1Id);
        startMatch(user.token(), match2Id);

        UUID eventUuid1 = UUID.randomUUID();
        UUID eventUuid2 = UUID.randomUUID();
        UUID eventUuid3 = UUID.randomUUID();

        CreateMatchEventRequest firstPoint = new CreateMatchEventRequest(
                eventUuid1, EventType.POINT, home.id(), playerId, null, 2, 3, LocalDateTime.now()
        );

        mockMvc.perform(post("/api/matches/{id}/events", match1Id)
                        .header("Authorization", bearer(user.token()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(firstPoint)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(eventUuid1.toString()))
                .andExpect(jsonPath("$.pointsAdded").value(2));

        mockMvc.perform(post("/api/matches/{id}/events", match1Id)
                        .header("Authorization", bearer(user.token()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(firstPoint)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(eventUuid1.toString()));

        mockMvc.perform(get("/api/matches/{id}", match1Id))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.homeScore").value(2));

        List<CreateMatchEventRequest> batch = List.of(
                firstPoint,
                new CreateMatchEventRequest(eventUuid2, EventType.POINT, home.id(), playerId, null, 3, 5, LocalDateTime.now()),
                new CreateMatchEventRequest(eventUuid3, EventType.FOUL, away.id(), null, null, 0, 6, LocalDateTime.now())
        );

        mockMvc.perform(post("/api/matches/{id}/events/batch", match1Id)
                        .header("Authorization", bearer(user.token()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(batch)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(3));

        mockMvc.perform(get("/api/matches/{id}", match1Id))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.homeScore").value(5))
                .andExpect(jsonPath("$.awayScore").value(0));

        mockMvc.perform(get("/api/matches/{id}/events", match1Id))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(3));

        mockMvc.perform(post("/api/matches/{id}/events", match2Id)
                        .header("Authorization", bearer(user.token()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(firstPoint)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));

        mockMvc.perform(get("/api/matches/{id}", match2Id))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.homeScore").value(0));
    }

    @Test
    void finishMatch_recalculatesStandingsBroadcastsWebSocketsAndHandlesStandaloneMatches() throws Exception {
        AuthSession organizer = registerUser("organizer", "organizer@example.com", "password123");
        TeamInfo teamA = createTeam(organizer.token(), "Vardar");
        TeamInfo teamB = createTeam(organizer.token(), "Rabotnicki");

        CompetitionInfo comp = createCompetition(organizer.token(), "Skopje Futsal League", SportType.FUTSAL, CompetitionVisibility.PUBLIC);
        registerTeam(organizer.token(), comp.id(), teamA.teamCode());
        registerTeam(organizer.token(), comp.id(), teamB.teamCode());
        startCompetition(organizer.token(), comp.id());

        Long leagueMatchId = createMatch(organizer.token(), comp.id(), teamA.teamCode(), teamB.teamCode(), null, SportType.FUTSAL);

        mockMvc.perform(get("/api/matches/public"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].id").value(leagueMatchId));

        startMatch(organizer.token(), leagueMatchId);

        mockMvc.perform(get("/api/matches/live"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].status").value("LIVE"));

        mockMvc.perform(post("/api/matches/{id}/events", leagueMatchId)
                        .header("Authorization", bearer(organizer.token()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new CreateMatchEventRequest(UUID.randomUUID(), EventType.GOAL, teamA.id(), null, null, 2, 12, LocalDateTime.now())
                        )))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/matches/{id}/events", leagueMatchId)
                        .header("Authorization", bearer(organizer.token()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new CreateMatchEventRequest(UUID.randomUUID(), EventType.GOAL, teamB.id(), null, null, 1, 25, LocalDateTime.now())
                        )))
                .andExpect(status().isOk());

        mockMvc.perform(patch("/api/matches/{id}/finish", leagueMatchId)
                        .header("Authorization", bearer(organizer.token())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("FINISHED"));

        mockMvc.perform(get("/api/competitions/{id}/standings", comp.id()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].teamName").value("Vardar"))
                .andExpect(jsonPath("$[0].matchesPlayed").value(1))
                .andExpect(jsonPath("$[0].wins").value(1))
                .andExpect(jsonPath("$[0].draws").value(0))
                .andExpect(jsonPath("$[0].losses").value(0))
                .andExpect(jsonPath("$[0].goalsFor").value(2))
                .andExpect(jsonPath("$[0].goalsAgainst").value(1))
                .andExpect(jsonPath("$[0].goalDifference").value(1))
                .andExpect(jsonPath("$[0].points").value(3))
                .andExpect(jsonPath("$[1].teamName").value("Rabotnicki"))
                .andExpect(jsonPath("$[1].matchesPlayed").value(1))
                .andExpect(jsonPath("$[1].losses").value(1))
                .andExpect(jsonPath("$[1].goalsFor").value(1))
                .andExpect(jsonPath("$[1].goalsAgainst").value(2))
                .andExpect(jsonPath("$[1].goalDifference").value(-1))
                .andExpect(jsonPath("$[1].points").value(0));

        ArgumentCaptor<MatchUpdateMessage> matchMsgCaptor = ArgumentCaptor.forClass(MatchUpdateMessage.class);
        verify(messagingTemplate, atLeastOnce())
                .convertAndSend(eq("/topic/matches/" + leagueMatchId), matchMsgCaptor.capture());
        List<String> broadcastTypes = matchMsgCaptor.getAllValues().stream().map(MatchUpdateMessage::type).toList();
        assertThat(broadcastTypes).contains("MATCH_STARTED", "MATCH_EVENT_RECORDED", "MATCH_FINISHED");

        verify(messagingTemplate, atLeastOnce())
                .convertAndSend(eq("/topic/competitions/" + comp.id() + "/standings"), any(Object.class));

        Long standaloneMatchId = createMatch(organizer.token(), null, teamA.teamCode(), teamB.teamCode(), null, SportType.FUTSAL);
        startMatch(organizer.token(), standaloneMatchId);
        mockMvc.perform(post("/api/matches/{id}/events", standaloneMatchId)
                        .header("Authorization", bearer(organizer.token()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new CreateMatchEventRequest(UUID.randomUUID(), EventType.GOAL, teamB.id(), null, null, 5, 10, LocalDateTime.now())
                        )))
                .andExpect(status().isOk());

        mockMvc.perform(patch("/api/matches/{id}/finish", standaloneMatchId)
                        .header("Authorization", bearer(organizer.token())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("FINISHED"));

        mockMvc.perform(get("/api/competitions/{id}/standings", comp.id()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].matchesPlayed").value(1))
                .andExpect(jsonPath("$[0].points").value(3))
                .andExpect(jsonPath("$[1].matchesPlayed").value(1))
                .andExpect(jsonPath("$[1].points").value(0));
    }

    @Test
    void roundRobinGenerator_handlesOddTeamByeDoubleLegSwapAndDuplicateGuard() throws Exception {
        AuthSession organizer = registerUser("fixtureAdmin", "fixtures@example.com", "password123");
        TeamInfo t1 = createTeam(organizer.token(), "Team One");
        TeamInfo t2 = createTeam(organizer.token(), "Team Two");
        TeamInfo t3 = createTeam(organizer.token(), "Team Three");

        CompetitionInfo singleComp = createCompetition(organizer.token(), "Single RR Cup", SportType.HANDBALL, CompetitionVisibility.PUBLIC);
        registerTeam(organizer.token(), singleComp.id(), t1.teamCode());
        registerTeam(organizer.token(), singleComp.id(), t2.teamCode());
        registerTeam(organizer.token(), singleComp.id(), t3.teamCode());
        startCompetition(organizer.token(), singleComp.id());

        MvcResult singleResult = mockMvc.perform(post("/api/matches/competition/{id}/generate", singleComp.id())
                        .header("Authorization", bearer(organizer.token()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new GenerateFixturesRequest(false))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(3))
                .andReturn();

        List<Map<String, Object>> singleMatches = JsonPath.read(singleResult.getResponse().getContentAsString(), "$");
        Set<Set<Integer>> unorderedPairs = new HashSet<>();
        for (Map<String, Object> m : singleMatches) {
            Integer homeId = (Integer) m.get("homeTeamId");
            Integer awayId = (Integer) m.get("awayTeamId");
            assertThat(homeId).isNotEqualTo(awayId);
            unorderedPairs.add(Set.of(homeId, awayId));
        }
        assertThat(unorderedPairs).hasSize(3);

        mockMvc.perform(post("/api/matches/competition/{id}/generate", singleComp.id())
                        .header("Authorization", bearer(organizer.token()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new GenerateFixturesRequest(false))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));

        CompetitionInfo doubleComp = createCompetition(organizer.token(), "Double RR Cup", SportType.HANDBALL, CompetitionVisibility.PUBLIC);
        registerTeam(organizer.token(), doubleComp.id(), t1.teamCode());
        registerTeam(organizer.token(), doubleComp.id(), t2.teamCode());
        registerTeam(organizer.token(), doubleComp.id(), t3.teamCode());
        startCompetition(organizer.token(), doubleComp.id());

        MvcResult doubleResult = mockMvc.perform(post("/api/matches/competition/{id}/generate", doubleComp.id())
                        .header("Authorization", bearer(organizer.token()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new GenerateFixturesRequest(true))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(6))
                .andReturn();

        List<Map<String, Object>> doubleMatches = JsonPath.read(doubleResult.getResponse().getContentAsString(), "$");
        Set<String> directedPairs = new HashSet<>();
        for (Map<String, Object> m : doubleMatches) {
            Integer homeId = (Integer) m.get("homeTeamId");
            Integer awayId = (Integer) m.get("awayTeamId");
            assertThat(homeId).isNotEqualTo(awayId);
            directedPairs.add(homeId + "->" + awayId);
        }
        assertThat(directedPairs).hasSize(6);
        for (String pair : directedPairs) {
            String[] parts = pair.split("->");
            assertThat(directedPairs).contains(parts[1] + "->" + parts[0]);
        }
    }

    @Test
    void openApiAndGlobalExceptionHandling_exposeBearerSchemeAndCleanErrors() throws Exception {
        mockMvc.perform(get("/v3/api-docs"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.components.securitySchemes.bearerAuth.scheme").value("bearer"))
                .andExpect(jsonPath("$.components.securitySchemes.bearerAuth.bearerFormat").value("JWT"));

        mockMvc.perform(get("/api/teams/999999"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404))
                .andExpect(jsonPath("$.message").isNotEmpty())
                .andExpect(jsonPath("$.timestamp").isNotEmpty());

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new RegisterRequest("", "not-an-email", "123"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.message").isNotEmpty());
    }

    @Test
    void privateCompetitionSpectatorAccess_allowsValidAccessCodeAndBlocksMissingOrWrongCode() throws Exception {
        AuthSession owner = registerUser("privOwner", "privowner@example.com", "password123");
        AuthSession stranger = registerUser("stranger", "stranger@example.com", "password123");
        AuthSession scorekeeper = registerUser("privKeeper", "privkeeper@example.com", "password123");

        TeamInfo teamA = createTeam(owner.token(), "Shadow FC");
        TeamInfo teamB = createTeam(owner.token(), "Phantom FC");
        CompetitionInfo privComp = createCompetition(owner.token(), "Invite Only League", SportType.FUTSAL, CompetitionVisibility.PRIVATE);
        registerTeam(owner.token(), privComp.id(), teamA.teamCode());
        registerTeam(owner.token(), privComp.id(), teamB.teamCode());
        startCompetition(owner.token(), privComp.id());

        Long privMatchId = createMatch(owner.token(), privComp.id(), teamA.teamCode(), teamB.teamCode(), scorekeeper.userId(), SportType.FUTSAL);
        startMatch(owner.token(), privMatchId);
        mockMvc.perform(post("/api/matches/{id}/events", privMatchId)
                        .header("Authorization", bearer(owner.token()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new CreateMatchEventRequest(UUID.randomUUID(), EventType.GOAL, teamA.id(), null, null, 1, 7, LocalDateTime.now())
                        )))
                .andExpect(status().isOk());

        String lowerPaddedCode = "  " + privComp.accessCode().toLowerCase() + " ";

        mockMvc.perform(get("/api/competitions/{id}", privComp.id())).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/competitions/{id}/standings", privComp.id())).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/matches/competition/{id}", privComp.id())).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/matches/{id}", privMatchId)).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/matches/{id}/events", privMatchId)).andExpect(status().isForbidden());

        mockMvc.perform(get("/api/competitions/{id}", privComp.id()).param("accessCode", "WRONG1")).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/competitions/{id}/standings", privComp.id()).param("accessCode", "WRONG1")).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/matches/competition/{id}", privComp.id()).param("accessCode", "WRONG1")).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/matches/{id}", privMatchId).param("accessCode", "WRONG1")).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/matches/{id}/events", privMatchId).param("accessCode", "WRONG1")).andExpect(status().isForbidden());

        mockMvc.perform(get("/api/competitions/{id}", privComp.id())
                        .header("Authorization", bearer(stranger.token())))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/matches/{id}", privMatchId)
                        .header("Authorization", bearer(stranger.token())))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/competitions/{id}", privComp.id()).param("accessCode", lowerPaddedCode))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Invite Only League"));
        mockMvc.perform(get("/api/competitions/{id}/standings", privComp.id()).param("accessCode", lowerPaddedCode))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2));
        mockMvc.perform(get("/api/matches/competition/{id}", privComp.id()).param("accessCode", lowerPaddedCode))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1));
        mockMvc.perform(get("/api/matches/{id}", privMatchId).param("accessCode", lowerPaddedCode))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(privMatchId));
        mockMvc.perform(get("/api/matches/{id}/events", privMatchId).param("accessCode", lowerPaddedCode))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1));

        mockMvc.perform(get("/api/competitions/{id}/standings", privComp.id())
                        .header("Authorization", bearer(owner.token())))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/matches/{id}/events", privMatchId)
                        .header("Authorization", bearer(scorekeeper.token())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1));

        Long casualMatchId = createMatch(owner.token(), null, teamA.teamCode(), teamB.teamCode(), null, SportType.FUTSAL);
        mockMvc.perform(get("/api/matches/{id}", casualMatchId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(casualMatchId));
    }

    @Test
    void getMyMatches_returnsCreatedAndScorekeeperMatchesWithoutDuplicates() throws Exception {
        mockMvc.perform(get("/api/matches/my"))
                .andExpect(status().isUnauthorized());

        AuthSession userA = registerUser("matchOwnerA", "ownerA@example.com", "password123");
        AuthSession userB = registerUser("keeperB", "keeperB@example.com", "password123");

        TeamInfo teamA = createTeam(userA.token(), "Lions");
        TeamInfo teamB = createTeam(userA.token(), "Tigers");

        Long matchCreatedOnly = createMatch(userA.token(), null, teamA.teamCode(), teamB.teamCode(), null, SportType.FUTSAL);
        Long matchBothRoles = createMatch(userA.token(), null, teamA.teamCode(), teamB.teamCode(), userA.userId(), SportType.FUTSAL);
        Long matchAssignedToB = createMatch(userA.token(), null, teamA.teamCode(), teamB.teamCode(), userB.userId(), SportType.FUTSAL);
        Long matchCreatedByB = createMatch(userB.token(), null, teamA.teamCode(), teamB.teamCode(), null, SportType.BASKETBALL);

        startMatch(userB.token(), matchAssignedToB);

        MvcResult resultA = mockMvc.perform(get("/api/matches/my")
                        .header("Authorization", bearer(userA.token())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(3))
                .andReturn();
        List<Integer> idsA = JsonPath.read(resultA.getResponse().getContentAsString(), "$[*].id");
        assertThat(idsA.stream().map(Long::valueOf).toList())
                .containsExactlyInAnyOrder(matchCreatedOnly, matchBothRoles, matchAssignedToB);

        MvcResult resultB = mockMvc.perform(get("/api/matches/my")
                        .header("Authorization", bearer(userB.token())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andReturn();
        List<Integer> idsB = JsonPath.read(resultB.getResponse().getContentAsString(), "$[*].id");
        assertThat(idsB.stream().map(Long::valueOf).toList())
                .containsExactlyInAnyOrder(matchAssignedToB, matchCreatedByB);

        mockMvc.perform(get("/api/matches/my")
                        .param("status", "LIVE")
                        .header("Authorization", bearer(userB.token())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].id").value(matchAssignedToB));
    }

    @Test
    void assignScorekeeperByUsername_worksOnCreateAndPatchAndValidatesErrors() throws Exception {
        AuthSession organizer = registerUser("matchOrg", "matchorg@example.com", "password123");
        AuthSession keeper1 = registerUser("refOne", "ref1@example.com", "password123");
        AuthSession keeper2 = registerUser("refTwo", "ref2@example.com", "password123");

        TeamInfo teamA = createTeam(organizer.token(), "Eagles");
        TeamInfo teamB = createTeam(organizer.token(), "Hawks");

        MvcResult createResult = mockMvc.perform(post("/api/matches")
                        .header("Authorization", bearer(organizer.token()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new CreateMatchRequest(null, teamA.teamCode(), teamB.teamCode(), null, "refOne", SportType.HANDBALL, LocalDateTime.now().plusHours(2))
                        )))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.scorekeeperId").value(keeper1.userId()))
                .andExpect(jsonPath("$.scorekeeperUsername").value("refOne"))
                .andReturn();
        Long matchId = ((Number) JsonPath.read(createResult.getResponse().getContentAsString(), "$.id")).longValue();

        mockMvc.perform(post("/api/matches")
                        .header("Authorization", bearer(organizer.token()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new CreateMatchRequest(null, teamA.teamCode(), teamB.teamCode(), null, "ghostUser", SportType.HANDBALL, LocalDateTime.now().plusHours(2))
                        )))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));

        mockMvc.perform(post("/api/matches")
                        .header("Authorization", bearer(organizer.token()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new CreateMatchRequest(null, teamA.teamCode(), teamB.teamCode(), keeper1.userId(), "refTwo", SportType.HANDBALL, LocalDateTime.now().plusHours(2))
                        )))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));

        mockMvc.perform(patch("/api/matches/{id}", matchId)
                        .header("Authorization", bearer(organizer.token()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new UpdateMatchRequest(null, "refTwo", null))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.scorekeeperId").value(keeper2.userId()))
                .andExpect(jsonPath("$.scorekeeperUsername").value("refTwo"));

        LocalDateTime newSchedule = LocalDateTime.of(2026, 12, 25, 20, 30);
        mockMvc.perform(patch("/api/matches/{id}", matchId)
                        .header("Authorization", bearer(organizer.token()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new UpdateMatchRequest(null, null, newSchedule))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.scorekeeperId").value(keeper2.userId()))
                .andExpect(jsonPath("$.scorekeeperUsername").value("refTwo"));

        mockMvc.perform(patch("/api/matches/{id}", matchId)
                        .header("Authorization", bearer(organizer.token()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new UpdateMatchRequest(null, "nobodyHere", null))))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));
    }

    @Test
    void matchTimer_supportsSportDurationsAutoMinutePauseResumeAndAutoFinishAfterOneHour() throws Exception {
        AuthSession organizer = registerUser("timerOrg", "timerorg@example.com", "password123");
        TeamInfo teamA = createTeam(organizer.token(), "Clockwork FC");
        TeamInfo teamB = createTeam(organizer.token(), "TickTock FC");

        CompetitionInfo comp = createCompetition(organizer.token(), "Timed Futsal Cup", SportType.FUTSAL, CompetitionVisibility.PUBLIC);
        registerTeam(organizer.token(), comp.id(), teamA.teamCode());
        registerTeam(organizer.token(), comp.id(), teamB.teamCode());
        startCompetition(organizer.token(), comp.id());

        Long bballMatchId = createMatch(organizer.token(), null, teamA.teamCode(), teamB.teamCode(), null, SportType.BASKETBALL);
        mockMvc.perform(get("/api/matches/{id}", bballMatchId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.durationMinutes").value(40));

        Long futsalMatchId = createMatch(organizer.token(), comp.id(), teamA.teamCode(), teamB.teamCode(), null, SportType.FUTSAL);
        mockMvc.perform(patch("/api/matches/{id}/start", futsalMatchId)
                        .header("Authorization", bearer(organizer.token())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("LIVE"))
                .andExpect(jsonPath("$.durationMinutes").value(60))
                .andExpect(jsonPath("$.timerStartedAt").isNotEmpty());

        Match runningMatch = matchRepository.findById(futsalMatchId).orElseThrow();
        runningMatch.setTimerStartedAt(LocalDateTime.now().minusSeconds(14 * 60 + 20));
        matchRepository.save(runningMatch);

        mockMvc.perform(post("/api/matches/{id}/events", futsalMatchId)
                        .header("Authorization", bearer(organizer.token()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new CreateMatchEventRequest(UUID.randomUUID(), EventType.GOAL, teamA.id(), null, null, 1, null, null)
                        )))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.matchMinute").value(15));

        mockMvc.perform(patch("/api/matches/{id}/pause", futsalMatchId)
                        .header("Authorization", bearer(organizer.token())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PAUSED"))
                .andExpect(jsonPath("$.pausedAt").isNotEmpty())
                .andExpect(jsonPath("$.timerStartedAt").isEmpty());

        mockMvc.perform(post("/api/matches/{id}/events", futsalMatchId)
                        .header("Authorization", bearer(organizer.token()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new CreateMatchEventRequest(UUID.randomUUID(), EventType.GOAL, teamB.id(), null, null, 1, null, null)
                        )))
                .andExpect(status().isBadRequest());

        mockMvc.perform(patch("/api/matches/{id}/resume", futsalMatchId)
                        .header("Authorization", bearer(organizer.token())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("LIVE"))
                .andExpect(jsonPath("$.pausedAt").isEmpty())
                .andExpect(jsonPath("$.timerStartedAt").isNotEmpty());

        mockMvc.perform(patch("/api/matches/{id}/pause", futsalMatchId)
                        .header("Authorization", bearer(organizer.token())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PAUSED"));

        Match pausedShort = matchRepository.findById(futsalMatchId).orElseThrow();
        pausedShort.setPausedAt(LocalDateTime.now().minusMinutes(30));
        matchRepository.save(pausedShort);

        assertThat(matchAutoFinishScheduler.autoFinishStalePausedMatches()).isEqualTo(0);
        mockMvc.perform(get("/api/matches/{id}", futsalMatchId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PAUSED"));

        Match pausedStale = matchRepository.findById(futsalMatchId).orElseThrow();
        pausedStale.setPausedAt(LocalDateTime.now().minusMinutes(65));
        matchRepository.save(pausedStale);

        assertThat(matchAutoFinishScheduler.autoFinishStalePausedMatches()).isEqualTo(1);

        mockMvc.perform(get("/api/matches/{id}", futsalMatchId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("FINISHED"))
                .andExpect(jsonPath("$.pausedAt").isEmpty());

        mockMvc.perform(get("/api/competitions/{id}/standings", comp.id()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].teamName").value("Clockwork FC"))
                .andExpect(jsonPath("$[0].matchesPlayed").value(1))
                .andExpect(jsonPath("$[0].points").value(3));

        ArgumentCaptor<MatchUpdateMessage> captor = ArgumentCaptor.forClass(MatchUpdateMessage.class);
        verify(messagingTemplate, atLeastOnce())
                .convertAndSend(eq("/topic/matches/" + futsalMatchId), captor.capture());
        List<String> types = captor.getAllValues().stream().map(MatchUpdateMessage::type).toList();
        assertThat(types).contains("MATCH_STARTED", "MATCH_PAUSED", "MATCH_RESUMED", "MATCH_FINISHED");
    }

    @Test
    void liveMatchTimeLimit_autoFinishesAtRegulationEndUpdatesStandingsAndBlocksLateEvents() throws Exception {
        AuthSession organizer = registerUser("limitOrg", "limitorg@example.com", "password123");
        TeamInfo teamA = createTeam(organizer.token(), "FullTime FC");
        TeamInfo teamB = createTeam(organizer.token(), "Buzzer FC");

        CompetitionInfo comp = createCompetition(organizer.token(), "Timed League", SportType.BASKETBALL, CompetitionVisibility.PUBLIC);
        registerTeam(organizer.token(), comp.id(), teamA.teamCode());
        registerTeam(organizer.token(), comp.id(), teamB.teamCode());
        startCompetition(organizer.token(), comp.id());

        Long matchId = createMatch(organizer.token(), comp.id(), teamA.teamCode(), teamB.teamCode(), null, SportType.BASKETBALL);
        startMatch(organizer.token(), matchId);

        mockMvc.perform(post("/api/matches/{id}/events", matchId)
                        .header("Authorization", bearer(organizer.token()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new CreateMatchEventRequest(UUID.randomUUID(), EventType.POINT, teamA.id(), null, null, 2, null, null)
                        )))
                .andExpect(status().isOk());

        Match almostDone = matchRepository.findById(matchId).orElseThrow();
        almostDone.setTimerStartedAt(LocalDateTime.now().minusMinutes(39));
        matchRepository.save(almostDone);

        assertThat(matchAutoFinishScheduler.autoFinishExpiredLiveMatches()).isEqualTo(0);
        mockMvc.perform(get("/api/matches/{id}", matchId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("LIVE"));

        Match expired = matchRepository.findById(matchId).orElseThrow();
        expired.setTimerStartedAt(LocalDateTime.now().minusSeconds(40 * 60 + 5));
        matchRepository.save(expired);

        mockMvc.perform(post("/api/matches/{id}/events", matchId)
                        .header("Authorization", bearer(organizer.token()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new CreateMatchEventRequest(UUID.randomUUID(), EventType.POINT, teamB.id(), null, null, 3, null, null)
                        )))
                .andExpect(status().isBadRequest());

        assertThat(matchAutoFinishScheduler.autoFinishExpiredLiveMatches()).isEqualTo(1);

        mockMvc.perform(get("/api/matches/{id}", matchId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("FINISHED"))
                .andExpect(jsonPath("$.elapsedSeconds").value(2400))
                .andExpect(jsonPath("$.timerStartedAt").isEmpty());

        mockMvc.perform(get("/api/competitions/{id}/standings", comp.id()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].teamName").value("FullTime FC"))
                .andExpect(jsonPath("$[0].matchesPlayed").value(1))
                .andExpect(jsonPath("$[0].points").value(2));

        verify(messagingTemplate, atLeastOnce())
                .convertAndSend(eq("/topic/competitions/" + comp.id() + "/standings"), any(Object.class));
    }

    @Test
    void rateLimiter_blocksExcessiveAuthAndAccessCodeRequestsWith429AndHeaders() throws Exception {
        String attackerIp = "198.51.100.10";
        String cleanIp = "203.0.113.55";
        String loginBody = objectMapper.writeValueAsString(new LoginRequest("nonexistent", "wrongpass"));

        for (int i = 0; i < 15; i++) {
            mockMvc.perform(post("/api/auth/login")
                            .header("X-Forwarded-For", attackerIp)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(loginBody))
                    .andExpect(status().isUnauthorized())
                    .andExpect(header().string("X-RateLimit-Limit", "15"))
                    .andExpect(header().exists("X-RateLimit-Remaining"));
        }

        mockMvc.perform(post("/api/auth/login")
                        .header("X-Forwarded-For", attackerIp)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(loginBody))
                .andExpect(status().isTooManyRequests())
                .andExpect(header().string("X-RateLimit-Remaining", "0"))
                .andExpect(header().exists("Retry-After"))
                .andExpect(jsonPath("$.status").value(429))
                .andExpect(jsonPath("$.message").isNotEmpty());

        mockMvc.perform(post("/api/auth/login")
                        .header("X-Forwarded-For", cleanIp)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(loginBody))
                .andExpect(status().isUnauthorized())
                .andExpect(header().string("X-RateLimit-Remaining", "14"));

        for (int i = 0; i < 20; i++) {
            mockMvc.perform(get("/api/competitions/code/GUESS1")
                            .header("X-Forwarded-For", attackerIp))
                    .andExpect(status().isNotFound())
                    .andExpect(header().string("X-RateLimit-Limit", "20"));
        }

        mockMvc.perform(get("/api/competitions/code/GUESS1")
                        .header("X-Forwarded-For", attackerIp))
                .andExpect(status().isTooManyRequests())
                .andExpect(header().exists("Retry-After"))
                .andExpect(jsonPath("$.status").value(429));
    }

    @Test
    void deleteCompetitionAndMatch_enforcesStatusAndOwnershipAndCleansUpDependencies() throws Exception {
        AuthSession owner = registerUser("delOwner", "delowner@example.com", "password123");
        AuthSession other = registerUser("delOther", "delother@example.com", "password123");

        TeamInfo teamA = createTeam(owner.token(), "Alpha Delete");
        TeamInfo teamB = createTeam(owner.token(), "Beta Delete");

        CompetitionInfo draftComp = createCompetition(owner.token(), "Draft League", SportType.FUTSAL, CompetitionVisibility.PUBLIC);
        registerTeam(owner.token(), draftComp.id(), teamA.teamCode());

        mockMvc.perform(delete("/api/competitions/{id}", draftComp.id())
                        .header("Authorization", bearer(other.token())))
                .andExpect(status().isForbidden());

        mockMvc.perform(delete("/api/competitions/{id}", draftComp.id())
                        .header("Authorization", bearer(owner.token())))
                .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/competitions/{id}", draftComp.id()))
                .andExpect(status().isNotFound());

        CompetitionInfo activeComp = createCompetition(owner.token(), "Full Lifecycle Cup", SportType.FUTSAL, CompetitionVisibility.PUBLIC);
        registerTeam(owner.token(), activeComp.id(), teamA.teamCode());
        registerTeam(owner.token(), activeComp.id(), teamB.teamCode());
        startCompetition(owner.token(), activeComp.id());

        Long compMatchId = createMatch(owner.token(), activeComp.id(), teamA.teamCode(), teamB.teamCode(), null, SportType.FUTSAL);

        mockMvc.perform(get("/api/matches/{id}", compMatchId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.homeTeamCode").value(teamA.teamCode()))
                .andExpect(jsonPath("$.awayTeamCode").value(teamB.teamCode()));

        mockMvc.perform(delete("/api/competitions/{id}", activeComp.id())
                        .header("Authorization", bearer(owner.token())))
                .andExpect(status().isBadRequest());

        startMatch(owner.token(), compMatchId);
        mockMvc.perform(post("/api/matches/{id}/events", compMatchId)
                        .header("Authorization", bearer(owner.token()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new CreateMatchEventRequest(UUID.randomUUID(), EventType.GOAL, teamA.id(), null, null, 1, null, null)
                        )))
                .andExpect(status().isOk());

        mockMvc.perform(delete("/api/matches/{id}", compMatchId)
                        .header("Authorization", bearer(owner.token())))
                .andExpect(status().isBadRequest());

        mockMvc.perform(patch("/api/matches/{id}/pause", compMatchId)
                        .header("Authorization", bearer(owner.token())))
                .andExpect(status().isOk());

        mockMvc.perform(delete("/api/matches/{id}", compMatchId)
                        .header("Authorization", bearer(owner.token())))
                .andExpect(status().isBadRequest());

        mockMvc.perform(patch("/api/matches/{id}/finish", compMatchId)
                        .header("Authorization", bearer(owner.token())))
                .andExpect(status().isOk());

        mockMvc.perform(patch("/api/competitions/{id}/complete", activeComp.id())
                        .header("Authorization", bearer(owner.token())))
                .andExpect(status().isOk());

        mockMvc.perform(delete("/api/competitions/{id}", activeComp.id())
                        .header("Authorization", bearer(owner.token())))
                .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/competitions/{id}", activeComp.id()))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/api/matches/{id}", compMatchId))
                .andExpect(status().isNotFound());

        Long scheduledCasual = createMatch(owner.token(), null, teamA.teamCode(), teamB.teamCode(), null, SportType.BASKETBALL);
        mockMvc.perform(delete("/api/matches/{id}", scheduledCasual)
                        .header("Authorization", bearer(other.token())))
                .andExpect(status().isForbidden());
        mockMvc.perform(delete("/api/matches/{id}", scheduledCasual)
                        .header("Authorization", bearer(owner.token())))
                .andExpect(status().isNoContent());
        mockMvc.perform(get("/api/matches/{id}", scheduledCasual))
                .andExpect(status().isNotFound());

        Long finishedCasual = createMatch(owner.token(), null, teamA.teamCode(), teamB.teamCode(), null, SportType.BASKETBALL);
        startMatch(owner.token(), finishedCasual);
        mockMvc.perform(post("/api/matches/{id}/events", finishedCasual)
                        .header("Authorization", bearer(owner.token()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new CreateMatchEventRequest(UUID.randomUUID(), EventType.POINT, teamA.id(), null, null, 2, null, null)
                        )))
                .andExpect(status().isOk());
        mockMvc.perform(patch("/api/matches/{id}/finish", finishedCasual)
                        .header("Authorization", bearer(owner.token())))
                .andExpect(status().isOk());
        mockMvc.perform(delete("/api/matches/{id}", finishedCasual)
                        .header("Authorization", bearer(owner.token())))
                .andExpect(status().isNoContent());
        mockMvc.perform(get("/api/matches/{id}", finishedCasual))
                .andExpect(status().isNotFound());
    }

    private String bearer(String token) {
        return "Bearer " + token;
    }

    private AuthSession registerUser(String username, String email, String password) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new RegisterRequest(username, email, password))))
                .andExpect(status().isCreated())
                .andReturn();
        String json = result.getResponse().getContentAsString();
        String token = JsonPath.read(json, "$.token");
        Number userId = JsonPath.read(json, "$.user.id");
        return new AuthSession(token, userId.longValue(), username);
    }

    private TeamInfo createTeam(String token, String name) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/teams")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new CreateTeamRequest(name))))
                .andExpect(status().isOk())
                .andReturn();
        String json = result.getResponse().getContentAsString();
        Number id = JsonPath.read(json, "$.id");
        String code = JsonPath.read(json, "$.teamCode");
        return new TeamInfo(id.longValue(), code);
    }

    private Long createPlayer(String token, String name, String teamCode, int shirtNumber) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/players")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new CreatePlayerRequest(name, teamCode, shirtNumber))))
                .andExpect(status().isOk())
                .andReturn();
        Number id = JsonPath.read(result.getResponse().getContentAsString(), "$.id");
        return id.longValue();
    }

    private CompetitionInfo createCompetition(String token, String name, SportType sport, CompetitionVisibility visibility) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/competitions")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new CreateCompetitionRequest(name, sport, visibility))))
                .andExpect(status().isOk())
                .andReturn();
        String json = result.getResponse().getContentAsString();
        Number id = JsonPath.read(json, "$.id");
        String accessCode = JsonPath.read(json, "$.accessCode");
        return new CompetitionInfo(id.longValue(), accessCode);
    }

    private void registerTeam(String token, Long competitionId, String teamCode) throws Exception {
        mockMvc.perform(post("/api/competitions/{id}/teams", competitionId)
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new RegisterTeamRequest(teamCode))))
                .andExpect(status().isOk());
    }

    private void startCompetition(String token, Long competitionId) throws Exception {
        mockMvc.perform(patch("/api/competitions/{id}/start", competitionId)
                        .header("Authorization", bearer(token)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ACTIVE"));
    }

    private Long createMatch(String token, Long competitionId, String homeCode, String awayCode, Long scorekeeperId, SportType sport) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/matches")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new CreateMatchRequest(competitionId, homeCode, awayCode, scorekeeperId, null, sport, LocalDateTime.now().plusHours(1))
                        )))
                .andExpect(status().isOk())
                .andReturn();
        Number id = JsonPath.read(result.getResponse().getContentAsString(), "$.id");
        return id.longValue();
    }

    private void startMatch(String token, Long matchId) throws Exception {
        mockMvc.perform(patch("/api/matches/{id}/start", matchId)
                        .header("Authorization", bearer(token)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("LIVE"));
    }

    private record AuthSession(String token, Long userId, String username) {}
    private record TeamInfo(Long id, String teamCode) {}
    private record CompetitionInfo(Long id, String accessCode) {}
}
