## Why

B-479. A Stop before Hold can skip an unchecked element’s exit. Rehearse also jumps to the end of a lifespan-only Outro while the picture is still visible.

## What Changes

Follow the actual exit and settle on completion. Give unchecked Loop middle elements their one-shot exit if Hold has not started yet.

## Capabilities

### Modified Capabilities

- `designer-playout-lifecycle` covers the D-187 and D-199 Stop boundary.

## Impact

Designer Canvas and the shared playout controller. No schema or command changes.
