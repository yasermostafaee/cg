## Why

B-490. With the authored Hold and Outro markers at 19 and 41 in a 50-frame title, the operator expects the still background to remain through the exit. Removing the nested title makes the rectangle vanish when the Outro begins. The timeline and artwork must both follow the actual frames.

## What Changes

Preserve the authored duration of a marked Freeze middle and exit on native artwork. Check the visible picture as well as the frame cursor.

## Capabilities

### Modified Capabilities

- `designer-playout-lifecycle` covers the duration of a marked Freeze.

## Impact

Shared playback runtime, Designer Rehearse and exported playback. Existing scenes need no edits.
