## ADDED Requirements

### Requirement: Remove a shared solid background from a batch of images

The Project Assets add menu SHALL offer a single **Image sequence…** entry with **Choose images…** and **Choose folder…** inside its dialog. The dialog SHALL show the common **PNG, JPEG, WebP** format list next to the picker controls. After the author selects supported files, the sequence dialog SHALL offer **Crop or remove backgrounds…**. The **Crop or remove backgrounds** editor SHALL receive the selection directly and allow previewing the supported frames in natural filename order. It SHALL show the original and processed appearance for the active frame.

The palette SHALL start at **None**, preserving source colors and transparency in both the preview and prepared PNGs. **Add colour** SHALL open an empty picker. The first manual or sampled color in that picker SHALL create one active swatch. Closing the empty picker SHALL cancel the addition. Further sampled or manual choices SHALL replace the active color while preserving its area and custom settings. Only an explicit **Add colour** action SHALL create another entry, including an entry of the same color. Selecting an existing **Background colour** swatch SHALL open it for editing. **Clear background colour** SHALL remove only the active entry.

The palette SHALL share **Tolerance**, **Edge softness** and **Remove from** by default. **Custom settings** SHALL copy those current shared values to the active entry and let the author adjust them independently. Turning it off SHALL restore use of the current shared values. Each entry's area SHALL remain independent in either case. **All matching pixels** SHALL be selected initially. The editor SHALL explain the selected scope and indicate when the original image border is unreachable from a sampled area in **Connected to edges** mode. Tolerance SHALL bound the affected color range. Edge softness SHALL feather opacity within that range. Eligible pixels that exactly match a palette color SHALL become transparent.

Clicking the active palette chip again SHALL deselect it, stop editing and hide its area overlay. Deselecting or reselecting a chip SHALL preserve its color, settings, area, applied removal and all prepared output.

The color picker SHALL contain an **Eyedropper** toggle that starts off each time the picker opens. Sampling from **Original** SHALL require **Remove matching colour** and an open picker with **Eyedropper** enabled. The picker SHALL leave **Original** unobstructed. Closing the picker SHALL turn off the eyedropper and retain all chosen colors.

The editor SHALL keep the **Preview frame** filename selector and provide **First frame**, **Previous frame** and **Next frame** icon buttons with matching tooltips alongside it. The editor SHALL show the one-based frame position and total. Navigation SHALL stop at the ends of the selection.

The original and result previews SHALL each support independent magnification and scrolling inside fixed frames. Each figure caption SHALL contain the zoom controls directly above its own preview. The **Result zoom** group SHALL expose **Zoom result in** and **Zoom result out** icon buttons and show the current level. Zooming SHALL affect only the selected view.

#### Scenario: Identify the selected images before removing backgrounds

- **WHEN** the selection contains supported background removal images and no numbered video sequence
- **THEN** the sequence dialog shows the first and last supported images in natural filename order
- **AND** one selected image shows one thumbnail

#### Scenario: Preview and tune the background color

- **WHEN** the author opens **Image sequence…**, chooses image files or a folder and selects **Crop or remove backgrounds…**
- **THEN** the editor title is **Crop or remove backgrounds**
- **AND** the supported frames are available in natural filename order without a second file selection
- **WHEN** the author samples the background color or changes the color, tolerance, or edge softness
- **THEN** the processed preview updates while the source preview remains visible
- **WHEN** the author closes the background editor
- **THEN** the sequence dialog retains the selected files

#### Scenario: Review adjacent frames and return to the first

- **WHEN** the author uses **Next frame**, **Previous frame**, **First frame** or the **Preview frame** selector
- **THEN** the selected filename, original and processed previews and position such as **2 / 5** agree in natural filename order
- **AND** the palette, color areas, crop, zoom and any prepared PNGs remain available
- **WHEN** the first frame is selected
- **THEN** **First frame** and **Previous frame** are disabled
- **WHEN** the last frame is selected
- **THEN** **Next frame** is disabled
- **AND** a single frame leaves all three buttons disabled

#### Scenario: Keep all colors until the author selects one

- **WHEN** the author opens the editor with **Remove matching colour** enabled
- **THEN** **Background colour** shows **None** and the preview and prepared PNGs retain all source colors, including white, and their original alpha
- **WHEN** the author chooses **Add colour**, enters a color, confirms it and presses Escape to dismiss the picker
- **THEN** the editor stays open and shows the chosen color
- **WHEN** the author removes the last palette entry with **Clear background colour**
- **THEN** the color returns to **None**, the current crop stays in place and the next PNGs retain the original colors and alpha within that crop

#### Scenario: Add one color or cancel an empty picker

- **WHEN** the author chooses **Add colour** with an empty or populated palette
- **THEN** an empty picker opens without adding a swatch or changing the result
- **WHEN** the author closes it without choosing a color
- **THEN** the palette, applied settings and any prepared PNGs stay unchanged
- **WHEN** the author chooses **Add colour** and picks a color manually or with the enabled eyedropper
- **THEN** one swatch becomes active and further choices in that picker replace its color
- **AND** choosing **Add colour** again permits a separate entry with the same color

#### Scenario: Sample only when the eyedropper is enabled

- **WHEN** the author opens the picker
- **THEN** **Eyedropper** is off inside the picker and the entire **Original** preview is visible
- **AND** ordinary clicks on the image leave the palette unchanged
- **WHEN** the author enables **Eyedropper** and clicks successive points on **Original**
- **THEN** each sample updates the same swatch and result while the picker stays open
- **WHEN** the author turns **Eyedropper** off, presses Escape or dismisses the picker with an outside click
- **THEN** sampling stops and further image clicks leave the palette unchanged
- **AND** reopening the picker always starts with **Eyedropper** off

#### Scenario: Edit and remove individual palette entries

- **WHEN** the author creates two swatches with **Add colour** and opens the first **Background colour** swatch
- **THEN** the picker edits that swatch
- **WHEN** the author samples a replacement with **Eyedropper** enabled or enters it manually
- **THEN** only that swatch changes color, keeping its area and custom tolerance, edge softness and scope
- **AND** the second swatch retains its own color, area and settings
- **WHEN** the author selects **Clear background colour**
- **THEN** the editor removes only the active entry and preserves the other swatch and its area

#### Scenario: Deselect a swatch while keeping its effect

- **WHEN** the author clicks the active palette chip again
- **THEN** the editor deselects the chip, ends editing and hides the area overlay
- **AND** all palette entries continue to affect the preview and the same prepared PNGs remain available
- **WHEN** the author selects the chip again
- **THEN** its original area and settings are available for editing
- **WHEN** the author selects **Clear background colour**
- **THEN** the active entry alone is removed

#### Scenario: Customize removal settings for one color and return to shared values

- **WHEN** the author enables **Custom settings** for one swatch
- **THEN** its tolerance, edge softness and removal scope start at the current shared values
- **WHEN** the author changes those values for that swatch
- **THEN** other swatches retain their settings and subsequent shared changes leave the custom values intact
- **WHEN** the author disables **Custom settings**
- **THEN** the swatch follows the current shared values again and keeps its area

#### Scenario: Magnify the original image to sample a fine detail

- **WHEN** the author uses the **Zoom in** and **Zoom out** icon buttons for the **Original** preview
- **THEN** the visible level steps between **Fit**, **2×** and **4×**
- **AND** **Zoom out** is disabled at **Fit** and **Zoom in** is disabled at **4×**
- **AND** they can scroll the magnified preview and enable **Eyedropper** in the picker to sample colors from a higher-resolution image
- **AND** changing the zoom alone preserves the palette, color areas, crop and export dimensions

#### Scenario: Inspect the result independently of the original

- **WHEN** the author uses **Zoom result in** and **Zoom result out** in the **Result zoom** group
- **THEN** the visible result level steps between **Fit**, **2×** and **4×**, stopping at each end
- **AND** the magnified result scrolls within its frame, including when a crop is applied
- **AND** the original view keeps its zoom and scroll position
- **AND** the palette, removal settings, color areas, crop and prepared PNGs remain unchanged
- **AND** output dimensions, colors and transparency are independent of result zoom

#### Scenario: Fit a locked crop in a matching preview

- **WHEN** a 16:9 crop rounds to 837 × 471 pixels in a 1920 × 1080 source and the result is shown at Fit
- **THEN** the displayed image meets both vertical edges of the 16:9 preview without a stripe of the comparison color
- **AND** transparent image pixels still show the chosen backdrop and a square crop stays square
- **AND** the output remains 837 × 471 pixels

#### Scenario: Magnify inside either preview

- **WHEN** the editor shows the original and the result
- **THEN** each figure caption places its zoom buttons and level directly above the image they control
- **WHEN** the author changes zoom with or without a crop
- **THEN** the two preview frames keep their positions and equal dimensions throughout zoom changes
- **AND** each image magnifies and scrolls within its own frame independently
- **AND** both scrollbar tracks and their corner stay opaque with a checkerboard or a solid preview color
- **AND** the dialog and its controls stay in place while the preview loads

#### Scenario: Remove a sampled color from enclosed areas or protect those areas explicitly

- **WHEN** the author selects a color that occurs both at the frame boundary and in an area fully enclosed by non-matching subject pixels
- **THEN** the default **All matching pixels** setting removes both matching areas
- **WHEN** the author selects **Connected to edges**
- **THEN** the matching region connected to an outer edge is eligible for removal and the enclosed area is retained

#### Scenario: Remove an enclosed sample without sampling again

- **WHEN** the author samples an enclosed area in **Connected to edges** mode
- **THEN** the editor displays “This sample is enclosed and will stay visible.” beside **Use all matching pixels**
- **WHEN** the author selects **Use all matching pixels**
- **THEN** the scope switches to **All matching pixels** and the selected color becomes transparent in the enclosed area without another click on the image

#### Scenario: Feather matching pixels within the selected tolerance

- **WHEN** the author samples a color and applies a nonzero edge softness
- **THEN** an eligible pixel with precisely that color becomes fully transparent
- **AND** other eligible colors near the tolerance boundary can become partially transparent
- **AND** colors beyond the tolerance retain their original opacity

### Requirement: Inspect transparency against a separate preview background

The result caption SHALL provide a **Preview background colour** picker and a **Checkerboard** button. The result SHALL initially show transparency over a checkerboard. A selected background SHALL remain behind the result while the editor is open, including after switching frames and applying a crop. It SHALL affect the display alone. The original, sampling palette, output colors and alpha, and availability of previously prepared PNGs SHALL remain unchanged.

#### Scenario: Check a transparent result on a solid color

- **WHEN** the author sets **Preview background colour** in the result caption
- **THEN** the selected color shows behind transparent pixels in the result alone
- **AND** changing frames and cropping preserve the selected preview background
- **WHEN** the author selects **Checkerboard**
- **THEN** the result returns to the default checkerboard

#### Scenario: Change the preview background after preparing PNGs

- **WHEN** the author prepares PNGs and then changes or resets the preview background
- **THEN** the same prepared PNGs remain available with their colors and alpha intact
- **AND** the original preview and color removal palette stay unchanged

### Requirement: Limit each palette entry to its own area

Each palette entry SHALL apply to the entire image by default. **Limit to area** SHALL let the author draw, move and resize a rectangle on **Original** for the active entry. The editor SHALL offer X, Y, W and H pixel inputs while editing a drawn rectangle. **Done editing area** SHALL return to the ordinary controls. **Edit area** SHALL reopen that rectangle for adjustment. **Entire image** SHALL remove that entry's restriction. Each area SHALL use the same relative source coordinates on every frame and SHALL leave the crop and image dimensions unchanged.

For **Connected to edges**, each entry SHALL independently use the full source image to find matching areas connected to the original border. Its rectangle SHALL limit only where that entry can remove color. For each pixel the preview and prepared PNGs SHALL apply the strongest eligible removal once to the original alpha, then apply any crop.

#### Scenario: Remove the same color in two separate areas

- **WHEN** the author uses **Add colour** twice to choose the same color and **Limit to area** to draw a separate rectangle for each swatch
- **THEN** matching pixels inside either rectangle become transparent and matching pixels outside both keep their original alpha
- **WHEN** the author selects **Done editing area**
- **THEN** the ordinary controls return with the rectangle still applied
- **WHEN** the author chooses **Edit area** to move or resize one rectangle using its handles or the X, Y, W and H pixel inputs
- **THEN** the other area and the crop stay unchanged and each frame uses the updated relative rectangle at its own dimensions
- **WHEN** the author chooses **Entire image**
- **THEN** only the active entry returns to the full frame

#### Scenario: Test each color against the original border before restricting its output

- **WHEN** an eligible color in **Connected to edges** mode reaches the source border through matching pixels outside its rectangle
- **THEN** removal applies inside the rectangle and the connecting pixels outside it are preserved
- **AND** touching the rectangle or crop edge alone, or connecting through a different palette color, never qualifies an enclosed region

#### Scenario: Apply the strongest removal once before cropping

- **WHEN** more than one eligible entry partially removes the same pixel
- **THEN** the preview and prepared PNGs reduce its original alpha once by the strongest match, independent of palette order or duplicate samples
- **AND** any crop is applied after color removal

### Requirement: Crop every selected image to a common relative rectangle

The editor SHALL offer a **Crop** option with a movable and resizable rectangle over the original
preview, pixel controls for its position and size, and a **Reset crop** action. The processed
preview SHALL show the cropped result. In **Free** mode, the chosen rectangle SHALL use the
same relative source coordinates across frames of different sizes. During export, any
background removal SHALL run against the full image before cropping. The crop SHALL keep the
source pixel scale. **Remove matching colour** SHALL be enabled initially and can be turned off
to crop without keying.

The **Aspect ratio** selector SHALL offer **Free**, **Original**, **1:1**, **16:9**, **9:16**, **4:3** and **3:4**. **Keep** SHALL lock the current crop's width-to-height ratio in pixels. A captured ratio outside the presets SHALL display **Custom**. A locked crop SHALL preserve its relative center and fit its pixel ratio within the mapped crop on each frame, subject to whole-pixel rounding. The lock SHALL leave **Limit to area** rectangles independent.

#### Scenario: Fit an aspect ratio inside the current crop

- **WHEN** the author enables **Crop**
- **THEN** the full frame starts at **Free** with **Keep** unchecked
- **WHEN** the author chooses a ratio preset, including **Original** for the current source frame's pixel ratio
- **THEN** **Keep** is checked and the crop becomes the largest centered rectangle with that ratio inside the current crop

#### Scenario: Lock the current crop and adjust it

- **WHEN** the author checks **Keep** on a free crop
- **THEN** the current rectangle stays in place and the chosen pixel ratio is locked, showing **Custom** for a non-preset ratio
- **WHEN** the author resizes a corner
- **THEN** the opposite corner stays fixed and the crop keeps its ratio inside the image
- **WHEN** the author changes W or H
- **THEN** the other dimension follows the ratio while X and Y edits only move the crop
- **WHEN** the author clears **Keep** or chooses **Free**
- **THEN** width and height can change independently

#### Scenario: Keep a locked pixel ratio across frame sizes

- **WHEN** the author previews and prepares images of different proportions with a locked crop
- **THEN** each frame uses the mapped relative center and a fitted rectangle with the locked pixel ratio, allowing for whole-pixel rounding
- **AND** the processed preview and PNGs use the same bounds at source pixel scale
- **AND** the crop lock leaves each color's **Limit to area** rectangle unchanged

#### Scenario: Reset or disable the crop

- **WHEN** the author selects **Reset crop** or turns off **Crop**
- **THEN** the full frame is restored and the ratio lock is cleared
- **AND** the next crop starts at **Free** with **Keep** unchecked

#### Scenario: Align the reset action with the crop inputs

- **WHEN** the crop controls fit on one row
- **THEN** the center of **Reset crop** aligns vertically with the centers of the X, Y, W and H input boxes

#### Scenario: Sample a color while the crop overlay is active

- **WHEN** the picker is closed or **Eyedropper** is off and the author clicks inside the crop
- **THEN** the palette stays as set
- **WHEN** **Eyedropper** is enabled in the picker and the author clicks the original image inside or outside the crop rectangle
- **THEN** the editor uses the sampled color for the swatch being added or edited and keeps the crop rectangle unchanged
- **WHEN** the author drags the crop or clicks or drags a resize handle with the picker open or closed
- **THEN** the crop controls work normally, the palette stays as set and the picker stays in its current state

#### Scenario: Apply one crop to differently sized frames

- **WHEN** the author chooses a free crop rectangle and previews a different frame
- **THEN** the rectangle covers the same relative region of that frame
- **AND** each PNG contains that region at its original pixel scale

#### Scenario: Keep source-edge connectivity when cropping

- **WHEN** the author combines a crop with **Connected to edges**
- **THEN** the color removal uses the original image's outer edges to determine connectivity

#### Scenario: Crop without removing a color

- **WHEN** the author enables crop and turns off **Remove matching colour**
- **THEN** the result retains the original colors and transparency inside the selected rectangle

### Requirement: Import or download the processed PNGs

Designer SHALL apply the chosen settings on the device through **Prepare PNGs**. Once all frames
have been processed, **Import images** SHALL be the primary action and add the processed PNGs
directly into Project Assets. **Download PNG ZIP** SHALL save the images together.
**Use for video…** SHALL be available only when the batch contains a sequence of at least two
numbered PNGs. It SHALL pass the images to the video sequence step. These actions SHALL reuse the same
prepared frames. Each PNG SHALL keep its source filename stem and use the original dimensions
when crop is off. The conversion SHALL preserve transparency in every retained source pixel by
applying the color key as a reduction in opacity. The tool SHALL show progress and allow
cancellation during processing. It SHALL refuse duplicate output names and identify any
conversion failure before making the batch available.

#### Scenario: Import prepared images into the project

- **WHEN** the author selects **Import images** after preparation
- **THEN** Designer adds the prepared PNGs through the ordinary Project Assets image import
- **AND** newly added image assets use the prepared filenames with their original stems and numbering
- **AND** image import applies the existing asset deduplication behavior and preserves the source files

#### Scenario: Review the prepared numbered frames before video conversion

- **WHEN** a prepared batch contains a sequence of at least two numbered PNGs and the author
  selects **Use for video…**
- **THEN** the standard Image sequence dialog opens on the prepared files and retains the chosen frame rate
- **AND** the initial sequence choice is recalculated from those files
- **AND** the author can review the sequence before selecting **Import as video…**

#### Scenario: Export a successfully processed selection

- **WHEN** the author selects **Prepare PNGs**
- **THEN** Designer shows progress while converting the frames
- **WHEN** conversion finishes and the author selects **Download PNG ZIP**
- **THEN** Designer downloads the archive
- **AND** the downloaded ZIP contains one PNG with alpha per source frame, with its source filename stem and numbering
- **AND** output dimensions follow the crop when enabled and the original frame dimensions when crop is off
- **AND** the original image files are preserved

#### Scenario: Cancel or correct a batch without downloading partial output

- **WHEN** the author cancels conversion
- **THEN** Designer does not make a partial batch available for import or download
- **WHEN** an input cannot be converted or two files would produce the same PNG name
- **THEN** Designer identifies the problem and leaves the batch unavailable for import or download
