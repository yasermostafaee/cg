import type { ListItem, RepeaterCalendar, Scene } from '@cg/shared-schema';

const MINUTE_MS = 60_000;

/** Use a single wall clock for both the date picker and explicit row deadlines. */
export function calendarToday(calendar: RepeaterCalendar, now: number): string {
  return new Date(now + calendar.utcOffsetMinutes * MINUTE_MS).toISOString().slice(0, 10);
}

function demoRow(
  item: ListItem,
  target: string,
  source: string,
  day: string,
  wallTime: number,
): ListItem {
  const deadline = new Date(wallTime).toISOString().slice(0, 19);
  // Only provenance for the editor. Playback and Excel read the editable deadline.
  return { ...item, [target]: deadline, [source]: 'demo:' + day + ':' + deadline };
}

/** Seed the new clone exactly once, never the shared catalogue or a saved project. */
export function seedMaghribDemo(scene: Scene, now: number): void {
  for (const composition of scene.compositions ?? []) {
    for (const layer of composition.layers) {
      for (const element of layer.children) {
        if (element.type !== 'repeater' || element.id !== 'maghrib-cities') continue;
        const schedule = element.schedule;
        const calendar = schedule?.calendar;
        const source = calendar?.deadlineSourceFieldId;
        if (!schedule || !calendar || !source) continue;
        const day = calendarToday(calendar, now);
        // The card displays HH:mm. Match the first tick of the next wall-clock minute.
        const start = (Math.floor(now / MINUTE_MS) + calendar.utcOffsetMinutes) * MINUTE_MS;
        // The first pair arrive together. The next arrivals are a minute apart.
        element.items = element.items.map((row, i) =>
          demoRow(row, schedule.targetFieldId, source, day, start + Math.max(i, 1) * MINUTE_MS),
        );
      }
    }
  }
}

/** A manual edit no longer matches even if another editor retained stale provenance. */
export function demoDay(
  row: ListItem,
  target: string,
  calendar: RepeaterCalendar,
): string | undefined {
  const source = calendar.deadlineSourceFieldId;
  const marker = source === undefined ? undefined : row[source];
  if (typeof marker !== 'string') return undefined;
  const match = /^demo:(\d{4}-\d{2}-\d{2}):(.+)$/u.exec(marker);
  const day = match?.[1];
  if (!day || match?.[2] !== row[target]) return undefined;
  return Number.isFinite(Date.parse(day + 'T00:00:00Z')) ? day : undefined;
}

/** Preserve the rolled-over day on overnight demos, even after sorting or removing rows. */
export function moveDemoDeadlines(
  items: readonly ListItem[],
  target: string,
  calendar: RepeaterCalendar,
  date: string,
): ListItem[] {
  const source = calendar.deadlineSourceFieldId;
  const to = Date.parse(date + 'T00:00:00Z');
  if (!source || !Number.isFinite(to) || new Date(to).toISOString().slice(0, 10) !== date)
    return [...items];
  return items.map((item) => {
    const day = demoDay(item, target, calendar);
    const deadline = item[target];
    if (!day || day === date || typeof deadline !== 'string') return item;
    const time = Date.parse(deadline + 'Z');
    if (!Number.isFinite(time)) return item;
    const from = Date.parse(day + 'T00:00:00Z');
    return demoRow(item, target, source, date, time + (to - from));
  });
}
