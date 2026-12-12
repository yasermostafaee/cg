## Why

B-488. Editing an Auto title on the canvas gives it the old fixed dimensions until the edit ends. A long line can wrap and the outline no longer shows how much room the text needs.

## What Changes

Size the editing box to the current draft. Keep the chosen horizontal anchor still as the draft grows or shrinks.

## Capabilities

### Modified Capabilities

- `designer-text-autosize` covers the Auto text box during inline editing.

## Impact

Designer canvas inline editing only. Existing projects and exported templates keep the same data.
