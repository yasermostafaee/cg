## Decisions

- `schedule` is optional and stores the target field id, visible row count and milliseconds to retain a completed row. New schedules start at 10 rows and 60 seconds. A separate source row limit continues to govern workbook size.
- The target column is a date-and-time countdown binding in the row composition. Its timestamps refer to fixed instants. Invalid or missing targets are ineligible, and equal timestamps retain source order.
- The runtime uses the existing per-row countdown and its authored At zero changes for highlighting. The selected rows are refreshed at the expiry deadline and when the workbook data changes through the normal data application path.
- Scheduled repeaters require template runtime 1.3.1. The installer version follows the separate release process.
