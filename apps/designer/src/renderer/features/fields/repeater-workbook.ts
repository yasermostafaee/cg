import {
  calendarDeadlineForDate,
  calendarMinuteForDay,
  calendarOverrideDeadline,
  firstCalendarMinute,
  truncateClockTarget,
  type ClockTargetPrecision,
  type ListItem,
  type RepeaterCalendar,
} from '@cg/shared-schema';
import { demoDay } from '../../../shared/calendar-demo.js';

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

function enteredDeadlineWallTime(
  value: unknown,
  calendar: RepeaterCalendar,
  precision?: ClockTargetPrecision,
): number | undefined {
  const deadline = calendarOverrideDeadline(value, calendar, precision);
  return deadline === undefined ? undefined : deadline + calendar.utcOffsetMinutes * MINUTE_MS;
}

function authoredDeadlineWallTime(
  row: ListItem,
  targetFieldId: string,
  calendar: RepeaterCalendar,
): number | undefined {
  const wallTime = enteredDeadlineWallTime(row[targetFieldId], calendar);
  if (wallTime === undefined) return undefined;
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
  const minute = calendarMinuteForDay(row, calendar, index);
  return minute === undefined ? undefined : dayStart + minute * MINUTE_MS;
}

/** Only the dates that the built-in timetable can supply as defaults. */
export function calendarWorkbookDates(calendar: RepeaterCalendar): string[] {
  const firstDay = localMidnight(calendar.firstDate);
  return Array.from({ length: calendar.dayCount }, (_, index) =>
    localDateAt(firstDay + index * DAY_MS),
  );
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
    calendar.explicitDeadlines === true
      ? enteredDeadlineWallTime(row[targetFieldId], calendar)
      : calendar.rowKeyFieldId === undefined
        ? undefined
        : authoredDeadlineWallTime(row, targetFieldId, calendar);
  if (deadline !== undefined && localDateAt(deadline) === date) {
    return { time: new Date(deadline).toISOString().slice(11, 16), source: 'deadline' };
  }
  if (calendar.explicitDeadlines === true) return undefined;
  const bundled = bundledWallTime(row, calendar, dayStart);
  return bundled === undefined
    ? undefined
    : { time: new Date(bundled).toISOString().slice(11, 16), source: 'timetable' };
}

/** Reflect the row's entered deadline in the editor, or show the selected day's fallback. */
export function calendarWorkbookEditorTime(
  row: ListItem,
  targetFieldId: string,
  calendar: RepeaterCalendar,
  selectedDate: string | undefined,
  precision?: ClockTargetPrecision,
): { time: string; date: string; source: 'timetable' | 'deadline' } | undefined {
  const value = row[targetFieldId];
  if (blankDeadline(value)) {
    if (selectedDate === undefined) return undefined;
    const fallback = calendarWorkbookTime(row, targetFieldId, calendar, selectedDate);
    return fallback === undefined
      ? undefined
      : {
          ...fallback,
          time: truncateClockTarget(fallback.time, precision),
          date: selectedDate,
        };
  }
  const wallTime = enteredDeadlineWallTime(value, calendar, precision);
  if (wallTime === undefined) return undefined;
  const localIso = new Date(wallTime).toISOString();
  return { time: localIso.slice(11, 16), date: localIso.slice(0, 10), source: 'deadline' };
}

function blankDeadline(value: unknown): boolean {
  return value == null || (typeof value === 'string' && value.trim() === '');
}

/** A published source marker is meaningful only while its exact value remains in the editable cell. */
export function hasPublishedCalendarDeadline(
  row: ListItem,
  targetFieldId: string,
  calendar: RepeaterCalendar,
): boolean {
  const field = calendar.deadlineSourceFieldId;
  const source = field === undefined ? undefined : row[field];
  return typeof source === 'string' && source === row[targetFieldId];
}

/** Apply an explicit timetable lookup only to blank cells or untouched generated deadlines. */
export function copyCalendarDeadlines(
  rows: readonly ListItem[],
  targetFieldId: string,
  calendar: RepeaterCalendar,
  date: string,
  scope: 'blank' | 'published',
): ListItem[] {
  return rows.map((row) => {
    const demo = demoDay(row, targetFieldId, calendar) !== undefined;
    const matches =
      scope === 'blank'
        ? blankDeadline(row[targetFieldId])
        : demo || hasPublishedCalendarDeadline(row, targetFieldId, calendar);
    if (!matches) return row;
    const deadline = calendarDeadlineForDate(row, calendar, date);
    if (deadline === undefined || (!demo && deadline === row[targetFieldId])) return row;
    const sourceFieldId = calendar.deadlineSourceFieldId;
    return {
      ...row,
      [targetFieldId]: deadline,
      ...(sourceFieldId === undefined ? {} : { [sourceFieldId]: deadline }),
    };
  });
}

/** A changed date/time belongs to the author even if it matches another timetable date. */
export function clearEditedCalendarDeadlineSources(
  previous: readonly ListItem[],
  next: ListItem[],
  targetFieldId: string,
  calendar: RepeaterCalendar,
): ListItem[] {
  const sourceFieldId = calendar.deadlineSourceFieldId;
  if (sourceFieldId === undefined) return next;
  const previousDeadlines = new Map(previous.map((row) => [row.id, row[targetFieldId]]));
  return next.map((row) => {
    if (row[sourceFieldId] === undefined || row[targetFieldId] === previousDeadlines.get(row.id)) {
      return row;
    }
    const { [sourceFieldId]: _published, ...edited } = row;
    return { ...edited, id: row.id };
  });
}

/** Export explicit rows as entered; old calendars can still snapshot a selected timetable day. */
export function rowsForCalendarWorkbook(
  rows: readonly ListItem[],
  targetFieldId: string,
  calendar: RepeaterCalendar,
  now: number,
  date?: string,
  precision?: ClockTargetPrecision,
): ListItem[] {
  if (calendar.explicitDeadlines === true) {
    return rows.map((row) => {
      const wallTime = enteredDeadlineWallTime(row[targetFieldId], calendar, precision);
      return wallTime === undefined
        ? row
        : {
            ...row,
            [targetFieldId]: new Date(wallTime).toISOString().replace(/(?:\.000)?Z$/u, ''),
          };
    });
  }
  const dayStart = selectedDayStart(date ?? calendarWorkbookDefaultDate(rows, calendar, now));

  return rows.map((row) => {
    // The workbook has one editable deadline cell. Preserve the authored value
    // even if its date differs from the table day chosen for this export.
    const wallTime =
      authoredDeadlineWallTime(row, targetFieldId, calendar) ??
      (dayStart === undefined ? undefined : bundledWallTime(row, calendar, dayStart));
    const value =
      wallTime === undefined ? '' : new Date(wallTime).toISOString().replace(/(?:\.000)?Z$/u, '');
    return { ...row, [targetFieldId]: truncateClockTarget(value, precision) };
  });
}
