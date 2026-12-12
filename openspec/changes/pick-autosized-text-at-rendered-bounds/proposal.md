## Why

B-485. Auto text used its old fixed size as a pointer target even after its outline had changed.

## What Changes

Measure the Auto box on pointer interaction and share the geometry with its outline.

## Capabilities

### Modified Capabilities

- `designer-text-autosize` defines how authors work with intrinsic text.

## Impact

Designer and its Chromium regression suite. No project or playout format change.
