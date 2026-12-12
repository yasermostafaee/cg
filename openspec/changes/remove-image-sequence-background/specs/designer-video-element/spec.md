## MODIFIED Requirements

### Requirement: A numbered image sequence SHALL import as ONE video asset and ONE video element

The Assets panel SHALL offer **Image sequence…**. Its dialog SHALL offer **Choose images…** and
**Choose folder…** for picking numbered PNG, JPEG or WebP frames. **Import as video…** SHALL send the chosen
sequence through the same converter and import modal as a clip. The converter SHALL mount the
frames without copying them, read them with FFmpeg's `image2` input, conform them to the project's
rate, crop, verify before storage, and produce one `video` asset and one `video` element.
The `.jpg` and `.jpeg` extensions SHALL be treated as the same format for sequence grouping.
Videos already imported from earlier TGA sequences SHALL continue to use their stored video assets.
The asset's optional `sequence` provenance SHALL record the first and last filenames, the
number of frames converted and the chosen rate. If the selection has no supported numbered frame,
the dialog SHALL explain why video import is unavailable and disable **Import as video…**.
The dialog SHALL preview the first and last images of the active numbered sequence. If an image
cannot be decoded for preview, its thumbnail SHALL show that status and retain the filename.

#### Scenario: A folder of frames becomes one video layer

- **WHEN** the author selects **Choose folder…** in **Image sequence** and picks a folder holding
  `f_01.png … f_10.png`, continues and converts
- **THEN** one `video` asset named `f.webm` is stored and one `video` element is placed, and the
  asset's provenance reads `sequence = { firstFile: f_01.png, lastFile: f_10.png, frameCount: 10, fps }`

#### Scenario: The placed element is an ordinary video

- **WHEN** the sequence's element is on the timeline
- **THEN** it is a `video` element with the same phases, hold, scrub, exports and on-air path as any
  imported clip, and the Inspector shows `sequence  N frames · R fps`

#### Scenario: Import numbered JPEG or WebP files as a video

- **WHEN** the author picks numbered JPEG or WebP images and selects **Import as video…**
- **THEN** the same video conversion flow reports the frame size and stores a single video asset

#### Scenario: A pick with no video frames stays in the sequence dialog

- **WHEN** the picked files hold no supported image whose name carries a number
- **THEN** the sequence dialog shows a notice and continues to offer both pickers
- **AND** **Import as video…** is disabled

#### Scenario: Identify the sequence endpoints

- **WHEN** the author picks or changes the active numbered sequence
- **THEN** its first and last frames are shown with their filenames
- **AND** if either preview is unavailable, the dialog still shows that frame's filename and that status

### Requirement: A pick SHALL reach the import however long it takes, and one picture SHALL never silently become a sequence

The picker's input SHALL be held until its pick settles so that garbage collection can take place
while the file dialog is open. The sequence dialog SHALL show the resulting sequence or explain
why it cannot be imported. When only one numbered file is selected, the dialog SHALL offer
**Image…** as the single-picture import path and disable **Import as video…**.

#### Scenario: A long pick still imports

- **WHEN** the author picks a folder of frames and the browser collects garbage while the file
  dialog is open
- **THEN** the sequence dialog receives and shows every eligible frame

#### Scenario: One picture is not a sequence

- **WHEN** the author picks one PNG through **Choose images…** in **Image sequence**
- **THEN** the dialog states that one picture is not a sequence, names **Image…**, and disables
  **Import as video…**

### Requirement: Pictures named by far-apart numbers SHALL NOT be a sequence, and no pick SHALL exhaust the tab

A run of numbered pictures SHALL be one sequence only when its numbers are mostly one after another,
with at most four missing numbers for every picture and a first-to-last span of at most 30,000 frames.
The span SHALL be judged by arithmetic before anything is listed. If the selection has no sequence
because its numbers are far apart or its span is too long, the sequence dialog SHALL explain why and
disable **Import as video…**. A number too long to be counted exactly SHALL NOT be a frame number. The
converter SHALL have a pixel budget equivalent to 3,000 frames of 1920×1080. The sequence dialog
SHALL check that budget from the frames' headers before converting.

#### Scenario: The owner's folder is answered, not crashed on

- **WHEN** the author picks 38 pictures named by 13-digit time stamps via either picker in
  **Image sequence**
- **THEN** the tab stays alive and the sequence dialog says these 38 pictures are numbered far apart
  and are not an image sequence
- **AND** **Import as video…** is disabled

#### Scenario: A held gap is still one sequence

- **WHEN** a folder holds frames 1–100 and 500–600 of one render
- **THEN** they are one sequence of 600 frames, with the gap held

#### Scenario: A sequence over the budget is refused before it starts

- **WHEN** the frames' headers make the job more than the budget
- **THEN** the sequence dialog says how many frames of what size, what fits at that size, and
  disables **Import as video…**
