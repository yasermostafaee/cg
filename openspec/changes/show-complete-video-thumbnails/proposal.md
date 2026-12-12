## Why

B-481. A wide video can look empty in Project Assets while the Inspector shows the full lower third. Cropping a wide transparent picture into a square loses graphics placed towards either edge.

## What Changes

Show the complete picture over a transparency grid. When the middle frame has no visible pixels, sample two other points in the clip through the shared poster routine.

## Capabilities

### Modified Capabilities

- `designer-video-element` covers the Project Assets poster in both grid and list.

## Impact

Designer asset thumbnails only. Selected clip timing, placement and output are unchanged.
