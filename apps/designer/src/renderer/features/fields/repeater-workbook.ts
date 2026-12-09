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

function localDateAt(wallTime: number): string {
  return new Date(wallTime).toISOString().slice(0, 10);
}

function localMidnight(date: string): number {
  return Date.parse(`${date}T00:00:00Z`);
}

function selectedDayStart(date: string | undefined): number | undefined {
  if (date === undefined) return undefined;
  const dayStart = localMidnight(date);
  return Number.isFinite(dayStart) && localDateAt(dayStart) === date ? dayStart : undefined;
}

function authoredDeadlineWallTime(
  row: ListItem,
  targetFieldId: string,
  calendar: RepeaterCalendar,
): number | undefined {
  const deadline = calendarOverrideDeadline(row[targetFieldId], calendar);
  if (deadline === undefined) return undefined;
  const wallTime = deadline + calendar.utcOffsetMinutes * MINUTE_MS;
  if (calendar.rowKeyFieldId === undefined) return wallTime;
  const dayStart = Math.floor(wallTime / DAY_MS) * DAY_MS;
  // A reloaded sample may already contain the exact bundled deadline.
  return wallTime === bundledWallTime(row, calendar, dayStart) ? undefined : wallTime;
}

function bundledWallTime(
  row: ListItem,
  calendar: RepeaterCalendar,
  dayStart: number,
): number | undefined {
  const index = (dayStart - localMidnight(calendar.firstDate)) / DAY_MS;
  if (index < 0 || index >= calendar.dayCount) return undefined;
  const times = row[calendar.timesFieldId];
  const minute = Array.isArray(times) ? times[index] : undefined;
  return isMinuteOfDay(minute) ? dayStart + minute * MINUTE_MS : undefined;
}

/** All timetable days, plus local dates of any authored deadlines outside the table. */
export function calendarWorkbookDates(
  rows: readonly ListItem[],
  targetFieldId: string,
  calendar: RepeaterCalendar,
): string[] {
  const firstDay = localMidnight(calendar.firstDate);
  const dates = new Set(
    Array.from({ length: calendar.dayCount }, (_, index) => localDateAt(firstDay + index * DAY_MS)),
  );
  if (calendar.rowKeyFieldId !== undefined) {
    for (const row of rows) {
      const wallTime = authoredDeadlineWallTime(row, targetFieldId, calendar);
      if (wallTime !== undefined) dates.add(localDateAt(wallTime));
    }
  }
  return [...dates].sort();
}

/** Use the current local day in season or the first populated timetable day in rehearsal. */
export function calendarWorkbookDefaultDate(
  rows: readonly ListItem[],
  calendar: RepeaterCalendar,
  now: number,
): string | undefined {
  const firstDay = localMidnight(calendar.firstDate);
  const localDayIndex = Math.floor(
    (now + calendar.utcOffsetMinutes * MINUTE_MS - firstDay) / DAY_MS,
  );
  if (localDayIndex >= 0 && localDayIndex < calendar.dayCount) {
    return localDateAt(firstDay + localDayIndex * DAY_MS);
  }
  const sampleMinute = firstCalendarMinute(rows, calendar);
  return sampleMinute === undefined ? undefined : localDateAt(firstDay + sampleMinute * MINUTE_MS);
}

/** Show the same fixed local time the row would use for the selected date. */
export function calendarWorkbookTime(
  row: ListItem,
  targetFieldId: string,
  calendar: RepeaterCalendar,
  date: string | undefined,
): { time: string; source: 'timetable' | 'deadline' } | undefined {
  const dayStart = selectedDayStart(date);
  if (dayStart === undefined) return undefined;
  const deadline =
    calendar.rowKeyFieldId === undefined
      ? undefined
      : authoredDeadlineWallTime(row, targetFieldId, calendar);
  if (deadline !== undefined && localDateAt(deadline) === date) {
    return { time: new Date(deadline).toISOString().slice(11, 16), source: 'deadline' };
  }
  const bundled = bundledWallTime(row, calendar, dayStart);
  return bundled === undefined
    ? undefined
    : { time: new Date(bundled).toISOString().slice(11, 16), source: 'timetable' };
}

/** Snapshot a selected timetable day, preserving each row's single authored deadline. */
export function rowsForCalendarWorkbook(
  rows: readonly ListItem[],
  targetFieldId: string,
  calendar: RepeaterCalendar,
  now: number,
  date?: string,
): ListItem[] {
  const dayStart = selectedDayStart(date ?? calendarWorkbookDefaultDate(rows, calendar, now));

  return rows.map((row) => {
    // The workbook has one editable deadline cell. Preserve the authored value
    // even if its date differs from the table day chosen for this export.
    const wallTime =
      authoredDeadlineWallTime(row, targetFieldId, calendar) ??
      (dayStart === undefined ? undefined : bundledWallTime(row, calendar, dayStart));
    const value =
      wallTime === undefined ? '' : new Date(wallTime).toISOString().replace(/(?:\.000)?Z$/u, '');
    return { ...row, [targetFieldId]: value };
  });
}
