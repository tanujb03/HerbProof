// Calendar dates in India's time zone (SDD §16.5 dates; harvest dates can't be in the future).
const IST_DATE = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Today's date in Asia/Kolkata as YYYY-MM-DD. */
export function todayInIndia(now: Date = new Date()): string {
  return IST_DATE.format(now);
}

/** True if a YYYY-MM-DD date is after today in Asia/Kolkata (ISO dates compare as strings). */
export function isFutureDateInIndia(date: string, now: Date = new Date()): boolean {
  return date > todayInIndia(now);
}
