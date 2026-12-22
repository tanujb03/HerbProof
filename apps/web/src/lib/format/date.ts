// Formatters (CLAUDE.md copy rules): Western digits; dates `14 Dec 2026`; mono stamps
// `14 DEC 2026 · 10:42`, always in Asia/Kolkata. P54 adds the rest (quantities, relative time).
const TZ = 'Asia/Kolkata';

const partsOf = (iso: string | Date) => {
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: TZ,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    numberingSystem: 'latn',
  }).formatToParts(d);
  const get = (t: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === t)?.value ?? '';
  return {
    day: get('day'),
    month: get('month'),
    year: get('year'),
    hour: get('hour'),
    minute: get('minute'),
  };
};

/** `14 Dec 2026` */
export function formatDate(iso: string | Date): string {
  const p = partsOf(iso);
  return `${p.day} ${p.month} ${p.year}`;
}

/** `14 DEC 2026 · 10:42` (mono stamps) */
export function formatStamp(iso: string | Date): string {
  const p = partsOf(iso);
  return `${p.day} ${p.month.toUpperCase()} ${p.year} · ${p.hour}:${p.minute}`;
}

/** `10:42` (Asia/Kolkata), e.g. the autosave readout's `SAVED · 10:42`. */
export function formatClock(iso: string | Date): string {
  const p = partsOf(iso);
  return `${p.hour}:${p.minute}`;
}

/** Compact age for lists (`now`, `5m`, `3h`, `2d`, then the date). */
export function formatAge(iso: string | Date, now: Date = new Date()): string {
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  const s = Math.max(0, Math.round((now.getTime() - d.getTime()) / 1000));
  if (s < 60) return 'now';
  if (s < 3600) return `${String(Math.floor(s / 60))}m`;
  if (s < 86400) return `${String(Math.floor(s / 3600))}h`;
  if (s < 86400 * 14) return `${String(Math.floor(s / 86400))}d`;
  return formatDate(d);
}
