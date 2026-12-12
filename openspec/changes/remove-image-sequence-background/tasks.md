## 1. Implementation

- [x] 1.1 Use one Project Assets sequence action with file and folder pickers in the dialog.
- [x] 1.2 Add the original and result previews, color sampling, tolerance, edge softness and edge-connected controls.
- [x] 1.3 Convert the full-resolution frames to transparent PNGs in a single ZIP with progress, cancellation and actionable errors.
- [x] Default to all matching pixels and constrain edge softness to the tolerance range.
- [x] Add a shared crop rectangle with optional color removal.
- [x] Move the original and result zoom controls into the captions above their respective previews.
- [x] Give both scrollbars and their intersection an opaque track independent of the comparison backdrop.
- [x] Check the two zoomed frames against a bright solid backdrop and the checkerboard in Chromium.
- [x] Check that Fit honors the intended ratio independently of border and thumbnail rounding. Verify 837 × 471 against a red backdrop, a square control and full-resolution output.
- [x] Add **Aspect ratio** and **Keep**, preset fitting, current-ratio capture, locked pointer and pixel edits, unlock and reset.
- [x] Map locked crops at source pixel scale for preview and conversion across different frame dimensions, independently of color areas.
- [x] Align **Reset crop** with the four pixel inputs and measure their centers in Chromium.
- [x] Verify Escape dismisses the color picker and preserves the editor after entering a color.
- [x] Show **Crop or remove backgrounds…** in the sequence dialog and use the same title in the editor.
- [x] Start with **None**, support **Clear background colour** and preserve source colors until a selection is made.
- [x] Put **Eyedropper** inside the picker, off by default and disarmed on dismissal. Keep **Original** unobstructed.
- [x] Open an empty picker with **Add colour**, create one swatch on first choice and cancel an untouched addition.
- [x] Deselect the active palette chip on a second click, end editing and hide the area overlay.
- [x] Replace the selected swatch on manual edits or subsequent samples, keeping its area and custom settings. Require **Add colour** for another entry.
- [x] Share tolerance, edge softness and scope by default and support **Custom settings**.
- [x] Allow drawing, moving, resizing and clearing a relative rectangle per swatch independently of crop, with pixel inputs during area editing.
- [x] Test connectivity on the original frame separately for each color, limit its output to its area and apply the strongest removal once before cropping.
- [x] Explain the selected scope and offer **Use all matching pixels** when the sampled area is enclosed.
- [x] Add **First frame**, **Previous frame** and **Next frame** icon buttons with tooltips and a position indicator beside **Preview frame**.
- [x] Show the Original preview level between **Zoom out** and **Zoom in** icons with a limit at each end.
- [x] Add **Preview background colour** and **Checkerboard** to the result caption, with the background confined to the result for this editor session.
- [x] Keep both preview frames stable and verify their geometry across zoom levels, including with crop enabled.
- [x] Reuse the prepared PNGs for direct Project Assets import and ZIP download.
- [x] Pass prepared numbered PNGs to the usual video sequence review.

## 2. Verification

- [x] 2.1 Verify color removal, edge connectivity and preservation of source alpha.
- [x] Verify enclosed colors are eligible by default, sampled colors are removed and opacity is
      retained beyond tolerance.
- [x] Verify crop position across different frame sizes and crop-only output.
- [x] Verify each zoom group is in its own caption above the corresponding preview, with equal and stable preview geometry.
- [x] Verify centered preset fitting, **Original**, **Custom**, opposite-corner anchoring, paired W/H edits, X/Y movement, **Free**, **Reset crop** and disabling **Crop**.
- [x] Verify locked ratio, relative center, source pixel rounding and matching preview and PNG bounds across different frame sizes. Check that color areas remain independent.
- [x] Verify edge connectivity is based on the full frame when combining keying with crop.
- [x] Verify the entry label and editor title, default **None**, explicit color selection and clearing, including preview and PNG alpha.
- [x] Verify ordinary clicks and crop gestures never sample, the eyedropper starts off in the picker and Escape or outside dismissal disarms it.
- [x] Verify cancelling an empty **Add colour** preserves all swatches and prepared output. Check that the first choice adds one swatch and later samples or manual edits replace it, preserving area and custom settings.
- [x] Verify deselection and reselection preserve the palette, active effects, area settings and prepared PNGs. Confirm **Clear background colour** still removes only the active entry.
- [x] Verify existing swatch editing and deletion, explicit additions of identical colors and independent areas across frame sizes.
- [x] Verify custom settings start from the shared values, remain independent and return to current shared values without resetting the area.
- [x] Verify per-color edge connectivity and the original alpha under overlapping, feathered and duplicate samples in preview and PNGs.
- [x] Verify frame controls, position, synchronized previews, endpoint and single-frame limits, and preservation of colors, areas, crop, zoom and prepared PNGs during navigation.
- [x] Verify **Result zoom** at **Fit**, **2×** and **4×**, independent scrolling and stable preview frames with and without crop. Confirm that the original view, palette, removal settings, crop and prepared PNGs remain unchanged.
- [x] Verify the result background across frame and crop changes, checkerboard reset and retention of original colors, palette and prepared PNGs with alpha.
- [x] Verify the enclosed sample notice and that **Use all matching pixels** removes the sample without another selection.
- [x] Verify the **Fit**, **2×** and **4×** steps and button limits, exact color sampling after scrolling the magnified Original preview, pointer resize and
      movement of the crop, and original export dimensions after returning to Fit.
- [x] Verify direct import of the cropped PNGs under their frame filenames and that the ZIP preserves
      the original names, dimensions and alpha when no crop is applied.
- [x] Verify **Use for video…** retains the chosen frame rate and shows the processed PNGs as first
      and last frames in the ordinary sequence review.
- [x] 2.2 Verify both sequence pickers, the background editor's shared selection, and the PNG ZIP in Chromium.
      The save and download paths wrote identical bytes and preserved frame names, dimensions and source alpha.
- [x] Verify actual first and last thumbnails, active sequence changes and a single selected frame in Chromium.
- [x] Verify numbered JPEG and WebP sequences produce playable video assets in Chromium.
      The first focused Chromium run passed all 27 cases, including decoded video frame order and WebP alpha.
- [x] Check the editor in Chromium with the five 1920 × 1080 Telavat images, the picker open,
      the area handles over the original and a solid preview background. Verify stable zoom with
      crop enabled in a 1280 × 720 viewport.
- [ ] 2.3 Run the full gate and record the carrying Linux Playwright job URL.
