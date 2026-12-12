## Input and output

The Image sequence dialog holds the selection for both paths. **Import as video…** passes the planned numbered PNG, JPEG or WebP sequence to the video converter. **Remove backgrounds…** passes the same selection to its editor. Closing the editor returns to the active selection and video settings.

Treat the batch as a set of source files. Sort the available frames in natural filename order for preview. Keep all source filename stems, including leading zeroes, and assign each output the `.png` extension. Detect any collisions before producing the archive. Keep every frame at its own decoded dimensions.

## Preview and conversion

Use the same color removal settings for preview pixels and the full-resolution batch. The color tolerance defines the range of colors made transparent. Edge softness fades near matches toward their original alpha. With edge-connected removal enabled, protect isolated matching areas in the subject. Original transparency is the maximum opacity the conversion may retain.

Decode and encode frames one at a time. Show progress and allow the author to cancel the batch. **Prepare PNG ZIP** converts the batch, then **Download PNG ZIP** saves the completed archive. An error identifies the source frame so the author can correct the selection and retry.
