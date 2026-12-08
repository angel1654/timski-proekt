export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return 'TBD';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatShortTime(iso: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function toDateTimeLocalValue(iso: string | null | undefined): string {
  if (!iso) return '';
  // Java LocalDateTime strings look like "2026-12-20T18:00:00"
  return iso.slice(0, 16);
}

export function toBackendLocalDateTime(inputValue: string): string | null {
  const trimmed = inputValue.trim();
  if (!trimmed) return null;
  return trimmed.length === 16 ? `${trimmed}:00` : trimmed;
}

export function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

const AVATAR_PALETTE = [
  'bg-[#FF8C1A] text-slate-900',
  'bg-[#38BDF8] text-slate-900',
  'bg-[#34D399] text-slate-900',
  'bg-[#FFD43B] text-slate-900',
  'bg-[#C084FC] text-slate-900',
  'bg-[#FF6B8B] text-white',
  'bg-[#FB923C] text-slate-900',
  'bg-[#4ADE80] text-slate-900',
];

export function getTeamAvatarClass(seed: string | number): string {
  const str = String(seed);
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
  }
  return AVATAR_PALETTE[hash % AVATAR_PALETTE.length];
}
