## Why

D-032. A title enters a 940 by 120 window in child frames 0 to 10. Showing its instance at parent frame 19 currently reveals the settled title. Authors want the same entrance to follow the left edge of an individual layer without changing the source composition.

## What Changes

Add an opt-in per composition instance. When enabled, moving the bar or trimming its left end changes the timing of the inner keyframes. Its right end limits visibility. The source remains shared and editable. Existing placements retain the D-026 zero offset.

## Capabilities

### Modified Capabilities

- `designer-playout-lifecycle` covers the time used when displaying inner keyframes.

## Impact

Shared schema and minimum runtime, Designer instance settings and drill selection, playback and export. Parent transform tracks, content completion, media clocks and Stop policy remain independent.

The owner chose to animate the exit explicitly inside the child. Synchronise that exit to the parent Outro when both are marked.
