# Edit Repeater clock targets with the date and time picker

## Why

B-473 reports that the Designer's Repeater rows dialog makes authors edit a
countdown target as a single date-time string. Preview already offers a
calendar and a clock picker for the same value.

## What changes

- Derive the Repeater column editor from the child composition's clock
  binding using the same metadata as Preview.
- Use the shared Designer date and time control for the Repeater rows
  dialog and for bound Repeater rows in Preview and Page data.
- Keep absolute targets as offset ISO strings and time-of-day targets as
  canonical time strings in project rows and the Excel workbook.
- Keep the thumbnail picker and upload icon legible when image fields share
  a row with a date and time control.

## Capabilities

### Modified capabilities

- `designer-repeater-element`: Edit countdown target fields in each row.

## Impact

- Designer structured rows, including the inspector and Preview.
- Existing project rows and generated workbooks need no migration.
