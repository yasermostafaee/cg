## Why

B-482. A Follow video could skip the entire interval between the Hold and Outro markers. A 50 fps lower third skipped 232 frames before freezing. Adding markers to an already loaded video could also leave the exit invisible. After Auto-out the frame ruler could no longer reveal a video.

## What Changes

Play the marked span once, hold at Outro start, then play the remaining exit on Stop. Label the On hold option **Freeze at stop** and explain the stop position. Keep the decoded picture visible through its exit and restore the requested frame on the first explicit ruler seek after a cleared rehearsal.

## Capabilities

### Modified Capabilities

- `designer-playout-lifecycle` covers the one-pass Middle and manual Stop.

## Impact

Shared lifecycle timing of Follow video, Designer playback help and browser tests. No change to stored values or control commands.
