## Why

Image sequences often share a solid backdrop. Preparing each frame separately takes time and makes the transparency inconsistent across frames.

## What Changes

- Open the file and folder pickers from one **Image sequence…** entry in Project Assets.
- Use PNG, JPEG and WebP for both numbered video sequences and background removal.
- Offer **Remove backgrounds…** from the sequence dialog. Pass the selected supported files directly to its original and result previews.
- Let the author sample the background color or enter it directly, then adjust the color tolerance, edge softness and removal scope.
- Offer an optional crop shared across the selected frames, with color removal optional.
- Prepare the PNG batch locally, then import those images into Project Assets, use a numbered sequence for video, or download the PNGs as a ZIP.

## Capabilities

- `designer-project-assets`
- `designer-video-element`

## Impact

CG Designer uses one sequence dialog for video import and image preparation. The background tool reads the input files locally and prepares a PNG per supported frame for direct import or a ZIP download.
