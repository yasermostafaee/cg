## Why

D-228. Authors want to time the exit of a background video in milliseconds. One frame at 25 fps lasts twice as long as a frame at 50 fps.

## What Changes

Use integer milliseconds in the Follow video Inspector. Preserve frame delays in old projects and require compatible playback for newly authored millisecond delays.

## Capabilities

### Modified Capabilities

- `designer-playout-lifecycle` defines the delay relative to the composition Outro in B-431.

## Impact

Shared Video schema, playback timing and compatibility, Inspector and regression coverage. The B-431 browser fixture will enter 600 ms to retain the original 30-frame delay at 50 fps.
