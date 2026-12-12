## 1. Implementation

- [x] 1.1 Use one Project Assets sequence action with file and folder pickers in the dialog.
- [x] 1.2 Add the original and result previews, color sampling, tolerance, edge softness and edge-connected controls.
- [x] 1.3 Convert the full-resolution frames to transparent PNGs in a single ZIP with progress, cancellation and actionable errors.
- [x] Default to all matching pixels and constrain edge softness to the tolerance range.
- [x] Add a shared crop rectangle with optional color removal.
- [x] Add Fit, 2× and 4× Original preview zoom with precise color sampling.
- [x] Reuse the prepared PNGs for direct Project Assets import and ZIP download.
- [x] Pass prepared numbered PNGs to the usual video sequence review.

## 2. Verification

- [x] 2.1 Verify color removal, edge connectivity and preservation of source alpha.
- [x] Verify enclosed colors are eligible by default, sampled colors are removed and opacity is
      retained beyond tolerance.
- [x] Verify crop position across different frame sizes and crop-only output.
- [ ] Verify edge connectivity is based on the full frame when combining keying with crop.
- [x] Verify exact color sampling after scrolling the magnified Original preview, pointer resize and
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
- [ ] 2.3 Run the full gate and record the carrying Linux Playwright job URL.
