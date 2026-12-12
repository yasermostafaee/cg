## ADDED Requirements

### Requirement: Remove a shared solid background from a batch of images

The Project Assets add menu SHALL offer a single **Image sequence…** entry with **Choose images…** and **Choose folder…** inside its dialog. The dialog SHALL show the common **PNG, JPEG, WebP** format list next to the picker controls. After the author selects supported files, the sequence dialog SHALL offer **Remove backgrounds…**. The editor SHALL receive the selection directly and allow previewing the supported frames in natural filename order. It SHALL show the original and processed appearance for the active frame. The author SHALL be able to sample a color from the original preview or set it directly, adjust the color tolerance and edge softness, and set **Remove from** to **Connected to edges** or **All matching pixels**. **Connected to edges** SHALL be selected initially.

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

#### Scenario: Protect an isolated area of matching color

- **WHEN** a frame contains matching backdrop pixels at its boundary and a matching area fully enclosed by non-matching subject pixels
- **THEN** the default edge-connected setting removes the backdrop and retains the enclosed area
- **WHEN** the author disables the edge-connected setting
- **THEN** the enclosed matching area is also eligible for removal

### Requirement: Download the processed frames as transparent PNGs

Designer SHALL apply the chosen settings on the device through **Prepare PNG ZIP**. Once all frames have been processed, **Download PNG ZIP** SHALL offer a single ZIP holding one PNG with an alpha channel per selected image. Each PNG SHALL keep its source frame's dimensions and filename stem. The conversion SHALL preserve transparency in every original pixel by applying the color key as a reduction in opacity. The tool SHALL show progress and allow cancellation during processing. It SHALL refuse duplicate output names and identify any conversion failure before offering a ZIP.

#### Scenario: Export a successfully processed selection

- **WHEN** the author selects **Prepare PNG ZIP**
- **THEN** Designer shows progress while converting the frames
- **WHEN** conversion finishes and the author selects **Download PNG ZIP**
- **THEN** Designer downloads the archive
- **AND** the downloaded ZIP contains a transparent PNG per source frame at its original dimensions, with its source filename stem and numbering
- **AND** the original image files are preserved

#### Scenario: Cancel or correct a batch without downloading partial output

- **WHEN** the author cancels conversion
- **THEN** Designer offers no partial ZIP
- **WHEN** an input cannot be converted or two files would produce the same PNG name
- **THEN** Designer identifies the problem and offers no partial ZIP
