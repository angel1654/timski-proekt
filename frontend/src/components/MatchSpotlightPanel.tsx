import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  Calendar,
  Megaphone,
  Sparkles,
  Timer,
  Trash2,
  Trophy,
  UserCheck,
} from 'lucide-react';
import { matchEventsApi } from '../api/endpoints';
import { useStompSubscription } from '../hooks/useStompSubscription';
import { useMatchClock } from '../hooks/useMatchClock';
import { formatDateTime, formatShortTime } from '../lib/formatters';
import type {
  EventType,
  MatchEventResponse,
  MatchResponse,
  MatchUpdateMessage,
} from '../types/api';
import {
  MatchStatusBadge,
  SportSticker,
  TeamAvatar,
  WsStatusBadge,
} from './SportBadges';

interface MatchSpotlightPanelProps {
  match: MatchResponse;
  onLiveMatchUpdate?: (updated: MatchResponse) => void;
  canDelete?: boolean;
  onDeleteRequest?: () => void;
}

function getEventPillStyle(eventType: EventType): { bg: string; label: string } {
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

export function MatchSpotlightPanel({
  match: initialMatch,
  onLiveMatchUpdate,
  canDelete = false,
  onDeleteRequest,
}: MatchSpotlightPanelProps) {
  const [match, setMatch] = useState<MatchResponse>(initialMatch);
  const [events, setEvents] = useState<MatchEventResponse[]>([]);
  const [loadingEvents, setLoadingEvents] = useState(true);

  useEffect(() => {
    setMatch(initialMatch);
  }, [initialMatch]);

  useEffect(() => {
    let active = true;
    setLoadingEvents(true);
    setEvents([]);

    matchEventsApi
      .getByMatchId(initialMatch.id)
      .then((data) => {
        if (active) setEvents(data);
      })
      .catch(() => {
        if (active) setEvents([]);
      })
      .finally(() => {
        if (active) setLoadingEvents(false);
      });

    return () => {
      active = false;
    };
  }, [initialMatch.id]);

  const handleWsMessage = useCallback(
    (msg: MatchUpdateMessage) => {
      setMatch(msg.match);
      onLiveMatchUpdate?.(msg.match);
      if (msg.event) {
        const incoming = msg.event;
        setEvents((prev) =>
          prev.some((e) => e.id === incoming.id) ? prev : [incoming, ...prev]
        );
      }
    },
    [onLiveMatchUpdate]
  );

  const wsStatus = useStompSubscription<MatchUpdateMessage>(
    `/topic/matches/${match.id}`,
    handleWsMessage,
    true
  );

  const clock = useMatchClock(match);
  const isLive = match.status === 'LIVE';
  const isPaused = match.status === 'PAUSED';

  const heroGradient = isLive
    ? 'from-[#FFE4E6] via-[#FFFBF0] to-[#FEF08A]'
    : isPaused
      ? 'from-[#FEF9C3] via-[#FFFBF0] to-[#FFEDD5]'
      : match.status === 'SCHEDULED'
        ? 'from-[#BAE6FD] via-[#F0F9FF] to-[#FFFBF0]'
        : 'from-[#DCFCE7] via-white to-[#FFFBF0]';

  const recentEvents = events.slice(0, 5);

  return (
    <div
      key={match.id}
      className="animate-pop-in comic-card flex h-full flex-col overflow-hidden bg-white"
    >
      {/* Arcade Stadium Header */}
      <div
        className={`border-b-[3px] border-slate-900 bg-gradient-to-br p-5 sm:p-6 ${heroGradient}`}
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <SportSticker sport={match.sportType} size="md" />
            <MatchStatusBadge status={match.status} />
          </div>
          <WsStatusBadge status={wsStatus} />
        </div>

        {/* Scoreboard Faceoff */}
        <div className="my-4 grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-4">
          <div className="flex flex-col items-center gap-2 text-center">
            <TeamAvatar name={match.homeTeamName} seed={match.homeTeamId} size="lg" />
            <div className="min-w-0 max-w-full">
              <h3 className="font-display truncate text-lg font-bold text-slate-900 sm:text-xl">
                {match.homeTeamName}
              </h3>
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                Home
              </span>
            </div>
          </div>

          <div className="flex flex-col items-center gap-2">
            <div className="flex items-center gap-2">
              <span
                className={`font-display flex h-16 min-w-[3.75rem] items-center justify-center rounded-2xl border-[3px] border-slate-900 px-3 text-4xl font-bold shadow-[4px_4px_0px_0px_#0f172a] sm:h-20 sm:min-w-[4.5rem] sm:text-5xl ${
                  isLive ? 'bg-[#FFD43B] text-slate-900' : 'bg-white text-slate-900'
                }`}
              >
                {match.homeScore}
              </span>
              <span className="font-display text-2xl font-bold text-slate-400">:</span>
              <span
                className={`font-display flex h-16 min-w-[3.75rem] items-center justify-center rounded-2xl border-[3px] border-slate-900 px-3 text-4xl font-bold shadow-[4px_4px_0px_0px_#0f172a] sm:h-20 sm:min-w-[4.5rem] sm:text-5xl ${
                  isLive ? 'bg-[#FFD43B] text-slate-900' : 'bg-white text-slate-900'
                }`}
              >
                {match.awayScore}
              </span>
            </div>

            {/* Compact Dark Arcade Clock Strip */}
            <div className="flex items-center gap-2 rounded-xl border-2 border-slate-900 bg-slate-900 px-3 py-1 text-xs font-bold text-white shadow-[2px_2px_0px_0px_#0f172a]">
              <Timer
                className={`h-3.5 w-3.5 stroke-[2.5] ${
                  isLive
                    ? 'animate-pulse text-[#FF4D6D]'
                    : isPaused
                      ? 'text-[#FFD43B]'
                      : 'text-[#38BDF8]'
                }`}
              />
              <span className="font-display text-sm tracking-wider text-[#FFD43B]">
                {match.status === 'SCHEDULED' ? '00:00' : clock.formattedElapsed}
              </span>
              <span className="text-[10px] font-extrabold uppercase text-slate-300">
                / {match.durationMinutes}m
              </span>
            </div>
          </div>

          <div className="flex flex-col items-center gap-2 text-center">
            <TeamAvatar name={match.awayTeamName} seed={match.awayTeamId} size="lg" />
            <div className="min-w-0 max-w-full">
              <h3 className="font-display truncate text-lg font-bold text-slate-900 sm:text-xl">
                {match.awayTeamName}
              </h3>
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                Away
              </span>
            </div>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mx-auto mt-2 h-2.5 max-w-md overflow-hidden rounded-full border-2 border-slate-900 bg-white">
          <div
            className={`h-full transition-all duration-500 ${
              isPaused
                ? 'bg-[#FFD43B]'
                : clock.isOvertime
                  ? 'bg-[#FF4D6D]'
                  : 'bg-[#22C55E]'
            }`}
            style={{ width: `${match.status === 'SCHEDULED' ? 0 : clock.progressPercent}%` }}
          />
        </div>

        {/* Metadata Pills */}
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs font-extrabold text-slate-800">
          {match.competitionName ? (
            <span className="inline-flex items-center gap-1 rounded-full border-2 border-slate-900 bg-[#FEF9C3] px-3 py-0.5">
              <Trophy className="h-3.5 w-3.5 stroke-[2.5] text-[#CA8A04]" />
              {match.competitionName}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full border-2 border-slate-900 bg-[#F3E8FF] px-3 py-0.5">
              <Sparkles className="h-3.5 w-3.5 stroke-[2.5]" />
              Casual Match
            </span>
          )}
          <span className="inline-flex items-center gap-1 rounded-full border-2 border-slate-900 bg-white px-3 py-0.5">
            <Calendar className="h-3.5 w-3.5 stroke-[2.5]" />
            {formatDateTime(match.scheduledAt)}
          </span>
          {match.scorekeeperUsername && (
            <span className="inline-flex items-center gap-1 rounded-full border-2 border-slate-900 bg-white px-3 py-0.5">
              <UserCheck className="h-3.5 w-3.5 stroke-[2.5]" />
              @{match.scorekeeperUsername}
            </span>
          )}
        </div>
      </div>

      {/* Live Play-by-Play Highlights Preview */}
      <div className="flex flex-1 flex-col justify-between p-5">
        <div>
          <div className="mb-3 flex items-center justify-between gap-2">
            <h4 className="font-display inline-flex items-center gap-2 text-base font-bold text-slate-900">
              <span className="flex h-7 w-7 items-center justify-center rounded-xl border-2 border-slate-900 bg-[#38BDF8]">
                <Megaphone className="h-3.5 w-3.5 stroke-[2.5] text-slate-900" />
              </span>
              Latest Moments
            </h4>
            <span className="text-xs font-extrabold text-slate-500">
              {events.length} total {events.length === 1 ? 'event' : 'events'}
            </span>
          </div>

          {loadingEvents ? (
            <div className="space-y-2 py-4">
              <div className="h-10 animate-pulse rounded-xl border-2 border-slate-200 bg-slate-100" />
              <div className="h-10 animate-pulse rounded-xl border-2 border-slate-200 bg-slate-100" />
            </div>
          ) : recentEvents.length === 0 ? (
            <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-[#FFFDF7] px-4 py-6 text-center">
              <p className="font-display text-sm font-bold text-slate-700">
                No match events recorded yet
              </p>
              <p className="mt-0.5 text-xs font-bold text-slate-500">
                {match.status === 'SCHEDULED'
                  ? 'Kickoff hasn’t happened yet — open the match page to follow live!'
                  : 'Goals, points, fouls, and timeouts will appear here automatically.'}
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {recentEvents.map((ev) => {
                const pill = getEventPillStyle(ev.eventType);
                return (
                  <div
                    key={ev.id}
                    className="flex items-center justify-between gap-2 rounded-xl border-2 border-slate-900 bg-[#FFFDF7] px-3 py-2 shadow-[2px_2px_0px_0px_#0f172a]"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="font-display flex h-7 min-w-[2.25rem] shrink-0 items-center justify-center rounded-lg border-2 border-slate-900 bg-white px-1 text-xs font-bold text-slate-900">
                        {ev.matchMinute != null ? `${ev.matchMinute}'` : '•'}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded-full border-[1.5px] border-slate-900 px-2 py-0.5 font-display text-[10px] font-bold ${pill.bg}`}
                          >
                            {pill.label}
                          </span>
                          {ev.pointsAdded > 0 && (
                            <span className="rounded-full border-[1.5px] border-slate-900 bg-[#FFD43B] px-1.5 py-0.5 font-display text-[10px] font-bold text-slate-900">
                              +{ev.pointsAdded}
                            </span>
                          )}
                          {ev.teamName && (
                            <span className="font-display truncate text-xs font-bold text-slate-900">
                              {ev.teamName}
                            </span>
                          )}
                        </div>
                        {(ev.scorerPlayerName || ev.assistPlayerName) && (
                          <p className="truncate text-[11px] font-bold text-slate-600">
                            {ev.scorerPlayerName}
                            {ev.scorerPlayerName && ev.assistPlayerName ? ' • Ast: ' : ''}
                            {ev.assistPlayerName}
                          </p>
                        )}
                      </div>
                    </div>
                    <span className="shrink-0 text-[11px] font-extrabold text-slate-400">
                      {formatShortTime(ev.createdAt)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="mt-5 flex flex-wrap gap-2.5 border-t-2 border-dashed border-slate-200 pt-4">
          <Link
            to={`/matches/${match.id}`}
            className="comic-btn inline-flex flex-1 items-center justify-center gap-1.5 bg-[#22C55E] px-4 py-2.5 text-sm text-slate-900"
          >
            <span>Open Full Match &amp; Scoreboard</span>
            <ArrowUpRight className="h-4 w-4 stroke-[2.5]" />
          </Link>
          {match.competitionId && (
            <Link
              to={`/competitions/${match.competitionId}`}
              className="comic-btn inline-flex items-center justify-center gap-1.5 bg-[#FFD43B] px-4 py-2.5 text-sm text-slate-900"
            >
              <Trophy className="h-4 w-4 stroke-[2.5]" />
              League Table
            </Link>
          )}
          {canDelete && onDeleteRequest && (
            <button
              type="button"
              onClick={onDeleteRequest}
              className="comic-btn inline-flex items-center justify-center gap-1.5 bg-[#FFE4E6] px-4 py-2.5 text-sm text-slate-900 hover:bg-[#FF4D6D] hover:text-white"
            >
              <Trash2 className="h-4 w-4 stroke-[2.5]" />
              Delete
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
