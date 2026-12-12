## Input and output

The Image sequence dialog holds the selection for both paths. **Import as video…** passes the planned numbered PNG, JPEG or WebP sequence to the video converter. **Remove backgrounds…** passes the same selection to its editor. Closing the editor returns to the active selection and video settings.

Treat the batch as a set of source files. Sort the available frames in natural filename order for preview. Keep all source filename stems, including leading zeroes, and assign each output the `.png` extension. Detect any collisions before producing the archive. Keep every frame at its own decoded dimensions when crop is off.

## Preview and conversion

Use the same color removal settings for preview and the full-resolution batch. The color tolerance
defines the affected range. Edge softness fades near matches toward their original alpha within
that range, beginning at tolerance minus softness or zero, whichever is greater. An exact match
becomes transparent. **All matching pixels** is the initial scope. **Connected to edges** limits
removal to regions connected to the source image border. The output cannot increase source alpha.

Use one normalized crop rectangle for the whole batch. A frame's decoded dimensions determine
its pixel crop. Show the rectangle over the original and the cropped output in the processed
preview. Key the full frame first so cropping does not change which pixels are connected to the
source edges, then retain the requested rectangular region at its original pixel scale. Turning
off **Remove matching colour** keeps only the crop operation.

The Original preview offers Fit, 2× and 4×. Zoomed views use a higher-resolution preview raster
and map pointer sampling within the scrolled image to that raster. Zoom controls the preview
view only. The batch still uses the selected color, normalized crop and source dimensions.

Decode and encode frames one at a time. Show progress and allow the author to cancel the batch.
**Prepare PNGs** retains the resulting files. **Import images** passes them to the ordinary
Project Assets image importer, which applies existing deduplication. **Download PNG ZIP**
packages the same PNGs. **Use for video…** passes a prepared batch with a numbered sequence of
at least two frames back to the standard sequence review. Review starts with the groups found
in the prepared files and keeps the selected frame rate. An error identifies the source frame
so the author can correct the selection and retry.
