## Why

Changing a step to after zero can leave it above At zero in the Steps dialog.
The countdown schema correctly rejects the resulting sequence, so the valid
time edit never reaches the project.

## What Changes

- Place each step in countdown order when its threshold changes and keep it selected.
- Preserve the step's name, changes and transition.
- Keep duplicate thresholds invalid.
- Preserve the selected picture through asset hydration and data updates. An opacity edit shall respect an element's authored hidden state until a step explicitly shows it.

## Capabilities

### Modified Capabilities

- `designer-countdown-steps`: an edited threshold determines the step's position
  in the list, including when it crosses zero.

## Impact

- The Designer Steps dialog, Preview and countdown step effects in the template runtime.
