## ADDED Requirements

### Requirement: Remove a shared solid background from a batch of images

The Project Assets add menu SHALL offer a single **Image sequence…** entry with **Choose images…** and **Choose folder…** inside its dialog. The dialog SHALL show the common **PNG, JPEG, WebP** format list next to the picker controls. After the author selects supported files, the sequence dialog SHALL offer **Crop or remove backgrounds…**. The **Crop or remove backgrounds** editor SHALL receive the selection directly and allow previewing the supported frames in natural filename order. It SHALL show the original and processed appearance for the active frame.

The palette SHALL start at **None**, preserving source colors and transparency in both the preview and prepared PNGs. Each image sample SHALL add a separate selectable swatch, even for an identical color. Manual picker input SHALL edit the active entry or create the first entry if the palette is empty. **Clear background colour** SHALL remove only the active entry.

The palette SHALL share **Tolerance**, **Edge softness** and **Remove from** by default. **Custom settings** SHALL copy those current shared values to the active entry and let the author adjust them independently. Turning it off SHALL restore use of the current shared values. Each entry's area SHALL remain independent in either case. **All matching pixels** SHALL be selected initially. The editor SHALL explain the selected scope and indicate when the original image border is unreachable from a sampled area in **Connected to edges** mode. Tolerance SHALL bound the affected color range. Edge softness SHALL feather opacity within that range. Eligible pixels that exactly match a palette color SHALL become transparent.

Sampling from **Original** SHALL be active only while the color picker is open and **Remove matching colour** is enabled. Both the **Background colour** swatch and the adjacent **Eyedropper** icon SHALL open the picker. It SHALL leave the entire **Original** preview unobstructed. Closing the picker SHALL stop sampling and retain the palette.

The editor SHALL keep the **Preview frame** filename selector and provide **First frame**, **Previous frame** and **Next frame** icon buttons with matching tooltips alongside it. The editor SHALL show the one-based frame position and total. Navigation SHALL stop at the ends of the selection.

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
- **WHEN** the author enters a color, confirms it and presses Escape to dismiss the picker
- **THEN** the editor stays open and shows the chosen color
- **WHEN** the author removes the last palette entry with **Clear background colour**
- **THEN** the color returns to **None**, the current crop stays in place and the next PNGs retain the original colors and alpha within that crop

#### Scenario: Sample repeatedly only while the picker is open

- **WHEN** **Remove matching colour** is enabled and the author clicks **Original** with the picker closed
- **THEN** the selected color stays unchanged, including when it is **None**
- **WHEN** the author opens the picker with either the **Background colour** swatch or **Eyedropper**
- **THEN** the picker leaves the entire **Original** preview visible
- **WHEN** the author clicks successive points on **Original**
- **THEN** each click adds the sampled color as a separate active entry and updates the combined result while the picker stays open
- **WHEN** the author uses the same trigger again, presses Escape or clicks outside the picker and **Original**
- **THEN** the picker closes, the editor retains every color and further image clicks leave the palette unchanged

#### Scenario: Edit and remove individual palette entries

- **WHEN** the author enters a color manually with the palette at **None**
- **THEN** the editor adds the first swatch
- **WHEN** the author samples a second color, selects the first swatch and changes its value manually
- **THEN** only that swatch changes and both entries use the same tolerance, edge softness and removal scope
- **WHEN** the author selects **Clear background colour**
- **THEN** the editor removes only the active entry and preserves the other swatch and its area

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
- **AND** they can scroll the magnified preview and open the picker to sample colors from a higher-resolution image
- **AND** changing the zoom alone preserves the palette, color areas, crop and export dimensions

#### Scenario: Magnify inside the original preview

- **WHEN** the author changes zoom with or without a crop
- **THEN** the two preview frames keep their positions and equal dimensions throughout zoom changes
- **AND** only the original image magnifies and scrolls within its frame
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

- **WHEN** the author samples the same color twice and uses **Limit to area** to draw a separate rectangle for each swatch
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
preview SHALL show the cropped result. The chosen rectangle SHALL be relative to the source
dimensions, so the same crop applies across frames of different sizes. During export, any
background removal SHALL run against the full image before cropping. The crop SHALL keep the
source pixel scale. **Remove matching colour** SHALL be enabled initially and can be turned off
to crop without keying.

#### Scenario: Align the reset action with the crop inputs

- **WHEN** the crop controls fit on one row
- **THEN** the center of **Reset crop** aligns vertically with the centers of the X, Y, W and H input boxes

#### Scenario: Sample a color while the crop overlay is active

- **WHEN** the picker is closed and the author clicks inside the crop
- **THEN** the palette stays as set
- **WHEN** the picker is open and the author clicks the original image inside or outside the crop rectangle
- **THEN** the editor adds the original color at that point to the palette and keeps the crop rectangle unchanged
- **WHEN** the author drags the crop or clicks or drags a resize handle with the picker open or closed
- **THEN** the crop controls work normally, the palette stays as set and the picker stays in its current state

#### Scenario: Apply one crop to differently sized frames

- **WHEN** the author chooses a crop rectangle and previews a different frame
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
