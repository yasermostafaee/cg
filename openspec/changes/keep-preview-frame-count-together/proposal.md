## Why

B-478. A fixed width in Preview breaks longer frame counts across lines.

## What Changes

Let the frame value reserve space for all digits. Keep the name and elapsed value readable at narrow widths.

## Capabilities

### New Capabilities

- `designer-preview` extends the D-182 status display contract with layout coverage.

## Impact

Designer Preview layout only. Frame reporting, elapsed time and export stay unchanged.
