// When the sandbox story happened (chapter 09c). The seed replays every command at a past instant
// (RunOptions.at → core/clock.ts) so the demo reads as 3–4 weeks of work that ended yesterday, in
// office hours, India time. Days count back from the reset day (IST): 1 = yesterday.
const DAY_MS = 86_400_000;
const IST_MS = 330 * 60_000;

/** The reference data (orgs, partner links, demo specs) predates the story: 1 Jan 2026, 09:00 IST. */
export const WORLD_AT = new Date('2026-01-01T09:00:00+05:30');

/** The history window: the oldest seeded event is at most this many days before the reset. */
export const HISTORY_DAYS = 28;

export interface Timeline {
  /** `daysAgo` days before the reset day (≥ 1), at hh:mm IST. */
  at(daysAgo: number, hour: number, minute?: number): Date;
  /** The IST calendar date `daysAgo` days before the reset day, as YYYY-MM-DD. */
  day(daysAgo: number): string;
  /** `minutes` after `t` (for steps that follow each other on the same visit). */
  after(t: Date, minutes: number): Date;
}

export function timeline(anchor: Date = new Date()): Timeline {
  const today = Math.floor((anchor.getTime() + IST_MS) / DAY_MS);
  const check = (daysAgo: number) => {
    if (!Number.isInteger(daysAgo) || daysAgo < 1 || daysAgo > HISTORY_DAYS + 7)
      throw new Error(`timeline: ${String(daysAgo)} days ago is outside the story window`);
  };
  return {
    at(daysAgo, hour, minute = 0) {
      check(daysAgo);
      if (hour < 7 || hour > 19 || minute < 0 || minute > 59)
        throw new Error(`timeline: ${String(hour)}:${String(minute)} is outside office hours`);
      return new Date((today - daysAgo) * DAY_MS + (hour * 60 + minute) * 60_000 - IST_MS);
    },
    day(daysAgo) {
      check(daysAgo);
      return new Date((today - daysAgo) * DAY_MS).toISOString().slice(0, 10);
    },
    after(t, minutes) {
      return new Date(t.getTime() + minutes * 60_000);
    },
  };
}
