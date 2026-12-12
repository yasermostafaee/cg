## Input and output

The Image sequence dialog holds the selection for both paths. **Import as video…** passes the planned numbered PNG, JPEG or WebP sequence to the video converter. **Crop or remove backgrounds…** passes the same selection to the **Crop or remove backgrounds** editor. Closing the editor returns to the active selection and video settings.

Treat the batch as a set of source files. Sort the available frames in natural filename order for preview. Keep all source filename stems, including leading zeroes, and assign each output the `.png` extension. Detect any collisions before producing the archive. Keep every frame at its own decoded dimensions when crop is off.

## Preview and conversion

Use the same frame index for the **Preview frame** selector, position and **First frame**, **Previous frame** and **Next frame** buttons. Display the position starting at one. Disable each button when it has no destination, including all three for a single frame. Navigation changes the two previews and preserves the palette, color areas, relative crop, zoom and any prepared PNGs.

Start with **Remove matching colour** enabled, the picker closed and the palette empty (**None**). Skip removal for the preview and full-resolution batch until a color is chosen. **Add colour** opens an empty picker. Defer creating a swatch until the first manual choice or sample. Closing the empty picker cancels the addition and keeps any prepared PNGs. Subsequent choices edit that same entry, preserving its area and custom settings. To create another entry, even with an identical value, use **Add colour** again.

Keep palette selection separate from the entries used to process the images. Clicking the active chip again ends editing, clears the selection and hides its area overlay. All entries continue to contribute to the result. Selecting the chip again restores its controls with the same area and settings. Neither action invalidates prepared PNGs.

Opening an existing **Background colour** swatch edits its value directly. **Clear background colour** removes only the active swatch. Removing the last one restores **None** and keeps the crop. Changes to colors, areas or removal settings invalidate previously prepared PNGs.

Place the **Eyedropper** toggle inside the picker and reset it to off on every opening. Keep the picker clear of **Original**. Sample only on a stationary image click while the eyedropper is enabled, including inside the crop. Moving or resizing the crop works whether the picker is open or closed and leaves the palette unchanged. Keep the picker open for repeated sampling and crop gestures. Escape or outside dismissal closes the picker and disarms the eyedropper. Ordinary image clicks leave the palette unchanged.

Each entry initially follows the shared tolerance, edge softness and removal scope. Enabling **Custom settings** copies the current shared values into that entry. It keeps those values independently until the author disables the option, which restores the current shared settings. Each color retains its own area across both modes.

Use **Limit to area** to draw a rectangle on **Original** for the selected swatch. When a rectangle is present, the author can also set X, Y, W and H in pixels during editing. **Done editing area** returns to the ordinary controls. **Edit area** allows moving or resizing the rectangle again. **Entire image** clears its limit. Store each rectangle relative to the source dimensions, independently of the crop, and map it to each frame for preview and conversion.

Use the same color removal settings for preview and the full-resolution batch. The color tolerance
defines the affected range. Edge softness fades near matches toward their original alpha within
that range, beginning at tolerance minus softness or zero, whichever is greater. An exact match
becomes transparent. **All matching pixels** is the initial scope. **Connected to edges** limits
removal to regions connected to the source image border. Determine connectivity independently for each entry on the unmodified source, even outside that entry's rectangle. The rectangle limits where the resulting removal applies. Apply the strongest eligible reduction once to the original alpha at each pixel so overlapping swatches and repeats never accumulate extra transparency. The output cannot increase source alpha.

Identify the active removal scope beside the control. If **Connected to edges** leaves the sampled area visible because other colors enclose it, show “This sample is enclosed and will stay visible.” **Use all matching pixels** changes only the scope so the author can remove the sample immediately.

Keep **Preview background colour** and **Checkerboard** in the result caption. Start each editor session with a checkerboard. Draw the chosen backdrop behind the result only, including after applying a crop or switching frames. Keep this display choice separate from the source pixels, removal palette, PNG conversion and prepared output state.

Size both preview frames from the available panel width and viewport height. Put each zoom group in the caption directly above its own preview. Give each frame its own zoom and scroll position.
Keep the preview mounted while decoding the next frame or zoom level, with sampling paused until it is ready.

Place crop labels and pixel inputs on separate grid rows. Center **Reset crop** on the input row.
The color picker handles Escape before it can dismiss the enclosing editor.

Use one normalized crop rectangle for the whole batch. **Free** maps its relative bounds to each frame's decoded dimensions. Choosing **Original** captures the source frame's pixel ratio. Choosing it or a numeric preset enables **Keep** and centers the largest matching rectangle inside the current crop. Checking **Keep** directly captures the crop's current pixel ratio without moving the rectangle. Display **Custom** for a ratio outside the presets.

Anchor the opposite corner when resizing a locked crop. Editing W or H adjusts the paired dimension while X and Y move the crop. Selecting **Free** or clearing **Keep** releases the lock. **Reset crop** and turning **Crop** off restore the full frame and clear the lock. These controls affect only the crop and preserve the separate rectangles used by **Limit to area**.

For a locked crop, map the relative center and bounds to each frame and fit the locked pixel ratio within those bounds. Round to source pixels consistently in the preview and prepared PNGs.
Show the rectangle over the original and the cropped output in the processed
preview. Key the full frame first so cropping does not change which pixels are connected to the
source edges, then retain the requested rectangular region at its original pixel scale. Turning
off **Remove matching colour** keeps only the crop operation.

The Original preview shows the current level between **Zoom out** and **Zoom in** icons. Step through **Fit**, **2×** and **4×** and disable each button at its limit. Zoomed views use a higher-resolution preview raster
and map pointer sampling within the scrolled image to that raster. Zoom controls the preview
view only. The batch still uses the palette, color areas, normalized crop and source dimensions.

Use a separate **Result zoom** group with **Zoom result out** and **Zoom result in** icons and a **Fit**, **2×** or **4×** indicator. Magnify the processed result inside its fixed frame, including after a crop. Its view controls leave the original view, sampling coordinates, removal settings, crop, conversion and prepared PNGs untouched.

Decode and encode frames one at a time. Show progress and allow the author to cancel the batch.
**Prepare PNGs** retains the resulting files. **Import images** passes them to the ordinary
Project Assets image importer, which applies existing deduplication. **Download PNG ZIP**
packages the same PNGs. **Use for video…** passes a prepared batch with a numbered sequence of
at least two frames back to the standard sequence review. Review starts with the groups found
in the prepared files and keeps the selected frame rate. An error identifies the source frame
so the author can correct the selection and retry.
