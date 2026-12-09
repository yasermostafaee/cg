## Implementation

Lane **FULL**. Workbook import affects persisted row values and playout.

- [x] Read temporal formats from workbook styles and the worksheet's cell, row and column styles.
- [x] Decode clock times and local timestamps using the workbook date system.
- [x] Add real XLSX regression fixtures covering both date systems and ordinary cells.

## Verification

- [x] Verify the focused reader suite and package types on Node 22. All seven reader tests pass.
- [x] Verify the schedule import in Chromium. A real Excel date-and-time cell sets the card's
      displayed time, at-zero artwork and 30-second expiry.
- [x] Verify a denied browser file write downloads the real workbook without changing the current attachment.
      Chromium exercised the download, selecting the file, Reload, and the successful writable file route.
- [ ] Record the carrying Linux gate.
