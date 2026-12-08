import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertOctagon,
  ArrowLeft,
  Calendar,
  Flag,
  Flame,
  KeyRound,
  PauseCircle,
  Play,
  Settings2,
  Sparkles,
  Timer,
  Trash2,
  Trophy,
  UserCheck,
  Megaphone,
} from 'lucide-react';
import axios from 'axios';
import { matchesApi, matchEventsApi, playersApi } from '../api/endpoints';
import { extractApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useStompSubscription } from '../hooks/useStompSubscription';
import { useMatchClock } from '../hooks/useMatchClock';
import {
  getCompetitionAccessCode,
  getMatchAccessCode,
  saveCompetitionAccessCode,
  saveMatchAccessCode,
} from '../lib/accessCodeStorage';
import {
  formatDateTime,
  formatShortTime,
  toBackendLocalDateTime,
  toDateTimeLocalValue,
} from '../lib/formatters';
import type {
  CreateMatchEventRequest,
  EventType,
  MatchEventResponse,
  MatchResponse,
  MatchUpdateMessage,
  PlayerResponse,
  UpdateMatchRequest,
} from '../types/api';
import {
  MatchStatusBadge,
  SportSticker,
  TeamAvatar,
  WsStatusBadge,
} from '../components/SportBadges';
import {
  BouncyLoader,
  ComicModal,
  EmptyStickerCard,
  InlineAlert,
} from '../components/CartoonFeedback';

function generateEventUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function getEventBadgeStyle(eventType: EventType): { bg: string; label: string } {
  switch (eventType) {
    case 'GOAL':
      return { bg: 'bg-[#22C55E] text-slate-900', label: 'GOAL!' };
    case 'POINT':
      return { bg: 'bg-[#FF8C1A] text-slate-900', label: 'POINTS!' };
    case 'FOUL':
      return { bg: 'bg-[#FF4D6D] text-white', label: 'FOUL' };
    case 'TIMEOUT':
      return { bg: 'bg-[#FFD43B] text-slate-900', label: 'TIMEOUT' };
    case 'PERIOD_START':
      return { bg: 'bg-[#38BDF8] text-slate-900', label: 'PERIOD START' };
    case 'PERIOD_END':
      return { bg: 'bg-[#C084FC] text-slate-900', label: 'PERIOD END' };
  }
}

export function MatchDetailPage() {
  const { id } = useParams<{ id: string }>();
  const matchId = Number(id);
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const toast = useToast();

  const urlCode = searchParams.get('code')?.trim().toUpperCase() || null;
  const effectiveAccessCode = useMemo(() => {
    if (!Number.isFinite(matchId)) return null;
    return urlCode || getMatchAccessCode(matchId);
  }, [matchId, urlCode]);

  const [match, setMatch] = useState<MatchResponse | null>(null);
  const [events, setEvents] = useState<MatchEventResponse[]>([]);
  const [homePlayers, setHomePlayers] = useState<PlayerResponse[]>([]);
  const [awayPlayers, setAwayPlayers] = useState<PlayerResponse[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [needsAccessCode, setNeedsAccessCode] = useState(false);
  const [unlockCodeInput, setUnlockCodeInput] = useState('');

  // Match creator settings modal
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [editScorekeeperUsername, setEditScorekeeperUsername] = useState('');
  const [editScheduledAt, setEditScheduledAt] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);

  // Live scorekeeper controls
  const [actionBusy, setActionBusy] = useState(false);
  const [finishModalOpen, setFinishModalOpen] = useState(false);
  const [deleteMatchModalOpen, setDeleteMatchModalOpen] = useState(false);
  const [deletingMatch, setDeletingMatch] = useState(false);
  const [homeScorerId, setHomeScorerId] = useState<string>('');
  const [homeAssistId, setHomeAssistId] = useState<string>('');
  const [awayScorerId, setAwayScorerId] = useState<string>('');
  const [awayAssistId, setAwayAssistId] = useState<string>('');
  const [miscTeamSide, setMiscTeamSide] = useState<'NONE' | 'HOME' | 'AWAY'>('NONE');

  const clock = useMatchClock(match);

  useEffect(() => {
    if (urlCode && Number.isFinite(matchId)) {
      saveMatchAccessCode(matchId, urlCode);
    }
  }, [matchId, urlCode]);

  const loadMatchData = useCallback(async () => {
    if (!Number.isFinite(matchId)) {
      setError('Invalid match ID.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    setNeedsAccessCode(false);

    try {
      const [matchData, eventsData] = await Promise.all([
        matchesApi.getById(matchId, effectiveAccessCode),
        matchEventsApi.getByMatchId(matchId, effectiveAccessCode),
      ]);
      setMatch(matchData);
      setEvents(eventsData);

      if (matchData.competitionId && effectiveAccessCode) {
        saveCompetitionAccessCode(matchData.competitionId, effectiveAccessCode);
      }
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 403) {
        setNeedsAccessCode(true);
      } else {
        setError(extractApiError(err, 'Failed to load match details.'));
      }
    } finally {
      setLoading(false);
    }
  }, [matchId, effectiveAccessCode]);

  useEffect(() => {
    void loadMatchData();
  }, [loadMatchData]);

  const isCreator = Boolean(isAuthenticated && user && match && user.id === match.createdById);
  const isScorekeeper = Boolean(
    isAuthenticated && user && match && match.scorekeeperId !== null && user.id === match.scorekeeperId
  );
  const canOperateMatch = isCreator || isScorekeeper;

  // Load both teams' rosters when operator views a LIVE or PAUSED match
  useEffect(() => {
    if (!match || !canOperateMatch || (match.status !== 'LIVE' && match.status !== 'PAUSED')) return;
    Promise.all([
      playersApi.getByTeamId(match.homeTeamId),
      playersApi.getByTeamId(match.awayTeamId),
    ])
      .then(([home, away]) => {
        setHomePlayers(home);
        setAwayPlayers(away);
      })
      .catch(() => {
        // non-blocking
      });
  }, [match?.id, match?.homeTeamId, match?.awayTeamId, match?.status, canOperateMatch]);

  // Live STOMP subscription on /topic/matches/{matchId}
  const handleLiveMessage = useCallback(
    (msg: MatchUpdateMessage) => {
      setMatch((prev) => {
        if (prev && prev.status !== 'FINISHED' && msg.type === 'MATCH_FINISHED') {
          toast.info('Full time reached — match finished automatically!');
        }
        return msg.match;
      });
      if (msg.event) {
        const incoming = msg.event;
        setEvents((prev) => {
          if (prev.some((existing) => existing.id === incoming.id)) {
            return prev;
          }
          return [incoming, ...prev];
        });
      }
    },
    [toast]
  );

  const wsStatus = useStompSubscription<MatchUpdateMessage>(
    match ? `/topic/matches/${match.id}` : null,
    handleLiveMessage,
    Boolean(match)
  );

  const backCompetitionCode = useMemo(() => {
    if (effectiveAccessCode) return effectiveAccessCode;
    if (match?.competitionId) return getCompetitionAccessCode(match.competitionId);
    return null;
  }, [effectiveAccessCode, match?.competitionId]);

  const handleUnlockSubmit = (e: FormEvent) => {
    e.preventDefault();
    const clean = unlockCodeInput.trim().toUpperCase();
    if (!clean) return;
    saveMatchAccessCode(matchId, clean);
    setSearchParams({ code: clean });
  };

  const openSettingsModal = () => {
    if (!match) return;
    setEditScorekeeperUsername('');
    setEditScheduledAt(toDateTimeLocalValue(match.scheduledAt));
    setSettingsOpen(true);
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    if (!match) return;

    const payload: UpdateMatchRequest = {};
    if (editScorekeeperUsername.trim()) {
      payload.scorekeeperUsername = editScorekeeperUsername.trim();
    }
    const formattedSchedule = toBackendLocalDateTime(editScheduledAt);
    if (formattedSchedule && formattedSchedule !== match.scheduledAt) {
      payload.scheduledAt = formattedSchedule;
    }

    if (!payload.scorekeeperUsername && !payload.scheduledAt) {
      toast.info('No changes entered.');
      setSettingsOpen(false);
      return;
    }

    setSavingSettings(true);
    try {
      const updated = await matchesApi.update(match.id, payload);
      setMatch(updated);
      setSettingsOpen(false);
      toast.success('Match settings updated!');
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to update match settings.'));
    } finally {
      setSavingSettings(false);
    }
  };

  const handleStartMatch = async () => {
    if (!match) return;
    setActionBusy(true);
    try {
      const updated = await matchesApi.start(match.id);
      setMatch(updated);
      toast.success(`Whistle blown! ${updated.durationMinutes}-minute match is LIVE!`);
    } catch (err) {
      toast.error(extractApiError(err, 'Could not start match.'));
    } finally {
      setActionBusy(false);
    }
  };

  const handlePauseMatch = async () => {
    if (!match) return;
    setActionBusy(true);
    try {
      const updated = await matchesApi.pause(match.id);
      setMatch(updated);
      toast.info('Match paused — timer frozen. Auto-finishes if paused over 1 hour.');
    } catch (err) {
      toast.error(extractApiError(err, 'Could not pause match.'));
    } finally {
      setActionBusy(false);
    }
  };

  const handleResumeMatch = async () => {
    if (!match) return;
    setActionBusy(true);
    try {
      const updated = await matchesApi.resume(match.id);
      setMatch(updated);
      toast.success('Match resumed — timer is ticking again!');
    } catch (err) {
      toast.error(extractApiError(err, 'Could not resume match.'));
    } finally {
      setActionBusy(false);
    }
  };

  const handleFinishMatch = async () => {
    if (!match) return;
    setActionBusy(true);
    try {
      const updated = await matchesApi.finish(match.id);
      setMatch(updated);
      setFinishModalOpen(false);
      toast.success(
        updated.competitionId
          ? 'Full time! League standings have been recalculated!'
          : 'Full time! Match marked as FINISHED!'
      );
    } catch (err) {
      toast.error(extractApiError(err, 'Could not finish match.'));
    } finally {
      setActionBusy(false);
    }
  };

  const handleDeleteMatch = async () => {
    if (!match) return;
    setDeletingMatch(true);
    try {
      await matchesApi.delete(match.id);
      setDeleteMatchModalOpen(false);
      toast.success('Match deleted.');
      if (parentCompUrl) {
        navigate(parentCompUrl);
      } else {
        navigate('/dashboard');
      }
    } catch (err) {
      toast.error(extractApiError(err, 'Could not delete match.'));
    } finally {
      setDeletingMatch(false);
    }
  };

  const submitEvent = async (payload: Omit<CreateMatchEventRequest, 'id' | 'matchMinute'>) => {
    if (!match) return;

    setActionBusy(true);
    try {
      // Omit matchMinute so the backend automatically stamps the exact live match minute
      const created = await matchEventsApi.create(match.id, {
        ...payload,
        id: generateEventUuid(),
        matchMinute: null,
      });

      setEvents((prev) => (prev.some((e) => e.id === created.id) ? prev : [created, ...prev]));

      if (created.pointsAdded > 0 && created.teamId) {
        const refreshed = await matchesApi.getById(match.id, effectiveAccessCode);
        setMatch(refreshed);
      }

      const minLabel = created.matchMinute != null ? ` (${created.matchMinute}')` : '';
      toast.success(
        created.pointsAdded > 0
          ? `+${created.pointsAdded} for ${created.teamName}${minLabel}!`
          : `Recorded ${created.eventType.replace('_', ' ')}${minLabel}`
      );
    } catch (err) {
      toast.error(extractApiError(err, 'Could not record event.'));
    } finally {
      setActionBusy(false);
    }
  };

  const handleScoreAction = (side: 'HOME' | 'AWAY', pointsAdded: number) => {
    if (!match) return;
    const eventType: EventType = match.sportType === 'BASKETBALL' ? 'POINT' : 'GOAL';
    const teamId = side === 'HOME' ? match.homeTeamId : match.awayTeamId;
    const scorerRaw = side === 'HOME' ? homeScorerId : awayScorerId;
    const assistRaw = side === 'HOME' ? homeAssistId : awayAssistId;
    const scorerPlayerId = scorerRaw ? Number(scorerRaw) : null;
    const assistPlayerId = scorerPlayerId && assistRaw ? Number(assistRaw) : null;

    void submitEvent({
      eventType,
      teamId,
      scorerPlayerId,
      assistPlayerId,
      pointsAdded,
    });
  };

  const handleMiscEvent = (eventType: EventType) => {
    if (!match) return;
    const teamId =
      miscTeamSide === 'HOME'
        ? match.homeTeamId
        : miscTeamSide === 'AWAY'
          ? match.awayTeamId
          : null;

    void submitEvent({
      eventType,
      teamId,
      pointsAdded: 0,
    });
  };

  if (loading) {
    return <BouncyLoader label="Tuning in to the stadium feed..." />;
  }

  if (needsAccessCode) {
    return (
      <div className="mx-auto max-w-md py-10">
        <div className="comic-card overflow-hidden">
          <div className="border-b-[3px] border-slate-900 bg-[#E9D5FF] px-6 py-5">
            <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border-2 border-slate-900 bg-[#A855F7] px-3 py-0.5 text-xs font-extrabold text-white">
              <KeyRound className="h-3.5 w-3.5 stroke-[2.5]" />
              Private Match
            </div>
            <h1 className="font-display text-2xl font-bold text-slate-900">
              Enter Competition Code
            </h1>
            <p className="mt-1 text-sm font-bold text-slate-700">
              This match belongs to a private league. Enter the 6-character access code to watch live!
            </p>
          </div>
          <form onSubmit={handleUnlockSubmit} className="space-y-4 p-6">
            <input
              type="text"
              required
              value={unlockCodeInput}
              onChange={(e) => setUnlockCodeInput(e.target.value.toUpperCase())}
              placeholder="e.g. A1B2C3"
              className="comic-input font-display w-full px-4 py-3 text-center text-xl font-bold tracking-[0.2em] uppercase"
            />
            <button
              type="submit"
              className="comic-btn w-full bg-[#A855F7] px-4 py-3 text-base text-white"
            >
              Watch Live Match
            </button>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="comic-btn w-full bg-white px-4 py-2.5 text-sm text-slate-900"
            >
              Back to Match Center
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (error || !match) {
    return (
      <div className="space-y-4 py-8">
        <InlineAlert message={error || 'Match not found.'} />
        <Link to="/" className="comic-btn inline-flex items-center gap-2 bg-white px-4 py-2.5 text-sm">
          <ArrowLeft className="h-4 w-4 stroke-[2.5]" />
          Back to Match Center
        </Link>
      </div>
    );
  }

  const parentCompUrl = match.competitionId
    ? backCompetitionCode
      ? `/competitions/${match.competitionId}?code=${encodeURIComponent(backCompetitionCode)}`
      : `/competitions/${match.competitionId}`
    : null;

  const scoreButtons =
    match.sportType === 'BASKETBALL'
      ? [
          { pts: 1, label: '+1 FT', color: 'bg-[#FFD43B] text-slate-900' },
          { pts: 2, label: '+2 PTS', color: 'bg-[#FF8C1A] text-slate-900' },
          { pts: 3, label: '+3 PTS', color: 'bg-[#A855F7] text-white' },
        ]
      : [{ pts: 1, label: '+1 GOAL!', color: 'bg-[#22C55E] text-slate-900' }];

  return (
    <div className="space-y-7 pb-14">
      {/* Top Breadcrumb Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        {parentCompUrl && match.competitionName ? (
          <Link
            to={parentCompUrl}
            className="comic-btn inline-flex items-center gap-1.5 bg-[#FEF9C3] px-3.5 py-1.5 text-xs sm:text-sm text-slate-900"
          >
            <Trophy className="h-4 w-4 stroke-[2.5] text-[#CA8A04]" />
            {match.competitionName}
          </Link>
        ) : (
          <Link
            to="/"
            className="comic-btn inline-flex items-center gap-1.5 bg-white px-3.5 py-1.5 text-xs sm:text-sm text-slate-900"
          >
            <ArrowLeft className="h-4 w-4 stroke-[2.5]" />
            Back to Match Center
          </Link>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <WsStatusBadge status={wsStatus} />
          {isCreator && match.status !== 'FINISHED' && (
            <button
              type="button"
              onClick={openSettingsModal}
              className="comic-btn inline-flex items-center gap-1.5 bg-white px-3.5 py-1.5 text-xs text-slate-900 hover:bg-[#E0F2FE]"
            >
              <Settings2 className="h-4 w-4 stroke-[2.5]" />
              Match Settings
            </button>
          )}
          {isCreator && (match.status === 'SCHEDULED' || match.status === 'FINISHED') && (
            <button
              type="button"
              onClick={() => setDeleteMatchModalOpen(true)}
              className="comic-btn inline-flex items-center gap-1.5 bg-[#FFE4E6] px-3.5 py-1.5 text-xs text-slate-900 hover:bg-[#FF4D6D] hover:text-white"
            >
              <Trash2 className="h-4 w-4 stroke-[2.5]" />
              Delete Match
            </button>
          )}
        </div>
      </div>

      {/* Arcade Scoreboard Hero */}
      <section
        className={`comic-card overflow-hidden p-6 sm:p-8 ${
          match.status === 'LIVE'
            ? 'bg-gradient-to-br from-[#FFF1F2] via-[#FFFBF0] to-[#FEF08A]'
            : match.status === 'PAUSED'
              ? 'bg-gradient-to-br from-[#FEF9C3] via-[#FFFBF0] to-[#FFEDD5]'
              : 'bg-gradient-to-br from-[#E0F2FE] via-white to-[#FFFBF0]'
        }`}
      >
        <div className="mb-5 flex flex-wrap items-center justify-center gap-2.5">
          <SportSticker sport={match.sportType} size="md" />
          <MatchStatusBadge status={match.status} />
          <span className="comic-pill inline-flex items-center gap-1 bg-white px-3 py-1 text-xs text-slate-900">
            <Timer className="h-3.5 w-3.5 stroke-[2.5]" />
            {match.durationMinutes} min Regulation
          </span>
          {!match.competitionId && (
            <span className="comic-pill inline-flex items-center gap-1 bg-[#F3E8FF] px-3 py-1 text-xs text-slate-900">
              <Sparkles className="h-3.5 w-3.5 stroke-[2.5]" />
              Casual Match
            </span>
          )}
        </div>

        {/* Arcade Live Match Clock */}
        <div className="mx-auto mb-6 max-w-md rounded-2xl border-[3px] border-slate-900 bg-slate-900 px-5 py-3.5 text-white shadow-[4px_4px_0px_0px_#0f172a]">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Timer
                className={`h-5 w-5 stroke-[2.5] ${
                  match.status === 'LIVE'
                    ? 'animate-pulse text-[#FF4D6D]'
                    : match.status === 'PAUSED'
                      ? 'text-[#FFD43B]'
                      : 'text-[#38BDF8]'
                }`}
              />
              <span className="font-display text-3xl font-bold tracking-wider text-[#FFD43B] sm:text-4xl">
                {match.status === 'SCHEDULED' ? '00:00' : clock.formattedElapsed}
              </span>
            </div>

            <div className="text-right">
              {match.status === 'LIVE' ? (
                <>
                  <p className="font-display text-sm font-bold text-[#34D399]">
                    {clock.isOvertime ? 'TIME UP — FINISHING...' : `${clock.formattedRemaining} left`}
                  </p>
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-300">
                    Current Minute: {clock.currentMinute}&apos;
                  </p>
                </>
              ) : match.status === 'PAUSED' ? (
                <>
                  <p className="font-display text-sm font-bold text-[#FFD43B]">CLOCK PAUSED</p>
                  <p className="text-[11px] font-extrabold text-slate-300">
                    {clock.pauseAutoFinishMinutesLeft !== null
                      ? `Auto-finishes in ~${clock.pauseAutoFinishMinutesLeft}m`
                      : 'Auto-finishes after 60m paused'}
                  </p>
                </>
              ) : match.status === 'FINISHED' ? (
                <>
                  <p className="font-display text-sm font-bold text-slate-200">FULL TIME</p>
                  <p className="text-[11px] font-extrabold text-slate-400">
                    {match.durationMinutes} min format
                  </p>
                </>
              ) : (
                <>
                  <p className="font-display text-sm font-bold text-[#38BDF8]">NOT STARTED</p>
                  <p className="text-[11px] font-extrabold text-slate-300">
                    {match.durationMinutes}:00 full match
                  </p>
                </>
              )}
            </div>
          </div>

          <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full border border-slate-700 bg-slate-800">
            <div
              className={`h-full transition-all duration-500 ${
                match.status === 'PAUSED'
                  ? 'bg-[#FFD43B]'
                  : clock.isOvertime
                    ? 'bg-[#FF4D6D]'
                    : 'bg-[#34D399]'
              }`}
              style={{ width: `${match.status === 'SCHEDULED' ? 0 : clock.progressPercent}%` }}
            />
          </div>
        </div>

        <div className="grid items-center gap-5 md:grid-cols-[1fr_auto_1fr]">
          {/* Home Side */}
          <div className="flex flex-col items-center gap-3 text-center">
            <TeamAvatar name={match.homeTeamName} seed={match.homeTeamId} size="lg" />
            <div>
              <h1 className="font-display text-2xl font-bold text-slate-900 sm:text-3xl">
                {match.homeTeamName}
              </h1>
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                Home Team
              </span>
            </div>
          </div>

          {/* Oversized Score Tiles */}
          <div className="flex items-center justify-center gap-3 sm:gap-4">
            <div
              className={`font-display flex h-24 min-w-[5.5rem] items-center justify-center rounded-3xl border-[3px] border-slate-900 px-4 text-5xl font-bold shadow-[5px_5px_0px_0px_#0f172a] sm:h-28 sm:min-w-[6.5rem] sm:text-6xl ${
                match.status === 'LIVE' ? 'bg-[#FFD43B] text-slate-900' : 'bg-white text-slate-900'
              }`}
            >
              {match.homeScore}
            </div>
            <span className="font-display text-4xl font-bold text-slate-400">:</span>
            <div
              className={`font-display flex h-24 min-w-[5.5rem] items-center justify-center rounded-3xl border-[3px] border-slate-900 px-4 text-5xl font-bold shadow-[5px_5px_0px_0px_#0f172a] sm:h-28 sm:min-w-[6.5rem] sm:text-6xl ${
                match.status === 'LIVE' ? 'bg-[#FFD43B] text-slate-900' : 'bg-white text-slate-900'
              }`}
            >
              {match.awayScore}
            </div>
          </div>

          {/* Away Side */}
          <div className="flex flex-col items-center gap-3 text-center">
            <TeamAvatar name={match.awayTeamName} seed={match.awayTeamId} size="lg" />
            <div>
              <h2 className="font-display text-2xl font-bold text-slate-900 sm:text-3xl">
                {match.awayTeamName}
              </h2>
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                Away Team
              </span>
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-4 border-t-2 border-dashed border-slate-300 pt-4 text-xs font-extrabold text-slate-700 sm:text-sm">
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="h-4 w-4 stroke-[2.5] text-slate-900" />
            Kickoff: {formatDateTime(match.scheduledAt)}
          </span>
          <span>•</span>
          <span className="inline-flex items-center gap-1.5">
            <UserCheck className="h-4 w-4 stroke-[2.5] text-slate-900" />
            Scorekeeper: {match.scorekeeperUsername ? `@${match.scorekeeperUsername}` : 'Unassigned'}
          </span>
          <span>•</span>
          <span>Creator: @{match.createdByUsername}</span>
        </div>
      </section>

      {/* Operator Start Match Callout */}
      {canOperateMatch && match.status === 'SCHEDULED' && (
        <section className="comic-card flex flex-col items-center justify-between gap-4 bg-[#DCFCE7] p-5 sm:flex-row">
          <div>
            <span className="comic-pill bg-white px-3 py-0.5 text-xs text-slate-900">
              Scorekeeper Ready
            </span>
            <h2 className="font-display mt-1.5 text-xl font-bold text-slate-900">
              Ready to blow the opening whistle?
            </h2>
            <p className="text-sm font-bold text-slate-700">
              Starting this match flips it to LIVE and unlocks the arcade scorekeeping console.
            </p>
          </div>
          <button
            type="button"
            disabled={actionBusy}
            onClick={handleStartMatch}
            className="comic-btn inline-flex shrink-0 items-center gap-2 bg-[#22C55E] px-6 py-3.5 text-base text-slate-900"
          >
            <Play className="h-5 w-5 stroke-[2.5]" />
            {actionBusy ? 'Starting...' : 'Start Match!'}
          </button>
        </section>
      )}

      {/* Operator Paused Banner */}
      {canOperateMatch && match.status === 'PAUSED' && (
        <section className="comic-card flex flex-col items-center justify-between gap-4 bg-[#FEF9C3] p-5 sm:flex-row">
          <div>
            <span className="comic-pill bg-[#FFD43B] px-3 py-0.5 text-xs text-slate-900">
              Match Paused
            </span>
            <h2 className="font-display mt-1.5 text-xl font-bold text-slate-900">
              Timer is frozen at {clock.formattedElapsed}
            </h2>
            <p className="text-sm font-bold text-slate-700">
              Resume the match to continue the clock and record events. If left paused for more than 1 hour, this match will automatically finish.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={actionBusy}
              onClick={handleResumeMatch}
              className="comic-btn inline-flex items-center gap-2 bg-[#22C55E] px-5 py-3 text-base text-slate-900"
            >
              <Play className="h-5 w-5 stroke-[2.5]" />
              {actionBusy ? 'Resuming...' : 'Resume Match'}
            </button>
            <button
              type="button"
              disabled={actionBusy}
              onClick={() => setFinishModalOpen(true)}
              className="comic-btn inline-flex items-center gap-1.5 bg-[#FF4D6D] px-4 py-3 text-sm text-white"
            >
              <Flag className="h-4 w-4 stroke-[2.5]" />
              Finish Match
            </button>
          </div>
        </section>
      )}

      {/* Live Arcade Scorekeeping Console */}
      {canOperateMatch && match.status === 'LIVE' && (
        <section className="comic-card space-y-5 bg-[#FFFDF2] p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-dashed border-slate-300 pb-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl border-[2.5px] border-slate-900 bg-[#FF8C1A] shadow-[3px_3px_0px_0px_#0f172a]">
                <Flame className="h-5 w-5 stroke-[2.5] text-slate-900" />
              </span>
              <div>
                <h2 className="font-display text-xl font-bold text-slate-900">
                  Live Scorekeeper Console
                </h2>
                <p className="text-xs font-bold text-slate-600">
                  Events automatically capture the exact live match minute ({clock.currentMinute}&apos;) and broadcast to all spectators.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <span className="comic-pill inline-flex items-center gap-1.5 bg-slate-900 px-3 py-1.5 text-xs text-[#FFD43B]">
                <Timer className="h-3.5 w-3.5 stroke-[2.5]" />
                Auto Min: {clock.currentMinute}&apos;
              </span>

              <button
                type="button"
                disabled={actionBusy}
                onClick={handlePauseMatch}
                className="comic-btn inline-flex items-center gap-1.5 bg-[#FFD43B] px-4 py-2 text-sm text-slate-900"
              >
                <PauseCircle className="h-4 w-4 stroke-[2.5]" />
                Pause
              </button>

              <button
                type="button"
                disabled={actionBusy}
                onClick={() => setFinishModalOpen(true)}
                className="comic-btn inline-flex items-center gap-1.5 bg-[#FF4D6D] px-4 py-2 text-sm text-white"
              >
                <Flag className="h-4 w-4 stroke-[2.5]" />
                Finish Match
              </button>
            </div>
          </div>

          {/* Home & Away Scoring Cards */}
          <div className="grid gap-5 md:grid-cols-2">
            {/* Home Scoring Panel */}
            <div className="comic-card-sm space-y-3 bg-[#F0FDF4] p-4">
              <div className="flex items-center gap-2.5">
                <TeamAvatar name={match.homeTeamName} seed={match.homeTeamId} size="sm" />
                <div>
                  <p className="font-display text-lg font-bold text-slate-900">
                    {match.homeTeamName}
                  </p>
                  <p className="text-[11px] font-extrabold uppercase text-slate-500">Home Scoring</p>
                </div>
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                <select
                  value={homeScorerId}
                  onChange={(e) => {
                    setHomeScorerId(e.target.value);
                    if (!e.target.value || e.target.value === homeAssistId) {
                      setHomeAssistId('');
                    }
                  }}
                  aria-label="Home scorer"
                  className="comic-input px-3 py-2 text-xs font-bold"
                >
                  <option value="">Scorer (optional)</option>
                  {homePlayers.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.shirtNumber != null ? `#${p.shirtNumber} ` : ''}
                      {p.name}
                    </option>
                  ))}
                </select>

                <select
                  value={homeAssistId}
                  disabled={!homeScorerId}
                  onChange={(e) => setHomeAssistId(e.target.value)}
                  aria-label="Home assist"
                  className="comic-input px-3 py-2 text-xs font-bold disabled:opacity-50"
                >
                  <option value="">Assist (optional)</option>
                  {homePlayers
                    .filter((p) => String(p.id) !== homeScorerId)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.shirtNumber != null ? `#${p.shirtNumber} ` : ''}
                        {p.name}
                      </option>
                    ))}
                </select>
              </div>

              <div className="flex flex-wrap gap-2.5 pt-1">
                {scoreButtons.map((btn) => (
                  <button
                    key={`home-${btn.pts}`}
                    type="button"
                    disabled={actionBusy}
                    onClick={() => handleScoreAction('HOME', btn.pts)}
                    className={`comic-btn flex-1 px-4 py-3.5 text-base sm:text-lg ${btn.color}`}
                  >
                    {btn.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Away Scoring Panel */}
            <div className="comic-card-sm space-y-3 bg-[#FFF7ED] p-4">
              <div className="flex items-center gap-2.5">
                <TeamAvatar name={match.awayTeamName} seed={match.awayTeamId} size="sm" />
                <div>
                  <p className="font-display text-lg font-bold text-slate-900">
                    {match.awayTeamName}
                  </p>
                  <p className="text-[11px] font-extrabold uppercase text-slate-500">Away Scoring</p>
                </div>
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                <select
                  value={awayScorerId}
                  onChange={(e) => {
                    setAwayScorerId(e.target.value);
                    if (!e.target.value || e.target.value === awayAssistId) {
                      setAwayAssistId('');
                    }
                  }}
                  aria-label="Away scorer"
                  className="comic-input px-3 py-2 text-xs font-bold"
                >
                  <option value="">Scorer (optional)</option>
                  {awayPlayers.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.shirtNumber != null ? `#${p.shirtNumber} ` : ''}
                      {p.name}
                    </option>
                  ))}
                </select>

                <select
                  value={awayAssistId}
                  disabled={!awayScorerId}
                  onChange={(e) => setAwayAssistId(e.target.value)}
                  aria-label="Away assist"
                  className="comic-input px-3 py-2 text-xs font-bold disabled:opacity-50"
                >
                  <option value="">Assist (optional)</option>
                  {awayPlayers
                    .filter((p) => String(p.id) !== awayScorerId)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.shirtNumber != null ? `#${p.shirtNumber} ` : ''}
                        {p.name}
                      </option>
                    ))}
                </select>
              </div>

              <div className="flex flex-wrap gap-2.5 pt-1">
                {scoreButtons.map((btn) => (
                  <button
                    key={`away-${btn.pts}`}
                    type="button"
                    disabled={actionBusy}
                    onClick={() => handleScoreAction('AWAY', btn.pts)}
                    className={`comic-btn flex-1 px-4 py-3.5 text-base sm:text-lg ${btn.color}`}
                  >
                    {btn.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Non-Scoring Match Events */}
          <div className="comic-card-sm bg-white p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <p className="font-display text-sm font-bold uppercase tracking-wider text-slate-700">
                Match Flow & Fouls
              </p>
              <div className="flex flex-wrap items-center gap-1.5 text-xs font-extrabold">
                <span className="text-slate-500">Team tag:</span>
                {(['NONE', 'HOME', 'AWAY'] as const).map((side) => (
                  <button
                    key={side}
                    type="button"
                    onClick={() => setMiscTeamSide(side)}
                    className={`comic-pill px-2.5 py-0.5 text-xs cursor-pointer ${
                      miscTeamSide === side
                        ? 'bg-[#FFD43B] text-slate-900'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {side === 'NONE'
                      ? 'General'
                      : side === 'HOME'
                        ? match.homeTeamName
                        : match.awayTeamName}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => handleMiscEvent('FOUL')}
                className="comic-btn inline-flex items-center justify-center gap-1.5 bg-[#FFE4E6] px-3 py-2.5 text-xs sm:text-sm text-slate-900 hover:bg-[#FF4D6D] hover:text-white"
              >
                <AlertOctagon className="h-4 w-4 stroke-[2.5]" />
                Foul
              </button>
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => handleMiscEvent('TIMEOUT')}
                className="comic-btn inline-flex items-center justify-center gap-1.5 bg-[#FEF9C3] px-3 py-2.5 text-xs sm:text-sm text-slate-900"
              >
                <PauseCircle className="h-4 w-4 stroke-[2.5]" />
                Timeout
              </button>
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => handleMiscEvent('PERIOD_START')}
                className="comic-btn inline-flex items-center justify-center gap-1.5 bg-[#BAE6FD] px-3 py-2.5 text-xs sm:text-sm text-slate-900"
              >
                <Play className="h-4 w-4 stroke-[2.5]" />
                Period Start
              </button>
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => handleMiscEvent('PERIOD_END')}
                className="comic-btn inline-flex items-center justify-center gap-1.5 bg-[#E9D5FF] px-3 py-2.5 text-xs sm:text-sm text-slate-900"
              >
                <Flag className="h-4 w-4 stroke-[2.5]" />
                Period End
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Play-by-Play Timeline */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl border-[2.5px] border-slate-900 bg-[#38BDF8] shadow-[3px_3px_0px_0px_#0f172a]">
              <Megaphone className="h-5 w-5 stroke-[2.5] text-slate-900" />
            </span>
            <div>
              <h2 className="font-display text-2xl font-bold text-slate-900">
                Live Play-by-Play
              </h2>
              <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                Newest moments first
              </p>
            </div>
          </div>
          <span className="comic-pill bg-white px-3 py-1 text-xs text-slate-900">
            {events.length} {events.length === 1 ? 'Event' : 'Events'}
          </span>
        </div>

        {events.length === 0 ? (
          <EmptyStickerCard
            icon={<Megaphone className="h-7 w-7 stroke-[2.5] text-slate-900" />}
            title="Waiting for the first highlight!"
            description="Goals, points, fouls, timeouts, and period markers will pop in here live as soon as the action starts."
          />
        ) : (
          <div className="space-y-3">
            {events.map((ev) => {
              const badge = getEventBadgeStyle(ev.eventType);
              return (
                <div
                  key={ev.id}
                  className="animate-pop-in comic-card-sm flex flex-wrap items-center justify-between gap-3 bg-white px-4 py-3.5"
                >
                  <div className="flex items-center gap-3">
                    <span className="font-display flex h-11 min-w-[3rem] items-center justify-center rounded-xl border-2 border-slate-900 bg-[#FFFBF0] px-2 text-base font-bold text-slate-900 shadow-[2px_2px_0px_0px_#0f172a]">
                      {ev.matchMinute != null ? `${ev.matchMinute}'` : '•'}
                    </span>

                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`comic-pill px-2.5 py-0.5 text-xs ${badge.bg}`}>
                          {badge.label}
                        </span>
                        {ev.pointsAdded > 0 && (
                          <span className="comic-pill bg-[#FFD43B] px-2.5 py-0.5 text-xs text-slate-900">
                            +{ev.pointsAdded}
                          </span>
                        )}
                        {ev.teamName && (
                          <span className="font-display text-base font-bold text-slate-900">
                            {ev.teamName}
                          </span>
                        )}
                      </div>

                      {(ev.scorerPlayerName || ev.assistPlayerName) && (
                        <p className="mt-1 text-xs font-bold text-slate-600">
                          {ev.scorerPlayerName && (
                            <span>
                              Scorer: <strong className="text-slate-900">{ev.scorerPlayerName}</strong>
                            </span>
                          )}
                          {ev.scorerPlayerName && ev.assistPlayerName && ' • '}
                          {ev.assistPlayerName && (
                            <span>
                              Assist: <strong className="text-slate-900">{ev.assistPlayerName}</strong>
                            </span>
                          )}
                        </p>
                      )}
                    </div>
                  </div>

                  <span className="text-xs font-extrabold text-slate-400">
                    {formatShortTime(ev.createdAt)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Match Settings Modal (Creator Only) */}
      <ComicModal
        open={settingsOpen}
        title="Update Match Settings"
        onClose={() => setSettingsOpen(false)}
        accentClass="bg-[#BAE6FD]"
      >
        <form onSubmit={handleSaveSettings} className="space-y-4">
          <p className="text-xs font-bold text-slate-600">
            Leave a field blank to keep its current value unchanged.
          </p>

          <div>
            <label className="mb-1.5 block text-sm font-extrabold text-slate-900">
              Assign Scorekeeper Username
            </label>
            <input
              type="text"
              value={editScorekeeperUsername}
              onChange={(e) => setEditScorekeeperUsername(e.target.value)}
              placeholder={
                match.scorekeeperUsername
                  ? `Current: ${match.scorekeeperUsername}`
                  : 'Enter username (e.g. ref_alex)'
              }
              className="comic-input w-full px-3.5 py-2.5 text-sm font-bold"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-extrabold text-slate-900">
              Kickoff Date & Time
            </label>
            <input
              type="datetime-local"
              value={editScheduledAt}
              onChange={(e) => setEditScheduledAt(e.target.value)}
              className="comic-input w-full px-3.5 py-2.5 text-sm font-bold"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setSettingsOpen(false)}
              className="comic-btn bg-white px-4 py-2 text-sm text-slate-900"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingSettings}
              className="comic-btn bg-[#22C55E] px-5 py-2 text-sm text-slate-900"
            >
              {savingSettings ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        </form>
      </ComicModal>

      {/* Finish Match Confirmation Modal */}
      <ComicModal
        open={finishModalOpen}
        title="Finish Match?"
        onClose={() => setFinishModalOpen(false)}
        accentClass="bg-[#FFE4E6]"
      >
        <div className="space-y-4">
          <div className="comic-card-sm bg-[#FFFBF0] p-4 text-center">
            <p className="font-display text-lg font-bold text-slate-900">
              {match.homeTeamName} {match.homeScore} — {match.awayScore} {match.awayTeamName}
            </p>
          </div>
          <p className="text-sm font-bold text-slate-700">
            {match.competitionId
              ? 'Finishing this match will lock the final score and automatically recalculate and broadcast the updated league standings!'
              : 'Finishing this casual match will lock the final score permanently.'}
          </p>
          <div className="flex justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setFinishModalOpen(false)}
              className="comic-btn bg-white px-4 py-2 text-sm text-slate-900"
            >
              Keep Playing
            </button>
            <button
              type="button"
              disabled={actionBusy}
              onClick={handleFinishMatch}
              className="comic-btn bg-[#FF4D6D] px-5 py-2 text-sm text-white"
            >
              {actionBusy ? 'Finishing...' : 'Blow Final Whistle!'}
            </button>
          </div>
        </div>
      </ComicModal>
      {/* Delete Match Confirmation Modal */}
      <ComicModal
        open={deleteMatchModalOpen}
        title="Delete Match?"
        onClose={() => setDeleteMatchModalOpen(false)}
        accentClass="bg-[#FFE4E6]"
      >
        <div className="space-y-4">
          <div className="comic-card-sm bg-[#FFFBF0] p-4 text-center">
            <p className="font-display text-lg font-bold text-slate-900">
              {match.homeTeamName} {match.homeScore} — {match.awayScore} {match.awayTeamName}
            </p>
          </div>
          <p className="text-sm font-bold text-slate-700">
            Permanently remove this match and its play-by-play events? This action cannot be undone.
          </p>
          <div className="flex justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setDeleteMatchModalOpen(false)}
              className="comic-btn bg-white px-4 py-2 text-sm text-slate-900"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={deletingMatch}
              onClick={handleDeleteMatch}
              className="comic-btn bg-[#FF4D6D] px-5 py-2 text-sm text-white"
            >
              {deletingMatch ? 'Deleting...' : 'Yes, Delete Match'}
            </button>
          </div>
        </div>
      </ComicModal>
    </div>
  );
}
