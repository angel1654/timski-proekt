import { Link } from 'react-router-dom';
import { Calendar, Sparkles, Timer, Trophy, UserCheck } from 'lucide-react';
import type { MatchResponse } from '../types/api';
import { formatDateTime } from '../lib/formatters';
import { useMatchClock } from '../hooks/useMatchClock';
import { MatchStatusBadge, SportSticker, TeamAvatar } from './SportBadges';

interface MatchCardProps {
  match: MatchResponse;
  accessCode?: string | null;
  highlightLive?: boolean;
}

export function MatchCard({ match, accessCode, highlightLive = false }: MatchCardProps) {
  const matchUrl =
    accessCode && accessCode.trim()
      ? `/matches/${match.id}?code=${encodeURIComponent(accessCode.trim())}`
      : `/matches/${match.id}`;

  const isLive = match.status === 'LIVE';
  const isPaused = match.status === 'PAUSED';
  const clock = useMatchClock(match);
  const cardBg =
    highlightLive && isLive
      ? 'bg-gradient-to-br from-[#FFF1F2] via-white to-[#FEF9C3]'
      : isPaused
        ? 'bg-gradient-to-br from-[#FEF9C3] via-white to-[#FFFBF0]'
        : 'bg-white';

  return (
    <Link
      to={matchUrl}
      className={`group block rounded-3xl border-[3px] border-slate-900 p-4 shadow-[5px_5px_0px_0px_#0f172a] transition-all duration-150 hover:-translate-y-1 hover:shadow-[6px_7px_0px_0px_#0f172a] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none ${cardBg}`}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <SportSticker sport={match.sportType} />
          <MatchStatusBadge status={match.status} />
          {(isLive || isPaused) && (
            <span className="comic-pill inline-flex items-center gap-1 bg-slate-900 px-2.5 py-1 text-xs text-[#FFD43B]">
              <Timer className="h-3 w-3 stroke-[2.5]" />
              {clock.formattedElapsed} / {match.durationMinutes}m
            </span>
          )}
        </div>
        {match.competitionName ? (
          <span className="inline-flex items-center gap-1 rounded-full border-2 border-slate-900 bg-[#FEF9C3] px-2.5 py-0.5 text-xs font-extrabold text-slate-900">
            <Trophy className="h-3 w-3 stroke-[2.5]" />
            <span className="max-w-[140px] truncate">{match.competitionName}</span>
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 rounded-full border-2 border-slate-900 bg-[#F3E8FF] px-2.5 py-0.5 text-xs font-extrabold text-slate-900">
            <Sparkles className="h-3 w-3 stroke-[2.5]" />
            Casual Match
          </span>
        )}
      </div>

      <div className="my-3 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <TeamAvatar name={match.homeTeamName} seed={match.homeTeamId} size="md" />
          <div className="min-w-0">
            <p className="font-display truncate text-base font-bold text-slate-900 group-hover:text-[#D946EF] transition-colors">
              {match.homeTeamName}
            </p>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Home</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <span
            className={`font-display flex h-12 min-w-[2.75rem] items-center justify-center rounded-xl border-[2.5px] border-slate-900 px-2 text-2xl font-bold shadow-[2px_2px_0px_0px_#0f172a] ${
              isLive ? 'bg-[#FFD43B] text-slate-900' : 'bg-[#FFFBF0] text-slate-900'
            }`}
          >
            {match.homeScore}
          </span>
          <span className="font-display text-lg font-bold text-slate-400">:</span>
          <span
            className={`font-display flex h-12 min-w-[2.75rem] items-center justify-center rounded-xl border-[2.5px] border-slate-900 px-2 text-2xl font-bold shadow-[2px_2px_0px_0px_#0f172a] ${
              isLive ? 'bg-[#FFD43B] text-slate-900' : 'bg-[#FFFBF0] text-slate-900'
            }`}
          >
            {match.awayScore}
          </span>
        </div>

        <div className="flex items-center justify-end gap-2.5 min-w-0">
          <div className="min-w-0 text-right">
            <p className="font-display truncate text-base font-bold text-slate-900 group-hover:text-[#D946EF] transition-colors">
              {match.awayTeamName}
            </p>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Away</p>
          </div>
          <TeamAvatar name={match.awayTeamName} seed={match.awayTeamId} size="md" />
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t-2 border-dashed border-slate-200 pt-2.5 text-xs font-bold text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <Calendar className="h-3.5 w-3.5 stroke-[2.5] text-slate-800" />
          {formatDateTime(match.scheduledAt)}
        </span>
        {match.scorekeeperUsername && (
          <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-extrabold text-slate-700">
            <UserCheck className="h-3 w-3 stroke-[2.5]" />
            {match.scorekeeperUsername}
          </span>
        )}
      </div>
    </Link>
  );
}
