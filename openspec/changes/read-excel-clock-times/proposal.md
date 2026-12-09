## Why

Excel turns a typed time or date and time into a number with a cell format. Repeater exposes the
stored number as a decimal, which loses the author's intended clock display or schedule input.

## What Changes

- Read Excel clock-time and date-and-time cells using their workbook styles.
- Keep clock text in 24-hour form and date-and-time text in offset-free ISO form so the schedule
  can interpret it in its own timezone.
- Retain the existing import behavior for ordinary numbers, fractions, IDs, strings, dates alone,
  and elapsed durations.

## Capabilities

### Modified Capabilities

- `designer-repeater-element` reads native Excel clock and date-and-time cells.

## Impact

- Designer and CG Control structured workbook imports through the shared XLSX-to-CSV reader.
