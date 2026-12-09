## Why

Changing a step to after zero can leave it above At zero in the Steps dialog.
The countdown schema correctly rejects the resulting sequence, so the valid
time edit never reaches the project.

## What Changes

- Place each step in countdown order when its threshold changes and keep it selected.
- Preserve the step's name, changes and transition.
- Keep duplicate thresholds invalid.

## Capabilities

### Modified Capabilities

- `designer-countdown-steps`: an edited threshold determines the step's position
  in the list, including when it crosses zero.

## Impact

- The Designer Steps dialog and its tests.
- The signed threshold schema and the runtime's Hold at zero behavior are unchanged.
