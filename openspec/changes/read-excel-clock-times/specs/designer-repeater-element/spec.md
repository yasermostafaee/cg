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

### Requirement: Browser sample saving distinguishes a written file from a download

Designer SHALL attach the selected file for Reload only after writing it successfully or after
the author explicitly selects a readable copy. If the browser denies a filesystem write or
does not provide a save picker, Designer SHALL start a download using the same sample bytes
and expose the action to connect the downloaded file. Cancellation SHALL leave the current
connection and disk contents unchanged. A denied save SHALL preserve any prior connection.

#### Scenario: An Excel workbook is locked when saved from the browser

- **WHEN** the author uses Save and connect and the browser denies writing the picked workbook
- **THEN** Designer starts a download containing the populated native date-and-time cells
- **AND** it keeps the current connection and explains how to open the downloaded workbook
- **AND** explicitly connecting that file makes it available under Reload
