# Playlist picture behind PVW graphics

## Why

Operators need to rehearse transparent graphics against the selected channel's actual Playlist
picture to check position, contrast and coverage before taking a row to air.

## What changes

- Add a local PVW control for the clean Playlist picture and the transparency checkerboard.
- Keep the chosen background through console restart, maximized PVW and floating PVW. Use the
  checkerboard by default.
- Read the selected channel's clean Playlist picture from its verified active Playout engine.
  Keep the checkerboard visible during reconnects or whenever a clean picture is unavailable.
- Composite the picture behind the existing local graphics. Keep the background silent and the
  monitor control independent of the programme output.

## Capabilities

- `runtime-ui` gains the preview background control, fallback and local composition.
- `runtime-playout-sources` gains the read-only clean Playlist route requirement for PVW.
