/**
 * Converting between instants (ISO strings) and wall-clock values in a given IANA time zone
 * (the user's account zone), for `<input type="date">` and `<input type="datetime-local">`.
 * Browsers only do this for their own zone; the account zone can differ (e.g. travelling).
 */

const formatters = new Map<string, Intl.DateTimeFormat>();
function formatterFor(timeZone: string) {
  let formatter = formatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    formatters.set(timeZone, formatter);
  }
  return formatter;
}

/** The wall-clock parts of `instant` in `timeZone`. */
function partsIn(instant: Date, timeZone: string) {
  const parts = Object.fromEntries(
    formatterFor(timeZone)
      .formatToParts(instant)
      .map((part) => [part.type, part.value]),
  );
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
    second: Number(parts.second),
  };
}

/** How far `timeZone` is ahead of UTC at `instant`, in milliseconds. */
function offsetAt(instant: Date, timeZone: string): number {
  const p = partsIn(instant, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(instant.getTime() / 1000) * 1000;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** "2026-12-10T14:30" (a datetime-local value) for `iso`, as the clock reads in `timeZone`. */
export function toZonedInput(iso: string | Date, timeZone: string): string {
  const p = partsIn(new Date(iso), timeZone);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}`;
}

/** "2026-12-10" (a date value) for `iso` in `timeZone`. */
export function toZonedDate(iso: string | Date, timeZone: string): string {
  return toZonedInput(iso, timeZone).slice(0, 10);
}

/**
 * The instant at which the clock in `timeZone` reads `local` ("2026-12-10T14:30" or
 * "2026-12-10" for midnight), or null if `local` isn't a valid date-time.
 * A time that happens twice (clocks going back) gives the first; one that never happens
 * (clocks going forward) lands just after the jump.
 */
export function fromZonedInput(local: string, timeZone: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?$/.exec(local);
  if (!match) return null;
  // The regex guarantees the date parts; the time is optional (midnight).
  const [year = 0, month = 1, day = 1, hour = 0, minute = 0] = match
    .slice(1)
    .map((v) => Number(v ?? 0));
  const guess = Date.UTC(year, month - 1, day, hour, minute);
  const check = new Date(guess);
  if (check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) return null; // e.g. 31 Feb

  // Try the zone's offset from a day either side (they differ only around a DST change).
  // Keep the earliest candidate that really reads as `local` there: when clocks go back,
  // a time happens twice and the first is the usual choice. In a gap, neither matches, and
  // the earlier offset lands just after the jump.
  const DAY = 86_400_000;
  const withOffsetBefore = guess - offsetAt(new Date(guess - DAY), timeZone);
  const withOffsetAfter = guess - offsetAt(new Date(guess + DAY), timeZone);
  const wanted = local.length === 10 ? `${local}T00:00` : local;
  const exact = [withOffsetBefore, withOffsetAfter]
    .sort((x, y) => x - y)
    .find((c) => toZonedInput(new Date(c), timeZone) === wanted);
  return new Date(exact ?? withOffsetBefore);
}

/** Adds whole calendar days to a "YYYY-MM-DD" value. */
export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
