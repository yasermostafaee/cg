## Why

Image sequences often share background colors. Preparing each frame separately takes time and makes the transparency inconsistent across frames. Authors also need to protect details that share a background color, crop a whole sequence without losing any colors and see why a sampled detail might remain visible.

## What Changes

- Open the file and folder pickers from one **Image sequence…** entry in Project Assets.
- Use PNG, JPEG and WebP for both numbered video sequences and background removal.
- Offer **Crop or remove backgrounds…** from the sequence dialog. Pass the selected supported files directly to its original and result previews.
- Start with **None**. Use **Add colour** to open an empty picker and create one swatch on the first choice. Closing it untouched cancels the addition.
- Edit an existing **Background colour** swatch by sampling or entering a replacement. Preserve its area and custom settings. Use **Add colour** again for each additional swatch, even for an identical color.
- Put **Eyedropper** inside the picker, initially off. Allow sampling on **Original** only while enabled. Keep the image clear and the crop controls available during sampling.
- Let authors click the active palette chip again to stop editing and hide its area while keeping all effects and prepared images.
- Share tolerance, edge softness and removal scope by default. Allow independent settings and a separate rectangular area for each entry.
- Use the full source image to test edge connectivity separately for each color. Apply the strongest eligible removal once per pixel before cropping.
- Explain the active removal scope and offer **Use all matching pixels** when a sample is enclosed.
- Retain the **Preview frame** filename selector and add icons to step forward, step back and return to the first frame with the current position visible.
- Place the separate zoom icons and magnification level in each caption directly above the preview they control.
- Give the result independent zoom and scrolling so authors can inspect a cropped or transparent detail while keeping the original view in place.
- Let the author inspect transparency against a solid color or checkerboard behind the result without affecting sampling or PNG output.
- Keep both preview frames aligned and stationary when zooming or browsing images.
- Offer an optional crop shared across the selected frames, with color removal optional.
- Add **Aspect ratio** presets and a **Keep** checkbox to lock the current crop proportions across resize gestures, numeric edits and frames with different sizes. Keep color areas independent.
- Align **Reset crop** with the pixel inputs and keep the editor open when Escape dismisses the color picker.
- Prepare the PNG batch locally, then import those images into Project Assets, use a numbered sequence for video, or download the PNGs as a ZIP.

## Capabilities

- `designer-project-assets`
- `designer-video-element`

## Impact

CG Designer uses one sequence dialog for video import and image preparation. The background tool reads the input files locally and prepares a PNG per supported frame for direct import or a ZIP download.
