import { describe, expect, it } from 'vitest';
import type { ListItem, RepeaterCalendar } from '@cg/shared-schema';
import { rowsForCalendarWorkbook } from '../src/renderer/features/fields/repeater-workbook.js';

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
