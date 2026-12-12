## Why

B-484. The Rehearse frame count under the canvas wraps after the slash at 1116 px. This status bar is independent of the dedicated Preview dialog fixed in B-478.

## What Changes

Keep the current frame and total together, and let the label sit above them when space is limited.

## Capabilities

### Modified Capabilities

- `designer-animation-timeline` covers the canvas transport readouts.

## Impact

Designer canvas status layout and its browser coverage. No timing changes.
