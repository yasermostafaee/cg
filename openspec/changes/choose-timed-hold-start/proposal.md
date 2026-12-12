## Why

D-226. A timed Loop middle could jump directly to the exit when the timer expired. Authors need to choose which marker starts the timer and see the same uninterrupted picture in the editing canvas, Preview and on air.

## What Changes

- Offer Auto, Hold start and Outro start for timed Holds. Auto follows the selected Hold behaviour.
- Count the opening Middle pass when the timer starts at Hold start. Complete any active pass once before playing the Outro.
- Apply the same plan to Freeze, real media and native animation, empty-content fallback, preview timing and exports.

## Capabilities

### Modified Capabilities

- `designer-playout-lifecycle` defines timed playback and marker defaults.

## Impact

Shared schema and minimum runtime, Designer, template runtime and both exported players. Existing projects need no migration.
