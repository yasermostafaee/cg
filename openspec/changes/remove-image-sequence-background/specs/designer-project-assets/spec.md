## ADDED Requirements

### Requirement: Remove a shared solid background from a batch of images

The Project Assets add menu SHALL offer a single **Image sequence…** entry with **Choose images…** and **Choose folder…** inside its dialog. The dialog SHALL show the common **PNG, JPEG, WebP** format list next to the picker controls. After the author selects supported files, the sequence dialog SHALL offer **Remove backgrounds…**. The editor SHALL receive the selection directly and allow previewing the supported frames in natural filename order. It SHALL show the original and processed appearance for the active frame. The author SHALL be able to sample a color from the original preview or set it directly, adjust the color tolerance and edge softness, and set **Remove from** to **All matching pixels** or **Connected to edges**. **All matching pixels** SHALL be selected initially. Tolerance SHALL bound the affected color range. Edge softness SHALL feather opacity within that range. Eligible pixels that exactly match the selected color SHALL become transparent.

#### Scenario: Identify the selected images before removing backgrounds

- **WHEN** the selection contains supported background removal images and no numbered video sequence
- **THEN** the sequence dialog shows the first and last supported images in natural filename order
- **AND** one selected image shows one thumbnail

#### Scenario: Preview and tune the background color

- **WHEN** the author opens **Image sequence…**, chooses image files or a folder and selects **Remove backgrounds…**
- **THEN** the supported frames are available in natural filename order without a second file selection
- **WHEN** the author samples the background color or changes the color, tolerance, or edge softness
- **THEN** the processed preview updates while the source preview remains visible
- **WHEN** the author closes the background editor
- **THEN** the sequence dialog retains the selected files

#### Scenario: Magnify the original image to sample a fine detail

- **WHEN** the author switches the **Original** preview's **Zoom** control from **Fit** to **2×** or **4×**
- **THEN** they can scroll the magnified preview and sample colors from a higher-resolution image
- **AND** changing the zoom alone preserves the selected color, crop and export dimensions

#### Scenario: Remove a sampled color from enclosed areas or protect those areas explicitly

- **WHEN** a frame contains matching backdrop pixels at its boundary and a matching area fully enclosed by non-matching subject pixels
- **THEN** the default **All matching pixels** setting removes both matching areas
- **WHEN** the author selects **Connected to edges**
- **THEN** the matching region connected to an outer edge is eligible for removal and the enclosed area is retained

#### Scenario: Feather matching pixels within the selected tolerance

- **WHEN** the author samples a color and applies a nonzero edge softness
- **THEN** an eligible pixel with precisely that color becomes fully transparent
- **AND** other eligible colors near the tolerance boundary can become partially transparent
- **AND** colors beyond the tolerance retain their original opacity

### Requirement: Crop every selected image to a common relative rectangle

The editor SHALL offer a **Crop** option with a movable and resizable rectangle over the original
preview, pixel controls for its position and size, and a **Reset crop** action. The processed
preview SHALL show the cropped result. The chosen rectangle SHALL be relative to the source
dimensions, so the same crop applies across frames of different sizes. During export, any
background removal SHALL run against the full image before cropping. The crop SHALL keep the
source pixel scale. **Remove matching colour** SHALL be enabled initially and can be turned off
to crop without keying.

#### Scenario: Sample a color while the crop overlay is active

- **WHEN** the author uses a stationary click in the crop rectangle while color removal is enabled
- **THEN** the editor samples the color of the original image at that point and keeps the crop rectangle unchanged
- **WHEN** the author drags the crop or clicks or drags a resize handle
- **THEN** the selected color stays as set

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
