import { describe, expect, it } from 'vitest';
import {
  RepeaterElementSchema,
  migrateMaghribAuthorDeadlines,
  migrateScene,
  preserveRepeaterCalendarTimes,
  type RepeaterCalendar,
  type Scene,
} from '../src/index.js';

const calendar: RepeaterCalendar = {
  firstDate: '2027-02-08',
  dayCount: 2,
  utcOffsetMinutes: 210,
  timesFieldId: 'maghribMinutes',
  displayFieldId: 'maghrib',
  rowKeyFieldId: 'city',
};

describe('calendar Repeater workbook rows', () => {
  it('uses stable identity, then normalizes the city key without relying on row position', () => {
    const source = [
      { id: 'tabriz', city: 'تبریز', maghribMinutes: [1095, 1096] },
      { id: 'file-1', city: 'اراك', maghribMinutes: [1086, 1087] },
      { id: 'file-2', city: 'تهران', maghribMinutes: [1078, 1079] },
      { id: 'mashhad', city: 'مشهد', maghribMinutes: [1044, 1045] },
    ];
    const incoming = [
      { id: 'file-1', city: ' تهران ', targetTime: '2027-02-08T17:51:00' },
      { id: 'tabriz', city: 'تبریز، مرکز' },
      { id: 'file-3', city: 'اراک', maghribMinutes: [1190, 1195] },
    ];
    expect(preserveRepeaterCalendarTimes(incoming, source, calendar)).toEqual([
      { ...incoming[0], maghribMinutes: [1078, 1079] },
      { ...incoming[1], maghribMinutes: [1095, 1096] },
      incoming[2],
    ]);
    expect(source[1]?.maghribMinutes).toEqual([1086, 1087]);
  });

  it('leaves ambiguous city keys without inherited times', () => {
    const source = [
      { id: 'q1', city: 'شهرک', maghribMinutes: [1080, 1081] },
      { id: 'q2', city: 'شهرک', maghribMinutes: [1130, 1131] },
      { id: 'y', city: 'یزد', maghribMinutes: [1020, 1025] },
    ];
    const incoming = [
      { id: 'file-1', city: 'شهرك' },
      { id: 'file-2', city: 'يزد' },
      { id: 'file-3', city: 'یزد' },
    ];
    expect(preserveRepeaterCalendarTimes(incoming, source, calendar)).toEqual(incoming);
    expect(
      preserveRepeaterCalendarTimes(
        [
          { id: 'y', city: 'یزد جدید' },
          { id: 'file-1', city: 'یزد' },
        ],
        source,
        calendar,
      ),
    ).toEqual([
      { id: 'y', city: 'یزد جدید', maghribMinutes: [1020, 1025] },
      { id: 'file-1', city: 'یزد' },
    ]);
  });

  it('migrates only the original Maghrib starter Repeater and preserves the timetable', () => {
    const authored = RepeaterElementSchema.parse({
      id: 'maghrib-cities',
      name: 'مراکز استان‌ها',
      type: 'repeater',
      compositionId: 'comp-iran-maghrib-city',
      opacity: 1,
      visible: true,
      locked: false,
      zIndex: 0,
      transform: {
        position: { x: 0, y: 0 },
        size: { w: 400, h: 200 },
        scale: { x: 1, y: 1 },
        rotation: 0,
        anchor: { x: 0, y: 0 },
      },
      schedule: {
        targetFieldId: 'targetTime',
        calendar: { ...calendar, rowKeyFieldId: undefined },
      },
      items: [
        { id: 'tehran', city: 'تهران', maghribMinutes: [1078, 1079] },
        { id: 'qom', city: 'قم', maghribMinutes: [1079, 1080], targetTime: '2027-02-08T18:00:00' },
      ],
    });
    const unrelated = { ...authored, id: 'other-repeater' };
    const scene = {
      layers: [{ children: [authored, unrelated] }],
    } as Scene;
    const migrated = migrateScene(scene);
    const [cityRows, otherRows] = migrated.layers[0]?.children ?? [];
    expect(cityRows).toMatchObject({
      schedule: { calendar: { rowKeyFieldId: 'city' } },
      items: authored.items,
    });
    expect(otherRows).toBe(unrelated);
    expect(migrateScene(migrated)).toBe(migrated);
    expect(
      cityRows?.type === 'repeater' && cityRows.schedule?.calendar?.explicitDeadlines,
    ).toBeUndefined();

    const author = migrateMaghribAuthorDeadlines(migrated);
    const [authorCities, authorOther] = author.layers[0]?.children ?? [];
    expect(authorCities).toMatchObject({
      schedule: { calendar: { rowKeyFieldId: 'city', explicitDeadlines: true } },
      items: authored.items,
    });
    expect(authorOther).toBe(unrelated);
    expect(migrateMaghribAuthorDeadlines(author)).toBe(author);
  });
});
