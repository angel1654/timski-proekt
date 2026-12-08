export type SportType = 'FUTSAL' | 'BASKETBALL' | 'HANDBALL';
export type CompetitionStatus = 'DRAFT' | 'ACTIVE' | 'COMPLETED';
export type CompetitionVisibility = 'PUBLIC' | 'PRIVATE';
export type MatchStatus = 'SCHEDULED' | 'LIVE' | 'PAUSED' | 'FINISHED';
export type EventType =
  | 'GOAL'
  | 'POINT'
  | 'FOUL'
  | 'TIMEOUT'
  | 'PERIOD_START'
  | 'PERIOD_END';

export interface ErrorResponse {
  status: number;
  message: string;
  timestamp: string;
}

export interface UserResponse {
  id: number;
  username: string;
  email: string;
  createdAt: string;
}

export interface RegisterRequest {
  username: string;
  email: string;
  password: string;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface AuthResponse {
  token: string;
  user: UserResponse;
}

export interface CreateTeamRequest {
  name: string;
}

export interface TeamResponse {
  id: number;
  name: string;
  teamCode: string;
  createdAt: string;
  createdByUserId: number;
  createdByUsername: string;
}

export interface CreatePlayerRequest {
  name: string;
  teamCode: string;
  shirtNumber?: number | null;
}

export interface PlayerResponse {
  id: number;
  name: string;
  teamName: string;
  teamId: number;
  teamCode: string;
  shirtNumber: number | null;
}

export interface CreateCompetitionRequest {
  name: string;
  sportType: SportType;
  competitionVisibility: CompetitionVisibility;
}

export interface CompetitionResponse {
  id: number;
  name: string;
  sportType: SportType;
  status: CompetitionStatus;
  visibility: CompetitionVisibility;
  accessCode: string | null;
  pointsPerWin: number;
  pointsPerDraw: number;
  pointsPerLoss: number;
  createdByUserId: number;
  createdByUsername: string;
  createdAt: string;
}

export interface RegisterTeamRequest {
  teamCode: string;
}

export interface StandingResponse {
  id: number;
  competitionId: number;
  teamId: number;
  teamName: string;
  teamCode: string;
  matchesPlayed: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
}

export interface CreateMatchRequest {
  competitionId?: number | null;
  homeTeamCode: string;
  awayTeamCode: string;
  scorekeeperId?: number | null;
  scorekeeperUsername?: string | null;
  sportType?: SportType | null;
  scheduledAt?: string | null;
}

export interface UpdateMatchRequest {
  scorekeeperId?: number | null;
  scorekeeperUsername?: string | null;
  scheduledAt?: string | null;
}

export interface GenerateFixturesRequest {
  doubleRoundRobin: boolean;
}

export interface MatchResponse {
  id: number;
  homeScore: number;
  awayScore: number;
  competitionId: number | null;
  competitionName: string | null;
  homeTeamId: number;
  homeTeamName: string;
  homeTeamCode: string;
  awayTeamId: number;
  awayTeamName: string;
  awayTeamCode: string;
  sportType: SportType;
  createdById: number;
  createdByUsername: string;
  scorekeeperId: number | null;
  scorekeeperUsername: string | null;
  status: MatchStatus;
  scheduledAt: string | null;
  createdAt: string;
  durationMinutes: number;
  elapsedSeconds: number;
  currentElapsedSeconds: number;
  timerStartedAt: string | null;
  pausedAt: string | null;
}

export interface CreateMatchEventRequest {
  id: string;
  eventType: EventType;
  teamId?: number | null;
  scorerPlayerId?: number | null;
  assistPlayerId?: number | null;
  pointsAdded?: number | null;
  matchMinute?: number | null;
  createdAt?: string | null;
}

export interface MatchEventResponse {
  id: string;
  matchId: number;
  teamId: number | null;
  teamName: string | null;
  scorerPlayerId: number | null;
  scorerPlayerName: string | null;
  assistPlayerId: number | null;
  assistPlayerName: string | null;
  eventType: EventType;
  pointsAdded: number;
  matchMinute: number | null;
  createdAt: string;
}

export type MatchUpdateType =
  | 'MATCH_STARTED'
  | 'MATCH_PAUSED'
  | 'MATCH_RESUMED'
  | 'MATCH_EVENT_RECORDED'
  | 'MATCH_FINISHED';

export interface MatchUpdateMessage {
  type: MatchUpdateType;
  match: MatchResponse;
  event: MatchEventResponse | null;
}
