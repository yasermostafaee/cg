## Why

D-225 lets an author give still pictures enough time to read without copying files or calculating a fractional frame rate.

## What Changes

- Offer a common time in seconds or project frames per numbered image, retaining the existing frame rate default.
- Display the video length before encoding and extend a short composition when placing a timed sequence by default.

## Capabilities

### Modified Capabilities

- `designer-video-element` — image sequence timing and placement through the duration guard.

## Impact

Designer import, in-browser conversion, deduplication and placement. The stored result remains an ordinary WebM video.
