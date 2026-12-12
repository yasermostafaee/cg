import { parseIsoInstant } from '@cg/text-shaping';
import type { ClockTargetPrecision } from './countdown.js';
import type { RepeaterCalendar } from './elements.js';
import type { ListItem } from './fields.js';

const MINUTE_MS = 60_000;
const MINUTES_PER_DAY = 1_440;
const DAY_MS = MINUTES_PER_DAY * MINUTE_MS;

export const MAGHRIB_DEADLINE_SOURCE_FIELD = '_maghribPublishedDeadline';

export function isMinuteOfDay(value: unknown): value is number {
  return (
    typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < MINUTES_PER_DAY
  );
}

/** A published local minute for a row and a zero-based day of its timetable. */
export function calendarMinuteForDay(
  item: ListItem,
  calendar: RepeaterCalendar,
  day: number,
): number | undefined {
  if (!Number.isInteger(day) || day < 0 || day >= calendar.dayCount) return undefined;
  const times = item[calendar.timesFieldId];
  const minute = Array.isArray(times) ? times[day] : undefined;
  return isMinuteOfDay(minute) ? minute : undefined;
}

/** Materialize a published timetable minute as an editable local ISO date and time. */
export function calendarDeadlineForDate(
  item: ListItem,
  calendar: RepeaterCalendar,
  date: string,
): string | undefined {
  const dayStart = Date.parse(`${date}T00:00:00Z`);
  const firstDay = Date.parse(`${calendar.firstDate}T00:00:00Z`);
  if (!Number.isFinite(dayStart) || new Date(dayStart).toISOString().slice(0, 10) !== date) {
    return undefined;
  }
  const minute = calendarMinuteForDay(item, calendar, (dayStart - firstDay) / DAY_MS);
  return minute === undefined
    ? undefined
    : new Date(dayStart + minute * MINUTE_MS).toISOString().slice(0, 19);
}

/** Interpret a dated row deadline, using the timetable's offset for local Excel values. */
export function calendarOverrideDeadline(
  raw: unknown,
  calendar: RepeaterCalendar,
  precision?: ClockTargetPrecision,
): number | undefined {
  const iso = parseIsoInstant(raw);
  if (iso === undefined) return undefined;
  const offset = calendar.utcOffsetMinutes * MINUTE_MS;
  const instant = /(?:Z|[+-]\d{2}:\d{2})$/u.test(iso)
    ? Date.parse(iso)
    : Date.parse(`${iso}Z`) - offset;
  if (precision === undefined || precision === 'second') return instant;
  // An Excel wall time and its UTC serialization must select the same local hour.
  const unit = precision === 'hour' ? 60 * MINUTE_MS : MINUTE_MS;
  return Math.floor((instant + offset) / unit) * unit - offset;
}

/** Find the first populated timetable instant in minutes from its opening local midnight. */
export function firstCalendarMinute(
  items: readonly ListItem[],
  calendar: RepeaterCalendar,
): number | undefined {
  let first = Infinity;
  for (const item of items) {
    const times = item[calendar.timesFieldId];
    if (!Array.isArray(times)) continue;
    const length = Math.min(times.length, calendar.dayCount);
    for (let index = 0; index < length; index += 1) {
      const minute = times[index];
      if (!isMinuteOfDay(minute)) continue;
      first = Math.min(first, index * MINUTES_PER_DAY + minute);
      break;
    }
  }
  return Number.isFinite(first) ? first : undefined;
}

function stableId(row: ListItem): string | undefined {
  // File readers assign these IDs by position. Sorting the workbook changes their identity.
  return /^(?:file|row)-\d+$/u.test(row.id) ? undefined : row.id;
}

function rowKey(row: ListItem, fieldId: string): string | undefined {
  const value = row[fieldId];
  if (typeof value !== 'string') return undefined;
  const key = value
    .normalize('NFKC')
    .replace(/[\u064A\u0649]/gu, 'ی')
    .replace(/\u0643/gu, 'ک')
    .replace(/[\s\u200C]+/gu, '')
    .toLowerCase();
  return key || undefined;
}

function uniqueRowsBy(
  rows: readonly ListItem[],
  keyOf: (row: ListItem) => string | undefined,
): Map<string, ListItem | null> {
  const indexed = new Map<string, ListItem | null>();
  for (const row of rows) {
    const key = keyOf(row);
    if (key !== undefined) indexed.set(key, indexed.has(key) ? null : row);
  }
  return indexed;
}

/** Carry a calendar table across a row replacement while retaining the source's row order. */
export function preserveRepeaterCalendarTimes(
  rows: readonly ListItem[],
  previous: readonly ListItem[],
  calendar: RepeaterCalendar,
): ListItem[] {
  const { rowKeyFieldId, timesFieldId } = calendar;
  if (rowKeyFieldId === undefined) return [...rows];
  const incomingById = uniqueRowsBy(rows, stableId);
  const oldById = uniqueRowsBy(previous, stableId);
  const matches = new Map<ListItem, ListItem>();
  for (const [id, row] of incomingById) {
    const old = oldById.get(id);
    if (row && old) matches.set(row, old);
  }
  const claimed = new Set(matches.values());
  const keyOf = (row: ListItem): string | undefined => rowKey(row, rowKeyFieldId);
  const incomingByKey = uniqueRowsBy(rows, keyOf);
  const oldByKey = uniqueRowsBy(previous, keyOf);
  return rows.map((row) => {
    if (Array.isArray(row[timesFieldId])) return row;
    const key = keyOf(row);
    const keyMatch = key === undefined || incomingByKey.get(key) !== row ? null : oldByKey.get(key);
    const old = matches.get(row) ?? (keyMatch && !claimed.has(keyMatch) ? keyMatch : undefined);
    const times = old?.[timesFieldId];
    return Array.isArray(times) ? { ...row, [timesFieldId]: [...times] } : row;
  });
}
