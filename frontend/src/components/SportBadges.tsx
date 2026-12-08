import {
  CheckCircle2,
  Clock,
  Globe,
  Lock,
  PauseCircle,
  Sparkles,
  Trophy,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type {
  CompetitionStatus,
  CompetitionVisibility,
  MatchStatus,
  SportType,
} from '../types/api';
import type { StompConnectionStatus } from '../hooks/useStompSubscription';
import { getInitials, getTeamAvatarClass } from '../lib/formatters';

function SportIcon({ sport, className = 'h-4 w-4' }: { sport: SportType; className?: string }) {
  if (sport === 'FUTSAL') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.3">
        <circle cx="12" cy="12" r="9.5" fill="white" />
        <polygon points="12,7 16,10 14.5,15 9.5,15 8,10" fill="currentColor" />
        <path d="M12 2.5V7M20.5 9L16 10M17.5 19.5L14.5 15M6.5 19.5L9.5 15M3.5 9L8 10" />
      </svg>
    );
  }
  if (sport === 'BASKETBALL') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.3">
        <circle cx="12" cy="12" r="9.5" fill="#FF8C1A" />
        <path d="M2.5 12h19M12 2.5v19M5.3 5.3c3.5 3.5 3.5 9.9 0 13.4M18.7 5.3c-3.5 3.5-3.5 9.9 0 13.4" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.3">
      <circle cx="12" cy="12" r="9.5" fill="#38BDF8" />
      <path d="M7 7l10 10M17 7L7 17" />
      <circle cx="12" cy="12" r="3" fill="white" />
    </svg>
  );
}

const SPORT_META: Record<SportType, { label: string; badgeClass: string }> = {
  FUTSAL: { label: 'Futsal', badgeClass: 'bg-[#34D399] text-slate-900' },
  BASKETBALL: { label: 'Basketball', badgeClass: 'bg-[#FF8C1A] text-slate-900' },
  HANDBALL: { label: 'Handball', badgeClass: 'bg-[#38BDF8] text-slate-900' },
};

export function SportSticker({
  sport,
  size = 'sm',
}: {
  sport: SportType;
  size?: 'sm' | 'md';
}) {
  const meta = SPORT_META[sport];
  const padding = size === 'md' ? 'px-3.5 py-1.5 text-sm gap-2' : 'px-2.5 py-1 text-xs gap-1.5';
  return (
    <span className={`comic-pill inline-flex items-center ${padding} ${meta.badgeClass}`}>
      <SportIcon sport={sport} className={size === 'md' ? 'h-4 w-4' : 'h-3.5 w-3.5'} />
      <span>{meta.label}</span>
    </span>
  );
}

export function MatchStatusBadge({ status }: { status: MatchStatus }) {
  if (status === 'LIVE') {
    return (
      <span className="comic-pill inline-flex items-center gap-1.5 bg-[#FF4D6D] px-3 py-1 text-xs uppercase tracking-wide text-white">
        <span className="relative flex h-2.5 w-2.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-80" />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-white" />
        </span>
        LIVE
      </span>
    );
  }
  if (status === 'PAUSED') {
    return (
      <span className="comic-pill inline-flex items-center gap-1.5 bg-[#FFD43B] px-3 py-1 text-xs uppercase tracking-wide text-slate-900">
        <PauseCircle className="h-3.5 w-3.5 stroke-[2.5]" />
        PAUSED
      </span>
    );
  }
  if (status === 'SCHEDULED') {
    return (
      <span className="comic-pill inline-flex items-center gap-1.5 bg-[#BAE6FD] px-3 py-1 text-xs text-slate-900">
        <Clock className="h-3.5 w-3.5 stroke-[2.5]" />
        SCHEDULED
      </span>
    );
  }
  return (
    <span className="comic-pill inline-flex items-center gap-1.5 bg-slate-200 px-3 py-1 text-xs text-slate-900">
      <CheckCircle2 className="h-3.5 w-3.5 stroke-[2.5]" />
      FINISHED
    </span>
  );
}

export function CompetitionStatusBadge({ status }: { status: CompetitionStatus }) {
  if (status === 'DRAFT') {
    return (
      <span className="comic-pill inline-flex items-center gap-1 bg-[#FFD43B] px-3 py-1 text-xs text-slate-900">
        <Sparkles className="h-3.5 w-3.5 stroke-[2.5]" />
        DRAFT
      </span>
    );
  }
  if (status === 'ACTIVE') {
    return (
      <span className="comic-pill inline-flex items-center gap-1 bg-[#22C55E] px-3 py-1 text-xs text-slate-900">
        <span className="h-2 w-2 rounded-full bg-slate-900 animate-pulse" />
        ACTIVE
      </span>
    );
  }
  return (
    <span className="comic-pill inline-flex items-center gap-1 bg-[#C084FC] px-3 py-1 text-xs text-slate-900">
      <Trophy className="h-3.5 w-3.5 stroke-[2.5]" />
      COMPLETED
    </span>
  );
}

export function VisibilityBadge({ visibility }: { visibility: CompetitionVisibility }) {
  if (visibility === 'PRIVATE') {
    return (
      <span className="comic-pill inline-flex items-center gap-1 bg-[#E9D5FF] px-2.5 py-1 text-xs text-slate-900">
        <Lock className="h-3 w-3 stroke-[2.5]" />
        PRIVATE
      </span>
    );
  }
  return (
    <span className="comic-pill inline-flex items-center gap-1 bg-[#FEF9C3] px-2.5 py-1 text-xs text-slate-900">
      <Globe className="h-3 w-3 stroke-[2.5]" />
      PUBLIC
    </span>
  );
}

export function WsStatusBadge({ status }: { status: StompConnectionStatus }) {
  if (status === 'connected') {
    return (
      <span className="comic-pill inline-flex items-center gap-1.5 bg-[#DCFCE7] px-3 py-1 text-xs text-slate-900">
        <Wifi className="h-3.5 w-3.5 stroke-[2.5] text-[#16A34A]" />
        Live Sync
      </span>
    );
  }
  if (status === 'connecting') {
    return (
      <span className="comic-pill inline-flex items-center gap-1.5 bg-[#FEF3C7] px-3 py-1 text-xs text-slate-900">
        <Wifi className="h-3.5 w-3.5 stroke-[2.5] animate-pulse text-[#D97706]" />
        Connecting...
      </span>
    );
  }
  return (
    <span className="comic-pill inline-flex items-center gap-1.5 bg-slate-100 px-3 py-1 text-xs text-slate-700">
      <WifiOff className="h-3.5 w-3.5 stroke-[2.5]" />
      Offline
    </span>
  );
}

export function TeamAvatar({
  name,
  seed,
  size = 'md',
}: {
  name: string;
  seed?: string | number;
  size?: 'sm' | 'md' | 'lg';
}) {
  const dims =
    size === 'lg'
      ? 'h-16 w-16 text-2xl rounded-2xl border-[3px] shadow-[4px_4px_0px_0px_#0f172a]'
      : size === 'sm'
        ? 'h-9 w-9 text-xs rounded-xl border-2 shadow-[2px_2px_0px_0px_#0f172a]'
        : 'h-11 w-11 text-sm rounded-xl border-[2.5px] shadow-[3px_3px_0px_0px_#0f172a]';

  return (
    <div
      className={`font-display flex shrink-0 items-center justify-center border-slate-900 font-bold ${dims} ${getTeamAvatarClass(
        seed ?? name
      )}`}
    >
      {getInitials(name)}
    </div>
  );
}
