import type { RepeaterCalendar } from './elements.js';
import type { ListItem } from './fields.js';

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
