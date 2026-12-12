import { describe, expect, it } from 'vitest';
import type { ListItem, RepeaterCalendar } from '@cg/shared-schema';
import { demoDay, moveDemoDeadlines } from '../src/shared/calendar-demo.js';
import {
  calendarWorkbookDates,
  calendarWorkbookDefaultDate,
  calendarWorkbookEditorTime,
  calendarWorkbookTime,
  clearEditedCalendarDeadlineSources,
  copyCalendarDeadlines,
  hasPublishedCalendarDeadline,
  rowsForCalendarWorkbook,
} from '../src/renderer/features/fields/repeater-workbook.js';

const calendar: RepeaterCalendar = {
  firstDate: '2027-02-08',
  dayCount: 3,
  utcOffsetMinutes: 210,
  timesFieldId: 'minutes',
  displayFieldId: 'display',
  rowKeyFieldId: 'city',
};

function snapshot(rows: readonly ListItem[], at: string): ListItem[] {
  return rowsForCalendarWorkbook(rows, 'target', calendar, Date.parse(at));
}

describe('the dated Repeater workbook sample', () => {
  it('uses the calendar clock for hourly and minute values without changing imported seconds', () => {
    const config: RepeaterCalendar = { ...calendar, explicitDeadlines: true };
    const row = { id: 'tabriz', target: '2027-02-08T14:12:59Z' };
    const sample = (precision: 'hour' | 'minute' | 'second') =>
      rowsForCalendarWorkbook([row], 'target', config, 0, undefined, precision)[0]?.['target'];
    expect(calendarWorkbookEditorTime(row, 'target', config, undefined, 'hour')?.time).toBe(
      '17:00',
    );
    expect(sample('hour')).toBe('2027-02-08T17:00:00');
    expect(sample('minute')).toBe('2027-02-08T17:42:00');
    expect(sample('second')).toBe('2027-02-08T17:42:59');
    expect(row.target).toBe('2027-02-08T14:12:59Z');
    const legacy = { id: 'tabriz', minutes: [1062] };
    const date = '2027-02-08';
    expect(calendarWorkbookEditorTime(legacy, 'target', calendar, date, 'hour')?.time).toBe(
      '17:00',
    );
    expect(
      rowsForCalendarWorkbook([legacy], 'target', calendar, 0, date, 'hour')[0]?.['target'],
    ).toBe('2027-02-08T17:00:00');
  });

  it('uses the current local day across midnight and includes deadlines that already elapsed', () => {
    const rows = [
      { id: 'tehran', city: 'تهران', minutes: [1078, 1079, 1080] },
      { id: 'qom', city: 'قم', minutes: [1080, 1081, 1082] },
    ];
    expect(snapshot(rows, '2027-02-09T20:29:59Z')).toEqual([
      { ...rows[0], target: '2027-02-09T17:59:00' },
      { ...rows[1], target: '2027-02-09T18:01:00' },
    ]);
    expect(snapshot(rows, '2027-02-09T20:30:00Z')).toEqual([
      { ...rows[0], target: '2027-02-10T18:00:00' },
      { ...rows[1], target: '2027-02-10T18:02:00' },
    ]);
  });

  it('uses the first available timetable day outside the range, without inventing missing times', () => {
    const rows = [
      { id: 'later', minutes: [null, null, 1080] },
      { id: 'sooner', minutes: [null, 1081, 1082] },
      { id: 'unknown' },
    ];
    const expected = [
      { ...rows[0], target: '' },
      { ...rows[1], target: '2027-02-09T18:01:00' },
      { ...rows[2], target: '' },
    ];
    expect(snapshot(rows, '2026-12-09T12:00:00Z')).toEqual(expected);
    expect(snapshot(rows, '2027-02-13T12:00:00Z')).toEqual(expected);
  });

  it('lists only the built-in timetable days using local ISO dates', () => {
    const dates = calendarWorkbookDates({ ...calendar, dayCount: 30 });
    expect(dates).toHaveLength(30);
    expect(dates[0]).toBe('2027-02-08');
    expect(dates[29]).toBe('2027-03-09');
    expect(
      calendarWorkbookDefaultDate(
        [{ id: 'known', minutes: [null, 1080] }],
        calendar,
        Date.parse('2026-12-09T12:00:00Z'),
      ),
    ).toBe('2027-02-09');
  });

  it('projects the effective time on the selected day from either the table or a dated override', () => {
    const row = {
      id: 'tehran',
      target: '2027-02-08T22:45:06.250Z',
      minutes: [1078, 1079, 1080],
    };
    expect(calendarWorkbookTime(row, 'target', calendar, '2027-02-08')).toEqual({
      time: '17:58',
      source: 'timetable',
    });
    expect(calendarWorkbookTime(row, 'target', calendar, '2027-02-09')).toEqual({
      time: '02:15',
      source: 'deadline',
    });
    expect(calendarWorkbookTime(row, 'target', calendar, '2027-02-10')).toEqual({
      time: '18:00',
      source: 'timetable',
    });
    expect(calendarWorkbookTime(row, 'target', calendar, '2027-02-30')).toBeUndefined();
    expect(calendarWorkbookTime(row, 'target', calendar, '2027-02-11')).toBeUndefined();
  });

  it('keeps the editor hour and local date tied to the entered deadline across midnight', () => {
    const row = {
      id: 'tehran',
      target: '2027-02-08T22:45:06.250Z',
      minutes: [1078, 1079, 1080],
    };
    expect(calendarWorkbookEditorTime(row, 'target', calendar, '2027-02-08')).toEqual({
      time: '02:15',
      date: '2027-02-09',
      source: 'deadline',
    });
    expect(calendarWorkbookTime(row, 'target', calendar, '2027-02-08')).toEqual({
      time: '17:58',
      source: 'timetable',
    });
  });

  it('shows an entered local deadline even when it matches the bundled time for its own date', () => {
    const row = {
      id: 'snapshot',
      target: '۲۰۲۷-۰۲-۰۸T۱۷:۵۸:۰۰',
      minutes: [1078, 1079, 1080],
    };
    expect(calendarWorkbookEditorTime(row, 'target', calendar, '2027-02-10')).toEqual({
      time: '17:58',
      date: '2027-02-08',
      source: 'deadline',
    });
  });

  it('uses the selected timetable date only when the editor deadline is empty', () => {
    const row = { id: 'tehran', minutes: [1078, 1079, 1080] };
    for (const target of [undefined, null, '', '  ']) {
      expect(
        calendarWorkbookEditorTime({ ...row, target }, 'target', calendar, '2027-02-10'),
      ).toEqual({
        time: '18:00',
        date: '2027-02-10',
        source: 'timetable',
      });
    }
    expect(
      calendarWorkbookEditorTime({ ...row, target: '18:39' }, 'target', calendar, '2027-02-10'),
    ).toBeUndefined();
  });

  it('exports the selected date and replaces old snapshots while preserving another day’s override', () => {
    const override = {
      id: 'override',
      target: '2027-02-08T17:58:01+03:30',
      minutes: [1078, 1079, 1080],
    };
    const oldSnapshot = {
      id: 'snapshot',
      target: '2027-02-08T17:30:00+03:30',
      minutes: [1050, 1051, 1052],
    };
    const rows = [override, oldSnapshot, { id: 'missing', minutes: [1059, 1060, null] }];
    const original = structuredClone(rows);
    expect(calendarWorkbookTime(override, 'target', calendar, '2027-02-08')).toEqual({
      time: '17:58',
      source: 'deadline',
    });
    expect(calendarWorkbookTime(oldSnapshot, 'target', calendar, '2027-02-08')).toEqual({
      time: '17:30',
      source: 'timetable',
    });
    expect(rowsForCalendarWorkbook(rows, 'target', calendar, 0, '2027-02-10')).toEqual([
      { ...rows[0], target: '2027-02-08T17:58:01' },
      { ...rows[1], target: '2027-02-10T17:32:00' },
      { ...rows[2], target: '' },
    ]);
    expect(rows).toEqual(original);
  });

  it('prefers explicit deadlines, converts offsets to local time and leaves authored rows intact', () => {
    const rows = [
      { id: 'offset', target: '2027-02-08T22:45:06.250Z', minutes: [1010, 1011, 1012] },
      { id: 'local', target: '۲۰۲۷-۰۲-۰۸T۱۸:۳۰:۱۲' },
      { id: 'fallback', target: '18:39', minutes: [1118, 1119, 1120] },
    ];
    const original = structuredClone(rows);
    expect(snapshot(rows, '2027-02-08T09:00:00Z')).toEqual([
      { ...rows[0], target: '2027-02-09T02:15:06.250' },
      { ...rows[1], target: '2027-02-08T18:30:12' },
      { ...rows[2], target: '2027-02-08T18:38:00' },
    ]);
    expect(rows).toEqual(original);
  });
});

describe('explicit calendar Repeater deadlines', () => {
  const explicit: RepeaterCalendar = {
    ...calendar,
    explicitDeadlines: true,
    deadlineSourceFieldId: 'published',
  };
  const tehran = { id: 'tehran', minutes: [1078, 1079, 1080] };
  const imported = { id: 'imported', minutes: [1095, 1096], target: '2027-02-08T18:15:00' };
  const otherDate = { id: 'manual', target: '2027-02-08T22:45:06.250Z' };

  it('moves only untouched demo deadlines, preserving midnight rollover and imported times', () => {
    const overnight = {
      ...tehran,
      target: '2026-12-13T00:00:37',
      published: 'demo:2026-12-12:2026-12-13T00:00:37',
    };
    const manual = { ...overnight, id: 'edited', target: '2026-12-13T00:01:03' };
    const rows = [manual, imported, overnight];
    expect(demoDay(manual, 'target', explicit)).toBeUndefined();
    expect(moveDemoDeadlines(rows, 'target', explicit, '2027-02-30')).toEqual(rows);
    const moved = moveDemoDeadlines(rows, 'target', explicit, '2027-02-28');
    expect(moved).toEqual([
      manual,
      imported,
      {
        ...tehran,
        target: '2027-03-01T00:00:37',
        published: 'demo:2027-02-28:2027-03-01T00:00:37',
      },
    ]);
    expect(moveDemoDeadlines(moved, 'target', explicit, '2026-12-12')).toEqual(rows);
    expect(copyCalendarDeadlines(rows, 'target', explicit, '2026-12-12', 'published')).toEqual(
      rows,
    );
    expect(copyCalendarDeadlines(rows, 'target', explicit, '2027-02-08', 'published')).toEqual([
      manual,
      imported,
      { ...tehran, target: '2027-02-08T17:58:00', published: '2027-02-08T17:58:00' },
    ]);
  });

  it('changes the source when a demo time exactly matches the requested timetable time', () => {
    const same = { ...imported, published: 'demo:2027-02-08:' + imported.target };
    const updated = copyCalendarDeadlines([same], 'target', explicit, '2027-02-08', 'published');
    expect(updated).toEqual([{ ...imported, published: imported.target }]);
    expect(moveDemoDeadlines(updated, 'target', explicit, '2027-02-12')).toEqual(updated);
  });

  it('displays and writes only the values already in the editable cells', () => {
    expect(calendarWorkbookEditorTime(tehran, 'target', explicit, '2027-02-10')).toBeUndefined();
    expect(calendarWorkbookTime(tehran, 'target', explicit, '2027-02-10')).toBeUndefined();
    expect(calendarWorkbookEditorTime(otherDate, 'target', explicit, '2027-02-10')).toEqual({
      time: '02:15',
      date: '2027-02-09',
      source: 'deadline',
    });
    expect(
      rowsForCalendarWorkbook([tehran, imported, otherDate], 'target', explicit, 0, '2027-02-10'),
    ).toEqual([tehran, imported, { ...otherDate, target: '2027-02-09T02:15:06.250' }]);
  });

  it('fills only blanks and updates only unchanged published deadlines', () => {
    const blank = { id: 'no-time' };
    const bad = { id: 'invalid', minutes: [10], target: 'check me' };
    const filled = copyCalendarDeadlines(
      [tehran, imported, blank, bad],
      'target',
      explicit,
      '2027-02-08',
      'blank',
    );
    expect(filled).toEqual([
      { ...tehran, target: '2027-02-08T17:58:00', published: '2027-02-08T17:58:00' },
      imported,
      blank,
      bad,
    ]);
    const updated = copyCalendarDeadlines(filled, 'target', explicit, '2027-02-09', 'published');
    expect(updated).toEqual([
      { ...tehran, target: '2027-02-09T17:59:00', published: '2027-02-09T17:59:00' },
      imported,
      blank,
      bad,
    ]);
    const updatedTehran = updated[0];
    if (updatedTehran === undefined) throw new Error('The Tehran row must be retained.');
    expect(hasPublishedCalendarDeadline(updatedTehran, 'target', explicit)).toBe(true);
    expect(hasPublishedCalendarDeadline(imported, 'target', explicit)).toBe(false);
    const changes = [{ ...updatedTehran, target: '2027-02-08T17:58:00' }, imported];
    const edited = clearEditedCalendarDeadlineSources(updated, changes, 'target', explicit);
    expect(edited[0]).toEqual({ ...tehran, target: '2027-02-08T17:58:00' });
    expect(copyCalendarDeadlines(edited, 'target', explicit, '2027-02-10', 'published')).toEqual(
      edited,
    );
  });
});
