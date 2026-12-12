import { daysInMonth, fromGregorian, toGregorian, type CalendarSystem } from './calendar.js';
import { arabicIndicDigits, latinDigits, persianDigits } from './digits.js';
import { parseIsoInstant, type DigitSet } from './numerals.js';

/**
 * `DELTA-RUN-NEXT-VERSION-01-B` §2 / `-C` §1 — **THE SEGMENTS OF A TYPED DATE AND TIME.**
 *
 * A date and time is entered as six typed segments, `YYYY / MM / DD` and `HH : MM : SS`, 24-hour, in
 * any calendar ({@link CalendarSystem}) and any digit set. These are the pure rules both apps'
 * control applies: what a segment accepts, what Up / Down does to it, what a paste fills, and the
 * ISO instant the six segments name. Stored values carry the configured fixed offset, or the
 * machine's offset by default, so the instant is exact whatever calendar was shown.
 */

export type DateTimeSegment = 'year' | 'month' | 'day' | 'hour' | 'minute' | 'second';
/** Smallest time unit an operator can enter for a target. */
export type TimePrecision = 'hour' | 'minute' | 'second';

export const DATE_SEGMENTS: readonly DateTimeSegment[] = ['year', 'month', 'day'];
export const TIME_SEGMENTS: readonly DateTimeSegment[] = ['hour', 'minute', 'second'];

/** The segments of a date and time in one calendar, local wall-clock time. */
export interface DateTimeParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

/** How many digits each segment is written with. */
export const SEGMENT_WIDTH: Readonly<Record<DateTimeSegment, number>> = {
  year: 4,
  month: 2,
  day: 2,
  hour: 2,
  minute: 2,
  second: 2,
};

/** A segment's whole number from text in any digit set, or `null` when it holds no number. */
export function readSegment(text: string): number | null {
  const latin = latinDigits(text).trim();
  if (!/^[0-9]+$/.test(latin)) return null;
  return Number(latin);
}

/** A segment's value written in `digits`, zero-padded to its width. */
export function writeSegment(value: number, segment: DateTimeSegment, digits: DigitSet): string {
  const latin = String(value).padStart(SEGMENT_WIDTH[segment], '0');
  if (digits === 'persian') return persianDigits(latin);
  if (digits === 'arabic-indic') return arabicIndicDigits(latin);
  return latin;
}

/** The inclusive range a segment may hold, given the other segments (a month's own length). */
export function segmentRange(
  parts: DateTimeParts,
  segment: DateTimeSegment,
  system: CalendarSystem,
  adjust = 0,
): { min: number; max: number } {
  switch (segment) {
    case 'year':
      return { min: 1, max: 9999 };
    case 'month':
      return { min: 1, max: 12 };
    case 'day':
      return { min: 1, max: daysInMonth(system, parts.year, parts.month, adjust) };
    case 'hour':
      return { min: 0, max: 23 };
    default:
      return { min: 0, max: 59 };
  }
}

/** `parts` with its day pulled back inside its month (a 31 that became Esfand). */
export function clampDay(parts: DateTimeParts, system: CalendarSystem, adjust = 0): DateTimeParts {
  const max = daysInMonth(system, parts.year, parts.month, adjust);
  return parts.day > max ? { ...parts, day: max } : parts;
}

/**
 * `parts` with `segment` set to `value`, kept inside its range: an hour of 27 is 23, a day of 31 in
 * a 30-day month is 30. The day is re-clamped when the year or month changes underneath it.
 */
export function setSegment(
  parts: DateTimeParts,
  segment: DateTimeSegment,
  value: number,
  system: CalendarSystem,
  adjust = 0,
): DateTimeParts {
  const { min, max } = segmentRange(parts, segment, system, adjust);
  const next = { ...parts, [segment]: Math.min(max, Math.max(min, Math.trunc(value))) };
  return segment === 'year' || segment === 'month' ? clampDay(next, system, adjust) : next;
}

/**
 * Up / Down on a focused segment: `delta` steps, WRAPPING inside the segment's range (23 → 00,
 * the 30th of a 30-day month → the 1st), the way a clock's own hands do.
 */
export function stepSegment(
  parts: DateTimeParts,
  segment: DateTimeSegment,
  delta: number,
  system: CalendarSystem,
  adjust = 0,
): DateTimeParts {
  const { min, max } = segmentRange(parts, segment, system, adjust);
  if (segment === 'year') return setSegment(parts, 'year', parts.year + delta, system, adjust);
  const span = max - min + 1;
  const value = (((parts[segment] - min + delta) % span) + span) % span;
  return setSegment(parts, segment, min + value, system, adjust);
}

/** The wall-clock segments of an instant in the fixed offset, or this machine's zone by default. */
export function partsOfInstant(
  ms: number,
  system: CalendarSystem,
  adjust = 0,
  utcOffsetMinutes?: number,
): DateTimeParts {
  const d = new Date(ms + (utcOffsetMinutes ?? 0) * 60_000);
  const parts =
    utcOffsetMinutes === undefined
      ? {
          year: d.getFullYear(),
          month: d.getMonth() + 1,
          day: d.getDate(),
          hour: d.getHours(),
          minute: d.getMinutes(),
          second: d.getSeconds(),
        }
      : {
          year: d.getUTCFullYear(),
          month: d.getUTCMonth() + 1,
          day: d.getUTCDate(),
          hour: d.getUTCHours(),
          minute: d.getUTCMinutes(),
          second: d.getUTCSeconds(),
        };
  return { ...parts, ...fromGregorian(parts, system, adjust) };
}

/** The segments of an ISO value. An offset-free date-time is wall time in the configured zone. */
export function partsOfIso(
  iso: string,
  system: CalendarSystem,
  adjust = 0,
  utcOffsetMinutes?: number,
): DateTimeParts | null {
  if (utcOffsetMinutes !== undefined) {
    const canonical = parseIsoInstant(iso);
    if (canonical !== undefined && !/(?:Z|[+-]\d{2}:\d{2})$/u.test(canonical)) {
      iso = `${canonical}${formatOffset(utcOffsetMinutes)}`;
    }
  }
  const ms = Date.parse(latinDigits(iso));
  return Number.isNaN(ms) ? null : partsOfInstant(ms, system, adjust, utcOffsetMinutes);
}

/** The instant six segments name in the selected zone, or `null` when the date does not exist. */
export function instantOfParts(
  parts: DateTimeParts,
  system: CalendarSystem,
  adjust = 0,
  utcOffsetMinutes?: number,
): number | null {
  const g = toGregorian(parts, system, adjust);
  if (g === null) return null;
  if (parts.hour > 23 || parts.minute > 59 || parts.second > 59) return null;
  if (parts.hour < 0 || parts.minute < 0 || parts.second < 0) return null;
  if (utcOffsetMinutes !== undefined) {
    const instant = Date.parse(formatIsoParts({ ...parts, ...g }, utcOffsetMinutes));
    return Number.isNaN(instant) ? null : instant;
  }
  return new Date(g.year, g.month - 1, g.day, parts.hour, parts.minute, parts.second).getTime();
}

const pad = (n: number, w = 2): string => String(Math.abs(n)).padStart(w, '0');

/** `+03:30` — an offset in minutes EAST of UTC, written the ISO way. */
export function formatOffset(minutesEast: number): string {
  const sign = minutesEast < 0 ? '-' : '+';
  return `${sign}${pad(Math.floor(Math.abs(minutesEast) / 60))}:${pad(Math.abs(minutesEast) % 60)}`;
}

function formatIsoParts(parts: DateTimeParts, utcOffsetMinutes: number): string {
  return (
    `${pad(parts.year, 4)}-${pad(parts.month)}-${pad(parts.day)}` +
    `T${pad(parts.hour)}:${pad(parts.minute)}:${pad(parts.second)}` +
    formatOffset(utcOffsetMinutes)
  );
}

/** An instant in ISO 8601 using the fixed offset, defaulting to this machine's offset then. */
export function isoOfInstant(ms: number, utcOffsetMinutes?: number): string {
  return formatIsoParts(
    partsOfInstant(ms, 'gregorian', 0, utcOffsetMinutes),
    utcOffsetMinutes ?? -new Date(ms).getTimezoneOffset(),
  );
}

/** Six segments as the stored ISO value, or `null` when the date does not exist. */
export function isoOfParts(
  parts: DateTimeParts,
  system: CalendarSystem,
  adjust = 0,
  utcOffsetMinutes?: number,
): string | null {
  const ms = instantOfParts(parts, system, adjust, utcOffsetMinutes);
  return ms === null ? null : isoOfInstant(ms, utcOffsetMinutes);
}

/** A time of day as `HH:mm`, or `HH:mm:ss` when `withSeconds` (the schema's two spellings). */
export function formatTimeOfDay(
  hour: number,
  minute: number,
  second: number,
  withSeconds: boolean,
): string {
  return withSeconds ? `${pad(hour)}:${pad(minute)}:${pad(second)}` : `${pad(hour)}:${pad(minute)}`;
}

/**
 * A pasted date and/or time, in any digit set, as the segments it fills. Recognised:
 *
 * - a full ISO instant (`2026-10-15T21:45:00+03:30`, or `Z`) — read as the instant it is;
 * - `YYYY-MM-DD` (dashes) — ISO, so GREGORIAN whatever calendar is shown;
 * - `YYYY/MM/DD` or `YYYY.MM.DD` — in the SHOWN calendar, unless its year is 1900 or later while a
 *   Hijri calendar is shown, which can only be a Gregorian date;
 * - either date followed by `HH:MM` or `HH:MM:SS` (a space or `T` between);
 * - `HH:MM` / `HH:MM:SS` alone — the time segments only. An hour-only control also accepts
 *   `HH` on its own or after a date.
 *
 * Anything else is `null`: nothing is filled from a paste that is not a date or a time.
 */
export function parsePastedDateTime(
  text: string,
  system: CalendarSystem,
  adjust = 0,
  utcOffsetMinutes?: number,
  precision: TimePrecision = 'second',
): Partial<DateTimeParts> | null {
  let s = latinDigits(text).trim().replace(/\s+/g, ' ');
  if (precision === 'hour' && /(?:^|[ T])\d{1,2}$/.test(s)) s += ':00';
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})$/.test(s)) {
    return partsOfIso(s, system, adjust, utcOffsetMinutes);
  }
  const time = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(s);
  if (time !== null) {
    const hour = Number(time[1]);
    const minute = Number(time[2]);
    const second = Number(time[3] ?? '0');
    return hour < 24 && minute < 60 && second < 60 ? { hour, minute, second } : null;
  }
  const m = /^(\d{4})([-/.])(\d{1,2})\2(\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/.exec(s);
  if (m === null) return null;
  const date = { year: Number(m[1]), month: Number(m[3]), day: Number(m[4]) };
  const gregorian = m[2] === '-' || (system !== 'gregorian' && date.year >= 1900);
  const shown = gregorian
    ? toGregorian(date, 'gregorian') === null
      ? null
      : fromGregorian(date, system, adjust)
    : toGregorian(date, system, adjust) === null
      ? null
      : date;
  if (shown === null) return null;
  if (m[5] === undefined) return shown;
  const hour = Number(m[5]);
  const minute = Number(m[6]);
  const second = Number(m[7] ?? '0');
  if (hour > 23 || minute > 59 || second > 59) return null;
  return { ...shown, hour, minute, second };
}

/** `DELTA-RUN-NEXT-VERSION-01-B` §2 — the `Now + …` shortcuts, in milliseconds. */
export const NOW_PLUS_SHORTCUTS: readonly { label: string; ms: number }[] = [
  { label: '+1 min', ms: 60_000 },
  { label: '+5 min', ms: 300_000 },
  { label: '+1 h', ms: 3_600_000 },
];

/** Minute shortcuts would produce a target in the past on an hours-only clock. */
export function nowPlusShortcuts(precision: TimePrecision): typeof NOW_PLUS_SHORTCUTS {
  return precision === 'hour'
    ? NOW_PLUS_SHORTCUTS.filter(({ ms }) => ms >= 3_600_000)
    : NOW_PLUS_SHORTCUTS;
}

/**
 * The instant a shortcut sets: `nowMs + addMs`, rounded DOWN to the whole second the segments can
 * show — so the field shows exactly the instant that is stored.
 */
export function nowPlus(nowMs: number, addMs: number): number {
  return Math.floor((nowMs + addMs) / 1000) * 1000;
}
