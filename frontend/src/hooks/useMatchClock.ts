import { useEffect, useState } from 'react';
import type { MatchResponse } from '../types/api';

export interface MatchClockState {
  elapsedSeconds: number;
  totalSeconds: number;
  remainingSeconds: number;
  currentMinute: number;
  isOvertime: boolean;
  progressPercent: number;
  formattedElapsed: string;
  formattedRemaining: string;
  pauseAutoFinishMinutesLeft: number | null;
}

// Preserves the exact client timestamp when a given server match snapshot was first observed,
// so remounting cards/spotlights or toggling filter tabs never rewinds a ticking live clock.
const snapshotFirstSeenMs = new Map<string, number>();

function getSnapshotSyncTime(match: MatchResponse | null): { base: number; atMs: number } {
  if (!match) {
    return { base: 0, atMs: Date.now() };
  }
  const key = [
    match.id,
    match.status,
    match.currentElapsedSeconds,
    match.elapsedSeconds,
    match.timerStartedAt ?? '',
    match.pausedAt ?? '',
  ].join('|');

  let seenAt = snapshotFirstSeenMs.get(key);
  if (seenAt === undefined) {
    seenAt = Date.now();
    snapshotFirstSeenMs.set(key, seenAt);
    if (snapshotFirstSeenMs.size > 500) {
      const oldestKey = snapshotFirstSeenMs.keys().next().value;
      if (oldestKey !== undefined) {
        snapshotFirstSeenMs.delete(oldestKey);
      }
    }
  }
  return { base: match.currentElapsedSeconds ?? 0, atMs: seenAt };
}

export function formatClockMMSS(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function useMatchClock(match: MatchResponse | null): MatchClockState {
  const syncPoint = getSnapshotSyncTime(match);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    setNowMs(Date.now());
  }, [
    match?.id,
    match?.status,
    match?.currentElapsedSeconds,
    match?.elapsedSeconds,
    match?.timerStartedAt,
    match?.pausedAt,
  ]);

  useEffect(() => {
    if (!match || (match.status !== 'LIVE' && match.status !== 'PAUSED')) {
      return;
    }
    const intervalMs = match.status === 'LIVE' ? 1000 : 15000;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [match?.id, match?.status]);

  const durationMinutes = match?.durationMinutes || 60;
  const totalSeconds = durationMinutes * 60;

  let elapsedSeconds = Math.min(totalSeconds, syncPoint.base);
  if (match?.status === 'LIVE') {
    const delta = Math.max(0, Math.floor((nowMs - syncPoint.atMs) / 1000));
    elapsedSeconds = Math.min(totalSeconds, syncPoint.base + delta);
  }

  const remainingSeconds = Math.max(0, totalSeconds - elapsedSeconds);
  const isOvertime = elapsedSeconds >= totalSeconds;
  const currentMinute = Math.min(durationMinutes, Math.floor(elapsedSeconds / 60) + 1);
  const progressPercent = totalSeconds > 0 ? Math.min(100, (elapsedSeconds / totalSeconds) * 100) : 0;

  let pauseAutoFinishMinutesLeft: number | null = null;
  if (match?.status === 'PAUSED' && match.pausedAt) {
    const pausedMs = new Date(match.pausedAt).getTime();
    if (!Number.isNaN(pausedMs)) {
      const pausedMinutes = Math.max(0, Math.floor((nowMs - pausedMs) / 60000));
      pauseAutoFinishMinutesLeft = Math.max(0, 60 - pausedMinutes);
    }
  }

  return {
    elapsedSeconds,
    totalSeconds,
    remainingSeconds,
    currentMinute,
    isOvertime,
    progressPercent,
    formattedElapsed: formatClockMMSS(elapsedSeconds),
    formattedRemaining: formatClockMMSS(remainingSeconds),
    pauseAutoFinishMinutesLeft,
  };
}
