## Why

B-492. Under Manual Freeze with automatic Hold start, the runtime can report the Outro boundary at Play while a Follow video advances independently. Rehearse immediately shows that frame.

## What Changes

Use the elapsed-time ruler for independently playing Manual and Static video. Fill gaps between reported frames for partially animated timelines and independent content. Keep authored loop boundaries and use stable frame arithmetic at fractional rates.

## Capabilities

### Modified Capabilities

- `designer-playout-lifecycle` displays the entrance of a Follow video with automatic Hold start.

## Impact

Designer Rehearse and shared frame boundary arithmetic. The video clock, runtime, content scheduling and export stay unchanged.
