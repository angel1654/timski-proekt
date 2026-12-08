import { Calendar, ChevronRight, Timer, Trophy } from 'lucide-react';
import type { MatchResponse } from '../types/api';
import { formatDateTime } from '../lib/formatters';
import { useMatchClock } from '../hooks/useMatchClock';
import { MatchStatusBadge, SportSticker, TeamAvatar } from './SportBadges';

interface MatchFeedRowProps {
  match: MatchResponse;
  selected: boolean;
  onSelect: () => void;
}

export function MatchFeedRow({ match, selected, onSelect }: MatchFeedRowProps) {
  const clock = useMatchClock(match);
  const isLive = match.status === 'LIVE';
  const isPaused = match.status === 'PAUSED';

  const containerStyle = selected
    ? isLive
      ? 'bg-gradient-to-r from-[#FFE4E6] via-[#FFF1F2] to-[#FEF08A] shadow-[4px_4px_0px_0px_#0f172a] -translate-y-0.5'
      : 'bg-gradient-to-r from-[#FEF08A] via-[#FEF9C3] to-[#FFFDF0] shadow-[4px_4px_0px_0px_#0f172a] -translate-y-0.5'
    : 'bg-white hover:bg-[#FFFDF5] shadow-[2px_2px_0px_0px_#0f172a] hover:-translate-y-0.5 hover:shadow-[4px_4px_0px_0px_#0f172a]';

  return (
    <button
      type="button"
      onClick={onSelect}
      className={`group w-full cursor-pointer rounded-2xl border-[2.5px] border-slate-900 p-3 text-left transition-all duration-150 ${containerStyle}`}
    >
      {/* Top badges strip */}
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <SportSticker sport={match.sportType} size="sm" />
          <MatchStatusBadge status={match.status} />
          {(isLive || isPaused) && (
            <span className="inline-flex items-center gap-1 rounded-full border-2 border-slate-900 bg-slate-900 px-2 py-0.5 font-display text-[11px] font-bold text-[#FFD43B]">
              <Timer className="h-3 w-3 stroke-[2.5]" />
              {clock.formattedElapsed}
            </span>
          )}
        </div>

        <span
          className={`flex h-6 w-6 items-center justify-center rounded-full border-2 border-slate-900 transition-transform ${
            selected
              ? 'bg-slate-900 text-[#FFD43B] translate-x-0.5'
              : 'bg-white text-slate-900 group-hover:translate-x-0.5'
          }`}
        >
          <ChevronRight className="h-3.5 w-3.5 stroke-[3]" />
        </span>
      </div>

      {/* Compact Home vs Away rows with score tiles */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <TeamAvatar name={match.homeTeamName} seed={match.homeTeamId} size="sm" />
            <span className="font-display truncate text-sm font-bold text-slate-900">
              {match.homeTeamName}
            </span>
          </div>
          <span
            className={`font-display flex h-7 min-w-[2rem] shrink-0 items-center justify-center rounded-lg border-2 border-slate-900 px-1.5 text-sm font-bold ${
              isLive ? 'bg-[#FFD43B] text-slate-900' : 'bg-[#FFFBF0] text-slate-900'
            }`}
          >
            {match.homeScore}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <TeamAvatar name={match.awayTeamName} seed={match.awayTeamId} size="sm" />
            <span className="font-display truncate text-sm font-bold text-slate-900">
              {match.awayTeamName}
            </span>
          </div>
          <span
            className={`font-display flex h-7 min-w-[2rem] shrink-0 items-center justify-center rounded-lg border-2 border-slate-900 px-1.5 text-sm font-bold ${
              isLive ? 'bg-[#FFD43B] text-slate-900' : 'bg-[#FFFBF0] text-slate-900'
            }`}
          >
            {match.awayScore}
          </span>
        </div>
      </div>

      {/* Compact Footer */}
      <div className="mt-2.5 flex items-center justify-between gap-2 border-t-2 border-dashed border-slate-900/15 pt-2 text-[11px] font-extrabold text-slate-600">
        <span className="inline-flex min-w-0 items-center gap-1 truncate">
          <Trophy className="h-3 w-3 shrink-0 stroke-[2.5] text-[#CA8A04]" />
          <span className="truncate">{match.competitionName || 'Casual Match'}</span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-1">
          <Calendar className="h-3 w-3 stroke-[2.5]" />
          {formatDateTime(match.scheduledAt)}
        </span>
      </div>
    </button>
  );
}
