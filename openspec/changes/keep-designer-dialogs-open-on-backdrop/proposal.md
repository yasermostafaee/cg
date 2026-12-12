## Why

B-480. One stray click outside a dialog discards work such as colour selections, crop coordinates and prepared PNGs.

## What Changes

Keep Designer modal drafts and their parent dialogs mounted on backdrop interaction. Keep the existing explicit actions and Escape.

## Capabilities

### Modified Capabilities

- `designer-shell` supplies shared modal behaviour.

## Impact

Designer only. Menus, popovers and CG Control retain their own dismissal rules.
