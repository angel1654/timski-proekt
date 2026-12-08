const COMP_PREFIX = 'tt_comp_code_';
const MATCH_PREFIX = 'tt_match_code_';

export function saveCompetitionAccessCode(competitionId: number | string, code: string): void {
  const clean = code.trim().toUpperCase();
  if (!clean) return;
  try {
    sessionStorage.setItem(`${COMP_PREFIX}${competitionId}`, clean);
  } catch {
    // ignore storage errors in restricted environments
  }
}

export function getCompetitionAccessCode(competitionId: number | string): string | null {
  try {
    return sessionStorage.getItem(`${COMP_PREFIX}${competitionId}`);
  } catch {
    return null;
  }
}

export function saveMatchAccessCode(matchId: number | string, code: string): void {
  const clean = code.trim().toUpperCase();
  if (!clean) return;
  try {
    sessionStorage.setItem(`${MATCH_PREFIX}${matchId}`, clean);
  } catch {
    // ignore
  }
}

export function getMatchAccessCode(matchId: number | string): string | null {
  try {
    return sessionStorage.getItem(`${MATCH_PREFIX}${matchId}`);
  } catch {
    return null;
  }
}
