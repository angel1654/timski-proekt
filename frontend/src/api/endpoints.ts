import { apiClient } from './client';
import type {
  AuthResponse,
  CompetitionResponse,
  CreateCompetitionRequest,
  CreateMatchEventRequest,
  CreateMatchRequest,
  CreatePlayerRequest,
  CreateTeamRequest,
  GenerateFixturesRequest,
  LoginRequest,
  MatchEventResponse,
  MatchResponse,
  MatchStatus,
  PlayerResponse,
  RegisterRequest,
  RegisterTeamRequest,
  StandingResponse,
  TeamResponse,
  UpdateMatchRequest,
  UserResponse,
} from '../types/api';

function withAccessCode(accessCode?: string | null) {
  return accessCode && accessCode.trim()
    ? { params: { accessCode: accessCode.trim() } }
    : undefined;
}

export const authApi = {
  register: async (payload: RegisterRequest): Promise<AuthResponse> => {
    const { data } = await apiClient.post<AuthResponse>('/api/auth/register', payload);
    return data;
  },
  login: async (payload: LoginRequest): Promise<AuthResponse> => {
    const { data } = await apiClient.post<AuthResponse>('/api/auth/login', payload);
    return data;
  },
  me: async (): Promise<UserResponse> => {
    const { data } = await apiClient.get<UserResponse>('/api/users/me');
    return data;
  },
};

export const teamsApi = {
  create: async (payload: CreateTeamRequest): Promise<TeamResponse> => {
    const { data } = await apiClient.post<TeamResponse>('/api/teams', payload);
    return data;
  },
  getMy: async (): Promise<TeamResponse[]> => {
    const { data } = await apiClient.get<TeamResponse[]>('/api/teams/my');
    return data;
  },
  getById: async (id: number): Promise<TeamResponse> => {
    const { data } = await apiClient.get<TeamResponse>(`/api/teams/${id}`);
    return data;
  },
};

export const playersApi = {
  create: async (payload: CreatePlayerRequest): Promise<PlayerResponse> => {
    const { data } = await apiClient.post<PlayerResponse>('/api/players', payload);
    return data;
  },
  getByTeamId: async (teamId: number): Promise<PlayerResponse[]> => {
    const { data } = await apiClient.get<PlayerResponse[]>(`/api/players/team/${teamId}`);
    return data;
  },
};

export const competitionsApi = {
  create: async (payload: CreateCompetitionRequest): Promise<CompetitionResponse> => {
    const { data } = await apiClient.post<CompetitionResponse>('/api/competitions', payload);
    return data;
  },
  getPublic: async (): Promise<CompetitionResponse[]> => {
    const { data } = await apiClient.get<CompetitionResponse[]>('/api/competitions/public');
    return data;
  },
  getMy: async (): Promise<CompetitionResponse[]> => {
    const { data } = await apiClient.get<CompetitionResponse[]>('/api/competitions/my');
    return data;
  },
  getByAccessCode: async (accessCode: string): Promise<CompetitionResponse> => {
    const { data } = await apiClient.get<CompetitionResponse>(
      `/api/competitions/code/${encodeURIComponent(accessCode.trim())}`
    );
    return data;
  },
  getById: async (id: number, accessCode?: string | null): Promise<CompetitionResponse> => {
    const { data } = await apiClient.get<CompetitionResponse>(
      `/api/competitions/${id}`,
      withAccessCode(accessCode)
    );
    return data;
  },
  start: async (id: number): Promise<CompetitionResponse> => {
    const { data } = await apiClient.patch<CompetitionResponse>(`/api/competitions/${id}/start`);
    return data;
  },
  complete: async (id: number): Promise<CompetitionResponse> => {
    const { data } = await apiClient.patch<CompetitionResponse>(`/api/competitions/${id}/complete`);
    return data;
  },
  delete: async (id: number): Promise<void> => {
    await apiClient.delete(`/api/competitions/${id}`);
  },
};

export const standingsApi = {
  registerTeam: async (
    competitionId: number,
    payload: RegisterTeamRequest
  ): Promise<StandingResponse> => {
    const { data } = await apiClient.post<StandingResponse>(
      `/api/competitions/${competitionId}/teams`,
      payload
    );
    return data;
  },
  getByCompetitionId: async (
    competitionId: number,
    accessCode?: string | null
  ): Promise<StandingResponse[]> => {
    const { data } = await apiClient.get<StandingResponse[]>(
      `/api/competitions/${competitionId}/standings`,
      withAccessCode(accessCode)
    );
    return data;
  },
};

export const matchesApi = {
  create: async (payload: CreateMatchRequest): Promise<MatchResponse> => {
    const { data } = await apiClient.post<MatchResponse>('/api/matches', payload);
    return data;
  },
  getMy: async (status?: MatchStatus): Promise<MatchResponse[]> => {
    const { data } = await apiClient.get<MatchResponse[]>('/api/matches/my', {
      params: status ? { status } : undefined,
    });
    return data;
  },
  getPublic: async (status?: MatchStatus): Promise<MatchResponse[]> => {
    const { data } = await apiClient.get<MatchResponse[]>('/api/matches/public', {
      params: status ? { status } : undefined,
    });
    return data;
  },
  getLive: async (): Promise<MatchResponse[]> => {
    const { data } = await apiClient.get<MatchResponse[]>('/api/matches/live');
    return data;
  },
  getByCompetitionId: async (
    competitionId: number,
    accessCode?: string | null
  ): Promise<MatchResponse[]> => {
    const { data } = await apiClient.get<MatchResponse[]>(
      `/api/matches/competition/${competitionId}`,
      withAccessCode(accessCode)
    );
    return data;
  },
  getById: async (matchId: number, accessCode?: string | null): Promise<MatchResponse> => {
    const { data } = await apiClient.get<MatchResponse>(
      `/api/matches/${matchId}`,
      withAccessCode(accessCode)
    );
    return data;
  },
  update: async (matchId: number, payload: UpdateMatchRequest): Promise<MatchResponse> => {
    const { data } = await apiClient.patch<MatchResponse>(`/api/matches/${matchId}`, payload);
    return data;
  },
  delete: async (matchId: number): Promise<void> => {
    await apiClient.delete(`/api/matches/${matchId}`);
  },
  start: async (matchId: number): Promise<MatchResponse> => {
    const { data } = await apiClient.patch<MatchResponse>(`/api/matches/${matchId}/start`);
    return data;
  },
  pause: async (matchId: number): Promise<MatchResponse> => {
    const { data } = await apiClient.patch<MatchResponse>(`/api/matches/${matchId}/pause`);
    return data;
  },
  resume: async (matchId: number): Promise<MatchResponse> => {
    const { data } = await apiClient.patch<MatchResponse>(`/api/matches/${matchId}/resume`);
    return data;
  },
  finish: async (matchId: number): Promise<MatchResponse> => {
    const { data } = await apiClient.patch<MatchResponse>(`/api/matches/${matchId}/finish`);
    return data;
  },
  generateFixtures: async (
    competitionId: number,
    payload: GenerateFixturesRequest
  ): Promise<MatchResponse[]> => {
    const { data } = await apiClient.post<MatchResponse[]>(
      `/api/matches/competition/${competitionId}/generate`,
      payload
    );
    return data;
  },
};

export const matchEventsApi = {
  create: async (
    matchId: number,
    payload: CreateMatchEventRequest
  ): Promise<MatchEventResponse> => {
    const { data } = await apiClient.post<MatchEventResponse>(
      `/api/matches/${matchId}/events`,
      payload
    );
    return data;
  },
  getByMatchId: async (
    matchId: number,
    accessCode?: string | null
  ): Promise<MatchEventResponse[]> => {
    const { data } = await apiClient.get<MatchEventResponse[]>(
      `/api/matches/${matchId}/events`,
      withAccessCode(accessCode)
    );
    return data;
  },
};
