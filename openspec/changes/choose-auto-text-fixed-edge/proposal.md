## Why

D-227. A Persian lower third shrinks toward the left in Preview when its author expects the right edge to stay put. Reading direction, alignment within a line and the fixed point of the box serve different purposes.

## What Changes

Allow the author of an Auto text element to keep its left edge, centre or right edge in place. Keep existing projects on their former direction-based default until a choice is saved.

## Capabilities

### Modified Capabilities

- `designer-text-autosize` defines the horizontal anchor, canvas geometry and playback.

## Impact

Shared scene schema, compatible runtime version, Designer Inspector, canvas, Preview and export. No new operator override.
