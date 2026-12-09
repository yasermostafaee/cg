## Why

B-471 reports that desktop PVW retains its previous checkerboard size after maximizing until
pointer activity prompts a repaint.

## What Changes

- Refit the checkerboard and active preview graphics when the panel viewport resizes.
- Preserve the channel aspect ratio and the active rehearsal through maximize and restore.

## Capabilities

### Modified Capabilities

- `runtime-ui`: PVW raster fitting in its panel document.

## Impact

- CG Control's local preview geometry and the Chromium regression for detached panels.
