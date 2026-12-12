## Why

Image sequences often share a solid backdrop. Preparing each frame separately takes time and makes the transparency inconsistent across frames.

## What Changes

- Open the file and folder pickers from one **Image sequence…** entry in Project Assets.
- Use PNG, JPEG and WebP for both numbered video sequences and background removal.
- Offer **Remove backgrounds…** from the sequence dialog. Pass the selected supported files directly to its original and result previews.
- Let the author sample the background color or enter it directly, then adjust the color tolerance, edge softness and whether to limit removal to matching areas connected to the image boundary.
- Apply those settings locally to the batch and download a ZIP containing the resulting transparent PNGs.

## Capabilities

- `designer-project-assets`
- `designer-video-element`

## Impact

CG Designer uses one sequence dialog for video import and image preparation. Input files are read locally and the background tool produces a separate ZIP with a PNG for each supported frame.
