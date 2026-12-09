import {
  calendarOverrideDeadline,
  firstCalendarMinute,
  isMinuteOfDay,
  type ListItem,
  type RepeaterCalendar,
} from '@cg/shared-schema';

const MINUTE_MS = 60_000;
const MINUTES_PER_DAY = 1_440;
const DAY_MS = MINUTES_PER_DAY * MINUTE_MS;

/** Snapshot all rows for one local timetable day, with explicit deadlines taking precedence. */
export function rowsForCalendarWorkbook(
  rows: readonly ListItem[],
  targetFieldId: string,
  calendar: RepeaterCalendar,
  now: number,
): ListItem[] {
  const offsetMs = calendar.utcOffsetMinutes * MINUTE_MS;
  const firstDay = Date.parse(`${calendar.firstDate}T00:00:00Z`);
  const localDayIndex = Math.floor((now + offsetMs - firstDay) / DAY_MS);
  const inSeason = localDayIndex >= 0 && localDayIndex < calendar.dayCount;
  const sampleMinute = inSeason ? undefined : firstCalendarMinute(rows, calendar);
  const dayIndex = inSeason
    ? localDayIndex
    : sampleMinute === undefined
      ? undefined
      : Math.floor(sampleMinute / MINUTES_PER_DAY);

  return rows.map((row) => {
    const deadline = calendarOverrideDeadline(row[targetFieldId], calendar);
    const times = row[calendar.timesFieldId];
    const minute = dayIndex !== undefined && Array.isArray(times) ? times[dayIndex] : undefined;
    // In a workbook the timestamp has no offset. Move explicit instants onto the same
    // local clock as the bundled minutes before producing the offset-free cell value.
    const wallTime =
      deadline !== undefined
        ? deadline + offsetMs
        : dayIndex !== undefined && isMinuteOfDay(minute)
          ? firstDay + dayIndex * DAY_MS + minute * MINUTE_MS
          : undefined;
    const value =
      wallTime === undefined ? '' : new Date(wallTime).toISOString().replace(/(?:\.000)?Z$/u, '');
    return { ...row, [targetFieldId]: value };
  });
}
