## Why

Changing a step to after zero can leave it above At zero in the Steps dialog.
The countdown schema correctly rejects the resulting sequence, so the valid
time edit never reaches the project.

Authors also need to control how a Step blinks and to see a single group of changes for each
element when editing several properties at once.

## What Changes

- Place each step in countdown order when its threshold changes and keep it selected.
- Preserve the step's name, changes and transition.
- Keep duplicate thresholds invalid.
- Preserve the selected picture through asset hydration and data updates. An opacity edit shall respect an element's authored hidden state until a step explicitly shows it.
- Let an enabled Blink alternate visibility or an applicable colour, with an independent period and duration.
- Group the right-side Changes editor by element and visually distinguish the selected step in the sidebar.

## Capabilities

### Modified Capabilities

- `designer-countdown-steps`: an edited threshold determines the step's position
  in the list, including when it crosses zero. The change also extends authored Blink settings
  and the Steps dialog's layout under D-222.

## Impact

- The Designer Steps dialog, Preview, countdown step effects and export compatibility.
