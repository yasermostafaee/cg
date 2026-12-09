## ADDED Requirements

### Requirement: Repeater workbooks retain native Excel clock and date-and-time values

The shared XLSX importer SHALL interpret numeric cells using their explicit Excel clock-time or
date-and-time formats. A clock time SHALL become `HH:mm` or `HH:mm:ss` in 24-hour form. A date and
time SHALL become `YYYY-MM-DDTHH:mm:ss` using the workbook's 1900 or 1904 date system. The timestamp
SHALL preserve the workbook's wall time for the consuming schedule to interpret in its own timezone.
General, numeric, fraction and identifier cells SHALL retain their existing import behavior.

#### Scenario: An Excel row has both a clock time and a fraction

- **WHEN** an author enters a clock time in the Repeater worksheet and an ordinary fraction in another cell
- **THEN** the clock column imports the corresponding time string and the fraction column retains its numeric value

#### Scenario: An Excel row supplies a date and time for a countdown

- **WHEN** an author enters a date and time together as a native Excel cell
- **THEN** the imported row contains the local timestamp with the same date and time
- **AND** workbooks using either supported date system resolve the same calendar date correctly
