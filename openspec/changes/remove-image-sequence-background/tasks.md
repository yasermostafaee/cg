## 1. Implementation

- [x] 1.1 Use one Project Assets sequence action with file and folder pickers in the dialog.
- [x] 1.2 Add the original and result previews, color sampling, tolerance, edge softness and edge-connected controls.
- [x] 1.3 Convert the full-resolution frames to transparent PNGs in a single ZIP with progress, cancellation and actionable errors.

## 2. Verification

- [x] 2.1 Verify color removal, edge connectivity and preservation of source alpha.
- [x] 2.2 Verify both sequence pickers, the background editor's shared selection, and the PNG ZIP in Chromium.
      The save and download paths wrote identical bytes and preserved frame names, dimensions and source alpha.
- [x] Verify actual first and last thumbnails, active sequence changes and a single selected frame in Chromium.
- [x] Verify numbered JPEG and WebP sequences produce playable video assets in Chromium.
      The final focused Chromium run passed all 27 cases, including decoded video frame order and WebP alpha.
- [ ] 2.3 Run the full gate and record the carrying Linux Playwright job URL.
