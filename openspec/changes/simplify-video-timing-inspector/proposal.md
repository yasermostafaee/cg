## Why

B-489. Manual phase fields distracted from Follow composition. After trying the timing editor, the owner requested removing Add phase marks and both manual fields from Video, including after Detach.

## What Changes

Show a single Follow action on new videos. Identify existing saved timing without editing it. Use Follow composition as the only available timing action on a detached clip.

## Capabilities

### Modified Capabilities

- `designer-video-element` keeps legacy clip timing without exposing manual fields.

## Impact

Designer Inspector, guide, DOM and browser tests. No stored timing, playback schema or Lottie changes.
