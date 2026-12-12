# Designer — backlog

Features for the visual editor (`apps/designer`). See `README.md` for the
format and how Claude processes these.

## [x] D-001 — Image / asset import UI ⟨priority: high⟩ — superseded by D-011 project assets + the asset waves (2026-07-07 review): ProjectAssetsPanel import/list/drag-to-canvas, preview renders via the `assetUrls` blob map, `.vcg`/HTML exports via D-062 (#129)

**What:** A visible "Import image" affordance in the Designer that lets the
operator pick a file, store it, and place it on the canvas as an image element.
**Why:** `AssetStore` and the `assets.import` bridge method already exist, but
the renderer has no button, so images can't be added at all today.
**Acceptance:**

- WHEN the operator clicks "Import image" and picks a file THEN the asset is
  stored in the workspace and appears in the asset list
- WHEN an imported asset is placed THEN an image element referencing it is added
  to the scene and selected
- WHEN the scene is previewed or exported THEN the image renders (asset bytes
  inlined as a data URL in preview; bundled into the `.vcg` on export)
  **Notes:** `AssetStore.importFile` + `bridge.assets.import` exist; preview
  currently skips assets — inline imported bytes as data URLs in
  `src/platform/preview.ts`.

## [!] D-002 — Connect a real on-disk folder (File System Access) ⟨priority: medium⟩ — 2026-07-07 review: the persistence half is superseded by D-088 desktop-style save (per-file FS-Access handles, archive `2026-06-20-desktop-save-mechanism`); KEPT OPEN for the backend-indicator half — on the OPFS/memory tiers a save still lands silently in the browser profile with no UI signal of the active backend

— owner decision 2026-10-14 (DESIGNER-DECISIONS, status corrections): **superseded.** The folder half by D-088 (desktop-style save, archive `2026-06-20-desktop-save-mechanism`); the indicator half by D-150 (archive `2026-08-11-designer-project-package`), whose spec keeps the normal case quiet.

**What:** A "Connect folder" control + an indicator of the active storage
backend (folder / OPFS / memory).
**Why:** `workspace.connectDirectory()` (File System Access) exists but isn't
surfaced; operators can't choose a real library folder.
**Acceptance:**

- WHEN the operator clicks "Connect folder" THEN the browser folder picker opens
  and the chosen folder becomes the project library (remembered next session)
- WHEN no folder is connected THEN the UI shows the current backend (OPFS or memory)
  **Notes:** `connectDirectory()` + handle persistence already in `@cg/storage`.

## [x] D-003 — Replace window.prompt save/export with real dialogs ⟨priority: medium⟩ — superseded by D-088 desktop-style save (#139, archive `2026-06-20-desktop-save-mechanism`): `showSaveFilePicker` Save-As + export dialogs, no `window.prompt` remains (2026-07-07 review)

**What:** Replace the `window.prompt` flows for Save-As and Export with proper
in-app dialogs (and `showSaveFilePicker` where available).
**Why:** `StatusBar` uses `window.prompt` for the save path and the `.vcg`
output name — crude and easy to mis-enter.
**Acceptance:**

- WHEN the operator saves a new project THEN a dialog collects the name/location
  (no `window.prompt`)
- WHEN the operator exports THEN the `.vcg` downloads with a sensible default
  filename and no prompt
  **Notes:** `apps/designer/src/renderer/features/status/StatusBar.tsx`.

## [x] D-004 — Preview font + asset fidelity ⟨priority: medium⟩ — superseded by the preview font + asset inlining (2026-07-07 review): `fonts.css?inline` → `fontsCss` srcdoc injection (#68) + the `assetUrls` blob map (D-040, #131), export parity via D-062 (#129); the remaining `.vcg`-side gap (the package ships no font bytes, so preview↔`.vcg` font parity fails on a machine without the fonts) is tracked by D-121

**What:** Make the live preview match the exported `.vcg` for fonts and assets.
**Why:** The Blob-URL preview inlines the scene but not fonts/assets, so Persian
shaping and images may differ from what the Runtime plays.
**Acceptance:**

- WHEN a scene uses a bundled font THEN the preview renders with that font (not a
  fallback)
- WHEN a scene has image elements THEN the preview shows them
  **Notes:** depends on D-001 for assets; relates to P-001 (offline fonts).

## [ ] D-005 — Elliptical hit-testing for shapes ⟨priority: low⟩

**What:** Select ellipses by their actual elliptical area, not the bounding box.
**Why:** Known limitation from the ellipse change — clicking a bbox corner
outside the ellipse still selects it.
**Acceptance:**

- WHEN the operator clicks inside an ellipse THEN it selects
- WHEN the operator clicks a bbox corner outside the ellipse outline THEN it does
  not select (selects whatever is actually under the cursor)
  **Notes:** `features/canvas/hit-test.ts`. Modifies the `designer-shapes`
  capability (`## MODIFIED Requirements`).

## [x] D-006 — ⟨priority: high⟩ — archived: `openspec/changes/archive/2026-06-15-add-animation-timeline-dock/`

**What:** add layers with framepoint for any shape to make animate
**Why:** I need to make animate by all shaped and this is the main role of this app.
**Acceptance:**

- باید برای هر shape که به صفحه اضافه میکنیم چند لایه از قبیل width, height, positionX, positionY, scaleX, scaleY, rotation, opacity اضافه شود و برای هر لایه بتوانیم روی هر فریم یک پوینت اضافه کنیم و در آن پوینت بشه مقادیر هر لایه را تغییر داد
  برای این کار چند تصویر از یک نرم افزار دیگه قرار میدم که میتونی ایده بگیری ازش
  ابتدای تایملاین یعنی فریم 0 باید بعد از محل قرارگیری لایه ها باشد نه قبل از اونها.
  وقتی روی یک پونت کلیک کرده ایم و زرد رنگ هست اگر مثلا positionx را در آن پوینت تغییر دادیم و پوینتهای دیگری هم داشتیم فقط پوینتی که روی آن قرار داریم باید موقعیتش تقییر کند و موقعیت سایر پونتها ثابت میمونه که این باعث ایجاد انیمیشن میشه.
  هم با زدن آیکون پوینت کنار نام لایه ها میتوان پوینت اضافه کرد هم اگر حداقل یک پوینت در یک لایه از قبل داشتیم و روی فریمی غیر از فریم مربوط به آن پوینت بودیم اگر تغییری مربوط به همان لایه داشتیم مثلا ابتدا در لایه positionx به صورت دستی یعنی با کلیک روی آیکون پوینت کلیک میکنیم و پوینت در محل قرارگیری ایندکس در فریم مربوطه اضافه میشود سپس اگر ایندکس جابجا شده بود و روی فریم دیگری قرار داشت حالا اگر shape مربوطه را درگ کردیم و positionx اون تغییر کرد باید اتوماتیک یک پوینت با مقدار پوزیشن جدید در فریم مربوطه اضافه بشه. این یک مثال بود و برای بقیه لایه ها هم همچین چیزی صادق هست.
  تصاویر نمونه رو که گذاشتم رو بسیار با دقت بالا بررسی کن و نحوه قرارگیری تایملاین در کنار لایه ها و همچنین پنل سمت راست که شامل پراپرتیهای هر shape و یا هر point هست بسته به اینکه چه چیزی انتخاب شده رو با تمام جزییاتشون در نظر بگیر و پیاده سازی کن.
  حتی چینش آیکونها و دکمه ها و حتی تعدادشون به شدت مهم هست ممکنه که در فازهایی که قبلا تعریف کردیم اینها نباشه ولی اینها به شدت مهم هستن و میتونی حتی به فازهایی که از قبل بودن اضافه شون کنی یا فازهای جدید در نظر بگیری انتخابش با خودت.
  کدهای قدیمی هم که قرار دادم برای گرفتن ایده خیلی دقیق بررسی کن برای پیاده کردن انیمیشن و افزودن پوینتها تقریبا خیلی خوب کار میکنن

**Notes:** see these pics: `docs/designer-guide/sample-assets/D-006-pic-*`

see the files inside the: `docs/designer-guide/sample-assets/D-006-old-codes`. these codes had been written by meself for this a few mounths ago but they are uncompele and raw, you can just see them to get an idea and know whay I whant for frame points

## [x] D-007 — redesign style and elements (priority: high) — archived: `openspec/changes/archive/2026-06-15-redesign-studio-loopic-style/`

**What:** change the style like a sample website
**Why:** this website is perfect and finaly we need an app like that with whole the features
**Acceptance:**

- At first page we have the same page. user can select a Demo(sample) project or new project.
- if select a new project show the modal to select size and fps.
- after that we show the studio page.
- you must change all the elements, panels and menu like that webapp.
- we need certeinly the all features like as zoomIn zoomOut the sceen by icons and hold ctrl+mouse scroll also scroll the sceen.
- move tools bar to top of the sceen like the webapp (cursor, rectangle, text, ellipse, hand, image)
- add right click for remove the points.
- and any features you see inside the video.
  **Notes:** see the video: `docs/designer-guide/sample-assets/D-007-video-0`

## [x] D-008 — redesign and reorder style and elements (priority: high) — focused fix, no openspec change; shipped (`ee9bf49`), chrome preserved/extended by D-086/D-095 + D-092 (2026-07-07 review)

**What:** change the position of sceen tools
**Why:** it gets extra space
**Acceptance:**

- for top navbar just put this menu: Home(current it shows as projects), File, Edit, View, Help (we use options for these later)
- on the top of sceen : put zoomIn, zoomOut, percent, +, - , fit on the right side. and shape tools on the left side.
- remove color picker from on top of sceen area. it is also exist in sceen properties area and it's enough
  **Notes:** see the pic: `docs/designer-guide/sample-assets/D-008-pic-0`

## [x] D-009 — redesign and reorder style and elements (priority: high) — focused fix; shipped (`e740fdb`), absorbed by the D-007 redesign + D-048 (#126) + the D-051 registry (2026-07-07 review)

**What:** add other properties for shapes and text
**Why:** we need more properties for make a usefull animation
**Acceptance:**

- see deeply the screenshots and add all new properties and styles.
- add a line between framepoints like the screenshots.
- show the empty point icon for any layer.
- inside the properties area on the right we need separeted point icons for positionX and positionY, width and height, scaleX and scaleY like the screenshots `D-009-pic-2`.
- **Notes:** see all the pics for D-009: `docs/designer-guide/sample-assets/D-009-pic-*`

## [~] D-010 — add new properties (priority: high) — 2026-07-07 review: shipped pre-OpenSpec (`cd44f75`/`b26bb15`/`47443ee`) and absorbed by D-042/D-051/D-057 EXCEPT one gap — the Stroke Linecap control shown in `D-010-pic-2` (the stroke schema has no linecap at all); KEPT OPEN for that

**What:** add other properties for shapes and text on 2 areas: right area and the area on the left of the timeline.
**Why:** we need more properties for make an usefull animation
**Acceptance:**

- see deeply the screenshots and add all new properties and styles.
  1- add Path style, Border radius, Drop Shadow and Filter sections for the shapes.
  2- add Text, Drop Shadow, Text Padding, Border radius and Filter sections for the text.
  **Notes:** see these pics : `docs/designer-guide/sample-assets/D-010-pic-*`

## [x] D-011 — project assets (priority: high) — shipped (`e042a56`/`19827c5`/`44f92aa`); living spec `designer-project-assets` (via D-067), extended by D-040/D-062 (#129)/D-068/D-097 (#175) (2026-07-07 review)

**What:** add new panel for project assets
**Why:** we need this panel to add our resourses like fonts or images for use them inside the project
**Acceptance:**

- add the panel to the left of the sceen panel
- keep the buttons and tools above of the sceen on its panel(sceen panel).
- we can add fonts and images by click on the add icon
- we can drag the images on the assets panel to the sceen and they became like a shape and we can add any points for them.
- if we add any font to assets we can see that font inside the select options font on Text section in properties panel on the right
  **Notes:** see this screenshot : `docs/designer-guide/sample-assets/D-011-pic-0`

## [x] D-012 — Scene active region (resizable play window, total stays) ⟨priority: high⟩ — archived: `openspec/changes/archive/2026-06-03-add-scene-active-region/`

**What:** Dragging the timeline scene bar's right gripper resizes a separate
**active region** (the play / export / preview window) instead of the scene's
total frame count. The ruler keeps its full frame count and the trailing
"remaining" frames stay visible but inactive.
**Why:** Today the scene bar's gripper rewrites `scene.frameRange.out`, which
also drives the ruler/grid/playhead — so resizing instantly shrinks the whole
timeline and the remaining frames vanish. Loopic (reference video) keeps the
total fixed while editing and only narrows the played/exported window.
**Acceptance:**

- WHEN the operator drags the scene bar's right gripper to a shorter frame THEN
  the active region's out-point shrinks but the ruler keeps the full total
  frame count and the trailing frames stay visible (dimmed / inactive)
- WHEN the operator is dragging the gripper THEN the scene's total frame count
  (`frameRange.out`) is not mutated
- WHEN the operator plays or steps THEN the playhead loops within the active
  region, not the full total
- WHEN the scene is exported or previewed THEN only the active-region frames are
  produced
- WHEN the active region is shorter than the total THEN keyframes that sit
  beyond the active out-point stay visible on their tracks but are ignored by
  play / export / preview (kept-but-inactive)
- WHEN the operator changes the Inspector Duration field THEN the total frame
  count changes and the active region is clamped to stay within the new total
  **Notes:** reference video `c:\Users\yaser\OneDrive\Desktop\timeline.mp4`
  (Loopic). Root cause in `TimelineDock.tsx` (`startSceneResize` →
  `setSceneDurationFrames`) + the single `scene.frameRange` doing double duty.
  Add `scene.activeRange` to `@cg/shared-schema`; repoint runtime/export/preview
  play range (`template-runtime/src/runtime.ts:62`) to the active region.

## [x] D-013 — Layer right-click context menu ⟨priority: high⟩ — archived: `openspec/changes/archive/2026-06-03-add-layer-context-menu/`

**What:** Right-clicking a layer (element row) in the timeline opens a context
menu with: **Color** (palette submenu), **Fit workspace**, **Copy**, **Cut**,
**Paste**, **Duplicate**, **Delete**. ("Move to nested composition" is deferred
until nested compositions exist.)
**Why:** Operators need quick per-layer actions without hunting through panels;
matches the reference tool's layer menu.
**Acceptance:**

- WHEN the operator right-clicks a layer row THEN a context menu opens at the
  cursor with Color ▶, Fit workspace, Copy, Cut, Paste, Duplicate, Delete
- WHEN the operator hovers Color and picks a swatch THEN that layer's timeline
  lifespan bar takes the chosen color (persisted on the element)
- WHEN the operator clicks Fit workspace THEN the layer's lifespan is set to span
  the scene's active region
- WHEN the operator clicks Copy/Cut then Paste THEN a fresh clone (new ids) is
  inserted into the timeline; Cut also removes the original; Paste is disabled
  with an empty clipboard
- WHEN the operator clicks Duplicate THEN a clone is inserted right after the
  original in the same layer and selected
- WHEN the operator clicks Delete THEN the layer is removed
- WHEN the operator clicks outside the menu or presses Escape THEN it closes
  **Notes:** see `c:\Users\yaser\OneDrive\Desktop\tc.png`. Scribbled-out items in
  the screenshot are intentionally excluded. Adds `timelineColor` to the element
  base schema; reuses the existing `removeElement` and clipboard-clone helpers.

## [x] D-014 — Stackable keyframes (drag a point onto another keeps both) ⟨priority: high⟩ — archived: `openspec/changes/archive/2026-06-03-add-stacked-keyframes/`

**What:** Dragging a framepoint onto (or past) another no longer deletes the
other — both are kept on the same frame, and points can be stacked further.
Two points on one frame with different values form an instant "step".
**Why:** Today `moveKeyframe` overwrites the destination (and run-over delete),
losing data; the operator wants to pile points on a frame and pull them apart
again.
**Acceptance:**

- WHEN a point is dragged onto a frame that already has one THEN both points
  remain on that frame (neither is deleted)
- WHEN more points are dragged onto the same frame THEN they all stack
- WHEN a stacked point is dragged off THEN it leaves and the others stay
- WHEN a track has two points on the same frame with different values THEN the
  runtime renders an instant jump at that frame (no crash / no NaN)
- WHEN a scene authored before this change is loaded THEN it still validates and
  plays (keyframe ids are assigned on load)
  **Notes:** adds an optional stable `id` to `KeyframeSchema`; timeline drag uses
  a new id-based `moveKeyframeById` (no destination delete); diamonds key + fan by
  id. Selection/edit/delete stay frame-based.

## [x] D-015 — View menu: ruler + snapping toggles ⟨priority: medium⟩ — archived: `openspec/changes/archive/2026-06-15-add-view-menu-ruler-snapping/`

**What:** Add two toggles to the top **View** menu: **Ruler** (show/hide canvas
pixel rulers) and **Snapping** (enable/disable snap-to-edges/centers while
dragging elements on the canvas).
**Why:** Operators need rulers to read positions and snapping to align elements
precisely; the View menu was a disabled placeholder.
**Acceptance:**

- WHEN the operator opens View THEN it shows Ruler and Snapping items, each with
  a checkmark reflecting its current on/off state
- WHEN Ruler is on THEN top + left pixel rulers overlay the canvas, aligned to
  the scene and scaling with zoom / scroll
- WHEN Snapping is on and an element is dragged THEN its edges/center snap to the
  canvas edges/center and to other elements' edges/centers, with guide lines
- WHEN Snapping is off THEN dragging moves freely with no snap or guides
- WHEN the operator drags from the top ruler THEN a horizontal guide is created;
  dragging from the left ruler creates a vertical guide; guides can be moved and
  removed (drop off-canvas / double-click) and elements snap to them
  **Notes:** view prefs live in the store (`rulerVisible`, `snappingEnabled`,
  `snapGuides`, `guides`); no schema change. Smart-guide snapping + guide snap
  targets in `CanvasOverlay` beginDrag; ruler + draggable guides in `CanvasArea`.

## [x] D-016 — Cubic-bézier keyframe easing editor ⟨priority: high⟩ — archived: `openspec/changes/archive/2026-06-15-add-bezier-easing/`

**What:** Replace the keyframe Easing dropdown with a cubic-bézier interpolation
editor — a Preset dropdown, a draggable curve graph (PROGRESS × TIME) with two
control handles, and P1/P2 (X,Y) fields. Keeps element/property/frame/value.
**Why:** Named easings are too coarse; operators need precise per-keyframe
curves like the reference tool.
**Acceptance:**

- WHEN the Keyframe Inspector is open THEN it shows a curve editor with a Preset
  dropdown (Linear, Ease In/Out/In-Out, Sine, Custom), the bézier curve, two
  draggable handles, and editable P1/P2 X/Y fields
- WHEN a preset is chosen THEN the curve + P1/P2 update to that preset
- WHEN a handle is dragged or a P1/P2 field edited THEN the curve updates and the
  preset shows "Custom" if it no longer matches a preset
- WHEN a keyframe has a custom curve THEN the runtime eases its outgoing segment
  through that cubic-bézier (matching the canvas)
- WHEN a scene authored before this change is loaded THEN it still validates and
  plays (named easing used when no bézier is set)
  **Notes:** adds optional `Keyframe.bezier` + a shared `cubicBezierEase` solver and
  `EASING_PRESETS` to `@cg/shared-schema`; runtime + designer interpolation honor
  it; new `EasingEditor.tsx`.

## [x] D-017 — Click-to-open + multi-select keyframes ⟨priority: high⟩ — archived: `openspec/changes/archive/2026-06-15-multi-select-keyframes/`

**What:** A single click on a keyframe point (or the segment between two) opens
the Keyframe Inspector (no double-click). Shift/Ctrl-click adds points to a
multi-selection so easing can be applied to all at once. With >1 selected, the
inspector hides frame/value/property and shows only the easing editor + a
"Remove keyframes" button.
**Why:** Faster editing; batch-easing multiple points together.
**Acceptance:**

- WHEN the operator clicks a point or the segment between two THEN the Keyframe
  Inspector opens for it (single click, no double-click needed)
- WHEN the operator Shift/Ctrl-clicks points THEN they accumulate in the
  selection and all are highlighted
- WHEN more than one point is selected THEN the inspector hides frame/value/
  property and shows only the easing editor (applied to all) and a button
  labelled "Remove keyframes"
- WHEN the operator changes easing with multiple selected THEN every selected
  point gets that curve
- WHEN Delete is pressed THEN all selected points are removed
  **Notes:** store gains `selectedKeyframes` (multi) + `addKeyframeToSelection`;
  supersedes the old single/double-click split from `add-animation-timeline-dock`.

## [x] D-018 — Dynamic text fields (data binding + live preview) ⟨priority: high⟩ — archived: `openspec/changes/archive/2026-06-15-add-dynamic-text-fields/`

**What:** A text element becomes a runtime data field when it's given a **Data
key** in the inspector. Setting the key auto-creates/updates a scene-level
`field` (id = key) and a text `binding` to that element, so `fields[]`+`bindings[]`
stay the single source of truth. Add a "Dynamic / Data" inspector section
(key, title, description, required, type text|number, multiline, min/max length,
pattern, default) and a **preview field form** that edits values live. Also make
the runtime correct for the CasparCG flow: `update()` may arrive before `play()`,
and the legacy XML payload must parse.
**Why:** The editor can render scenes but text can't be driven by data at
playout, and the operator can't try values in the preview. This is the core of a
broadcast CG template.
**Acceptance:**

- WHEN the operator sets a non-empty Data key on a text element THEN a scene
  field (id = key) and a text binding to that element are created and the field
  appears in the Fields list
- WHEN the operator sets a Data key that duplicates an existing field key THEN
  the inspector warns and does not create a conflicting field
- WHEN the operator clears a text element's Data key THEN its backing field and
  binding are removed and the element renders its static text
- WHEN the operator edits a dynamic field's value in the preview form THEN the
  previewed text updates live using the same runtime as on-air
- WHEN `update(data)` is called before `play()` THEN the values are retained and
  applied on play, so order does not matter
- WHEN a payload arrives as CasparCG legacy XML
  (`<templateData><componentData id="KEY"><data id="text" value="V"/></componentData>…`)
  THEN it is parsed to `{KEY:"V"}` and applied; a JSON string or an
  already-parsed object is also accepted; unknown keys are ignored
- WHEN a field has `maxLength` and a longer value arrives THEN the text is
  truncated to `maxLength` and the element's existing auto-size / auto-squeeze
  applies
  **Notes:** Convenience layer over the existing `@cg/shared-schema`
  `fields[]`+`bindings[]` and `@cg/template-runtime` `applyFieldValues` — do NOT
  add a parallel field-on-element model. Inspector "Key" row already = element
  name; call the new concept **Data key**. Runtime fix in
  `packages/template-runtime/src/runtime.ts` (`play()` merge) and
  `adapters/caspar-globals.ts` (XML parse). Preview plumbing already exists
  (`apps/designer/src/platform/preview.ts`, `bridge.preview.update`).
  Change: `openspec/changes/add-dynamic-text-fields/`.

## [x] D-019 — Single-file CasparCG HTML export (+ embedded GDD) ⟨priority: high⟩ — shipped (#70, `fe25427`); exporter extracted into `@cg/single-file-export` (#235, `fd8ee6c`) and reused by the Runtime B-038 delivery

**What:** A "Download HTML" action that exports the current composition as **one
self-contained, `file://`-safe `.html`** to drop into CasparCG's `templates/`:
all CSS/JS inlined, images as base64, fonts as base64 `@font-face`, a classic
(IIFE) build of the shared `@cg/template-runtime`, transparent stage at the
composition resolution, and an embedded **GDD** JSON-schema generated from the
dynamic fields. Reuses the same runtime source as the preview and the `.vcg`.
**Why:** The current `.vcg` `index.html` uses ES-module `import` + `fetch`, which
does not run when loaded as a `file://` template; there is no output you can drop
straight into CasparCG, and no GDD for standard CG clients.
**Acceptance:**

- WHEN the operator clicks "Download HTML" THEN one `.html` downloads with all
  CSS, JS, images (base64) and fonts (base64) inlined and no external references
- WHEN that file is opened directly in Chrome THEN there are no console errors,
  and calling `window.update({…})` then `window.play()` updates and animates (in
  either order)
- WHEN the file is loaded as a CasparCG template and `CG ADD … "{data}" 1` /
  `CG PLAY` / `CG UPDATE` / `CG STOP` are issued THEN the graphic plays, shows the
  ADD data, updates on UPDATE, and exits on STOP (`CG NEXT` is a safe no-op for a
  single-step template)
- WHEN the composition has dynamic fields THEN the exported file embeds a
  `<script name="graphics-data-definition" type="application/json+gdd">` block
  whose JSON-schema lists every dynamic field with the correct `type`/`gddType`
  and `minLength`/`maxLength`/`pattern`/`default`, with required fields in the
  top-level `required` array
- WHEN the same composition is previewed and exported THEN preview behavior
  equals exported-file behavior (shared runtime source)
  **Notes:** Depends on D-018 (dynamic fields + the `play()` fix). Add the IIFE
  runtime build alongside today's ESM bundle (same source, different format);
  feed it via `apps/designer/src/platform/cg-runtime.js`. Keep the GDD generator
  behind a small interface so an OGraf exporter can be added later (do NOT build
  OGraf now). Keep CSS within common CasparCG CEF builds (63 = 2.2, 71 = 2.3.x,
  117 = 2.4.x). Leaves the existing `.vcg` exporter unchanged.
  Change: shipped via PR #70 (the `add-caspar-single-file-export` dir no longer
  exists); the exporter now lives in `@cg/single-file-export` — extraction
  archived at `openspec/changes/archive/2026-07-07-extract-single-file-export/`.

## [x] D-020 — Animation lifecycle + playout timing ⟨priority: high⟩ — archived: `openspec/changes/archive/2026-06-15-add-animation-lifecycle-timing/`

**What:** Give every composition an explicit **IN / HOLD / OUT** lifecycle and a
no-code **playout-timing** config, plus the runtime behavior to execute it. The
author marks an **intro-end** (the hold frame) and an **outro-start** on the
timeline (inside the existing active region); the runtime then plays the intro
once and **holds** (instead of looping the whole range), `stop()` plays the
outro, and new `pause()`/`resume()` freeze/continue the current frame. A
per-composition timing config chooses `manual` (operator drives out),
`auto-out` (hold for T then out), `loop-cycle` (intro→hold(T)→outro repeated N
times or forever), or `content-driven` (duration computed from content — the
crawler; computation delivered by the ticker item). Phase markers + timing
config + the outro duration are exported in the template metadata.
**Why:** This is the foundation every animated template needs and that the
crawler, the looping logo, hold/pause-before-close, and timed auto-out all build
on. The current runtime loops the entire timeline continuously, which is wrong
for a broadcast template that must open, hold, and exit on command. Retrofitting
this later would mean re-authoring every template and reworking the frame driver.
**Acceptance:**

- WHEN the author marks an intro-end and an outro-start on the timeline (within
  the active region) THEN the composition stores them and IN/HOLD/OUT are derived
  with `activeRange.in ≤ introEnd ≤ outroStart ≤ activeRange.out`
- WHEN `play()` runs THEN the intro plays once and the composition holds at the
  hold frame — it does not loop the whole range and does not auto-play the outro
- WHEN `stop()` runs THEN the outro plays from the outro-start to the
  active-region end
- WHEN `pause()` is called THEN the current frame freezes, and `resume()`
  continues from that frame
- WHEN the timing mode is `auto-out` with hold = T THEN after the intro and T ms
  of hold the outro plays automatically
- WHEN the timing mode is `loop-cycle` with hold = T and repeat = N (or infinite)
  THEN the composition repeats intro→hold(T)→outro for N cycles, or until `stop()`
- WHEN a composition with phase markers + timing config is exported THEN the
  template metadata carries the intro/outro frames, the mode, hold, repeat, and
  the **outro duration in ms**
- WHEN the composition is previewed THEN play / hold / pause / auto-out /
  loop-cycle behave identically to the exported file (same runtime source)
  **Notes:** New capability `designer-playout-lifecycle`; phase markers live
  inside `designer-animation-timeline`'s `activeRange` (that spec is not
  modified). Builds on **D-018** (runtime + preview) and **extends D-019**'s
  export metadata. The current `FrameDriver` full-range loop is replaced by
  "play a sub-range once and hold" + a cycle orchestrator. `content-driven` mode
  is declared here; its width/duration computation lands with the ticker item.
  `pause`/`resume` are runtime + control-layer methods (exposable on air later via
  `CG INVOKE "pause"`, which takes no args); the exported outro duration lets the
  control layer schedule precise timed auto-out.
  Change: `openspec/changes/add-animation-lifecycle-timing/`.

## [x] D-021 — Idle loop during hold ⟨priority: high⟩

— owner decision 2026-10-14 (DESIGNER-DECISIONS Q9): **close it** — Lottie and video already loop on their own, and content-driven holds loop since D-133. No code.

**What:** بگذار یک composition به‌اختیار **یک تکهٔ انتهایی را حینِ hold لوپ کند**،
به‌جای یخ‌زدن — تا لوگو نبض بزند، یک bug «نفس بکشد» و... . یک marker اختیاریِ
`holdLoopStart` داخلِ entrance اضافه می‌شود؛ وقتی ست شد، در فازِ HOLD، playhead
پیوسته `[holdLoopStart → outPoint]` را لوپ می‌کند (آن segment بخشی از entrance است و
بارِ اول کامل پخش می‌شود، بعد replay — بدونِ ناحیهٔ مرده). وقتی ست نشد، hold دقیقاً
مثلِ D-020 روی `outPoint` یخ می‌زند. به‌صورتِ پیش‌فرض خاموش (یک marker).
توگل/markerها در designer، تست‌پذیر در preview modal.
**Why:** حرکتِ ظریفِ مداوم وقتی گرافیک روی صفحه نشسته یک نیازِ رایجِ پخش است.
مدلِ تک-markerِ D-020 hold را یخ می‌زند؛ این، idle loop را به‌صورتِ opt-in اضافه
می‌کند بدونِ برگرداندنِ ناحیهٔ مردهٔ دو-marker.
**Acceptance:**

- WHEN `holdLoopStart` ست است و `play()` به hold می‌رسد THEN playhead پیوسته
  `[holdLoopStart → outPoint]` را لوپ می‌کند به‌جای یخ‌زدن
- WHEN `holdLoopStart` ست نیست THEN hold روی `outPoint` یخ می‌زند (رفتارِ D-020، بدونِ تغییر)
- WHEN `holdLoopStart` ست است THEN invariant ِ `activeRange.in ≤ holdLoopStart ≤ outPoint`
  برقرار است، و segment بارِ اول کامل پخش می‌شود (به‌عنوان بخشی از entrance) قبل از شروعِ لوپ
- WHEN مود `auto-out` یا `loop-cycle` با idle loop است THEN idle حینِ hold/dwell لوپ می‌کند
  و خروج (`[outPoint → activeRange.out]`) بعد از `holdMs` عادی پخش می‌شود
- WHEN `stop()` حینِ idle loop صدا زده شود THEN خروج از `outPoint` تا انتهای active region پخش می‌شود
- WHEN previewed THEN idle loop دقیقاً مثلِ فایلِ export رفتار می‌کند و designer می‌تواند در preview modal توگل/تستش کند

**Notes:** ADDED requirement روی capabilityِ `designer-playout-lifecycle`؛
**وابسته به D-020** (markerِ تک `outPoint` + hold). بدونِ ناحیهٔ مرده — segmentِ لوپ
یک tailِ replay‌شدهٔ entrance است. چون scene از قبل `holdLoopStart` را حمل می‌کند،
export فقط metadata است. idle segment را به‌صورتِ **چرخهٔ بی‌درز** بنویس
(حالتِ شروع ≈ حالتِ پایان) تا هر لوپ پرشِ دیداری نداشته باشد.
Change (جدید، وقتی پیاده شد): `openspec/changes/add-hold-idle-loop/`.

## [x] D-022 — App-wide button/control consistency (shared Button/Control + states) ⟨priority: medium⟩ — focused fix

**What:** Make hover / active / focus-visible / disabled the DEFAULT for every
interactive button, not a per-button afterthought.
**Why:** Buttons across the app (toolbar, panels, inspector, timeline, dialogs)
were raw `<button>`s with ad-hoc styling and inconsistent (often missing)
interactive states.
**Acceptance:**

- WHEN a developer needs a button THEN they use the shared `Button` (labelled) or
  `Control` (icon-only) from `apps/designer/src/renderer/ui/`, a vanilla-extract
  recipe on `renderer/theme.ts` (variants primary/secondary/ghost/danger/bare,
  sizes, `selected` for toggles) — no `@cg/ui` change, no palette change
- WHEN any existing Designer button is rendered THEN it routes through
  `Button`/`Control` and has hover / active / focus-visible / disabled states
- WHEN a raw `<button>` is added in `src/renderer/**` (outside `ui/`) THEN lint
  errors (`no-restricted-syntax` in `apps/designer/eslint.config.mjs`)
- WHEN the top-menu buttons (Preview / Export / HTML / Save) are used THEN they
  show proper hover/active/focus-visible/disabled states
  **Notes:** UI-consistency (quality) work — no spec behavior change. The later
  D-020 preview-modal polish reuses these shared components (no preview-specific
  button styles). `bare` variant = states-only escape hatch for bespoke surfaces
  (menu items, list rows, the keyframe diamond).

## [x] D-023 — Delete key removes the selection (keyframe precedence) ⟨priority: medium⟩ — archived: `openspec/changes/archive/2026-06-15-add-delete-key-selection/`

**What:** Delete/Backspace removes the current selection from the keyboard.
**Why:** Layers/shapes could only be removed via the right-click menu; operators
expect the Delete key. Clicking a keyframe selects both the keyframe and its parent,
so the key needs a clear precedence.
**Acceptance:**

- WHEN a keyframe is selected (which also selects its parent) and Delete/Backspace
  is pressed THEN the keyframe(s) are deleted and the parent layer/shape remains
- WHEN no keyframe is selected and a layer/shape is selected THEN Delete/Backspace
  removes the selected layer(s)/shape(s)
- WHEN an input/textarea/select/contentEditable is focused THEN Delete/Backspace
  deletes nothing (it edits the field)
- WHEN several of the prioritised kind are selected THEN all are deleted
- WHEN nothing is selected THEN it is a no-op; the delete is a single undo step
  **Notes:** Handled globally in `App` via `designerStore.deleteSelection()`
  (precedence + multi-delete); the timeline's old keyframe-only Delete handler was
  removed. No schema/runtime change. Change: `openspec/changes/add-delete-key-selection/`.

## [x] D-024 — Double-click to drill into a nested child composition ⟨priority: medium⟩ — archived: `openspec/changes/archive/2026-06-15-add-drill-into-composition/`

**What:** Double-clicking a shape inside a nested composition instance navigates to
editing that child composition and selects the double-clicked shape (AE/Figma/Loopic
style).
**Why:** Today a nested child can only be selected as a unit; editing its insides
means finding it in the compositions list and opening it.
**Model:** Compositions are SHARED, reusable definitions — a child has no single
parent. So NO breadcrumb / "back to parent"; navigation stays via the compositions
list. Drill-in = open-from-list + select the shape; navigation + selection only, no
new edit semantics, no per-instance overrides (editing the shape edits the shared
child, affecting every parent).
**Acceptance:**

- WHEN the operator double-clicks a shape visually inside a nested composition
  instance THEN the editing context switches to that child and the shape is selected
- WHEN the operator single-clicks the instance THEN it is selected as a whole unit
- WHEN drilled in THEN no breadcrumb / back-to-parent affordance is shown
- WHEN double-clicking at arbitrary depth THEN each double-click drills one level
  **Notes:** `features/canvas/drill.ts` maps the cursor into the child's coordinate
  space (inverts the instance transform, scales into child resolution) and
  hit-tests the child's shapes; `store.openCompositionAndSelect` does the atomic
  open-child + select. No schema/runtime change. Change: `openspec/changes/add-drill-into-composition/`.

## [x] D-025 — Nested-composition field scoping + instance namespacing ⟨priority: high⟩ — archived: `openspec/changes/archive/2026-06-15-add-nested-composition-field-scoping/`

**What:** Fields are per-composition; nested child instances expose their fields in
the parent under a per-instance namespace (nested objects), with values routed to
the right child copy. Model: Option C (instance-scoped namespacing).
**Why:** Fields were project-global (every comp showed all fields), and nested
children's values never updated; the same child instanced twice couldn't be set
independently.
**Acceptance:**

- WHEN a standalone composition is open THEN it shows only its own field(s), flat
- WHEN a parent nests a child THEN the child's fields appear grouped under the
  instance's namespace (nested object in data/GDD)
- WHEN the same child is instanced twice (home/away) THEN two independent namespaces
  with independent values
- WHEN a namespaced field is set in the parent preview THEN the right nested child's
  element updates
- WHEN a second instance is added/renamed to a taken name THEN it's uniquified
  **Notes:** schema-first (`Composition.fields/bindings` + `composition-fields.ts`
  helpers); runtime field-scope tree + `applyScopedFieldValues`; GDD nested objects;
  legacy global fields migrated on load. Change: `openspec/changes/add-nested-composition-field-scoping/`.

## [x] D-026 — Nested-lifecycle cascade + shared project fps ⟨priority: high⟩ — archived: `openspec/changes/archive/2026-06-15-add-nested-lifecycle-cascade/`

**What:** `play/stop/pause/resume/remove` cascade recursively to every nested
composition instance — each runs its OWN intro→hold→outro at its own out-point — by
building a controller tree over the D-025 field-scope tree (hybrid: the parent keeps
its own controller for its direct elements). Frame rate becomes a single
project-level setting (`Scene.frameRate`); `Composition.frameRate` is dropped and the
inspector fps is read-only.
**Why:** D-020's lifecycle was top-level-only — it animated nested elements along the
parent timeline, so a child could not hold/exit on its own. And per-composition fps
let nested children disagree, whereas a CasparCG channel has one fps.
**Acceptance:**

- WHEN the parent is played THEN each nested child holds at its OWN out-point
  independently (different children → different held frames at the same time)
- WHEN the parent is stopped THEN each child plays its OWN outro
- WHEN the parent is paused/resumed THEN the cascade freezes/continues every child
- WHEN the parent has its own out-point THEN its direct elements hold at it AND the
  cascade still applies to children
- WHEN nesting is arbitrarily deep THEN the cascade reaches grandchildren
- WHEN a project is opened THEN every composition shares the single project fps
  (`Scene.frameRate`), and a legacy per-composition fps is stripped on load; the
  inspector fps is read-only
  **Notes:** child offset 0 for v1 (no `lifespan` overload); root scope drives the
  global machine/events + session playout override, children use their own stored
  playout; single fps applied across all scopes (FrameDriver is time-based).
  Refinements (same change): cascade `stop()` is **state-aware** — a child that
  already finished (auto-out exited / finite loop-cycle or content-driven completed)
  is NOT re-exited; active/infinite/manual/paused children still exit. Preview timing
  overrides (mode/holdMs/repeat) are **per-scope**, grouped by the parent + nested
  instance names, session-only. Change:
  `openspec/changes/add-nested-lifecycle-cascade/`.

<!-- Backlog stubs (registered for hygiene; Acceptance to be detailed when scheduled). -->

## [x] D-027 — Digital clock element ⟨priority: medium⟩

**What:** A new `clock` element type that renders live time as text — three
modes: `wall` (current local time), `countup` (stopwatch), and `countdown` (to
a `duration` or an absolute `datetime` target) — through a format string
(`HH H hh h mm m ss s A a` tokens + literal text) with Persian / Arabic-Indic
digit support via `@cg/text-shaping`. The clock is time-driven like the
ticker: a small per-element `ClockDriver` (on the ticker's self-wire pattern)
repaints the text once per second; a `countdown` reaching zero signals
completion and participates in the scope's `holdSource: 'content-driven'`
hold alongside finite tickers, so an `auto-out` composition exits exactly at
00:00. Wall/countup never complete (not content sources). Text styling
(font/color/shadow/background/padding/radius) mirrors the ticker's subset.
**Why:** Clocks are a staple broadcast graphic (time-of-day bugs, countdown to
air, match timers); there is no time-driven element today and keyframes can't
tick real time. The ticker built exactly the seams this needs (per-scope
drivers, injectable `RuntimeClock`, content-driven completion) — the clock is
the smallest element that reuses them.
**Acceptance:**

- WHEN the operator picks the Clock tool and clicks the canvas THEN a clock
  element is added (default `wall`, format `HH:mm:ss`, Persian digits,
  Vazirmatn) and the authoring canvas shows the current time
- WHEN mode is `wall` THEN during playback the text ticks once per second with
  the machine's local time, formatted by the format string
- WHEN mode is `countup` THEN the count starts at zero at each hold entry and
  counts up in ACTIVE (unpaused) time until `stop()`; each `loop-cycle` cycle
  restarts it from zero
- WHEN mode is `countdown` with a `duration` target THEN the display starts at
  the full duration, counts down in active time during the hold, clamps at
  zero (never negative), and signals completion exactly at 00:00; each
  `loop-cycle` cycle re-runs the full count
- WHEN mode is `countdown` with a `datetime` target THEN remaining = target −
  real now (pause does not delay a real deadline), clamping at zero and
  signalling completion; a target already in the past completes immediately
  (zero-length content hold)
- WHEN a composition holds with `holdSource: 'content-driven'` THEN the hold
  ends when ALL the scope's content sources complete — finite tickers AND
  countdown clocks (`Promise.all`); wall/countup clocks are NOT content
  sources and never extend the hold
- WHEN `pause()` is called THEN the displayed time freezes in every mode;
  `resume()` continues a relative count with no jump, and an absolute clock
  (wall / datetime countdown) resumes showing the true current value
- WHEN the format omits a larger unit THEN the largest present unit absorbs
  the overflow (`mm:ss` → `90:00` for a 90-minute countdown); non-token
  characters pass through literally
- WHEN digits is `persian` (default) or `arabic-indic` THEN digits map via
  `@cg/text-shaping`, the time string stays LTR (bidi-isolated) inside RTL
  layouts, and width is stable (tabular numerals)
- WHEN the operator scrubs the timeline THEN the clock does not move and the
  inspector states it is time-driven (same affordance as the ticker)
- WHEN a composition contains a countdown clock THEN the playout inspector
  offers the content-driven hold source (copy generalized beyond "ticker")
- WHEN the same scene is previewed and exported THEN the clock behaves
  identically (the single-file export carries the driver; the clock adds no
  fields, so the GDD is unchanged)
  **Notes:** New capability `designer-clock-element` + `## MODIFIED
Requirements` on `designer-playout-lifecycle` (the content-completion
  requirement generalizes "tickers" → content sources; every existing
  scenario preserved). Schema-first: `ClockElementSchema` (`type: 'clock'`)
  in the `@cg/shared-schema` element union. Runtime: `buildClock` in
  `scene-builder.ts` (collected on `scope.clocks`, cf. `scope.tickers`) +
  `clock-driver.ts` on the TickerDriver lifecycle surface
  (start/pause/resume/stop/reset/destroy/whenComplete, injectable
  `RuntimeClock`), wired in `createRuntime` (hold-entry reset+start, cascade,
  content-source `Promise.all`); repaint only when the formatted string
  changes; `font-variant-numeric: tabular-nums`. Designer: Clock tool,
  `defaultClock`, `ClockSections` in `StyleSection.tsx`
  (mode/format/digits/target + `TextStyleSection` reuse),
  `hasContentElement` + copy in `PlayoutSection.tsx`. OUT OF SCOPE v1 (record
  in design.md): date tokens (Jalali `dateFa` already exists in
  `@cg/text-shaping`), blinking separator, timezone offset, field-driven
  target, overrun-after-zero count-up, starter template. Change dir:
  `openspec/changes/archive/2026-06-11-add-clock-element/`.

## [x] D-028 — Ticker / crawler ⟨priority: high⟩

**Public naming update (2026-11-18):** The horizontal scrolling tool is now **Crawl** in Designer,
CG Control, preview, help and diagnostics. Legacy `ticker`/`ticker-items` storage, package paths and
user-authored names remain compatible. See `openspec/changes/rename-ticker-ui-to-crawl/`.

**What:** A new `ticker` element type: a clipped horizontal band that scrolls a
list of text items continuously (marquee/crawl). The scroll duration is
content-driven — measured content width ÷ `speed` (px/s). The ticker owns its
own crawl loop: `repeat` (`'infinite'` default | N passes) with
`cycleBoundary: 'seamless' | 'drain'`; a finite run ends cleanly (the last
item fully exits the band) and signals completion, which the composition's
`holdSource: 'content-driven'` hold awaits — usable under `auto-out` AND
`loop-cycle`, whose `repeat` counts open/close cycles. Items are authored on
the element
(`items: [{ id, text }]`) and can be driven dynamically through a new `list`
field type bound to the ticker; `update()` reconciles items by stable id.
`direction: 'rtl' | 'ltr'` is the reading direction (Persian default `'rtl'`:
RTL item layout, track moves visually left→right, mirroring the news starter).
**Why:** News crawls are a core deliverable and the most-requested template
type; today both ticker starters fake the crawl with hard-coded keyframes over
a fixed distance, so long text clips and short text leaves dead air.
**Acceptance:**

- WHEN a ticker's items are replaced with longer text THEN the pass duration
  grows proportionally (measured width ÷ speed) with no manual duration edit
- WHEN a ticker's `repeat` is N THEN feeding stops after pass N and the run
  completes when the last item has fully exited the band (clean end, never cut
  mid-scroll, completion signalled); WHEN `'infinite'` (the default) THEN the
  crawl runs until `stop()`
- WHEN `cycleBoundary` is `'seamless'` THEN the next pass follows the last at
  the configured spacing; WHEN `'drain'` THEN the band empties between passes
- WHEN a composition holds with `holdSource: 'content-driven'` THEN the hold
  lasts until every scope ticker completes (usable under `auto-out` AND
  `loop-cycle`; an infinite ticker holds until `stop()`); WHEN `loop-cycle`
  `repeat: 3` contains a ticker with `repeat: 2` THEN each cycle holds for 2
  crawl passes with the full open/close between — the content is seen 6×
- WHEN `update()` delivers a new items list THEN items reconcile by stable id —
  existing items keep position, new items append, removed items leave once
  off-screen — with no restart or visual jump
- WHEN the crawl wraps around THEN the loop seam shows no gap or flash
- WHEN fonts are still loading THEN measurement waits for `document.fonts.ready`
  (no mis-measured first pass; in the Designer preview this includes
  operator-imported `asset-*` fonts)
- WHEN `direction` is `'rtl'` THEN items lay out right-to-left with per-item
  bidi isolation (mixed RTL/LTR items render correctly) and the track moves
  visually left→right; `'ltr'` is the mirror
- WHEN the same scene is previewed and exported THEN the ticker behaves
  identically (single-file export carries it; GDD represents the list field)
- WHEN the operator scrubs the timeline THEN the ticker does not move and the
  UI states it is time-driven (scrub does not apply)
- WHEN a `list` field is bound to a ticker THEN the preview field form shows an
  items editor (add/remove/reorder) that live-updates the crawl
  **Notes:** supersedes D-020's `content-driven` _mode_ + `durationHook` seam
  with a completion model — the runtime self-wires each scope's content-driven
  hold from its tickers' completion signals (`Promise.all`; no boot-option
  wiring needed in preview/export; `RuntimeBootOptions.contentHold` is the
  root-scope external override/test seam), and a stored legacy
  `mode: 'content-driven'` normalizes to `loop-cycle` +
  `holdSource: 'content-driven'`. New `list` field type has an extensible item shape
  (required `id` + open fields; the ticker reads `text`) so the repeater (D-030)
  and sequence (D-029) can reuse it. Lists travel as JSON only (legacy CasparCG
  XML payloads can't carry them). Change dir:
  `openspec/changes/archive/2026-06-10-add-ticker-element/`.

## [x] D-029 — Sequence / now-next element ⟨priority: medium⟩

**What:** A new `sequence` element type: a clipped box that shows ONE item of
an ordered list at a time and advances — on a per-item timer (`dwellMs`,
falling back to the element's `defaultDwellMs`) and/or on command
(`CG NEXT` / `runtime.next()`, implemented for real in this change). The move
between items is a DECOMPOSED, fully authorable transition: an IN edge
(`top|bottom|left|right|none`), an OUT edge (same set), and a timing
(`simultaneous` push vs `sequential` out-then-in), each motion over
`transitionMs` — with named presets over those fields (Push up/down/left/
right, Slide up/down/left/right, Cut — was "Hide-show", `B-105` — else Custom), and the
decomposition itself as the extensible seam for future styles (e.g. fade).
Items are authored on the element (`{ id, text, dwellMs? }`) and can be
driven dynamically through the D-028 `list` field (reconciled by stable id).
`repeat: 'infinite' | N` counts full passes; a finite sequence is a CONTENT
SOURCE: advancing past the last item of pass N (by timer or by next())
signals completion to the scope's `holdSource: 'content-driven'` hold,
alongside finite tickers and countdown clocks. Text styling mirrors the
ticker/clock subset; reading `direction` ('rtl' default) drives per-item
bidi isolation (transition edges are physical — no hidden mirroring).
**Why:** Rundown-style now/next lower-thirds are a staple and not
expressible today; and `TemplateRuntime.next()` is a stub even though the
CasparCG global is already wired — this lands its first real consumer and
the per-scope dispatch seam the future steps model (D-031) plugs into.
**Acceptance:**

- WHEN the operator picks the Sequence tool and clicks the canvas THEN a
  sequence element is added (3 sample Persian now/next items, `rtl`,
  `advance: 'auto'`, `defaultDwellMs: 5000`, `transitionIn: 'bottom'`,
  `transitionOut: 'top'`, `transitionTiming: 'simultaneous'` — the "Push up"
  preset — `transitionMs: 400`, `repeat: 'infinite'`) and the authoring
  canvas shows item 1
- WHEN playback runs THEN item 1 displays statically through the intro and
  advancing begins at hold entry; each hold entry (every `loop-cycle` cycle)
  starts a fresh run from item 1
- WHEN `advance` is `'auto'` THEN each item holds for its own `dwellMs`
  (falling back to `defaultDwellMs`) and then transitions to the next item
- WHEN a transition runs THEN the outgoing item exits through its OUT edge
  and the incoming enters from its IN edge, per the timing —
  `'simultaneous'` moves both together (push), `'sequential'` completes the
  exit before the entry begins — each motion lasting `transitionMs`, clipped
  to the box; an edge of `'none'` makes that side an instant cut (IN `none`
  - OUT `none` = the Cut hard swap)
- WHEN the operator picks a transition preset THEN the three fields are set
  accordingly (Push × 4 = simultaneous, Slide × 4 = sequential, Cut =
  none/none) and editing any field afterwards shows **Custom** — every
  IN × OUT × timing combination is authorable
- WHEN `direction` is `'rtl'` THEN items render with per-item bidi
  isolation; transition edges stay physical and explicit (the
  Persian-natural horizontal motion is the Push/Slide **right** presets,
  matching the crawl direction)
- WHEN `advance` is `'manual'` THEN no dwell timers run and only `next()`
  advances
- WHEN `next()` / `CG NEXT` arrives THEN the sequence advances one item with
  its transition (in `'auto'` the new item's dwell restarts); a template
  with no sequences keeps `next()` a safe no-op; a `next()` before the run
  has started (during the intro) is ignored
- WHEN `repeat` is N THEN advancing past the last item of pass N — by timer
  OR by `next()` — completes the run: the last item stays on screen and
  completion is signalled; `'infinite'` cycles until `stop()`
- WHEN a composition holds with `holdSource: 'content-driven'` THEN finite
  sequences join finite tickers and countdown clocks in the same
  `Promise.all`; an infinite sequence holds the scope until `stop()`
- WHEN `update()` delivers a bound `list` value THEN items reconcile by
  stable id; the CURRENT item is never yanked mid-display (a text edit
  applies in place; a removal takes effect at the next advance); per-item
  `dwellMs` carried in the list value is honored
- WHEN items are edited in the inspector or the preview field form THEN the
  shared items editor exposes an optional per-item dwell, and unknown item
  fields are preserved (existing editor invariant)
- WHEN `pause()` is called THEN the dwell timer AND any in-flight transition
  freeze; `resume()` continues both with no jump
- WHEN the operator scrubs the timeline THEN the sequence does not move and
  the inspector states it is time-driven (same affordance as ticker/clock)
- WHEN a composition contains a sequence THEN the playout inspector offers
  the content-driven hold source (copy generalized: ticker passes /
  countdown / sequence passes)
- WHEN the same scene is previewed and exported THEN behavior is identical;
  the preview modal transport gains a **Next** control; the GDD represents
  the bound list field exactly as D-028 (lists remain JSON-only — the
  existing preflight warning covers it)
  **Notes:** New capability `designer-sequence-element` + `## MODIFIED
Requirements` on `designer-playout-lifecycle` (content sources gain finite
  sequences as the third member; all existing scenarios preserved).
  Schema-first: `SequenceElementSchema` (`type: 'sequence'`) +
  `SequenceItemSchema { id, text, dwellMs? }` in the element union. Runtime:
  `buildSequence` in `scene-builder.ts` (collected on `scope.sequences`) +
  `sequence-driver.ts` on the established driver surface
  (start/pause/resume/stop/reset/destroy/whenComplete/next/setItems,
  injectable `RuntimeClock`, hold-entry reset+start, full cascade); the
  transition is a small MOTION MAPPER over the in/out/timing decomposition
  (edge → vector; `none` = instant; future styles extend the enums + mapper
  — no breaking change); `createRuntime` implements `runtime.next()`
  cascading per scope to its sequence drivers — the dispatch seam D-031's
  steps model will plug into (D-031 Notes updated in the same change). New
  binding target `sequence-items` mirroring `ticker-items`;
  `ListItemsEditor` gains a prop-gated dwell column; Next button in
  `PreviewTransport.tsx`; transition Preset select follows the EasingEditor
  Preset/Custom pattern. Items are text-only in v1 (rich per-item layout
  belongs to D-030); per-item transition overrides are out of v1; fix the
  `ListItemSchema` comment nit (`text`/`dwellMs`). Change dir:
  `openspec/changes/archive/2026-06-11-add-sequence-element/`.

## [x] D-030 — Repeater / data-driven layout ⟨priority: medium⟩

**What:** A new `repeater` element type: a clipped box that renders one
instance of a referenced child composition PER ROW of a data list, laid out
automatically along an axis (`direction: 'column' | 'row'`, `gap`, the row
axis ordered by `flow: 'rtl' | 'ltr'`), each cell scaled to fit the box's
cross axis with the child's aspect preserved. The data surface is ONE
`list` field (binding target `repeater-items`) whose item keys are the
child composition's field ids — authored `items` on the element are the
design-time rows and the seed when a Data key is set. Liveness model B: row
VALUES update live mid-hold (positional application; a shorter list hides
the surplus rows, and regrowth within the stamped count re-shows them),
while the row COUNT is stamped at each fresh `play()` from the CURRENT
effective items (so the CasparCG ADD-data → PLAY flow honors any count);
growth beyond the stamped count applies at the next fresh play. Every
stamped row is a REAL nested scope: it runs the child's own lifecycle in
lockstep (offset 0), cascades pause/stop, and its inner content sources
join the ROW's content-driven hold — all by reuse of the D-025/D-026
machinery. Rows do NOT appear as per-instance namespaced field groups in
the parent; the single list field is the data surface, and the GDD derives
the list's ITEM SCHEMA from the child composition's fields.
**Why:** Tabular graphics (leaderboards, lineups, results) today need
manual duplication of elements per row; the repeater is the scalable
primitive. The instancing, field-scoping, and lifecycle-cascade groundwork
(D-025/D-026) plus the open list item shape (D-028) were built for exactly
this composition.
**Acceptance:**

- WHEN the operator picks the Repeater tool and clicks the canvas with at
  least one valid (non-cyclic) other composition in the scene THEN a
  repeater is added referencing the first valid composition (changeable in
  the inspector) with 3 seeded rows (item keys = the child's field ids,
  default values) and the authoring canvas shows the 3 rows; with NO valid
  composition the tool does not insert and a hint explains why
- WHEN `direction` is `'column'` THEN cells fill the box width (child
  aspect preserved) and stack top-to-bottom with `gap`; WHEN `'row'` THEN
  cells fill the box height and lay along the row axis ordered by `flow`
  (`'rtl'` default); overflow is clipped
- WHEN a row cell is edited in the items editor (inspector or preview field
  form — columns derived from the child's fields) THEN that row's rendered
  values update; unknown item fields are preserved (existing editor
  invariant)
- WHEN the operator sets a Data key THEN a `list` field is seeded from the
  authored items and bound `repeater-items`, and the GDD represents that
  field with an ITEM SCHEMA derived from the child composition's fields
  (types, constraints, required)
- WHEN `play()` runs THEN rows are stamped from the CURRENT effective items
  (a retained `update()` delivered before play is honored — 8 items ⇒ 8
  rows), clamped by `maxItems` when set
- WHEN `update()` delivers a list mid-hold THEN existing rows' values
  update live in place (positional — reordering values is live); a SHORTER
  list hides the surplus rows (re-shown if a later update regrows within
  the stamped count); a LONGER list takes effect at the next fresh play /
  cycle
- WHEN the child composition has its own out-point THEN every row holds at
  it and plays its own outro on `stop()` — lockstep (offset 0), exactly the
  D-026 nested semantics; `pause()`/`resume()` cascade into rows
- WHEN a row's child contains a content source (e.g. a countdown) THEN it
  participates in that ROW scope's content-driven hold — unchanged
  per-scope semantics; the lifecycle living spec is NOT modified by this
  item
- WHEN the chosen composition would create a cycle (self/ancestor) THEN the
  inspector blocks the selection, and the runtime's depth/visited guard
  renders an empty box if forced
- WHEN the operator scrubs the timeline THEN rows behave exactly as
  authored nested instances do (no new scrub rule)
- WHEN the composition is previewed and exported THEN behavior is
  identical; the exported file boots clean and `update()` with a different
  row count followed by re-play stamps the new count
- WHEN the existing test suite runs after the wiring refactor THEN it stays
  green — extracting the per-scope wiring into a reusable subtree factory
  is behavior-preserving for static trees
  **Notes:** New capability `designer-repeater-element`;
  `designer-playout-lifecycle` is NOT modified (rows are ordinary scopes —
  if implementation appears to force a wording change there, STOP and
  report). Depends on D-025/D-026 (merged); reuses the D-028 open
  `ListItemSchema` for items. Schema-first: `RepeaterElementSchema`
  (`type: 'repeater'`, required `compositionId`,
  `direction`/`flow`/`gap`/`maxItems?`, `items`). Runtime: `buildRepeater`
  (+ a row builder mirroring `buildComposition`'s inner stage; rows
  collected on `scope.repeaters`, NOT pushed into `scope.children` —
  wiring-tree yes, namespace-tree no) + `repeater-driver.ts` (stamp /
  teardown at fresh play, positional live values, hide-surplus; NOT a
  content source itself; no `whenComplete`); the centerpiece refactor
  extracts `createRuntime`'s per-scope wiring (driver instantiation +
  `buildScopeController`) into a reusable `wireScopeSubtree(scope, path)`
  factory with symmetric teardown, called by the driver per row. GDD:
  derive the bound list's item schema from the child's fields in
  `@cg/vcg-format` (extend the capability owning GDD list representation
  via `## MODIFIED Requirements` if one exists, else put the requirement in
  the new capability — report which). Designer: Repeater tool,
  `defaultRepeater`, `RepeaterSections` (composition select with the
  existing cycle guard, direction/flow/gap/maxItems, columned items editor
  — `ListItemsEditor` generalized with a `columns` prop derived from the
  child's fields, used by the inspector AND the preview form), Data-key
  flow mirroring ticker/sequence; `PlayoutSection` unchanged. OUT OF SCOPE
  v1 (record in design.md): live count changes mid-hold + per-row
  enter/exit transitions (the model-A follow-up), per-row stagger (D-032),
  grid layout, explicit `itemSize` override, guaranteed row drill-in.
  Change dir: `openspec/changes/archive/2026-06-13-add-repeater-element/`.

## [!] D-031 — Multi-step templates (`steps`) + real `next()` ⟨priority: medium⟩

— owner decision 2026-10-14 (DESIGNER-DECISIONS Q10): **not needed — a sequence of compositions is enough.** Parked.

**What:** Author discrete steps in a template and wire CasparCG `next()` /
`runtime.next()` to advance between them.
**Why:** `TemplateRuntime.next()` is currently an optional stub; multi-step graphics
(builds, reveals) need it.
**Acceptance to be detailed when scheduled.**
**Notes:** schema (`steps`) → runtime `next()` implementation in
`@cg/template-runtime`. UPDATE (with D-029): the `next()` PLUMBING now
exists — `createRuntime` implements `next()` and cascades it per scope to
registered consumers (the D-029 sequence drivers are the first; CasparCG's
`CG NEXT` global was already wired). This item is therefore rescoped to the
authored multi-STEP model itself (discrete template states / step ranges)
plugging into that same dispatch — including defining its precedence vs.
in-scope sequences. No longer blocks D-029. Capture behaviour as an OpenSpec
change.

## [~] D-032 — Start nested keyframes with a placement ⟨priority: medium — owner, 2026-12-12⟩ — `openspec/changes/start-instance-keyframes-at-layer-in/`

**What:** Offer a per-instance option to start the internal keyframe animation at the left edge of its layer. Preserve D-026 behaviour by default.

**Acceptance:** Moving the bar or trimming its left edge to frame 19 plays the original 0 and 10 keys at 19 and 29. Trimming its right edge only changes the visibility limit. When both compositions mark Outro start, play the authored child exit from the parent Outro start. Siblings remain independent. Use the same time when scrubbing, playing, selecting and exporting.

**Scope:** This delivers the owner's requested keyframe offset. Delaying the entire child lifecycle, including media, timers or data cues, remains a separate unscheduled extension.

## [ ] D-033 — Reverse-on-stop option ⟨priority: low⟩

**What:** A playout option to play the entrance in reverse as the exit (instead of a
separate outro range).
**Why:** A common quick way to author a clean exit without a dedicated outro segment.
**Acceptance to be detailed when scheduled.**
**Notes:** a PlayoutController option (see "add a new playout mode / lifecycle
behaviour" in `packages/template-runtime/README.md`); depends on D-020.

## [ ] D-034 — Per-cycle event ⟨priority: low⟩

**What:** Emit a runtime event at the boundary of each `loop-cycle` / `content-driven`
pass (so the host can react / swap data per cycle).
**Why:** Looping/content-driven graphics need a hook to advance data each pass.
**Acceptance to be detailed when scheduled.**
**Notes:** extends the `EventBus` + `PlayoutController.onOutroEnd` cycle boundary;
distinct from D-021 (idle loop during hold). Depends on D-020.

## [ ] D-035 — `store.ts` refactor ⟨priority: low⟩

**What:** Break up / restructure the Designer renderer store for clarity and
testability once the feature set settles.
**Why:** The store has accreted across many features; a refactor reduces risk and
eases future work.
**Acceptance to be detailed when scheduled.**
**Notes:** **do AFTER feature churn settles**, and only **with tests in place first**
(relates to D-038 + P-004) so the refactor is safety-netted. No behaviour change.

## [ ] D-036 — Engine docs + coverage: canvas editor (Item 2 step 2) ⟨priority: medium⟩

**What:** Internal architecture docs + test-coverage pass for the Designer canvas
editor, mirroring the template-runtime engine docs effort (Item 2 step 1).
**Why:** The canvas editor is core + churned; it needs the same "how it's built +
extension points + coverage" treatment so it stays maintainable.
**Acceptance to be detailed when scheduled.**
**Notes:** docs + tests only, no behaviour change (track as a quality item like the
template-runtime pass); follow the engine doc-sync rule in `CLAUDE.md`. Companion to
D-037.

## [ ] D-037 — Engine docs + coverage: animation/keyframe (Item 2 step 3) ⟨priority: medium⟩

**What:** Internal architecture docs + test-coverage pass for the Designer
animation/keyframe subsystem (timeline, keyframe-helpers, evaluators).
**Why:** Animation is the most bug-prone area (see B-005/006/007); docs + coverage
harden it.
**Acceptance to be detailed when scheduled.**
**Notes:** docs + tests only, no behaviour change; quality item. Companion to D-036.

## [x] D-038 — Broaden Designer UI unit coverage ⟨priority: low⟩

— owner decision 2026-10-14 (DESIGNER-DECISIONS Q15): **close it** — the item has no measurable target, and the Designer's unit test files grew about 6× since it was filed.

**What:** Grow unit-test coverage of the Designer renderer (inspector sections,
panels, store reducers) beyond the current animation/binding focus.
**Why:** Many UI paths are only covered by E2E (P-005) or not at all; unit coverage
catches regressions faster.
**Acceptance to be detailed when scheduled.**
**Notes:** complements P-004 (Exporter/Preview tests) and P-005 (E2E); prerequisite
safety net for D-035.

## [x] D-039 — Ticker image/logo separators ⟨priority: low⟩ — archived: `openspec/changes/archive/2026-06-26-ticker-image-separator/`

**What:** Let the ticker's `separator` be an image/logo instead of (or alongside)
a text glyph: the operator picks a logo from the SHARED LIBRARY (logo) OR the
project's assets, and the runtime renders it small BETWEEN items (never trailing —
see D-081), vertically centred, at an OPERATOR-ADJUSTABLE size.
**Why:** Branded crawls (channel bug between headlines) are a common broadcast
look; a text-only separator can't express it.
**Acceptance:**

- WHEN the operator sets the ticker separator to an image THEN they pick it from the shared library OR project assets
- WHEN an image separator is set THEN it renders between items (never trailing), vertically centered, at an adjustable size

**Notes:** extends the D-028 ticker — `separator` becomes
`string | { kind:'image', assetId, source:'project'|'shared', size }` (schema +
runtime + inspector); the treadmill driver already measures and feeds separator
nodes generically, so the work is mostly schema + asset resolution (shared/project,
reusing the D-040 two-source resolver) + the inspector picker + a size control.
Relates to the asset pipeline (preview blob URLs / export inlining) the image
element already uses. Pairs with D-081 (no trailing separator). This is the
roadmap's "D-039 (ext)".

## [x] D-040 — Shared image library + logo element ⟨priority: medium⟩ — archived: `openspec/changes/archive/2026-06-17-add-shared-image-library/`

**What:** A device-level **shared image library** (network logos, persistent
bugs) that lives ONCE outside any single project, plus the existing canvas
"logo/image" tool — currently inert — wired to pick from it. The operator
adds images to the shared library once; in any project a logo element
references one by id and the inspector's combo box lists the library. The
reference is a DESIGN-TIME convenience only: at export the resolved bytes are
INLINED into the `.vcg` / single-file HTML exactly like a per-project asset,
so the played file stays self-contained (CasparCG CEF on `file://` cannot
reach the library). Storage lives in a new `@cg/storage` namespace alongside
projects — "shared" means shared across projects ON THIS storage backend
(no central backend exists; if the operator points `@cg/storage` at a real
folder / network drive, OS-level sharing across machines falls out for free,
but that is the operator's setup, not a feature we build).
**Why:** A channel logo or persistent bug is reused across every project and
composition; re-importing it per project (the D-001 per-project flow, which
stays) is wasteful and drifts. The canvas already has a logo/image tool but
it inserts nothing and its picker is empty because the shared source it was
meant to read never existed.
**Acceptance:**

- WHEN the operator opens the shared image library and adds an image THEN it
  is stored in the shared `@cg/storage` namespace (not in any project) and
  appears in the library list, persisting across projects and sessions
- WHEN the operator removes a library image THEN it leaves the library list;
  projects that already EXPORTED it are unaffected (bytes were inlined), and
  a still-open project that only REFERENCES it falls back to a visible
  missing-asset placeholder with a clear warning (never a crash)
- WHEN the operator uses the canvas logo/image tool with a non-empty library
  THEN a logo element is inserted and selected (default sized to the image's
  aspect), referencing the first/selected library image; WHEN the library is
  empty THEN the tool does not silently insert nothing — it surfaces a hint
  to add a library image first
- WHEN a logo element is selected THEN its inspector shows a combo box
  listing the shared library (thumbnail + name) and changing the selection
  re-points the element to that image
- WHEN a scene containing a logo element is PREVIEWED THEN the live preview
  resolves the bytes from the shared library and renders them (asset
  resolution tries the shared library AND the project store)
- WHEN a scene containing a logo element is EXPORTED (`.vcg` or single-file
  HTML) THEN the resolved bytes are inlined (base64 / packaged) exactly like
  a per-project image — no external reference, and the exported file renders
  the logo with no network/`file://` access
- WHEN the same logo is used in two different projects THEN each resolves and
  inlines independently from the one shared source (no per-project re-import)
- WHEN a logo element references a library id that no longer resolves at
  export THEN export reports it via the existing preflight/validation path
  (blocked or clearly warned — consistent with how unresolved assets are
  handled today), not a silent broken export
  **Notes:** New capability `designer-shared-image-library`. Storage-first:
  add a shared-asset namespace + API to `@cg/storage` (mirror the existing
  per-project `AssetStore` surface — import/list/get/remove — but
  project-independent); reuse the existing asset byte/blob handling, do NOT
  invent a parallel encoding. Schema: a logo element kind (or the existing
  image element widened with a `source: 'project' | 'shared'` + the shared
  id) in `@cg/shared-schema` — pick the smaller diff and record which in
  design.md. The CENTRAL refactor + main risk: the asset resolver becomes
  TWO-SOURCE (shared-library first, then project) everywhere bytes are
  resolved — `apps/designer/src/platform/preview.ts` AND both exporters
  (`@cg/vcg-format` packaging + `ExporterSingleFile.ts` base64 inlining) —
  so a referenced library image is found in preview, `.vcg`, and HTML alike;
  this is where it most easily breaks and MUST be covered by tests on all
  three paths. Designer: a Shared Library panel/affordance to manage the
  device library (add/list/remove with thumbnails); wire the existing inert
  canvas logo/image tool + its inspector combo box to the library; the
  insertion guard mirrors D-030's (no library image ⇒ hint, no silent
  insert). Relates to D-001 (per-project assets, unchanged) and P-001
  (offline fonts — same "broadcast machines are air-gapped, inline
  everything" rationale). OUT OF SCOPE v1 (record in design.md): cross-
  machine/central sync (no backend), categories/folders/tagging in the
  library, SVG-specific handling beyond what the image element already does,
  per-project overrides of a shared image. Change:
  `openspec/changes/add-shared-image-library/`.

## [x] D-041 — Multi-select elements (canvas + layers) + shared-property editing ⟨priority: high⟩

**What:** Select multiple elements — on the canvas (shift/ctrl-click to
add/remove; plain click still replaces) and in the timeline layer rows (same
modifiers) — to move and delete them together, and edit their COMMON
properties at once from the inspector. With a homogeneous selection (e.g. two
rectangles) every property of that kind is editable; with a MIXED selection
(e.g. a text + an ellipse) only the shared properties show, and a field whose
values differ across the selection shows a "mixed" state until set. Editing a
shared field applies to every selected element as ONE undo step. Group MOVE
drags all selected elements by the same delta (one undo step) with a single
bounding-box gizmo around the whole selection; delete removes them all (the
existing multi-aware delete). Selection is the existing `Set<string>` — this
fills the `size === 1`-only gaps in the inspector, the gizmo, and drag.
**Why:** Today only a single element can be moved or have its properties
changed; there is no way to reposition, delete, or recolour several at once,
even though their properties largely overlap. The selection state is already
a set — the renderer just collapses to "single or nothing" everywhere.
**Acceptance:**

- WHEN the operator shift/ctrl-clicks elements on the canvas THEN each toggles
  in/out of the selection (a plain click still replaces the selection with the
  one clicked); the same modifiers on timeline layer rows build the same
  multi-selection, and the two surfaces stay in sync
- WHEN more than one element is selected THEN every selected element shows a
  selected affordance on the canvas (and its layer row is highlighted), and a
  single bounding box spanning the whole selection is shown
- WHEN a multi-selection is dragged on the canvas THEN all selected elements
  move by the same delta as ONE undo step; locked/hidden elements in the set
  are not moved (consistent with single-element drag)
- WHEN more than one element is selected THEN the inspector shows a
  multi-selection editor exposing only the properties COMMON to the selected
  kinds — for a homogeneous selection that is the full property set of the
  kind; for a mixed selection it is the shared subset (at minimum the common
  transform: position X/Y, width, height, rotation, opacity, and fill where
  all selected kinds have it)
- WHEN a shared property has the same value across all selected elements THEN
  the field shows that value; WHEN the values differ THEN the field shows a
  neutral "mixed" state and does not coerce them until edited
- WHEN the operator edits a shared property with several elements selected
  THEN the new value applies to every selected element as ONE undo step, and
  the canvas + inspector reflect it
- WHEN several elements are selected and Delete/Backspace is pressed THEN all
  selected elements are removed in one step (the existing multi-aware delete),
  unless an input/textarea/contentEditable is focused
- WHEN the multi-selection editor is shown THEN per-keyframe controls (the
  diamonds) are hidden — group editing in v1 sets static values only and does
  not add/alter keyframes
- WHEN exactly one element is selected THEN the inspector, gizmo, and drag
  behave exactly as today (no regression to single-selection editing)
- WHEN a multi-selection is reduced to one element THEN the full
  single-element inspector returns; WHEN it is cleared THEN the inspector
  shows its empty state
  **Notes:** Foundation item — no schema change; `selection` is already
  `ReadonlySet<string>` with `setSelection(ids[])`. The work fills the three
  `selection.size === 1` gaps: (a) `InspectorPanel.findSelected` →
  add a multi-selection path computing the shared-property set across the
  selected kinds and rendering a multi editor; (b) `CanvasOverlay` gizmo →
  a bounding-box-only gizmo for >1 (move, no resize/rotate handles in v1);
  (c) selection building → shift/ctrl branches in `CanvasOverlay.onPointerDown`
  and `ElementRow.onClick` (today both unconditionally `setSelection([id])`).
  Group edits fan out over the existing `updateElement(id, patch)` /
  `commitAnimatable(id, prop, value)` store methods wrapped in one undo
  transaction; group move reuses the existing drag delta applied per selected
  id; group delete already exists (`deleteSelection`, D-023) — keep it intact.
  Shared-kind property model: derive each kind's editable property set and
  intersect; "mixed" is a display state in the inspector inputs, not a schema
  value. OUT OF SCOPE v1 (record in design.md): marquee / rubber-band
  selection, group resize/rotate (bounding-box scaling), group keyframe
  add/edit, and aligning/distributing the selection. Change:
  `openspec/changes/archive/2026-06-14-add-multi-select-editing/`.

## [x] D-042 — Per-corner border radius + stroke for all background-capable elements ⟨priority: medium⟩ — archived: `openspec/changes/archive/2026-06-14-box-props-all-elements/`

**What:** Give every background-capable element (shape, text, ticker, clock,
sequence — NOT repeater, which has no background) both a **stroke/border** and a
**per-corner border radius** with a per-element toggle between a single uniform
value and four independent corners (matching the Loopic reference: a uniform
input + a toggle icon that expands to four side-by-side inputs in the right
inspector, four stacked rows Top-left / Top-right / Bottom-right / Bottom-left in
the timeline-left inspector). Shape already has both; the work extends them to
text/ticker/clock/sequence. Per-corner radius is keyframe-able on all five kinds;
this also fixes a latent bug where an animated 4-tuple cornerRadius is currently
broken even for shapes. Stroke stays keyframe-able for shapes as today; animating
stroke on the time-driven kinds (ticker/clock/sequence) is explicitly deferred to
D-052 (the runtime ungating), so those kinds get static stroke + a stroke section
now, with stroke keyframes only where the runtime already applies them.
**Why:** Border and rounded corners are basic box styling the owner wants on any
element that can have a background, not just shapes; and per-corner radius (a
common broadcast look) has no UI today and a half-done schema. Centralizing the
box properties also fixes the broken animated-tuple path.
**Acceptance:**

- WHEN any of shape/text/ticker/clock/sequence is inspected THEN it exposes a
  stroke section (color/width/dash) and a border-radius control, each grouped as
  in the single-element inspector; repeater (no background) does NOT
- WHEN the operator toggles a border-radius control to per-corner THEN it shows
  four inputs (right inspector: side-by-side; timeline-left: four stacked rows in
  tl/tr/br/bl order) and each corner is independently editable; toggling back to
  uniform collapses to one value
- WHEN the per-corner toggle state is set on one element THEN it is per-element
  (another element can be uniform at the same time) and persists on the element
- WHEN a per-corner radius is rendered (static) on any of the five kinds THEN the
  runtime emits the four-value border-radius (not a broken single value), and
  preview == export
- WHEN a static stroke is set on text/ticker/clock/sequence THEN the runtime
  renders the border (mirroring shape), in preview and export
- WHEN a corner radius is keyframed on any of the five kinds THEN it animates
  correctly (via per-corner sub-tracks recomposed each frame), fixing the
  previously-broken animated-tuple case for shapes too
- WHEN the operator toggles a per-corner radius back to uniform AND extra
  per-corner keyframe tracks exist THEN those extra tracks are removed in ONE
  undo step (no orphaned still-applied tracks — the B-014 class)
- WHEN stroke is keyframed on a shape THEN it animates as today (unchanged); the
  multi editor and timeline-left show the new box-property diamonds via the D-051
  registry; stroke animation on ticker/clock/sequence is NOT offered here
  (deferred to D-052)
- WHEN a scene authored before this change is loaded, played, previewed, and
  exported THEN it stays valid (uniform `number` cornerRadius still in the union;
  kinds without stroke before now simply have none until set)
  **Notes:** Depends on D-051 (registry drives the new descriptors' inspector
  presence + keyframe-ability across all three surfaces) — recon confirmed the
  registry left the seam (cornerRadius read/multiRead already union-aware). Scope
  decision: **Option A** — D-042 ships static stroke+radius on all five kinds +
  per-corner radius keyframing everywhere; stroke keyframing stays shape-only;
  time-driven stroke/background animation is D-052 (do NOT ungate applyStroke for
  non-shape here). Schema: a shared `BoxStyleSchema` mixin (`stroke?` +
  `cornerRadius: number | [tl,tr,br,bl]`) extended by the five kinds (shape
  already matches); keep `fill` vs `backgroundColor` as the per-kind background
  (do NOT unify). Add four animatable sub-property keys `cornerRadius.tl/tr/br/bl`
  for per-corner keyframing + tuple recomposition in `animation-applier`. Runtime:
  non-shape static tuple render + non-shape static border (mirror shape's
  branches); fix the animated-tuple path for ALL kinds incl. shape. UI: the
  uniform↔per-corner toggle in StyleSection reusing `VectorField`/`cg-input-group`
  (the Position-X/Y + shadow-offset pattern); timeline-left + multi-select follow
  via the registry. The cornerRadius-union change ripples to scene-builder,
  animation-applier, the registry read/multiRead, the inspector, AND `.vcg`
  export — verify export/import round-trips a 4-tuple. Toggle→uniform dropping the
  extra tracks reuses the B-014 orphan-track clearing approach. Change:
  `openspec/changes/box-props-all-elements/`.

## [x] D-043 — Extended box-shadow (spread + inset) ⟨priority: medium⟩

**What:** The box-shadow gains a keyframable `spread` and a non-keyframable
`inset` toggle (the full CSS box-shadow model), on the existing "Box Shadow"
sections (shape + text element). The text-shadow section was delivered by D-057,
so it is out of scope here; text-shadow keeps no spread/inset (CSS has neither).
**Why:** box-shadow today is missing spread and inset.
**Acceptance:**

- WHEN a shape's or the text element's "Box Shadow" section is open THEN it shows
  a keyframable `Spread` row (px) and a non-keyframable `Inset` (Outset/Inset)
  toggle (Outset default), beside Offset X / Offset Y / Blur / Color
- WHEN `Spread` is set/keyframed THEN it renders as the CSS box-shadow spread
  radius (4th length) and tracks per frame — `shadow.spread` for the shape,
  `boxShadow.spread` for the text box — independently of the other channels
- WHEN `Inset` is enabled THEN the `box-shadow` string is prefixed `inset`; it is
  static-only (no keyframe, no diamond) and persists across play/stop
- WHEN the "Text Shadow" section (text) or any content-driven kind's "Text Shadow"
  (ticker/clock/sequence) is open THEN it shows NO Spread and NO Inset; its rows
  are unchanged
- WHEN a text element uses a gradient colour (glyph shadow = `filter:drop-shadow`)
  THEN spread/inset are NOT applied to the drop-shadow; only the box-shadow on the
  box carries them
- WHEN a scene authored before D-043 (shadow without spread/inset) is loaded,
  rendered, or exported THEN it renders identically to today (spread 0, inset
  false) — non-breaking, no data migration
- WHEN previewed and exported THEN static and animated box-shadow (incl. spread +
  inset) match

**Notes:** schema-first; new templates rely on the extended model. Spread
keyframable, inset not. Render: extend the box-shadow composers ONLY
(`composeBoxShadow`; the shape + text-box animated paths); leave
`shadowCss`/`dropShadowFilter` (text-shadow / drop-shadow) untouched. Two-phase
(render/keyframe/schema) — Phase-1 recon done; the implement prompt carries a
verify-gate. Capabilities: `designer-box-styling` (MODIFIED) +
`designer-inspector-registry` (MODIFIED). Change:
`openspec/changes/add-box-shadow-spread-inset/`.
«inset is single-select-only (deferred from multi-select), matching the per-corner radius toggle.»

## [x] D-044 — Font-weight for plain text ⟨priority: low⟩

**What:** Add the font-weight control (the SelectField ticker/sequence/clock already
have) to the plain text element's inspector. UI-parity only — `font.weight` already
exists in the shared font schema and the renderer already applies it for text.
**Why:** Plain text can't set weight in the UI today though ticker/sequence can.
**Acceptance:**

- WHEN the text element is open in the inspector THEN it shows a font-weight control
  (a 100–900 select) inline beside font family / size, matching ticker/sequence
- WHEN a weight is chosen THEN it writes `font.weight` (via updateElement) and the text
  renders at that weight (canvas/preview/export); it is NOT keyframable (no diamond),
  like font-family
- WHEN a text element authored before D-044 is loaded THEN its existing `font.weight`
  (already in schema) is shown unchanged — no schema change, no migration
- WHEN multiple elements are selected THEN font-weight is single-select-only
  (consistent with font-family and alignment), not offered as a shared/multi-edit field

**Notes:** UI-parity only; non-keyframable; placed inline near font family (the later
D-048 popover consolidation may relocate it). No schema/render/store change. Single-
phase (low-risk). Capability: `designer-inspector` (MODIFIED). Change:
`openspec/changes/add-text-font-weight/`.

## [x] D-045 — Unify text alignment + vertical align for ticker/clock/sequence + align not keyframable ⟨priority: medium⟩

**What:** Unify the alignment controls onto the text element's button-group, and add
vertical align to ticker/clock/sequence. Ticker gains VERTICAL only (it is a crawl).
Clock/sequence keep their 3-value horizontal align. Alignment (H and V) is non-keyframable.
**Why:** alignment controls differ per kind today; ticker/clock/sequence lack vertical align.
**Acceptance:**

- WHEN a clock or sequence element is open in the inspector THEN its horizontal align
  uses the same button-group control as text (start/center/end), replacing the dropdown
- WHEN a ticker, clock, or sequence element is open THEN it shows a vertical-align
  button-group (top/middle/bottom) like text; ticker shows ONLY vertical (no horizontal)
- WHEN vertical align is set on a ticker THEN both the authoring layout AND the running
  crawl position the text accordingly within the band height
- WHEN vertical align is set on a clock/sequence THEN the time/items position accordingly
  (clock via flex, sequence via grid)
- WHEN a ticker/clock/sequence authored before D-045 is loaded THEN verticalAlign
  defaults to 'middle' and it renders vertically centered exactly as today (non-breaking)
- WHEN H or V align is set on ANY element THEN it writes via updateElement and is NOT
  keyframable (no diamond, not an AnimatableProperty) — text/clock/sequence/ticker
- WHEN multiple elements are selected THEN alignment is single-select-only (like
  font-family/weight), not a shared/multi-edit field
- text is unchanged: keeps its 4-value `align` schema (justify stays schema-only, not
  exposed in the 3-button control, as today) and its existing verticalAlign

**Notes:** behavioral; must precede D-048 (same controls). justify text-only (schema),
not added elsewhere; ticker gains vertical only. Two-phase (render + the runtime
TickerDriver). Capabilities: designer-ticker-element, designer-clock-element,
designer-sequence-element, designer-inspector (MODIFIED). Change:
`openspec/changes/unify-align-add-vertical/`.

## [x] D-046 — Sizing=auto guard (confirm modal + squeeze off + no keyframes on text metrics) ⟨priority: high⟩ — archived: `openspec/changes/archive/2026-06-29-consume-fitmode-auto-size-text/` (shipped with D-060, #223). Warn+confirm + auto→fixed one-shot size commit. Squeeze-off out of scope (autoSqueeze unimplemented).

**Status:** PARKED — no target yet. Recon found auto sizing does not exist: fitMode and autoSqueeze
are stored-but-unread (the renderer always sizes from transform.size; fitMode is read nowhere in
template-runtime), so the Auto/Fixed toggle is a no-op. This guard must follow the new "auto-size
rendering" item (D-060) and ship coupled with it (no unguarded window).
**What (for when it lands):** switching Sizing to Auto shows a confirm modal, forces Auto Squeeze
off, and clears/blocks keyframes on font.size / font.lineHeight / font.letterSpacing ("font" in the
original brief maps to no keyframeable property). Reuses clearKeyframeTrack (B-014) + conditional
keyframeable(el) (B-014/B-015) + a Modal.tsx confirm (SaveBeforeSwitchModal pattern).
**Why:** auto sizing conflicts with keyframed text metrics.

## [x] D-047 — Layer reordering via drag (z-index) + drop indicator ⟨priority: medium⟩

**What:** Reorder layers (z-index) by dragging the layer-row title up/down, with a
horizontal drop-indicator line shown above/below the cursor at the droppable position.
**Why:** No way to change layer stacking order today.
**Acceptance:**

- WHEN the user drags a layer row past a small start threshold and releases it over a
  different gap THEN the element moves to that position in the displayed top→bottom order
  and the sibling set's zIndex is renumbered so the top row is front-most (highest zIndex);
  the rendered paint order (ascending-zIndex sort) matches
- WHILE a reorder drag is active THEN a horizontal drop-indicator line is shown at the
  target gap (above/below the hovered row), hidden when no drag is active
- WHEN the press does not pass the start threshold THEN the row's normal click-to-select
  stands (no reorder)
- WHEN the row is released at its original position THEN nothing changes (no reorder, no
  zIndex change, no undo entry)
- WHEN a reorder has been applied THEN a single undo restores the previous order and zIndex
- WHEN a drag would land outside the element's own sibling set THEN it is clamped within
  that set — never moved across layers or in/out of a container

**Notes:** independent of the text chain; touches layer order + timeline interaction.
Pointer-based (no DnD lib), matching the keyframe/lifespan drags. Store `reorderElement`
(elements slice) renumbers the sibling set's zIndex (fixes the all-zero default); the runtime
already sorts `layer.children` ascending by zIndex. Scoped to one sibling set (no
cross-layer/cross-parent moves, no multi-select drag, no edge auto-scroll). Capabilities:
designer-animation-timeline (MODIFIED). Change: `openspec/changes/add-layer-reorder-drag/`.

## [x] D-048 — Inspector visual polish (align/padding/sizing buttons, text-settings popover, no blue button) ⟨priority: medium⟩

**What:** Match Loopic for the align buttons, the padding layout (four inputs side-by-
side, not one per row), and the sizing(auto/fixed)/auto-squeeze/text-wrap controls;
a small settings popover for text (font-weight + style ONLY — decoration/transform/variant
are not in the schema, out of scope); no blue accent button inside the inspector — styles
consistent with the properties panel.
**Why:** Current inspector controls are visually inconsistent with the reference.
**Acceptance:**

- WHEN a text element's padding is inspected THEN the four inputs render side-by-side in one
  row (each with its keyframe diamond), matching D-048-textpadding-0.png
- WHEN an align button or a sizing/auto-squeeze/text-wrap toggle is active THEN it uses the
  neutral properties-panel fill (no blue accent), matching D-045-align-0/1.png
- WHEN the ⚙ "More text options" gear is clicked THEN a popover opens with font weight
  (100..900) and font style (normal/italic); it closes on outside-click or Escape
- WHEN weight/style is changed in the popover THEN it writes font.weight/font.style via
  updateElement (non-keyframable, no diamond), with no schema/render/behavior change

**Notes:** appearance/UI-parity only, no schema/render/keyframe/behavior change; came after
D-045 (reuses its align controls). The inline weight control (D-044) moved into the popover.
Capabilities: designer-inspector (ADDED). Change: `openspec/changes/polish-inspector-visuals/`.
Ref discrepancy: D-048-popover-0.png depicts the D-046 auto-size confirm modal (separate/paused
item), so the popover matches D-045-align-1.png instead. decoration/transform/variant deferred
(not in schema).

## [x] D-049 — Multi-select inspector parity + units + per-shape selection boxes ⟨priority: high⟩

**What:** Fix three follow-up gaps in the D-041 multi-selection editor so it
matches single-selection UX. (a) Shared properties render with the SAME
primitives as the single-element inspector — horizontal-drag number inputs,
grouped under their section headers (e.g. opacity and position X under
Transform), not a flat ad-hoc layout. (b) Properties with a display unit show
it exactly as single-selection does (opacity as `%`, and every other united
property likewise). (c) The multi-selection gizmo draws a selection box around
EACH selected shape individually (no single bounding box around the whole
group); dragging any one shape moves the whole selection. Keyframe-aware group
move is explicitly NOT in this item (tracked separately).
**Why:** D-041 shipped multi-edit with a bespoke flat editor that drops the
familiar drag-inputs, section grouping, and unit suffixes, and a whole-group
bounding box whose empty interior is draggable in a confusing way. These are
parity regressions against the single-element inspector the operator already
knows.
**Acceptance:**

- WHEN more than one element is selected THEN each shared property uses the
  same input primitive as the single-element inspector (horizontal-drag
  number fields, colour controls, etc.), not a different widget
- WHEN shared properties are shown THEN they are grouped under the same
  section headers as single selection (transform properties under Transform,
  etc.), in the same order, rather than a flat list
- WHEN a shared property has a display unit THEN the multi editor shows that
  unit exactly as single selection does (opacity in `%`; every other united
  property shows its unit)
- WHEN a "mixed" shared field is displayed THEN it still uses the correct
  primitive + unit and shows the neutral mixed state until edited (the D-041
  mixed behavior is preserved, just rendered with the right control)
- WHEN more than one shape is selected THEN a selection box is drawn around
  each selected shape individually and NO single group-spanning bounding box
  is shown
- WHEN the operator presses on one selected shape and drags THEN the whole
  selection moves together (group move is unchanged); pressing in empty space
  between shapes does NOT drag the group (there is no group box to grab)
- WHEN exactly one element is selected THEN the inspector and gizmo are
  unchanged (no regression)
  **Notes:** Follow-up to D-041 (`designer-multi-select`); extend that living
  capability via `## MODIFIED Requirements` (the multi-editor rendering + the
  gizmo box requirement), preserving all other scenarios. NO new behavior in
  group move/delete/selection-building, and NO keyframe change — group move
  stays keyframe-free here (the keyframe-aware version is a separate item).
  Likely files: `MultiSelectSection.tsx` (reuse the single-inspector input
  primitives + section grouping + unit formatting instead of bespoke widgets —
  factor shared render helpers out of `StyleSection`/`TransformSection` rather
  than duplicating), and `Gizmo.tsx` `MultiGizmo` (per-shape boxes, drop the
  union bounding box; keep the press-on-member group-drag, remove the
  empty-interior drag region). No schema change. Loopic single-inspector look
  is the reference for the input/unit styling. Change:
  `openspec/changes/archive/2026-06-14-fix-multi-select-inspector-parity/`.

## [x] D-050 — Multi-select: complete shared properties + single-undo panel edits + thicker box ⟨priority: high⟩

**What:** Finish the D-049 multi-selection editor. (a) Expose ALL properties
common to the selected kinds — not just the transform subset — so several
shapes (e.g. circles, or circles + rectangles) also share scale, stroke,
border-radius, drop-shadow, filter, etc.; the intersection is computed over
the real editable-property sets of the selected kinds (text/ticker/etc. still
contribute only what they genuinely share). (b) A shared-property edit typed
in the inspector commits as ONE undo step exactly like single selection —
keystrokes show live via onChange, but only Enter/blur records a history
entry (today the multi path records intermediate values, so many redos are
needed to revert one edit). (c) The per-shape multi-selection box is 1px
thicker for visibility. All of this stays keyframe-free — diamonds and
keyframe-aware group editing remain out of scope (separate item).
**Why:** D-049 restored input parity but the multi editor still lists only a
limited property subset (the original ask was ALL shared properties), and
inspector number edits in multi mode spam the undo stack with intermediate
values instead of one entry per committed edit.
**Acceptance:**

- WHEN several elements of the same kind are selected (e.g. two ellipses)
  THEN the inspector exposes every property of that kind (scale, stroke,
  border-radius, drop-shadow, filter, … — not just position/size/opacity),
  each grouped under its section
- WHEN a mixed-kind selection is selected THEN the inspector exposes exactly
  the properties common to all selected kinds (rectangles + ellipses share
  most shape properties; text/ticker contribute only their genuine overlap),
  computed from the kinds' real editable-property sets
- WHEN the operator edits a shared number field in the inspector THEN
  keystrokes update the value live (onChange) but ONLY Enter or blur records
  a single undo entry, and one undo reverts the whole edit across all
  selected elements (parity with single-selection commit-on-blur)
- WHEN a shared property is "mixed" THEN it still shows the mixed state and
  edits commit the same single-undo way
- WHEN more than one shape is selected THEN each per-shape selection box is
  drawn 1px thicker than before for readability
- WHEN exactly one element is selected THEN inspector, undo behavior, and
  selection box are unchanged (no regression)
- WHEN a shared edit or group move is made THEN no keyframe is created or
  altered (this item stays keyframe-free; diamonds remain hidden in multi)
  **Notes:** Second follow-up to D-041 (`designer-multi-select`); extend that
  living capability via `## MODIFIED Requirements` (the shared-property set +
  the single-undo panel-edit guarantee + the box thickness), preserving other
  scenarios. (a) widen the shared-property intersection helper
  (shared-properties.ts) to enumerate each kind's FULL editable-property set
  by mirroring the single inspector's prop ids + read accessors (there is no
  central metadata table — short-path duplication, kept in sync by comments
  at both sites; recorded as tech debt in design.md), then intersect; the
  multi editor renders each shared section with the existing single-inspector
  primitives (the D-049 `transform-fields.tsx` pattern). Agree/"mixed"
  computation applies per property as in D-049. (b) the panel-edit undo bug:
  the D-049 multi field wires onCommit=applySharedProperty and
  RealtimeNumberInput fires onCommit on every onChange keystroke, while
  applySharedProperty wraps each in runAsSingleHistoryEntry → one undo entry
  PER KEYSTROKE; fix by moving the applySharedProperty fan-out off onChange
  onto the commit handler (Enter/blur), one runAsSingleHistoryEntry per
  committed edit, onChange staying visual — matching single selection. (c)
  bump the `multiBox` border from 1px to 2px in `Gizmo.css.ts`. Group MOVE
  undo and keyframe-aware multi editing are explicitly OUT of scope here —
  they belong to the keyframe-aware item (diamonds + one-undo group drag).
  Change: `openspec/changes/archive/2026-06-14-complete-multi-select-shared-props/`.

## [x] D-051 — Central keyframe-ability + inspector-field registry (single source) ⟨priority: high⟩

**What:** Introduce ONE central, per-element-kind registry that declares, for
every property, (1) whether it is keyframe-able (shows a diamond) and (2)
whether/where it appears in the inspectors — and make all three consumers read
from it: the right inspector (StyleSection), the timeline-left inspector, and
the multi-select editor. This replaces today's scattered, hand-written
per-kind decisions so a NEW element kind or property is defined once and is
automatically correct everywhere. Pure refactor + correctness pass: behavior
is unchanged EXCEPT the explicit diamond corrections below. Diamonds present
on the right inspector for a property MUST also appear for that property in the
timeline-left inspector (and vice-versa) — the registry guarantees parity.
**Why:** Keyframe-ability and inspector-field presence are currently decided
ad-hoc in multiple files (StyleSection hand-writes each kind; the timeline
panel and multi-select duplicate property knowledge — the D-050 tech-debt
note). This drift produced wrong diamonds (some properties have a useless
diamond, some that should animate have none) and right/left-panel
inconsistency, and it means every new element kind re-introduces the risk.
**Acceptance:**

- WHEN any property is rendered in the right inspector, the timeline-left
  inspector, or the multi-select editor THEN its keyframe-ability (diamond)
  and its presence/section come from ONE central per-kind registry, not
  per-file hand-written logic
- WHEN a property shows a keyframe diamond in the right inspector THEN the
  same property shows a keyframe affordance in the timeline-left inspector,
  and vice-versa (no panel disagrees with the other)
- WHEN the clock's `digits` or `mode` is shown THEN it has NO keyframe diamond
  (discrete settings, not animatable)
- WHEN border-radius, drop-shadow / text-shadow, or box-padding is shown (on
  any kind that has them) THEN each IS keyframe-able (diamond present) in both
  panels
- WHEN a ticker's, clock's, or sequence's TEXT properties are shown THEN they
  are keyframe-able EXCEPT font-family, font-weight, and the alignments (which
  have no diamond), matching the text element's own rule
- WHEN font-family, font-weight, or any alignment (horizontal/vertical) is
  shown on any element THEN it has NO keyframe diamond
- WHEN a NEW element kind or property is added in the future THEN declaring it
  once in the registry makes its diamonds and inspector presence correct in
  all three consumers with no per-file edits
- WHEN scenes authored before this change are loaded, played, previewed, and
  exported THEN behavior is unchanged (this is a refactor; the only intended
  user-visible change is the corrected diamond set above)
- WHEN the existing animation/keyframe behavior is exercised THEN it is
  unchanged — keyframing, evaluation, the B-005/006/007 read-path fixes, and
  the D-049/D-050 multi-select rules all still hold
  **Notes:** Foundation refactor — supersedes the D-050 "short-path
  duplication" tech debt (the scattered property lists fold into the
  registry). NO schema change to the data model itself; the registry is a
  RENDERER/inspector concern (it describes how each kind's existing schema
  properties are presented + animated), unless recon shows keyframe-ability is
  better expressed in `@cg/shared-schema` — if so, report before doing it.
  This is a prerequisite reordered AHEAD of D-042 (per-corner radius) and the
  pending multi-select drag/realtime fix, so both land on the registry instead
  of re-introducing scatter. Likely touches: a new registry module (per-kind
  property descriptors: id, section, keyframeable, panel presence), consumed
  by StyleSection.tsx, the timeline-left inspector, and MultiSelectSection.tsx
  / shared-properties.ts (which collapses into reading the registry). High-risk
  area (touches the keyframe subsystem + the large StyleSection) — must go with
  thorough regression tests and a behavior-preserving proof (existing suite
  green BEFORE the diamond corrections are layered on). Change:
  `openspec/changes/archive/2026-06-14-add-keyframe-ability-registry/`.

## [x] D-052 — Keyframe-able styling for time-driven elements ⟨priority: high⟩ — archived: `openspec/changes/archive/2026-06-15-ungate-time-driven-styling/`

**What:** استایلِ موجودِ ticker/clock/sequence (که امروز فقط ثابت است) را
**کیفریم‌پذیر** کن — همان الگوی cornerRadius در D-042. این انواع از قبل stroke /
رنگِ متن / backgroundColor / shadow / padding را به‌صورتِ static رندر می‌کنند؛ گیت
فقط روی animation است (دو لایه: field-registry که diamond نمی‌دهد، و runtime applier
که این استایل‌ها را به shape/text محدود می‌کند). D-052 آن گیتِ animation را برای این
سه نوع باز می‌کند.
**Why:** نویسنده باید بتواند رنگ/stroke/سایهٔ یک ticker یا clock یا sequence را
انیمیت کند (مثلِ shape/text)، نه فقط ثابت بگذارد. D-042 مرز را تمیز گذاشت
(cornerRadius از قبل باز شد)؛ این، بقیهٔ استایل‌ها را باز می‌کند.
**Acceptance:**

- WHEN روی ticker/clock/sequence یک track برای stroke (color/width/dash) اضافه شود
  THEN diamond در registry ظاهر می‌شود و runtime آن را روی band/box/stage root اعمال
  می‌کند (مثلِ stroke ثابتِ امروز)
- WHEN روی این سه نوع رنگِ متن (`color`) کیفریم شود THEN اعمال می‌شود و به items/
  digit span ارث می‌رسد (همان‌جا که static می‌نشیند)
- WHEN روی این سه نوع `backgroundColor` کیفریم شود THEN اعمال می‌شود — **فقط وقتی
  variant ِ solid ست است**؛ روی backgroundFill/colorFill ِ gradient هیچ diamond ظاهر
  نمی‌شود (gradient interpolate نمی‌شود)، دقیقاً مثلِ قاعدهٔ موجودِ fill.color
- WHEN روی این سه نوع shadow (offsetX/Y/blur/color) کیفریم شود THEN applier از
  `el.textShadow` می‌خواند و `text-shadow` می‌نویسد (نه box-shadow)، و اعمال می‌شود
- WHEN روی **clock یا sequence** padding (top/right/bottom/left) کیفریم شود THEN
  به‌صورتِ CSS padding روی root اعمال می‌شود
- WHEN روی **ticker** padding باشد THEN کیفریم‌پذیر **نیست** (معوق — padding ِ ticker
  روی inner viewport است و `viewportWidth` ِ درایور را تغذیه می‌کند؛ animate کردنش
  اندازه‌گیریِ crawl را desync می‌کند) — UI نباید diamond بدهد
- WHEN هرکدام از این استایل‌ها روی shape/text کیفریم شود THEN دقیقاً مثلِ امروز کار
  می‌کند (un-gating باید **additive** باشد؛ مسیرِ shape/text هرگز برداشته نشود)
- WHEN previewed و exported THEN رفتار یکسان است (همان runtime)

**Notes:** OpenSpec change با `## MODIFIED` روی دو capability ِ living:
`designer-inspector-registry` (carve-out پراپرتیهای حالا-فعال، مثلِ کاری که D-042
برای cornerRadius کرد) و `designer-box-styling` (اجازهٔ stroke animation روی
ticker/clock/sequence). کارِ runtime در `@cg/template-runtime` (اپلایرها) — بدونِ
capability ِ جدا؛ رفتار با specهای designer + تست‌های applier پین می‌شود. **پرخطر
(موتورِ پخش) — فاز ۱ recon انجام شد.** ticker padding عمداً معوق (follow-up). نکتهٔ
نام‌گذاری: مسیرِ animatable همان `text.color` است ولی روی این سه نوع فیلدِ static
به‌نامِ `color` است (یک object نیست) — اپلایر صرفاً node color را ست می‌کند.
Change: `openspec/changes/ungate-time-driven-styling/`.

## [x] D-053 — Multi-select number fields: drag + realtime with single-undo commit ⟨priority: high⟩

**What:** Restore single-selection UX to multi-select number fields: a field
scrubs by horizontal drag and updates live (onChange) while editing, AND each
committed edit (drag drop / Enter / blur) is exactly ONE undo entry. Replace the
D-050 type-to-edit workaround (drag + realtime removed) with the same model
single-selection uses — apply live without a history boundary so a burst
coalesces, set the boundary once on commit.
**Why:** D-050 made multi number-field undo deterministic by disabling drag and
realtime (commit-on-blur only), diverging from the single-selection feel the
owner asked for. Now that the cause is understood (applySharedProperty wraps
each apply in runAsSingleHistoryEntry — a leading+trailing boundary — so per-
keystroke/tick it spawned one undo each), the fix is to mirror the single drag:
live writes with no per-tick boundary (time-coalesced), one boundary on commit.
**Acceptance:**

- WHEN the operator drags a multi-select number field horizontally THEN all
  selected elements update live during the drag (realtime, like single
  selection), and the whole drag is ONE undo entry on release
- WHEN the operator types into a multi-select number field THEN the value
  updates live on each keystroke (onChange) across the selection, and the whole
  typed edit is ONE undo entry committed (a history boundary is set) on Enter or
  blur — exactly as single selection commits, isolated from the next edit
- WHEN the operator presses Escape while editing a multi-select number field
  THEN editing ends without a further change (parity with single selection — the
  last live value stays; Ctrl+Z reverts the whole one-entry edit). NOTE: this
  supersedes D-050's deferred "Escape discards" semantic, which the live model
  cannot honour (writes already applied on each keystroke)
- WHEN a committed multi edit is undone THEN one undo reverts the whole edit
  across all selected elements (no per-tick/per-keystroke undo spam)
- WHEN a multi-select number field is shown THEN it uses the SAME input
  primitive as single selection (drag-scrub enabled), not a type-to-edit-only
  field
- WHEN a shared field is "mixed" THEN it still shows the mixed state and edits
  commit the same single-undo, realtime way
- WHEN exactly one element is selected THEN its number-field behavior is
  unchanged (no regression to the single-selection scrub/commit path)
- WHEN a multi edit is made THEN it stays keyframe-free (this item does not add
  keyframes — keyframe-aware group editing is D-054)
  **Notes:** Follow-up to D-050 (`designer-multi-select`); reverses the
  type-to-edit trade-off in D-050's design.md. Root cause (confirmed in code):
  `applySharedProperty` (elements.ts) wraps the fan-out in
  `runAsSingleHistoryEntry` (leading+trailing `markHistoryBoundary`); fired per
  onChange it isolates every keystroke/tick into its own undo group, so D-050
  disabled realtime/drag. Fix: add a LIVE multi-apply path that fans
  `writeStaticAnimatable` over the selected ids WITHOUT a history boundary
  (writes time-coalesce in `store-core.set`'s COALESCE window, exactly like the
  single drag), and call `markHistoryBoundary()` once at the gesture/commit
  endpoint (drag drop / Enter / blur) — mirroring how single-selection drag
  coalesces ticks and boundaries only on pointerup. Re-enable drag-scrub +
  onChange-live on the multi number fields (remove D-050's `deferCommit` /
  `commitMode='blur'` on them); keep `applySharedProperty`'s boundary-wrapped
  form for discrete/instant commits (e.g. colour pick) that should each be one
  entry. Keyframe-free (writeStaticAnimatable); diamonds + keyframe-aware group
  move are D-054. Change: `openspec/changes/archive/2026-06-14-multi-select-realtime-fields/`.

## [x] D-054 — Keyframe-aware group move + diamonds in multi-select ⟨priority: high⟩

**What:** Make multi-select behave like single selection, fanned out. (1) Group
move on canvas is keyframe-aware: a selected member with a track on the moved
axis gets a keyframe at the playhead (as if dragged individually), else its
static base is written — exactly the single-drag rule. (2) The right-inspector
multi editor shows keyframe diamonds for properties keyframe-able across the
whole selection; clicking one toggles a keyframe on every selected element (one
undo). A partial selection (some members keyframed at this frame, some not) gets
a distinct THIRD diamond state (different colour). (3) Group field edits become
keyframe-aware too (Option B), so the same property never behaves differently
between a field edit and a canvas drag and the diamond never lies. D-053's
realtime/one-undo field behavior is preserved (an un-animated member still lands
on its static base — the keyframe-free path is just what the shared commit takes
for un-animated members).
**Why:** D-041/049/050/053 kept group editing keyframe-free (diamonds hidden,
group move/field edits write the static base) to avoid regressing the single
drag (D-006) and the B-005/006/007 read-path fixes. The owner wants group move
to keyframe animated members at the playhead and working diamonds in the multi
inspector — i.e. multi == single, fanned out.
**Acceptance:**

- WHEN a multi-selection is dragged on canvas AND a selected member has a track
  on the moved axis THEN that member gets a keyframe at the current frame holding
  the dragged value (as if dragged alone); a member with no track on that axis
  has its static base written; the whole drag is ONE undo entry
- WHEN a dragged member has a position track THEN the keyframe captures the
  evaluated-at-playhead start value plus the drag delta (B-005-safe — no revert
  to a stale base)
- WHEN more than one element is selected THEN the right inspector shows a
  keyframe diamond for every property that is keyframe-able for ALL selected
  kinds (per the D-051 registry); properties not shared/keyframe-able across the
  selection show no diamond
- WHEN every selected element has a keyframe at the current frame for a shared
  property THEN its diamond shows the "at-frame" (filled) state; WHEN none do,
  the "empty" state; WHEN SOME do and some don't, a distinct THIRD "partial"
  state (visually different colour)
- WHEN the operator clicks a shared property's diamond AND all selected already
  have a keyframe there THEN the keyframe is removed from all; WHEN some or none
  do THEN a keyframe is added to every selected element that lacks one — each as
  ONE undo entry across the selection
- WHEN the operator edits a shared property's value in the multi inspector AND a
  selected member has a track for it THEN that member keyframes at the playhead;
  an un-animated member gets its static base — same rule as the canvas drag, and
  still realtime + one undo on commit (D-053 preserved)
- WHEN exactly one element is selected THEN single-drag, the single inspector
  diamonds, commitAnimatable, togglePropertyKeyframe, upsertKeyframe, and the
  B-005/006/007 behavior are ALL unchanged (no regression)
- WHEN a scene is played/previewed/exported after a group keyframe edit THEN the
  keyframes behave identically to ones authored via single selection
  **Notes:** Final multi-select chain item; depends on D-051 (registry drives
  diamond presence) and D-053 (the live fan-out + onCommitBoundary infra).
  Confirmed reuse seam (recon): `commitAnimatable` (timeline.ts) already routes
  keyframe-at-playhead-vs-static internally; group paths must call THAT shared
  helper in a loop. (1) Group move: in `beginGroupDrag` (CanvasOverlay.tsx) swap
  the two `writeStaticAnimatable` calls → `commitAnimatable` (per axis, per
  member) — leading+trailing boundaries already correct; `m.x/m.y` are already
  the evaluated-at-playhead start (group-move.ts), so B-005-safe. (2) Field
  edits: add a keyframe-aware sibling of D-053's `applySharedPropertyLive` (loop
  `commitAnimatable`, no per-tick boundary, `onCommitBoundary` unchanged); point
  MultiSelectSection number fields at it. (3) Diamonds: render a point per shared
  keyframe-able property (gate on all-selected `isKeyframeable`), an aggregate
  variant (empty / at-frame / partial — add the third `KeyframeIndicator`
  variant), and a fan-out `togglePropertyKeyframe` over the selection wrapped in
  ONE `runAsSingleHistoryEntry`. DO NOT modify `commitAnimatable`,
  `togglePropertyKeyframe`, `upsertKeyframe`, or the single-drag handlers — only
  add new callers (the recon's near-zero-regression strategy). Group move stays
  position-only (resize/rotate group is still out); non-transform shared-prop
  diamonds (stroke/shadow/…) are field-edit-only. Mixed-kind: a property shows a
  diamond only if keyframe-able for every selected kind. Change:
  `openspec/changes/archive/2026-06-14-keyframe-aware-group-move/`.

## [x] D-055 — border-radius UI visual polish (match Loopic) ⟨priority: medium⟩ — shipped (`ddc1829`, #104); no OpenSpec change (focused visual fix, as the note predicted), so nothing to archive. Layout pinned by `apps/designer/tests/border-radius-layout.test.ts`

**What:** اصلاح ظاهرِ کنترلِ border-radius در inspector تا با تصاویرِ مرجعِ Loopic بخواند. عملکرد (از D-042) درست است؛ این فقط ظاهر/چیدمان است.
**Why:** کنترلِ فعلی کار می‌کند ولی ظاهرش با مرجع نمی‌خواند: حالتِ چهارگوشه فشرده است، toggle یک نوارِ جدا اضافه کرده، و آیکونِ حالتِ یکنواخت تودرتوست.
**Acceptance:**

- WHEN per-corner radius فعال است THEN چهار اینپوتِ تمیزِ کنارِ هم با diamond نمایش داده شود (نه فشرده با آیکونِ گوشه‌دارِ داخلِ هر اینپوت)
- WHEN حالتِ per-corner فعال است THEN toggle همان آیکونِ گوشهٔ راست باشد که شکلش تغییر می‌کند (نه یک نوارِ پهنِ جدا در ردیفِ پایین)
- WHEN حالتِ uniform فعال است THEN آیکونِ toggle مربعِ گوشه‌گردِ ساده باشد (نه آیکونِ تودرتو)

**Notes:** کاملاً ظاهری، بدون تغییرِ schema/runtime/spec behavior — focused fix، احتمالاً بدون OpenSpec change. مرجع: `docs/designer-guide/sample-assets/D-042-radius-0.png` (یکنواخت) و `D-042-radius-1.png` (چهارگوشه). وضعیتِ فعلی برای مقایسه: `D-042-radius-3.png` / `D-042-radius-4.png`.

## [x] D-056 — Strip box styling from content-driven element types ⟨priority: high⟩ — archived: `openspec/changes/archive/2026-06-15-strip-box-styling-content-driven/`

**What:** انواعِ محتوا-محور (ticker/clock/sequence) **جعبه نیستند** — فقط متن/دیتای
خود را می‌آورند. box-styling (background رنگ+fill، border-radius، box padding،
path-style شاملِ stroke، box drop-shadow) را از این انواع بردار؛ اگر پس‌زمینه/سایهٔ
جعبه لازم است، یک shape ِ جدا زیرشان می‌نشیند (دیزاینر هماهنگ می‌کند). فقط
**text-shadow + رنگِ متن (شاملِ gradient) + font/text styling** روی این انواع می‌ماند.
المانِ `text` کاملاً **بدونِ تغییر** است (همه‌چیزش را نگه می‌دارد). repeater از قبل
box-free است (بدونِ تغییر). این بخشی از D-042/D-052 را برای این سه نوع **برمی‌گرداند**
— عمدی.
**Why:** این انواع ذاتاً محتوا-محورند؛ دادنِ box-styling ِ کامل بهشان یعنی تکرارِ کاری
که shape بهتر می‌کند، به‌علاوهٔ پیچیدگی (مثلِ تداخلِ gradient/background). معماریِ
لایه‌ای (shape ِ پس‌زمینه + متن رویش) تمیزتر است و با جریانِ Lottie/AF هم سازگار
(کلِ ظاهر درونِ asset پخته شده).
**Acceptance:**

- WHEN یک ticker/clock/sequence در inspector باز شود THEN کنترل‌های background،
  border-radius، box padding، stroke/path-style، و box drop-shadow **نمایش داده
  نمی‌شوند**؛ فقط رنگِ متن (شاملِ gradient)، Text Shadow، و font/text styling هست
- WHEN روی این انواع چیزی کیفریم شود THEN فقط transform/opacity/filter + رنگِ متن +
  shadow (text-shadow) کیفریم‌پذیرند؛ stroke/cornerRadius/background/padding **نه**
- WHEN این انواع رندر شوند (canvas/preview/export) THEN runtime هیچ background/
  stroke/border-radius/box-padding برایشان نقاشی نمی‌کند؛ فقط متن + text-shadow +
  رنگِ متن (شاملِ gradient)
- WHEN بخشِ سایهٔ این انواع دیده شود THEN عنوانش **"Text Shadow"** است (نه "Drop
  Shadow")، و offsetX/offsetY در **یک خط** هستند (مثلِ المانِ text) — جذبِ ب/ج
- WHEN المانِ **text** یا **shape** باز/رندر شود THEN box-styling‌اش دقیقاً مثلِ امروز
  است (reversionها kind-gated؛ text/shape هرگز لمس نمی‌شوند)
- WHEN یک stroke به‌صورتِ برنامه‌ای روی این انواع ست شود THEN برای آنها **نوشته
  نمی‌شود** (boxKind برای stroke به shape/text باریک شده — strict)

**Notes:** OpenSpec change با `## MODIFIED`/`## RENAMED` روی ۵ capability:
`designer-box-styling` + `designer-inspector-registry` (carve-back) و
`designer-ticker-element` + `designer-clock-element` + `designer-sequence-element`
(توصیفِ زیرمجموعهٔ styling). migration = گزینهٔ ب (schema فیلدها را نگه می‌دارد —
بدونِ تغییرِ breaking؛ دادهٔ مرده بی‌ضرر چون این انواع هنوز جایی استفاده نشده‌اند)،
**جز** boxKind برای stroke که strict باریک می‌شود. **برمی‌گرداند** D-042 (cornerRadius)
و D-052 (stroke/text-color/background/shadow/padding) را برای این سه نوع. B-016 برای
clock/sequence منتفی می‌شود (background رفت)؛ برای text جدا می‌ماند (B-016 ِ باریک).
repeater دست‌نخورده. **پرخطر (schema/موتورِ پخش/بازگردانیِ specها) — فاز ۱ recon انجام
شد.** Change: `openspec/changes/strip-box-styling-content-driven/`.

## [x] D-057 — Separate text-shadow and box-shadow on the text element ⟨priority: medium⟩ — change: `openspec/changes/separate-text-box-shadow/` — archived: `openspec/changes/archive/2026-06-16-separate-text-box-shadow/`

**What:** المانِ text باید **دو** بخشِ سایهٔ مجزا داشته باشد: «Text Shadow»
(`text-shadow`، روی متن) و «Box Shadow» (`box-shadow`، روی جعبه). امروز text فقط یک
بخشِ سایه در UI دارد (با نامِ غلطِ «Drop Shadow» که به `textShadow` وصل است). این
آیتم آن را به «Text Shadow» تغییرِ نام می‌دهد و یک بخشِ «Box Shadow» اضافه می‌کند
(روی فیلدِ `shadow` ِ box که از قبل در schema هست). همچنین برای **یکدستی**، بخشِ
سایهٔ shape (مستطیل/دایره) — که الان «Drop Shadow» نام دارد و به `box-shadow` وصل است
— نامش به «Box Shadow» تغییر می‌کند (فقط برچسب، بدونِ تغییرِ رفتار).
**Why:** text واقعاً یک جعبهٔ کامل است؛ هم سایهٔ متن هم سایهٔ جعبه معنا دارد، ولی
امروز فقط یکی در دسترس است و اسمش هم گمراه‌کننده است. نام‌گذاریِ یکدست («Text Shadow»
برای متن، «Box Shadow» برای جعبه) در کلِ اپ شفاف‌تر است.
**Acceptance:**

- WHEN المانِ text در inspector باز شود THEN دو بخشِ سایهٔ مجزا دارد: «Text Shadow»
  (روی `textShadow`) و «Box Shadow» (روی `shadow` ِ box)، هر دو مستقل
- WHEN روی text یک «Box Shadow» ست/کیفریم شود THEN به‌صورتِ `box-shadow` رندر می‌شود
  (مستقل از text-shadow) و کیفریم‌پذیر است
- WHEN روی text یک «Text Shadow» ست/کیفریم شود THEN به‌صورتِ `text-shadow` رندر
  می‌شود (رفتارِ امروز، فقط نامِ بخش از «Drop Shadow» به «Text Shadow» عوض شده)
- WHEN یک shape (مستطیل/دایره) در inspector باز شود THEN بخشِ سایه‌اش «Box Shadow»
  نام دارد (قبلاً «Drop Shadow») و رفتارش دقیقاً مثلِ امروز است (`box-shadow`،
  کیفریم‌پذیر) — فقط برچسب عوض شده
- WHEN previewed و exported THEN هر دو سایهٔ text یکسان رفتار می‌کنند

**Notes:** فیلدِ `shadow` ِ box از قبل روی text در schema هست (recon تأیید کند که در
UI نمایش داده نمی‌شود و در scene-builder/applier برای text رندر می‌شود یا باید اضافه
شود). فقط text بخشِ جدید می‌گیرد؛ shape فقط تغییرِ نام. انواعِ محتوا-محور
(ticker/clock/sequence) از D-056 فقط «Text Shadow» دارند — دست نمی‌خورند.
render/keyframe-touching → **دو-فازی (recon اول)**. احتمالاً `## MODIFIED` روی
capabilityِ مربوط به shadow/styling. Change: `openspec/changes/separate-text-box-shadow/`.

## [x] D-058 — Per-corner border-radius two-row layout ⟨priority: medium⟩ — shipped (`191dafc`, #115); no OpenSpec change (focused layout fix, as the note predicted), so nothing to archive. Layout pinned by `apps/designer/tests/border-radius-layout.test.ts`

**What:** در حالتِ per-corner، چهار اینپوتِ border-radius را در **دو ردیف** بچین:
ردیفِ بالا گوشه‌های بالا (top-left / top-right)، ردیفِ پایین گوشه‌های پایین
(bottom-left / bottom-right). امروز چهار اینپوت در یک ردیفِ فشرده‌اند و وقتی مقدار
۲-۳ رقمی می‌شود کامل دیده نمی‌شود. عملکرد درست است؛ این فقط چیدمان است.
**Why:** اینپوت‌های یک‌ردیفه برای مقادیرِ ۲-۳ رقمی جا ندارند (مقدار بریده می‌شود)، و
چیدمانِ دو-ردیفه که با موقعیتِ مکانیِ گوشه‌ها می‌خواند هم خواناتر است هم از نظرِ UX
شهودی‌تر.
**Acceptance:**

- WHEN per-corner radius فعال است THEN چهار اینپوت در دو ردیف نمایش داده می‌شوند:
  بالا = top-left و top-right، پایین = bottom-left و bottom-right
- WHEN مقدارِ یک گوشه ۲ یا ۳ رقمی شود THEN مقدارِ کامل دیده می‌شود (بریده نمی‌شود)
- WHEN هر گوشه کیفریم/diamond داشته باشد THEN diamondها مثلِ قبل کار می‌کنند (فقط
  چیدمان عوض شده، نه رفتار)

**Notes:** کاملاً ظاهری، بدونِ تغییرِ schema/runtime/spec behavior — focused fix،
احتمالاً بدونِ OpenSpec change (مثلِ D-055). روی shape و text (انواعِ محتوا-محور از
D-056 دیگر border-radius ندارند). در `BorderRadiusSection` (`StyleSection.tsx`).
مرجع برای مقایسه: `docs/designer-guide/sample-assets/D-042-radius-1.png` (چهارگوشه).

## [x] D-059 — Friendly validation presets for dynamic text fields ⟨priority: low⟩ — merged (#308, `59570d4`), archived (`openspec/changes/archive/2026-07-18-add-field-validation-presets/`): the Inspector's Dynamic / Data section authors a text/multiline field's `pattern` through a named-preset select — None, Email, Phone, Digits only, Letters only, Uppercase code, Time (HH:MM), URL, Custom (advanced) — writing each preset's vetted ANCHORED (`^…$`), flagless regex source to the existing `pattern` through the existing field-meta update path (`renderer/features/inspector/pattern-presets.ts` + `DynamicDataSection.tsx`); the digit / letter shapes accept Persian and Arabic-Indic forms alongside Latin. Custom is a DISPLAY state, not a stored value: a stored pattern shows the preset that spells it, None when absent, Custom otherwise — so a hand-written pattern from before the change loads as Custom with its regex intact and the raw regex box pre-filled. UI-only layer: no field model, schema, runtime, or export change

**What:** Replace the raw-regex `pattern` input on text/multiline dynamic fields with a
named-preset dropdown (e.g. Email, Phone, Digits only, Letters only, Uppercase code,
Time HH:MM, URL) that writes a vetted regex under the hood, plus a "Custom (advanced)"
option exposing today's raw regex box. Follows the existing Preset-with-custom-escape
idiom (EasingEditor / sequence-presets): a stored pattern matching a preset shows that
preset, otherwise "Custom".
**Why:** `pattern` is a raw regex source string today — developer-facing, so broadcast
designers don't know it and can't use it. Presets make the common free-text shapes
accessible without regex; the advanced escape keeps full power. (Numeric range,
constrained choice, and length are already covered by the `number` / `select` /
`boolean` field types + minLength/maxLength, so presets need only cover free-text shapes.)
**Acceptance to be detailed when scheduled.**
**Notes:** UI-only layer over the existing `pattern` field — schema/runtime untouched,
non-breaking (existing custom patterns load as "Custom"). Anchor presets with ^…$ for
whole-value matches (avoids the unanchored-substring gotcha). Single-phase, low-risk.
Capabilities: designer-dynamic-fields + designer-inspector. Sequenced after the
UX-feature wave (D-042→D-048).

## [x] D-060 — Auto-size text rendering (consume fitMode) ⟨priority: medium⟩ — archived: `openspec/changes/archive/2026-06-29-consume-fitmode-auto-size-text/` (consumes fitMode; covers D-046, #223)

**What:** Make the text element's Sizing actually work — when fitMode=auto the box hugs its text
content instead of using transform.size (today fitMode/autoSqueeze are stored but never read).
Define the auto semantics (auto-width vs auto-height vs both), the transform/gizmo interaction (size
handles on a content-sized box), wrap, the D-045 align/vertical-align interaction, and deterministic
runtime sizing.
**Why:** the Auto/Fixed toggle has no visible effect; auto sizing is half-built (schema + UI scaffold
exist, rendering does not).
**Acceptance to be detailed in a dedicated design session.**
**Notes:** prerequisite for D-046 (the guard); ship D-046 coupled with it. Touches
layout/transform/gizmo + align/wrap. Sized like C-001 — its own design pass.

## [ ] D-061 — Text decoration / transform / variant controls ⟨priority: low⟩

**What:** Add font-decoration (underline/line-through), text-transform (uppercase/lowercase/
capitalize), and font-variant (small-caps) to the text element — schema + renderer + controls in the
D-048 text-settings popover. D-048 left these out (they don't exist yet, so adding them is feature
work, not appearance-only).
**Why:** the D-048 popover was envisioned with five font controls; only weight + style exist.
**Acceptance to be detailed when scheduled.**
**Notes:** decide which kinds get them (text only, or also ticker/clock/sequence). Likely
non-keyframeable (parity with weight/style). Capabilities: designer-inspector + shared-schema +
template-runtime.

## [x] D-062 — Render per-project image assets in exported output ⟨priority: high — D-040 prerequisite⟩ — archived: `openspec/changes/archive/2026-06-17-render-image-assets-in-exports/`

**What:** Make per-project image elements actually render in exported `.vcg` and single-file HTML.
Today the runtime emits `<img data-cg-asset-id>` with NO `src`; only the Designer preview wires it
(blob-URL map). `.vcg` packages the bytes but the served runtime never sets `src`; the single-file
HTML inlines fonts but not image bytes. This wires the byte→`src` path: the runtime gains an
`assetUrls` boot option (sets each image's `src`), the `.vcg` bakes the packaged relative paths, and
the single-file HTML base64-inlines the bytes. A missing image is reported at export (`.vcg` blocks,
HTML warns), never silently broken.
**Why:** surfaced by D-040 Phase-1 recon (the shared image library / draft `add-shared-image-library`):
exported images don't render at all today, so D-040's "inline like a per-project asset" had no
per-project baseline to build on. This is that foundational baseline — **a prerequisite for D-040**.
**Acceptance:**

- WHEN a scene with a per-project image is exported to `.vcg` THEN the bytes are packaged and the
  served runtime sets the `<img>` `src` from them (renders, no external/`file://` access)
- WHEN exported to single-file HTML THEN the bytes are base64-inlined and the `<img>` `src` is set
  (renders offline, self-contained)
- WHEN an image's bytes don't resolve THEN export reports it (`.vcg` blocks with an error; HTML warns)
  — never a silent broken export
- WHILE the Designer preview is unchanged (it keeps wiring `src` host-side)

**Notes:** project source ONLY; the byte resolver is written source-aware-READY so D-040/PR-2 adds the
shared-library branch in one place (`resolveImageAsset`). Runtime `assetUrls` seam shared by both
exporters. Known limitation: images stamped into repeater rows at play time aren't re-wired (static
tree only) — now filed as D-064. Capabilities: designer-image-export (new). Change:
`openspec/changes/render-image-assets-in-exports/`.

## [x] D-063 — Drag a shared-library image onto the canvas ⟨priority: low-medium⟩ — DROPPED (2026-07-13), never implemented; ID retired, NOT reused

> **Dropped as redundant, not deferred.** The Shared Library panel is
> **device-level** and is slated to move OUT of the per-project UI to the
> landing / home screen (**D-066**), so a "drag a thumbnail from the Shared
> Library panel onto this project's canvas" gesture has no stable home — after
> D-066 the panel no longer sits beside the canvas. Shared images stay placeable
> through the canvas logo tool + the inspector combo (D-040), which do not depend
> on panel adjacency. **Project Assets keeps its own canvas drag-drop (D-001),
> unchanged** — that panel is per-project and stays in the left rail.

## [~] D-064 — Re-wire repeater-stamped image `src` at play time ⟨priority: medium⟩ — CLOSED IN CODE 2026-10-14 by `IMAGE-PAGES-01` §0.1, with [[B-102]]

— The same cause as [[B-102]]: a repeater row is stamped at every fresh play, after the page-wide `applyAssetUrls` walk. `stampRows` now runs it on each row it builds. Pinned by `packages/template-runtime/tests/nested-image-assets.test.ts` (authored rows, and rows stamped from a bound list delivered with the take). Stays `[~]` until the on-air check and a Linux `e2e` that RAN.

**What:** D-062 wires image `src` for the STATIC element tree only (the
runtime applies the `assetUrls` map once over the built tree). Images stamped
into repeater rows AT PLAY TIME (D-030 clones a child composition per data
row) are produced after that pass, so their `<img data-cg-asset-id>` never get
a `src` and the image does not render in the exported `.vcg` / single-file
HTML. Re-apply the `assetUrls` mapping to image nodes created during repeater
stamping (and any equivalent play-time DOM growth) so images/logos inside
repeater rows render in export.
**Why:** Documented D-062 limitation ("images stamped into repeater rows at
play time aren't re-wired — static tree only"). It is a correctness gap: a
repeater whose child composition contains an image (per-project or a shared
logo) exports without that image rendering.
**Acceptance:**

- WHEN a repeater whose child composition contains an image element is
  exported (`.vcg` or single-file HTML) and played THEN each stamped row's
  image gets its `src` from the packaged / inlined bytes and renders (no
  missing image)
- WHEN the image is a `source: 'shared'` logo THEN it resolves via the same
  two-source path (D-040)
- WHILE the static-tree wiring (D-062) is unchanged
  **Notes:** Runtime change in `@cg/template-runtime` — re-run the `assetUrls`
  application after repeater stamping (the play-time DOM mutation), not only on
  the initial static tree. Relates to D-030 (repeater), D-062 (image export),
  D-040 (shared source).

## [ ] D-065 — Shared library: keyboard-Delete to remove a selected library image ⟨priority: low⟩

— owner decision 2026-10-14 (DESIGNER-DECISIONS Q13): built against the home-screen library, after D-066 moves it there.

**What:** In the Shared Library panel, selecting a library image (clicking a
thumbnail) currently only marks it as the canvas logo tool's target — there is
no keyboard affordance to act on it. Support removing the selected library
image via the keyboard **Delete** key, so the panel selection has a useful
direct action (removal already exists via the right-click context menu →
"Remove from library").
**Why:** Selecting a thumbnail today has no Delete-key action; the only removal
path is the context menu. A Delete shortcut matches the canvas / timeline
delete-selection muscle memory and makes the panel selection meaningful.
**Acceptance:**

- WHEN a Shared Library image is selected and the operator presses Delete (with
  panel focus, not a text field) THEN that library image is removed — the same
  flow as the context-menu "Remove from library" (usage warning included) — and
  any still-open logo referencing it falls back to a placeholder (never a crash)
- WHILE Delete with a CANVAS element selected still deletes the element (the
  existing `App.tsx` behavior) — the two Delete targets must not conflict
  **Notes:** **Confirm the exact Delete target at scheduling** — the Shared
  Library PANEL item vs the canvas LOGO element (the canvas Delete handler
  already deletes the selected element; scope the panel's Delete to panel focus
  so they don't collide). **Sequence AFTER D-066** (the panel relocation): this
  item assumes the library panel's CURRENT location, and both the exact Delete
  target and its focus scoping depend on where the library UI ends up — schedule
  it once that home is settled, so the focus scope is written against the final
  surface rather than re-done. Builds on D-040 (`designer-shared-image-library`).

## [ ] D-066 — Relocate shared-library management out of the per-project UI ⟨priority: low⟩

— owner decision 2026-10-14 (DESIGNER-DECISIONS Q13): **(a)** — manage the device-wide image library on the home screen; then D-065 there.

**What:** The shared image library is DEVICE-LEVEL (shared across every
project), but its management panel currently lives inside a single project's
left-rail (alongside Compositions / Project Assets). Move it to a
project-independent location — the project picker / home screen, or a dedicated
app-level library area — so its placement matches its scope. **Placement only;
functionality unchanged** (add / list / remove, the canvas logo tool, and the
inspector combo all stay as-is).
**Why:** Putting a device-wide library inside one project's chrome is
misleading — it reads as project-scoped. Surfacing it at an app / home level
makes the "shared across projects" model obvious and keeps the per-project
left-rail focused on project content.
**Acceptance:**

- WHEN the operator manages the shared library THEN it is reachable from a
  project-independent location (project picker / home, or an app-level library
  area), not only from inside an open project's left-rail
- WHILE the library's behavior is unchanged — the same device store, the canvas
  logo tool, and the inspector combo continue to work
  **Notes:** Placement / information-architecture change only; no schema or
  resolver change. Decide the exact home (landing view vs an app-level area) at
  scheduling. Builds on D-040 (`designer-shared-image-library`).

## [x] D-067 — Image-import loading indicator (both asset panels) ⟨priority: low-medium⟩ — archived: `openspec/changes/archive/2026-06-20-add-image-import-loading/`

> **Done** — archived `openspec/changes/archive/2026-06-20-add-image-import-loading/`.
> The multi-select + prepend follow-up archived
> `openspec/changes/archive/2026-06-20-add-import-multiselect-prepend/`; its two
> sub-features — **D-069** (pick cancel-hang / freeze fix on the pick→store seam)
> and **D-070** (multi-select import + prepend) — are **headerless import
> sub-labels** (no own `##` entry; IDs reserved, not reused). B-020/B-021 were
> fixed on the same branch.

**What:** Importing an image — especially a large one — takes a moment to
decode / store / thumbnail with no feedback today. Show a lightweight loading
state (a spinner tile for the in-progress item) in BOTH asset panels (Project
Assets and Shared Library) while an import runs, cleared when the asset is ready
(replaced by the real thumbnail) or on error / cancel.
**Why:** After the file dialog closes the panel sits unchanged until the
thumbnail appears; for a large image that dead gap looks like nothing happened.
**Acceptance:**

- WHEN an image import is in progress THEN the panel shows a loading indicator
  for the pending item
- WHEN the import resolves THEN the indicator is replaced by the real thumbnail
- WHEN the import is cancelled or errors THEN the indicator is cleared (no stuck
  spinner)
- WHILE the import logic itself is unchanged (only pending state is surfaced)
  **Notes:** The panels don't share an import path (separate bridge methods /
  stores / hooks), so the shared mechanism is a `useImportPending` hook + a
  shared `ImportingThumb` tile used by both. Capabilities:
  `designer-shared-image-library` (MODIFIED) + `designer-project-assets`
  (net-new — the Project Assets panel had no living capability). Change:
  `openspec/changes/archive/2026-06-20-add-image-import-loading/`.

## [x] D-068 — Shared Library: search + grid/list view toggle (parity with Project Assets) ⟨priority: low-medium⟩ — archived: `openspec/changes/archive/2026-06-20-add-shared-library-search-view-toggle/`

> **Done** — archived `openspec/changes/archive/2026-06-20-add-shared-library-search-view-toggle/`.

**What:** The Project Assets panel has a filename search field and a grid/list
view toggle; the Shared Library panel (D-040) was mirrored only partially and
lacks both. Add a **search** field (case-insensitive filename filter; empty
query shows all) and a **grid/list view toggle** (persisted, default grid) to
the Shared Library panel, reusing the existing Project Assets controls / styles
/ idiom — no new pattern.
**Why:** A growing device library is hard to scan without search or a compact
list view; the per-project assets panel already offers both, so the Shared
Library should match for consistency.
**Acceptance:**

- WHEN the operator types in the Shared Library search field THEN the list shows
  only images whose filename contains the query (case-insensitive); an empty
  query shows every image
- WHEN the operator toggles the view THEN the thumbnails switch between grid and
  list (the `AssetThumb` layout) and the choice persists across the session,
  independently of the Project Assets view setting
  **Notes:** UI only — no schema / store / bridge / resolver change. Reuse
  `ProjectAssetsPanel`'s `GridIcon` / `ListIcon` + the `ProjectAssetsPanel` /
  `AssetThumb` styles; `SharedImageThumb` gains a `layout` prop; its own
  `localStorage` key (`cg.designer.sharedLibraryView`). Builds on D-040
  (`designer-shared-image-library`). Change:
  `openspec/changes/archive/2026-06-20-add-shared-library-search-view-toggle/`.

## [x] D-071 — Off-frame pasteboard, export-excluded (Phase A: export filter + Phase B: editor) ⟨priority: medium⟩

> **Both phases shipped + archived.** **Phase A (export filter)** — merged (PR #153), archived
> `openspec/changes/archive/2026-06-21-off-frame-export-filter/`. **Phase B (editor pasteboard)** —
> merged (PR #155/#156), archived `openspec/changes/archive/…-pasteboard-editing/`: a symmetric dark
> pasteboard around the frame where the author parks/sees/moves shapes; the authoring `.cg-stage`
> clip is lifted (a new `authoring` flag on `preview.load`, independent of D-087's `broadcast`) so
> off-frame shapes paint + are selectable, while the broadcast modal + export keep the native clip +
> the Phase-A filter. A follow-up (B-026, PR #157, archived
> `openspec/changes/archive/…-pasteboard-extent-fits-content/`) made the extent **grow-to-fit** so a
> shape parked far off-frame stays visible/selectable. **Deferred:** the during-drag whole-canvas
> jitter at extreme parking distances is filed as **B-027** [DEFERRED] (see `docs/prd/bugs-designer.md`).

**What:** A "dark area" (pasteboard) OUTSIDE the frame where the author parks/stages shapes. They
stay visible + editable in the editor and PERSIST in the saved `.cg.json`, but are EXCLUDED from
the broadcast export (`.vcg` / HTML / preview output) when FULLY off-frame. On-frame and
partially-off content is unaffected (partially-off is clipped to the frame as today). _Phase A_
delivers the export-side filter only; _Phase B_ delivers the editor pasteboard UI.

**Why:** A staging/scratch surface (Figma/AE pasteboard) + a leaner single-file export
(fully-off-frame shapes don't bloat the bytes). Off-frame content is already clipped invisible on
air by the runtime's `.cg-stage { overflow: hidden }`, so Phase A's filter leaves the rendered
output IDENTICAL — it only stops dead-weight bytes (an off-frame image's asset is never gathered)
from shipping. Authors can already place elements off-frame (`position` is unclamped), so the win
is real even before the pasteboard UI.

**Acceptance (Phase A):**

- WHEN a composition is exported (`.vcg` / HTML) or previewed (broadcast) AND it contains a STATIC
  element whose AABB is FULLY outside the frame THEN that element is absent from the output and its
  image asset is not gathered/packaged
- WHEN the same scene is projected for editing (`editSceneOf`) or written by Save THEN the off-frame
  element is present and unchanged (export-only; staging shapes persist)
- WHEN an off-frame element has a transform keyframe (could slide on-frame), is partially-on, sits
  under an animated container, or is inside a repeater template THEN it is KEPT (conservative)
- WHEN a static element is rotated/scaled THEN the decision uses its rotated AABB (4 transformed
  corners), not a naive position check

**Notes:** Conservative "keep when in doubt" rule in `dropFullyOffFrameForExport`
(`renderer/state/off-frame.ts`), called inside `scopeSceneToComposition` AFTER the D-086 closure
scope — the single projection `.vcg`/HTML/preview share, upstream of image collection + `pack()`.
No exporter/packager/runtime/schema change. Recon (umbrella): `design.md` in
`openspec/changes/pasteboard-editing-export-excluded/`. Tests:
`apps/designer/tests/off-frame-export-filter.test.ts` (drop + every keep + boundary) +
`apps/designer/tests/e2e/off-frame-export.spec.ts`. Change:
`openspec/changes/off-frame-export-filter/`.

## [x] D-072 — Guide coordinate readout on hover / drag ⟨priority: low⟩ — archived: `openspec/changes/archive/2026-06-29-guide-coordinate-readout/`

**What:** When the operator hovers a persistent ruler guide OR is dragging one, show a small
badge with that guide's scene coordinate in px (`x: 960` for a vertical guide, `y: 540` for a
horizontal one). Updates live while dragging. Applies to the operator's draggable ruler guides
(`state.guides`), NOT the transient snap/alignment guides.

**Why:** Today a guide can be placed/dragged but its exact position is invisible — the author
has to eyeball it. A coordinate badge (Figma/AE behaviour) makes guides precise without opening
any panel. Pure editing affordance; no effect on render/export/playout.

**Acceptance:**

- WHEN the pointer is over a persistent ruler guide THEN a badge shows that guide's scene
  coordinate in px (vertical guide → `x: <n>`, horizontal → `y: <n>`)
- WHEN a guide is being dragged THEN the badge stays shown and its value updates live as the
  guide moves (the badge persists for the whole drag even if the pointer leaves the strip)
- WHEN neither hovering nor dragging a guide THEN no badge is shown
- WHEN the canvas is zoomed or scrolled THEN the badge tracks the guide's screen position and
  stays within the visible viewport

**Notes:** Overlay-only — a styled, non-interactive (`pointerEvents:none`) badge in the
non-scrolling overlay in `CanvasArea.tsx`; active guide = hovered OR dragging (dragging wins).
Transient view state lives in the component (do NOT add it to the store). No schema/store/render
change. Coordinate is scene px (scene 0,0 = frame top-left, per the pasteboard offset).
Change: `openspec/changes/archive/2026-06-29-guide-coordinate-readout/` (merged #160).

## [x] D-073 — Arrow-key nudge for the selection (Shift = larger step) ⟨priority: low⟩ — archived: `openspec/changes/archive/2026-06-29-arrow-key-nudge/`

**What:** With one or more elements selected and no editable field focused, the arrow keys move
the selection by 1px (scene px); holding **Shift** moves by 10px. Keyframe-aware (same path as a
drag), respects locked/hidden members, single undo step per key-press run.

**Why:** Pixel-precise positioning without dragging — standard editor behaviour. Reuses the
existing keyframe-aware group-move commit path, so animated and multi-selected elements behave
exactly as they do when dragged.

**Acceptance:**

- WHEN an element is selected and an arrow key is pressed THEN it moves 1px in that screen
  direction (Left = −x, Right = +x, Up = −y, Down = +y) — spatial, independent of RTL
- WHEN Shift is held with an arrow key THEN the step is 10px
- WHEN multiple elements are selected THEN every movable (visible + unlocked) member moves by
  the same delta; locked/hidden members do not move
- WHEN the moved element/axis is animated THEN the nudge writes a keyframe at the playhead
  (start value + delta), matching drag behaviour; otherwise it writes the static value
- WHEN an arrow key is held (auto-repeat) THEN the whole repeat run collapses to ONE undo step
- WHEN nothing is selected, OR the focus is in an input/textarea/select/contentEditable THEN the
  arrow keys do nothing (no nudge, default behaviour preserved)

**Notes:** New keydown effect in `App.tsx` cloned from the Delete/Backspace handler; new store
action `nudgeSelection(dx, dy)` mirroring `beginGroupDrag`'s `commitAnimatable` path (no
snapping). One `markHistoryBoundary()` on the first event of a run (`!e.repeat`). Ripple:
`ShortcutsModal.tsx`. No schema/render/export change. Change: `openspec/changes/archive/2026-06-29-arrow-key-nudge/` (merged #160).

## [x] D-074 — Remove the border on the timeline zoom slider ⟨priority: low⟩ — focused fix, merged (#167)

**What:** The timeline zoom range slider (StatusBar) shows a visible border/box (the
native `<input type=range>` chrome). Remove it so the slider reads as a clean track.
**Why:** Visual inconsistency with the rest of the restyled controls.
**Acceptance:**

- WHEN the timeline zoom slider renders THEN it shows no border/box around it (the track + thumb only)

**Notes:** apps/designer/src/renderer/features/status/StatusBar.css.ts `zoomSlider` — add `appearance: 'none'` (+ `WebkitAppearance`) and ensure no border; keep `accentColor`/width/cursor. Don't change the +/- buttons.

## [x] D-075 — New default timeline colors per element type ⟨priority: low⟩ — focused fix, merged (#167)

**What:** Change the default per-type timeline colors to: sequence = red, clock = dark purple, ticker = orange, text = yellow.
**Why:** The current defaults (sequence lime, clock cyan, ticker yellow, text amber) don't match the desired scheme.
**Acceptance:**

- WHEN a text/ticker/clock/sequence element has no custom `timelineColor` THEN its layer icon + lifespan bar use: text `#FACC15` (yellow), ticker `#F97316` (orange), clock `#7E22CE` (dark purple), sequence `#EF4444` (red)

**Notes:** apps/designer/src/renderer/features/timeline/ElementRow.tsx `TYPE_COLORS`. These overlap container (`#F97316`) and video-placeholder (`#EF4444`) — acceptable; leave the other types as-is.

## [x] D-076 — Multi-select layer context-menu actions ⟨priority: medium⟩ — archived: openspec/changes/archive/2026-06-26-multi-select-clipboard/ (#169)

**What:** The layer right-click menu's actions — color, copy, cut, duplicate, delete, and fit (fit lifespan to the active range) — operate on ALL currently-selected layers, not just the clicked one.
**Why:** Today these ops are single-element; multi-selecting layers and right-clicking only affects one.
**Acceptance:**

- WHEN 2+ layers are selected AND the user right-clicks one and chooses color/copy/cut/duplicate/delete/fit THEN the action applies to EVERY selected layer (one undo step)
- WHEN the right-clicked layer is NOT in the current selection THEN it becomes the operation's target (matching standard editors)
- WHEN paste runs THEN all copied/cut layers are pasted as fresh clones

**Notes:** apps/designer/src/renderer/features/timeline/LayerContextMenu.tsx (target normalized at the row's `onContextMenu` in ElementRow.tsx) + the selection-aware store ops in state/slices/elements.ts (copySelection/cutSelection/duplicateSelection/pasteElements/fitSelectionLifespanToActiveRange/setSelectionTimelineColor; clipboard is `Element[]`). Shares its core with D-077. Change: `openspec/changes/multi-select-clipboard/` (branch `feat/multi-select-clipboard`).

## [x] D-077 — Copy / cut / paste keyboard shortcuts ⟨priority: medium⟩ — archived: openspec/changes/archive/2026-06-26-multi-select-clipboard/ (#169; physical-key/Persian-safe fix #171)

**What:** Ctrl/Cmd+C copies, Ctrl/Cmd+X cuts, Ctrl/Cmd+V pastes the selected element(s), reusing the same multi-select clipboard ops as D-076.
**Why:** No keyboard clipboard exists today (only the context menu).
**Acceptance:**

- WHEN one or more elements are selected and no editable field is focused AND the user presses Ctrl/Cmd+C / +X / +V THEN copy / cut / paste runs on the whole selection (one undo step), and the keydown is consumed
- WHEN an input/textarea/select/contentEditable is focused THEN the shortcut does NOT fire (native text clipboard wins)

**Notes:** apps/designer/src/renderer/App.tsx — a new keydown effect cloned from the Delete/Backspace handler; calls the D-076 multi-select clipboard ops. Add the rows to ShortcutsModal. Shares its core (clipboard + ops) with D-076. Change: `openspec/changes/multi-select-clipboard/` (branch `feat/multi-select-clipboard`).

## [x] D-078 — Pin the scene/root row while scrolling layers ⟨priority: medium⟩ — archived: openspec/changes/archive/2026-06-26-pin-scene-row/ (#170; playhead-layering follow-up fix/playhead-above-scene-row, PR open)

**What:** The top scene/root row in the layers panel stays pinned (sticky) at the top while the element rows below scroll vertically.
**Why:** Today the scene row scrolls away with the list; it should remain a fixed header.
**Acceptance:**

- WHEN the layers list is scrolled vertically THEN the scene/root row stays fixed at the top of the layers panel (and its lane row stays aligned), while the element rows scroll under it

**Notes:** apps/designer/src/renderer/features/timeline/TimelineDock.tsx + TimelineDock.css.ts. RIGHT lane: `sceneLane` is `position: sticky; top: 0` in the native-scroll `rightBody`, with a solid bg + z-index above the lanes. LEFT label: `sceneLabel` stays inside `leftBodyInner` but counteracts its imperative `translateY(-scrollTop)` with its own `translateY(+scrollTop)` (set in `syncScroll`) + solid bg + z-index — the synced-scroll model is preserved (no switch to native `scrollTop`). Change: `openspec/changes/pin-scene-row/` (branch `feat/pin-scene-row`).

## [x] D-079 — Widen the inline color hex input ⟨priority: low⟩ — focused fix, merged (#167, #168)

**What:** The inline color value (hex) input in the inspector is too narrow — the full value (#RRGGBB / #RRGGBBAA) is clipped. Give it enough width to show the whole value.
**Why:** `hexInput` is `width:100%; minWidth:0` inside a shared `.cg-field`, so it collapses and clips.
**Acceptance:**

- WHEN a color field shows its hex value THEN the full value (6 or 8 hex chars) is visible without clipping

**Notes:** apps/designer/src/renderer/features/inspector/controls.css.ts `hexInput` — set a `minWidth` that fits 8 chars (e.g. ~`8ch`/`64px`) so it doesn't collapse inside `.cg-field`; keep it from overlapping the trailing keyframe dot.

## [x] D-081 — Ticker: no trailing separator ⟨priority: low⟩ — focused fix, merged (#175)

**What:** The ticker must render its `separator` only BETWEEN items, never after the last item (incl. across the loop seam).
**Why:** A trailing separator (e.g. "…headline •" with nothing after) looks broken.
**Acceptance:**

- WHEN a ticker with a separator renders THEN the separator appears between consecutive items only — none trails the final item, and the seam between the last and first item (per `cycleBoundary`) reads correctly

**Notes:** template-runtime ticker rendering (scene-builder / runtime crawl). The separator is a between-items span; ensure none is emitted after the last item. Mind 'seamless' vs 'drain'. Pairs with D-039.

## [x] D-082 — English default item text for ticker/sequence ⟨priority: low⟩ — focused fix, merged (#175; + LTR default direction & white default text)

**What:** New ticker and sequence elements get English placeholder item text (like the text element's "New text"), not Persian.
**Why:** Defaults should match the text element; today ticker/seq seed Persian sample text.
**Acceptance:**

- WHEN a new ticker is created THEN its default items use English placeholder text
- WHEN a new sequence is created THEN its default items use English placeholder text

**Notes:** apps/designer/src/renderer/state/element-defaults.ts — ticker items (currently 'خبر نخست — متن نمونه' …) and sequence items (currently 'اکنون: برنامهٔ نخست' …) → English (e.g. 'First headline — sample', 'Now: first item', 'Then: second item').

## [x] D-083 — Sequence: typed items (text | composition) ⟨priority: medium⟩ — Phase 1 merged & archived (PRs #182/#183/#185/#186/#188): `openspec/changes/archive/2026-06-27-sequence-typed-items/`

**What:** A sequence item can be TEXT or a COMPOSITION reference — not only text. A single clock/logo
is just a one-element composition, so clock+text / logo+text / … layouts are authored in the
composition editor and cycled by the sequence. (Phase 1; text items stay the bindable ones.)
**Why:** A rotating title/branding element cycles every few seconds between composed layouts
(clock+text, logo+text, …), each under the same in/out transitions + dwell. News headlines stay
text + data-bound, unchanged.
**Acceptance:**

- WHEN building a sequence THEN each item is text OR a composition reference (a composition picker lists `scene.compositions`)
- WHEN the sequence advances THEN a composition item renders the referenced composition's content (live content inside runs — a clock ticks, honoring timezone/blink; shared/asset logos resolve) under the existing transitionIn/Out / dwell / advance / next
- WHEN a composition item is present THEN the sequence cannot be text-bound (`sequence-items` is text-only; the bind action is disabled with a hint)
- WHEN an old text-only sequence is loaded THEN it parses unchanged (`kind` defaults to `'text'`; no schema-version bump, no migration)

**Notes:** REVISED design (replaces the earlier text|logo|clock primitive plan) — `SequenceItemSchema`
becomes a discriminated union by `kind`: `{ kind:'text'(default), id, text, dwellMs? }` |
`{ kind:'composition', id, compositionId, dwellMs? }` (reusing the same `compositionId` reference the
`composition` element uses). NON-BREAKING (kind defaults to text). The runtime renders a composition
item via the existing composition-instance rendering path (HELD content — the comp's own intro/outro
does NOT run inside the sequence, but live content inside DOES); the items editor gets a per-item kind
picker + the existing composition picker; export serializes the typed items + renders composition
items (reusing composition export + asset/clock). Phase 2 (per-item field injection into composition
items) is later.

**Follow-up:** sequence TEXT items now bind EXPLICITLY (operator opt-in) instead of auto-exposing every
item as a field — D-083 follow-up, merged in #188 (33edb88).

## [x] D-084 — Clock: selectable time zone ⟨priority: medium⟩ — archived: `openspec/changes/archive/2026-06-26-clock-timezone/`

**What:** A clock element can be assigned a time zone so `wall` mode shows that zone's current time (different countries/cities).
**Why:** Broadcast frequently shows clocks for multiple locations.
**Acceptance:**

- WHEN a clock's time zone is set THEN `wall` mode renders the current time in that IANA zone
- WHEN unset THEN it uses local time (current behavior); countup/countdown unaffected

**Notes:** Add an optional `timezone` (IANA name, e.g. 'Europe/London') to ClockElementSchema; the runtime clock formatter uses Intl.DateTimeFormat({ timeZone }); the inspector adds a time-zone picker.

## [x] D-085 — Stop/close terminal = CLEARED ⟨priority: medium⟩ — archived: `openspec/changes/archive/2026-06-21-stop-clears-composition/`

**What:** Lock the broadcast STOP semantics: when the operator Stops a composition, it plays its
OUT/outro and then SETTLES into a CLEARED terminal state — the stage is hidden and every
content-driven element (ticker / clock / sequence / repeater) and nested child goes away with it,
WITHOUT manual per-element opacity-out keyframes. With no outro the clear is immediate. The clear
is by VISIBILITY (hide + halt the drivers), NOT destruction — the nodes stay mounted; re-play
restarts cleanly. No default fade-out (deferred); per-element opacity keyframes stay for fine
control.

**Why:** The runtime already provides this (the root settle adds `body.cg-pending` →
`.cg-stage { visibility: hidden }` and `onRootSettled` cancels every driver's animation frame;
nested children cascade) — and D-087 made it observable in the preview (the broadcast modal no
longer lifts `cg-pending`). But it is **not pinned**: a future driver/lifecycle change could
silently regress it (a new content driver whose `stop()` forgets to cancel its loop would keep
ticking under the hidden stage; a refactor could revert to a frozen-last-frame hold). This item
LOCKS the contract with a spec requirement + per-driver-kind behaviour tests. Mechanism =
visibility-clear (CG STOP), NOT unmount (CG REMOVE / `remove()`, which is left untouched).

**Acceptance:**

- WHEN a playing composition with a content-driven element is Stopped THEN after the outro the
  stage is hidden AND the element's driver is halted (no further frame), so the content-driven
  element is no longer shown — no per-element opacity-out required
- WHEN the composition has no outro THEN the clear is immediate on Stop
- WHEN a parent nests a child with a content-driven element AND the parent is Stopped THEN the
  nested child is hidden and its driver halted too (cascade)
- WHEN Play is pressed after a Stop THEN `cg-pending` clears, the drivers re-init, and the
  composition runs its intro again (clean re-play)
- WHEN cleared THEN the element nodes stay MOUNTED (a visibility clear, not a CG REMOVE unmount)

**Notes:** Recon (`design.md`) confirmed Decision A = keep the VISIBILITY clear; no
true-unmount-on-stop. The per-driver-kind unit tests confirmed every driver's `stop()` already
cancels its loop, so **no `runtime.ts` change was needed** — this is spec + tests + docs.
Tests: `@cg/template-runtime` `tests/stop-cleared.test.ts` (per-kind + nested + re-play + outro
timing) and `apps/designer/tests/e2e/stop-cleared.spec.ts`. Doc-sync:
`packages/template-runtime/README.md` (terminal model). Change:
`openspec/changes/stop-clears-composition/`.

## [x] D-086 — Per-composition export + top-chrome relocation ⟨priority: high⟩ — ABSORBS D-095 — archived: `openspec/changes/archive/2026-06-21-per-composition-export-and-chrome/`

> **Phase A (engine) landed** (PR #144, merged) — change
> `openspec/changes/per-composition-export-and-chrome/`. The risky correctness core:
> exports are now scoped to the OPEN composition + its transitive nested **closure**
> (children reached via a `composition` instance OR a `repeater`), never the whole
> project. **Phase B (chrome) landed** on `feat/D-086-chrome`: the slim global bar
> (menus + centered project name + Save) and a new per-composition action bar
> (`CompositionActionBar` — Preview / Export .vcg / Export HTML) pinned at the foot of the
> left rail (off the canvas, so the editing surface keeps full height); the
> project-level export path is removed, and `Composition.playoutTarget` is added as the
> persisted target seam (the visible selector is deferred to a 2nd target / C-001).
> Both phases done — archived `openspec/changes/archive/2026-06-21-per-composition-export-and-chrome/`
> (living specs: `designer-composition-export` created, `designer-shell` + `designer-repeater-element` updated).

This item **absorbs D-095** (centered project name in the global bar, adjacent to Save) —
that chrome is delivered as part of this item's Phase B, exactly as **D-088 absorbed
D-002/D-003**.

**What:**

- _Export becomes per-composition._ `.vcg` and single-file HTML export the **open**
  composition as the package root, lifting its layers up to the runtime's only play-entry
  (`scene.layers`) and including only its nested **closure** of compositions + their
  assets. The project-level "export the whole scene" path is **removed**. (Phase A.)
- _Top chrome relocation._ Slim the GLOBAL top bar to menus + a **centered project name** +
  the Save control (D-089 amber kept); **remove** Preview / Export .vcg / Export HTML from
  it. Add a new **per-composition sticky bar** above the canvas carrying Preview, Export
  .vcg, Export HTML, and a playout-target combo (CasparCG-only for now — it just selects
  the export target). (Phase B.)

**Why:** Post-D-024 there is no "main scene" — the root is layerless and all content lives
in `scene.compositions`. The whole-project `.vcg` export passes that layerless root, so the
runtime (which renders `scene.layers`) produces a **blank frame**; and the single-file HTML
export over-gathers images from sibling compositions because the projected scene retained
the full `compositions` array. Export must be scoped to one composition + its closure. Two
latent correctness bugs surfaced and are fixed here (Phase A): the export over-gather, and a
**repeater-mediated nesting cycle** the author-time guard missed (it only followed
`composition` edges, not `repeater` ones) — see `docs/recon/d-086-export-scoping.md` and
bugs-designer.md **B-023**.

**Acceptance:**

- WHEN a composition is exported (`.vcg` or HTML) THEN the package renders THAT composition
  (its layers lifted to the play-entry) and contains only its nested closure — sibling
  compositions and their assets are excluded
- WHEN a composition nests a child via a `composition` instance AND via a `repeater` THEN
  BOTH children (and their transitive children) are in the export closure; a composition
  unreachable from the root is not
- WHEN a sibling composition has a validation error (e.g. a missing asset) THEN it does NOT
  block a valid root composition's export (preflight auto-scopes to the closure)
- WHEN the operator would nest composition A into B while A already reaches B through a
  `repeater` THEN the author-time guard refuses it (no infinite playout loop), and existing
  `composition`-instance cycle detection is unchanged
- _(Phase B)_ WHEN the editor is open THEN the global bar shows menus + the centered project
  name + Save (amber-on-unsaved), and a per-composition sticky bar above the canvas carries
  Preview / Export .vcg / Export HTML / playout-target; the project-level export entry is
  gone

**Notes:** Engine seam — new `compositionClosure(scene, rootId)` in `@cg/shared-schema`
(one shared ref-collector covering `composition` + `repeater`), reused by the author-time
cycle guard; `scopeSceneToComposition(scene, rootId)` renderer helper routes both exports +
preview. Bridge/channel + `@cg/vcg-format` packager UNCHANGED (filtering is upstream in the
renderer, as HTML/Preview already did). Recon: `docs/recon/d-086-export-scoping.md`. Change:
`openspec/changes/per-composition-export-and-chrome/`.

## [x] D-087 — Preview blank until Play ⟨priority: medium⟩ — archived: `openspec/changes/archive/2026-06-21-preview-blank-until-play/`

**What:** The Preview modal SHALL open **loaded but unpainted** — nothing on the stage —
exactly like CasparCG after `CG ADD` and before `CG PLAY`. The composition is built, fonts
are loaded, fields are seeded, but no frame is shown until the operator presses **Play**,
which then runs the normal intro → hold → outro lifecycle. Today the preview lifts the
runtime's `cg-pending` blank state on boot and renders frame 0, so it opens already painted.

**Why:** The runtime already models "blank until play" natively (`createRuntime` sets
`body.cg-pending`, `play()` clears it, settle re-adds it) — the exported `.vcg`/HTML behave
this way on air. The preview deliberately defeats it (a CSS `!important` override that lifts
`.cg-pending`, plus `applyScene` removing `cg-pending` + `tick(0)` on boot) so the operator
sees frame 0 while editing. That makes the preview **diverge** from the on-air/export
pre-play state. The Preview modal should mirror broadcast: blank on open, painted only on
Play. The **editor canvas** (which shares the same `preview.ts` harness) MUST stay visible
for editing — so the change is scoped to the modal only.

**Acceptance:**

- WHEN the Preview modal opens THEN the stage is blank (the runtime is in its `cg-pending`
  pre-play state and no graphic is painted), with the composition loaded underneath
- WHEN the operator presses Play THEN the stage reveals and runs the intro → hold lifecycle,
  and the painted result matches the exported composition once playing
- WHEN the operator presses Stop THEN the outro runs and the stage settles blank again
- WHEN the editor canvas renders a composition THEN it is UNCHANGED — it still shows the
  static authoring frame (the blank-until-play behaviour is the Preview modal's only)
- WHEN a composition is previewed and then exported THEN the pre-play (blank) and post-play
  (painted) states are identical between preview and the on-air/export runtime

**Notes:** Seam — a `broadcast?: boolean` flag on `preview.load` (the `PreviewLoadChannel`
request) threaded into `Preview.#buildHtml`. `broadcast: true` (the modal) skips both the
`cg-pending` CSS override and the boot-time reveal so the runtime keeps its native pending
state until `play()`; the canvas omits it (unchanged). On-air/export runtime untouched.
Change: `openspec/changes/preview-blank-until-play/`.

## [x] D-088 — Desktop-style save mechanism ⟨priority: high⟩ — archived: `openspec/changes/archive/2026-06-20-desktop-save-mechanism/`

> **Backfilled (shipped, PR #139)** — absorbs **D-002** (connect a real on-disk
> folder) and **D-003** (real save/export dialogs, no `window.prompt`).

**What:** Make the Designer a real desktop document editor (VS Code / Figma
Desktop model): one on-disk file per project reached through a native
`FileSystemFileHandle` that **survives reload** — persisted in **IndexedDB keyed
by project id**, with write permission re-acquired in the click gesture. Save As →
`showSaveFilePicker`; Save writes through the handle with no picker; Open →
`showOpenFilePicker` carrying a handle. Dirty is a **content hash** of the document
model (`scene-hash.ts`, FNV-1a over a canonical recursively sorted-key `Scene`
serialization, excluding `metadata.updatedAt`, absent ≡ `[]` normalised),
reconciled at the history boundary + `markSaved` and on gesture-end — no per-tick
hashing on drag. `document.title` marks dirty (`* <name>` / `<name>` /
`cg Designer`). Guards: `beforeunload` while dirty; New / Open / Close / **Home
(now CLOSES the project)** route through the SaveBeforeSwitch modal. Tiered
fallback: FS-Access handle → OPFS path-model (reopenable via Recent) → download
(insecure / in-memory), incl. delete-then-save & no-FSA fallback tiers and
add→delete scaffold-prune. Recent is **handle-keyed**
(`{ projectId, name, lastSavedAt, handleKey }`) with a legacy path-keyed fallback.
**Why:** Persistence was split and lossy — the in-memory handle was lost on reload
and never recorded in Recent, Open re-copied into OPFS so Save never wrote back the
opened file, dirty was an identity check that missed edit-then-revert, and there
was no tab-title or unsaved-changes guard.
**Acceptance:**

- WHEN the operator Saves As THEN the chosen `FileSystemFileHandle` is persisted
  (IndexedDB, keyed by project id) and Save thereafter writes to it with no picker;
  after reload, opening the project re-acquires write permission in the click
  gesture and Save reuses the same file
- WHEN the document model changes vs the saved baseline THEN the content hash
  differs, the tab title shows `* <name>`, and the Save control enables; an
  edit-then-revert back to the saved state clears dirty
- WHEN the operator triggers New / Open / Close / Home with unsaved changes THEN
  the SaveBeforeSwitch modal intercepts; Home closes the project (scene + saved
  baseline + handle + hashes reset); `beforeunload` prompts on tab-close/refresh
  while dirty
- WHEN FS-Access is unavailable THEN the tiered fallback (OPFS path-model →
  download) applies and Recent re-keys handle entries, with legacy path-keyed
  entries still opening and upgrading to a handle on next save
  **Notes:** New capability `designer-project-persistence`; `.cg.json` / JSON
  payload / `schemaVersion 1` unchanged. Storage `handle-store`
  (`saveFileHandle` / `loadFileHandle` / `forgetFileHandle`), `RecentEntrySchema`
  re-keyed to the handle model. Absorbs D-002 / D-003.

## [x] D-089 — SAVE button unsaved visual ⟨priority: medium⟩ — folded into D-088 — archived: `openspec/changes/archive/2026-06-20-desktop-save-mechanism/`

**What:** The Save control is no longer the always-blue primary variant; it is
enabled only when dirty and shows `border-top: 2px solid #ffdd40` (amber) when
there are unsaved changes.
**Why:** The Save button gave no at-a-glance unsaved signal; this binds it to the
same `isDirty` hash signal as the tab title.
**Acceptance:**

- WHEN the document is dirty THEN the Save control is enabled and shows the amber
  `border-top` (2px `#ffdd40`); WHEN clean THEN it is not the blue/primary variant
  and not emphasised
  **Notes:** Purely the visual binding of D-088's `isDirty` signal — folded into
  the D-088 change (`TopToolbar` + `TopToolbar.css`), not a separate change dir.

## [x] D-092 — Icon pack: replace Unicode-glyph icons with a shared vector Icon component ⟨priority: medium⟩ — archived: `openspec/changes/archive/2026-06-25-replace-glyph-icons/`

**What:** Add a single shared `Icon` component (in apps/designer/src/renderer/ui/)
backed by `lucide-react`, and replace ALL ad-hoc Unicode-glyph icons across the
Designer UI with it, so icons are consistent, theme-driven, and RTL-correct. This
is foundational for the upcoming timeline/layers items (D-075/D-078/D-080/D-084),
which add new buttons that consume this icon set.
**Why:** Tool/inspector/timeline/shell controls currently use Unicode glyphs
(e.g. ↖ ⇇ ◷ ⇉ ▤ ▭ ○ ▦ in the toolbars; ⫷ ☰ ⫸ ⤒ ⇳ ⤓ in align; ↔ ↕ ↻ ◑ in
transform; ▾ ▸ ▶ chevrons; ✕ × close; ✓ menu check; ▶ ⏸ ■ preview transport; ⚠
warnings). They render inconsistently (size/weight vary), depend on the OS glyph
font, and look unprofessional. A library + one wrapper fixes consistency and lets
new buttons reuse named icons instead of drawing SVG each time.
**Acceptance:**

- WHEN any Designer control that previously used a Unicode-glyph icon renders THEN it renders a `lucide-react` vector icon via the shared `Icon` component, and no glyph-string icon remains in the migrated files
- WHEN an `Icon` renders THEN it inherits the current text color (uses `currentColor`), is `aria-hidden` by default (decorative; interactive parents keep their own `aria-label`/`title`), and takes a single `size` prop — preserving the monochrome / CSS-`color` behavior the glyphs relied on
- WHEN a directional icon's call site sets `flipRtl` THEN the icon mirrors horizontally under RTL; by default an `Icon` does NOT mirror (preserving today's deliberate behavior)
- WHEN the keyboard-shortcut key labels (`⌘` / `Ctrl` in ShortcutsModal) and the mixed-value `—` placeholder (controls.tsx / transform-fields.tsx) render THEN they are UNCHANGED — they are text, not icons, and are explicitly out of scope
- WHEN the transport Play/Pause icons render THEN they go through the same `Icon`/lucide path (the local `ic()` SVG helper in TransportBar.tsx is removed/absorbed) so there is exactly one icon mechanism
- WHEN `lucide-react` is added THEN it is imported per-icon (tree-shaken), and a third-party attribution entry for lucide (ISC/MIT) is added to THIRD_PARTY_LICENSES.md
- WHEN the Designer runs in RTL THEN no icon's meaning breaks
- WHEN the canvas tool palette renders THEN its tools are ordered drawing-first (cursor, hand, text, rectangle, ellipse, image) then the dynamic elements (ticker, sequence, clock, repeater); the ticker uses a horizontal double-arrow (`MoveHorizontal`) and the sequence a vertical double-arrow (`ArrowDownUp`), neither RTL-mirrored
- WHEN the Project Assets / Shared Library grid↔list toggle renders THEN it uses the shared `Icon` (`LayoutGrid` / `List`) and the local `GridIcon` / `ListIcon` SVG functions are removed
- WHEN the timeline (StatusBar) or canvas (CanvasArea) zoom controls render THEN zoom-out / zoom-in use the SAME `ZoomOut` / `ZoomIn` icons via the shared `Icon`; the canvas group also has a `ScanSearch` Fit and a plain-text `100%` reset (not an icon), ordered readout → Fit → reset → in → out, the `100%` reset using a dedicated auto-width style so it does not overflow the square icon-button box
- WHEN the Project Assets / Compositions / Shared Library "add" (`+`) buttons render THEN each shows one shared `Icon` `Plus` at a single size, with the panels' `iconButton` boxes matched
- WHEN the border-radius single/per-corner toggle renders THEN it shows the shared `Icon` (`Square` for uniform, `Maximize` for per-corner) and the old vanilla-extract `iconUniform` / `iconPerCorner` styles are removed
- WHEN a timeline layer row renders its per-kind type icon THEN it uses the shared `Icon` and matches the canvas-toolbar tool icon for the shared kinds (text/shape/ellipse/image/ticker/clock/sequence/repeater), tinted with the layer's timeline colour
- WHEN the "More text options" gear renders THEN it shows the shared `Icon` lucide `Settings2` (no `⚙` glyph)
- WHEN a shared `Select` dropdown renders THEN its down-chevron is a REAL lucide `ChevronDown` element overlaid at the right edge via the shared `Icon` (not a CSS background-image, so a per-site `background` override can't wipe it), with clicks falling through to the select

**Notes:** Capability: extend **designer-controls** (ADDED requirements — the
shared `Icon` primitive + the glyph→vector migration), since it is the shared
UI-control-primitive spec alongside Button/Control. `@cg/ui` stays tokens-only —
`Icon` lives app-local in renderer/ui/. Migration inventory (the glyph files):
canvas/CanvasToolbar.tsx (+ the HAND_ICON const), tools/ToolRail.tsx,
inspector/AlignButtonGroup.tsx, inspector/transform-fields.tsx,
inspector/CollapseSection.tsx, timeline/ElementRow.tsx, timeline/TimelineDock.tsx,
timeline/LayerContextMenu.tsx, shell/TopToolbar.tsx, shell/Modal.tsx,
shell/NewProjectModal.tsx, fields/PreviewTransport.tsx, fields/PreviewFieldForm.tsx,
inspector/KeyframeInspector.tsx, ui/Callout.tsx. Already-SVG icons that are NOT
glyphs (ElementRow Eye/Lock, keyframe-diamond) may optionally be routed through
`Icon` for consistency but that is not required.

## [x] D-093 — Remove from Recent (+ Clear all), non-destructive ⟨priority: medium⟩ — archived: `openspec/changes/archive/2026-06-20-desktop-save-mechanism/`

**What:** Let the operator remove a single Recent entry ("Remove from recent") and
optionally **Clear all**. Removal only forgets the Recent pointer (and its stored
handle key) — it never deletes the on-disk file.
**Why:** Recent accumulated stale entries with no way to prune them without
touching the underlying files.
**Acceptance:**

- WHEN the operator removes a Recent entry THEN it disappears from the list and
  stays gone across reload, and the on-disk file is untouched
- WHEN the operator chooses Clear all THEN every Recent entry is removed (the
  on-disk files are untouched)
  **Notes:** Covered by the `designer-project-persistence` "Remove from Recent is
  non-destructive" requirement; shipped in the D-088 PR (#139).

## [x] D-094 — Global button restyle: no default border + refined colors at the shared recipe ⟨priority: high⟩ — archived: `openspec/changes/archive/2026-06-20-restyle-buttons/`

> **Done** — merged (PR #142), archived `openspec/changes/archive/2026-06-20-restyle-buttons/`.
> `box` `border: none` (also suppresses the UA `<button>` border), non-border fills for
> secondary / danger / selected, and the accent refined to **Teal** (`#2DD4BF`, owner pick)
> via a new `onAccent` token. D-089's amber SAVE indicator preserved. New capability
> `designer-controls`. Regression: `apps/designer/tests/e2e/button-restyle.spec.ts`.
>
> **Follow-up (B-025) — accent reverted Teal → Blue.** Owner reverted the accent to the prior
> sky-blue (`accent #38BDF8`, `accentMuted #0EA5E9`); the no-border base + secondary/danger/
> selected affordances are KEPT. `onAccent` stays `#06121F` (dark) — it's legible (8.9:1) on the
> light sky-blue, so the primary-button label reverts cleanly. Done on
> `fix/B-025-selection-box-accent` alongside the [B-025](./bugs-designer.md) selection-frame fix.

**What:** Fix the recurring "every new button has a thick border + the colors aren't
nice" at the SOURCE — the shared `Button`/`Control` recipe
(`apps/designer/src/renderer/ui/Button.css.ts` on `renderer/theme.ts`) — so all current
and future buttons inherit the fix. Systemic, not per-button: remove the default
(visible) border from the base recipe, give a non-border affordance to the variants that
relied on it (`secondary`, `danger`, the `selected` toggle), and refine the colours away
from the saturated sky-blue primary (anti-blue direction) using the existing dark / RTL
theme tokens.
**Why:** The recipe's `secondary` (default) and `danger` variants draw a `colors.border`
outline as their main affordance, and the `selected` toggle relies on an accent-coloured
border ring; the `box` skeleton carries a `1px` border on every button. Combined with the
saturated `accent` (`#38BDF8`) primary fill, every button reads as bordered and the
palette feels loud — and because it's per-recipe, it repeats on every new button.
**Acceptance:**

- WHEN any button renders THEN it has no visible default border (the recipe draws none),
  while keeping hover / active / focus-visible / disabled states
- WHEN a `secondary` / `danger` / `selected` button renders (the variants that relied on
  the border) THEN it stays clearly visible via a non-border affordance (background tint /
  hover / subtle elevation), not an outline
- WHEN the SAVE control is unsaved THEN its amber `border-top: 2px #ffdd40` (D-089)
  indicator is unchanged — that deliberate signal is preserved, not the offending border
- WHEN the primary action renders THEN its colour is refined away from the saturated
  sky-blue (the owner picks the final direction from 1–2 proposed cohesive options)
  **Notes:** Source: `apps/designer/src/renderer/ui/Button.css.ts` (`base` / `box` /
  `variant` / `selected`) + `renderer/theme.ts` tokens. Has a **visual-approval step**:
  produce before/after screenshots of the main button surfaces (TopToolbar, inspector,
  dialogs, landing) per colour option and STOP for the owner to pick the colour direction
  before finalising; the no-border + affordance work can land first. Preserve D-089's amber
  SAVE indicator (`TopToolbar.css.ts` `saveCtl` / `saveCtlDirty`). Change:
  `openspec/changes/restyle-buttons/`.

## [ ] D-096 — Animate position via CSS transform (GPU compositor path) instead of left/top ⟨priority: low-medium → RAISED: root fix for B-045; needs dedicated design⟩

> **B-045 rider (2026-07-08):** this is also the ROOT fix for B-045 (stale raster: small
> `left`/`top` position changes — ≤ ~1 CSS px inside the scaled canvas preview iframe — update
> layout but not paint; Chromium misses the invalidation even across a full runtime DOM rebuild).
> `transform: translate()` updates are compositor-tracked and never miss invalidation, so routing
> position through the transform removes the defect class entirely. Until then an authoring-scoped
> forced-invalidation mitigation lives in `apps/designer/src/platform/preview.ts` (see B-045 in
> `bugs-designer.md`); remove that mitigation as part of this item's acceptance.

**What:** In `@cg/template-runtime`'s animation applier, move element position
(position.x / position.y) off `left` / `top` and into the composed CSS `transform`
as a `translate(...)`, combined with the existing `scale()` / `rotate()`, so position
animation rides the GPU compositor path instead of triggering layout/reflow every
frame. On-screen output must stay pixel-identical across all three outputs (Designer
preview, `.vcg`, single-file HTML).
**Why:** Today position animates via `left` / `top` (animation-applier.ts), which forces
a layout/reflow on every animation frame — the most expensive render path and NOT
GPU-accelerated; only `transform` / `opacity` are compositor-friendly, and scale/rotation
already use `transform`. Routing position through `translate()` removes per-frame layout
for moving elements, improving smoothness and headroom on constrained playout hardware
(old CEF on CasparCG). Ties to the parked "frame-accuracy validation on target hardware"
note and the hardening-wave perf guardrails.
**Acceptance:**

- WHEN an element's position (position.x/y) is animated THEN the runtime writes it into the element's composed CSS `transform` as `translate(x,y)` (no longer to `left` / `top`), composed with any animated `scale()` / `rotate()`
- WHEN the same scene is rendered before and after this change THEN the result is visually identical at every frame — a static element, a moved element, and a moved+scaled+rotated element all match — across preview, `.vcg`, and single-file HTML
- WHEN a moving element animates THEN the position change triggers no layout/reflow each frame (it rides the compositor path like `transform` / `opacity`)
- WHEN an element combines position with scale and/or rotation THEN the transform compose order + `transform-origin` produce the same geometry as the prior `left` / `top` + `transform` model
- WHEN the Designer canvas gizmo / selection box / hit-testing interacts with a positioned, scaled, or rotated element THEN it still aligns correctly (B-004 / B-022 behaviour preserved)

**Notes:** Engine-heart change in `@cg/template-runtime` (`animation-applier.ts` —
`composeTransform` + the `posDirty` `left`/`top` write; `.cg-element` already has
`transform-origin: top left`). Compose order is load-bearing: with a top-left origin and
the box at `left:0; top:0`, `transform: translate(x,y) scale() rotate()` should equal
today's `left:x; top:y; transform: scale() rotate()` — verify and lock it with a
visual-equivalence test. Keep the STATIC (non-animated) position write path consistent
(scene-builder may set initial left/top). Re-verify the B-004 (rotation gizmo) and B-022
(scale+rotate selection box) regressions. Consider `will-change: transform` for animated
movers (the ticker track already uses it). Needs a dedicated design pass like D-060
before implementation — do later, not in the current feature queue.

## [x] D-097 — Distinct timeline icon + color for shared/logo images vs asset images ⟨priority: low⟩ — focused fix, merged (#175)

**What:** In the timeline layer row, a `source:'shared'` image (logo) gets a different LayerTypeIcon and color from a `source:'project'` image (asset).
**Why:** Both are `type:'image'` and render identically today; operators can't tell a logo/shared image from a project-asset image at a glance.
**Acceptance:**

- WHEN a layer is an image with `source:'shared'` THEN its timeline type-icon AND lifespan color differ from an image with `source:'project'`

**Notes:** ElementRow.tsx LayerTypeIcon + the color resolver (lifespanColorFor / TYPE_COLORS) branch on `element.source` for type 'image'. Asset image keeps `Image`; pick a distinct lucide for the shared/logo variant (e.g. `Stamp` or `Images`) + a distinct color (exact icon/color to confirm).

## [x] D-098 — Key icon on bound (data-keyed) layers ⟨priority: low⟩ — focused fix, merged (#175)

**What:** Prefix a bound layer (one with a data key / a field binding targeting it) with a small key icon before its name in the timeline left list.
**Why:** Operators can't tell which layers are bound/dynamic at a glance.
**Acceptance:**

- WHEN a layer's element has a data key / a field binding whose target is that element THEN a small key icon appears before its name in the layer row
- WHEN the layer is not bound THEN no key icon shows

**Notes:** ElementRow.tsx name cell; detect "bound" via the fields/bindings slice (a binding with target.elementId === el.id, or the element's data key). lucide `Key`, small, before the name.

## [x] D-099 — Minimum-window-size gate ⟨priority: medium⟩ — focused fix, merged (#175)

**What:** When the window is below a minimum usable size, replace the editor with a centered "screen too small" message; restore the editor when resized back up.
**Why:** On very small windows/monitors the panels + canvas don't render usably.
**Acceptance:**

- WHEN the window inner width/height is below the threshold THEN the app shows only a centered message and hides the editor
- WHEN the window is resized at/above the threshold THEN the editor reappears

**Notes:** Top-level gate in App.tsx (or a shell wrapper) via a resize listener / matchMedia. Pick a sensible threshold (e.g. ~1024×640 — confirm). RTL message.

## [x] D-100 — Menubar: hover-to-open after first click ⟨priority: low⟩ — focused fix, merged (#175)

**What:** Once a top menu is open (by click), moving the pointer onto another top-menu button opens it (no click); standard menubar behavior.
**Why:** Today hover only highlights; each menu needs its own click.
**Acceptance:**

- WHEN a top menu is open AND the pointer enters another top-menu button THEN that menu opens and the previous closes
- WHEN no menu is open THEN hover only highlights (a click is still required to open the first)

**Notes:** apps/designer/src/renderer/features/shell/TopToolbar.tsx — when `openMenu !== null`, the buttons' onMouseEnter sets `setOpenMenu(key)`.

## [x] D-101 — Remove-bind icon: red + match the row remove-item button ⟨priority: low⟩ — focused fix, merged (#175)

**What:** The remove-bind (unbind) control is red and matches the list-items remove-item button in size and style.
**Why:** Inconsistent — `bindRemove` is muted gray; the row remove-item is a different size/style.
**Acceptance:**

- WHEN the remove-bind control renders THEN it uses the danger/red color and the same size + style as the ListItemsEditor remove-item button

**Notes:** InspectorPanel.css.ts `bindRemove` + features/fields/ListItemsEditor.tsx remove button — unify (red, same dimensions/icon). Match whatever icon D-092 left the row remove-item as.

## [x] D-102 — Per-element timing overrides in preview ⟨priority: medium⟩ — Phase 1 (tickers) archived: `openspec/changes/archive/2026-06-26-per-element-preview-timing/`. Phase 2 (sequences + countdown clocks + the repeater-stamped-ticker gap) merged (#320, `6c55b70`), archived: `openspec/changes/archive/2026-07-14-extend-preview-timing-sequence-countdown/`. Both phases shipped.

**What:** The preview's session-only timing panel can override timing PER ELEMENT, not just per
scope. **Phase 1 (tickers only):** each ticker in a composition gets its OWN repeat + cycle-seam
override, addressed by `elementId`, so two tickers in one scope can be tuned independently. (Phase 2
— sequences + countdown clocks — is a later change.)
**Why:** The override model is per-scope today — one `tickerRepeat`/`tickerBoundary` per scope,
applied to the scope's FIRST ticker only — so two tickers in one composition share one slot and
can't be set separately.
**Acceptance:**

- WHEN a scope contains two (or more) tickers THEN the preview timing panel shows one row per ticker (by name), each with its own repeat + cycle-seam override, nested under its scope (the scope's lifecycle controls stay above)
- WHEN ticker A is set to one repeat/seam and ticker B to another THEN each ticker's own driver honors its own override independently
- WHEN a scope has exactly one ticker THEN it behaves as today (no regression)
- WHEN overrides are set THEN they are session-only — the stored template is never changed

**Notes:** Phase 1 (tickers). Move ticker timing from per-scope to per-element, keyed by `elementId`:
`PlayoutOverride`/`TimingOverride` gain a `tickers: Record<elementId, { repeat?, cycleBoundary? }>`
map (replacing the per-scope `tickerRepeat`/`tickerBoundary`); the runtime resolves `elementId` → its
own `TickerDriver` (the `WiredSubtree` already holds per-element drivers); `PreviewScopeTiming`
enumerates every ticker of a scope (recursing containers). Session-only; stored template untouched.

### [x] Phase 2 — sequences + countdown clocks + repeater-stamped tickers — merged (#320, `6c55b70`), archived (`openspec/changes/archive/2026-07-14-extend-preview-timing-sequence-countdown/`)

**What:** The SAME per-element mechanism covers two more content kinds and closes a tree-walk gap:
`PlayoutOverride`/`TimingOverride` gain `sequences: Record<elementId, { repeat?, dwellMs? }>` and
`countdowns: Record<elementId, { durationMs? }>`; `PreviewScopeTiming` lists one row per sequence
(passes + per-item dwell) and per COUNTDOWN clock (preview duration — the only way to rehearse a
`datetime` deadline), and its walk now DESCENDS a repeater into its child composition so a
repeater-stamped ticker is visible and tunable at last.
**Why:** A sequence's dwell/passes and a countdown's target decide how long a scope holds, yet
neither could be rehearsed without waiting them out in real time; and a ticker that lives only
inside a repeater's child composition was invisible to the panel (the tree walked authored
composition instances only, never `scope.repeaters`).
**Acceptance:**

- WHEN the timing panel is shown for a scope with a sequence THEN it shows a row per sequence (duplicate names disambiguated) with its own repeat + per-item dwell override
- WHEN a sequence's override is changed THEN only that sequence's driver uses it this session; other sequences/tickers are unaffected and the stored template is unchanged
- WHEN the scope has a countdown clock THEN it shows a row with a preview-duration override; wall / countup clocks are NEVER listed
- WHEN a countdown's override is changed THEN only that countdown's driver counts down from it this session (authored duration OR datetime target), stored template unchanged
- WHEN a composition contains a repeater whose child composition includes a ticker THEN the timing tree surfaces that ticker so it is visible and tunable
- WHEN the AUTHORED (template) ticker inside a repeater child is tuned THEN every stamped instance uses it in preview — one control, no separate per-data-row control (every stamped row is built from the same authored element id)

**Notes:** Session-only — no schema change, no migration, no exporter / runtime / on-air change (so
no CasparCG hardware validation is needed). Runtime: `SequenceDriver` gains a `dwellOverrideMs` that
wins over an item's own `dwellMs` AND `defaultDwellMs` (else a sequence whose items carry their own
dwell would have a dead control, and a bound-list `update()` would clobber a rewritten item list); a
countdown's `durationMs` substitutes a `{ kind: 'duration' }` target for the run; `wireScopeSubtree`
inherits the host scope's per-element timing maps into STAMPED subtrees (repeater rows / sequence
composition items), which is how the authored element's override reaches each stamp's own driver —
the LIFECYCLE axes are NOT inherited, so a row keeps its own lifecycle. **Follow-up:**
[B-080](./bugs-designer.md) (#322, `1002fdb`) — the new duration controls shipped displaying raw
milliseconds while the element properties show seconds; they now display/accept seconds (internal
model still ms).

## [x] D-103 — Clock: blinking colon separator at an adjustable rate ⟨priority: low⟩ — archived: `openspec/changes/archive/2026-06-26-clock-blink-colon/`

**What:** The colon(s) between HH:MM:SS in a clock can blink (pulse on/off) at an adjustable
rate. Optional; off by default (steady colons = current behavior).
**Why:** A blinking separator is a classic broadcast/digital-clock cue (seconds passing / "live").
**Acceptance:**

- WHEN a clock has the blink enabled THEN its colon separator(s) pulse on/off at the configured rate; WHEN disabled THEN the colons stay steady (unchanged)
- WHEN blinking THEN only the colon's opacity toggles — no digit reflow / layout shift
- WHEN the rate is changed THEN the blink speed updates accordingly
- WHEN previewing AND in the exported single-file HTML THEN the blink runs the same (driven by the clock's time source), and Persian digits are unaffected

**Notes:** NON-BREAKING → no version bump (same as D-084): add OPTIONAL fields to
ClockElementSchema, e.g. `blinkColon?: boolean` + `blinkPeriodMs?: number` (default 1000 = 1 Hz,
synced to seconds). clock-format.ts: tokenize the formatted output so the colon char(s) render in
their OWN span(s) (separate from digit spans). clock-driver.ts: derive the blink phase from the
time source (e.g. `Math.floor(now / period) % 2`) and toggle the colon span(s)' OPACITY (not
display) — no separate setInterval. Applies to wall/countup/countdown. Inspector clock section:
a blink toggle + a rate control (period ms or Hz).

## [x] D-104 — Nested-composition content participates in the parent's lifecycle ⟨priority: high⟩ — merged (#191, 89a5d55) & archived: `openspec/changes/archive/2026-06-27-nested-content-lifecycle/`

**What:** Finite content (ticker / sequence / countdown clock) that lives inside a NESTED composition
must participate in the PARENT composition's lifecycle: (1) the parent's content-driven hold lasts
until the nested content completes (the background holds until the subtitle/title finishes, then plays
out), and (2) the nested content STARTS after the parent's intro animation finishes (during the
parent's hold), not the instant Play is pressed.
**Why:** A sequence of clock+text (the news-title rotator) MUST be built as composition items →
nested compositions, but content-driven is per-scope today: the designer's `hasContentElement`
(`PlayoutSection.tsx`) doesn't recurse into composition instances; the runtime's per-scope
`contentWait` (`runtime.ts`) waits only for the scope's OWN direct content; and a nested composition
cascades on play, so its content appears immediately instead of after the parent's intro. Net effect:
the parent background closes before the nested sequence finishes, and the sequence shows too early.
**Acceptance:**

- WHEN a composition's finite content lives inside a nested composition THEN content-driven hold is offered for the parent AND the parent holds until the nested content completes, then plays out
- WHEN a composition (incl. main) directly contains finite content THEN existing behavior is preserved (verify no regression)
- WHEN nested content is infinite THEN the parent holds until stop()
- WHEN Play is pressed THEN nested-composition content begins only AFTER the parent's intro finishes (during the parent's hold), not at play

**Notes:** (a) UI: `hasContentElement` must recurse into composition instances (resolve the referenced
composition's layers), like it does for container. (b) Runtime: aggregate finite-content completion
from child scopes up the controller/scope tree — each scope exposes a recursive content-complete promise
(own drivers' `whenComplete()` + children's content-complete), the parent's content-driven hold awaits it;
mind infinite content, stop tokens/cascade, the root `contentHold` override. (c) Lifecycle: gate nested
content START on the parent's intro completion (start at the parent's hold-start, not on play cascade) —
coordinate via the controller tree (`onHoldStart` already starts a scope's own drivers after its intro;
extend so a child scope's content waits for the PARENT's hold-start). Medium-large; Understand pass on
`playout-controller.ts` + `runtime.ts` contentWait + the controller-tree cascade before implementing.

## [x] D-105 — Split exit: animated "Out" vs quick "Stop" (coordinated exit) ⟨priority: medium⟩ — merged (#194) & archived: `openspec/changes/archive/2026-06-29-preview-split-exit/`

**Preview UI supersession (D-173):** the runtime's two exit contracts remain, but the Designer
Preview exposes only Stop. Out is no longer a Preview button; the original behavior below records
the runtime/on-air contract, not the current rehearsal controls.

**What:** Two distinct exit operations in the preview. "Out" (animate off) plays the graphic's designed
exit, COORDINATED so the content (ticker/clock/sequence) exits first/with and the background follows
last — never the background closing over fully-visible content. "Stop"/"Clear" removes the content
immediately and then plays the background's close animation (quick exit).
**Why:** Today a single Stop conflates two intents and plays uncoordinated — the background outro runs
while content is still visible, then content pops out — which looks broken. This matches the broadcast
standard (CasparCG CG STOP = animate out, vs CG REMOVE/CLEAR = hard removal).
**Acceptance:**

- WHEN "Out" is pressed THEN the graphic plays its designed exit, sequenced so content exits first/with and the background is last (the background never closes over fully-visible content)
- WHEN "Stop" is pressed THEN content is removed immediately and the background plays its close animation
- WHEN the template has authored out-transitions THEN they are respected; content-first/background-last is the DEFAULT when nothing is choreographed

**Notes:** Coordinate via promise/whenComplete sequencing (the same primitive the runtime already uses);
reuse the existing background outro + content out-transitions. Two transport buttons (Out + Stop) with
icons + tooltips.

## [x] D-106 — Preview field form: explicit Update + optional textarea inputs ⟨priority: medium⟩ — merged (#194 + #198 per-INPUT correction) & archived: `openspec/changes/archive/2026-06-29-preview-field-update/`

**What:** (1) Editing field values in the preview no longer updates the stage in realtime — one explicit
global **Update all** applies every prepared scalar and list value; edited-but-unapplied fields show a
pending indicator without repeating an Update/check button on every row. (2) Field inputs can be
multi-line textareas (optional / expandable / auto-grow) so long values are fully visible.
**Why:** Broadcast operators prepare values and commit on cue (CasparCG CG UPDATE); realtime-as-you-type
risks partial/flickering on-air updates. Long values (tickers/sequences/headlines) need full visibility.
**Acceptance:**

- WHEN a field value is edited THEN the stage does NOT change until Update is pressed, and the field shows a pending/unapplied indicator
- WHEN global Update all is pressed THEN all pending changes apply at once and no duplicate per-field or per-item Update control crowds the Variables table
- WHEN a field holds long text THEN it can be shown as a multi-line textarea (optional/expandable) so the full text is visible

**Notes:** Reuse the amber/dirty-indicator pattern (D-088/D-089) for pending fields; textarea optional or
auto-grow (default textarea for typically-long fields like ticker/sequence text).

## [x] D-107 — Select which content drives the content-driven hold ⟨priority: medium⟩ — merged (#201) & archived: `openspec/changes/archive/2026-06-27-selective-content-hold/`

**What:** When a composition's hold is content-driven, the designer can choose WHICH of its content
elements (tickers, sequences, countdown clocks) drive the hold — i.e. determine when the graphic
closes. Unselected content runs without gating the hold (a permanent/looping/decorative element no
longer keeps the graphic on-air forever).
**Why:** Today the content-driven hold is all-or-nothing per scope — contentWait (runtime.ts) waits
for ALL the scope's tickers/sequences/countdowns. An infinite/looping element's whenComplete() never
resolves, so it blocks the hold forever (holds until stop) — making "close when the subtitle finishes"
impossible whenever any permanent content coexists. Selecting the duration-driving content fixes this
and the multiple-content case.
**Acceptance:**

- WHEN a content-driven composition has multiple content elements THEN the designer can choose which ones drive the hold; default = all participate (non-breaking)
- WHEN a content element is excluded THEN it does NOT gate the hold (the hold completes from the selected elements only), even if it is infinite/looping
- WHEN nothing is changed THEN existing scenes behave exactly as before (all content participates)
- WHEN no content is selected (or none exists) THEN the hold is zero-length, consistent with today's no-content case

**Notes:** Add an OPTIONAL drivesHold boolean (DEFAULT true) to the ticker/sequence/clock element
schemas — default true preserves "all participate" → NON-BREAKING, no version bump. Runtime:
contentWait (and the D-104 coordinator / ownContentWait aggregation) filters
scopeTickers/scopeSequences/scopeCountdowns to drivesHold !== false; startOwnContent still STARTS
all content (this is about the HOLD, not starting/visibility). Designer: in the playout section (when
holdSource is content-driven) a checklist of the scope's content elements ("which content closes the
graphic?"), pre-checked, toggling drivesHold. Wall/countup clocks never drive the hold regardless —
only countdown clocks, tickers, sequences are meaningful (list/disable accordingly). Start-marker
selectivity is OUT of scope (deferred).

## [x] D-108 — Surface nested-composition content that drives the hold ⟨priority: medium⟩ — implementing on `feat/surface-nested-hold-content` (`openspec/changes/surface-nested-hold-content`)

**What:** In the PlayoutSection "which content closes the graphic?" checklist (D-107), show a READ-ONLY indicator for hold-driving content (ticker / sequence / countdown clock with `drivesHold !== false`) that lives inside the active composition's nested composition instances. It lists each such nested composition by name with a count of its hold-driving items, and opens that composition when activated. It does NOT make those items togglable from the parent.
**Why:** D-107's checklist lists only the active composition's OWN content (recursing groups, not nested composition instances). But the runtime honors `drivesHold` recursively (D-104), so content inside nested compositions DOES drive the parent's hold — an operator viewing the parent's checklist can't see this and may assume nested content is ignored. `drivesHold` is a property of the shared child element (a nested instance is a `compositionId` reference, layers not copied), so making it togglable from the parent would silently mutate every other instance of that child. A read-only, drill-in indicator closes the discoverability gap without that footgun.
**Acceptance:**

- WHEN the active composition has nested composition instances whose content drives the hold (`drivesHold !== false`) THEN the checklist shows a read-only section listing each such nested composition by name with a count of its hold-driving items
- WHEN a nested content item is excluded (`drivesHold === false`) THEN it is not counted
- WHEN no nested composition instance contains hold-driving content THEN the section is not rendered
- WHEN the section is shown THEN its rows render without a toggle and indicate the operator must edit them in their own composition
- WHEN the operator activates a listed nested composition THEN the editor switches the active composition to it so its own checklist can be edited

**Notes:** Builds on D-107 (`apps/designer/src/renderer/features/inspector/PlayoutSection.tsx`); extend the recursive content walk it added (which already reaches grouped content) to recurse through composition instances by `compositionId` into the referenced composition's elements. Only ticker / sequence / countdown-clock kinds count (wall / count-up never drive a hold). Group by the immediate nested instance; deeper nesting surfaces progressively as the operator drills in. Drill-in reuses the existing `setActiveComposition` / `openCompositionAndSelect` store action. READ-ONLY — no `drivesHold` writes from the parent. Extend the requirement(s) D-107 added/modified in its living spec (`## MODIFIED` / `## ADDED`). Non-breaking, no schema change.

## [x] D-109 — Pen tool + editable bézier `path` element ⟨priority: high⟩ — `openspec/changes/pen-path-element`

**What:** A new `path` element kind, drawn with a Pen tool added to the top canvas toolbar (alongside cursor / rectangle / text / ellipse / hand / image), matching the Loopic pen. The pen draws full bézier outlines: a click places a corner anchor, a click-drag places a smooth anchor whose two handles mirror the drag; clicking the first anchor closes the path; Enter / Esc / double-click finishes an open path. After drawing, the path is fully editable: drag anchors, drag handles, insert a point on a segment, delete a point, and toggle an anchor between corner and smooth. A closed path renders fill + stroke; an open path renders stroke only. Transform / opacity / filter / stroke animate exactly like the other shapes. Per-point morphing animation is NOT in this item (it is D-110).
**Why:** The owner wants Loopic-style custom vector shapes; rectangle and ellipse can't express arbitrary outlines. This `path` element — with each anchor carrying a stable id — is also the foundation the D-110 path-morph animation builds on.
**Acceptance:**

- WHEN the operator selects the Pen tool and clicks the canvas THEN a new path element begins with a corner anchor at the click; each further click adds a corner anchor; a click-drag adds a smooth anchor whose two handles mirror the drag direction/length
- WHEN the operator clicks the first anchor THEN the path closes; WHEN the operator presses Enter / Esc or double-clicks THEN the path finishes open; in both cases the tool returns to the cursor with the new path selected
- WHEN a path is closed THEN it renders fill + stroke; WHEN a path is open THEN it renders stroke only (fill ignored) — identically in canvas preview, `.vcg`, and single-file HTML (preview == export)
- WHEN a path is selected and the edit affordance is active THEN its anchors and handles are shown; dragging an anchor moves it; dragging a handle reshapes the adjacent segment(s); a smooth anchor keeps its two handles mirrored, a corner anchor moves each handle independently; a modifier (e.g. Alt) breaks a mirrored pair into an independent corner and back
- WHEN the operator clicks on a segment with the pen/edit affordance THEN a new anchor is inserted there preserving the curve; WHEN an anchor is removed (right-click → remove, or Delete on a selected anchor) THEN the path re-stitches across the gap; removing below 2 anchors deletes the whole path element
- WHEN the path's transform / opacity / filter / stroke is keyframed THEN it animates exactly like a rectangle/ellipse (same timeline rows, same diamonds, same gizmo); the point set is not keyframe-able here (deferred to D-110)
- WHEN a path is selected THEN the B-022 scale-aware selection gizmo tracks it under scale + rotation; its size is the bounding box of its points; resizing applies a scaleX/scaleY transform — it does NOT re-bake the point coordinates
- WHEN the operator clicks inside a closed path THEN it selects (point-in-polygon over the actual outline); WHEN the operator clicks near an open path's stroke THEN it selects (distance-to-stroke); clicking inside the bounding box but outside the actual shape does NOT select it
- WHEN a scene containing a path is saved, reloaded, previewed, and exported THEN it round-trips and validates, and every anchor keeps its stable id

**Notes:** Schema first (`@cg/shared-schema`). Add `PathElementSchema` (`type: 'path'`) to the element union. Shape: `points: AnchorPoint[]`, `closed: boolean`, the existing fill/background-color field, and the existing stroke from the box-style mixin (D-042). Path has no border-radius, so reuse only the stroke part of the box mixin (carve a stroke-only sub-schema if cleaner — record the choice in `design.md`). `AnchorPoint = { id: string; x: number; y: number; in?: {x,y}; out?: {x,y}; smooth: boolean }`. Handles (`in`/`out`) are deltas relative to the anchor, not absolute scene coords (cleaner under transform and for D-110). Each `id` is a stable nanoid for D-110 reconciliation. Points live in the element's local space; the element's `position` places it and the bbox of the points gives its implicit size.
Runtime (`@cg/template-runtime`). In the scene-builder, render the path as `<svg><path d="…">`; build `d` from the points (`M`, cubic `C` segments from each anchor's `out` handle to the next anchor's `in` handle, `Z` when `closed`). Fill applies only when closed; open paths get `fill:none`. Transform / opacity / filter / stroke are applied by the existing appliers (path is a box-styled element for stroke). No animation-engine change in this phase (morphing is D-110).
Designer UI. Add the Pen tool to the top-of-canvas tools in `features/canvas`. Build a pen-draw interaction controller (pointer state machine: place anchor / drag-to-smooth / hover-and-click-first-anchor-to-close / Enter-Esc-dblclick to finish). Add an edit overlay that draws anchors + handles for the selected path and routes drags through the existing `updateElement` / store methods (one undo entry per gesture). Extend `features/canvas/hit-test.ts` (closed → point-in-polygon over the outline; open → distance-to-stroke). Add a Path inspector section: fill, the reused D-042 stroke section, a closed toggle, and a read-only point count.
Selection gizmo. Reuse the B-022 scale-aware parallelogram (no new gizmo). Path size = bbox of points; resize maps to scaleX/scaleY transform, consistent with the renderer/hit-test transform — do not re-bake point coords on resize.
OpenSpec. Add a new `designer-path-element` capability for the element + pen-draw + edit behavior, and extend `designer-shapes` with `## MODIFIED Requirements` for the new tool and the selection-gizmo/hit-test coverage of paths (or fold the whole thing into `designer-shapes` — pick the smaller diff and record the choice in `design.md`).
Tests (part of the green gate). Schema round-trip (a path with bézier handles + `closed` survives `.vcg` and single-file HTML, ids preserved); a runtime `d`-string unit test (open vs closed, smooth vs corner); a designer interaction test (pen draws → closes → becomes selectable/editable; insert/remove anchor re-stitches).
OUT OF SCOPE v1 (record in `design.md`): path-point morphing / per-point keyframes (D-110); boolean ops (union/subtract/intersect); variable-width stroke; importing external SVG paths; converting rectangle/ellipse into editable paths. These are deliberate non-goals for this item.

## [x] D-110 — Path morphing (per-point keyframe animation) ⟨priority: medium⟩ — merged (#284, `68bc438`), archived (`openspec/changes/archive/2026-07-13-add-path-morph`): AE-style whole-shape keyframes on a single Path timeline row — each keyframe snapshots the full anchor array, the anchor set is invariant across a path's keyframes, and selection bounds follow the live morphed shape. Pinned by `store-path-morph.test.ts`, `e2e/path-morph.spec.ts` and `import-path-morph-vcg.test.ts` (the morph survives a `.vcg` round-trip). Living spec: `designer-path-element` (4 new requirements + the animate-like-a-shape requirement modified)

**What:** Make a `path` element's outline shape animatable. Model it as a single animatable `path` property (After-Effects style): each keyframe stores a full snapshot of the anchor array, and the runtime interpolates point-by-point (anchor x/y + in/out handles) between two path keyframes, matching anchors by their stable `id`. The editor GUARANTEES every keyframe shares one anchor set (AE-style structure lock — structural edits propagate to all keyframes); hold/snap on mismatched sets is only the runtime's defensive path for external/malformed data.
**Why:** Morphing custom outlines is the headline reason for the pen tool; D-109 deliberately deferred it because it touches the playout engine (animation-applier / FrameDriver — flagged high-risk in `CLAUDE.md`), so it gets its own recon-first, two-phase change.
**Acceptance (owner-decided 2026-07-10):**

- WHEN the operator selects a path element THEN the timeline shows a single **Path** property row (alongside Transform / Path style / Filter) — one lane of diamonds for the whole shape, never one row per anchor
- WHEN the operator adds the first Path keyframe (diamond/stopwatch, same affordance as every property) THEN the keyframe stores a snapshot of the full anchor set (ids, x/y, in/out handle deltas) evaluated at the playhead
- WHEN the Path property is keyframed and the operator edits points at a frame with no Path keyframe THEN a new keyframe is auto-recorded at that frame with the edited snapshot (exactly the transform auto-record rule); editing ON a keyframe's frame updates that keyframe
- WHEN the playhead sits between two Path keyframes THEN each anchor present in BOTH snapshots (matched by stable id) tweens its x/y and its in/out handle deltas along the segment's easing (`step` / named presets / custom cubic-bézier — same easing machinery as every other track)
- WHEN the operator inserts or deletes an anchor on a keyframed path THEN the structural edit applies to the static base and EVERY keyframe (insert: one shared new id at the same parametric t on each keyframe's own segment; delete: the id removed everywhere; below-2 deletes the element) so the anchor set never desyncs and the new anchor tweens — while move/handle edits still record only the current frame (owner-decided 2026-07-11)
- WHEN a keyframed path morphs THEN the selection box and the Inspector W/H follow the LIVE interpolated outline at the playhead — growing and shrinking with the shape, correct under rotation/scale — while other element kinds keep their existing bounds behavior (owner-decided 2026-07-11)
- WHEN external/hand-edited data carries mismatched anchor sets THEN the runtime degrades honestly (no crash, no tween for unmatched ids) and preflight warns — the editor itself can no longer author this
- WHEN a scene with a Path track is saved, reloaded, exported to `.vcg` and single-file HTML, and played by the runtime THEN the morph evaluates identically everywhere (preview == export) and ascending-frame validation holds
  **Notes:** Anchor `id` is the correspondence key; registry (D-051) gets a special path descriptor; runtime feeds the interpolated point set into the existing `pathD` builder; closed/fill and the size==visualBBox model hold while points animate. Phase 2 (smooth morphing across genuinely different point counts) stays deferred.

## [x] D-111 — guard against an infinite-repeat content element silently driving the hold ⟨priority: medium⟩ — `openspec/changes/guard-infinite-hold-driver` — SUPERSEDED by D-112 (the infinite-repeat warning is folded into D-112's writable nested rows; D-111 not implemented separately)

**What:** In the content-driven hold checklist (D-107) and its nested-content indicator (D-108), make it impossible to _accidentally_ let an infinite-repeat content element drive a hold. A `ticker` / `sequence` with `repeat: 'infinite'` that participates in the hold (`drivesHold !== false`) guarantees the composition holds forever (hold-until-stop) — surface that instead of leaving it silent.
**Why:** The hold model is "every content element drives the hold unless excluded," and an infinite-repeat element never completes — so one such element among the drivers silently forces an infinite parent hold. A real authored scene (content-driven parent with a `repeat: 'infinite'` sequence + a finite ticker) froze the parent with no indication why; the runtime was correct (D-104: infinite content → hold until stop), but nothing told the operator. This is a discoverability/footgun gap, not a runtime bug.
**Acceptance:**

- WHEN a content element with `repeat: 'infinite'` participates in the hold (`drivesHold !== false`) THEN the checklist row shows a clear inline warning that this element makes the hold run until stop (i.e. the graphic won't auto-close)
- WHEN the nested-content indicator (D-108) includes an infinite-repeat driver THEN the same warning surfaces there (read-only), pointing the operator to the composition where it lives
- WHEN every hold driver of a composition is infinite-repeat (so the hold can never end on content) THEN the warning is prominent at the hold-source/checklist level, not just per-row
- WHEN the operator excludes the infinite-repeat element (`drivesHold === false`) or sets a finite `repeat` THEN the warning clears
- WHEN an element's `repeat` is finite THEN no warning is shown (no false positives)

**Notes:** UI/UX only — NO runtime or schema change; the runtime behavior (infinite content → hold until stop) is correct and stays. Lives in `apps/designer/src/renderer/features/inspector/PlayoutSection.tsx` (the D-107 checklist + D-108 `nestedHoldGroupsOf` indicator). Reuse the existing recursive walks; just flag rows whose element has `repeat === 'infinite'` and `drivesHold !== false`. Decide warn-only vs. also-offer-a-one-click-exclude in `design.md` (warn-only is the smaller diff and probably enough). Spec: `## ADDED` requirement on the same capability D-107/D-108 touched (`designer-playout-lifecycle`). Tests: a designer/E2E test that an infinite-repeat driver shows the warning and excluding it (or making it finite) clears it.

## [x] D-112 — per-instance hold overrides: choose which nested content drives the PARENT's hold ⟨priority: high⟩ — `openspec/changes/per-instance-hold-overrides`

**What:** Bring the single-composition hold experience to nesting. Today D-107's checklist includes/excludes EACH content element from a composition's hold per-element; for NESTED content, D-108 only shows a READ-ONLY indicator (you must drill into the child, and that toggle is shared across all instances). Add a PER-INSTANCE override so the PARENT can include/exclude a nested content element from driving ITS hold — without affecting other instances of the same child composition. The parent's checklist becomes writable for nested content (replacing D-108's read-only rows). Folds in D-111: the infinite-repeat-driver warning shows inline on these rows. This item SUPERSEDES D-111.
**Why:** A single composition with a looping (`repeat: 'infinite'`) sequence + a finite ticker already closes on just the ticker (uncheck the sequence). The identical NESTED arrangement can't — there's no way to say "only the child's ticker closes the parent, not the child's looping sequence" from the parent. The blocker: `drivesHold` lives on the shared child element (toggling from one parent hits every instance — the footgun D-108 dodged by staying read-only). A per-instance override fixes the scope: the parent tunes ITS own hold, the shared child definition stays untouched. Unifies the single-scope and nested models the operator already expects.
**Acceptance:**

- WHEN a parent nests a composition instance containing content (ticker / sequence / countdown clock) THEN the parent's hold checklist lists that nested content with a WRITABLE toggle (not read-only)
- WHEN the operator toggles a nested row OFF in the parent THEN that element no longer drives THIS parent's hold, stored as a per-instance override on the parent's composition-instance element — NOT on the shared child element
- WHEN the same child is instanced in another parent THEN that other parent's hold is UNAFFECTED by the first parent's override (per-instance isolation)
- WHEN a nested element has no per-instance override THEN its effective participation falls back to its own `drivesHold` (absent ⇒ drives, `false` ⇒ excluded) — backward compatible
- WHEN the parent excludes the nested looping element and keeps the finite one THEN the parent holds until the finite content completes then plays its outro (the looping element keeps running visually until the parent's exit) — matching single-composition behavior
- WHEN a hold-driving row (own or nested) is infinite-repeat (`repeat: 'infinite'`, effectively ON) THEN an inline warning states the graphic won't auto-close; excluding it or making it finite clears it (folded-in D-111)
- WHEN a scene with per-instance overrides is saved, reloaded, previewed, exported THEN it round-trips and validates and the overrides survive

**Notes:** SUPERSEDES D-111 (don't implement D-111 separately). Builds on D-108 (`apps/designer/src/renderer/features/inspector/PlayoutSection.tsx` + `nestedHoldGroupsOf`) and B-031 (runtime nested content-wait aggregation). HIGH-RISK — playout aggregation + schema → RECON FIRST.
Schema (`@cg/shared-schema`): optional `holdOverrides?: Record<string, boolean>` on the composition-instance element (`type: 'composition'`, the one with `compositionId`), keyed by the nested content element's stable id; value = whether it drives THIS parent's hold. Absent ⇒ fall back to the element's `drivesHold` (non-breaking, round-trip stays green, no version bump). Scope each override to the referenced comp's OWN content (recursing containers); deeper composition-instances carry their OWN `holdOverrides` (cascade per instance level, matching D-108's progressive drill). Exact resolution order + deep-nesting scheme → record in `design.md`.
Runtime (`@cg/template-runtime`): in the parent's aggregation (B-031's `whenSettled` / `contentTreeWait` path), effective "drives THIS parent's hold" for a nested element = the instance's `holdOverrides[id]` if defined, else the element's `drivesHold`. The element's OWN `drivesHold` still governs the child's OWN coordinator hold — the instance override ONLY affects the parent's aggregation. No animation-engine change.
Designer UI: make D-108's nested rows writable — each writes the per-instance `holdOverrides` on the correct composition-instance element (NOT the shared child); checkbox reflects the effective value; keep the drill-in; add the D-111 infinite-repeat warning inline.
OpenSpec: `## MODIFIED` the D-108 requirement (read-only → writable per-instance) + `## ADDED` the override + infinite-warning requirements on `designer-playout-lifecycle`. Tests: schema round-trip (overrides survive `.vcg` + single-file HTML); runtime (parent excludes a nested infinite element via instance override → parent closes on the finite nested content; a SECOND instance of the same child is unaffected); designer/E2E (writable nested toggle + infinite warning).

## [x] D-113 — clearing the out-point reverts an out-point-dependent mode to manual ⟨priority: medium⟩ — `openspec/changes/outpoint-clear-reverts-mode`

**What:** When the operator clears a composition's lifecycle out-point while its playout `mode` is `auto-out` or `loop-cycle`, automatically revert `mode` to `manual` in the same action. This mirrors the existing forward guard — without an out-point, `auto-out` / `loop-cycle` are already disabled (`NEEDS_OUTPOINT`) in the mode select — so the reverse must hold too: you can't be left IN an out-point-dependent mode with no out-point.
**Why:** `auto-out` (run the outro once) and `loop-cycle` (repeat in→out / out→end) both need an out-point to define where the exit segment begins. Clearing the out-point while in one of those modes leaves an impossible state: the mode promises an animated exit but there's no marker for it to start from, so the lifecycle can't resolve. The mode select already forbids ENTERING these modes without an out-point; clearing the marker afterward must symmetrically drop back to `manual` (hold-until-stop, the no-out-point-valid mode).
**Acceptance:**

- WHEN the operator clears the out-point while `mode` is `auto-out` THEN `mode` reverts to `manual` in the same store action (single undo entry)
- WHEN the operator clears the out-point while `mode` is `loop-cycle` THEN `mode` reverts to `manual` likewise
- WHEN the operator clears the out-point while `mode` is already `manual` THEN nothing changes (no spurious mode write)
- WHEN `mode` reverts to `manual` THEN the Playout inspector + timeline reflect it immediately, and the `NEEDS_OUTPOINT` modes show disabled (consistent with the no-out-point state)
- WHEN the out-point is later re-added THEN `auto-out` / `loop-cycle` become selectable again (the operator re-picks; no auto-restore of the prior mode)

**Notes:** Designer-only, NOT runtime/high-risk. The revert belongs in the store action that clears the out-point (the lifecycle/out-point slice — same place `setPlayout` / the out-point marker live), so it's atomic and single-undo, not a UI-effect afterthought. Keep it consistent with the existing `NEEDS_OUTPOINT` gating in `PlayoutSection.tsx`'s mode select. Edge: confirm whatever "clears" the out-point routes through that action (drag-off, a clear button, deleting the marker) so all paths revert. Spec: `## ADDED` requirement on `designer-playout-lifecycle` (the out-point ⇄ mode invariant). Tests: a store/unit test (clear out-point in auto-out → manual; in loop-cycle → manual; in manual → unchanged; one undo step) + a designer/E2E test (clear marker → mode shows manual + NEEDS_OUTPOINT modes disabled).

## [x] D-114 — 'static' playout mode for compositions with no out-point ⟨priority: medium⟩ — `openspec/changes/static-playout-mode`

**What:** Add a fourth mode `static` (label e.g. "Static — plays in, holds, cut on stop; no exit animation"), which IS the mode whenever a composition has no lifecycle out-point. `manual` / `auto-out` / `loop-cycle` all require an out-point (they decide WHEN the animated exit fires); `static` is the no-out-point state (no animated exit, hard cut on stop).
**Why:** Without an out-point there's no outro segment, so `manual` is misleading and stop() does nothing visible. A distinct `static` makes the model honest. REVISES D-113: clearing the out-point now reverts an out-point-dependent mode to `static` (not `manual`).
**Acceptance:**

- WHEN a composition has no out-point THEN its mode is `static`, and manual/auto-out/loop-cycle are disabled in the select
- WHEN the operator clears the out-point while in manual/auto-out/loop-cycle THEN mode reverts to `static` (revising D-113's →manual)
- WHEN an out-point is added THEN manual/auto-out/loop-cycle become selectable again
- WHEN a `static` graphic is stopped THEN it's removed by a clean cut (no outro); the controller treats `static` as: play intro → hold until stop → cut
- WHEN a scene with `static` is saved/reloaded/exported THEN it round-trips and validates

**Notes:** Schema: add `static` to PlayoutModeSchema (non-breaking); a no-out-point `manual` scene should resolve/normalize to `static` via `playoutOf` (decide migrate-vs-resolve in design.md). Runtime: controller handles `static` (no outro path). UI: PlayoutSection select + the out-point⇄mode coupling (extends D-113's invariant). RECON FIRST (touches the controller stop/exit). Spec: `## MODIFIED` designer-playout-lifecycle (D-113's invariant) + `## ADDED static`. Tests: round-trip; controller (cut-on-stop, no outro); store/E2E (no out-point ⇒ static + others disabled; clear ⇒ static).

## [x] D-115 — designate the main / entry composition (explicit, not list-order) ⟨priority: medium⟩ — `openspec/changes/archive/2026-06-29-designate-entry-composition/`

**What:** Let the operator explicitly designate which composition is the MAIN/entry — what the editor opens on by default and what plays as the template's entry — instead of it being implicit (currently the active comp on load defaults by list position, not by intent). Add an explicit `entryCompositionId` on the scene (`null` ⇒ the main document itself), a "Set as main" action in the Compositions panel, and a clear indicator of which is main.
**Why:** A template's "real" entry may not be the first composition; relying on order is fragile (reordering for organization silently changes the default). An explicit pointer is order-independent and matches intent.
**Acceptance:**

- WHEN the operator sets a composition as main THEN `entryCompositionId` persists on the scene and the Compositions panel marks it
- WHEN a template is opened THEN the editor's active composition is the designated main (falling back to the document / current default if none is set — backward compatible)
- WHEN no main is designated THEN behavior is unchanged (no regression for existing templates)
- WHEN the main composition is deleted THEN the designation clears (fall back to default)
- WHEN saved/reloaded/exported THEN the designation round-trips; the runtime/export entry point honors it

**Notes:** RECON FIRST the current active-on-load model — the main IS `activeCompositionId === null` (the document); sub-comps live in the registry (`apps/designer/src/renderer/state/slices/composition.ts`, `document.ts`). Decide whether "main" points at a registry comp or also covers the document, and how it maps to the runtime/export entry. Schema: optional `entryCompositionId` (non-breaking). UI: Compositions panel "Set as main" + indicator + open-on-main. (Composition reordering is a SEPARATE optional organizational feature — note it, don't fold it in.) Spec: `## ADDED` to the relevant designer capability. Tests: round-trip; open-on-main; delete-clears; no-designation fallback.

## [x] D-116 — finite sequence: animate first item IN and last item OUT before completion ⟨priority: medium⟩ — `openspec/changes/archive/2026-06-29-sequence-exit-timing/`

**What:** For a finite sequence, play the first item's `transitionIn` on entry and the last item's `transitionOut` (e.g. push-up) at the end — and signal the sequence's completion only AFTER the last item's OUT finishes, so the composition's outro fires after the content's exit (content-first / background-last). Today the first item appears abruptly and the last item freezes in place and closes simultaneously with the overall exit (the background may even close first).
**Why:** The per-item transitions (`transitionIn`/`transitionOut`/`transitionMs`) exist but aren't applied at the first/last boundaries, and the sequence reports "complete" without playing the last item's exit — so the content-driven hold ends too early and the background closes over still-present content. This is the staggered exit the operator expects (and the D-105 content-first principle).
**Acceptance:**

- WHEN a finite sequence starts THEN its first item enters with `transitionIn` (not an abrupt cut-in)
- WHEN a finite sequence reaches its last item and that item's dwell ends THEN the last item plays `transitionOut`, and ONLY THEN does the sequence signal completion
- WHEN the sequence drives a content-driven hold THEN the parent/composition holds until that OUT completes, then plays its own outro — content exits first, background last (the background does NOT close while content is still on screen)
- WHEN the sequence is infinite THEN behavior is unchanged (no last-item OUT/completion)
- WHEN previewed and exported THEN identical (preview == export)

**Notes:** RECON FIRST — this changes WHEN the sequence's completion signal fires (it feeds the content-driven hold / B-031 aggregation), so it's the high-risk playout path. Lives in the sequence runtime (`@cg/template-runtime`) + its completion signal. Align with D-105 (content-first/background-last exit). Schema likely unchanged (transition fields exist). Spec: `## MODIFIED`/`## ADDED` on `designer-playout-lifecycle` (sequence boundary transitions + completion timing). Tests: a runtime test asserting last-item OUT plays before completion and the parent outro follows it (ordering); first-item IN plays; infinite unchanged.

## [x] D-117 — multi-line text in sequence items on air (explicit \n + auto-wrap) ⟨priority: medium⟩ — `openspec/changes/archive/2026-06-29-multiline-sequence-items/`

**What:** Render sequence item text as multi-line on air: honor explicit `\n` line breaks in the item text AND auto-wrap long lines at the element's width. The two compose — a single item may contain authored breaks and have its long lines wrapped. The item's height adapts to the wrapped/broken content, and `align` / `verticalAlign` / `direction` (RTL) and the item transitions (push-up, etc.) all keep working with the taller, multi-line item.
**Why:** Today an item renders single-line, so long text overflows or clips and there's no way to force a break (e.g. a two-line title/subtitle). Operators need both authored breaks and automatic wrapping for long Persian lines.
**Acceptance:**

- WHEN an item's text contains `\n` THEN it breaks at exactly those points on air
- WHEN a line is longer than the element width THEN it auto-wraps to additional lines (no overflow/clip)
- WHEN an item becomes multi-line THEN its layout height adapts and `align` / `verticalAlign` / RTL still position it correctly
- WHEN a multi-line item enters/exits via its transition (e.g. push-up) THEN the transition animates the full multi-line block cleanly (no mid-line cut)
- WHEN previewed and exported THEN identical (preview == export) for the sequence
- WHEN an item is single-line THEN rendering is unchanged (no regression)
- WHEN the element is a TICKER THEN it is unchanged — a single-line crawl, out of scope here

**Notes:** RENDER change (`@cg/template-runtime` sequence rendering) — NOT the editor (that's D-118). Applies to sequence items. Schema: the text field already holds a string; `\n` needs no schema change — but if a max-lines or wrap toggle is wanted, add it optional/non-breaking (decide in design.md; default = wrap + honor `\n`, no cap). Watch the transition/measurement path: item height is now dynamic, so any code assuming fixed item height (push-up offsets, dwell layout, scroll metrics) must use measured height. Spec: `## MODIFIED` the sequence rendering requirement on the relevant capability. Tests: a render/`d`-string-or-DOM unit test (explicit `\n` breaks; long line wraps; height adapts) + an E2E (two-line item renders + transitions correctly, preview==export), sequence, incl. an RTL case.

## [x] D-118 — larger multi-line (textarea) input for sequence item text ⟨priority: low-medium⟩ — `openspec/changes/archive/2026-06-29-sequence-item-textarea/`

**What:** Replace the single-line item-text input in the SEQUENCE item editor with a multi-line, resizable textarea, so operators can edit long text comfortably and insert explicit line breaks (Enter → `\n`) — in BOTH the properties panel (inspector) AND the operator preview field form, so the two match. Pairs with D-117 (which renders those breaks on air). SEQUENCE ONLY — the ticker keeps its single-line input.
**Why:** The current single-line input can't hold long Persian copy comfortably and can't enter a line break at all (no Enter), so authored multi-line text (D-117) is impossible to create.
**Acceptance:**

- WHEN editing a SEQUENCE item's text (in the inspector OR the preview field form) THEN the control is a multi-line textarea, not a single-line input
- WHEN the operator presses Enter in the textarea THEN a `\n` is inserted into the item text (does NOT commit/close the field)
- WHEN the text is long THEN the textarea is comfortably sized and resizable (no tiny one-line box)
- WHEN edits are made THEN they commit through the existing item-update store path (one undo entry per edit, RTL input intact)
- WHEN the field is used THEN it follows the design system (shared primitives / vanilla-extract, no ad-hoc styling)
- WHEN the element is a TICKER THEN its item input is unchanged (single-line)

**Notes:** UI/editor only — NO runtime/schema/render change (rendering is D-117). Lives in the SEQUENCE item editor (the shared `ListItemsEditor`, used by the inspector AND the preview field form). Reuse a shared textarea primitive (add one to the renderer `ui/` controls if none exists). Mind the keybinding: Enter must insert a newline, not trigger commit/submit; keep commit-on-change consistent with the other inspector fields. Spec: `## ADDED` on the sequence capability. Tests: a designer/E2E test that Enter inserts a newline (not commit), the value round-trips with embedded `\n`, it commits via the normal path (one undo), and the preview field form uses the same textarea — incl. an RTL case. The ticker input is untouched.

## [x] D-119 — Rebuild starter templates (5 professional showcases) ⟨priority: high⟩ — merged (#290, `e6f9876`), archived (`openspec/changes/archive/2026-07-13-rebuild-starter-templates`): five Persian broadcast starter demos — `logo-bug`, `ticker`, `sequence`, `title`, `irib-news` — each a two-comp structure (a small on-air footprint comp, `onair:<compId>`-tagged with its own lifecycle/playout, nested in a full 1920×1080 entry comp), with real Persian DEFAULT values on every bound field plus its data-key binding (base text is the default, binding carries no placeholder — so the Designer shows broadcast copy, an operator value substitutes at playout, and no value falls back to the Persian default). Verified on real CasparCG. Owner-verified 2026-07-13

> **Resolved (2026-07-13).** The earlier on-hold — ES2021 `String.replaceAll` in
> `@cg/template-runtime` crashing template boot on CasparCG 2.3's CEF (≈ Chromium 71;
> esbuild's `chrome71` target lowers syntax only, never runtime APIs), whose boot
> TypeError aborted the script before `installCasparGlobals` and produced the
> `update is not defined` / `????`-Persian cascade — was fixed on the Runtime track as
> [B-066](./bugs-runtime.md) (#289). D-119 rebased onto it and the owner re-tested the
> real import: Persian renders on air and data keys resolve. Durable lesson kept in
> `docs/engines/overview.md`: **the served bundle runs on CasparCG's CEF, not a modern
> browser** — the cef-compat lint + bundle-artifact scan now guard built-in METHODS.
>
> **Still open, filed out of this change (not fixed here):**
> [B-067](./bugs-runtime.md) — the Runtime inspector builds its operator field form from
> flat root `scene.fields` only, so a two-comp template's fields (which live on the
> footprint comp and must be namespaced by the composition-instance name) are invisible;
> [B-068](./bugs-designer.md) — `ensureCompositions` drops scene-root `lifecycle`/`playout`
> when migrating a legacy root-layers scene (the starters sidestep it by being
> composition-centric). Filed as B-066 and renumbered — main's #289 took B-066; merged
> numbers win. See also [B-069](./bugs.md) (cosmetic: B-056 is double-assigned).

**What:** Delete all current starter templates and author 5 new, highly polished Persian-language templates, each showcasing a distinct app capability so a professional designer immediately understands what the tool can do.

The 5 templates (owner-refreshed 2026-07-12; supersedes the original list):

1. **`irib-news` — میان‌برنامهٔ خبر (marquee composite):** two-deck full-bleed strap; the red right panel is a SEQUENCE rotating ONE state at a time — live Tehran wall clock → live Greenwich wall clock → "@IRIBNEWS" text (owner correction 2026-07-12: never all three at once) — beside a bound program title and a content-driven RTL headline crawl; `manual` (stays on air).
2. **`ticker` — نوار اخبار:** full-bleed strap, red «خبر فوری» plate flush against the navy bar, content-driven RTL crawl (measured, never timed), ever-blinking live dot (nested loop-cycle pulse comp), list data key; `manual` + authored exit.
3. **`logo-bug` — آرم شبکه:** corner bug whose pen-path mark morphs square → circle → compass star (D-110 whole-shape track); sting re-plays ~every 10 s via `loop-cycle` on the footprint comp; wordmark «شبکه جدید».
4. **`title` — زیرنویس معرفی:** guest/expert two-tier lower third, bound name/role keys; `auto-out` 6 s — self-closes.
5. **`sequence` — توالی خبر:** the ticker strap silhouette with a FINITE sequence element rotating headlines (first in, last out per D-116), list data key; content-driven `auto-out` — self-closes after the last item.

**Why:** Current templates are early/rough and don't demonstrate the app's real capabilities (child compositions, ticker/sequence, self-closing lifecycle, shared library/assets, rich animation). New showcase templates double as documentation-by-example and as a quality bar.
**Acceptance:**

- WHEN the app's starter templates are listed THEN only these 5 (no legacy templates) appear
- WHEN each template is previewed THEN it runs its full lifecycle (entrance → hold → exit, with loops where specified) with polished animation
- WHEN the `irib-news` composite runs THEN its right panel rotates Tehran clock / GMT clock / @IRIBNEWS one at a time (live wall clocks, Persian digits) while the crawl rolls
- WHEN `title` and `sequence` run THEN they self-close after their hold without operator action
- WHEN any template renders Persian text THEN it shapes correctly (RTL, ZWNJ) in preview, exported HTML, and CEF

**Notes — design constraints (locked with owner):**

- Maximum visual beauty and animation quality — these are the showcase / quality bar. Style bar approved on `ticker` + `logo-bug` 2026-07-12.
- NO "new" tags on any template.
- All text in Persian.
- **Two-comp structure (owner decision 2026-07-12):** every starter = a SMALL footprint comp (the graphic itself, named «… (روی آنتن)», recorded via the `onair:<compId>` scene tag) nested inside a FULL 1920×1080 comp. FOR NOW the full comp is `entryCompositionId` and the export/preview root (a small-canvas export renders top-left of the channel — no runtime positioning yet); when Runtime operator-positioning ships, flip entry/export to the footprint comp.
- Owner style notes applied (2026-07-12): strap full-bleed, no side margins, red plate flush to the navy bar, no gold hairlines on straps, no crawl side padding, taller bar, live dot keeps blinking on air (nested loop-cycle comp — keyframes freeze during hold).
- @IRIBNEWS / any logo: IRIB is a real brand; do NOT reproduce their real logo. The composite uses the plain TEXT "@IRIBNEWS" (a bound data key) as the placeholder.
- **RESOLVED open questions:** (a) all 1920×1080 full comps (+ small footprint comps); (b) shared broadcast family palette — ink navy `#0A1733` / red `#D5192E` / gold `#E3B04B`, Vazirmatn; (c) bundled `@cg/starter-templates` package; (d) placeholder text mark, owner swaps later.
- Boundary guard: `apps/runtime/tests/import-starter-vcg.test.ts` packs every starter the way the Designer scopes exports and drives the runtime's real `verify → unpack → render` import; landing E2E `apps/designer/tests/e2e/starter-landing.spec.ts`.
- Platform ripple fixed in-change: starter font seeding now rewrites `font.family` on ticker/clock/sequence elements too (`createDesignerBridge.rewriteAssetRefs`). Related bugs filed: **B-068** (ensureCompositions drops root lifecycle/playout), **B-067** (Runtime inspector reads only flat root fields).

## [x] D-120 — High zoom + pixel grid for pixel-perfect editing ⟨priority: medium⟩ — merged (#240, `9f4654a`), archived `openspec/changes/archive/2026-07-07-high-zoom-pixel-grid/`

**What:** Raise the maximum canvas zoom to 6400% and render a pixel grid (1 grid cell = 1 scene pixel) that appears only at high zoom, across the whole pasteboard, so the user can align/move shapes at single-pixel precision.

**Why:** The current 400% max is too low to see or place individual pixels; pixel-perfect alignment (e.g. moving a shape from x=5 to x=6) needs both deep zoom and a visible pixel grid. Matches the affordance pro tools (Loopic) provide.

**Acceptance:**

- WHEN the user zooms in THEN the maximum zoom is 6400% (each scene pixel = 64 screen px at max)
- WHEN the zoom is high enough that a scene pixel is comfortably visible THEN a pixel grid appears over the WHOLE pasteboard (1 cell = 1 pixel)
- WHEN the zoom is below that threshold THEN the grid is hidden (no clutter at normal zoom)
- WHEN a shape is nudged 1px at high zoom THEN the movement is clearly visible against the grid

**Notes:** max zoom 6400%; grid spans the whole pasteboard (not just the frame); grid appears only above a zoom threshold (one scene pixel ≥ **8** screen px → **800%+**); built on the B-027 pasteboard/zoom work (dynamic cover-fit MIN unchanged — only the MAX rises).

**Evidence:** `ZOOM_MAX` 4 → **64** (6400%) in `CanvasArea.tsx`, clamped via the existing `clampZoom` path so every zoom control (±/1× buttons, Ctrl+wheel, Fit) respects it; B-027's dynamic cover-fit min still governs the bottom of the range. Pure helpers in `geometry.ts`: `pixelGridVisible(zoom)` (shown iff `zoom ≥ PIXEL_GRID_MIN_ZOOM` = 8) + `pixelGridLines(origin, zoom, lengthCss, dpr)` (the visible, viewport-culled line positions). The grid is a **device-pixel-snapped `<canvas>`** (`s.pixelGrid`, `pointer-events: none`) — the bottom layer of the non-scrolling ruler overlay, tracking the stage via `rulerOrigin` like the rulers; `drawPixelGrid` repaints it on scroll/zoom/resize, culling to the viewport and snapping each line to `Math.round(pos·dpr) + 0.5`. **Sub-pixel snap fix:** a first cut used a CSS `linear-gradient` whose fixed FRACTIONAL period (`zoom` px) drifted lines off the device-pixel raster → anti-aliased/doubled/blurry at fractional zoom (e.g. 4808%), crisp only at integer scales; switching to the snapped canvas makes every line a single crisp 1-physical-pixel stroke at ANY zoom + HiDPI. Each line is snapped INDEPENDENTLY (no accumulating drift) and stays within half a device pixel of its true scene pos `rulerOrigin + X·zoom` — the SAME mapping the rulers use, so the grid never visibly drifts from them; every 10th line (`scene % 10`, scene 0 / ±10) a hair stronger (graph-paper). Capability `designer-canvas-viewport` (MODIFIED zoom-max + ADDED pixel-grid requirement, incl. crisp-at-fractional-zoom). Tests: `pasteboard.test.ts` (threshold + device-pixel snapping at fractional zoom + HiDPI + ≤½-device-px ruler alignment + culling + major) + `pixel-grid.spec.ts` E2E (grid present at ≥1600%, absent at 100%, max reaches 6400%, 1px nudge moves 1 scene px). Fractional-zoom crispness checked manually (blur is visual).

## [x] D-121 — bundle font files in `.vcg` export (fix content-driven crawl-duration drift) ⟨priority: medium⟩ — merged (#298, `0ea0edf`), archived (`openspec/changes/archive/2026-07-13-bundle-fonts-in-vcg-export`): the Exporter resolves each `scene.fonts` entry's bytes into `pack()`'s existing `fonts` seam (`fonts/` dir + `kind: 'font'` assetIndex entry) and bakes a package-relative `@font-face` per bundled face into the package's `index.html`, so an unzipped `.vcg` renders the correct face under CEF with no external/`file://` request and a content-driven ticker measures real glyph widths → the crawl-derived hold duration matches the authoring machine. A face with no shippable bytes (`system`/licensed) is skipped and `vcg-ticker-fonts-not-bundled` is re-scoped to fire only for that font (no longer merely because a scene has a ticker). Single-file HTML export unchanged; no `@cg/vcg-format`, Runtime, or bridge change. New living spec: `openspec/specs/designer-font-export/`

**What:** Include the template's font files inside the `.vcg` package (today `.vcg` exports omit them — only single-file HTML inlines fonts). This makes `.vcg` portable AND fixes a correctness issue: a content-driven ticker measures text width to compute when the crawl completes one pass (which sets when the hold ends), so on a machine missing the font the crawl measures fallback glyphs → wrong width → wrong content-driven duration on air.
**Why:** A `.vcg` is meant to run anywhere, but a crawl's timing silently depends on fonts that aren't shipped — same class of "a playout-critical input is lost in export" gap as B-032's holdMs. The current state forces operators to the single-file HTML export to get correct crawl timing (the live `vcg-ticker-fonts-not-bundled` preflight warning says exactly that); bundling fonts in `.vcg` removes the footgun and the warning's reason to exist.
**Acceptance:**

- WHEN a template using non-system fonts is exported as `.vcg` THEN the font files are bundled in the package (the `@cg/vcg-format` packer already accepts a `fonts` byte map and writes a `fonts/` dir — the Exporter must supply the bytes) and the package CSS references them from within the package
- WHEN that `.vcg` runs on a machine WITHOUT those fonts installed THEN text renders with the correct font and a content-driven ticker's crawl measures the correct width → the content-driven hold duration matches the authoring machine
- WHEN the fonts are bundled THEN the `vcg-ticker-fonts-not-bundled` warning no longer fires (or downgrades to informational); it still fires for a font that genuinely can't be bundled
- WHEN exported and re-opened / run THEN the package round-trips and validates; single-file HTML export behavior is unchanged (it already inlines fonts)
- WHEN a font is a licensed/system font that can't be embedded THEN handle gracefully (skip + keep the warning for that font) — decide the policy in design.md

**Notes:** Export/packaging change — the Designer `.vcg` writer (`apps/designer/src/platform/Exporter.ts`, which already validates `font-no-path` and collects `fontDeps`) supplies the font bytes to the existing `@cg/vcg-format` `pack()` `fonts` seam; the loader/runtime side resolves the packaged `fonts/` paths (mirror how packaged image assets resolve, and how the single-file HTML inlines fonts). Mind package size (prefer woff2) and the licensed-font edge. Spec: `## ADDED`/`## MODIFIED` on the export capability (`.vcg` bundles fonts). Tests: an exporter test (a non-system-font template yields a `.vcg` containing the font bytes + CSS reference); a measurement test/fixture asserting crawl width/duration is font-correct without the system font; the warning-suppression case.

## [x] D-122 — snap dragging to integer scene pixels while the pixel grid is active ⟨priority: medium⟩ — merged (#264, `19eee69`), archived (`openspec/changes/archive/2026-07-08-add-pixel-snap-drag`): full pixel snap on drag + first-nudge-to-integer at grid zoom (direction-aware), Alt bypass, Snapping-preference master switch; Inspector values free and below-threshold unchanged. Owner-verified on the affected machine. Resize-handle snapping deferred (follow-up, noted in the change's `design.md`). ⭐ **Its 800 % THRESHOLD is superseded by [[B-180]] (2026-08-26)** — a drag/resize now QUANTISES ITS POINTER to a whole scene pixel at EVERY zoom, and resize snapping ships there too; the `Alt` bypass and free Inspector values are unchanged (see the supersession block below). ⚠ That wording is deliberately weaker than the "commits whole scene pixels" this line first carried — corrected 2026-08-27, exceptions enumerated in [[B-180]]

**What:** At pixel-grid zoom (zoom ≥ the 800% grid threshold), make drag placement land on INTEGER scene coordinates, and make the first arrow-nudge of a fractional coordinate land on the next integer in the nudge direction. Surfaced by the owner during B-042 verification (2026-07-07): dragging writes continuous FRACTIONAL scene X/Y, so at pixel-grid zoom a drag can park an element between two pixels — the selection border honestly shows it sitting between two grid lines. This is a separate product gap from B-042 (which is only about grid↔content ALIGNMENT at integer coords), so it is filed on its own.

**Today's behavior (recorded):** a drag writes continuous fractional coords (e.g. x=0.68); arrow nudges are RELATIVE ±1 moves that PRESERVE any fractional part (x=0.68 → right-arrow → x=1.68) — so once an element goes fractional it STAYS fractional until the value is retyped in the Inspector.

**Decision (owner, 2026-07-07 — decided, not pending): full snap at pixel-grid zoom.** At zoom ≥ the grid threshold: (i) dragging lands on integer scene coords; (ii) the FIRST nudge of a fractional coordinate moves it to the next integer in the nudge direction (x=0.68 → right → 1, left → 0), after which nudges step by whole pixels — accelerated nudge variants follow the same rule; (iii) holding **Alt** during a drag or nudge BYPASSES the snap (free sub-pixel placement / relative nudge). Values typed in the Inspector stay free either way. Below the grid threshold, today's behavior is unchanged.

### ⭐ SUPERSEDED IN PART by [[B-180]] (2026-08-26) — the THRESHOLD, not the rule

**What changed:** the sentence above — _"Below the grid threshold, today's behavior is unchanged"_ —
and the last acceptance bullet no longer describe shipped behaviour. A drag or resize now commits
whole scene pixels at **every** zoom — more precisely, the gesture QUANTISES ITS POINTER there, which
is not the same promise; the exceptions are enumerated in [[B-180]] (corrected 2026-08-27) — and
resize-handle snapping (deferred by this item) ships with it. Everything else this item decided is intact and re-asserted by [[B-180]]'s own tests: **`Alt` is
still the momentary bypass** — now the only way to place sub-pixel by drag — and **values typed in
the Inspector are still stored exactly as typed, at any zoom.**

**Why the scope was wrong, in one line:** this item gated on the pixel GRID because the grid is what
the author is aiming at, which is sound reasoning about intent and silent about arithmetic. Below the
threshold a drag committed `startPos + clientDelta / scale` — a division by an arbitrary zoom — so
every ordinary drag wrote a coordinate with a fractional tail the Inspector then rounded away. That
is [[B-180]]'s first named generator, and it blocked the Export over geometry the author could
neither see nor correct.

⚠ **The nudge is untouched.** [[B-180]] deliberately did NOT widen `pixelSnapActive`, because that
predicate also gates the arrow-nudge's first-snap and sits in an `else if` chain where it supersedes
smart-guide snapping entirely — widening it would have deleted guide snapping from the Designer with
every test still green. The new gate (`quantiseDragCommit`) runs AFTER the guides have had their say
and quantises only the axes a guide did not claim.

⚠ **This entry is amended in place; the archived change directory
(`openspec/changes/archive/2026-07-08-add-pixel-snap-drag`) is a dated record of what shipped on
2026-07-08 and is deliberately NOT rewritten.**

**Acceptance:**

- WHEN the zoom is ≥ the pixel-grid threshold and an element is dragged THEN its committed position is integer scene X/Y (the drag lands ON grid lines), unless Alt is held
- WHEN an element sits at a fractional coordinate (e.g. x=0.68) at grid zoom and an arrow nudge fires THEN the coordinate moves to the NEXT integer in the nudge direction (right → 1, left → 0), and subsequent nudges step by whole pixels; accelerated nudge variants obey the same first-snap rule
- WHEN Alt is held during a drag or nudge at grid zoom THEN the snap is bypassed (free sub-pixel drag / relative ±1 nudge preserving the fraction)
- WHEN a value is typed in the Inspector THEN it is stored as typed (fractional allowed), at any zoom
- ~~WHEN the zoom is below the grid threshold THEN drag and nudge behave exactly as today (no new snapping)~~ — **superseded by [[B-180]]:** below the threshold the NUDGE still behaves exactly as this bullet says, but a DRAG or RESIZE now quantises its pointer to a whole scene pixel there too

**Notes:** Queued, NOT scheduled — implementation is a later change, not part of B-042 (do not fold into `fix-pixel-grid-content-alignment`). Touch points when picked up: the drag-commit path and the arrow-nudge handler in the canvas feature (`CanvasOverlay`/group-move + the D-073 nudge), gated on `pixelGridVisible(zoom)`; Alt-bypass must not collide with existing Alt gestures; multi-select drags snap the anchor and preserve relative offsets (B-027 clamp still applies). Spec: extend the canvas-viewport (or a pointer-editing) capability with a snapping requirement mirroring the decision above.

## [x] D-123 — right-click anchor context menu on paths (Delete point) ⟨priority: medium⟩ — merged (#275, `c47e3bf`), archived (`openspec/changes/archive/2026-07-10-add-anchor-context-menu`): right-click an anchor in edit mode → accessible menu (focus-first, Arrow wrap, capture-owned Esc, wheel dismiss) whose Delete point reuses the keyboard-delete semantics (re-stitch; below-2 deletes the element; one undo). Owner-verified; per owner feedback the chrome was restyled onto the shared `ui/ContextMenu.css.ts` in B-058 (#280) and the menu now opens inside D-124's point-edit mode

**What:** Right-clicking an anchor square on a FINISHED path (cursor tool, `PathEditor` overlay) opens a small context menu at the pointer whose first item, **Delete point**, removes that anchor with the exact keyboard-delete semantics (re-stitch across the gap; below 2 anchors deletes the whole element; one undo entry). Owner decision (2026-07-08): a MENU rather than a bare direct-delete, so future point actions (Convert to corner/smooth, …) are one entry each — but ONLY Delete point ships now (no disabled placeholders).

**Why:** Deleting a point previously required knowing the keyboard path (activate the anchor, press Delete); a right-click menu is the discoverable, extensible pointer route.

**Acceptance:**

- WHEN the operator right-clicks an anchor square on a selected path THEN an accessible menu (menu/menuitem roles, focus moves in, Arrow/Enter/Esc work) opens at the pointer and no native browser menu shows
- WHEN Delete point is selected THEN that anchor is removed with the keyboard-delete semantics (re-stitch; below-2 → element deleted; one undo restores)
- WHEN the menu is open and the operator clicks elsewhere, scrolls, or presses Esc THEN it closes without acting — and the Esc does NOT also deselect the path or change the tool (B-037 Esc ownership)
- WHEN the pen tool is armed THEN nothing changes (the edit overlay isn't mounted; right-click there stays today's behavior)

**Notes:** Implemented in `PathEditor.tsx` (right-click wiring on the anchor rects ONLY — handles/segments untouched; `dragAnchor` now ignores non-primary buttons) + a minimal `AnchorContextMenu` in the canvas feature — no shared menu primitive exists (the timeline's `LayerContextMenu` is bespoke and mouse-only), so the new component follows that pattern (fixed backdrop + clamped `role="menu"`) and adds the keyboard support (focus-first, Arrow wrap, Esc via capture-phase stop — the same mechanism as PathEditor's Delete pre-empt). The deletion logic is the EXISTING `removeAnchor` — not duplicated. App-wide native-menu suppression (App.tsx) already covers the no-native-menu requirement; the anchor handler preventDefaults locally as defense in depth. Spec: `## MODIFIED` on `designer-path-element` ("A selected path is fully editable"). Tests: unit `apps/designer/tests/anchor-context-menu.test.ts` (wiring, below-2 branch, Esc ownership via a bubble-phase spy, wheel dismissal, Arrow focus); E2E `apps/designer/tests/e2e/anchor-context-menu.spec.ts` (menu → delete → re-stitch; undo restores; below-2 deletes the element; Esc keeps selection + tool). FOLLOW-UP: the menu chrome was restyled onto the shared `ui/ContextMenu.css.ts` in B-058 (owner feedback on this item's preview), and the menu now opens in D-124's point-edit mode.

## [x] D-124 — path point-edit MODE: single-click selects (box only), double-click edits; Ctrl-gated point insertion ⟨priority: medium⟩ — merged (#280, `b841ebe`), archived (`openspec/changes/archive/2026-07-10-fix-pen-edit-mode-and-bbox`): single click = box only, double-click = point edit (`editingPathId`, gizmo hidden), Esc/empty-click exits keeping selection; Ctrl/Cmd-gated segment insertion; segment right-click Add point / Add curve point (Issue D). Owner-verified with the whole expanded Prompt-11 set

**What (owner redesign, decided with Prompt 11):** unify paths with rect/ellipse — a single click selects a path and shows ONLY the selection box; the anchor/handle overlay (`PathEditor`) appears only after DOUBLE-clicking the shape ("point edit mode", state `editingPathId` — the `editingTextId` pattern), during which the transform gizmo hides (a dedicated mode, like inline text editing — also avoids the B-037 hijack class over the anchors). Esc OR a click on empty pasteboard exits back to plain selection (selection KEPT; the next Esc/empty click deselects as before); selecting anything else, another path's edit mode, a composition switch, or a tool switch clears the mode. Point INSERTION becomes intentional: the segment add-point affordance (copy cursor + hit surface) exists only while **Ctrl** (or Cmd on macOS) is held, and insertion (click = corner, drag = smooth — B-056/B-057 semantics) fires only then; without the modifier a segment click does nothing special.

**Esc precedence (spelled out in the change's `design.md`):** anchor-menu close (capture-owned) → editable/bind/text-edit owners → pen branch (drawing cancel / idle exit) → point-edit exit → deselect. Enforced structurally in the single CanvasOverlay dispatcher — no new window listeners.

**Acceptance:**

- WHEN a path is single-clicked with the select tool THEN it selects with the box only (no anchors/handles)
- WHEN a path is double-clicked THEN point-edit mode opens (anchors/handles; gizmo hidden) and all anchor interactions apply (drag anchor/handle, Ctrl-insert, right-click Delete point)
- WHEN Esc or an empty-pasteboard click happens in edit mode THEN the mode exits with the selection kept; the next Esc/empty click deselects
- WHEN Ctrl/Cmd is held in edit mode THEN segments show the add-point affordance and click/drag inserts a corner/smooth point; without it segment clicks are inert
- WHEN another element is selected, a composition or tool changes THEN the mode clears

**Notes:** Cross-references: B-058 (menu chrome), B-059 (visual bounds), B-060 (right-click draw-cancel), B-061 (rotated overlay), B-062 (size==visualBBox model + resize bake), B-063 (curved add affordance) — all same branch; supersedes the D-109/B-037-era "PathEditor mounts whenever a path is selected" behavior (spec text replaced per the spec-discipline rule). OWNER ADDITION (Issue D, 2026-07-10): right-clicking a SEGMENT (not an anchor) in edit mode opens the shared context menu with **Add point** (corner) and **Add curve point** (smooth, tangent-aligned mirrored handles sized chord/6), inserting at the nearest point on the real curve under the cursor via the same insert route; anchor right-click keeps Delete point; pen-draft right-click keeps the B-060 cancel. Spec: `## MODIFIED` on `designer-path-element`. Tests: unit `edit-mode-state.test.ts` (state transitions) + `anchor-context-menu.test.ts` (segment Add menu, corner + smooth); E2E `pen-edit-mode.spec.ts` (box-only vs dblclick, Esc/empty exits) + `pen-curve-edit.spec.ts` (Ctrl-gated insertion, plain click inert) + the pen specs updated to the `enterPathEdit` fixture flow.

> ⚠ **TOUCHED 2026-08-13 by `openspec/changes/timeline-drives-loop-and-media/` (D-135's session),
> without reopening this item.** Two things changed for a MARKER-LESS clip, both recorded in that
> change's `design.md` §4.5 / §4.6:
>
> 1. **The Inspector now offers "Add phase markers"** on a clip that has none, seeding
>    `introEnd` at the clip MIDPOINT (through the shared `lottieClipMidpoint`, the same helper the
>    canvas poster uses) and `outroStart` at `op` — deliberately degenerate, because nothing can
>    detect where a clip animates off. Until now the panel only EXPLAINED the absence. `VideoSections`
>    had shipped the same affordance with the same seeds since D-128; the Lottie section was the odd
>    one out.
> 2. **The runtime's marker-less `introEnd = op` fallback is UNCHANGED, deliberately**, under a rule
>    worth carrying: that fallback is a clip's MISSING DATA and nothing may infer intent from it. It
>    is the third time the project has met it — `lottieTiming` refuses to derive a settle from it,
>    D-125 Phase 1 refuses it for the poster frame — and the first two went the same way.
>
> 🔴 **And the "Which content closes the graphic?" checkbox was INERT for a Lottie/video row.** D-128
> extended the READ side without the WRITE side, so the box clicked and wrote nothing. Fixed in the
> same change: `drivesHold` now has one writer covering all five flag-carrying kinds, with the
> container recursion the shallow `updateElement` lacks.

## [x] D-125 — import After Effects → bodymovin (Lottie) animations as a lifecycle-aware element ⟨priority: medium⟩ — DONE:

shipped in phases (#335 + canvas fixes #337/#338/#339, #341, #345, #348, #352, #354, #357, #358; reconciled #364) and archived `openspec/changes/archive/2026-07-19-lottie-lifecycle-element/`. The CasparCG 2.3.x CEF hardware smoke — the pre-archive gate — was OWNER-VERIFIED on real hardware (2026-07-19). Remainders carried forward: image field overrides deferred (reason in the archived change), and [B-096](bugs-designer.md) (the Inspector's clip-total frame count ignores a nonzero `ip`)

**What:** Import a bodymovin/Lottie export (`.json`, ideally `.lottie`) as an OPAQUE, self-playing `lottie` element rendered by a bundled Lottie player. The Designer positions / scales / rotates / times it and places it on the timeline, but never edits it point-by-point and converts NO keyframes into native ones. The element carries a **phase mapping** — an intro-end and an outro-start frame in the ANIMATION's own frame space, plus an optional idle segment between them — read from the bodymovin `markers` array when the export has them, otherwise marked by hand in the Inspector. Those phases are then mapped onto the composition's shipped lifecycle (`outPoint` + optional `contentStart`, `LifecycleSchema`): on play the intro runs once and the element HOLDS (freeze, or loop the idle segment); it does NOT drive the content-driven hold by default; on `stop()`/`out()` it plays its OUTRO and the composition settles to CLEARED; `pause()`/`resume()` freeze/continue it in lockstep with the rest of the scene. The intended composition is the real use case: an AE-authored animated background / lower-third ("furniture") holds on air while a NATIVE ticker or sequence placed ON TOP carries the dynamic content and drives the content-driven hold — the existing D-107/D-112 model, unchanged.
**Why:** Broadcast furniture is authored in After Effects, and re-creating it natively is neither realistic nor desirable — we want to play it, not port it. The pieces are already half-present and inert: `LottieElementSchema` (`assetId`/`speed`/`loopMode`/`segment`/`fieldOverrides`), the `lottie` manifest asset kind, the `lottie-override` binding target, and `@cg/lottie-bridge` (a real `lottie-web` wrapper + a real import allowlist) all EXIST but nothing is wired — `scene-builder` renders a placeholder div, `lottie-override` is a no-op pinned by a test, and the Designer can neither import a Lottie asset nor create the element. The gap that actually matters is not "play a Lottie": it is LIFECYCLE. An opaque, self-playing animation only earns its place if it plugs into IN/HOLD/OUT — so a native ticker can hold the graphic on air over it, and the outro still fires on stop.
**Acceptance:**

- WHEN a bodymovin `.json` (or `.lottie`) is imported into the project assets THEN it validates through `@cg/lottie-bridge`'s allowlist (3D layers / expressions / effects / audio rejected with a readable reason), lands as a `lottie` asset, and a `lottie` element can be created and placed on the canvas
- WHEN a `lottie` element is selected THEN it can be positioned / scaled / rotated / opacity-animated and timed on the timeline like any other element, and the Inspector exposes speed, hold behavior and the phase mapping — but NOT the animation's internal keyframes (opaque by design)
- WHEN the imported JSON carries bodymovin `markers` THEN intro-end / outro-start (and an optional idle segment) are read from them; WHEN it does not THEN the operator marks them by hand in the Inspector against the animation's own frame space
- WHEN the composition plays THEN the Lottie plays its intro ONCE and then holds at the hold frame — freezing, or looping the mapped idle segment — instead of looping the whole animation
- WHEN a native ticker/sequence sits ON TOP of the Lottie in a `content-driven` composition THEN the ticker drives the hold (existing model) and the Lottie holds beneath it; the Lottie does NOT drive the hold by default (`drivesHold`-style opt-out) and can be opted IN
- WHEN the composition is stopped (`stop()`) or exited (`out()`) THEN the Lottie plays its OUTRO segment, the background outro does not close over it, and the composition settles to CLEARED with every driver halted — consistent with D-085 and D-105's content-first / background-last order
- WHEN the scene is paused and resumed THEN Lottie playback freezes and continues in lockstep with the rest of the scene (no drift against the `FrameDriver` playhead)
- WHEN a Lottie field override (text / color; image if cheap) is bound THEN it resolves through the EXISTING fields/bindings model and the `lottie-override` target stops being a no-op — a secondary path here, since the native overlay carries the dynamic content
- WHEN the same template is viewed in Designer preview, exported to `.vcg`, and exported to single-file HTML THEN all three render identically, and the single-file HTML runs under CasparCG's CEF from `file://` with the player JS bundled/inlined and ZERO external requests

**Notes:** **OUT OF SCOPE v1:** converting a Lottie into editable native paths/keyframes; editing the animation internals; AE expressions (already rejected by the importer's allowlist); mask / matte / trim-path fidelity guarantees beyond what the player itself renders (precedent: D-109 deferred "importing external SVG paths"). **Design decisions for `design.md`:** (a) phase mapping — bodymovin `markers` when present, else manual Inspector marking (recommended); note the shipped composition lifecycle is a single `outPoint` + optional `contentStart`, NOT the intro-end/outro-start pair D-020's prose implied, so the element's own phase frames are mapped ONTO the composition's phases rather than replacing them. (b) Hold behavior — freeze at the hold frame vs. loop a mapped idle segment; support both, default freeze. (c) Player choice — **recon done, `lottie-web`'s `lottie_light` build is the leading CANDIDATE**: `lottie-web` 5.13.0 scans CLEAN against all ten `CEF_BANNED_BUILTINS` needles, is ES5-era (its only `??` is inside a regex literal), needs NO WebAssembly, and its only `XMLHttpRequest` is the `path:` loader we never use (we pass `animationData` inline). The decisive property is that `lottie_light` contains **zero `eval(` / `new Function`** — eval-based code is the real on-hardware blocker under CasparCG's CEF from `file://`, not merely a CSP nicety (the single-file export's own `script-src 'unsafe-inline'` with NO `'unsafe-eval'` forbids it too, but the hardware is the reason). The full build carries the AE expression evaluator and therefore `eval`; the importer already rejects expressions, so dropping it costs nothing and the two decisions agree. `@lottiefiles/dotlottie-web` is the WRONG bet: its WASM core must be fetched and instantiated, which `file://` and `default-src 'none'` both forbid. Per the B-066 lesson this stays a CANDIDATE until a real smoke test on 2.3.x CEF **hardware** confirms it — modern Chrome proves nothing here. (d) Bundle cost — `bundle-runtime.mjs` runs `minify: false`, so a naive add ships ~390KB of player into EVERY export. That figure is the **unminified** size, before minify/gzip and before the inline pass that bakes the bundle (and the Lottie JSON asset) into the single-file HTML; the **post-inline HTML size** is the number that actually affects CEF boot from `file://`, so measure that, not the raw file. Decide between an unconditional bundle and a conditional second esbuild entry (there is no export size budget today). **The real gap:** the runtime has NO cascade hook telling an element "play your outro now" — `out()` blanket-fades every `[data-cg-content]` root for 400ms and `stop()` hard-hides it, and only then do the controllers play the BACKGROUND outro; the sole precedent for an element-owned exit is `SequenceDriver`'s D-116 `'exit'` phase, which resolves `whenComplete()` LATE. Expect to add an element-outro seam, and to join the duck-typed content-driver contract (`reset`/`start`/`pause`/`resume`/`stop`/`destroy`/`whenComplete`) plus the `data-cg-content` marker D-105's exit selects on. Touches schema + runtime + BOTH exporters ⇒ **RECON-FIRST, needs its own `design.md`.** Spec: new capability `designer-lottie-element` + `## MODIFIED Requirements` on `designer-playout-lifecycle` (the Lottie participates in IN/HOLD/OUT). Tests: marker→segment mapping in `@cg/lottie-bridge`; a `@cg/template-runtime` lifecycle test (intro → hold → ticker-driven hold → outro → CLEARED) on the injected `RuntimeClock`; exporter tests for `.vcg` (asset bytes packed) and single-file (JSON + player inlined, no external requests) plus the existing `cef-compat.test.ts` artifact scan, which already covers bundled dependencies and is the gate this change must pass; E2E import → place → preview → export.

## [ ] D-126 — Shared FONT library (device-level fonts in every project's font picker) ⟨priority: medium⟩

**What:** A **device-level shared FONT library**, mirroring D-040's shared IMAGE library. The operator
adds a font ONCE; it then appears in **every** project's font picker (the font-family combo), listed
alongside that project's own fonts. Today fonts are strictly **per-project**: they're imported through
the ProjectAssetsPanel font import into the per-project `AssetStore`, so the same channel font must be
re-imported into every project. A scene that uses a shared font REFERENCES it; at **export** the
resolved font bytes are **INLINED** (base64 / packaged) into the `.vcg` / single-file HTML **exactly
like a per-project font (D-121)** and like a shared image (D-040) — so the played file stays
self-contained under CasparCG's CEF on `file://`, with **no external / library reference at runtime**.
**Why:** a channel / brand font is reused across every project. Re-importing it per project is wasteful
and **drifts** (two projects end up with different bytes of "the" brand font). This is the same
rationale D-040 used for shared IMAGES, now applied to fonts. Pairs with **D-121** (fonts already
bundle correctly in export, so the inline path exists) and **P-001** (offline / air-gapped
inline-everything).
**Acceptance:**

- WHEN the operator adds a font to the shared font library THEN it is stored in a **shared
  `@cg/storage` namespace** (not in any project), persists across projects and sessions, and appears in
  **EVERY** project's font picker
- WHEN the operator removes a shared font THEN it leaves every project's picker; projects that already
  **EXPORTED** it are unaffected (its bytes were inlined at export); a still-open project that only
  **REFERENCES** it falls back gracefully — a clear missing-font warning / system fallback, **never a
  crash**
- WHEN a scene using a shared font is **PREVIEWED** THEN the preview resolves and renders that face
  (the font resolver tries the shared library AND the project fonts)
- WHEN a scene using a shared font is **EXPORTED** (`.vcg` or single-file HTML) THEN the face bytes are
  inlined / packaged exactly like a per-project font — self-contained, no network / `file://` access —
  and a content-driven crawl measures the correct width (consistent with D-121)
- WHEN the same shared font is used in TWO projects THEN each resolves and inlines it independently
  from the ONE shared source (no per-project re-import)
- WHEN a scene references a shared font id that no longer resolves at export THEN export reports it via
  the **existing preflight / validation path** (consistent with unresolved-asset handling), not a
  silent broken export

**Notes:** **Storage-first:** add a shared-FONT namespace + API to `@cg/storage` mirroring the
per-project font import / list / get / remove surface, project-independent; reuse the existing font
byte/blob handling and the **D-121 export-inline path** — do NOT invent a parallel encoding.
**CENTRAL refactor + the main risk:** the FONT resolver becomes **TWO-SOURCE** (shared library first,
then project) **everywhere fonts resolve** — the Designer font picker / preview AND **both** exporters
(`@cg/vcg-format` packaging + `ExporterSingleFile` base64 inlining) — mirroring D-040's two-source
IMAGE resolver. This MUST be covered by tests on **all three** paths (preview, `.vcg`, HTML); it is
where the change most easily breaks. Font import already exists per-project (ProjectAssetsPanel font
import → `AssetStore`) — reuse that ingestion, just targeting the shared namespace.
**OWNER DECISION (2026-11-02):** fonts live under the existing, unified **Shared Library** surface
alongside images; the add action offers Image and Font rather than creating a second library panel.
The storage namespaces and byte resolvers remain kind-specific so an image can never be consumed as a
font (or vice versa). **OUT OF SCOPE v1:**
cross-machine / central sync (no backend); font subsetting; variable-font axis UI beyond what the font
schema already supports; per-project overrides of a shared font. **RECON-FIRST, needs its own
`design.md`** — touches storage + schema/resolver + BOTH exporters. Spec: new capability
`designer-shared-font-library` (+ likely `## MODIFIED Requirements` on the font-export capability
`designer-font-export` from D-121). Builds on **D-040** (the shared-image pattern) and **D-121** (font
export).

## [x] D-127 — Rename the open project (double-click the name + File → "Rename Project…") ⟨priority: medium⟩ — merged (#311, `9be2aec`), archived (`openspec/changes/archive/2026-07-14-rename-open-project`): the centered TopToolbar project name becomes an inline text input on double-click (focused, current name selected) and File → "Rename Project…" activates the SAME edit (one affordance, two entry points, one `renaming` flag; disabled with no project). Commit on Enter or blur, cancel on Escape (no store write). The new `renameProject(name)` document-slice action writes the SCENE-ROOT `name` through the normal `set()` path — deliberately NOT `updateScene({ name })`, whose `docKeys` would route `name` to the ACTIVE COMPOSITION and rename that instead — so a rename with a composition open renames the project, as exactly ONE undo entry. Empty/whitespace-only is rejected (previous name kept). Display-name only: the D-088 file handle is untouched, so the on-disk file is NOT renamed (Save As remains the way to change the filename); the tab title follows for free off `scene?.name` and the document correctly goes dirty (`hashScene()` covers the root `name`)

**What:** Let the operator rename the OPEN project via two entry points that resolve to the **same**
inline-edit affordance on the TopToolbar project name: (1) **double-click** the centered project name
in the TopToolbar → it becomes an editable inline text input (focused, current name selected); (2) a
**File menu → "Rename Project…"** entry that triggers the exact same inline edit (focus + select).
Commit on **Enter or blur**, cancel on **Escape** (restores the previous name). The commit writes
`scene.name` through the existing scene-update path as **ONE** undo step. **DECISION (owner):** rename
changes ONLY the internal display name (`scene.name`) — it does **NOT** rename the on-disk file (the
D-088 `FileSystemFileHandle` is untouched); the operator can **Save As** separately for a different
filename.
**Why:** the project name is visible but not editable after creation, so a mistaken or default name
(e.g. typed into New Project) is stuck for the life of the project. Renaming an open document is a
basic editor affordance (Figma, VS Code) that the Designer is simply missing.
**Acceptance:**

- WHEN the operator double-clicks the project name in the TopToolbar THEN it becomes an editable
  inline input, focused with the current name selected
- WHEN the operator picks **File → "Rename Project…"** THEN the same inline edit on the TopToolbar name
  is activated (focus + select) — behavior identical to the double-click path (one affordance, two
  entry points); the entry is disabled when no project is open
- WHEN the operator confirms with **Enter** or by **blurring** THEN `scene.name` is updated via the
  normal scene-update path as **one** undo entry, and both the TopToolbar name and the browser tab
  title reflect the new name
- WHEN the operator presses **Escape** THEN the edit is cancelled and the previous name is restored —
  no change, no undo entry
- WHEN the name is changed THEN the document becomes **dirty** (the content hash includes `scene.name`)
  so SAVE enables and the tab shows the unsaved marker (`* <name>`); the on-disk **FILE is NOT renamed**
- WHEN the operator enters an **empty / whitespace-only** name THEN it is rejected (the previous name is
  kept, no undo entry) rather than saving a blank project name
- WHEN the project is previewed / exported THEN nothing about rendering changes — `scene.name` is
  display metadata only (no export / runtime impact)

**Notes:** **UI-only, export-neutral — NO schema change** (`scene.name` already exists), NO runtime /
exporter change. **Recon (done):** (a) the name renders in
`apps/designer/src/renderer/features/shell/TopToolbar.tsx` as the `s.projectName` span inside
`s.centerCluster` (`data-testid="project-name"`, `title={scene.name}`), with SAVE adjacent — the D-095 /
D-086 chrome relocation; the File dropdown right there is the `FileMenuItem` list (New / Open · Save /
Save As · Close project) whose actions run through `runFileAction` / `runFileSwitch`. (b) The tab title
is `App.tsx`'s `document.title` effect (`* <name>` dirty / `<name>` clean / `cg Designer` when nothing
is open), keyed off `scene?.name` — so it follows a rename for free. (c) The dirty hash is
`state/scene-hash.ts` `hashScene()`, which canonically hashes the WHOLE scene minus `metadata.updatedAt`
— top-level `scene.name` **IS** in the hashed model, so a rename correctly marks the doc dirty
(confirmed). (d) Undo is automatic in `state/store-core.ts` `set()`: any write of a NEW scene object
pushes the prior one onto the undo stack, time-coalesced (`COALESCE_MS = 300`) — so hold the in-progress
text in LOCAL component state and call the store **once** on commit; a per-keystroke write would
otherwise risk multiple undo entries for one rename. **⚠️ THE TRAP — `updateScene({ name })` does NOT
rename the project when a composition is active:** in `state/slices/document.ts` `updateScene()`,
`'name'` is one of the **`docKeys`**, so with `activeCompositionId !== null` the patch is routed to the
ACTIVE COMPOSITION and renames _that_, not the scene root. The rename must therefore target the scene
**ROOT** name unconditionally — add a small root-targeted action (e.g. `renameProject(name)` /
`setProjectName`) on the document slice rather than calling `updateScene({ name })` naively, and do NOT
introduce a parallel name model. Reuse the existing `Control`/`Button` primitives + `Icon` for any new
control (no raw `<input>` styling ad-hoc — follow the design-system rule), and match Escape/Enter on the
layout-stable `e.key` (allowed for `Enter`/`Escape`). Capabilities: **`designer-shell`** (TopToolbar +
File menu) — confirm at change time; possibly `## MODIFIED Requirements` on
`designer-project-persistence` for the dirty / tab-title interaction. Tests: store test for the
root-vs-composition routing + single undo entry; **E2E** for both entry points (double-click and File →
Rename Project…), Enter/blur commit, Escape restore, empty-name rejection, and the dirty marker.
Verification is the **Designer preview** (no CasparCG). Sequence: independent of the Shared-Library
relocation (**D-066**) and of the big features (**D-125** / **D-126**).

## [x] D-128 — import a video clip as a lifecycle-aware element (in-app WebM/VP9 conversion, import-time crop) ⟨priority: high⟩ — DONE, archived 2026-07-27 (`openspec/changes/archive/2026-07-27-video-import-element/`). All six phases landed; Phase 6's owner-run CasparCG 2.3.x CEF hardware smoke closed 2026-07-27 (see that change's `design.md` → "Phase 6 — FINAL verdict"). Two of Phase 6's nine cases did NOT run and were not claimed as passing: §3.9's CG ADD latency timing is closed by owner decision (real assets convert to ~10 MB, far under the 33–40 MB range where the 40 MiB threshold would matter, so the number is moot in practice), and §3.5/§3.5b pause/resume was DECOUPLED — `@cg/runtime` has no pause/resume affordance, so the case has no trigger; it is tracked independently as [R-027](./runtime.md) and does NOT reopen this item.

**What:** Import a video clip — including the client's legacy `rawvideo`/BGRA AVI archive —
optionally CROP it in the import modal, convert it IN-APP to WebM/VP9 with alpha preserved, and
expose it as an OPAQUE, self-playing `video` element the Designer positions / scales / rotates /
times but never edits frame-by-frame.
**Why:** the client's broadcast furniture archive is video (legacy AVI, `rawvideo` + BGRA — REAL
alpha, not baked-black). Today it cannot enter a template at all. Like the D-125 Lottie, the point
is not "play a video" — it is LIFECYCLE: the clip must plug into IN / HOLD / OUT so a native ticker
on top can hold the graphic on air over it and the outro still fires on stop.
**Acceptance:**

- WHEN the operator imports a video file (any ffmpeg-decodable container/codec, including the
  legacy `rawvideo`/BGRA AVI archive) THEN it is converted IN-APP to WebM/VP9 with its alpha
  channel preserved, stored as a `video` asset, and a `video` element can be created from it and
  placed on the canvas
- WHEN importing, the operator can mark a crop region (position + width/height) on a source
  preview in the import modal THEN the conversion bakes exactly that region (ffmpeg `crop`) into
  the stored WebM, so preview and both exports carry the cropped clip; WHEN no crop is marked THEN
  the full frame converts as before
- WHEN the source is multi-GB THEN the conversion does not load it whole into memory (WORKERFS
  lazy mount), the operator sees progress, and the conversion can be cancelled
- WHEN the source carries an audio track THEN it is DROPPED at conversion (v1 is muted-only), so
  the element is silent under every path — preview, `.vcg`, single-file HTML
- WHEN a `video` element is selected THEN it can be positioned / scaled / rotated /
  opacity-animated and timed on the timeline like any other element, and the Inspector exposes
  hold behavior, the phase marks and hold-driving — but NOT the clip's internal content (opaque by
  design)
- WHEN the composition plays THEN the clip plays from its start and, on reaching the hold point,
  HOLDS by LOOPING (the default) rather than ending on a frozen last frame; `freeze` is the opt-in
  alternative
- WHEN a native ticker/sequence sits ON TOP of a video in a `content-driven` composition THEN the
  ticker drives the hold and the video holds beneath it; the video does NOT drive the hold by
  default and can be opted IN
- WHEN the composition is stopped (`stop()`) or exited (`out()`) THEN a video with a marked outro
  plays that outro through the EXISTING D-125 element-outro seam and the composition settles to
  CLEARED, content-first / background-last; a video with no marked outro is carried by the
  existing content exit unchanged
- WHEN the scene is paused and resumed THEN video playback freezes and continues in lockstep with
  the rest of the scene, with no drift against the `FrameDriver` playhead
- WHEN the same template is viewed in Designer preview, exported to `.vcg`, and exported to
  single-file HTML THEN all three render identically, and the single-file HTML runs under
  CasparCG's CEF from `file://` with the video bytes carried inline and ZERO external requests
- WHEN an export would exceed the single-file size threshold THEN the EXISTING preflight / issues
  path reports it before export, rather than producing a file CEF cannot boot
- WHEN the Designer starts THEN the converter's wasm payload is NOT loaded (lazy on first import)
  and NO network request is ever made for it — offline / air-gapped, consistent with P-001

**Notes:** Decisions already taken by the owner (do not re-open): (a) Designer track first. (b)
the ffmpeg.wasm converter ships IN-APP from day one — importing a pre-converted WebM is not the
product. (c) v1 is muted-only. (d) HOLD defaults to `loop` — the INVERSE of the Lottie's `freeze`
default, because video furniture is authored as a loop. (e) cropping is OPT-IN, marked in the
import modal, and BAKED at conversion — never a playback-time crop — so the stored canonical form
stays the single truth; the Lottie counterpart is render-time and filed separately (D-129).
Decisions taken in this filing: (f) a NEW `video` element type / `VideoElementSchema`.
`VideoPlaceholderElementSchema` is FROZEN for this feature and must NOT be repurposed — it is the
Live Source element (a live/on-air feed; user-facing name "Live Source", schema type stays
`video-placeholder`), a different feature (see D-137 in this same batch). (g) conversion
happens at IMPORT, producing ONE canonical stored form, so preview and both exporters render
identical bytes. (h) audio is STRIPPED at conversion (`-an`), not merely muted at playback. (i)
`phases` (`introEnd` / `outroStart` / optional `idle`) is OPTIONAL and MANUAL — video has no
bodymovin `markers` equivalent. Absent `phases` ⇒ the whole clip is the intro, the hold loops the
whole clip, and there is no outro. (j) `drivesHold` carries the Lottie's inverse default:
absent/`false` ⇒ does NOT drive. (k) the ffmpeg.wasm core is SINGLE-THREADED and VENDORED into the
workspace — no CDN fetch, no COOP/COEP requirement (the Designer is a static-file SPA with no
control over response headers, and P-001 forbids the network fetch anyway); conversion is a
one-time import-side cost, so single-threaded slowness is acceptable. OPEN — to be settled by the
spike and by hardware, NOT now: whether CEF ~71 renders VP9 + alpha (`yuva420p`) correctly —
VP8 + alpha (`-auto-alt-ref 0`) is the documented fallback if it does not; per B-066, modern
Chrome proves NOTHING here. The single-file size threshold value and whether it warns or blocks.
Where the vendored wasm binary lives w.r.t. git (size / LFS / `.gitattributes`). Creation entry
point: also reachable through the unified Source selector (D-140); the import/conversion
flow is identical from either entry. **RECON-FIRST,
needs its own `design.md`** — schema + Designer UI + `@cg/template-runtime` + BOTH exporters.

## [ ] D-129 — crop an imported Lottie (render-time viewport crop) ⟨priority: medium⟩

**What:** A crop rect stored on the `lottie` element, rendered as a clipped viewport with the
animation offset inside it — settable at import or later from the Inspector.
**Why:** an AE author sometimes exports uncropped (a logo in the corner of a full frame). Video
gets a baked crop at conversion (baked at conversion per D-128's import-crop acceptance); a Lottie
cannot be re-encoded, so its crop is RENDER-TIME.
**Acceptance:**

- WHEN importing (or later, from the Inspector) the operator sets a crop rect on a Lottie THEN the
  canvas, preview, `.vcg`, and single-file HTML all render only that region, identically
- WHEN no crop is set THEN behavior is byte-identical to today (optional + additive, no
  schema-version bump)
- WHEN the element is transformed (scale/rotate) THEN the crop tracks the element

**Notes:** pair with D-128's import-crop modal so the two crop UIs feel like ONE feature; the
mechanism differs (D-128 BAKES at conversion, this is RENDER-TIME clipping) — say so in the UI
copy where it matters. Additive `LottieElementSchema` field; render in `@cg/template-runtime` so
all three paths agree.

## [ ] D-130 — Persian/Arabic-Indic digit input in numeric fields ⟨priority: medium⟩

**What:** Normalize Persian (۰–۹) and Arabic-Indic (٠–٩) digits — and the Persian decimal
separator (٫) — to Latin on input in every numeric field, so a Persian keyboard layout can type
values directly.
**Why:** with a Persian keyboard layout, typing digits into the Inspector's/timeline's numeric
fields produces ۰–۹ / ٠–٩ and ٫, which the fields reject.
**Acceptance:**

- WHEN Persian or Arabic-Indic digits (or ٫) are typed or pasted into any numeric input THEN they
  are normalized to Latin on input and the value commits normally
- WHEN a text field receives them THEN it stores them verbatim (text is untouched — this is
  numeric-field normalization only)
- WHEN normalization applies THEN the field DISPLAYS Latin digits

**Notes:** one shared normalization helper at the numeric-input primitive level, not per-field
patches; respect the design-system input primitives (`apps/designer/src/renderer/ui/`).

⭐ **SPLIT 2026-09-27 by `openspec/changes/archive/2026-09-27-template-value-digits/` (`PERSIAN-DIGITS-01`).** The
owner's rule for TEMPLATE VALUES supersedes this item's "DISPLAYS Latin digits" for them: a number
field's default ("Value"), the preview form's number field, a repeater's number columns and a list
item's dwell now keep the author's digits AS TYPED and read them through `@cg/text-shaping`'s one
reader (measured before: each was a native `type="number"` box, and `۱۲` stored `0`). That half is
DONE there. **This item stays queued for the Designer's CHROME numbers** — position, size,
rotation, keyframe values, the timeline's fields — which still drop Persian digits, and for which
the owner has not asked for as-typed display (`PERSIAN-DIGITS-01` §1 E: chrome numbers stay as
they are). Build it on the same reader, not a second digit map.

⭐ **AMENDED 2026-09-27 by `openspec/changes/archive/2026-09-29-text-digits/` (`TEXT-DIGITS-01`, archived 2026-09-29) — template
values only.** What is edited now looks like what goes on air: a field's Value box, the preview form,
list and sequence items, the ticker separator and the canvas's double-click edit write each digit in
the element's or field's Digits choice as it is typed, the caret kept; "as typed" is now Keyboard,
which follows the keyboard language. This item's "a text field stores them verbatim" holds only for
Keyboard with a paste or an unknown language. The chrome numbers above are still unchanged.

## [ ] D-131 — sequence transitions: easing + inter-item delay ⟨priority: medium⟩

**What:** Add transition easing (at least linear / ease-in / ease-out / ease-in-out) and a
configurable inter-item delay to the sequence element's decomposed transition model.
**Why:** the decomposed transition (edges/timing/duration — `transitionIn` / `transitionOut` /
`transitionTiming` / `transitionMs`) has no easing and no gap control; the client needs
easeIn/easeOut-style motion and a configurable pause between items.
**Acceptance:**

- WHEN the operator picks a transition easing (at least linear / ease-in / ease-out / ease-in-out)
  THEN both the in and out motions use it in preview and on air identically
- WHEN an inter-item delay is set THEN after item N's exit completes, item N+1's entry begins
  after that delay, under both `simultaneous` and `sequential` timing (define the interaction with
  `simultaneous` in design — likely delay forces sequential; record the decision)
- WHEN neither is set THEN behavior is exactly today's (defaults preserve current motion;
  additive, no schema-version bump)

**Notes:** schema fields on `SequenceElementSchema` (e.g. `transitionEasing`, `interItemDelayMs`)
— exact names at implementation.

## [ ] D-132 — composition start delay (global animation delay) ⟨priority: low-medium⟩

— owner decision 2026-10-14 (DESIGNER-DECISIONS Q11): **(a)** — a timeline "shift everything later by N frames" command, as one undo step. Nothing new goes on air.

**What:** A per-composition start delay: on play, the whole timeline (all element in-animations)
begins after the delay.
**Why:** delaying the whole animation currently means dragging every layer right — tedious and
error-prone.
**Acceptance:**

- WHEN a per-composition start delay is set THEN on play the whole timeline (all element
  in-animations) begins after that delay, identically in preview and both exports
- WHEN the delay is 0/absent THEN nothing changes
- WHEN lifecycle timings exist (auto-out, content-driven, outPoint) THEN the delay's interaction
  with them is defined in design.md and covered by tests, never implicit

**Notes:** additive schema field, default absent.

## [x] D-133 — loop range visualization ON the timeline, and an UNCONDITIONALLY authorable loop range (Cinegy-style) ⟨priority: high — client-required⟩ — **BUILT 2026-08-14** in `openspec/changes/timeline-drives-loop-and-media/` (with [[D-135]] as ONE change; all four owner decisions ANSWERED 2026-08-12, `tasks.md` §1–§3 now all `[x]`) — archived 2026-10-04 (`openspec/changes/archive/2026-10-04-timeline-drives-loop-and-media/`); status corrected by DESIGNER-TRIAGE-01

> **✅ BUILT (2026-08-14) — all three sections.** Authoring (the `hasContent` half of the "Pin
> content start" gate removed, so a shapes-only scene with an out-point can author the range),
> playback (`PlayoutController.startHoldLoop` renders a content-driven hold as a repeating
> `[contentStart → outPoint]`, with the seam invariant asserted on the MECHANISM), and timeline
> rendering (full-height indicator lines + the range band, present by default from the EFFECTIVE
> content start). The three loops are named apart — **Preview loop** / **Loop cycle** / **Hold
> loop** — recorded as a decision in `design.md` §3.4. Stays `[~]` pending the owner's archive
> confirmation; nothing else in the change is outstanding.

> **Owner decisions (`design.md` §9), answered 2026-08-12 — the two that bind this item:**
> **§9.1 — the loop range under a `timed` hold is INERT**, exactly as this item's acceptance says,
> **and the surface must state that it is inert and what would make it active** (an inert control
> with no explanation is what raised the question). **§9.2 — only the `hasContent` half of the gate
> is removed; `lifecycle !== undefined` stays.** The shipped "Add out point" button IS the path to
> an out-point, and authoring a loop range never creates one as a side effect — creating one moves
> the composition out of `static`, which changes what it does on air at stop time.
>
> ⚠ **A motivation that was proposed for this item and is FALSE — recorded so it is not
> re-derived.** An operator report ("a Lottie's visible duration equals `holdMs`") was read as
> motivating task §1, on the reasoning that pinning `contentStart` earlier would start the clip
> before the out-point and lengthen its screen time. **`lifecycle.contentStart` has no effect
> whatsoever on a Lottie**, verified three ways in the tree (`startOwnContent` starts tickers /
> clocks / sequences only; the content-start visibility gate collects those same three kinds only;
> and the play path starts every Lottie at PLAY, with a comment saying exactly that). Task §1 is
> worth building on its own merits — it is NOT worth building for this reason, and the real cause of
> that report is recorded in `design.md` §4.5.
>
> ⚠ **Consequence:** because the loop range is offered only where an out-point exists, what
> discharges this item's "the conditional affordance is at most a shortcut, never the only path" is
> `tasks.md` §3 — the loop range being **present by default** for a composition that loops or holds.
> §3 is part of this item's acceptance, not decoration.
>
> 🔴 **A recorded fact under this item was FALSE and is withdrawn:** the design claimed removing the
> gate would also fix a discrepancy, because `hasContentElement` supposedly counted "no Lottie, no
> video". It counts opted-in media exactly as the canonical predicate does. The genuine divergence
> is `drivesHold` on ticker/sequence/countdown clock and D-112 `holdOverrides`, and this change
> removes it at "Pin content start" ONLY — the Hold-source select and the `ContentHoldChecklist`
> keep it, deliberately (`design.md` §8 risk 5). No item number is minted for that residual here.

**What:** Show a composition's loop/hold range directly on the timeline — start/end markers
present by default when the composition repeats/holds — with the playhead wrapping at the loop
end. **And make the loop range authorable UNCONDITIONALLY**: the main scene offers a loop option
ALWAYS, with no content-driven element required to bring the affordance into existence.
**Why:** today the loop/hold behavior is only observable in the preview; Cinegy shows a loop range
directly on the timeline, which is friendlier. **And the authoring path is gated today**: an out
point exists only via the "Add out point" button, and the loop range only becomes definable once a
content-driven element (ticker / sequence / clock in countdown mode) is present — that is when the
"Pin content start" button appears at all (`PlayoutSection.tsx:779`, gated on
`lifecycle !== undefined && hasContent`, where `hasContent` is `hasContentElement(scene)`,
`scene.ts:45`). In the Cinegy model the main page can carry a loop range from the start; an
operator should not have to add a ticker to discover that loops exist.
**Acceptance** (from the owner's description — map to our lifecycle model in design):

- WHEN a composition repeats/holds (e.g. content-driven with a repeating driver) THEN the timeline
  shows the loop range with start/end markers, present BY DEFAULT rather than hand-added
- WHEN timeline playback reaches the loop end THEN the playhead wraps back to the loop start
- WHEN the repeat is finite (e.g. 2) THEN it wraps that many times and then proceeds to the true
  end; WHEN infinite THEN it wraps indefinitely
- WHEN markers render THEN the start/end indicator lines extend the FULL timeline height
- WHEN the MAIN scene contains NO content-driven element THEN the loop option is STILL offered —
  the loop range is authorable with nothing but shapes on the scene, and the conditional
  "Pin content start" affordance is at most a shortcut to it, never the only path to it
- 🔴 WHEN the hold is content-driven and a driver is ticked (e.g. a ticker set to repeat 3×) and
  playback reaches the loop end THEN the playhead wraps to the loop start **and the driver's
  content DOES NOT RESET** — the ticker text keeps flowing ACROSS the seam, unbroken
- WHEN that driver has completed its N repeats THEN playback passes the loop end WITHOUT wrapping
  and the out phase of the other elements runs
- WHEN the hold is NOT content-driven THEN an authored loop range has NO playback effect —
  authoring it is allowed, it is simply INERT

**Notes:** the mapping of "loop" onto our shipped lifecycle (`outPoint` + optional `contentStart`,
content-driven repeat) is the core design decision — record it in the change's design.md when
implemented, do not invent a new lifecycle mode casually. **RECON-FIRST.**

**The seam semantics are the core of this item**, not a detail of it: "wrap the playhead, continue
the content" is a different machine from "wrap the playhead, restart the content", and every
existing loop affordance in the codebase should be read against that distinction before any of it
is reused. A design that restarts the driver at the seam does not satisfy this item even if the
playhead behaviour matches.

**No backward compatibility is owed to today's conditional-authoring UI.** Nothing has been
delivered to the client, so the compatibility floor has not been set (see [[P-031]]'s policy in
[platform.md](platform.md)) — the gated affordance may be replaced outright rather than kept
beside the unconditional one.

## [x] D-134 — clock: custom UTC offset ⟨priority: low⟩ — ARCHIVED 2026-10-26 (`openspec/changes/archive/2026-10-25-clock-custom-utc-offset/`; Linux `gate:e2e` run 40237770720)

**What:** A "Custom offset" mode on the wall clock: the operator enters a UTC offset (±HH:MM) and
the clock renders that offset's time.
**Why:** D-084's IANA `timezone` list doesn't cover "designer just wants +03:30".
**Acceptance:**

- WHEN the operator picks "Custom offset" and enters a UTC offset (±HH:MM) THEN the wall clock
  renders that offset's time in preview and on air
- WHEN the operator edits the offset THEN a fixed mask accepts only a possible `±HH:MM`; letters,
  missing signs, invalid minutes and values beyond `±14:00` never enter the control
- WHEN the author chooses a wall-time source THEN the Inspector offers only `Local` and
  `Custom offset`; legacy IANA values remain readable by the schema/runtime but are not authorable

**Notes:** additive field alongside the legacy `timezone` (`ClockElementSchema`);
countdown/countup ignore both.

## [x] D-135 — SCRUBBING **and PLAYING** the timeline drive Lottie AND video frames on the canvas ⟨priority: high — client-required⟩ — DESIGN authored: `openspec/changes/timeline-drives-loop-and-media/` (with [[D-133]] as ONE change; §5 answers play-and-re-anchor vs position-by-`currentTime`; **all FIVE §9 decisions ANSWERED** — §9.1–§9.4 on 2026-08-12, §9.5 on 2026-08-13: (a), position everywhere — **BOTH halves are BUILT**; [[D-133]]'s §1–§3 are now built too, so the item stays `[~]` only pending the owner's archive confirmation) · ARCHIVED 2026-10-04 (`openspec/changes/archive/2026-10-04-timeline-drives-loop-and-media/`, `RELEASE-0110-01` §0.3)

> **Owner decisions (`design.md` §9), answered 2026-08-12 — the two that bind this item:**
> **§9.4 — EVERY Lottie and EVERY video follows the playhead, regardless of `drivesHold`.** The
> flags are orthogonal: `drivesHold` answers "does this gate the HOLD", not "does the canvas show
> this element's frame" — and the spec now says so out loud, because media's inverse default
> (`=== true`, an opt-in) is load-bearing elsewhere. **§9.3 — backward play and bounce position the
> element exactly as forward play does; no direction special case.**
>
> 🔴 **§9.3's PREMISE was false, and the reason outlives the number.** MEASURED 2026-08-12 (Chrome
> 151, one 1920×1080 VP8+alpha element, 1 s GOP, 200 ticks at 25 fps): backward **10.6** distinct
> frames/s against forward **10.2** — backward is 4 % FASTER, i.e. equal within noise. Under
> position-by-`currentTime` every tick is a random seek decoding from the nearest preceding
> keyframe, so **direction does not enter the computation at all**. "Backward is the worst case for
> inter-frame codecs" is true of PLAYBACK and false of POSITIONING. Two further corrections came
> with it: this project's converter emits a **fixed 1-second GOP** (`-g 25 -keyint_min 25`), so the
> design's "~5 s keyframe interval" premise was stale by 5×; and **`fastSeek()` does not exist on
> this engine**, so that recommendation is deleted rather than hedged.
>
> ✅ **The LOTTIE half is BUILT and CI-verified.** `tick(frame)` positions every Lottie at the
> playhead; scrub and PLAY are the same call by construction; **every frame maps, including the
> composition's in-point.** Linux `e2e` for the WHOLE item (both halves) is DISCHARGED for
> `710f0ab0` — <https://github.com/yasermostafaee/cg/actions/runs/31683317925> (`success`, and
> the `E2E (Playwright)` job RAN); this supersedes the runs for `d43a9adb`, `f9a35507`,
> `0d2d0c3b`, `f492939d` and `6e620f70`, each of which verified a tree that has since been
> replaced.
> The in-point clause
> took three attempts and is worth reading in `design.md` §4.3: an interim revision rested the
> in-point on D-125's poster frame (to keep a build-on clip from opening blank on the design
> surface), and the result — observed on the real canvas — was that the in-point became the ONE
> frame that did not show the clip, while every other frame animated correctly. The poster is now a
> pre-tick transient; the operator reaches the settled look by moving the playhead.
>
> 🔴 **A second canvas defect, fixed 2026-08-13 (`design.md` §4.4):** a Lottie with **no outro
> marker** vanished from the out-point onward. `outroStart` falls back to `op`, so every frame at or
> past the out-point asked for the OUT phase of a clip that has none and clamped to `op` — the frame
> a furniture clip has animated OFF to. A degenerate outro now takes the INTRO mapping and holds its
> settled frame, which is what the runtime does on air.
>
> ⚠ **AND A FINDING THAT IS BIGGER THAN THAT BUG — `design.md` §4.5, no item minted, yours to
> weigh.** A **marker-less** Lottie goes blank at the end of its own playthrough on EVERY surface,
> not just the canvas: `introEnd` also falls back to `op`, so the freeze-hold frame IS the clip's
> blank last frame. Measured on the real runtime (out-point 60, `holdMs` **5000**, clip length 2000
> ms): the clip paints from PLAY, reaches `op` at 2000 ms, and stays blank for the remaining 3 s.
> **`holdMs` bounds nothing here** — the clip's own length does. The operator has no reachable
> control: `StyleSection` offers editable phase inputs only when `phases.source === 'manual'`, and a
> clip with no phases at all gets the hint _"No phase markers — plays once then freezes"_ and no
> control. §4.5 records two directions; offering MANUAL phases for a marker-less clip is the
> recommended one, because the other changes what goes on air for every existing clip.
>
> ✅ **§9.5 ANSWERED (2026-08-13): (a) — position everywhere; the forward-1× HYBRID is
> REJECTED.** ONE mechanism for all four transport modes — no hand-off at mode boundaries, no
> second path on a surface that reparents nodes (B-137's shape, the risk the question itself
> named); the ~10 fps cost was already the stated §5.2–§5.3 contract; follow mode parks a
> backdrop video at `H` for most judging time; the hybrid stays recoverable (the driver
> machinery ships). Both candidates are kept in `design.md` §9.5 as the record of why.
>
> ✅ **The VIDEO half is BUILT (2026-08-13, session U).** `tick(frame)` positions every
> `<video>` by `currentTime`, PAUSED, through `VideoDriver.positionAt` — resolving the clip
> time through `expectedClipMs`, the SAME function the driver's clock reconciles against on
> air (the singularity is spy-asserted). A tick that finds a seek in flight SKIPS (nearest
> decodable frame — the specified contract); the node resolves through `live()` on every
> access; a follow-source clip's derived window composes for free; and the CONSISTENCY DEBT
> is paid — the canvas `<video>` no longer rests on its mid-clip poster: the poster routine
> stays as the load path + seek-fragile recovery, painting only a pre-tick transient, and
> the canvas at rest shows the playhead's frame exactly as the Lottie does.
>
> ✅ **B-378 / D-187 clarification (2026-11-02; Freeze rule superseded 2026-11-03; transport
> ownership superseded by D-199 on 2026-11-07):** D-175 gave the Canvas a real composition
> lifecycle; D-199 later placed that lifecycle behind the explicit **Rehearse** switch and
> restored ordinary forward Play to the linear authoring playhead. Consequently, manual timeline scrub and
> lifecycle Hold are no longer one policy: dragging the index bar walks the authored media Middle
> once, while the composition's Freeze/Loop choice applies only after the running lifecycle enters
> Hold. Freeze has no selected per-media picture: D-186 now derives every held picture from
> composition Out point. The separation still prevents lifecycle Hold from replacing post-Intro
> frames during manual authoring.
> ⚠ **One §5.3 claim remains UNMEASURED: two or more simultaneous video elements.** The
> ~10 distinct fps figure was measured on ONE 1080p VP8+alpha element (1 s GOP, Chrome 151,
> 25 fps); the multi-element clause in `design.md` §5.3 is qualitative — treat the number as
> a floor for one element, not a promise for two.

**What:** The canvas follows the playhead for both frame-mapped element kinds, under BOTH ways the
playhead moves. **(a) Scrub:** while scrubbing, each Lottie element on the canvas shows the exact
frame under the playhead (through its phase mapping where set), and the same for video elements.
**(b) Play:** pressing PLAY on the timeline renders video and Lottie MOTION on the canvas, live —
through the same frame↔time mapping the scrub half uses.
**Why:** the canvas currently shows lifecycle-driven playback only in preview; Cinegy shows the
animation both while scrubbing and while playing. Both Lottie and video have a deterministic
frame↔time mapping, so the canvas can render the exact frame under the playhead. **Today's Play
animates only keyframed properties** — video and Lottie motion is visible only in the preview,
so the canvas silently misrepresents the composition during the one operation the operator uses
to judge it. Cinegy parity is the client's stated expectation.
**Acceptance:**

- WHEN the operator scrubs THEN each Lottie element on canvas shows the frame corresponding to the
  playhead (through its phase mapping where set)
- WHEN a video element exists THEN the same holds for it
- WHEN the operator presses PLAY on the timeline THEN each Lottie element on the canvas renders its
  MOTION live, advancing with the playhead through the same frame↔time mapping as the scrub case
- WHEN the operator presses PLAY on the timeline THEN each video element on the canvas renders its
  motion live, by the same mapping
- WHEN the playhead is outside the element's timeline span THEN the canvas shows the element's
  resting state consistently with today's rules — under scrub and under play alike
- WHEN a ticker, sequence or clock is on the scene THEN it is UNAFFECTED by either half of this
  item: it stays time-driven and does not follow the playhead

**Notes:** ticker/sequence/clock remain DELIBERATELY time-driven ("scrubbing never moves it" — the
schema's own comment, verified on `SequenceElementSchema` and the clock element); this item must
not change that, and the carve-out now covers PLAY as well as scrub. **Sequencing: the D-128
dependency is DISCHARGED** — this note previously read "the video half depends on D-128 Phase 3+";
D-128 is `[x]` (archived 2026-07-27, `openspec/changes/archive/2026-07-27-video-import-element/`),
with Phase 3 (canvas render + Inspector) and Phase 4 (`@cg/template-runtime`'s `VideoDriver` +
lifecycle) both landed. Nothing in this item is blocked on it any more; both halves are
implementable now.

**Retitled rather than split into a sibling.** The PLAY requirement is the same machinery, the same
frame↔time mapping and the same carve-out as the scrub requirement — filing it separately would
create two items with one implementation, the near-duplicate the item-number registry exists to
prevent (see the deliberate `B-111` non-mint in
[b-number-registry.md](b-number-registry.md)). The number is unchanged; only the title and scope
grew, so nothing that cites `D-135` breaks.

**Related, NOT a dependency:** [[B-136]] and [[B-137]] ([bugs-designer.md](bugs-designer.md)) are
the two video preview/PVW defects on this same subsystem — video invisible in PVW, and video stuck
paused in the preview after a scene rebuild. This item drives video on the CANVAS, which is a third
surface again; their diagnosis is worth reading before designing this, because it maps who ticks a
`<video>` and when.

## [ ] D-136 — alpha-matte view toggle for video elements ⟨priority: low-medium⟩

**What:** A canvas-only toggle that renders a selected video element's ALPHA as a matte, so the
operator sees instantly whether a clip actually carries alpha.
**Why:** the operator needs to see instantly whether a clip actually carries alpha (Cinegy has
this).
**Acceptance:**

- WHEN the alpha-view toggle is on for a selected video element THEN the canvas renders that
  element's ALPHA as a matte — fully opaque regions read white, transparent regions read
  not-white — so a no-alpha clip shows an entirely white rectangle
- WHEN toggled off THEN normal rendering returns
- WHEN exporting THEN the toggle has ZERO effect on any export (a pure canvas diagnostic)

**Notes:** implementation (canvas readback vs filter) is design-time; depends on D-128's video
element existing. A Lottie variant may follow as its own item — out of scope here.

## [~] D-137 — Live Source element (multi-box live windows; implements the reserved video-placeholder) ⟨priority: high⟩ — in progress: `openspec/changes/live-source-multibox/` (authored with [[C-015]] as ONE change; phases 1–4 landed — schema + authoring, the declaration carrier on `TemplateInfo`, the offline AMCP mock that makes the geometry checkable, and the installation mapping store + its CG Control surface. Phase 4 also carried the UN-DO of the key-id control: a template declares ONE symbolic id and the fill/key pair is the MAPPING's)

**What:** A **Live Source** element: an axis-aligned frame with a FULLY TRANSPARENT HOLE in export,
carrying a source id (and optionally a key source id) the runtime uses to composite a live input
on a LOWER CasparCG layer behind the template. Finally implements
`VideoPlaceholderElementSchema` for its ORIGINAL documented purpose — the D-128 freeze forbids
REPURPOSING it for file-video, not implementing it; extend it additively where fields are missing
(axis-aligned v1).
**Why:** the client authors multi-frame shows (e.g. two guest boxes) where each frame carries its
OWN live input, Cinegy plate-style. Cinegy's model, confirmed from its docs: such a live window's
source is just a "Live ID" resolved by the playout configurator, optionally paired with a "Key ID"
for Key&Fill input, and the id can be bound to a variable (dynamic). Our architecture matches: an
HTML template under CEF cannot render SDI/live, so the template renders a frame with a transparent
hole and the runtime composites the mapped live source behind it (Caspar-side counterpart filed on
the runtime track: "live plate source routing").
**Acceptance:**

- WHEN the operator creates a Live Source THEN it can be placed and sized (axis-aligned, no
  rotation in v1) and carries a source id (the routeKey, e.g. "guest-1"), an OPTIONAL key source
  id (fill+key input pairs), an `expectedAspect`, and an optional poster image
- WHEN the operator marks the Live Source's source id as DYNAMIC THEN it is exposed through the
  EXISTING fields/bindings model like any bound field, so the Runtime operator can set or change
  which source feeds the Live Source per take — Cinegy's variable-bound id, in our model
- WHEN shown on the canvas or in Designer preview THEN the Live Source renders SMPTE-style color
  bars as its DEFAULT placeholder — the client's Cinegy convention for "a live source goes here" —
  with the source-id label overlaid so multiple Live Sources stay distinguishable; WHEN a poster
  image is set THEN it replaces the bars; never an unmarked black box. Bars are drawn PROCEDURALLY
  (CSS gradient / inline SVG), not a bundled bitmap asset
- WHEN exported (`.vcg` AND single-file HTML) THEN the Live Source's region renders NOTHING — fully
  transparent, zero painted pixels; bars and poster are canvas/preview-only — while the Live
  Source's geometry + source id (+ key id) + expectedAspect + whether the id is dynamic are carried
  in export METADATA the runtime reads WITHOUT parsing the whole scene (the metadata surface — the
  manifest section name — is a design.md decision)
- WHEN Live Sources overlap without an authored exception or exceed the frame THEN the existing issues/preflight path
  reports it as an ERROR. **CORRECTED 2026-08-03 (`live-source-multibox` design.md §9, C8):** this
  said "warns", and a warning would not do the job for two measured reasons. (a) Only
  `severity: 'error'` blocks an export
  (`apps/designer/src/renderer/features/compositions/CompositionActionBar.tsx:41`), so a warning
  ships the broken template. (b) The shipped behaviour for a FULLY off-frame element is the
  OPPOSITE of a warning — it is a silent DELETE: `dropFullyOffFrameForExport`
  (`apps/designer/src/renderer/state/off-frame.ts:186-197`, reached from `scene-doc.ts:170`)
  removes it from both exports and the Preview modal with no message, which for a Live Source would
  drop the runtime contract while leaving the template that depends on it. A Live Source is
  therefore EXEMPT from that drop and raises an error instead.
- WHEN a scene has multiple Live Sources THEN each is independent (own ids, own geometry)

**Notes:** shapes stay as they are — a Live Source is a compositing CONTRACT with the runtime, not
a fill mode on a shape. Cinegy parity is the NEED, not the UI — design the affordance our way.
Default placeholder is SMPTE bars (owner decision — do not re-open). Rotation / non-rect Live
Sources out of scope v1 (MIXER FILL is axis-aligned). Pairs with **[[C-015]]** on the **Caspar**
track (`docs/prd/caspar.md:365`). **CORRECTED 2026-08-03:** this said "the Caspar-track 'live plate
source routing' item (cross-reference by title now; numbers when both are merged)" — that title
resolves to nothing (`git grep -rni "live plate source routing"` returns only this sentence; the
item was renamed to "Live Source routing" by the same owner decision this entry records), and both
items are merged and numbered, so the condition for numbering was already met. Creation entry
point: **this item owes its own**. **CORRECTED 2026-08-03 (C2):** this said "the unified Source
selector (D-140) creates this element for Source=Live Source; standalone creation unchanged".
There is no standalone creation to leave unchanged — `DesignerTool`
(`apps/designer/src/renderer/state/store-core.ts:19-30`) has no entry and
`element-defaults.ts` has 13 factories and none for `video-placeholder`, so the element is
currently unreachable from the UI. D-140 is `[ ]` **medium** and is explicitly sequenced AFTER this
item (`designer.md:3699`), so it cannot supply one either. **Naming (owner, 2026-07-23):** the user-facing name is **Live Source** — the plate is
live/on-air ONLY (file video is the separate `video` element, D-128), so "Plate" was misleading.
The schema type remains `video-placeholder` — renaming the type would require a scene migration
and is deliberately out of scope. **RECON-FIRST, needs its own design.md** — schema (additive),
Designer UI, both exporters' metadata, fields model.

## [ ] D-138 — load ticker / sequence / text content from a text file (whole-text default, OPTIONAL split) ⟨priority: medium⟩

**What:** A one-shot "load from file" for ticker / sequence / text content: by DEFAULT the entire
file becomes the content verbatim; an OPTIONAL split mode cuts it into the element's items list on
a user-defined delimiter.
**Why:** the client's crawl copy arrives as a text file. The INCUMBENT Cinegy workflow — honor it
as the default — is that the TYPIST embeds the separators inside the text and the whole file IS
the content, verbatim; splitting into discrete items is OUR optional convenience on top. This is
the AUTHORING half only — the live runtime file feed (content follows a file the newsroom keeps
updating) is its own runtime-track item ("field values from a text file") because it changes WHO
reads the file and WHEN.
**Acceptance:**

- WHEN the operator chooses "load from file" with split OFF (the DEFAULT) THEN the ENTIRE file
  content becomes the content verbatim — for a ticker, the whole text lands as ONE item (the
  ticker's content model is an items list, `items: z.array(TickerItemSchema)`; a single item
  crawls as one run and the schema `separator` — a BETWEEN-items node — never fires, so the
  author's own embedded separators render exactly as typed); a text element takes it verbatim
- WHEN the operator enables SPLIT THEN they define a delimiter (free text; sensible suggestions
  offered, e.g. `|`, `؛`, newline) and the content splits into the element's items list, replacing
  or appending per an explicit choice; entries empty after trimming are skipped and the operator
  sees the imported count
- WHEN the target is a SEQUENCE THEN split defaults ON (a sequence shows discrete items); WHEN
  split is turned OFF for a sequence THEN the whole text becomes ONE item and the UI says so
  explicitly — never a silent surprise
- WHEN the file is UTF-8 Persian/RTL text THEN content survives verbatim (shaping/bidi handled by
  the existing pipeline; no mojibake)

**Notes:** one-shot load INTO the existing authored content — no schema change, no live linkage,
no watching. Content-model recon done at filing time: ticker and sequence both carry
`items` arrays (`TickerElementSchema.items`, `SequenceElementSchema.items` —
`packages/shared-schema/src/elements.ts`), so "whole text" maps to a single item, never to a new
content field. Cinegy parity is the NEED, not the UI.

## [~] D-139 — data-driven conditional styling rules (value ranges → color / image / visibility) ⟨priority: medium; field-driven rules implemented under D-180, countdown-time input remains⟩

**What:** An ORDERED LIST of declarative rules on an element, FIRST MATCH PER TARGET PROPERTY — not an expression
language. v1 scope: rule INPUT is a bound field's value (number or string) OR a countdown clock's
remaining time; rule CONDITION is a comparator/range (=, ≠, <, ≤, >, ≥, between); rule EFFECT
overrides exactly ONE property of ONE target element — color/fill, image assetId, or visibility —
with an explicit default (no rule matched ⇒ authored value).
**Why:** the client needs properties to follow data: weather temperature in a range → a specific
color or icon; azan countdown → green far out, orange at −1h, red under −10min (today they fake
this OUTSIDE the designer with a PNG sequence an operator clicks through). The industry pattern is
uniform (Singular.live scripting/logic, Vizrt conditions, BI-style rule lists).
**Acceptance:**

- WHEN rules are authored on an element THEN they form an ordered list evaluated first-match-wins
  per target property against the bound input, and the Inspector shows every rule currently applying
- WHEN the bound value changes at playout (field update) THEN the effect re-evaluates and applies
  live, identically in preview, `.vcg`, and single-file HTML under CEF
- WHEN the input is a countdown clock's remaining time THEN threshold rules (e.g. ≤ 60min,
  ≤ 10min) drive the effect as time passes, with no operator action
- WHEN no rule matches THEN the element renders its authored (default) state
- WHEN a rule references an image THEN that asset is included by BOTH exporters even if no static
  element references it (the conditional branch must not 404 on air)

**Notes:** NO expressions, NO scripting, NO cross-element cascades in v1 — the rule list is the
whole surface; record the rejected alternative (an expression engine) in design.md. The client's
current manual flow is ALREADY reproducible today with a `sequence` (`advance: manual`) of
composition items carrying differently-colored images — note this in the item as the interim
answer. Rules are schema-level (additive) and evaluated in `@cg/template-runtime` so all three
render paths agree. **RECON-FIRST, needs its own design.md** — schema + Inspector UI + runtime +
both exporters (asset collection!).

**Reuse, from [[D-141]] (`add-azan-countdown` design §1), so the boundary survives into D-139's own
design:** a countdown's remaining time comes from `remainingMsOf(driver)`, a time of day from
`resolveTimeOfDay`, a threshold choice from `pickByThreshold` (the TIGHTEST covering `≤` step on the
displayed one-second quantum — "first match wins" over a decreasing `≤` list would pick the loosest),
a colour effect's property and node from `zoneColorTargets`, and every write through a last-key latch.
All are exported by `@cg/template-runtime`; a second local copy is golden rule 6's defect.

## [ ] D-140 — unified media insertion with a Source selector (Live Source / Video file / Image / Lottie) ⟨priority: medium⟩

**What:** One **media insertion** tool whose Source selector — Live Source / Video file / Image /
Lottie — creates (or converts to) the right underlying element type at the drawn geometry. UI
unification ONLY: the data model keeps `image` / `lottie` / `video` (D-128) / `video-placeholder`
(D-137) as DISTINCT element types.
**Why:** in Cinegy there is no separate tool per media kind — the operator inserts one media
element and picks its Source: Live Source (id / key-id) or a File (video, image, even Lottie). The
client expects that flow. Ours keeps the DATA MODEL as-is — the discriminated union, every
renderer/exporter branch, and the additive-schema discipline depend on the types staying distinct —
and unifies only the insertion + Inspector affordance.
**Acceptance:**

- WHEN the operator inserts a media element THEN a single affordance offers Source: Live Source /
  Video file / Image / Lottie, and picking one creates the corresponding EXISTING element type
  (`video-placeholder` / `video` / `image` / `lottie`) at the drawn geometry
- WHEN Source = Video file THEN the D-128 import flow runs (crop modal + in-app conversion) —
  NEVER a direct-play of the picked file; the stored canonical WebM stays the single truth
- WHEN Source = Image or Lottie THEN the existing import/validation paths run; the assets panel
  and library imports stay available and unchanged — the selector is an ADDITIONAL entry point,
  not a replacement
- WHEN the operator switches an existing element's Source in the Inspector THEN the element
  CONVERTS in place, preserving transform, timeline span, and name where fields correspond;
  incompatible fields are dropped behind a visible confirm, as ONE undo entry
- WHEN Source = Live Source THEN behavior is exactly D-137's (source id — the key id was withdrawn on 2026-08-10, fill+key is the installation MAPPING's; dynamic binding,
  SMPTE-bars placeholder)

**Notes:** schemas do NOT merge — UI unification only; record the rejected alternative (a single
merged media schema) and why in design.md. Cinegy's "On-Air" source needs no new Designer concept:
it is Source=Live Source whose runtime mapping is a ROUTE of the program channel (D-137 / C-015
territory). Depends on D-128 and D-137 existing; filed now, implement after both. Cinegy parity
is the NEED, not the UI. **Naming:** the live element is user-facing "Live Source" (D-137); the
schema type stays `video-placeholder`. **RECON-FIRST for the type-conversion semantics; needs its
own design.md.**

## [x] D-141 — Azan countdown: time-of-day target + color zones (composition-deep) ⟨priority: high⟩ — implemented, archived 2026-10-21 by `RUN-NEXT-VERSION-02` Part 3; reshaped by `DELTA-RUN-NEXT-VERSION-01-A` … `-H` (zones → steps, the target the operator sets, after zero, the Steps dialog — 2026-10-15, see "Deltas" below): `openspec/changes/archive/2026-10-21-add-azan-countdown/` (engine `edf8dcba`; the Designer half `AZAN-DESIGNER-01`, 2026-10-15 — `b57602ff`, `414c1377`, `94dee038`; `B-344` fixed on the way; the operator's pattern check filed as [[R-101]])

— owner decision 2026-10-14 (DESIGNER-DECISIONS Q24): **needed for the next version.** Its Designer half (the 21 open tasks of `add-azan-countdown`) is in scope.

**[~] Target precision follow-up (2026-12-12) — `openspec/changes/countdown-target-entry/`**

- WHEN the author sets a countdown to Date & time or Time of day THEN they can choose second, minute or hour precision. Existing clocks default to seconds. Duration targets and remaining-time display formats are independent of this setting.
- WHEN a target is edited in Designer, Preview, Repeater or CG Control THEN the time mask and picker offer only the selected units. A minute target uses `HH:MM` and an hour target uses `HH`.
- WHEN a target comes from a saved value, manual entry, the picker, a binding, a scheduled row or Excel THEN the effective deadline uses zero for omitted units in the target’s local time. At minute precision 17:42:59 becomes 17:42:00, and at hour precision it becomes 17:00:00. Evaluation leaves the source value intact.
- WHEN a countdown is exported THEN the clock and its bound field communicate the same precision. Preview and on-air playback apply the same deadline to countdowns, Steps, scheduled arrivals and expiry.
- WHEN a template uses minute or hour target precision THEN export requires runtime 1.3.8 or later. Second precision and omitted precision retain the template’s existing runtime requirement.

**Preview replay correction (2026-11-04):** each fresh Play in accelerated rehearsal starts its
clock from the current real time, rather than reusing the preceding run's accelerated future.
Resume retains the current rehearsal clock. Duration replay needs no value edit, while real-time
Preview and on-air absolute deadlines stay truthful: a genuinely past deadline remains past.
Tracked in `openspec/changes/countdown-target-entry/`.

**What:** Extend the clock element so a countdown can target a wall-clock time of day
and drive named color zones that restyle the composition — including elements inside
nested composition instances — as the deadline approaches. Three parts:

1. **`timeofday` target** — new countdown target kind
   `{ kind: 'timeofday', time: 'HH:mm' | 'HH:mm:ss' }`: counts down to the NEXT local
   occurrence of that time (today if still ahead, else tomorrow), absolute time base
   like `datetime` (pause never delays it). The target must be settable at playout via
   the existing dynamic-fields path — a scene field bound to the clock's target time,
   editable in the Runtime Inspector and applied by CG UPDATE — so the operator enters
   today's official azan time each day and the same template works every day. Operator
   entry IS the v1 data source (a decided constraint, not a gap).
2. **Zones on countdown** — an ordered list of thresholds on REMAINING time, each
   opening a named zone with a color. Client's case: >60 min green, 60–30 yellow,
   30–10 orange, 10–0 red; count and boundaries configurable, this 4-zone preset
   offered. The clock's own band/text restyles per zone.
3. **Zone-reactive elements, composition-deep** — the runtime exposes the active zone
   at the scope root of the composition owning the zoned countdown (e.g. a data
   attribute), and any element in that composition's subtree can OPT INTO per-zone
   overrides for its colorable properties (text color, background color, shape
   fill/stroke — e.g. a rectangle turning red in the last 10 minutes). This crosses
   nested-composition-instance boundaries: an element inside a nested composition
   restyles from the ENCLOSING composition's active zone. Inheritance is
   nearest-wins — a nested composition with its own zoned countdown governs its own
   subtree. Elements without overrides are untouched; overrides are inert when no
   enclosing zone is active (standalone preview of the nested comp included).
   Transitions are smooth (~300–500 ms) on zone change. Preview and single-file
   export behave identically (same runtime source).

**Why:** Client requirement for prayer-time programming: an on-air countdown whose
urgency is readable at a glance across the whole template. Mainstream CG products ship
no native equivalent (Viz/Singular/vMix reach for per-template scripting); stage-timer
products standardized it as "wrap-up colors". Making both first-class and declarative
fits this product's no-user-scripting philosophy and differentiates it.

**Acceptance:**

- WHEN a countdown clock has `target: { kind:'timeofday', time:'20:32' }` and local
  now is 19:00 THEN it shows 01:32:00 remaining and reaches zero exactly at 20:32
  local, clamping at zero with existing hold/auto-out semantics unchanged
- WHEN local now is past today's target time THEN the countdown targets tomorrow's
  occurrence
- WHEN the timeofday target is bound to a scene field THEN the Runtime Inspector shows
  it as an editable field, and CG UPDATE re-targets the loaded template — including a
  LIVE countdown — without replaying it
- WHEN remaining time crosses a zone boundary THEN the active zone changes exactly
  once (no flicker at the boundary) and every opted-in element in the subtree —
  clock band, shapes, text, elements inside nested composition instances —
  transitions smoothly to its zone override; elements without an override are
  untouched
- WHEN a composition containing zone-override elements plays standalone or under a
  host with NO zoned countdown THEN those overrides are inert (base styles)
- WHEN both a host and a nested composition have zoned countdowns THEN each governs
  its own subtree (nearest enclosing zoned scope wins)
- WHEN the designer configures zones THEN boundaries validate (strictly decreasing,
  at least one), the 4-zone preset (60/30/10 min) is offered, and the preview can
  demonstrate zone changes without waiting an hour (mechanism decided in design —
  e.g. injectable/mock clock)
- WHEN a composition has no zoned countdown THEN existing scenes are untouched (all
  new fields optional — additive, no schema-version bump expected; confirm in design)
- Wall and countup clocks ignore zones (countdown-only)

**Notes:** Extends D-027 (clock); D-103 is the precedent for additive optional fields.
Zone mechanism must be declarative (schema + runtime), not scripted; a suggested shape
— per-zone style overrides compiled to CSS rules plus a scope-root attribute flipped
by the ClockDriver, CSS transition for the morph — is design's to accept or replace.
Two nesting consequences follow D-107's precedent: zone overrides for an element
inside a nested composition are configured by drilling INTO that composition (shared
definition — no editing from the parent), and zone names/keys form a small contract
between host and nested comp (fixed semantic set vs. free names + mismatch handling
is a design decision). Deferred follow-ups (do NOT implement here, future items):
(a) azan schedule import — yearly official per-city table auto-filling the field
daily (R-track); (b) channel-wide zone state across separate templates/Caspar layers
(runtime/bridge shared-state concept, R-track). Data-source stance is deliberate: the
operator enters the OFFICIAL announced time; computed prayer times must never be the
default for broadcast. Design-shaped: implementation starts with an openspec change
(design-only first) since it widens ClockElementSchema, binding targets, and runtime
behavior.

**Deltas (`RUN-NEXT-VERSION-01`, 2026-10-15 — they SUPERSEDE parts 2 and 3 above and the zone bullets of the
Acceptance):**

- **A — steps replace zones.** A countdown's ordered STEPS (Before, thresholds, At zero, steps after zero) each list
  changes: _element → property (show / hide, opacity, text colour, background, fill, stroke, blink, picture) → value_,
  with a cut or a fade (300 ms). Revert on leave. Zones migrate to steps on load with the same on-air result
  (`migrateCountdownZones`; two stated deviations). No user-visible "Azan": the preset is
  `3 steps · 60 / 30 / 10 min`.
- **B / C — the target is the operator's.** One typed date and time control in both apps, three calendars (Solar
  Hijri by default), a station-wide Lunar day adjustment in CG Control. A time-of-day or date-and-time countdown
  exposes its target by default as `Target time`; CG Control sets it per row — on air only the row's `CG UPDATE`,
  a passed target stated, never refused.
- **D / E — after zero:** hold (default) / count past zero / hide the digits / close the graphic (the existing
  content-driven completion). A per-row override is a question, not built.
- **F — composition instances** show and hide with their own entrance and exit; an instance can start hidden.
  🔴 **Owner decision: a step never changes an element's geometry directly** (position, size, rotation) — movement
  stays an animation the author builds into a composition, shown or hidden by a step.
- **H — the Steps dialog.** The Inspector keeps a summary; every editor lives in one dialog reached from the
  countdown and from any element a step changes.

**2026-11-04 follow-up — `openspec/changes/countdown-target-entry/`:** Preview must use the same
masked target date/time picker as CG Control; switching an older starter from time of day to a date
must update its standard validation pattern without discarding custom author constraints. Advanced
timing states a readable deadline. A countdown authored to close at zero must animate its normal
outro; D-179's later Azan starter instead keeps its announcement until manual Stop.

**CG Control Inspector follow-up (2026-11-11) — `openspec/changes/countdown-target-entry/`:** show
the target in a compact row and put date, time, calendar and relative duration controls in its edit
dialog. A custom duration uses the same from-now clock as the presets. Done stages the edit and
Update applies it.

**Stopped-Canvas follow-up (2026-11-04) — `openspec/changes/countdown-target-entry/`:** a past
wall-clock target must not hide countdown digits or Step-associated design elements while the
authoring Canvas is stopped, preventing selection/editing. Idle authoring shows the authored base
state without automatic expiry effects; explicitly authored hidden elements stay hidden. Starting
real Canvas playback or Preview still applies the actual deadline and normal zero behavior, and
stopping returns the editable authoring state without changing the stored target.

## [!] D-142 — Brand Pack Factory ⟨priority: unrated⟩

— owner decision 2026-10-14 (DESIGNER-DECISIONS Q14): **re-filed as an in-house tool** in [roadmap.md](roadmap.md) (strategic, not a D- item). The owner's 1 Aug note was recovered from the historical project archive on 2026-10-26; its implementation contract is now tracked by the active [`brand-pack-factory`](../../openspec/changes/brand-pack-factory/) change rather than copied back into this Designer backlog.

**What:** a factory for brand packs — a reusable set of brand assets, colours and type that a
template can be built against, so a station's identity is applied once rather than re-authored per
template.

**SCOPED STUB — the design work is tracked elsewhere and is NOT restated here.** The capability is
an internal CLI/tooling workflow, not customer-facing Designer UI. Its current requirements live in
the active OpenSpec change linked above; this row remains only as the historical redirect.

**Why it is filed as a stub rather than left unfiled:** the whole purpose of the filing phase is
that nothing is lost. A capability tracked only in a working document is one reorganisation away
from disappearing.

**DESIGN-FIRST — implementation needs an OpenSpec change before code.** It introduces a new
authored artifact and therefore touches the schema and the export contract.

**Severity `unrated`:** it is unscheduled net-new capability, and there is no defect evidence to
rate. Source: owner, via `claude/feature-template-pack.md`.

## [ ] D-143 — import a `.vcg` back into the Designer for editing ⟨priority: unrated⟩

**What:** let the Designer open a `.vcg` package and edit it, rather than only produce one.

**SCOPED STUB — tracked with [[D-142]] in `claude/feature-template-pack.md`.** No requirements are
invented here.

**Why it is not [[R-001]].** `R-001` (`[x]`, [runtime.md](runtime.md)) is **the Runtime** importing
a `.vcg` for playout — read the package, register the template, put it on air. `D-143` is **the
Designer** importing one back for editing — reconstruct an authored scene from a packaged artifact.
Different product, opposite direction, and different failure modes: the Runtime needs the package
to render, the Designer needs it to round-trip. Cross-referenced, deliberately not merged.

**DESIGN-FIRST — implementation needs an OpenSpec change before code.** Round-tripping a `.vcg`
back into an editable scene is a contract question across `@cg/vcg-format`, `@cg/shared-schema` and
the Designer, and it has to answer what happens to anything the package does not carry.

**Severity `unrated`:** net-new capability, no defect evidence. Source: owner, via
`claude/feature-template-pack.md`.

## [ ] D-144 — the Designer has no startup splash: it boots straight into the landing screen ⟨priority: low⟩

**What:** give the Designer a startup splash — APASAI / **CG DESIGNER**, an artboard scene, a phase
readout and a progress rail — visible from the first paint until the app is genuinely ready, with a
minimum hold. **Same timing contract and same company lockup as the Runtime's [[R-035]]; different
heart** (a working artboard rather than a playout instrument).

**Why:** the Designer boots straight into the landing screen, so its first frame is unbranded and
gives no signal that the right application came up. The Runtime's splash already establishes the
contract and the lockup; this is the second product adopting them.

**This work has already SHIPPED — the item is retroactive, and that is the point.** The Designer
splash and the shared splash kit were built during fast mode with **no `D-` number and no
`docs/prd/designer.md` entry**, so the shipped feature had no backlog identity at all. Filing it
now gives the work a number to reference and a place for its remaining debt to hang.

**Still owed on it, carried here so it is not lost with the fast-mode notes:**

- **No OpenSpec change dir and no `openspec validate` run.** The timing contract, the boot gate,
  the bypass and the reduced-motion composition are all spec-worthy.
- **No `pnpm gate` run uncached across the workspace**, and a Linux `gate:e2e` is owed — the
  splash is a layout and render change and a Windows run is not authoritative for it.

**Acceptance:** as [[R-035]]'s, with the Designer's own content — the splash paints on the first
frame before application JavaScript runs, the readout names real boot steps, and the hold extends
to boot completion rather than hiding a boot still in progress.

**Notes:** the splash kit is shared between both products, so a change here is a change there.
Source: `DEBT.md:1968`, inside the Designer-splash section at `DEBT.md:1961`.

## [ ] D-145 — a GUIDE LAYER: mark an element as reference-only, visible on canvas and absent from preview and export ⟨priority: unrated⟩

— owner decision 2026-10-14 (DESIGNER-DECISIONS Q12): **(a)** — a guide is removed from the export.

**What:** let an element be marked as a **guide** — it renders on the Designer canvas as a
reference, and does **not** appear in preview or in any export. Reference is the Loopic behaviour
(`G` / eye / lock). Surfacing: right-click → top of the menu, `set as guide` / `remove guide`; then
a `G` icon beside hide/lock on the layer row.

**Why:** authors need alignment references — a photo of the intended design, a safe-area box, a
client mock — inside the scene while working, and today anything placed for reference is a real
element that ships. The alternative is deleting it before every export, which is exactly the manual
step that gets forgotten once and reaches air.

**⚠ THIS IS NOT [[D-015]] OR [[D-072]], and the near-miss is why the item says so.** Both existing
items are `[x]` and both use the word "guide":

- `D-015` — _View menu: ruler + snapping toggles_
- `D-072` — _Guide coordinate readout on hover / drag_

Both are about **ruler guides**: the draggable reference LINES that live in the viewport chrome and
were never part of the scene. `D-145` is about a **scene ELEMENT** marked reference-only. Same
word, different object. Filing this against either of those would bury a feature inside a shipped
one.

**THE CORRECTNESS CONSTRAINT, and it is why this is design-first:** there are **three consumers** —
canvas, preview and export — so "is this a guide?" must be **one predicate in one place** that all
three read. The `positionQuery` lesson in this repo is precise about this: **the second consumer is
what creates the drift.** A guide that is hidden from preview but not from export is worse than no
feature at all, because it reaches air looking deliberate.

**Acceptance:**

- An element can be marked and unmarked as a guide from the layer row and the canvas context menu.
- A guide renders on the canvas and is visibly distinguishable from a normal element.
- A guide is absent from preview.
- A guide is absent from export — see the open decision below for exactly what "absent" means.
- Exactly one predicate decides guide-ness, and canvas, preview and export all consume it.

**OPEN DECISION — stated, not settled.** Does the exporter **strip** guide layers entirely, or keep
them in the package behind a flag? **Recommendation: strip.** Keeping them means an older Runtime,
which knows nothing about the flag, renders them — a guide reaching air through a version skew.
Stripping cannot fail that way. Recorded as the recommendation so the decision is informed, not as
the decision.

**DESIGN-FIRST — implementation needs an OpenSpec change before code.** It adds a field to the
element schema and changes the export contract, and the one-predicate constraint above is a design
property that has to be specified rather than left to whoever writes the third consumer.

**Severity `unrated`:** net-new capability with no defect evidence behind it. Source: owner report
via the `DEBT.md` sweep (no `DEBT.md` line — reported directly).

## [x] D-146 — neither product has an in-app about/version surface, though the build stamp is ready for one ⟨priority: low⟩ — archived 2026-09-30 and 2026-10-04 (`openspec/changes/archive/2026-09-30-release-0-9-1/` task 4.1, `openspec/changes/archive/2026-10-04-client-test-release/` tasks 1.4–1.5); status corrected by DESIGNER-TRIAGE-01

**What:** neither the Designer nor the Runtime shows the operator which build they are running.
`__CG_BUILD__` is defined in **both** products and already carries `{ version, sha, builtAt }` —
the data exists, the surface does not.

**Why:** "which build is this machine on?" is the first question of every support conversation and
every on-air incident, and today it can only be answered by inspecting the deployment. On the
Runtime it matters more than on the Designer: a playout machine that is a version behind is
indistinguishable, from the operator's side, from one that is current.

**Acceptance:**

- Each product exposes its version, commit SHA and build time somewhere the operator can reach
  without developer tools.
- The value comes from `__CG_BUILD__` — no second source, and no hand-maintained version string.

**Notes:** deliberately not done during the splash work, though the splash already displays a build
stamp on the Runtime — that is a boot-time surface that disappears, not something an operator can
consult mid-session. Covers BOTH products; the Runtime half is the one that matters at 2 a.m.
Source: `DEBT.md:2045`, inside the "Not done, and deliberately" section at `DEBT.md:2044`.

## [~] D-147 — a Live Source's aspect is chosen by NAME, and the plate can be fitted to it ⟨priority: medium⟩ — in progress: `openspec/changes/live-source-multibox/` (phase 1 amendment, tasks 1.10–1.12)

**What:** two authoring affordances on the Live Source Inspector section ([[D-137]]), plus one hint.
(a) `expectedAspect` becomes a NAMED PRESET picker — `16:9` · `4:3` · `21:9` · `2.39:1` · `1:1` ·
`9:16`, plus `Custom…` (which reveals today's numeric input) and `— not specified —`. The stored value
stays a plain NUMBER; the presets are an affordance over it. (b) A "Fit plate to aspect" action that
resizes the element so its EFFECTIVE rendered aspect equals the selected one. (c) The `key id` field
gains a hint making its shape unambiguous.
**Why:** the author is composing a frame, not doing arithmetic. Three separate costs, all measured on
first real use of the phase-1 element:

- **A decimal is not a format.** The field takes `1.7777777777777777`. Nothing on screen said that was
  16:9, and nothing said whether `1.78` was a rounded 16:9 or a typo. Two spellings of one number,
  with only one of them shown, is the ambiguity that prompted the item — so every label now prints
  BOTH (`16:9 (1.78)`).
- **There was no way to say "I don't know".** The field was REQUIRED, and under
  `live-source-multibox` design.md §3 it is the author's ASSERTION that the bridge validates the
  installation's mapping against — **refusing the take when they disagree**. So a required field
  forced an author who has never seen the feed into a guess that can refuse a take on air.
  `— not specified —` writes the field ABSENT: no assertion, no comparison, no refusal.
- **Dragging the plate's corners breaks the declared aspect**, and recomputing the size by hand is
  exactly the arithmetic this feature exists to remove — worse than it looks, because the element
  carries a NON-UNIFORM `scale`, so the rendered aspect is `(W·scaleX)/(H·scaleY)` and not `W/H`.

**Acceptance:**

- WHEN a Live Source is selected THEN its aspect shows as a NAMED preset with both spellings in the
  label (`16:9 (1.78)`), matched to the stored number within a small tolerance
- WHEN the stored number matches no preset THEN it shows as `Custom…`, and the numeric input is
  revealed so an unusual ratio stays reachable
- WHEN the author picks `— not specified —` THEN `expectedAspect` is written ABSENT, and reloads as
  absent — never zero and never a sentinel number
- WHEN a new Live Source is created THEN it still stores 16:9, now shown as the selected preset — the
  VALUE does not change, only what the author can see about it
- WHEN the author invokes "Fit plate to aspect" THEN the element is resized so `(W·scaleX)/(H·scaleY)`
  equals the selected aspect, preserving `X`, `Y` and `W` and solving for `H`, without touching `scale`
- WHEN preserving `W` would push the plate past the scene's bottom edge THEN it preserves `H` and
  solves for `W` instead, and the tooltip says which side it preserved — out-of-frame is a preflight
  ERROR for a Live Source, so this action must never create the error it exists to help avoid
- WHEN the action runs THEN it is ONE undo entry
- WHEN the aspect is `— not specified —`, or the plate already matches within tolerance, THEN the
  action is DISABLED with a title naming the reason
- WHEN the `key id` field is shown THEN a hint states that it is SYMBOLIC and pairs with the fill id
  (`guest-1` / `guest-1-key`), that it is left empty for any opaque source, and that BOTH ids need
  their own entry in CG Control's mapping

**Notes:** authoring UX on a brand-new, unreleased element. It changes **no decision** in
`live-source-multibox` design.md, and touches neither the wire nor the bridge — the presets are a UI
affordance over a number the schema already stored. **One schema change, and it is a WIDENING:**
`expectedAspect` becomes OPTIONAL (`z.number().positive().optional()`). Every stored scene still
parses; only the TypeScript type gains `| undefined`. The item's own prose assumed it was already
optional — it was not, and making it so is what `— not specified —` requires. **One consequence for
phase 6, recorded rather than solved here:** design.md §3's fit-input fallback chain is
_mapping's `aspect` → `expectedAspect`_, and an absent `expectedAspect` on a mapping that states no
aspect leaves that chain with no terminal value. Phase 6 owes that case a defined behaviour (task
6.3 there); nothing in phase 1 depends on it. Implemented as an amendment to `live-source-multibox`
phase 1 rather than as its own change: it edits one Inspector section of an unreleased element.

## [ ] D-148 — the Designer's Modal has NO message region, so its one dialog message sits inside the scrolling body ⟨priority: low⟩

**Recorded as the modal-message audit left it: AUDITED, DELIBERATELY OUT OF THAT TASK'S SCOPE,
UNFIXED.** The Runtime half shipped in `e1e2d03` (_"one message region for every modal, enforced
rather than remembered"_); the Designer half was reported rather than changed, and this item is that
report.

**What:** give the Designer's `Modal` the **same message contract the Runtime's now has** —
`message` taking **DATA**, `{ role, text, detail? }` with **string** fields, so **no caller can style
a message** — plus the **same lint guard** on `role="alert"` inside a `Modal` subtree.

**Why — the value is the UNIFICATION, not the one dialog.** The Designer does **not** share the
Runtime's primitive: it has its own `apps/designer/src/renderer/features/shell/Modal.tsx`, whose
props are `title` / `children` / `footer` / `width` / `ariaLabel` / `closeOnBackdrop` /
`minBodyHeight` — **there is no message region at all**. Its one dialog message therefore has nowhere
to go but the body:

```
apps/designer/src/renderer/features/shell/SaveBeforeSwitchModal.tsx:102
  {error !== null && <p className={s.error}>{error}</p>}
```

rendered as the **last child of `Modal`'s scrolling body**. That is **exactly the placement defect
the Runtime just fixed** — `DelimitersModal` rendered `<p role="alert">` as the last child of its own
scrolling body, and the fix was the region, which sits **outside** the scrolling body and immediately
above the action row, _because a refusal appended to scrollable content is a refusal the operator
never sees_.

⚠ **The COLOUR is fine here, and that is why this is low priority.** `#fda4af` on the Designer's
modal surface `#272b40` measures **7.38:1** (verified, `SaveBeforeSwitchModal.css.ts:11-15` against
`theme.ts` `colors.panel`) — comfortably above the 4.5:1 floor, and nothing like the Runtime's 2.13:1
`colors.error`-as-foreground finding that forced that work. **This is a LATENT defect, not a live
one:** one dialog, legible, whose message is only unreachable when the body actually scrolls.

⭐ **Derive the roles; do NOT copy the Runtime's two blind.** Recorded because it is the part most
likely to be got wrong by a session that reads only the diff: the Runtime's `refusal` and `notice`
were an **EXTRACTION of treatments that already existed in that app**, not an invention —
`refusal` **IS** `FixedBankConfigModal`'s amber box (`--r-caution-text`, 10.39:1), **moved rather than
redesigned**, and the three red spellings were **deleted** rather than replaced because in `theme.ts`
red means error or destructive intent and a refusal is neither. **The Designer's roles must be
derived the same way: audit its dialogs first, then extract.** Adopting `refusal`/`notice` because
the Runtime has them would import a vocabulary the Designer's own dialogs may not speak.

### Acceptance

- `Modal` (`features/shell/Modal.tsx`) gains a **message region** rendered **outside the scrolling
  body**, immediately above the footer/action row, present only when a message is passed.
- The prop takes **DATA, not a `ReactNode`** — `{ role, text, detail? }` with **string** fields, or an
  array of them. **There must be no seam through which a caller can pass a style**; that seam is what
  let four Runtime callers answer the question "what does a message look like?" four different ways.
- **The ROLE decides the treatment**, exactly as it already does for the action buttons, and the roles
  are written down in **one** place with their **measured contrast ratios beside the values** (the
  Runtime's `ui/Notice.tsx` is the shape to follow).
- **Audit the Designer's dialogs FIRST and extract from what is there.** Enumerate the current message
  treatments across every `Modal` caller — `NewProjectModal`, `SaveBeforeSwitchModal`,
  `ShortcutsModal`, `VideoImportModal`, `PreviewModal`, `SizingAutoConfirmModal`,
  `ProjectAssetsPanel`, `SharedLibraryPanel`, `StatusBar` — and derive the role set from them. Record
  which existing treatment each role IS.
- `SaveBeforeSwitchModal`'s `error` moves onto the region; its `s.error` style is **deleted, not
  re-pointed**, so a second spelling cannot survive the move.
- **The same lint guard as the Runtime's**: `role="alert"` inside a `Modal` subtree is an error
  (`apps/runtime/eslint.config.mjs:62` is the selector to mirror), with the same carve-out for
  legitimate non-dialog alerts. The guard is what makes this **enforced rather than remembered** —
  the Runtime audit found the pattern **half-adopted**, which is the worst state a shared rule can be
  in.
- Persian/RTL: `dir="auto"` on the message lines, asserted in a unit test — the Runtime's spec and E2E
  both do this and the Designer is the app where RTL content is authored.

**Cross-reference — start from the shipped implementation, not from this description.** The Runtime's
work is commit **`e1e2d03`**: `apps/runtime/src/renderer/ui/Modal.tsx` (the region),
`apps/runtime/src/renderer/ui/Notice.tsx` (the roles, with ratios),
`apps/runtime/eslint.config.mjs` (the guard),
`apps/runtime/tests/modalMessageRegion.dom.test.ts` and
`apps/runtime/tests/e2e/modal-message-in-viewport.spec.ts` (the tests), and
`openspec/changes/runtime-modal-message-region/` for the spec delta.

## [x] D-149 — image `fit` gains **fit width** / **fit height**, and `none` is relabelled **original** ⟨priority: medium — reaches air⟩ — shipped and archived: `openspec/changes/archive/2026-08-11-designer-image-fit-axis/` (living spec `designer-image-element`). All 13 tasks ticked; the Linux `gate:e2e` debt this render-path change owed is DISCHARGED by a COMPLETED, GREEN `e2e` job on `ubuntu-latest` for commit `bd88ede`, which carries the change: <https://github.com/yasermostafaee/cg/actions/runs/31414808016> (run `conclusion: success`; `E2E (Playwright)` job conclusion `success` — it RAN, it was not skipped)

**What:** two changes to the image element's `fit` control, both agreed with the owner.

1. **Add `fit width` and `fit height` beside the existing options.** Fit width scales the image so
   its **WIDTH matches the box** and lets the height overflow; fit height is the mirror. **The
   overflow is clipped** to the authored rect.
2. **Rename the `none` option to `original` in the UI.** The **STORED value is unchanged** — this is
   a **label, not a schema change**, and there is **no migration**.

**Why:** an author who wants an image to fill a box's width and let the height run off — a masthead
strip, a full-bleed band — has no option that does it. `contain` fits the whole image inside
(letterboxing one axis) and `cover` fills both (cropping whichever axis is proportionally longer);
neither is _"match this ONE axis"_. And `none` is a poor label for what it does: it reads as "no fit
applied", which is equally true of `fill`. What it means is **the image at its original size**.

### 🔴 The constraint that matters more than the feature

A previous look concluded that fit width/height needs a wrapper element with `overflow: hidden`, and
noted that this adds a DOM node to **EVERY** image in the export — **which changes the rendered
output of templates that do not use the new options at all. That is an on-air change bought for
nothing.**

> **Emit the wrapper — or any new DOM or CSS — ONLY when the chosen fit actually requires it.**

**A no-wrapper implementation was sought and rejected with reasons** (both recorded on
`buildImageFitAxis` in `packages/template-runtime/src/scene-builder.ts`):

- **Picking `contain` vs `cover` from the asset's intrinsic size** would need no extra node at all —
  `fit-width` **IS** `contain` when the image is proportionally wider than the box and `cover` when
  it is narrower, because `contain` takes the MIN of the two axis ratios and `cover` the MAX.
  Rejected because those dimensions **are not in the scene**: `defaultImage` uses them to size the
  element at import and stores nothing, so this needs a new schema field that goes **STALE the moment
  the asset behind the id is replaced**.
- **Deciding it in JS at asset-load time**, where `naturalWidth` is known, needs every host that
  resolves `data-cg-asset-id` to cooperate — and the Designer's preview walk and the runtime's own
  are **separate code**. That is the **[[B-102]] class** exactly: renders in preview, absent on
  hardware.

So the conditional wrapper is the answer, and it is **genuinely conditional** — `buildImage` returns
through an early guard, so the legacy body is reached **unchanged** for every pre-existing mode.

### Acceptance

- WHEN an image's fit is `fit-width` THEN the rendered width matches the box, the height overflows or
  falls short, **the overflow is clipped to the authored rect**, and the image is centred on the
  vertical axis. `fit-height` is the mirror.
- WHEN a document uses `original`, `contain`, `cover` or `fill` THEN it exports output **IDENTICAL**
  to what it exports today. 🔴 **Proven by a test that renders a fixture in each pre-existing mode
  and compares against output captured BEFORE the change — not by inspection.**
- WHEN the author selects "original" THEN the stored `fit` is **`none`**, and a document saved before
  this change loads showing "original". No migration.
- WHEN each new mode is exported THEN it round-trips through the schema and **both exporters**
  (`.vcg` pack/unpack and the single-file HTML).
- WHEN the same scene is rendered in the Designer preview and in the export THEN **the geometry
  agrees**. ⚠ Asserted rather than assumed: [[B-102]] is the standing example of this class — an
  image that renders in preview and is absent on hardware. The mechanism is applied at
  **scene-build** time so the canvas, the Preview modal and both exports derive it from the one
  `buildScene` call they already share.
- A Designer **E2E** covers the two new options end to end.

**⚠ Reaches air** — the image element renders into the export and onto the programme channel. The
byte-identity test is what makes the change safe to merge.

---

## [x] D-150 — a project is a self-contained PACKAGE that carries its assets ⟨priority: high⟩ — archived: `openspec/changes/archive/2026-08-11-designer-project-package/` (closes [[B-104]])

**What:** A project's durable form stops being a bare `.cg.json` holding a scene and a list of
`assetId` strings, and becomes a self-contained package (`.cgproj`) that carries the asset bytes
inside it — the same shape the `.vcg` export already uses. The author points at ONE artifact and
everything travels with it.

**Why:** [[B-104]] is a DATA-LOSS bug, and it is not a leak in a pipe — it is the SHAPE of the
document. The file the author saves, backs up, emails, and reopens does not contain the images or
fonts it needs; it contains references and a hope that somewhere else still resolves. Two
independent mechanisms make that hope fail, and both were pinned during this change rather than
assumed:

1. 🔴 **The handle-based entry points never activated the opened project.** `openDisk` /
   `openRecent` returned a scene without calling `ProjectStore.#setActive`, and `activeChanged` is
   what re-points the `AssetStore` at the project (`createDesignerBridge` relays it into
   `assets.setActiveProject`). So opening a project from a real file left the asset store scoped
   to whatever came before — `null` at boot. **The scene rendered and the assets panel was empty,
   deterministically, with no permission or storage-root subtlety involved at all.** This is the
   mechanism B-104's own notes listed as candidate (a), and it is the one the 2026-08-02 field
   report was seeing.
2. **The storage root could be silently substituted.** `initWorkspace()` preferred a remembered
   on-disk folder, and `restoreRememberedDirectory` calls `requestPermission()` — which **Chromium
   refuses outside a user gesture**, and boot has none. A full browser restart therefore always
   lands in the bare `catch {}` or the `null` return, and both fell through to a DIFFERENT root
   without a word. `projects/<scene.id>/assets/...` then resolved somewhere the bytes were not.
   Candidate (b), confirmed.

Neither is fixable by repairing a link, because the deeper fact is the one the field report
exposes: **a `.cg.json` handed to another machine can never have assets — it never carried any.**

**Acceptance:**

- WHEN a project with imported assets is saved THEN the written artifact is a single package
  containing the authoring scene AND the bytes of every asset it holds.
- WHEN that package is opened against a workspace whose root is a DIFFERENT store, holding none of
  the project's bytes, THEN every asset lists and its bytes resolve. (The restart case, proven by a
  test that constructs a second empty workspace — not an in-memory round trip.)
- WHEN a project is saved and reopened THEN the authoring scene round-trips EXACTLY, editor-only
  state included — while an export of the same scene still strips it (B-129 stands).
- WHEN a pre-package `.cg.json` is opened THEN it opens, and converts, by **parse-time
  normalization** on the single document-reading entry point. ⚠ NOT via `migrations.migrate()` —
  see [[P-031]]: that registry has zero production call sites, so a migration registered there is a
  conversion that never runs and old projects would break quietly.
- WHEN a pre-package project is opened and then saved THEN the ORIGINAL file is unchanged byte for
  byte, the adopted asset bytes are still in place, and the package is written to a separate file
  the author chose.
- WHEN the workspace root is not the one the author configured, or will not survive the tab closing,
  THEN the Designer says so where the author will see it, names the reason, and offers Reconnect
  where a click can repair it. WHEN the expected root is available THEN nothing is shown.
- WHEN the storage MECHANISM degrades (no File System Access, no sandboxed store) THEN the DOCUMENT
  does not: every save tier writes the same self-contained package.

**Notes:** The design fork — single file rewritten whole vs. an incremental working layer — is
decided IN the proposal on measured cost: a whole-package rewrite is **45 ms at 8.5 MB**, because
`writeZip` STOREs (never deflates) the extensions that carry essentially all of a project's bytes.
An incremental layer would have bought ~45 ms and cost a second source of truth, which is the exact
class of defect B-104 is. Packaging reuses `@cg/vcg-format`'s `writeZip`/`readZip`/`sha256Hex`;
`.cgproj` is a different DOCUMENT from `.vcg` (which strips `editorBackdrop`, embeds the runtime,
and carries a signable broadcast manifest) — reasoning in the proposal.

## [x] D-151 — adding content LONGER than its host warns, and offers to extend the host duration ⟨priority: high — client-required⟩ — in progress: `openspec/changes/add-time-duration-guard/` — archived 2026-10-04 (`openspec/changes/archive/2026-10-04-add-time-duration-guard/`); status corrected by DESIGNER-TRIAGE-01

**What:** At the moment content is **ADDED TO A SCENE OR COMPOSITION**, compare the added content's
intrinsic duration against the host's duration. If the content is longer, warn that the host is too
short and offer to EXTEND the host duration to fit. If the operator declines, **the element is NOT
added.** Applies to video, to Lottie, and to a composition inserted into another composition alike.
**Why:** the operator's own case: a 3 s scene, a 15 s video. Today the video is added silently and
is simply truncated by the host — the authoring surface gives no signal at the one moment the
mismatch is both knowable and trivially fixable, and the operator discovers it later in the preview
or, worse, on air. Cinegy asks at add time; so should we.
**Acceptance:**

- WHEN content whose intrinsic duration EXCEEDS the host's duration is added to a scene or
  composition THEN the Designer warns that the host is too short and offers to extend the host
  duration to fit the content
- WHEN the operator ACCEPTS THEN the host's duration is extended to fit and the element is added
- WHEN the operator DECLINES THEN the element is **NOT added** — the scene is left exactly as it was
- WHEN the added content is a VIDEO, a LOTTIE, or a COMPOSITION inserted into another composition
  THEN the same check and the same dialog apply
- WHEN the added content FITS within the host's duration THEN nothing is shown and the element is
  added as it is today
- WHEN an asset is IMPORTED into the library THEN NO check fires — this is an add-to-scene rule, not
  an import rule

**Notes:** 🔴 **The trigger is ADD-TO-SCENE, explicitly NOT asset-import time.** Import puts an
asset in the library, where it has no host and no duration to be measured against; the same asset
may later be added to a 3 s scene and a 30 s one. A check placed at import would fire at the wrong
moment, against nothing, and would have to fire again anyway. Composition-into-composition insert is
the same event by a different route and must go through the same path.

**✅ ANSWERED (owner, 2026-08-12, recorded with `media-phases-follow-composition`): Candidate A,
SHARPENED by the follow-composition phase source.** The third choice is **"Add as backdrop — follow
the composition"** (since `B-319`, 2026-10-07: labelled `Add as backdrop`, the long form its `title`),
and taking it adds the element with `phases.source: 'composition'` — the
element's window through the clip is thereafter DERIVED from the host's lifecycle
(intro settled at the content start, still through the hold, build-off riding the OUT segment).

Both candidates, kept as the record of why:

- **Candidate A — a THIRD choice.** The dialog offers "Add anyway — it will loop / hold", which adds
  the element without extending the host. This keeps the deliberate pattern one click away, at the
  cost of a third button that is also the easiest way to dismiss the warning without thinking.
- **Candidate B — decline-means-not-added is FIRM.** Two choices only. The looping-background author
  extends the host, or sets up the loop first and accepts that add-time asks a question they answer
  by extending and then trimming back.

Why the recorded concern about A is now answered: the third button **no longer dismisses
anything — it CONFIGURES the exact deliberate pattern this question was written around.** And the
premise that made the question hard — "at add time the loop intent is unknowable" — no longer
holds once the intent is declarable in one click. Two consequences for the implementation:

- A **follow-source element never triggers this warning on any later re-check** — absorbing the
  length mismatch is what follow means.
- The dialog itself is a **later session**; `media-phases-follow-composition` (schema, derivation,
  runtime, Inspector) is what makes the decision implementable, not the dialog.
- **Scoping (recorded with `add-time-duration-guard`, the implementing change): the settled
  answer covers MEDIA.** A composition-into-composition insert has no `phases` and cannot follow,
  so ITS dialog keeps the item's firm two-choice form (Extend / Cancel — decline-means-not-added).

**Related:** [[D-133]]'s loop semantics are the other half of the looping-background case — that
item is where "a loop range is authorable unconditionally" lives, and it is what makes the open
question above answerable at all.

## [~] D-152 — multi-box LOOKS: authoring the looks, the declared sources and the background ⟨priority: high⟩

— owner decision 2026-10-14 (DESIGNER-DECISIONS, status corrections): **reads `[~]`.** Built by `multibox-layout-switch` (`b47f3eca`, `5d56c5a5`; e2e run 32292697141); that change dir is still open.

**What:** the Designer half of the multi-box look switch — how an author builds a template that
holds several **LOOKS**, declares its **SOURCES once**, and what the exporter emits for them.

⚠ **This is HALF the feature. The operator half is [[R-057]]** — the look picker, the reconcile and
the refusal. The split follows [[D-137]] / [[C-015]]: one capability, two items, cross-referenced
both ways. **Design, evidence and task list for both halves live in ONE change:**
`openspec/changes/multibox-layout-switch/`.

### The adopted architecture — LOOKS (owner, 2026-08-19; `design.md` §14)

> **A LOOK is a full sub-scene — its plates, titles and decor freely placed by ordinary dragging —
> authored as a managed nested composition instance. Exactly one look is active; the switch is a
> cut in v1. SOURCES are declared ONCE on the multi-frame group — `{routeKey, expectedAspect,
dynamic}` — and a look's plates REFERENCE a declared source.**

⚠ **This supersedes A′** (nested-box-per-plate with per-arrangement instance geometry, adopted
2026-08-18, `design.md` §12.9) — §14.5 records the reversal, and §14.1 records why it is not churn:
the grounds on which per-look sub-scenes were refused dissolved (cut-is-enough; the
arrangement-scoped overlap rebuild; sources-declared-once answering the N-producers ground), and the
owner hit two Designer defects in one day (`D-153`, `D-154` — and `B-149` reached air) that exist
ONLY because A′ splits box geometry into two levels. Under LOOKS there is one level: an element's
geometry is its transform in its look's sub-scene, and **the Transform panel is simply correct.**
What SURVIVES A′ intact is its identity core, moved to the SOURCE level: `(templateId,
plateId=routeKey)` never changes across looks, so **assignment survives the switch structurally.**

The candidate history stands un-edited in `design.md` §12.9, and two of its refusals bind LOOKS too:

- **The fixed computed 1/2/3-box family stays WITHDRAWN** (owner): a layout is a **designed SCENE,
  not a set of rectangles** — under LOOKS more than ever, since each look carries its own design.
- **Binding several ordinary templates to one layer stays REFUSED on the premise**: a video layer
  carries exactly ONE html page (`CG ADD` at a different cg-layer REPLACES the page). Looks are
  states of ONE page, which is why the model works at all.

### What has to be authored

1. **The multi-frame group** — created from a toolbar icon; its inspector manages the look list
   (any count, no upfront declaration) and the **declared source list**. Each look is a real nested
   composition instance; **no new container type** (`container` is discarded by the runtime).
2. **The declared sources** — `{routeKey, expectedAspect, dynamic}`, ONCE for the whole group. A
   plate references a declared source; `expectedAspect`/`dynamic` live on the declaration so two
   looks cannot disagree about them. 🔴 This is a correctness condition, not a convenience — it is
   what makes the same source in two looks ONE seat instead of N producers on one route.
3. **Per-look titles and decor** — ordinary elements inside each look, sized and placed per look by
   the author. A′'s sixteen-placements problem does not arise: there is nothing to keep in sync,
   because each look IS its own design. [[B-147]]'s measured-after-shaping fit rule remains a real
   Designer item but **no longer blocks this feature's v1** — the author sizes each look's text.
4. **Hiding an element during a transition (D4)** — **PARKED** (`design.md` §14.4): cut-only v1 has
   no transition window, so `hideDuringTransition` is explicitly parked in the schema with the
   reason, not left silently dead. An animated mode un-parks it.
5. **The background — ONE SHARED background outside the looks** is the default and is enough
   (owner, 2026-08-18; §12.9.2 unchanged). Per-look decor inside each look is free by construction.
   ⚠ Recorded so the cost is not rediscovered: crossfading two full-frame backdrops measured −10 %
   of the CEF frame budget; the shared background removes it.
6. **Which source sits in which frame is AUTHORED per look** — a look's plates name their sources.
   The v1 declared-order rule (2026-08-18) is superseded with the counts that carried it.
7. **The preflights** — exactly one look active at author time, and ONE refusal family: a plate
   referencing an UNDECLARED source (naming it and the declared list); the same source referenced
   TWICE within ONE look (across looks it is the identity mechanism); `live-source-overlap` WITHIN
   a look (each look is its own composition document, so the per-document loop gives this
   structurally) plus a visible-set pass for root-level plates vs the active look; a SECOND
   multi-frame group per template (refused in v1); a plate inside a `sequence`/`repeater` (existing
   refusal, unchanged).

### What the exporter emits

**`sources[]` deduped by routeKey, plus per-look `{routeKey → rect}` maps, the default look and each
look's entered-with (cut in v1)** — onto the declaration block on `TemplateInfo`, derived once at
import (the shipped `hasNext` precedent). **No `.vcg` format change.** A source ABSENT from a look
has NO entry for that look — never a zero-area rect (the bridge refuses zero-area rects outright);
the EMPTY look is valid and carries an empty map — background alone.

🔴 **The declared-but-does-not-punch asymmetry becomes a MECHANISM under LOOKS:** declaration comes
from the group's source list — visibility-independent by construction — while the punch follows
resolved visibility through the instance's ancestry. The coincidence A′ had to warn about
(`collectLiveSources` having no visibility filter) is now the designed behaviour with a designed
home.

**Acceptance:**

- WHEN an author creates a multi-frame group and authors a 6-box look and a solo look THEN each look
  is a full sub-scene edited by ordinary dragging, and the Transform panel reads and writes the
  element's real geometry — no cells, no second geometry editor
- WHEN a plate references a declared source THEN the same source referenced in two looks is ONE
  declaration and ONE seat; WHEN it references an UNDECLARED source THEN export is refused naming
  the source and the declared list
- WHEN the same source is referenced twice within ONE look THEN export is refused — and the refusal
  says that across looks it would be the identity mechanism
- WHEN two plates' holes overlap within one look and the composition has no authored exception
  THEN the export-blocking overlap error fires. Plates visible only in separate looks are not
  compared for overlap.
- WHEN a template is exported THEN the declaration carries deduped sources and one `{routeKey →
rect}` map per look, a source absent from a look has no entry, and the `.vcg` format is unchanged
- WHEN a look authors no plates THEN it is valid and exports an empty map — background alone
- WHEN no per-look background is authored THEN one shared background outside the looks serves every
  look

- **Cross-refs:** [[D-153]] / [[D-154]] (the A′ usability and control defects this model retires —
  superseded, not wrong; their fixes are deleted with A′ in phase 2), [[R-057]] (the OPERATOR half —
  the picker, the reconcile, the refusal; read both), [[B-147]] (the text fit — real, no longer
  blocking v1), [[D-137]] (the Live Source element these plates are), [[C-015]] (the installation
  mapping and seating), [[D-060]] (`fitMode`, and the one fit mode that IS implemented), [[D-083]]
  (composition items — the tree's one-of-N primitive, and why it could NOT be the carrier).

## [!] D-153 — the arrangement surface authors CELLS the author cannot see, bound to BOXES it does not name, under a CONVENTION it never states ⟨priority: high — the feature shipped and could not be used⟩

— owner decision 2026-10-14 (DESIGNER-DECISIONS, status corrections): **superseded by LOOKS** (owner, 2026-08-19, the "DIES" row of `multibox-layout-switch/design.md`). Built in `6f0d1266`, disabled the same day in `8d3414a5`; no component imports an arrangement view.

**What:** three faces of ONE defect in the arrangement authoring surface that [[D-152]] delivered.
Filed as one item because they are one failure — **the model is right and the surface does not teach
it** — and splitting them would invite fixing the easy face and calling the defect closed.

⚠ **This is [[D-152]]'s USABILITY gap, not a second feature.** No capability is missing. Everything
below is already possible; none of it is discoverable.

**The evidence, and it is the strongest kind — the owner using it.** He opened the Designer after
stage C2 landed, authored four arrangements with eight cell coordinates, and then asked:

> _"Now what do I do — do I have to add a live source with those coordinates to each layer myself?"_
> _"Where on the canvas should the live plate go? What size? Where do I set the background?"_

**Every one of those has a definite answer in the code.** Answering them required reading
`packages/vcg-format/src/live-sources.ts` and `packages/shared-schema/src/arrangements.ts`. An
author who has to read the exporter to learn where to put a rectangle has been handed a data
format, not a tool.

### The three faces

1. 🔴 **The cells are INVISIBLE.** They exist only as four number fields per cell in the right
   panel. The argument that won A′ over the computed-grid candidate (§12.9) was that _cell placement
   is a DESIGN decision, not a computed grid_ — and a surface whose only input is typing four
   numbers per cell **is** a computed grid, entered by hand. Nothing on the canvas shows where a cell
   is, so the author cannot see the layout they are authoring.

2. **The cell ↔ box binding is UNSTATED.** `arrangementViewOf` fills cell `i` with box instance `i`
   in document order, and nothing says so. A cell does not name the box it holds; a box with no cell
   in the active arrangement simply VANISHES from the canvas with no explanation, which reads as a
   bug rather than as §12.4's HELD state.

3. **The CONVENTION is never stated.** The exporter stores
   `boxRelativeRect = (plate.rect − boxInstance.rect) ÷ boxInstance.size` as **fractions 0..1**
   (`live-sources.ts:103`, verified 2026-08-19), so **only the PROPORTION of the plate inside its
   box survives** — absolute pixels inside the box do not. Three consequences the author must know
   and cannot learn:
   - **author the box instance at the size of a typical cell**, so what they see is what airs;
   - ⚠ **the stretch caveat** — one box used across counts of different aspect changes its CROP, not
     its layout, and because the plate is a hole filled by crop-to-fill the result is a **different
     crop rather than an obvious break** (tracked by `multibox-layout-switch` `tasks.md` 6.4 / 9.2,
     neither landed);
   - **the background is an ORDINARY ELEMENT** in the main composition, not a field on an
     arrangement — one shared background is the default and is enough (§12.9.2). ⚠ And the
     checkerboard the author sees is the **editor backdrop**, not a broadcast background; nothing on
     screen distinguishes them.

### What must NOT be done in fixing it

- ⚠ **No new box-creation affordance.** Session AV established from the code that the shipped flow
  already reaches it: create a composition holding the plate and its title, then right-click it in
  the Compositions panel → **"Add to composition"** (guarded by `canNestCompositionInActive` and
  [[D-151]]'s duration guard). **The gap is DISCOVERABILITY, not capability**, and a second path to
  one operation is the divergence this repo keeps paying for.
- ⚠ **No per-cell assignment.** Declared order is the v1 rule (§12.9.1 Q2): a cell is deliberately
  NOT a separately addressable identity beside the plate. Face 2 is a **readout of the existing
  order**, never a new binding.

**Acceptance:**

- WHEN an arrangement is active THEN its cells are drawn on the canvas as labelled rectangles in
  authored order, so the author sees the layout rather than inferring it from numbers
- WHEN a cell is drawn THEN it names the box instance it holds, or says plainly that it holds none
- WHEN a box has no cell in the active arrangement THEN the surface says it is HIDDEN, rather than
  the box silently vanishing
- WHEN a composition has arrangements but no box instances THEN the surface says what a box is and
  points at the SHIPPED way to make one
- WHEN an author needs the size convention THEN the surface states that only the plate's proportion
  inside its box is stored, and warns that reusing one box across counts of different aspect changes
  its crop
- WHEN an author looks for the background THEN the surface says it is an ordinary element of the
  main composition, and distinguishes it from the editor backdrop

- **Cross-refs:** [[D-154]] (the CONTROL defect beneath this one — a box's gizmo edited a value
  that is global across arrangements and inert at air, and was drawn where the element was not;
  D-153 makes the model explicable, D-154 makes it editable), [[B-148]] (found the same session
  and deliberately kept SEPARATE: that one is a
  missing REFUSAL — instancing one box composition twice exports two declarations with the same
  `elementId` and `sourceId` — while this one is a missing EXPLANATION; a fix for either leaves the
  other standing), [[D-152]] (this is its usability gap, not a second feature — read it first),
  [[R-057]] (the operator half, whose surface faces the same "what is on air" question),
  `openspec/changes/multibox-layout-switch/specs/designer-multibox-arrangements/spec.md` (the
  contract this surface is meant to make usable).

## [!] D-154 — a box has TWO geometry editors: the discoverable one is global AND inert, and the gizmo is drawn where the element is not ⟨priority: high — the owner could not author, and nothing on screen said why⟩

— owner decision 2026-10-14 (DESIGNER-DECISIONS, status corrections): **superseded by LOOKS**, the same decision as D-153; `setActiveArrangement` is reachable from no mounted surface.

**What:** with an arrangement active, a box's geometry lives in the arrangement's **CELL**. The
control an author naturally reaches for — the canvas gizmo, and the Transform panel behind it — went
on reading and writing the element's own `transform`, which is **one value shared by every
arrangement** and **reaches air through no route at all**.

**The owner's words, and he was right — this is not user error:**

> _"Adjusting one box in one layer affects the other layers too. It is very confusing, and it is not
> clear how the correct setting is supposed to be done."_

### The two editors

|                               | Where                                            | Scope                                  | Reaches air? |
| ----------------------------- | ------------------------------------------------ | -------------------------------------- | ------------ |
| the element's own `transform` | the **Transform panel** and the **canvas gizmo** | ONE value, shared by every arrangement | 🔴 **NO**    |
| the arrangement's **cell**    | the `CELLS` number fields                        | per arrangement                        | ✅ yes       |

`arrangementViewOf` sets `geometry[id] = {...cell}` and `applyArrangementToNodes` writes it onto the
node, so **the cell fully overrides the authored transform** for any box that has one.

### 🔴 And the authored transform is INERT — measured, not argued

The instance's authored X/Y/W/H **cancels out of the exported hole entirely**:

```
plate.scene   = instance.pos + plate.local × preScale,  preScale = instance.size / comp.resolution
boxRelative.x = (plate.scene.x − instance.x) / instance.width = plate.local.x / comp.width
boxRelative.w =  plate.scene.width / instance.width          = plate.local.w / comp.width
```

⇒ **`boxRelativeRect` depends only on the plate's rect inside the box COMPOSITION's own
resolution.** Pinned by `packages/vcg-format/tests/box-instance-transform-cancels.test.ts`, whose
discriminating case is a **non-unit `preScale`** — with an instance the same size as its composition
the cancellation is invisible, so the test instances one 960×540 composition at 960×540, at an
offset, at 480×270, and at a non-uniform 1440×270, and requires identical output. A control asserts
the SCENE rect does still track the instance, so the four equalities are reporting a real
cancellation rather than a derivation that ignores the instance.

⇒ The authored instance transform survives **only** as the **"As authored"** preview — the
composition with no arrangement applied.

### And it was visible on screen

In the owner's 3-box screenshot the rendered `cell 1` picture sat top-left while the **selection
rectangle and its handles sat somewhere else** (`925.79 × 348.63`). **The gizmo was drawn at the
authored rect; the element rendered at the cell rect.** Dragging did not move what he could see —
which alone makes the surface untrustworthy, whatever else is true.

### The shape of the fix

**ONE value, several surfaces.** A single resolver answers "does the active arrangement own this
element's rect?", and every reader and writer goes through it:

- **WRITE** — intercepted in `commitAnimatable`, the one chokepoint every geometry edit passes
  through (gizmo drag, gizmo resize, group move, Transform panel fields). Intercepting once is what
  makes "the gizmo and the `CELLS` fields are two views of one value" true by construction rather
  than by four call sites remembering to agree.
- **READ** — the gizmo, the hit-test and the Transform panel resolve the same way, so the selection
  rectangle is drawn where the element is and a click selects it there.
- **Transform panel: option (a)** — it shows and edits the CELL. Option (b) (keep the authored
  numbers, mark them overridden) was refused: it leaves two number sets on screen claiming to be the
  same thing, which is the shape this repo keeps paying for.
- ⚠ **Non-box elements are untouched.** Only a root-level composition instance that an arrangement
  positions changes; the background image and everything else keep ordinary Transform behaviour.
- ⚠ **A box with NO cell in the active arrangement is HIDDEN**, and its geometry edits are refused
  rather than falling back to the authored transform — that fall-back is this defect again, in the
  one case where it is hardest to notice.

**Acceptance:**

- WHEN an arrangement is active and a box is selected THEN the selection rectangle coincides with the
  rendered element
- WHEN that box is dragged or resized THEN the ACTIVE arrangement's cell changes and every other
  arrangement is untouched
- WHEN the `CELLS` fields are edited THEN the gizmo follows, and vice versa — one value, two surfaces
- WHEN a box has no cell in the active arrangement THEN its geometry edits are refused, never written
  to the authored transform
- WHEN a NON-box element is selected THEN Transform behaves exactly as it always did
- WHEN no arrangement is active THEN everything behaves exactly as it always did, and the surface says
  what "As authored" is

- **Cross-refs:** [[B-149]] (found in the same session — the arrangement mask punched every hole
  at the cell's POSITION and the AUTHORED SIZE. ⚠ Distinct from this item and more serious:
  B-149 REACHED AIR, opening the live layer where no box exists, while this one is a control
  defect that never left the Designer), [[D-153]] (the legibility item — **this is the CONTROL
  defect beneath it**: D-153
  makes the model explicable, D-154 makes it editable; neither fixes the other), [[D-152]] /
  [[R-057]] (the arrangement feature), [[B-148]] (the other defect found in the same area — a missing
  refusal, not a control fault).

## [~] D-155 — a Live Source with a declared aspect KEEPS it during the resize, instead of being deformed and then repaired ⟨priority: medium⟩ — IMPLEMENTED 2026-08-25 (`openspec/changes/aspect-lock-live-source/`). Linux e2e DISCHARGED: https://github.com/yasermostafaee/cg/actions/runs/32834755257 (contains `4c4880c0`; `e2e` job `success`, step RAN). Scenario-level E2E still owed — see task 6.3

— owner decision 2026-10-14 (DESIGNER-DECISIONS Q4): **(a)** — keep-aspect is NOT saved: every plate opens locked (`aspect-lock-live-source` task 3.7).

<!--
  🔴 STATUS CORRECTION, 2026-08-24 — this item was briefly marked `[~]` and it was WRONG.

  `README.md` defines `[~]` as "in progress / in review (**change implemented**, not yet archived)".
  It was set after only the OpenSpec ARTIFACTS were authored, with no product code at all. The
  heading prose said "NOT implemented" while the checkbox said the opposite — and the checkbox is
  what a scan reads, what the processing contract keys off, and what the owner checked. He found
  the mismatch by grepping the code, which is not a thing a status flag should make necessary.

  ⚠ There is no `[~]`-shaped state for "the change is authored, the code is not". `[ ]` is correct
  for that: the item is QUEUED, and the authored change is progress recorded in the heading text
  rather than in the checkbox. Do not reach for `[~]` again until code exists.
-->

**What:** When a `video-placeholder` has an `expectedAspect`, dragging any resize handle preserves
that aspect LIVE, for the whole gesture. The author stops being able to deform the plate by accident
and stops being sent to a button afterwards to undo it.

**Why:** The author's words:

> _"In the Designer, when I add a Live source and its aspect is 16:9, the resize must PRESERVE that
> aspect while I drag — not let me deform it and then make me press a button to fit it back."_

Today [[D-147]] gives the plate a declared aspect and a **Fit plate to aspect** button, and nothing
between the two: the drag is free, so every resize of a 16:9 plate is a deformation followed by a
repair the author has to remember. The declaration already exists and is already authoritative —
the gesture is simply not reading it.

⚠ **What the lock is FOR, stated because the obvious guess is wrong.** It stops background GAPS —
an author-shaped hole that does not match the feed's shape. It is **not** a crop-prevention feature:
what a mismatched aspect COSTS at runtime is a separate question and is moving (cropping today,
letterboxing on the template background under the planned fit-mode work). **Nothing in this item
depends on that, and no comment written for it may claim the lock prevents cropping.**

### Scope — and it is narrow, which must be ASSERTED and not merely intended

Applies to a `video-placeholder` whose `expectedAspect` is SET, and to nothing else. Every other
element kind, and every plate with `— not specified —`, resizes byte-identically to today. So does
any plate whose lock is OFF.

### 🔴 The constrained quantity is the EFFECTIVE aspect, and it has ONE definition

`(w · scaleX) / (h · scaleY)` — `effectiveAspect` in
[`aspect-presets.ts`](../../apps/designer/src/renderer/features/inspector/aspect-presets.ts), which
already exists and is already what [[D-147]]'s FIT and `matchesAspect` solve against. `scale` is
never written by a resize, so the solve is for `size` alone, exactly as `fitToAspect` does it.

⚠ **Golden rule 6, and it is the likeliest thing to be got wrong here.** The obvious implementation
writes `w / h` into `geometry.ts` because that file has no aspect vocabulary and importing one feels
like a layering violation. **It is not: a second spelling of "the aspect of this box" that ignores
non-uniform `scale` would call a plate 16:9 that renders at some other shape entirely** — the exact
arithmetic D-147 exists to take off the author, re-introduced one layer down. If the shape the
gesture needs is not exported from `aspect-presets.ts` yet, EXPORT IT FROM THERE.

### Where the constraint goes, and where it must NOT go

`computeRectResize`
([`geometry.ts:177`](../../apps/designer/src/renderer/features/canvas/geometry.ts)) derives `wNew`
and `hNew` INDEPENDENTLY from `RESIZE_CFG[handle].freeW/freeH` (`:202-203`) and only then turns them
into `ratioW`/`ratioH` (`:204-205`). Everything after that — the fixed-corner solve at `:210-218` —
is already correct under rotation and non-uniform element scale and is what keeps the fixed corner
still.

🔴 **So the constraint belongs BETWEEN those two steps: reshape `wNew`/`hNew`, then let the existing
code take the ratios.** If the implementer finds themselves editing the position solve, they have
gone the wrong way and the fixed corner will drift.

**Acceptance:**

- WHEN an EDGE handle is dragged on a locked plate THEN the free axis follows the pointer and the
  other is DERIVED from it, and the effective aspect stays within `ASPECT_TOLERANCE`
- WHEN a CORNER handle is dragged THEN the pointer is PROJECTED onto the constrained diagonal — the
  line through the FIXED corner whose slope is the locked ratio — and the rect is built from that
  projection
- WHEN a corner drag's pointer path CROSSES that diagonal THEN the emitted rect has NO discontinuity
- WHEN the driving axis hits `MIN_SIZE` THEN the derived axis is recomputed from the CLAMPED value,
  so the aspect survives the clamp
- WHEN a locked plate is rotated and/or non-uniformly scaled THEN the fixed corner stays exactly
  where it is, as it does today
- WHEN the plate has no `expectedAspect`, or is not a Live Source, or the lock is OFF THEN the
  resize is byte-identical to today

#### 🔴 The corner rule is PROJECTION, not "whichever extent is larger"

⚠ **CORRECTED AT IMPLEMENTATION, 2026-08-25 — this section claimed a fact that is FALSE.** It read:
_"it flips which axis drives the moment the pointer crosses the diagonal, and the box JUMPS
mid-drag."_ **Measured, it does not.** At the crossover `w / ratio === h` makes both branches of the
dominant-axis rule return the same pair, so it is CONTINUOUS there; across a sweep the largest step
between consecutive outputs was 1.76 px for the projection and 5.33 px for dominant-axis. Neither
is a jump, and a continuity test passes for both.

**The decision stands, the reason changes.** The two differ in FEEL: dominant-axis returns the
smallest box containing the pointer's larger extent (at extents `(1600, 200)` with a 16:9 lock,
`1600 × 900`), the projection the nearest point on the diagonal (`1301 × 732`). **State the
CORRECTED reason in a comment** — a justification the next reader can disprove is an invitation to
undo the decision — and **pin the choice by VALUE in a test**, off the diagonal, not by a continuity
property both rules satisfy.

#### 🔴 Do NOT port `fitToAspect`'s bottom-edge FLIP into the drag

`fitToAspect` swaps which dimension it preserves when solving for `h` would push the plate past the
bottom of the frame. **That is right for a ONE-SHOT button, where the author sees a single result,
and wrong for a LIVE gesture:** swapping which axis is preserved part-way through a drag changes the
solution the box is tracking, so the box relocates under a pointer that did not change direction. A
plate dragged out of frame stays an ordinary preflight error. (This reason was corrected with the
one above — it previously appealed to the same non-existent jump.)

⚠ **Say this in a comment next to the drag path.** The flip is RIGHT THERE in the function being
reused, and the next reader will assume it was forgotten rather than declined.

### The escape hatch — a TOGGLE, and NO keyboard override

**A lock toggle beside the aspect select in `StyleSection`'s `AspectRow`, ON by default whenever
`expectedAspect` is set.**

🔴 **NO momentary keyboard unlock, because both plausible keys are taken.** Established by reading
the gesture layer, not assumed:

| key     | already means, in the canvas                                                                                                                                                                 |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Shift` | override SNAPPING — `Gizmo.tsx:427` (resize) and `:505` (rotate)                                                                                                                             |
| `Alt`   | override SNAPPING — `CanvasOverlay.tsx:1011` (single-element move, `D-122`) and `:1113` (group move); also breaks a handle pair in `PathEditor.tsx:232`, and modifies nudge in `App.tsx:482` |

Both are the same job — bypass snapping — spelled with a different key in the move gesture than in
the resize gesture. **Overloading either with aspect-constrain would put two meanings on one key in
one canvas**, and inventing a third chord for a feature with a visible toggle is worse than having
no keyboard path at all. ⚠ **Do not invent one.** (That `Shift` and `Alt` mean the same thing in
different gestures is its own smell; it is NOT this item's to fix and must not be folded in.)

### The toggle is a SESSION preference, not authored state

**Decided: session preference.** It is a fact about how the AUTHOR works, not about the template.
Putting it in the scene means a `.vcg` that resizes differently for two people opening the same
file, and a diff on a file nobody meaningfully edited — and it would have to be schema'd, migrated
and exported for a value the runtime can never read. The aspect itself is already authored
(`expectedAspect`); the lock is only how the editor treats it.

⚠ It is a preference **per author, not per plate** — a single toggle whose state persists across
selections, like `snappingEnabled`. A per-plate session flag would be invisible state the author
cannot see the extent of.

🔴 **CORRECTED by [[B-218]], 2026-09-04 — the paragraph above shipped and was WRONG in practice.**
The owner's report: in a two-box look, setting one box to FREE changed it for every box, and in
the other looks too. The shared flag was the invisible state — an author freeing one box could not
see that every other box changed with it — and the toggle beside the SELECTED plate, showing that
plate's own state, is the visible extent. The lock is now held **per plate** (and the `CELLS`
fields per arrangement, with a toggle of their own), still session-only; the two reasons for not
persisting it stand, and whether to persist it anyway is an open decision recorded under
[[B-218]].

### The FIT button survives with a CHANGED JOB

**Fit plate to aspect** stops being the normal path and becomes a **REPAIR**: for a plate authored
before this item, or one deformed with the lock off. The label and tooltip should say so, and the
existing `already` state (`matchesAspect`,
[`StyleSection.tsx:831`](../../apps/designer/src/renderer/features/inspector/StyleSection.tsx))
should read as SATISFIED — "this plate already matches" — rather than as an action that happens to
be disabled. Today's tooltip already says the right sentence for that case; what changes is that it
becomes the ordinary state rather than the exception.

### The CELLS fields must honour it too — but NOT with the plate's aspect

**Decided: the `CELLS` number fields in `ArrangementsSection` DO get a lock, and the quantity they
lock is NOT `expectedAspect`.** Two geometry editors that disagree about one rule is the defect
class this area already has one of ([[D-154]]), so leaving the cells free would re-open it — but the
naive fix is wrong, and here is why, established from the code:

- An arrangement's cells hold **composition instances**, not plates: `boxInstanceIds` filters
  `e.type === 'composition'` (`arrangements.ts:233`). `expectedAspect` lives on a
  `video-placeholder` (`packages/shared-schema/src/elements.ts:1151`). **A cell therefore has no
  `expectedAspect` of its own.**
- A plate inside a box is nonetheless deformed by a mis-shaped cell, because `preScale` is
  computed **per axis** — `x = size.w / resolution.width`, `y = size.h / resolution.height`
  (`packages/shared-schema/src/scene-flatten.ts:319-322`). A cell whose aspect differs from the
  composition's own resolution applies a non-uniform pre-scale to everything inside it.
- **So the quantity a cell must preserve is the COMPOSITION'S RESOLUTION ASPECT.** Preserve that and
  every plate inside renders at its authored shape, whatever that is and however many plates there
  are. Lock a cell to one plate's `expectedAspect` instead and you get the right answer only for the
  special case of a box holding exactly one plate that fills its composition — and silently the
  wrong one for every other box.

**Acceptance:**

- WHEN a cell's `width` is committed on a locked arrangement THEN its `height` follows so the cell
  keeps the composition's resolution aspect, and vice versa
- WHEN the box's composition has no usable resolution THEN the cell fields behave exactly as today

### Tests — RED first, and the chain rebuilt before each reading

- an edge drag on a 16:9 plate: the effective aspect stays within `ASPECT_TOLERANCE` **across the
  whole drag, sampled at every emitted rect** — not only at the final one
- a corner drag whose pointer path CROSSES the diagonal emits NO discontinuity (**this is the test
  that proves the projection rule; a dominant-axis implementation passes every other test here**)
- the fixed corner stays put under rotation AND non-uniform scale
- `MIN_SIZE` clamping keeps the aspect
- a plate with no `expectedAspect`, and a non-Live-Source element, resize byte-identically to today
- the lock OFF resizes byte-identically to today

⚠ The last two are the ones that will be written as "it probably still works". `computeRectResize`
is shared by every element kind and by `D-110`'s keyframed-path morph rect — **assert the
byte-identity, do not intend it.**

### OpenSpec: this needs ITS OWN change, and the reason is the capability spread

It touches **three capabilities across two in-flight changes and one living spec**, and no existing
change owns even two of them:

| what                             | capability                       | owned by                                         |
| -------------------------------- | -------------------------------- | ------------------------------------------------ |
| the resize gesture               | `designer-canvas-view`           | a LIVING spec                                    |
| the lock toggle + the FIT button | `designer-live-source`           | the in-flight `live-source-multibox` ([[D-147]]) |
| the `CELLS` fields               | `designer-multibox-arrangements` | the in-flight `multibox-layout-switch`           |

Folding a canvas-gesture rule into either in-flight change would make that change's archive wait on
a feature it does not own, and `live-source-multibox` in particular is large and on-air-critical.
So: a new change with `## MODIFIED Requirements` against `designer-canvas-view` and additions to the
two in-flight capabilities. ⚠ **Do not create it silently and do not create it before the owner
schedules the item** — this line records the decision, not permission to act on it.

**Notes:** [`aspect-presets.ts`](../../apps/designer/src/renderer/features/inspector/aspect-presets.ts)
(`effectiveAspect`, `matchesAspect`, `fitToAspect`, `ASPECT_TOLERANCE`) ·
[`geometry.ts:177`](../../apps/designer/src/renderer/features/canvas/geometry.ts)
(`computeRectResize`) · [`Gizmo.tsx:443`](../../apps/designer/src/renderer/features/canvas/Gizmo.tsx)
(the single call) ·
[`StyleSection.tsx:770-884`](../../apps/designer/src/renderer/features/inspector/StyleSection.tsx)
(`AspectRow`) · `ArrangementsSection.tsx:250-260` (the `CELLS` fields).

- **Cross-refs:** [[D-147]] (the aspect declaration and the FIT button this re-purposes),
  [[B-175]] (the resize gesture read the AUTHORED transform while the gizmo was DRAWN at the
  arrangement cell — **found while scoping this item, and it lands on the same drag path**. FIXED
  2026-08-24, ahead of this item and deliberately: without it the lock would have constrained the
  authored rect while the author watched the cell, so it would have been wrong on exactly the
  multi-box templates it exists for), [[D-154]] (the two-geometry-editors defect whose shape the
  `CELLS` half exists to not repeat), [[D-122]] (the `Alt` free-placement bypass that rules out a
  keyboard override), [[D-156]] (the Shift/Alt inconsistency noticed while establishing that —
  deliberately NOT folded in here), [[B-149]] (the other place where a plate's rendered shape and
  its authored shape came apart).

### 🔴 The one correction this item's brief needed, recorded so it is not re-derived

The brief assumed the `CELLS` fields would lock to a plate's `expectedAspect`. **They cannot.** An
arrangement's cells hold COMPOSITION INSTANCES (`boxInstanceIds` filters `e.type === 'composition'`)
while `expectedAspect` lives on a `video-placeholder`, so a cell has no `expectedAspect` at all. The
plate is still deformed by a mis-shaped cell, because `preScale` is per-axis — so **the quantity a
cell preserves is the COMPOSITION'S RESOLUTION ASPECT**. That is written up as a requirement in the
change's `designer-multibox-arrangements` delta rather than only here.

## [x] D-156 — `Shift` and `Alt` are two spellings of ONE job — bypass snapping — and which one works depends on which gesture you are in ⟨priority: low⟩ — `openspec/changes/archive/2026-10-21-designer-fix-02/`

— owner decision 2026-10-14 (DESIGNER-DECISIONS Q5): **(a)** — Alt bypasses snapping in every gesture.
— **Closed in code (DESIGNER-FIX-02):** the resize and rotate gestures (`Gizmo.tsx`) read `altKey`;
move, group move and nudge already did. `Shift` bypasses nothing — removed, not aliased — and keeps
its 10 px nudge stride. The aspect-lock tooltip now says "Alt already bypasses snapping". Tests:
`resize-edge-snap.dom.test.ts` › "D-156 — Alt bypasses everything in a resize; Shift no longer does"
(incl. a Shift-held drag that still snaps), `arrangement-gizmo-read.dom.test.ts` (Alt frees the
rotation), `pixel-snap.spec.ts` unchanged (move / nudge were Alt). The pending
`aspect-lock-live-source` delta that still said "Shift … resize and rotate" was corrected.

**What:** Make ONE key mean "bypass snapping" across every canvas gesture.

**Why:** Noticed while establishing that neither key was free for [[D-155]]'s aspect lock. The
canvas has one concept — _"ignore the snap targets for this drag"_ — spelled two ways, and the
spelling depends on which handle the author happened to grab:

| gesture               | key     | where                                                  |
| --------------------- | ------- | ------------------------------------------------------ |
| resize                | `Shift` | `Gizmo.tsx:427`                                        |
| rotate                | `Shift` | `Gizmo.tsx:505`                                        |
| move (single element) | `Alt`   | `CanvasOverlay.tsx:1011` ([[D-122]], "free placement") |
| move (group)          | `Alt`   | `CanvasOverlay.tsx:1113`                               |
| arrow-key nudge       | `Alt`   | `App.tsx:482`                                          |

An author who learns "hold Alt to place freely" while dragging a box discovers it does nothing
while resizing one, and nothing on screen says why.

⚠ **This is a LOW-priority tidy, and it is filed rather than fixed for a reason.** It is muscle
memory for whoever has been using the app, so changing it is a retraining cost, not a bug fix — and
[[D-122]]'s `Alt` in particular is a documented decision with its own item behind it. **It also
must not be folded into [[D-155]]**, whose whole point at this seam is that it adds NO keyboard
binding.

**Acceptance:**

- WHEN the author holds the chosen key during ANY canvas gesture — resize, rotate, single move,
  group move, nudge — THEN snapping is bypassed for that gesture
- WHEN the other key is held THEN it does whatever else it does, and does NOT bypass snapping
- WHEN the decision is made THEN the losing spelling is removed rather than kept as an alias — two
  keys for one job is the thing this item exists to end

**Notes:** The choice between the two is the owner's; `Alt` has the wider reach today (three
gestures to `Shift`'s two) and a named item behind it, while `Shift` is the more conventional
modifier for this in other editors. `PathEditor.tsx:232` also uses `altKey`, for BREAKING A HANDLE
PAIR — a different job on a different surface, and out of scope.

- **Cross-refs:** [[D-122]] (the item that introduced `Alt` free placement), [[D-155]] (where this
  was noticed, and which deliberately adds no binding), [[D-041]] (the group move).

---

## [x] D-157 — a blocked Export goes GREY and names nothing: the offending box is not marked, the only string that names the Issues panel is unreachable, and the tooltip is on a disabled button that cannot show one ⟨priority: high⟩ · ARCHIVED 2026-10-04 (`openspec/changes/archive/2026-10-04-designer-export-block-visible/`, `RELEASE-0110-01` §0.3) (with `fix-overlap-float-residue`)

**What:** the owner reports —

> _"In the Designer, if two Live Source boxes overlap by even 1 px, or a box leaves the canvas, the
> Export button goes dead and I cannot tell why."_

Make the refusal **visible on the thing that is wrong**. Every element that is the subject of an
error-severity preflight issue is marked on the canvas, and the blocked Export button answers with the
real reason instead of going inert.

🔴 **The RULE does not change.** `live-source-overlap` was deliberately promoted from `warning` to
`error` on 2026-08-03 (`live-source-multibox` design.md §9, C8) and only `severity: 'error'` blocks an
export; `live-source-off-frame` exists because `dropFullyOffFrameForExport` used to DELETE such an
element silently. Neither is softened, and no "export anyway" escape is added. **The complaint is
about the surface, not the policy.**

### Why — the reason already exists in the data and dies on the way to the eye

Almost nothing here needed computing. All of it was already true before this item:

- **Every issue already carries the offender's id.** `liveSourceIssues`
  (`apps/designer/src/renderer/state/live-source-preflight.ts:175`) pushes
  `{ severity, code, message, elementId }`, and `label()` (`:170`) already puts the element's **name,
  else its id**, into the message text. 14 of the 15 push sites set `elementId`; the one exception,
  `look-second-group` (`:414`), is a template-level refusal with no element to point at.
- **An overlap already files TWO issues, one per participant** — `[a, b]` and `[b, a]` at `:336-349`
  (document scope) and `:387-400` (per-arrangement scope), each with its own `elementId`. So a
  highlight driven off `elementId` marks **both** offenders for free.
- **The messages are already good** and are not rewritten: _"Live Source "X" overlaps "Y". Each is
  composited on its own CasparCG layer, so overlapping holes put two live sources over the same pixels
  and which one shows is a z-order accident."_
- **The issue list is already LIVE** — `useIssues` (`apps/designer/src/renderer/hooks/useIssues.ts:11`)
  re-runs the preflight on every scene change, debounced 200 ms. A canvas mark driven off it clears the
  instant the author fixes the geometry, with no new plumbing.

### 🔴 What was measured about the SURFACE — the task-0 finding

- **`IssuesPanel` has exactly ONE mount in the repo**: `StatusBar.tsx:117`, rendered `embedded` inside
  a `Modal` gated on local `issuesOpen` state. It is never visible by default.
- **The only control that can open it is the status-bar pill** (`StatusBar.tsx:57-73`), which is itself
  conditionally rendered — it exists only while `issues.length > 0`. The door appears and disappears
  with the problem rather than being a stable place an author learns to look. It sits in the bottom-left
  wearing the **same `s.pill` class** as the inert fps / duration / resolution chips beside it,
  differing only by an inline colour.
- **`IssuesPanel`'s own non-embedded branch (`IssuesPanel.tsx:71-82`, the bordered "ISSUES" section) is
  DEAD CODE** — no caller passes anything but `embedded`. ⚠ `live-source.spec.ts:57` still carries a
  comment asserting that a sidebar Issues panel exists; it does not.
- **Click distance: 1 click to READ the message, 2 to reach the box — and never both at once.**
  Clicking an issue row selects the element **and closes the modal** (`IssuesPanel.tsx:92-97` +
  `StatusBar.tsx:117`'s `onPick`), so the author can never see the explanation and the offending box on
  screen together.
- **`!hasComp` is ORed into the same boolean** (`CompositionActionBar.tsx:41`), so with no composition
  active the Export button is grey with **no issues at all** — hence no pill, hence no explanation
  reachable by any number of clicks.

### 🔴 And the two strings that were supposed to explain it cannot appear

1. **The `window.alert` is unreachable.** `CompositionActionBar.tsx:59` and `:69` say
   `Export blocked: N validation error(s) in Issues panel.` — the only text in the app that names the
   Issues panel. But `errorCount > 0` is what sets `disabled` on the same buttons in the same render
   (`:41`, `:101`, `:116`), so `onClick` can never fire while the alert's condition holds. **It reads
   as coverage and is dead.**
2. **The tooltip cannot render either.** `title="Resolve validation errors first"` (`:104`, `:120`)
   sits on a **natively disabled** `<button>` — browsers suppress `title` tooltips on disabled form
   controls, and the app's own `InputTooltip` resolves off `pointerover`, which disabled controls do
   not dispatch. Even if it did show, it names no count, no element and no destination.

⇒ **This is the pattern this repo has already named three times, verbatim: [[B-141]], [[B-143]] and
[[B-144]] — _"the system knows something and does not say it"._** [[B-146]] states the cost:
_"A control that silently does nothing is the worst of the three outcomes."_ No new label is minted.

### The decision on the Export button — option (b), and the reason is measurable

The two candidates were (a) keep it disabled and enrich the tooltip, or (b) stop disabling it and
answer the click with the real refusal.

🔴 **(a) is not implementable on this control.** Its entire delivery mechanism is a `title` on a
disabled button, which — as measured above — the browser suppresses and the app's own tooltip cannot
see. Enriching a string that never renders would reproduce exactly the defect this item exists to
remove, one layer up.

**DECIDED: (b).** The error-blocked buttons stay visibly refused (`aria-disabled="true"`, so assistive
technology still hears "unavailable") but remain clickable, and the click:

- **opens the Issues panel** — the one-click route from the button the author actually pressed to the
  full message, and
- **selects the offending elements**, so the canvas marks are the thing under the cursor.

⚠ The refusal is delivered by opening the panel rather than by a toast, deliberately: `showNotice` is a
5-second transient and [[B-173]] already records that designed refusal sentences need longer than that.
A short notice names the count and the first offender; the panel holds the full text for as long as the
author wants it.

⚠ **`!hasComp` keeps a genuinely `disabled` button** — there is no composition to export and no issue
to explain, so there is nothing for a click to say.

**Acceptance** — each bullet is written to become one OpenSpec `#### Scenario`:

- WHEN an element is the subject of an ERROR-severity preflight issue THEN it is marked on the canvas
  with the design system's `danger` treatment, whether or not it is selected
- WHEN two Live Sources overlap THEN **BOTH** participants are marked, not just one
- WHEN the author fixes the geometry THEN the marks clear without any further action
- WHEN a box is marked THEN the mark carries a NON-CHROMATIC signal too — an icon badge and an
  accessible description naming the problem — so colour is not the only channel
- WHEN the Export is blocked by validation errors THEN the button is NOT inert: clicking it opens the
  Issues panel and selects the offenders, and the refusal names the count and the first offender
- WHEN the Export is blocked THEN no unreachable string remains in the component
- WHEN there is no composition open THEN Export is genuinely disabled and says so, since there is
  nothing to explain
- WHEN a composition has no error-severity issues THEN nothing is marked and Export is live

### Notes

- **Priority `high`** because the author cannot proceed and nothing on screen says why — the same
  standard [[D-154]] was rated at (_"the owner could not author, and nothing on screen said why"_).
- **The mark is a DESIGNER-SIDE overlay, not a change to the rendered plate.** The plate's visible box
  on the canvas is painted inside the preview iframe by `@cg/template-runtime`; a mark added there
  could not be asserted in the same test as the rule, because the two live in different workspaces with
  different DOM environments. As a designer overlay in the `canvas-surface` frame box, rule and surface
  are one test — which is what this item's tests do.
- **The colour is the existing `danger` token** (`renderer/theme.ts:34`, `#F87171`), whose own comment
  says _"red is reserved for real errors"_. Nothing on the canvas used it before: the canvas's other
  chromatic signals are the sky selection outline, the snap guides and the marker colours. ⚠ The
  status-bar pill uses an inline `#fda4af` rose, which `theme.ts:8` says is _"sacred to the Runtime"_ —
  an existing inconsistency, not touched here.
- ⚠ **A second, separate defect was found while reading the geometry and is filed as [[B-180]]** — the
  overlap rule is violable INVISIBLY. Do not fold it in.
- **Cross-refs:** [[B-141]] / [[B-143]] / [[B-144]] / [[B-146]] (the named pattern); [[B-173]] (the
  toast's life, which is why the refusal is not a toast); [[D-154]] (canvas chrome drawn where the
  element is not); [[B-180]] (the invisible-overlap defect); [[D-137]] (the Live Source element and the
  overlap rule).
- The number was verified free by the heading sweep immediately before this heading was written:
  highest `D-` heading was **`D-156`**; `D-001` … `D-156` contiguous with no gaps; a whole-tree
  `git grep` for `D-157` returned only [b-number-registry.md](b-number-registry.md)'s own "next free"
  pointers, never a heading; `D-158` returned nothing at all.

### ⚠ Why this is still `[~]` and not `[x]` — audited 2026-08-29, tick deliberately NOT flipped

Asked directly whether this item is finished. It is finished as WORK and is not finished as
BOOKKEEPING, and in this repo those are two different marks:

| checked                                                   | result                                                                                                                                                              |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `openspec/changes/designer-export-block-visible/tasks.md` | **19 ticked, 0 unticked**                                                                                                                                           |
| the Linux `e2e`                                           | **DISCHARGED** — run [32957665797](https://github.com/yasermostafaee/cg/actions/runs/32957665797) on `340e98c7`, `E2E (Playwright)` **RAN** and concluded `success` |
| `92d0fd9c` (the discharge record) on `origin/dev`         | yes — verified ancestor                                                                                                                                             |
| the change directory                                      | **still in `openspec/changes/`**, not `openspec/changes/archive/`                                                                                                   |

⇒ **`[x]` means ARCHIVED here** (workflow step 7), and archiving is the one step CLAUDE.md says
must wait for the owner's confirmation. Nothing else remains: the moment that confirmation comes,
`pnpm openspec archive designer-export-block-visible -y` folds the spec in and this flips to `[x]`
in the same docs-only commit.

⚠ Recorded rather than silently left, because a `[~]` with every task ticked and its e2e discharged
looks indistinguishable from a `[~]` that is genuinely unfinished — and the next reader would spend
the same audit working out which one it is.

---

## [x] D-158 — parts of the background (the neon frame's corners, the `LIVE STREAM` title bar) should appear OVER the live box instead of being covered by it ⟨priority: medium⟩ — ANSWERED WITHOUT A FLAG, 2026-09-04 (`DESIGNER-FIX-0902` §3): over-the-picture artwork is its own template on a bank row, not an element inside a look. No change dir — documentation only, no code

**What:** the request as made — some artwork of a plate-bearing template should draw ON TOP of
the live picture rather than sit beneath it.

**Why:** a neon frame whose corners overlap the picture, a title bar across the top of a live box —
ordinary broadcast furniture.

### The August design is obsolete, and the reason is recorded so it is not rebuilt

The design agreed in August was a per-element _"draws over the picture"_ flag whose whole
mechanism was subtracting those elements from a **punched hole** in the page above the plates.
**That hole no longer exists.** The single-clock reorder (`a7976e14`, 2026-09-01,
`openspec/changes/single-clock-look-switch/`) retired the mask and moved the plate-bearing page
BELOW its plates. Verified against the tree on 2026-09-04: no exported `liveSourceMask`,
`MaskHole`, `LiveSourceMask`, `sceneMaskHoles`, `intersectPunches` or `PlateFits` symbol remains
anywhere under `packages/`, `tools/` or `apps/`; `live-source-punch.ts` and its test, plus
`live-source-mask.test.ts`, `transition-mask.test.ts`, `overlap-residue.test.ts`,
`arrangement-hole-size.test.ts` and `unit-b-prime-mutators.test.ts`, were deleted in that commit.
What survives are tombstone comments naming the removal (`scene.ts:769`, `scene-flatten.ts:346`,
`:458`, `runtime.ts:536`, `arrangement-view.ts:27`, `vcg-format/live-sources.ts:155`) and the skew
harness's own scene notes (`tools/skew-harness/src/scene.ts:27`, `:48`, `:68`, `:169`, `:203`),
which still describe `sceneMaskHoles` in the present tense — stale prose in a measuring instrument,
not a mechanism. There is no hole to subtract an element from.

### The runtime's answer, verified against the client's packages

[[B-195]] (`bugs-runtime.md`, 2026-09-01) audited the client's twelve packages with the product's
own flattening: **exactly one** (`3ghab.vcg`) has live plates, and **the other eleven ARE the
over-the-picture furniture, already authored as separate templates** — `ارم-روی-انتن`,
`زیرنویس-روی-انتن`, `نوار-خبر-روی-انتن`, `توالی-خبر-روی-انتن`, `میانبرنامه-روی-انتن`,
`zirnevis-white` (`.vcg` and `.cgproj`), `logo1`, `parcham`, `pen`, `text`. The count of elements
whose geometry is tied to a plate's rect was **zero**. Re-checked 2026-09-04 against the folder
the audit read (`…\Desktop\temp\cg templates exports`): the same twelve files are there, dated as
the audit recorded. Under the reorder the bank rows (`70–99`) already sit ABOVE the live band, so a
furniture package on its own row draws over the pictures with no flag and no mask — that is the
`runtime-live-source-routing` delta's _"A furniture package still draws over the pictures"_
scenario in `single-clock-look-switch`.

**So no flag is built.** The answer is recorded where a template author and an operator will find
it: `docs/designer-guide/README.md` §"Live boxes, and artwork that must appear over the picture"
and `docs/operator-guide/README.md` §"Artwork over the live picture is its own row".

### ⚠ The one shape that would bring the old design back — a KNOWN FUTURE REQUEST, not work

A super positioned **under a particular guest box** — geometry tied to a plate's rect, which must
move on the same frame the fills move (`B-195`'s CLASS 1). Nothing like that is built, and its
severity would not be the old one: on an overlay row a late element is a graphic arriving one
frame late, **not a black hole**. The owner confirmed on 2026-09-01 that supers over a guest are
coming; when a per-box super is asked for, it is a new item, and this note is where it starts.

### Designer surfaces that still describe the retired mechanism — REPORTED, not redesigned

None suggests a "draws over" flag exists or is coming; all still describe the hole the page no
longer punches, and one implies the template cannot draw over the picture at all:

| where                                                  | the string                                                                                                                                        |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ArrangementsSection.tsx:104` (mode label)             | `Fade — the mask dissolves (cheapest)`                                                                                                            |
| `ArrangementsSection.tsx:242` (move hint)              | _"anything else drifts the picture off its hole while it travels"_                                                                                |
| `ArrangementsSection.tsx:380` (callout)                | _"a plate in one declares no hole and punches none"_                                                                                              |
| `ArrangementsSection.tsx:423`, `:431` (how boxes work) | _"the hole is that fraction of whatever cell the box lands in"_, _"the plate is a hole filled edge-to-edge"_                                      |
| `StyleSection.tsx:715-721` (Live Source hint)          | _"the hole paints nothing on air, and the picture is composited on a layer behind it … the frame … sits entirely outside the hole"_               |
| `StyleSection.tsx:794-795` (Frame row hint)            | _"The frame is painted by the TEMPLATE, outside the hole — it never covers the live picture"_ — true in effect under the reorder, wrong mechanism |

A follow-up item may re-word them against the reorder; this one does not (the brief: report, do
not redesign). ⭐ **Re-worded 2026-09-05 under [[B-220]]** (`DESIGNER-FIX-0905` §1), which also
found that five of the six sit in a section `InspectorPanel` never mounts, and five more Designer
strings — the preflight refusals — that this table did not list.

- **Cross-refs:** [[B-195]] (the audit), `single-clock-look-switch` (the reorder), [[B-194]] (the
  affordability number the audit corrected), `C-015` (the layer bands).
- **Number:** highest `D-` HEADING was `D-157`; `git grep -n "D-158"` returned only `D-157`'s own
  sweep note (_"`D-158` returned nothing at all"_), never a heading. ⚠ The registry's last dated `D-`
  sentence (2026-08-24) still reads _"Next free: `D-157`"_ — it was written before `D-157` was
  filed and never advanced, so HEADINGS and the pointer DISAGREE by one; the headings win and
  `D-158` is taken here. Recorded in the registry's 2026-09-04 entry.

## [x] D-159 — the Inspector explains in prose what it could express in state ⟨priority: high — the owner's words: "long and small and unreadable"⟩ — FILED AND CLOSED IN CODE 2026-09-05 (`DESIGNER-FIX-0905`; `openspec/changes/inspector-state-over-prose/`); Linux `gate:e2e` DISCHARGED for `c305f9ad` — <https://github.com/yasermostafaee/cg/actions/runs/33921378832> (`E2E (Playwright)` RAN, 621 s, `success`) — archived 2026-10-04 (`openspec/changes/archive/2026-10-04-inspector-state-over-prose/`); status corrected by DESIGNER-TRIAGE-01

**What:** the Inspector's explanatory paragraphs become STATE where they can — a control the mode
ignores is withheld (present, disabled, its reason as its own tooltip), a degenerate value reads as
degenerate, a fact is a field, and no paragraph restates a placeholder. What is genuinely worth
reading once moves behind an `i` into the shared modal at reading size; a state and its remedy stay
inline, short, beside their control, at one legible default; a refusal stays inline and louder.

**Why:** the owner photographed seven blocks — Playout, Video, Live Source / fit, Frame, Sequence,
Looks and the home cards — and named the symptom _"long and small and unreadable"_. The root cause
is not length: the UI explains in prose what it could express in state. _"Hold loop (frames 38 → 38) has no playback effect here: a manual hold waits for the operator…"_ is a control that should
read `inert`; _"Opacity and filters are withheld…"_ is a paragraph standing in for two controls
that were simply absent; the sequence paragraph repeated, word for word, the placeholder of the
field directly above it.

**Acceptance:** the `#### Scenario`s of the change's six spec deltas (`designer-inspector`,
`designer-live-source`, `designer-playout-lifecycle`, `designer-video-element`, `designer-shell`,
`designer-multibox-arrangements`).

### §3 — the sweep, and how the prediction came out

The prompt predicted **35–60** explanatory prose blocks. Counting rule: a rendered paragraph,
caption or callout of one or more sentences that EXPLAINS (teaches, states a mechanism, a
constraint, or a state and its remedy). Not counted: bare labels ("Which content closes the
graphic?"), bare empty states with no explanation ("No fields."), pure numeric readouts, modal
bodies (already reading-size) and tooltips (already on a control).

| where                                         | blocks | of which changed here                                                                                                                                                    |
| --------------------------------------------- | -----: | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Inspector — Live Source, Frame, Transform     |      2 | 2 (state line + `i`; controls withheld; frame colour withheld at 0)                                                                                                      |
| Inspector — Video, Lottie, follow, clamps     |     19 | 4 (provenance → fields; follow state; phase-marks state + `i`; `drives hold` withheld)                                                                                   |
| Inspector — Ticker, Clock, Sequence, Repeater |      6 | 5 (three time-driven → state + one `i`; sequence duplicate deleted + `i`; repeater → field)                                                                              |
| Inspector — Dynamic / Data, Keyframe          |      6 | 0 (state + remedy, left inline)                                                                                                                                          |
| Playout                                       |      7 | 3 (hold loop row + `i`; static caption + `i`; content-start caption shortened)                                                                                           |
| Looks                                         |      6 | 5 (summary + two hints → `i`; two empties → one line; refusal block louder)                                                                                              |
| Home cards                                    |      5 | 5 (badge derived from the scene + one line)                                                                                                                              |
| Preview modal / fields panels                 |      5 | 0                                                                                                                                                                        |
| Left-rail panels, timeline, landing empties   |      5 | 0                                                                                                                                                                        |
| **Reachable total**                           | **61** | **24**                                                                                                                                                                   |
| Arrangements section — **never rendered**     |     22 | 5 (the `D-158` strings, §1) — ⚠ recounted under [[D-160]] (2026-09-05): **20** paragraphs, **18** explaining; of the five, four are blocks and one is a `<select>` label |
| **Grand total**                               | **83** |                                                                                                                                                                          |

⚠ The reachable count lands at the prediction's upper edge; what carries the grand total past 60 is
a section `InspectorPanel` does not mount (22 blocks — recounted under [[D-160]] as 20 paragraphs,
18 of them explaining — including an eight-paragraph "How boxes and backgrounds work" collapsed by
default). The Video / Lottie count is high because the follow
window's seven clamp warnings are seven separate conditional blocks, each a state and its remedy —
they stay inline by the rule. Reported as measured, not fitted.

### Sentence by sentence — the seven sampled contexts

| sentence                                                                             | kind             | went to                                           |
| ------------------------------------------------------------------------------------ | ---------------- | ------------------------------------------------- |
| Hold loop (frames 38 → 38) has no playback effect here                               | state            | the row's tag `inert` / `empty`                   |
| a manual hold waits for the operator to stop it, so the hold source is ignored       | state + remedy   | inline, one line                                  |
| Pick auto-out or loop-cycle to activate the loop                                     | remedy           | inline                                            |
| (Not the transport's preview loop, and not Loop cycle, which repeats the whole …)    | teaching         | the `i` ("The three loops")                       |
| Following nothing yet — this composition has no out-point                            | state            | inline, tagged `inert`                            |
| so there are no lifecycle anchors to derive the window from, and the clip behaves…   | mechanism        | the `i` ("Following the composition")             |
| Set an out-point in the Playout section to activate follow                           | remedy           | inline                                            |
| A plate is static and axis-aligned                                                   | state            | inline                                            |
| its rect is sent to CasparCG once, as a fixed box                                    | mechanism        | the `i` ("Live plates on air")                    |
| so rotating or animating it — or a parent — would slide the live picture out         | constraint       | ON the rotation control (tooltip); the `i`        |
| Opacity and filters are withheld for the same reason                                 | constraint       | ON the opacity control and the Filter header      |
| the hole paints nothing on air, and the picture is composited on a layer behind it   | mechanism, STALE | the `i`, corrected (page below; no hole)          |
| The frame below is the one thing this element draws, and it sits entirely outside…   | teaching, STALE  | the `i`, corrected                                |
| The frame is painted by the TEMPLATE, outside the hole — it never covers the picture | mechanism, STALE | the `i`, corrected                                |
| it does not move the rect CasparCG is given                                          | mechanism        | the `i`                                           |
| A width of 0 means no frame; the colour is kept                                      | state            | the colour field, withheld at 0 with this reason  |
| A composition item rotates a one-element clock/logo or a composed layout…            | teaching         | the Items section's `i`                           |
| its live content (a clock) keeps ticking                                             | teaching         | the `i`                                           |
| Give a text item a data key to make it operator-editable; without one it's static    | DUPLICATE        | deleted — the field's placeholder already says it |
| One multi-frame group                                                                | teaching         | the Looks `i`                                     |
| Sources are not declared here — this list is what the plates use…                    | teaching         | the `i`                                           |
| Two looks using the same source start on the same input…                             | teaching         | the `i`                                           |
| No sources yet. Point a plate at one…                                                | state + remedy   | inline, one line                                  |
| In the order the plates first use them. A source disappears when…                    | mechanism        | the `i`                                           |
| No looks yet.                                                                        | state            | inline                                            |
| A look is a full sub-scene — … exactly one look is on air at a time (the switch is…) | teaching         | the `i`                                           |
| Open a look to author it — … Double-clicking a look on the canvas opens it too       | teaching         | the `i`                                           |
| N issues — export will refuse + rows                                                 | refusal          | inline, LOUDER (0.8rem heading, 0.76rem rows)     |
| From "…webm" (480×270, conformed 30→50 fps)                                          | facts            | four labelled rows                                |
| the five home-card descriptions                                                      | differentiator   | removed; the derived badge remains                |

### Hiding vs disabling — the choice per control

Recorded in the change's `design.md` §1. In one line: rotation, opacity, the Filter section, the
frame colour at 0 and `drives hold` without an out point are **disabled with their reason**;
keyframe diamonds stay **absent** (no place to carry a sentence — the withheld rows and the `i` say
why the plate is static); the hold loop and the follow are **state rows** (readouts, not controls);
`Pin content start` stays **enabled** under manual / static because the marker is a promise about
time the entrance leg honours whatever the mode.

### What is visually checkable, and what is not

Checkable in the running app: every withheld control (dimmed row, `not-allowed` cursor, the
tooltip), every `i` (the modal at 0.9rem), the hold loop's tag, the video's four provenance rows,
the badge on each home card, the Looks panel's **Make it a look** rows. NOT checked visually by
this session: the legibility judgement itself — the sizes are pinned in `prose.css.ts` and the
DOM/E2E tests assert content and state, not rendered pixels; whether 0.76rem at a 46ch measure
reads well in the owner's window is the owner's read.

### Not in scope, and seen

- ⚠ **Localisation:** the starter labels are Persian and card descriptions are absent; playout
  badges and Inspector strings remain English. The mixed-language surface is wider than the cards
  (every panel). Reported, nothing else changed.
- The clock's format-token legend stays inline (consulted every time a format is typed).
- [[B-197]] (rounded corners on a plate) is named in the Live Source `i` as having no home yet;
  nothing about it changes.
- Nothing in `@cg/template-runtime`, the bridge or the wire.

- **Cross-refs:** [[B-219]], [[B-220]], [[D-158]], [[D-137]] (the plate's withheld controls),
  [[D-133]] (the hold loop), [[D-119]] (the starter cards).
- **Number:** highest `D-` HEADING was `D-158`; `git grep -n "D-159"` returned only the registry's
  own "Next free" pointer; `D-160` appears twice in `docs/handoff/` as a DOCUMENTED PHANTOM (session
  AX's widening sweep), never a heading. The dated pointer reads `D-159` — headings and pointer
  AGREE.

## [ ] D-160 — `ArrangementsSection` is neither dead code nor pending work: it is one line of `P2.DEL`, the owner-gated A′ deletion whose gate the tree now shows as MET — and the owner's 2026-09-05 "no transitions" decision turns that task's two PARKED rows into DELETE rows ⟨priority: medium — nothing an operator can reach is wrong; what is wrong is an open `[ ]` whose scope is stale and whose gate nobody has read against the plant record⟩ — FILED 2026-09-05 (`ARRANGEMENT-DEADWOOD-01`); nothing deleted in this session, by the brief's own gate

**What:** execute `openspec/changes/multibox-layout-switch/tasks.md` §1b **P2.DEL** as ONE change —
the arrangements schema, the `.vcg` carrier, the runtime view, the four disabled Designer
components (`ArrangementsSection`, `ArrangementElementSection`, `ArrangementPicker`,
`ArrangementCellOverlay`), the arrangements slice, the skipped `arrangements.spec.ts` and the
pinned tests, per `design.md` §14.4's DIES table — **with the two PARKED rows of that table
deleted rather than re-homed**: the `fade` / `move` arms of `ArrangementTransitionSchema`
(`packages/shared-schema/src/arrangements.ts:69-83`) and `hideDuringTransition`
(`packages/shared-schema/src/elements.ts:149`). Until that session, `ArrangementsSection.tsx`
stays byte-for-byte as at `cc13abca`: no partial deletion, no string edits.

**Why:** `ARRANGEMENT-DEADWOOD-01` asked one question — _can `ArrangementsSection` be deleted
whole, or does something reachable depend on it?_ — and the tree's answer is the third thing:
nothing reachable depends on it, and it still cannot go alone. It was retired on 2026-08-19 by
**disabling its entry points** (owner: _"DISABLED, not deleted … so a bug in the new surface cannot
strand the owner"_, `InspectorPanel.tsx:92-94`) with an explicit `[ ]` deletion task gated on
_"once the owner has authored a real template on the new path"_ (`tasks.md:178-186`). That gate is
now met by the plant record: [[B-216]]'s check reads the owner's `3ghab.vcg` on layer 9 with active
look `look-3` and three plates seated (`bugs-runtime.md:9928`). So `P2.DEL` is **due**, not
deferred. And the owner decided on 2026-09-05 that _"switching between boxes needs no transition —
the way it works now is correct and sufficient"_, which retires the "animated phase" the two PARKED
rows were waiting for. Deleting the section by itself would half-execute `P2.DEL`, leave its
stylesheet (shared with `ArrangementElementSection.tsx:73`), its store mutators, its schema arms and
the carrier field (`packages/vcg-format/src/live-sources.ts:140`, `transition: a.transition`) in
place, and put the checklist one item out of true. The brief's own rule applies: _do not
half-delete_.

**Acceptance:**

- `P2.DEL` lands as one change and one commit family, ticked in `tasks.md` with its Linux
  `gate:e2e` run URL; `design.md` §14.4's PARKED rows are struck with a pointer here; Stage G
  8.2–8.9 are struck as WITHDRAWN (owner decision 1, 2026-09-05), 8.1 and 8.10 untouched.
- `git grep -n -E "ArrangementTransition|hideDuringTransition|ArrangementView|arrangementViewOf"`
  returns nothing under `apps/`, `packages/`, `tools/` except archived docs; the `.vcg` manifest
  no longer carries `transition` (a format change — flag class 1, export path).
- The session that does it names its hard stops out loud: `packages/template-runtime` (air path),
  `packages/vcg-format` (export), `packages/shared-ipc` (the bridge contract) — flag classes 1
  and 3 of `CLAUDE.md`'s commit-and-merge policy — and owes an authoritative Linux `e2e`.
- Nothing visual changes for the operator: every surface `P2.DEL` deletes is already unmounted.

### §1 — state, established before anything else (anchors)

1. **File / export / imports / the mount proof.** `apps/designer/src/renderer/features/inspector/ArrangementsSection.tsx:48`
   exports `ArrangementsSection`. A tree-wide `git grep -n "ArrangementsSection"` finds **no import
   of the export anywhere**; the only import naming the file is
   `ArrangementElementSection.tsx:6`, which pulls the STYLESHEET (`ArrangementsSection.css.js`) for
   one class (`cls.hint`, `:73`). `InspectorPanel.tsx` imports `LooksSection`, `PlayoutSection` and
   the rest (`:1-24`) and never this module; `SceneInspector` renders `<LooksSection>` where the
   comment at `:92-94` records the disable. A component with zero import edges cannot mount under
   any condition — there is no lazy import, no string-keyed component map and no route naming it.
   **The `DESIGNER-FIX-0905` claim is PROVED, not repeated.** The three siblings are in the same
   state: `ArrangementPicker` (`CanvasArea.tsx:933`, comment only), `ArrangementCellOverlay`
   (`CanvasOverlay.tsx:783`, comment only), `ArrangementElementSection` (no importer at all).
2. **The "tombstone" in `arrangement-view.ts`.** `packages/template-runtime/src/arrangement-view.ts:8-18`
   is a block comment — _"`single-clock-look-switch` — `liveArrangementView` IS GONE, with its one
   consumer … there is one computation left, on the bridge's side, so the read-back has nothing to
   reconcile"_ — and `:20-36` is the doc comment of `applyArrangementToNodes`, which still names
   `sceneMaskHoles`. Both are **comments**: not a type, not a switch arm, not a dead branch, not a
   persisted field; nothing reads them at runtime. ⚠ **They are epitaphs for the MASK
   (`a7976e14`), not for a transition** — `D-158` lists this file at `designer.md:5237`
   (`arrangement-view.ts:27`) among the mask tombstones. What the file holds that RUNS is
   `applyArrangementToNodes` (`:52`), called from `runtime.ts:480` and driven by the Designer
   preview (`preview.ts:662`, `:1002`) — an air-path function `P2.DEL` deletes whole. Untouched
   here on both counts.
3. **Pending work — cited, not "nothing".** (a) `multibox-layout-switch/tasks.md:178` `- [ ] P2.DEL`,
   the code deletion of this section and its family. (b) `tasks.md:1433` Stage G — _"the
   transition modes (§13.5)"_ — `[ ] 8.2` … `[ ] 8.9`: the `linear` contract, the mode set, a
   mask-luminance fade, a `clip-path` move, the background crossfade. (c) `design.md:2323-2324`,
   two PARKED rows: the `fade` / `move` arms _"carry to looks unchanged when the animated phase
   arrives"_; `hideDuringTransition` _"not deleted (the animated phase re-reaches it)"_ — and the
   schema says the same at `elements.ts:140-148`, _"What un-parks it: an ANIMATED look-switch
   mode"_. (d) Spec scenarios in the change delta
   `multibox-layout-switch/specs/designer-multibox-arrangements/spec.md:127`, `:139` — _"entered
   with a fade"_, _"entered with a move"_. No living spec exists under
   `openspec/specs/designer-multibox-arrangements/` (`git ls-files openspec/specs` has no
   `arrang*`). (e) Tests pinning the transition arms: `packages/shared-schema/tests/arrangements.test.ts`,
   `packages/shared-schema/tests/looks.test.ts`,
   `packages/vcg-format/tests/live-source-arrangements.test.ts`. (f) `docs/prd/runtime.md:3135` —
   _"Transition modes: cut in v1, full stop … PARKED for the animated phase"_. (g) Work done ON
   the unreachable panel after it was unmounted: `4c4880c0` (D-155, 2026-08-25), `645c171a`
   (B-218, 2026-09-04 — the CELLS keep-aspect toggle, `aspect-lock-live-source/tasks.md:56` `[x]
4.1`) and `cc13abca` (B-220, 2026-09-05). Last meaningful touch: **2026-09-04**. (h) The E2E
   `apps/designer/tests/e2e/arrangements.spec.ts:9` skips wholesale, _"deleted with P2.DEL"_.
4. **The count, measured.** `ArrangementsSection.tsx` at `cc13abca` (HEAD's content, and the
   commit that made the count) holds **20** `<p>` elements: `empty` 1, `summary` 1, `hint` 4,
   `calloutHead` 1, `calloutBody` 8, `calloutWarn` 4, the box row 1. Under `D-159`'s own rule
   (paragraphs that EXPLAIN; bare state lines excluded) **18** count — `:376` _"N cells have no box
   yet"_ and `:401` _"This arrangement has no boxes to place."_ are state lines. **22 is not
   reproducible** from the file; `D-159` §3 carried it (`designer.md:5335`, `:5339`) and now points
   here. Of `D-158`'s five strings, **four** are prose blocks (`:251-253`, `:417-421`, `:459-465`,
   `:466-472`) and **one is a `<select>` option label** (`:112`) — so "five of the blocks" is four
   blocks and one label. ⚠ The label no longer reads _"Fade — the mask dissolves"_: [[B-220]]
   rewrote it to _"Fade — the boxes cross-fade; the pictures cut (cheapest)"_ in `cc13abca`.

### §2 — the verdict, flat

**Neither.** Nothing reachable depends on it, and it is not deletable alone. The compile graph
makes the first half safe: `InspectorPanel` switched to LOOKS by removing the import, so the module
has **no in-edges**, and its one out-edge that matters (the stylesheet) lands in a sibling that is
equally unmounted. The second half is what `P2.DEL` is for: this section is one of **four**
components retired as a set; it alone calls seven store mutators
(`apps/designer/src/renderer/state/slices/arrangements.ts` — `addArrangement`, `removeArrangement`,
`renameArrangement`, `setArrangementDefault`, `setArrangementCell`, `setActiveArrangement`,
`setArrangementTransition`); it alone WRITES the `fade` / `move` arms, which are pinned by three
test files and exported into the `.vcg` carrier. Looks deletable, must stay this session: the
stylesheet (the sibling's `cls.hint`); `arrangements.spec.ts` (skipped, and it also covers the
picker and the overlay); the slice; `ArrangementTransitionSchema` + `CUT_TRANSITION`;
`hideDuringTransition` (`resolveVisibility`'s third input, `visibility.ts:76`, reachable); the
runtime view (`runtime.ts:480` is live); the two comments in `arrangement-view.ts` (air path).

### Two owner decisions, recorded 2026-09-05, and what each reaches

1. **No transitions between boxes** — _"the way it works now is correct and sufficient."_ The
   "animated phase" is not deferred; it will not be built. What that retires, beyond this section's
   unreachable mode labels and hints: the PARKED rows above, Stage G 8.2–8.9, the two spec-delta
   scenarios, the `runtime.md:3135` row, `design.md` §13.4 / §13.5, and the `linear` contract
   (§12.2). `P2.DEL` is the change that acts on it; a note beside `P2.DEL` and Stage G points here.
2. **Multi-language is deferred and will cover BOTH apps.** No string was translated, normalised
   or wrapped in this session; the read-only inventory below is the only localisation work done.

### Read-only string inventory for the deferred multi-language pass (owner decision 2)

Counting rule: a heuristic tally of user-visible string SITES per module — JSX text runs, labelled
attributes (`title`, `aria-label`, `placeholder`, `label`, `alt`), and sentence-shaped literals
(three or more words) in `.ts` files, comments stripped, tests and `.css.ts` excluded. Rough by
design; the KIND column is the finding. Nothing was changed.

| where user-visible strings live                                       | file / module                                                                                                                            | rough count                                                  | kind                                                                                                                                                                                               |
| --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Designer** — Inspector panels (Style, Playout, Looks, Dynamic Data) | `apps/designer/src/renderer/features/inspector/` (33 files; `StyleSection.tsx` ≈ 220 alone)                                              | ≈ 470 reachable + 61 in the unmounted Arrangements           | prose blocks · labels · tooltips · badges · the `i` modal bodies                                                                                                                                   |
| Designer — live-source preflight refusals                             | `apps/designer/src/renderer/state/live-source-preflight.ts`                                                                              | ≈ 34 sentences                                               | refusal / error messages (multi-line template literals with interpolated names)                                                                                                                    |
| Designer — shell, toolbar, transport, status bar, shortcuts           | `features/shell/`, `features/status/`, `features/tools/`                                                                                 | ≈ 120                                                        | labels · tooltips · one prose modal (`ShortcutsModal.tsx`, ≈ 24)                                                                                                                                   |
| Designer — canvas, overlay, background control                        | `features/canvas/`                                                                                                                       | ≈ 85                                                         | tooltips · labels · a few hints                                                                                                                                                                    |
| Designer — fields, list editor, preview forms                         | `features/fields/`                                                                                                                       | ≈ 97                                                         | labels · placeholders · tooltips                                                                                                                                                                   |
| Designer — assets, video import, shared library                       | `features/assets/`, `features/sharedLibrary/`                                                                                            | ≈ 83                                                         | labels · progress and error messages                                                                                                                                                               |
| Designer — compositions, timeline, add guard, issues, library         | `features/compositions/`, `features/timeline/`, `features/addGuard/`, `features/issues/`, `features/library/`                            | ≈ 84                                                         | labels · tooltips · one dialog of prose                                                                                                                                                            |
| Designer — app shell: home cards, window-too-small overlay            | `apps/designer/src/renderer/App.tsx`                                                                                                     | ≈ 17                                                         | prose · badges — the overlay (`:521-523`) is the ONLY Persian UI string in either app                                                                                                              |
| Designer — element defaults and preset EXAMPLES                       | `state/element-defaults.ts`, `inspector/pattern-presets.ts` (`'۱۴۰۳'`, `'مجری'`), `aspect-presets.ts`, `sequence-presets.ts`             | ≈ 15                                                         | 🔴 default CONTENT and examples — data an author edits, not chrome                                                                                                                                 |
| Designer — preview iframe, exporter                                   | `apps/designer/src/platform/preview.ts`, `Exporter.ts`                                                                                   | ≈ 25 (most literals are CSS / selectors)                     | error messages surfaced to the author                                                                                                                                                              |
| **Runtime** — layers panel, rows, live plates, audio, look switch     | `apps/runtime/src/renderer/features/layers/` (18 files)                                                                                  | ≈ 240                                                        | labels · badges · tooltips · refusal fallbacks (`lookSwitch.ts:27`)                                                                                                                                |
| Runtime — inspector (fields, position picker, delimiters, plates)     | `features/inspector/` (20 files)                                                                                                         | ≈ 110                                                        | labels · tooltips · placeholders                                                                                                                                                                   |
| Runtime — status bar, link indicator, banners                         | `features/status/` (8 files)                                                                                                             | ≈ 80                                                         | badges · status lines · banners                                                                                                                                                                    |
| Runtime — fixed layers, connections, sources, monitors, lock          | `features/fixedLayers/`, `features/connections/`, `features/sources/`, `features/monitors/`, `features/lock/`                            | ≈ 180                                                        | labels · refusal rules · badges                                                                                                                                                                    |
| Runtime — audit panel                                                 | `features/audit/`                                                                                                                        | ≈ 16                                                         | column labels; DETAIL text is FORMATTED from ids and codes (`auditFormat.ts`), not authored                                                                                                        |
| Runtime — the code→message seam                                       | `apps/runtime/src/renderer/ui/errorCodeMessage.ts`, `fixedLayersReasonMessage.ts`, `sourcesReasonMessage.ts`, `asyncButtonController.ts` | ≈ 41 sentences over ≈ 40 wire codes                          | refusal and error messages — ONE table per code family                                                                                                                                             |
| Runtime — other UI primitives                                         | `apps/runtime/src/renderer/ui/` (the other 23 files)                                                                                     | ≈ 20                                                         | labels · tooltips                                                                                                                                                                                  |
| Runtime — mock runtime, seed, delimiters                              | `apps/runtime/src/platform/MockRuntime.ts`, `seed.ts`, `features/inspector/delimiterStore.ts`                                            | ≈ 10 + the delimiter list                                    | mock-only refusals; delimiter LABELS (`Persian comma`) are UI, their VALUES (`،`) are data                                                                                                         |
| **Upstream of the Runtime** — bridge-authored refusal sentences       | `tools/caspar-bridge/src/caspar-runtime.ts` (≈ 10), `delimiter-store.ts` (1)                                                             | ≈ 11 sentences                                               | refusal messages as FREE TEXT on the wire — `message: z.string()` beside `reason: z.enum` — and the Runtime prints `message` FIRST (`applyDraft.ts:165`)                                           |
| Wire reason codes                                                     | `packages/shared-ipc/src/channels/*.ts`                                                                                                  | ≈ 40 enum codes; ≈ 14 sentences (Zod validation)             | codes, not text; the validation sentences reach nobody in normal use                                                                                                                               |
| Schema validation messages                                            | `packages/shared-schema/src/elements.ts` and siblings                                                                                    | ≈ 17                                                         | Zod messages; reach an author only through an import / validation failure                                                                                                                          |
| **Starter templates**                                                 | `packages/starter-templates/src/index.ts`, `irib-news.ts`, `title.ts`, `ticker.ts`, `sequence.ts`, `logo-bug.ts`                         | Persian content and labels; separate capability descriptions | 🔴 **OPERATOR-AUTHORED CONTENT** (headlines, names, roles, a wordmark) plus Persian-only starter labels, such as `میان‌برنامهٔ خبر` (D-179 owner correction). Translating content is a DATA change |
| Template runtime                                                      | `packages/template-runtime/src/`                                                                                                         | ≈ 18 literals, ≈ 0 user-facing                               | CSS values and thrown errors — not UI                                                                                                                                                              |

**Cheap:** every wire refusal already crosses as a CODE and the Runtime owns one table per code
family, so the operator-facing half of the Runtime's error vocabulary is already keyed and could be
swapped in one place; the only leak is the ≈ 11 bridge-authored `message` sentences, which win over
the table whenever present. **Expensive:** the Designer's Inspector alone is close to half of the Designer's
UI text and about a quarter of both apps' together — inline JSX prose, `title=` tooltips and template literals with interpolated numbers and
hand-rolled plurals (`${n}-box`, `arrangement${n === 1 ? '' : 's'}`). The starter pack now keeps
Persian operator content and titles separate from capability descriptions; an internationalization
pass must still distinguish content from chrome before assigning keys.

### §6 — the predictions, as they came out

- **P1 — MISS.** §1.3 found a task, a spec, tests and a decision record. The structural reason:
  this repo retires by DISABLING with a `[ ]` deletion task and parks what it defers with an
  explicit un-park condition — it files what it does not build, so "no evidence at all" was never
  the likely shape of an unmounted section.
- **P2 — MISS, by the half that matters.** "Can be deleted" is true of the module (no in-edges) and
  false of the act: the section is one of four in a gated set with shared styles, a shared slice, a
  shared schema and a shared E2E. What made the compile half safe is that the panel switched to
  LOOKS by removing the import rather than by a flag — a flag would have left an edge.
- **P3 — HIT.** Well over a dozen string-bearing directories in each app, past three by a wide
  margin. Structural reason:
  strings live beside their components in feature folders; there is no resource file to pull them
  into, in either app.

- **Cross-refs:** [[B-216]] (the plant record that meets `P2.DEL`'s gate), [[B-220]] (the five
  strings, rewritten in place), [[D-158]] (the mask tombstones, including `arrangement-view.ts`),
  [[D-159]] (the count this corrects), `multibox-layout-switch` §1b `P2.DEL`, §14.4 (SURVIVES /
  DIES / PARKED), Stage G 8.2–8.9, [[B-147]] (the written-but-unreachable class the parked flag
  was filed against).
- **Number:** highest `D-` HEADING was `D-159` (`designer.md:5296`); `git grep -n "D-160"` returned
  the registry's pointer, `D-159`'s own sweep note, and the two `docs/handoff/` mentions already
  recorded as a DOCUMENTED PHANTOM (session AX) — never a heading. The registry's dated pointer
  reads `D-160` — headings and pointer AGREE.

## [x] D-161 — Help → About names CG Designer's version and build ⟨priority: medium⟩ — FILED 2026-09-29 by `RELEASE-091-01` §4 · archived 2026-09-30 (`openspec/changes/archive/2026-09-30-release-0-9-1`)

**What.** The Designer's existing Help menu carries an `About` item that has been disabled since the
menu bar was built (`TopToolbar.tsx`). It now opens a dialog that names the app — `CG Designer` — its
release version and its exact build (`<sha> · <date>`), from the same build stamp the start screen's
version line reads (`appVersion.ts`, `CLIENT-TEST-RELEASE-01`). The start screen's line stays; CG
Control is unchanged (its version is in SETTINGS). **Why.** The owner asked for the Designer's version
inside the app, where users look for it. **Acceptance:** WHEN Help → About is chosen THEN a dialog
names CG Designer, `Version <release>` and the build; WHEN the release version is read through
`tools/release` THEN the dialog shows the same; control: a planted wrong version does not match.

**Built (2026-09-30, `RELEASE-091-01` §4; archived 2026-09-30).** `AboutModal.tsx` — `CG Designer`,
`Version <release>`, `Build <sha> · <date>`, three `Tag`s in the shell's `Modal` (its close and
Escape). Tests: `about-version.dom.test.ts` (the release read through `tools/release`; the control, a
dialog planted with `0.0.1`, fails the same check) and `app-version.spec.ts` (the built app).
`turbo.json`'s new `@cg/designer#test` hashes the version files the spec reads.

## [~] D-162 — The installed CG Designer never loses unsaved work silently ⟨priority: high — the installed app closed at once and the work was lost⟩ — FILED 2026-10-07 by `RELEASE-0114-01-B` B1 · `openspec/changes/close-guard/`

**Repro / Actual (the owner, 2026-10-07):** in the browser, closing the tab with unsaved changes warns; the
installed CG Designer closes at once and the unsaved work is lost — the webview's `beforeunload` is not asked on
a window close. **Expected:** any close the shell can intercept, with unsaved changes, is held and one dialog
shows — `Unsaved changes`, the project's name, `Save` / `Don't save` / `Cancel` (focus on `Cancel`, `Esc` =
Cancel); `Save` saves and closes, and a failed save keeps the window with its reason; with no unsaved changes the
window closes at once. The browser's warning stays, and both read ONE dirty predicate. **Acceptance:** the
desktop smoke (UIA): a change, a close, the dialog with the window kept, `Cancel` keeps it, `Don't save` closes;
no change closes at once; Playwright: the leave prompt with unsaved changes and none without.

## [x] D-163 — pages of pictures turned with Next / Previous / Go to: a book read on air, loaded as a whole folder ⟨priority: high — the owner: "a very important feature"⟩ — FILED 2026-10-14 by `IMAGE-PAGES-01` · `openspec/changes/archive/2026-10-21-add-image-pages/` · the operator half is [[R-100]]

**What:** a sequence can hold PICTURE items, one fit for all of them, and `Add pictures…` / `Add folder…` turn
many files into pages at once, in natural file-name order (`page2` before `page10`; Persian and Arabic-Indic
digits sort as numbers), deduplicated by SHA-256. The Inspector shows a book as a card (count, thumbnails,
`Manage pages…`); the Pages manager shows and arranges every item. The page gains Previous and Go to page beside
Next; a book (`repeat: 1`) does not wrap, `'infinite'` wraps both ways; a page is decoded before it replaces the
old one, so a page turn never shows a blank frame, and a book CROSSFADES between pages (a new `fade` edge; the
owner found a Cut's jump "not good"). **Why (the owner, 2026-10-14):** _"Someone reads a
book on air … the operator must be able to move between the pages. Today it can be done with a sequence and one
composition per page, but with many pages that is very hard. It must be possible to choose all the pictures, or
their folder, at once."_ **Acceptance:** WHEN twelve files (or a folder) are added THEN twelve picture items in
natural order and `12 pages`; WHEN a live book shows its last page and Next arrives THEN that page plays its authored
transition out and the row gracefully stops (off air, Next stays); WHEN its first page receives Previous THEN it stays;
WHEN Auto advances THEN CG Control follows the actual page and a manual turn during motion queues from that page;
WHEN `goTo` arrives mid-transition THEN it is applied
when the transition ends; WHEN a page turn's picture is missing or undecodable THEN the previous page stays; WHEN an
old sequence is parsed THEN it is unchanged; WHEN a picture sequence is exported and unpacked THEN it round-trips.

## [x] D-164 — import a numbered image sequence as ONE video layer ⟨priority: high — the owner, 2026-10-14⟩ — FILED 2026-10-14 by `PNG-SEQUENCE-IMPORT-01` · `openspec/changes/archive/2026-10-21-add-image-sequence-import/`

**What:** from **Project Assets → + → Image sequence…**, the author chooses a folder or multiple
numbered PNG, JPEG or WebP files in the sequence dialog. **Import as video…** takes the frames into the clip converter
to create one `video` asset and one `video` element
([[D-128]]): the same in-app ffmpeg.wasm converter, VP8+alpha WebM conformed to the project's rate, crop, verify before
store, dedupe. **No new element type.** Frames are ordered by the number in the file name (natural order, any digit
set, Persian and Arabic-Indic included); a GAP in the numbering or a frame of DIFFERENT DIMENSIONS is reported in the
import modal BY NAME before converting (the author continues or cancels); a folder holding several sequences lists
them and the author picks one. A sequence has no rate of its own: the modal asks for it, defaulting to the project's
rate, then conforms as a clip does. Alpha is kept exactly (straight alpha, no pixel math on the default path).
The dialog previews the first and last images of the active sequence and shows the filename if preview is unavailable.
Videos made from TGA sequences in earlier versions use the previously stored WebM.
Provenance records that the asset was a sequence (first and last file, frame count, the chosen rate — additive,
optional). The pre-convert dedupe key is a hash over the ordered frames' bytes plus the rate and crop. Progress is in
frames, Cancel is honoured, and nothing half-imported is left on cancel or failure. **Why (the owner, 2026-10-14):**
_"Like importing a video, it must be possible to import a PNG sequence, and all of its frames must come into the
Designer as one layer."_ **Measured first (§0, `tools/spikes/png-sequence/README.md`):** the frames enter the wasm by
`WORKERFS` `blobs` with no copy (300 × 1080p: browser +288..+460 MB whatever the folder weighs, against +1.68 GB if
copied), 58–130 s for 300 frames on an i5-10400, and a white alpha ramp decodes back within 2/255, never darker over
white. **Acceptance:** WHEN `f1 … f300` (or `f۱ … f۳۰۰`) are picked THEN one video of 300 frames in natural order;
WHEN `f7` is missing or `f12` is 1280 × 720 among 1920 × 1080 THEN the modal names it before converting and the author
continues or cancels; WHEN a folder holds `a_*` and `b_*` THEN the modal lists both and converts the one picked; WHEN
the same folder is imported twice with the same rate, crop and size options THEN the second skips the encode; WHEN the author cancels
THEN the project is unchanged; WHEN the imported element is on the timeline THEN it behaves as any video (phases, hold,
scrub); WHEN its alpha ramp is shown over black and over white THEN no fringe.

**Mixed frame sizes** (`openspec/changes/normalize-image-sequence-size/`): show how many images match the
sequence size and how many differ. The author can keep the matching images and hold their frames at mismatches,
or resize all readable frames to one editable width and height, initialized from the first readable frame in
sequence order. Resize preserves the aspect ratio of each picture and fills unused space with transparent pixels.

## [x] D-165 — sound effects that play with a template's entrance and exit ⟨priority: high — the owner, 2026-10-14⟩ — FILED 2026-10-14 by `AUDIO-ELEMENT-01` · `openspec/changes/archive/2026-10-21-add-audio-element/`

**What:** the author imports SOUNDS (WAV, MP3, OGG, M4A …) into the project — each becomes one 48 kHz stereo 16-bit WAV,
its length and peak (dBFS) measured and shown, never normalised at import (`RUN-NEXT-VERSION-02` Q10 added loudness
and true peak). B-435 applies optional −23 LUFS normalisation to the selected Sound layer. B-436 adds the shared
Extend choice for a Sound that exceeds its composition's active range. Designer places a sound as
an `audio` element: no box on the
canvas, its own Inspector section, starting at the graphic's ENTRANCE, a TIME after it, or its EXIT, with a volume
(−60…+6 dB) and optional fades. The template page plays it on air; CG Bridge sends nothing new. It plays once per
occurrence, never loops, never drives a hold; an exit sound is not cut by its exit; a hard Clear plays nothing. The
Designer's Preview plays it (a Sound switch, on by default); CG Control's PVW is silent; a CG Control row whose template
makes sound shows a speaker mark. **Why (the owner, 2026-10-14):** _"We also need sound import, mostly for effects between
templates."_ **Measured first (§0, the change's design.md):** CasparCG 2.5.0 plays a template page's own sound — its own
channel meter read −6.02 dBFS for a −6.02 dBFS tone, with no flag and no gesture; the page layer is muted before every
`CG ADD` and raised at the take before `CG PLAY`, so a sound is heard from the take and never while cued. **Acceptance:**
WHEN a WAV, MP3, OGG and M4A are imported THEN four 48 kHz stereo WAVs, each with its length and peak (a mono sound at its
own level); WHEN a sound is dropped on the canvas THEN one `audio` element with no box and a Sound section; WHEN the
template is taken THEN an entrance sound plays, a timed one at its moment, an exit sound only at the stop; WHEN it is
cleared without a stop THEN no sound; WHEN played at −12 dB on CasparCG THEN the channel reads 12 dB below 0 dB; WHEN
rehearsed in CG Control THEN silence; WHEN exported THEN the `.vcg` and the single file carry the WAV.

## [~] D-166 — Variables is its own tab: one compact table for every Data key, with empty Sequence groups omitted ⟨priority: high — the owner, 2026-10-27⟩ — `openspec/changes/designer-variables-tab/`

**What:** move the composition's dynamic-field list out of the bottom of the Inspector and into a
top-level **Variables** tab beside **Inspector** in the Designer's right pane. Variables presents the
composition's own Data keys and non-empty nested namespaces in one compact table while retaining the
existing authoring actions (rename the label, bind/rebind, unbind and delete). A Sequence composition
item or nested composition with no dynamic data contributes no row and no `(no fields)` message.
**Why:** on a real template the field cards are buried below playout and LOOK settings, while empty
Sequence items add lines that say nothing. Cinegy Title's separate Variables surface is the clearer
mental model: the canvas/element Inspector answers how the graphic looks, and Variables answers what
data the operator may supply.
**Acceptance:**

- WHEN the author opens a composition with Data keys THEN the right pane offers **Inspector** and
  **Variables**, and Variables shows every field in a compact table with its key, title, type and
  binding plus the existing edit/remove actions
- WHEN the author selects elements or edits the canvas THEN the Variables tab remains a
  composition-level view and does not collapse back into the selected element's Inspector
- WHEN a Sequence contains composition items whose aggregate has no dynamic fields THEN those items
  produce no row and no `no fields` text; a nested item with fields still appears under its namespace
- WHEN a composition has no variables THEN the Variables tab shows one concise empty state, while the
  Inspector contains no FIELDS section
- WHEN the author binds, unbinds, relabels or deletes a field from Variables THEN the existing field
  and binding model changes exactly as it did from the former Inspector cards
- WHEN Variables is viewed at the normal narrow Inspector width THEN Key, Title, Type / binding and
  Actions remain aligned as one table row per field; actions do not fall into a separate card footer,
  and the already-selected Variables tab is not repeated as another panel heading
- WHEN a referenced composition is renamed THEN its Variables namespace heading follows the current
  composition name while the stable operator-payload namespace remains unchanged
- WHEN a Title or Type / binding value exceeds its compact column THEN the full value is available on
  hover, and focusing Title expands its editing area across the adjacent Type / binding column while
  keeping Actions fixed

## [x] D-167 — Live Source appearance controls remain editable in multi-select ⟨priority: high — the owner, 2026-11-01⟩ — `openspec/changes/multiselect-live-source-appearance/`

**What:** when every selected element is a Live Source plate, the multi-selection Inspector exposes
the same plate-wide appearance controls as single selection: aspect, keep aspect, fit, poster, frame
stroke and stroke width. Agreeing values are shown normally; differing values read **mixed** and are
left untouched until the author commits a replacement. Every document edit fans out as one undo
entry, while keep-aspect remains the existing per-plate session preference. Repair-to-aspect applies
each plate's own declared ratio, preserving differently shaped selections rather than forcing the
first plate's geometry on the others. These controls do not appear for a mixed-kind selection.

**Why:** multi-frame templates are authored as a set. Requiring the author to select each plate in
turn for the same poster, fit or frame treatment makes the existing multi-selection incomplete and
turns a small styling change into repetitive work.

**Acceptance:**

- WHEN two or more Live Sources are selected THEN the multi Inspector offers aspect, keep aspect,
  fit, poster, stroke and stroke width, plus the existing transforms and auto-layout
- WHEN selected plates disagree THEN the relevant field shows a neutral mixed value and makes no
  scene change until the author chooses a value
- WHEN a value is committed THEN it is applied to every selected plate as one undo entry while each
  stroke edit preserves the other stroke component
- WHEN Repair to aspect is used THEN each eligible plate is repaired to its own declared aspect in
  one undo entry; plates already matching remain unchanged
- WHEN the selection contains a non-Live-Source element THEN these plate-only controls are absent

## [~] D-168 — A Live Source poster has its own fit mode ⟨withdrawn by the owner, 2026-11-01 — the control was not useful⟩ — `openspec/changes/multiselect-live-source-appearance/`

**What:** after choosing a poster image for a Live Source, the author can independently choose
**Fit whole poster** (`contain`) or **Fill frame** (`cover`, cropping edges). This poster-only choice
is available for single and homogeneous multi-selection, defaults to the historical `cover`
behaviour for existing templates, and never changes the real live picture's `fit` setting.

**Why:** a portrait or differently shaped reference image can be cropped enough that the author
cannot see its complete content or confidently identify the plate boundary. The reference image is
an authoring aid, so its presentation needs to be adjustable without changing what goes on air.

**Acceptance:**

- WHEN a poster is selected THEN Poster fit offers Fit whole poster and Fill frame
- WHEN Poster fit changes THEN the Designer canvas and Preview update, while the on-air live fit is
  unchanged
- WHEN several Live Sources are selected THEN Poster fit supports a truthful mixed value and one
  committed value updates all selected plates as one undo entry
- WHEN an older template has a poster and no Poster fit THEN it continues to render as cover

**Withdrawn:** Poster fit has been removed from the single and multi Inspector, schema, and author
renderer. Posters use the original fixed `cover` behaviour; the real Live Source fit remains a
separate on-air control.

## [x] D-169 — A single Live Source has quick full-canvas and inset placement ⟨priority: high — the owner, 2026-11-01⟩ — `openspec/changes/prepare-0-12-6-installers/`

**What:** the single-selection Live Source Inspector has a compact **Quick layout** section. **Fit
canvas** gives the plate the largest centred rect inside the active composition; **Fit with margin**
does the same inside an adjustable minimum inset. Both actions preserve the plate's declared source
aspect (or its current rendered aspect when none is declared), normalise stale scale/rotation, and
write the complete placement as one undo step. After the inset mode is chosen, editing its margin
updates the placement immediately.

**Why:** the common one-guest design should not require typing X, Y, width and height independently.
The same shortcut must remain safe for portrait and 4:3 feeds rather than stretching every source to
the canvas ratio.

**Acceptance:**

- WHEN a 16:9 Live Source in a 16:9 composition uses Fit canvas THEN its rect is exactly the full
  composition
- WHEN Fit with margin is used THEN the plate is centred inside at least that inset on every edge,
  and later margin edits apply immediately
- WHEN the plate's aspect differs from the composition THEN the largest fitting centred rect is used
  without stretching or leaving the composition
- WHEN either action runs THEN position, size, scale and rotation change together in one undo step;
  the source id, live fit and poster are untouched

## [x] D-170 — Composition export uses the project name and reports progress honestly ⟨priority: high — the owner, 2026-11-02⟩ — `openspec/changes/export-project-name-and-feedback/`

**What:** `.vcg` and HTML export suggest the project name, show an in-progress state, and finish with a success-coloured notice when the write succeeds.
**Why:** A composition name is not the delivery file name, and the current red success toast reads as a failure.
**Acceptance:**

- WHEN an author exports any composition THEN the save dialog suggests the project name, not the composition name
- WHEN export is running THEN the action visibly remains busy and cannot be started twice
- WHEN export succeeds THEN its notice uses the success treatment; failures remain persistent error notices

## [~] D-171 — Plates use clear `plate-N` names, readable canvas labels and one broadcast-facing noun ⟨priority: high — the owner, 2026-11-02; vocabulary clarified 2026-11-03⟩ — `openspec/changes/live-source-plate-names/`

**What:** Auto-generated source ids begin at `plate-1`, the authoring label is large enough to identify a plate at normal canvas zoom, and every Designer-facing label/message calls the frame a **Plate** rather than a Live Source. Internal schema/type names stay unchanged for compatibility.
**Why:** `live-N` describes an implementation concept rather than the frame the author is arranging, and the current label is too small.
**Acceptance:**

- WHEN a Plate is drawn THEN its next free automatic id is `plate-N` within the same switchable state
- WHEN a Plate is visible on the Designer canvas THEN its source label is clearly legible without selecting it
- WHEN the author creates, selects, binds or receives an error about one THEN the visible noun is `Plate`, never `Live Source`
- WHEN an existing project contains `live-N` or a custom id THEN that authored id is preserved unchanged

## [x] D-172 — Text padding switches between one value and four sides ⟨priority: high — the owner, 2026-11-02⟩ — `openspec/changes/text-padding-mode/`

**What:** Text Padding gains the same single/per-edge mode pattern as Border Radius.
**Why:** Setting the same padding four times is slow and inconsistent with the existing Border Radius interaction.
**Acceptance:**

- WHEN padding is uniform THEN one value controls all four sides
- WHEN the author switches to per-side mode THEN the current value is copied to top, right, bottom and left
- WHEN the author switches back to uniform mode THEN the top value becomes the single value and rendering stays consistent in canvas, preview and export

## [~] D-173 — Preview is a large command-first workspace with compact Variables ⟨priority: high — the owner, 2026-11-02; readiness follow-up 2026-11-04⟩ — `openspec/changes/preview-command-data-workspace/`

**What:** enlarge the composition Preview and make its right-hand workspace read top to bottom as
status and playout commands, optional advanced timing, then a dense scrollable Variables table. Show
the elapsed run time, remove the Preview-only **Out** command, and replace persistent explanatory
paragraphs with concise labels or contextual info affordances. Variables stay in the same workspace
rather than a second tab, so a large data set can be scanned and edited without switching views.
**Readiness follow-up (Full lane):** transport commands must wait for the current dedicated Preview
iframe to finish booting and signal readiness. A Play sent before its message listener exists can
be lost while the host's elapsed clock advances. Keep transport disabled until the current iframe
is ready, guard the command handlers too, and do not start elapsed time for an undispatched command.
Reset readiness when Preview content is rebuilt or the dialog reopens; ignore readiness from other
or obsolete frames. Preserve normal ready-state Play/Pause/Resume/Stop and natural-completion
behavior. The early blank capture is consistent with this race, not proof of its cause; a successful
retry does not verify the fix. Deterministic readiness and real-browser coverage remain required.
**Reset follow-up (Full lane, 2026-11-04):** Reset must immediately end the dedicated Preview's actual
rehearsal, including paused content or an in-progress outro, rather than only zeroing host counters.
It restores the same seeded field data in form and runtime (including current connected-file rows)
and the initial frame, remains blank until explicit Play, and cannot
be restarted by an older pending Play. Preserve assets/session settings, normal animated Stop,
Canvas and on-air contracts. Existing D-173/OpenSpec owns this correction.
**Why:** the current modal is smaller than the available screen, puts data above the controls, uses
one tall card per value and spends too much of the narrow column on prose. Real templates can expose
dozens of values and the author must still reach Play/Stop immediately.
**Acceptance:**

- WHEN Preview opens on a normal desktop THEN the dialog uses nearly all available width and height
  while remaining contained and scrollable on smaller screens
- WHEN Preview is read from the top THEN the large, fixed-width frame/time status is directly above
  the picture and names the active composition, while transport precedes advanced timing and
  Variables in the right workspace
- WHEN many scalar Variables exist THEN their key/label and high-contrast editable value remain
  aligned in dense rows; one **Update all** commits pending values and list/repeater values retain
  only the richer edit/reorder controls they require
- WHEN Play, Pause, Resume, Stop or natural completion occurs THEN elapsed time starts, freezes,
  resumes, resets or settles consistently with that preview run; Stop returns both counters to the
  start while natural completion preserves its final values
- WHEN either counter changes digits THEN tabular monospace figures and fixed value widths prevent
  the status strip or surrounding controls from shifting
- WHEN elapsed time is shown THEN minutes, seconds and hundredths use the unambiguous
  `minutes:seconds:hundredths` form (for example `00:01:03`)
- WHEN a Preview value starts with Persian/Arabic or Latin text THEN its editor follows the first
  strong character automatically, matching CG Control without changing the stored value
- WHEN the transport renders THEN it offers Play, Pause, Stop, Previous and Next as applicable, but
  no **Out** button
- WHEN a Preview command has a tooltip THEN it is a short action or disabled-state reason, not a
  long instructional sentence
- WHEN timing/help context is not essential to the current action THEN it is not persistent prose;
  any necessary explanation is reachable from a compact contextual affordance

## [~] D-174 — Single-file HTML export stays an internal tool, not a Designer action ⟨priority: high — the owner, 2026-11-02⟩ — `openspec/changes/hide-html-export-action/`

**What:** hide **Export HTML** from the Designer's normal composition action bar while retaining the
single-file exporter and its tests for internal diagnostics and development.
**Why:** customer deliveries use `.vcg`; exposing a second output format makes the normal workflow
ambiguous even though the HTML path is still valuable to the development team.
**Acceptance:** WHEN an author uses the Designer THEN Preview and `.vcg` export remain available and
no HTML export action is shown; WHEN internal exporter tests or code call the single-file exporter
directly THEN its behaviour is unchanged.

## [x] D-175 — Main canvas can run the same lifecycle as Preview ⟨priority: high — the owner, 2026-11-02; entry point superseded by D-199, 2026-11-07⟩

**What:** make the Designer canvas Play honour intro, content-driven hold and outro exactly as the
dedicated Preview does, including ticker-driven completion. **Acceptance:** the same scene and data
produce the same lifecycle boundaries on the canvas and in Preview without changing stored timing.
— `openspec/changes/canvas-lifecycle-playback/`

**D-199 refinement:** that lifecycle remains available on the Canvas, but only through the explicit
**Rehearse** transport mode. Ordinary Play is again the linear authoring timeline.

## [~] D-176 — Media timing authoring has one clear Follow composition path ⟨priority: high — the owner, 2026-11-02⟩ — `openspec/changes/simplify-media-timing-authoring/`

**What:** remove the low-value **Add phase marks** path for Video/Lottie. Under **Follow
composition**, treat media as opaque and derive Intro, middle and Outro only from the composition's
Content start and Out point. Author Freeze or Loop middle only in composition Playback, show the
effective media Hold as read-only time/conformed-frame state, and move timing teaching behind an
information icon. Under Freeze, every Follow element derives its held picture from composition Out
point. There is no media-specific Freeze-frame exception. Keep **drives hold** only in the
composition Playback checklist. B-489 keeps stored Video phases active and read-only.
Manual Lottie phases remain editable outside Follow.

## [!] D-177 — Audition Live Sources with picture and sound before air ⟨priority: high — blocked on a Playout preview contract, 2026-11-02⟩

**What:** show and audition a selected Live Source in CG Control PVW and in the Source defaults dialog,
including its audio, before Take/Update on air. **Blocker:** CG Control currently receives source
catalogue/control metadata, not a bounded preview stream and per-source monitor-audio contract from
Playout; the client must not invent a vendor-specific capture endpoint.

## [~] D-178 — Pan a live input inside a differently shaped plate ⟨priority: high — clarified by the owner, 2026-11-09⟩ — `openspec/changes/pan-live-input-focus/`

**What:** In CG Control, use **Crop input** in PVW to choose the visible region of an input inside
its plate. Move the crop within the source and resize it from its corners to select a smaller region.
Preserve the authored plate, its aspect ratio, title and input assignment. Drag and
Center stage a draft for the same row, look, plate and input. The draft survives OFF PVW. Off-air
Update saves it for Take, including when PVW is off. Update on air applies it to the current verified
plate without restarting its source. Discard restores the last applied position. Take applies a saved
crop before the first on-air frame. With **Crop input** closed, PVW shows the applied crop for the current
verified plate, look and source. Absent focus centres a cover crop.

**Implementation**

A compatible Bridge supplies eligible crops and their source aspect. Pan displays the assigned
preview picture and clips delivery padding when measured active bounds are available. A preview JPEG
can still guide the operator without exact Take geometry. Use proportional Bars when the input has no
usable JPEG. A verified Take target governs station crop saves. Generic practice keeps framing in the
current browser session. The programme monitor has no Pan controls or crop overlays.

**Crop workspace**

Show the fitted source picture or guide in PVW. Fill the unused plate margins with opaque checkerboard
and outline the crop in blue with a dark edge for contrast. Hovering the plate or a corner keeps the
same picture and checkerboard. Dim the image outside the crop while moving or resizing it. Move the outline
continuously during a drag and offer Centre at a readable screen size independent of the monitor fit.
The source image and crop window retain their own aspect ratios. A 16:9 crop on a 4:3 source
uses the source width and moves vertically at the default crop. Corner handles keep the plate ratio
and resize around the opposite corner, bounded by the full picture and a supported maximum zoom.
A smaller crop can move on both axes, including when the source and plate initially match.
Successive JPEGs with the same geometry preserve the gesture. A change of source, producer or
geometry cancels the active drag and preserves drafts for their valid Take targets.

**Target acceptance**

The [2.18.17 handoff](../integration/playout/source-previews-2.18.17-adoption.md) supplies the
separate source JPEG and its active rectangle, transform and measured sample aspect ratio. Verify
the PVW selection, saved position and size, the first on-air fit, and in-place Update on air on the
target station. The legacy C-023 MJPEG does not have this mapping.
If PGM Pan is revisited, an equivalent in-place editor needs a read of the already-running source
before the programme mix and crop, without opening a second receiver.

**Operator frame placement:** In Designer, the **CG Control** section groups **Fit**, **Allow
move** and **Resize** separately from the plate's authoring aspect. **Resize** offers **Locked**,
**Preserve aspect ratio** or **Operator chooses aspect ratio**. Selecting multiple live plates
shows mixed values where they differ. Changing one of these settings applies it to all selected
plates in one undoable edit and preserves the other settings. **Edit frames** in PVW drafts
changes in composition pixels for the active Look and frame instance. The Inspector's operator ratio option starts on and is available
for frames whose author allows that choice. Older placement opt-ins keep movement and their
saved resize choice. When Allow move is off, the PVW frame body keeps a neutral cursor and
only enabled resize corners show a resize cursor.
Discard restores the applied frame. Off-air Update saves it for
Take, and Update on air moves the resident page and its existing picture together on a verified
primary. Reload or a replacement import keeps in-place edits available when the running and
listed versions share the same live frame layout. A changed layout needs a Take of the new
version before its frames can be edited on air. **Crop input** keeps the source selection inside
the frame. Target-engine verification is tracked in
`openspec/changes/operator-live-frame-placement/`.
In Inspector → Position, **Reset frames** stages the authored frame positions and sizes across
the eligible row's presets. PVW shows the reset immediately. Update applies it and Discard
restores the prior placements. Whole-template Position and input crop are preserved.
**Reset crop** in the same section stages the selected preset's authored input framing.
It is enabled only when that preset's effective crop differs from the authored framing. Update
applies it, and Discard restores the prior crop.
An on-air crop-only update reframes the existing source directly. Reset crop can still apply
after a Reload or replacement import with matching live framing.

**Operator Auto layout:** The author enables **Allow Auto layout in CG Control** in each preset's
composition Inspector. The setting defaults off for new presets. Older presets can inherit the
permission from their saved output. An authorized preset with at least two live plates exposes
**Auto layout** under Position when every plate permits both move and resize. An authorized
preset with a locked frame shows
the missing permission in Position. The control uses the same aspect-aware arrangement as
Designer, with separate gaps, row placement choices and **Swap frame order**. Arrange or Swap
stages all frame placements for the active preset together in PVW. Typing or dragging a valid
gap reflows the active preset immediately. Update saves each staged placement to its own preset
and Discard restores the applied arrangements.
For a multi-preset template, the Inspector uses the active preset's frame count and keeps the
direction, gaps and Swap order for each preset while inspecting the row.

To attach a styled title, put one live plate and its Text element inside a child composition, then
add that composition to the output or preset. Set Background and Padding on Text and add a Data key
if the operator edits the title. To draw it over the picture, set Live foreground → Live order →
Above inputs. That artwork moves with its frame during drag, resize and Swap. Reuse the same
child composition to keep the bound title shared across its presets.

## [~] D-179 — Rebuild and re-audit the Persian production starter gallery ⟨priority: high — owner re-review reopened 2026-11-04⟩ — `openspec/changes/rebuild-production-starter-gallery/`

**What:** keep the gallery Persian-only and demonstrate the real production workflows: Iran Premier
League standings, multi-page province-capital weather, one-page forecast, manually advanced
folder-backed Quran pages, target countdown Steps, and a real four-Look multibox. Existing starters
are re-imported and visually audited rather than assumed correct.

**Owner re-review:** replace Azadegan with Iran Premier League; remove the update-date line; drive
weather icons from a choice field and value rules using one consistent animated icon family; replace
placeholder SVG folder pages; use real one-to-four-frame Looks with equal plates; repair nested ticker
text and inconsistent loop/hold markers; use the official replaceable APASAI image mark in branded
starters and link APASAI from Designer/CG Control; regenerate and inspect every poster; and provide a
lazy, silent, smoothly captured motion excerpt on every gallery card so motion is discoverable without
waiting through the template's full broadcast duration.

**Latest owner corrections (2026-11-04):** weather uses a normally editable Choice-list field on
the condition text, explicit image-swap rules and continuously animated assets; remove its unexplained
percentage. League ranks derive from row order, club crests come from the requested Varzesh3 page,
and row stripes replace rank/points-specific color plates. Quran Sequence items each contain one
wide full-screen ornamental title or verse/translation image matching the owner's latest examples;
the two-page-spread requirement is superseded. Multibox has a full-screen single plate and larger two/four-plate presets,
with three plates arranged two-above-one and no independent input captions/backgrounds. APASAI starter
marks are transparent, without the app icon's tile or a separate disc.
The four-frame starter is a teaching example for Static playback. Its main composition and four
preset compositions have no Hold Start or Outro Start markers. Presets still switch by Cut.
The rest of the gallery uses explicit phase markers where playback needs them. Weather data rows,
cards and page layouts and the league row use Static. The logo sting and news dot retain their
periodic loops. The Quran book starts at its first page and uses its existing fade on Stop.
The horizontal and clock tickers keep the explicit cue for starting the crawl or clock panel.
The remaining starters let their entrance determine the content start.
The Guest Title's existing blue nameplate extends beneath the logo as one continuous background;
the logo remains a replaceable transparent image, without an independent backplate.
For the plant test build, regenerate the posters and hover clips for all twelve Home cards from
the current scenes and verify playback in the built Designer.
The 1.0.0 Windows test build kept the posters static when WebView2 reported reduced motion. Show
the effective Hover previews state in Home and let the user opt into gallery motion without
changing the system setting. Keep the explicit choice across app restarts.

**Latest owner project adoption (2026-11-08):** adopt the supplied revisions of the clock lower
third, five-day forecast and Iran league table without modifying the original `.cgproj` files. The
lower third uses «خبر فوری», the APASAI image as its crawl separator and its saved file-only
`اخبار.txt` source. The forecast keeps the saved timed auto-out, background/footer fades and
left-to-right card transition timing. The league exposes all eighteen packaged crests as authored
logo choices and preserves the saved locked workbook path. Regenerate affected gallery media after
source adoption; earlier captures do not prove these revisions.

**Final playback/readability corrections:** the league builds top-to-bottom, exits last-to-first,
keeps all 18 rows inside its panel, uses restrained navy/slate/ivory rather than yellow/turquoise,
and closes its background through visible opacity keyframes after the rows. City weather has no
page-number graphic and shows every city exactly once before its overall animated close. Forecast
daily high and low temperatures use equal font sizes, identified by their explicit Persian labels.
Forecast labels retain their centered columns; numeric text and degree marks form compact adjacent
pairs through ordinary editable Text alignment. Legacy gallery titles are Persian-only, without
English suffixes; stable template IDs stay.
Rendered graphics contain no instructional footers such as the explanation of following city pages;
Capability descriptions remain in documentation; Landing cards show only the title, playout badge
and motion preview, without the prose description below them.
The countdown sample is an Azan lower-third: it counts down to the operator's chosen target, then
replaces the timer with an editable “اذان مغرب به افق تهران” announcement that remains until Stop.
All switching uses visible Countdown Steps; no timetable or prayer-time calculation is implied.

**Additional city-weather variant remains open (owner follow-up, Full lane):** retain both existing
weather starters: `iran-weather-pages` keeps 31 capitals across four pages of up to eight rows, and
`iran-weather-forecast` keeps its current design and equal 52 px temperatures. Keep the separate
`iran-weather-cards`, «آب‌وهوای شهرها — کارت‌های تصویری». The owner's latest decision removes only
the new `iran-weather-outlook`, «پیش‌بینی پنج‌روزه — نمای تلویزیونی», leaving twelve catalog entries
and three weather templates. It does not remove either original weather starter.
The supplied photographs/videos inspire large broadcast cards, a bright blue/white palette and
prominent coherent animated icons, without dominant yellow/turquoise. The new city variant uses
four large cards per page across eight pages for all 31 alphabetically ordered capitals, with three
on the last page. Retain visible choices/rules, row effects and one-pass auto-close
after the last full dwell. No page counter, explanatory footer or unexplained percentage returns.
The new sky asset is separate from existing artwork. New content/pagination requires its own tests
and posters/motion; original four-page/forecast behavior remains in scope and must not regress.
**Degree adjacency across all three weather templates:** temperature degree signs must sit compactly
beside their rendered numbers rather than at a distant fixed box edge. Keep the gap visually small
and consistent for one- and two-digit values, including negatives and Persian digits, within each
field's existing allowed range. Use LTR/end-aligned numeric text and an LTR/start-aligned separate
degree element 2–3 px after its box. Preserve the centered forecast-label columns and equal 52 px
high/low type; do not promise exact glyph-pair centering for every value or expand numeric ranges.
Canonical data stays numeric. This targeted repair
is the only newly requested change to the originals; affected geometry tests and refreshed media
are locally verified, with final gate and Linux evidence tracked separately.

**Deferred, low-priority hover-preview investigation:** only after the city-weather addition, degree repair and remaining template
work is complete, investigate IDM's reported “Download this video” overlay on Landing motion previews.
Establish the extension/application boundary and consider a scoped mitigation without breaking
ordinary downloads or hover-preview behavior. Do not promise that application code can control
extension-injected UI, disable downloads globally, or change the user's extension settings unasked.
Read-only official-source evaluation is complete: [IDM's documented per-site panel exceptions](https://internetdownloadmanager.com/register/new_faq/video18.html)
provide a user-controlled host mechanism applicable to `localhost` and `127.0.0.1` without a URL
scheme. [Chrome's controlsList documentation](https://developer.chrome.com/blog/chrome-58-media-updates?hl=en)
covers native media controls, not a verified extension-overlay opt-out. Local reproduction with the
installed IDM remains pending; no setting changed, no reliable application-side fix is justified
by current evidence, and no fix is claimed.

**Azan readability follow-up:** brighten the too-dark lower third and make its ordinary Steps at
60, 30, 10, 5 and 1 minute visibly distinct through vivid, readable colors. Replace the right-side
«مغرب» badge with an appropriate editable Azan icon; keep the real «اذان مغرب به افق تهران» zero
announcement and manual Stop contract. Current local source/browser checks, refreshed poster review
and regenerated motion's browser playback checks are complete. Capture and encoding followed the
revised source on 2026-11-04; exact evidence
is in gallery tasks 6.14/6.25. Final gate and Linux evidence remain pending.

**Azan glass follow-up (owner re-review, 2026-11-09):** use a dark indigo glass title module and a
separate color-changing countdown tile. Replace the decorative badge with a minimalist mihrab mark.
Preserve the existing elements, five Step thresholds, editable date/time and persistent
announcement. Generate the card poster and hover motion from the same scene and preserve
transparency outside the graphic.

**Azan illustration refresh (2026-12-09):** give the existing single-city countdown a Persian
architectural background with a transparent silhouette. Align the editable title, timer and gold
labels in one horizontal line directly on the artwork’s straight dark band. Match the title at
30 px, the centered countdown at 34 px and the gold labels at 21 px to the owner’s sample. The countdown and its label form a group at the left of the band. The
sunset fades behind the right-hand ornament. Use distinct timer-digit
colors at the five warning thresholds. At zero the image switches palette within the same
silhouette and «هم‌اکنون» replaces the digits in place. The editable announcement continues until
manual Stop. Refresh the gallery poster and motion from the redesigned composition.

**Saved-project and motion follow-up:** the owner's `جدول-لیگ-برتر-ایران.cgproj` is the
league starter's new authored baseline; preserve its layout, keyframes and independent row timings,
normalize packaged asset identifiers and leave the supplied file unchanged. Replace the sparse
12 fps gallery recordings with genuinely denser capture and a modest 1.15× excerpt speed; do not
mistake duplicated frames for smoother motion. Lazy loading, silence and reduced-motion support stay.
The owner subsequently supplied a second revision under the same league-project filename. Read and
compare that revision before adopting it; preserve its authored changes, verify bundled image bytes
as well as names, and regenerate the affected gallery media. The second revision is adopted and
locally verified, including current poster review and motion playback with source-before-capture-before-
encode ordering. Earlier source comparisons and captures remain evidence for the first revision only;
final gate and Linux evidence are still separate debts.

**Owner-supplied network-logo refinement (Full lane):** adopt the authored changes from
`ارم-شبکه.cgproj` without modifying that supplied file. The read-only comparison finds the gold
separator and subtitle removed, the subtitle field/binding removed, the wordmark moved from Y 24
to Y 50, and a linear X-position key at frame 44/value 28 inserted among its retained animation
keys. The replaceable logo image and wordmark remain; the supplied image/font bytes match the
bundled assets. Preserve this exact authored delta and normal lifecycle, then add focused tests
and regenerate/review the logo poster and motion excerpt. The source delta is adopted; all three
preservation regressions pass within the 68-test starter suite, and the replacement poster/motion
were captured and visually reviewed. Current browser acceptance also passes. Final repository gate
and carrying-commit Linux E2E remain separately owed; earlier logo media is not the evidence for this delta.

**Nested ticker repair — `openspec/changes/fix-nested-ticker-measurement/`:** the live crawl must
measure headline widths independently of a hidden or scaled parent composition. Verify moving item
geometry in Preview, not only the static authoring row; no overlap may appear after the parent enters.

**Current Designer integration (2026-11-04):** `openspec/changes/reconcile-current-designer-gallery/` reconciles the owner's latest browser Designer work with this gallery and its lifecycle fixes in an isolated preview worktree. Original owner files remain untouched. Native/installer and CG Control-only work are excluded. Current focused builds/browser acceptance are recorded in that change's tasks; prior checks retain their original snapshot scope. The final repository gate and completed carrying-commit Linux E2E remain separately owed.

## [~] D-180 — Weather repeater accepts structured rows, dynamic icons and value rules ⟨priority: high — implementation complete; attached-project/manual CG Control acceptance and full gate remain, 2026-11-03⟩

**What:** complete the weather-list authoring pattern: Repeater rows can supply city, temperature and
an image/icon; rows can come from a structured shared file; icon codes can map to authored image
choices; numeric temperature rules can change styling. The attached `repeater.cgproj` structure
(one city card repeated inside a list, optionally paged by an outer Sequence) is the supported model.
The selected Sequence's Inspector exposes a Page data modal that persists every composition page,
and one JSON `pages` file may fill all page scopes; Variables remains focused on fields/bindings.
The schema-derived file remains attached for the Designer session and Reload needs no reselection.
Designer can save a matching, self-documenting sample for any Sequence from its actual scalar fields,
nested groups, Repeater columns and page count; its `pageSchemas` guide sits beside an immediately
loadable `pages` array. When all pages contain the same single flat Repeater, Designer instead offers
one bulk table and a generated Excel workbook, splitting rows by the Repeater limit and creating pages
automatically. CG Control exposes the same packaged pages as one operator table with a persistent
generated-workbook connection/reload flow; edits remain drafts until Update, and excess rows are
expanded into the exact required page count (and shrinking rows removes empty pages). A structured
row set has one file owner: a standalone Repeater uses
**Rows and data file…**, while a paged Repeater uses the outer Sequence's **Page data…**. The generic
Dynamic / Data picker and the legacy **Use fixed file** text-file workflow are not offered for
Repeater rows. A legacy Repeater that already carries that old fixed source remains visible only so
the author can detach it. Connecting a workbook itself makes it the editing authority; CG Control
removes the manual row editor and every second Save/connect route and keeps only labelled connection
state, Reload, View current data and the normal staged Update. No separate child
File-only/Lock-file tick is required, and detaching in Designer restores manual rows. Re-importing
an updated package under the same template id refreshes an already-open CG Control Inspector, so a
new Sequence workbook owner cannot leave the stale manual table on screen.
Number fields can be unrestricted, an exact numeric choice list, or custom-range; invalid
manual/file values are refused and every choice list is a dropdown in both Designer and CG Control.
Manual numeric inputs reject letters as they are typed (while keeping valid localized digits and
incomplete number states), and mixed text/number/dropdown row controls share the available width so
city and temperature values stay visible in the narrow Preview panel. Numeric row inputs use the
same active field surface as text/select controls and never resemble a disabled field while editable.
The weather sample uses 0/1 only as an example; values such as 0/2/5 are equally valid when authored.
Each exact value can optionally have an operator-facing alias. The Inspector edits choices in a
dedicated modal with separate Value and optional Alias inputs, neutral `alias1`/`alias2` placeholders,
and explicit Add, Remove and Save actions. The modal uses the same input styling as the rest of the
Designer, and Add continues a consistent numeric pattern (for example 10/20/30 becomes 40). Invalid numbers and duplicate values/aliases identify the
affected row, without exposing mixed-direction comma/equals syntax. Designer, Preview, CG Control and
generated Excel dropdowns show the alias, and CSV/JSON may contain it, but imported/staged/on-air
values remain canonical numbers. A value rule bound to that field uses the same dropdown and aliases
for its condition while storing the canonical number; a removed legacy value remains visible as
unavailable until explicitly replaced.
CSV itself cannot store an Excel dropdown, so `docs/weather-cities.sample.xlsx` is the validated
office-entry companion. **Save and connect Excel** in both Designer and CG Control regenerates this
kind of workbook from the active template's real row fields and values, including arbitrary choice
lists and numeric range validation, then keeps that exact file connected. The normal workflow has
no free-form import: another user edits the generated file and the author/operator presses Reload.
Both Designer and CG Control show a labelled green-check status beside a connected file and a
labelled unplugged status when no reloadable file is attached; status never depends on colour alone.
The connection records the schema used to generate it. If fields, limits or exact choices later
change, Reload remains available and validates against the current template, but the status becomes
**Connected · update file** with an explicit warning that columns or Excel choices may be outdated;
saving and connecting a current file clears that state.
Legacy CSV reading remains supported with Excel's comma/semicolon/tab separators and UTF-8/UTF-16
output. Reload failures name the connected file and distinguish a replaced/damaged file, incompatible data-sheet
or header structure, missing required values and invalid cells. Structural errors show the expected
columns; cell errors show the data/sheet row, column, offending value and allowed choice/range.
Value-rule authoring opens in a dedicated modal; Inspector keeps only the rule count/status and the
Edit rules action immediately after Dynamic / Data, so a long ordered rule list does not crowd the
element controls. A defined rule set uses a distinct active tint and count badge in the section
header, remaining obvious even when that section is collapsed.
The filled references are `docs/weather-cities.sample.csv`, `docs/weather-cities.sample.xlsx` and
`docs/weather-sequence-pages.sample.json` (the general nested-format fallback).

Any selected Image element also exposes a normal **Data key**. Assigning it creates the image field
and binding that the league starter demonstrates; if the composition is later used as a Repeater
row, the same field becomes a per-row image picker backed by Project Assets and Shared Library.
The province-weather example keeps its teaching surface explicit too: its temperature strip owns
the fill rules that recolour it, while the number owns only its text-colour rules.

**Standalone and current follow-up — `openspec/changes/complete-weather-repeater-data/`:** a Repeater does not require an outer Sequence. Its own Inspector exposes **Rows and data file…** with schema-generated Excel Save/connect/Reload and labelled columns. Sequence remains optional pagination and, when present, becomes the sole workbook owner. Value rules may drive image/color/visibility; a connected workbook uses the read-only current-data contract in D-198, and changes remain staged until Update.

## [x] D-181 — Inspector guidance is contextual, not persistent prose ⟨priority: high — the owner, 2026-11-02⟩ — `openspec/changes/inspector-contextual-help/`

**What:** keep controls and current state visible in the Inspector, but move instructional or
one-time explanatory copy behind a compact Info action that opens the shared readable help modal.
Actual errors and blocking conditions remain visible; long explanations do not occupy the narrow
Inspector continuously.
**Why:** persistent paragraphs make common controls harder to scan and consume most of the available
space, especially in the Playout section.
**Acceptance:**

- WHEN the Playout section renders THEN ownership, marker, delay and hold-loop teaching is available
  from click-to-read Info actions rather than persistent paragraphs
- WHEN a setting is active, empty or inert THEN its compact state remains visible beside the control
- WHEN the author activates an Info action THEN the full explanation and any remedy are shown at
  readable size in the shared modal
- WHEN a genuine blocking error exists THEN it remains visible and is not hidden as ordinary help

## [x] D-182 — Preview reports the runtime frame beside elapsed time ⟨priority: high — the owner, 2026-11-02⟩ — `openspec/changes/preview-runtime-frame-counter/`

**What:** show `current frame / total frames` beside Preview's elapsed-time clock, driven by the
root composition's authored lifecycle playhead rather than inferred wall time or paint optimisation.
**Why:** elapsed time alone cannot show where a loop, content hold or outro currently sits in the
authored timeline.
**Acceptance:**

- WHEN Preview is idle or a normal run advances THEN the counter mirrors the root composition frame
  against the same total-frame value shown by the Designer timeline
- WHEN a lifecycle hold parks the composition THEN the displayed frame remains fixed until the
  outro starts, after which it advances through the outro
- WHEN a content-driven hold has a non-empty Middle loop THEN the displayed root frame advances
  through that range and wraps to Content start, including when time-driven media is the only moving
  picture and composition paint itself remains collapsed
- WHEN a runtime loop wraps THEN the displayed frame returns to that loop's start and advances again
- WHEN a lifecycle leg is collapsed by the runtime because it has no frame-dependent pixels THEN
  Preview reports the real start/end jump without adding time or changing content-start behaviour
- WHEN nested compositions run their own timelines THEN they do not overwrite the root counter
- WHEN any scope uses a loop or content-driven hold THEN elapsed time continues until the run
  actually completes or the author presses Stop
- WHEN a composition has no root frame-dependent paint THEN Preview counts its authored frames from
  elapsed time instead of exposing Runtime's static-render collapse, and a fresh Play resets both
  counters

## [x] D-183 — New Project accepts duration in seconds as well as frames ⟨priority: high — the owner, 2026-11-02⟩ — `openspec/changes/new-project-duration-entry/`

**What:** add an editable Duration-in-seconds field to the New Project dialog and keep it linked to
Total frames through the selected frame rate. **Why:** authors think in seconds and should not have
to calculate `seconds × fps` before creating a composition. **Acceptance:**

- WHEN the frame rate is 50 fps and Duration is set to 10 seconds THEN Total frames becomes 500
- WHEN Total frames is edited THEN Duration immediately reflects the corresponding time
- WHEN frame rate changes THEN the displayed conversion remains internally consistent and project
  creation stores the resulting integer frame count
- WHEN a fractional frame rate cannot represent the requested duration exactly THEN the duration
  readout snaps to the nearest whole-frame duration rather than promising an impossible time

## [x] D-184 — Expanded property groups visibly contain their child controls ⟨priority: medium — the owner, 2026-11-02⟩ — `openspec/changes/polish-composition-inspector-hierarchy/`

**What:** indent the body of expanded Inspector sections and the property rows below timeline group
headers by one shared visual step. **Why:** headers and their children currently begin on nearly the
same edge, so Transform, Path Style, Border Radius and Box Shadow read as unrelated rows instead of
a hierarchy. **Acceptance:** expanded Inspector controls begin to the inside of their header; track
labels begin to the inside of the matching timeline group title; nested groups may accumulate one
additional step without clipping their editable values.

## [~] D-185 — Video import keeps routine choices visible and diagnostics tucked away ⟨priority: medium — the owner, 2026-11-02⟩ — `openspec/changes/polish-video-import-and-timeline-feedback/`

**What:** keep **Crop** visible in the Video import modal, but place the uncommon Premultiplied-alpha
and Alpha-bleed corrections inside a closed **Advanced corrections** section. Their technical
explanations are available from compact information actions instead of permanent paragraphs.
**Why:** crop is part of the normal import flow; the two alpha repairs are troubleshooting tools and
their long copy currently dominates the dialog.
**Acceptance:** a ready Video import shows Crop and hides both alpha toggles initially; opening
Advanced corrections reveals the toggles with their current defaults unchanged; each correction's
purpose and performance cost remains available through contextual help.

## [~] D-186 — Composition Freeze derives every held picture from Outro start ⟨priority: high — the owner, contract updated 2026-11-03⟩ — `openspec/changes/align-follow-media-cursor-and-freeze-frame/`

**Owner's final decision:** remove the authored Follow-Video Freeze-frame input. **Freeze** is a
composition policy: native, Lottie and Video elements all keep the picture derived from composition
Out point (shown as **Outro start**), and the root cursor remains on that same frame. Content start
(shown as **Hold start**) is only the beginning of the Loop-middle range and is never a second Freeze
anchor. A legacy serialized `freezeAtMs` is inert and receives no migration UI.
**Acceptance:** no Video Inspector or schema/runtime authoring path can choose a different held
frame; a read-only effective clip time/conformed-frame readout may remain; Canvas, Preview and export
park every element and the root cursor at Out point; completing a timed/content-driven Hold advances
forward through Outro from Out point without wrapping to Content start or jumping to an
element-specific frame; manual timeline scrub remains a continuous one-pass view through the media
Middle.

**2026-11-04 parity follow-up:** Follow Lottie now uses the same composition-derived Freeze anchor
as Video/native elements without extending entrance completion. Manual Follow scrub traverses Middle
once; actual Loop playback and detached/manual-media mapping remain distinct. Focused runtime,
Inspector and real-browser evidence is recorded in the change's tasks; final gate and carrying-commit
Linux verification must be recorded there before this item is considered ready to close.

## [~] D-187 — Hold behaviour belongs to the composition while selected elements repeat independently ⟨priority: high — mixed Hold playback must not rewind unrelated elements, 2026-11-02; Freeze clarified 2026-11-03⟩ — `openspec/changes/move-hold-behavior-to-composition/`

**What:** author **Freeze** or **Loop middle** once in the composition's Playback section. Under
Loop middle, a checklist chooses the elements that repeat across `[Content start → Out point]`.
Unchecked animated elements and media keep an independent local clock, play forward once to their
end and never rewind when the composition cursor wraps. Content drivers such as ticker, sequence
and countdown keep their existing independent clocks and are never restarted by a Middle wrap.
**Why:** one global looping playhead cannot truthfully drive an element that repeats and another
element that must continue to its end; repainting both from the wrapped frame causes visible jumps
and may replay an Outro. **Acceptance:** the Preview cursor shows the active Middle loop; checked
elements repeat; unchecked elements advance once and remain at their authored end; leaving Hold
plays the selected elements' Outro once without replaying an already-completed unchecked Outro;
Pause/Resume freezes and resumes both clocks together; Stop, timed Hold, manual Hold and
content-driven Hold all preserve the same ownership rule. Video and Lottie no longer expose a
separate On hold selector. Freeze shows no repeat checklist and parks every element plus the root
cursor at Out point; a Follow Video exposes no authored Freeze-frame exception. When selected
content completes during Loop middle, the pass currently on screen finishes forward to Out point
and flows into Outro without another wrap or an abrupt jump. A frozen Hold is already at that
boundary and exits forward from it; operator Stop remains immediate and Pause/Resume preserves a
pending boundary exit.

## [~] D-188 — Playback lifecycle markers use clear phase names and compact actions ⟨priority: high — the owner, 2026-11-03; visual follow-up 2026-11-04⟩ — `openspec/changes/clarify-playback-marker-actions/`

**What:** rename the visible **Content start** boundary to **Hold start** and the visible **Out
point** boundary to **Outro start**, without changing their stored schema fields. Each row uses a
large, equal-width action with the same short visible verbs: **Set / Clear**; the accessible name
remains complete. Timeline tooltips use only the phase name. When Outro start exists and the author
first sets Hold start, its default is one frame earlier when no earlier entrance-settle frame exists.
After that, dragging either marker through the other moves the partner marker too and MAY place both
on the same frame.
**Why:** official NLE terminology
uses In/Out for clip or edit ranges, while motion-graphics tools describe semantic phase boundaries
as intro/hold/outro. Add/Pin are also misleading for a singleton boundary. **Acceptance:** all four
states remain operable in the narrow Inspector with at least a 28px hit area, do not disturb the
fixed Info column, preserve the persisted project shape, seed a non-empty one-frame Middle when Hold
start is first set, keep both marker drags symmetric at their crossing boundary, and still draw both
full-height range lines when the authored boundaries coincide.

**Owner's visual follow-up (2026-11-04, Fast lane):** Hold start's marker, line, associated action/icon
and Loop range use the existing semantic green, so they are distinguishable from the blue playhead
and current-frame indicator. Outro start remains orange. This changes presentation only: authored
frames, drag targets, coincidence handling and all playback semantics stay unchanged. Focused checks
are recorded in the existing change; current browser/final validation remains pending.
The green Loop range must remain visibly identifiable across strongly colored element rows, not
only over the neutral ruler. The owner's final visual correction rejects diagonal hatching and
thick boundary halos: use a restrained plain fill, retain underlying layer colors, and leave the
green Hold-start and orange Outro-start lines clearly visible without overlays masking their colors.
Its visibility must be checked in the real browser.

## [x] D-189 — Hold source stays reachable and concise ⟨priority: high — the owner, 2026-11-03⟩ — `openspec/changes/keep-hold-source-visible/`

**What:** show the authored **Hold source** selector in every `Auto-out` and `Loop cycle`
composition, even before a hold-driving element exists or after the last driver is disabled/deleted.
Use the short values **Timed** and **Content-driven**; keep the authored Content-driven intent instead
of silently rewriting it. When no effective driver exists, state compactly that playback is using
Timed, keep `holdMs` authorable and put the driver/remedy explanation behind Info. Static and Manual
continue to omit the selector because neither executes a selectable Hold source.
**Why:** hiding the selector makes the author add content in a particular order and conceals why a
stored Content-driven composition is currently using its duration. Long option text also makes the
narrow Inspector hard to scan.
**Acceptance:** a content-less Auto-out/Loop-cycle composition exposes the two short choices; choosing
Content-driven persists that value and shows `No active hold driver · using Timed`; adding/enabling an
effective driver clears the fallback and hides `holdMs`; removing/disabling the last driver restores
both without changing the authored choice; eligible disabled drivers remain available in the closer
checklist; Playback mode values are also concise and their explanations remain reachable from Info.

## [~] D-190 — Video import explains compatibility and rejects unusable sources before conversion ⟨priority: high — the owner, 2026-11-03⟩ — `openspec/changes/validate-video-import-capability/`

**What:** make the proven video-import presets visible before the operator waits: with transparency,
MOV/QuickTime Animation (QTRLE) or uncompressed AVI/BGRA; without transparency, H.264 MP4/MOV or
VP8/VP9 WebM. The Video menu hint lists common extensions and indicates that more are accepted.
The format help lists all picker extensions separately from the recommended container and codec
combinations. It directs numbered pictures to **Image sequence…** and states that container
extensions alone do not guarantee codec compatibility. Reject an
unlisted extension immediately; after selection, use the bundled converter to decode a frame before
enabling conversion. A source with no readable video track, an undecodable/damaged first frame, and
an internal converter crash remain distinct outcomes with concise remedies; technical logs stay
secondary. Audio remains excluded from the canonical video asset. **Why:** the existing picker
accepts many container extensions but can discover a codec failure only after a long encode, while
generic “unsupported” copy does not tell the operator which export preset to use. **Acceptance:**
recommended formats are reachable before selection; an unlisted extension never opens the
converter; a listed container whose frame cannot be decoded never reaches `convertToWebm`; a
supported poster-less source may still proceed after a separate frame-decode check succeeds; every
refusal names the next useful action without blaming the file for an app/worker failure. A
non-square source exposes `From file` and `Pixel dimensions` without scene-scale workarounds, and
QTRLE+ARGB alone exposes an opt-in `Match VLC 3 colors`; both choices update preview, are baked into
conversion and remain distinct in provenance/dedupe. Standard file geometry/colour stays the safe
default because metadata cannot prove that a legacy interpretation is intended.

## [~] D-191 — Landing imports an existing project directly ⟨priority: high — the owner, 2026-11-03⟩ — `openspec/changes/import-project-from-landing/`

**What:** place a clear **Import project** action beside **New project** on the Designer Landing
screen. It uses the same disk-project opener as File → Open and enters the Studio with the selected
project; it does not create a temporary project first. **Why:** File → Open is currently reachable
only after opening a starter or creating a throwaway project, which turns the most direct return path
into an unnecessary detour. **Acceptance:**

- WHEN no project is open THEN Landing shows **New project** and **Import project** together as the
  two direct project-entry actions
- WHEN the author chooses **Import project** and selects a valid `.cgproj` THEN the same disk-open
  operation used by File → Open loads it and Landing switches directly to Studio
- WHEN the author cancels the picker THEN Landing remains unchanged and no temporary project or New
  Project dialog is created

## [~] D-192 — New Project exposes 30 fps and honest reference-safe presets ⟨priority: high — the owner, 2026-11-03⟩ — `openspec/changes/expand-new-project-formats/`

**What:** add 30 fps to the shared project contract and New Project selector; offer clearly named
square-pixel footprints that safely fit the current 1920×1080 authoring reference: Full HD
reference, Small canvas and Square canvas, while retaining Custom. Use the shared in-field unit
primitive so Duration's `s` suffix
sits inside a control exactly as wide as Total frames. **Why:** 30 fps is a standard production rate
that the generic runtime can already drive, while ambiguous preset names and an outside Duration
suffix make the form harder to understand and scan.
**Acceptance:**

- WHEN New Project opens THEN frame rate offers `25, 29.97, 30, 50, 59.94, 60` and resolution
  offers Full HD reference 1920×1080, Small canvas 1280×720, Square canvas 1080×1080 and Custom
  with clear names that do not imply the smaller footprints fill their output channel
- WHEN 30 fps and 10 seconds are selected THEN Total frames becomes exactly 300 and creating the
  project stores `frameRate: 30` with `durationFrames: 300`
- WHEN a reference-safe preset or Custom is selected THEN the scene and its first composition use that
  exact pixel raster, and save/reopen/export preserve the raster and frame rate
- WHEN Duration and Total frames render THEN their field boxes have the same width and the `s`
  suffix is inside Duration's border
- WHEN the output model still uses a fixed 1920×1080 reference and has no pixel-aspect-ratio field
  THEN UHD, QHD, portrait-FHD and non-square-pixel SD are not advertised as safe output presets

**Pending output-format migration:** `Scene.resolution` is currently an authored graphic footprint,
placed inside the fixed `REFERENCE_FRAME` 1920×1080 and then scaled to the channel raster. True UHD,
QHD or portrait projects require a separate persisted output/reference format carried through page
placement, Live Source geometry, Runtime preview and Bridge routing. That migration is deliberately
not approximated by adding misleading menu entries in this change.

**Runtime contract:** 30 fps advances `CG_RUNTIME_VERSION` from `1.0.0` to `1.1.0`, because a 1.0
Runtime's strict schema cannot read the new value. Exported packages declare that floor. [[B-384]]
moves the manifest shortfall preflight ahead of strict scene parsing so current/future older
contracts receive the actionable update message. A `1.0.0` binary already installed before this fix
cannot be changed retroactively and may still show its technical parse error; updating the station
is the supported remedy.

## [x] D-193 — Bind-from-canvas has an unmistakable target state ⟨priority: high — the owner, 2026-11-03⟩ — `openspec/changes/designer-variables-tab/`

**What:** use one fixed-position Bind/Unbind toggle per Variables row and make the temporary
Bind-from-canvas mode visually different from ordinary selection: the toggle changes between link
and unlink glyphs, its hover/active state is violet, the pointer gains an unmistakable link badge and
a compatible hovered element receives a dashed violet target frame. **Why:** two actions in different
columns move the operator's target, while a generic crosshair and selection-coloured outline do not
explain whether a click will select, draw or bind. **Acceptance:**

- WHEN the author activates Bind THEN the canvas and its pasteboard use a link-badged pointer rather
  than the ordinary selection arrow or generic crosshair
- WHEN Bind is active but no element is hovered yet THEN the dark editing area around the output has
  a violet inset frame and soft shadow so the pending action area is already clear without changing
  the output frame itself
- WHEN Bind is active THEN a compact instruction above the work area says `Select an element` and
  names the element families compatible with that Variable type
- WHEN that pointer moves over a compatible unlocked visible element THEN a violet dashed target
  frame follows that element's rendered, animated and rotated geometry without showing resize handles
- WHEN the pointer leaves the element, Bind is cancelled or a binding is committed THEN the target
  frame disappears
- WHEN a field is unbound THEN its fixed binding toggle shows Bind with a link icon; WHEN it is bound
  THEN the same control in the same location shows Unbind with an unlink icon
- WHEN the Bind state is hovered or active THEN its icon is violet rather than the blue
  selection/action colour; WHEN the Unbind state is hovered THEN it is red to identify the removal
  action

## [~] D-194 — Registered Looks have a distinct visual identity ⟨priority: high — the owner, 2026-11-03⟩ — `openspec/changes/designer-responsive-toolbar-look-visibility/`

**What:** distinguish registered Looks from ordinary reusable compositions with one semantic visual
identity across the Compositions panel and Timeline: a multi-panel Look icon, a restrained violet
type token, and a slim row accent. Headings and names stay neutral, and no user-facing default badge
is shown because the operator selects the active Look before Take. Keep the open/selected state blue
and lock/error state red so type and state never compete. Resolve Look membership from the registered
instance-to-composition relation, never from a `look-*` name. **Why:** Looks are stored as
compositions but switch one-of-N and have
different visibility behaviour; presenting both with the same component glyph and indigo colour
hides that operational distinction. **Acceptance:**

- WHEN an ordinary composition and a registered Look are listed together THEN the ordinary row uses
  the neutral Component glyph while the Look uses the violet multi-panel glyph and a slim violet row
  accent without recolouring every label
- WHEN the Look's root instance appears in the Timeline THEN its glyph and lifespan bar use the Look
  identity while its name remains neutral
- WHEN the Looks list renders THEN neither Looks nor ordinary compositions receive a `default` badge
  or Set-default action; the schema fallback stays internal for compatibility only
- WHEN either row is active/selected or locked THEN blue still means active/selected and red still
  means locked/error; Look violet remains a type cue rather than a state cue
- WHEN a Look is renamed or its name never starts with `look-` THEN its identity remains unchanged
  because registration, not naming, determines its type

## [~] D-195 — Look lifecycle is managed once, below Compositions ⟨priority: high — the owner, 2026-11-03⟩ — `openspec/changes/designer-responsive-toolbar-look-visibility/`

**What:** make the Compositions panel the single lifecycle surface for Looks. Ordinary compositions
stay in the upper list; registered Looks always render in a distinct lower section whose own header
contains an icon-only **Add Look** action and **Delete multi-frame group**. The Inspector keeps only
actionable Live Source state/refusals and omits permanent empty/help copy. Renaming either
representation keeps the Look/composition label synchronized. Deleting a
Look from either its Look action or backing-composition action atomically deletes the registration,
home instance and backing composition. Removing a non-empty multi-frame group warns with the Look
count, then deletes every owned Look and composition in one undoable operation; an empty group can be
removed directly. **Why:** two lifecycle surfaces drifted, and preserving a backing composition after
deleting its Look left an object whose meaning differed between the Inspector and Compositions panel.
**Acceptance:**

- WHEN a Look exists and an ordinary composition is added later THEN every ordinary composition is
  still listed above the Looks section and the new composition ends at the bottom of that upper list
- WHEN the author chooses **Add Look** from the Looks header, including while a Look composition is
  open, THEN the new Look is registered in the original group home without navigating away
- WHEN **Show Look on composition** is chosen from a Look or unrelated composition THEN the group
  home opens and that Look becomes active; when the home is already open only the Look changes
- WHEN a Look or its registered backing composition is deleted THEN its registry row, home instance
  and backing composition all disappear; any schema fallback moves internally to a survivor, and
  the successful deletion toast is neutral rather than the red failure treatment
- WHEN **Delete multi-frame group** is used on a non-empty group THEN a destructive confirmation
  states how many Looks and compositions will be removed; confirming removes them as one undoable
  operation, while an empty group needs no warning
- WHEN the composition Inspector renders THEN it has no Look create/rename/delete controls; only
  actionable/used Live Source state can appear there and the canvas Look picker remains the
  visibility selector
- WHEN the multi-frame toolbar action is hovered THEN its tooltip is the concise action name
  **Add multi-frame group** (or the concise already-added state)

## [x] D-196 — Preview switches Presets without leaving rehearsal ⟨priority: high — the owner, 2026-11-03⟩ — `openspec/changes/designer-responsive-toolbar-look-visibility/`

**What:** add a compact, wrapping Preset button group below the fixed Preview transport, with its Preset
heading on a separate line above the choices. Preset is the user-facing broadcast term; the legacy
Look schema/API remains unchanged for project compatibility. Buttons share one base width; only a
longer label may grow its own button, up to a bounded maximum. The active Preset uses the shared tint
plus a clear inset frame as well as `aria-pressed`. The controls appear when the previewed composition
has one or more registered Presets, including a visibly selected single-Preset state. The selection is
local to the open Preview, is sent through the existing runtime Look cut, and never changes stored
project data or the authoring Canvas selection. Keep Preview Variables focused by omitting every
composition/Preset namespace whose complete subtree
has no editable field. **Acceptance:**

- WHEN Preview opens from a multi-Preset composition THEN it starts from the authoring Preset when valid
- WHEN a composition has one Preset THEN Preview still shows that Preset as selected
- WHEN new Presets are added THEN their default visible names are `preset-1`, `preset-2`, … while
  existing legacy `look-*` projects still open unchanged
- WHEN another Preset is selected during playback THEN Preview cuts immediately without reopening or
  restarting the modal, and subsequent transport/data commands keep working
- WHEN Preview closes THEN its Preset choice has not changed the project or Canvas selection
- WHEN a composition or Preset and all its descendants have no editable fields THEN Variables shows no
  heading or empty group for it

## [~] D-197 — Repeater rows can enter and exit in sequence ⟨priority: high — owner follow-up, 2026-11-04⟩ — `openspec/changes/stagger-repeater-item-entrances/`

**What:** A Repeater can apply one shared entrance effect to its stamped rows and delay each row
after the previous one by an authored stagger. The first row starts immediately; `none` preserves
the historical simultaneous presentation.

**Why:** Score tables, team lists and weather cards need an ordered broadcast build instead of
every repeated item appearing at once.

**Acceptance:**

- WHEN an author chooses an entrance and item delay THEN the Inspector also offers the effect time
- WHEN the Repeater plays THEN row N starts after `(N - 1) × item delay`
- WHEN playback pauses, resumes, stops or is removed THEN the entrance timeline freezes, continues,
  restores or tears down without leaving timers or hidden rows behind
- WHEN an older Repeater has no entrance fields THEN all rows remain visible together as before

**Follow-up:** add an optional ordered exit through the shared outro contract, show effects during
canvas playback/scrubbing, expose automatic noneditable row-number text and alternating row fill.
Entrance follows list order (top-to-bottom for teams). Exit order is an explicit author choice,
defaulting to last-to-first, independent of the movement direction; the background waits for all
rows before playing its authored closing keyframes.
Entrance and exit durations are separately editable; older Repeaters inherit the former shared
duration for exit. Hidden rows do not add dead time to the visible exit cascade.
An immediate Stop never reveals fully clipped, not-yet-entered slide rows. The bounded outro
watchdog allows the authored finite exit duration instead of truncating legal long cascades.

## [x] D-198 — File-only Sequence data stays inspectable in CG Control ⟨priority: high — the owner, 2026-11-04⟩ — `openspec/changes/complete-weather-repeater-data/`

**What:** keep File-only rows out of the narrow Inspector editor, but add a read-only data dialog
that shows the currently staged or applied rows using the template's real column labels and numeric
aliases. Validate the displayed cells against the current template schema and identify invalid cells
without changing them. **Why:** File only correctly makes the workbook the editing source, but hiding
the packaged values leaves the operator unable to confirm what will be sent or diagnose an older
project whose rows no longer match its allowed choices. **Acceptance:**

- WHEN a paged Repeater is File only THEN CG Control offers **View current data** beside its file
  connection controls without restoring inline row inputs
- WHEN the dialog opens THEN it shows every current row in one scrollable table, using column labels
  and operator aliases while retaining the canonical value in context
- WHEN a cell violates the current field type, range or exact choices THEN the dialog shows the
  invalid-cell count, marks the exact row and column and exposes the expected constraint
- WHEN the operator closes the dialog THEN no draft, attachment or on-air value has changed

## [x] D-199 — Preview can rehearse the authored playout lifecycle ⟨priority: high — owner follow-up, 2026-11-07⟩ — `openspec/changes/add-preview-playout-transport-mode/`

**What:** add one explicit **Rehearse** toggle beside Preview loop / Ping-pong. While it is
active, hide the ordinary timeline loop and step controls and show **Play**, **Next** and **Stop** so
the author can rehearse intro, hold/content progression and outro with the authored lifecycle.
While it is inactive, the existing Play remains a plain linear timeline pass from first to last
frame and ignores hold loops, outro triggers and other playout state. **Acceptance:**

- WHEN Rehearse is off THEN Preview loop, Ping-pong and timeline stepping keep their current
  authoring behaviour, and Play always runs linearly from frame zero to the timeline end
- WHEN Rehearse is on THEN those authoring controls are hidden and Play / Next / Stop use the
  same lifecycle meanings the exported template exposes to CG Control
- WHEN Stop is pressed in Rehearse THEN the picture clears exactly like Stop in the dedicated
  Preview; a Sequence with authored keyframes after Out point keeps its current content mounted,
  plays that Outro and moves the timeline cursor with it, while an immediate-clear composition
  settles the cursor directly at the timeline end without a race or partial-frame jump; leaving
  Rehearse restores the normal authoring picture
- WHEN the mode is switched or Preview is closed THEN no project, keyframe, playhead marker or
  playout setting is changed
- WHEN the selected composition cannot use Next THEN Next is visibly disabled rather than silently
  acting like timeline step-forward

## [~] D-200 — Ticker separator image has an independent vertical offset ⟨priority: medium — the owner, 2026-11-08⟩ — `openspec/changes/ticker-separator-vertical-offset/`

**What:** Add a signed pixel offset below the ticker image separator's width and height controls so
the author can move that picture higher or lower without moving the ticker text.

**Why:** Different logo artwork has different transparent padding and visual centres; following the
ticker's general vertical alignment alone can leave the chosen picture visibly misaligned with text.

**Acceptance:**

- WHEN an image separator is selected THEN the Inspector exposes a signed vertical-offset input
- WHEN the offset changes THEN negative values move only the separator upward and positive values
  move it downward in the authoring Canvas, Preview and exported/on-air runtime
- WHEN an older ticker has no offset THEN its separator remains at the existing aligned position

## [~] D-201 — Foreground graphics and titles can travel with a live frame ⟨priority: high — the owner, 2026-11-08⟩ — `openspec/changes/live-plate-foreground-overlays/`

**What:** Let a live frame own a title or other authored foreground element so the frame and its
label can swap together between looks while that foreground paints above the external live producer.

**Why:** The current page is below the live producer, so a text element can be correct in the
Designer stack and still disappear behind the live picture on air. Re-entering the two captions in
CG Control after swapping left/right inputs is not an acceptable operating workflow.

**Acceptance:**

- WHEN an authored foreground element belongs to a live frame THEN it paints above that frame's live
  producer in output while ordinary background graphics remain below it
- WHEN a visual element overlaps a lower live plate within the same template and preset THEN it
  is assigned to the foreground automatically, unless Behind inputs overrides it
- WHEN two framed inputs swap through a look THEN each frame's title and foreground treatment travel
  with the frame without rewriting field data
- WHEN no foreground overlay is needed THEN the template uses the existing single-page path and
  consumes no extra static-CG layer

**Designer Auto layout follow-up** · `openspec/changes/operator-live-frame-placement/`

- WHEN editing a preset containing multiple child compositions that each hold a live plate and
  its title THEN Auto layout uses the frame bounds and Arrange or Swap moves the title with the
  frame, preserving its styling, bindings and relative position
- WHEN selecting two or more eligible visual layers THEN Auto layout supports mixed selections
  such as a live plate, an ordinary composition, a shape and a Repeater, preserving proportions
  and layer order with one Undo per layout action
- WHEN a composition instance contains a single live plate THEN its ratio lock keeps the child
  composition's proportions during numeric and Canvas resize. The author can unlock it or restore
  a previously stretched instance. Opening a saved project preserves its transforms. Active cells
  in a legacy Arrangement use the Arrangement's own sizing rules.
- WHEN authoring a registered preset THEN its composition Inspector offers **Allow Auto layout in
  CG Control** for that preset. The control is exclusive to registered presets.
- WHEN the active preset contains at least two frames THEN that preset's permission and each frame's
  movement and resize permissions determine whether Arrange is available. If the preset is
  authorized but a frame is locked, CG Control shows the reason.
- WHEN the operator selects an Arrangement in CG Control THEN the active preset reflows in PVW immediately and Update applies the draft.
- WHEN an existing output has a legacy Auto layout permission THEN previously unset presets inherit
  it until the author chooses their individual settings.
- WHEN audio or locked layers are selected with eligible visuals THEN Auto layout leaves those
  layers alone

**Target station observation, 2026-11-10:** CH 1 on 21.32 retained the `chan-ghab` background
and both live producers while its foreground layer 78 was empty. The on-air row still appeared
healthy in CG Control. The prior event that removed the foreground and station recovery remain open.

## [~] D-202 — Mask or revert regions of a live plate ⟨priority: high — clarified by the owner, 2026-11-09⟩ — `openspec/changes/live-plate-reveal-mask/`

**What:** Draw up to eight rectangular mask windows directly on a live plate. Mask keeps the union
of their interiors. Revert keeps the rest of that plate and makes the windows transparent.
Existing linked reveals between two plates keep their authored behaviour.

**Why:** Some inputs have captions burned into the picture. The operator needs to expose just that
part of an input, or leave a transparent opening in the picture for another graphic.

**Acceptance:**

- WHEN a plate is selected THEN a mask can be drawn directly on it with no second input
- WHEN Revert is checked THEN all windows become transparent and the rest of that plate remains
- WHEN the last own-plate mask is removed THEN the entire plate becomes visible again
- WHEN more than one fragment is needed THEN only one input is opened and auxiliary seats stay muted
- WHEN an upper plate selects a lower plate and each mask reaches it THEN the Designer allows that
  linked overlap and the Bridge places a muted clipped copy of the lower input per mask
- WHEN the author edits or removes a mask THEN the other masks keep their geometry
- WHEN the author edits a mask on the Canvas THEN dragging its body moves it and dragging a corner resizes it within the plate, with one undoable edit per drag
- WHEN the author selects an existing mask or finishes drawing one THEN direct editing is active by default and its Inspector icon shows the active state
- WHEN the author cancels an in-progress mask drag THEN the saved window keeps its geometry
- WHEN the author allows mask editing in CG Control THEN **Edit masks** can move and resize those
  authored windows in PVW within their plate. The same authored window follows the plate across
  presets that reuse it. Distinct plates and existing linked reveals keep their own edits.
- WHEN Update on air retains the running input seats THEN the mask and fallback geometry apply in
  place. A change that needs different input layers is applied off air before the next Take.
- WHEN the last linked reveal is removed THEN the plate returns to ordinary overlap validation
- WHEN plates overlap without that explicit relation and **Allow live plate overlap** is off
  THEN both remain red and export is blocked
- WHEN the relation is missing, self-referential, cyclic or a window does not reach the lower plate
  THEN export is refused with a targeted error
- WHEN the live-source band lacks the extra layers required by the masks THEN take is refused before
  any producer or graphic is put on air

## [~] D-203 — Timeline layers expose Rule and Step participation ⟨priority: medium — the owner, 2026-11-08⟩ — `openspec/changes/timeline-automation-badges/`

**What:** Add small, distinct Timeline badges beside the existing Data-key badge for Value Rules and
Countdown Steps. The Step badge appears both on the countdown that owns the step set and on every
element explicitly changed by it.

**Why:** An author can currently see that a layer has a Data key, but automation hidden in Rules or
Steps is discoverable only after opening inspectors and dialogs.

**Acceptance:**

- WHEN a layer owns one or more Value Rules THEN its Timeline row shows the Rule badge
- WHEN a countdown owns Steps THEN its Timeline row shows the Step badge
- WHEN one of those Steps explicitly changes another element THEN that target row also shows the
  Step badge
- WHEN a layer has none of those relations THEN no automation badge is shown for it

## [~] D-204 — Shared Library images drag directly onto the Canvas ⟨priority: medium — the owner, 2026-11-08⟩ — `openspec/changes/drag-shared-images-to-canvas/`

**What:** Make image tiles in both Shared Library layouts draggable onto the Canvas, matching the
Project Assets gesture while creating an image whose source remains `shared`.

**Why:** Shared images were selectable through the Image source picker but could not use the faster
drag-to-place workflow already available to project assets.

**Acceptance:**

- WHEN an image tile is dragged from Shared Library grid or list view onto the Canvas THEN a shared
  image element is created at the drop position and selected
- WHEN the same gesture starts in Project Assets THEN its existing project-source behavior is
  unchanged, including compatibility with old drag payloads that have no source marker
- WHEN a Shared Library font tile is shown THEN it is not exposed as a Canvas image drag target

## [~] D-205 — Keep the graphic on screen after a Content-driven hold completes ⟨priority: high — the owner, 2026-11-09⟩ — `openspec/changes/content-driven-exit-delay/`

The composition's Playback Inspector exposes **Exit delay** in milliseconds for an effective
Content-driven hold in Auto-out or Loop cycle. After all active hold drivers finish, the graphic
remains in Hold for the authored duration, then plays its existing Outro. An Azan announcement can
remain visible for one minute by setting 60000 ms. Stop interrupts the delay. A value of zero
preserves immediate automatic exit. Each pass measures its own delay, before the Outro and the
separate off-screen gap between passes.

## [~] D-206 — Issues messages can be selected and copied ⟨priority: medium — the owner, 2026-11-09⟩ — `openspec/changes/copy-designer-issues/`

The author can select issue text and copy it with the operating system's clipboard shortcut.
Clicking or selecting text keeps the Issues dialog open. A separate control selects the
affected element when available and can be activated with the keyboard.

## [~] D-207 — Replace a Sequence’s existing picture pages ⟨priority: high — owner, 2026-11-10⟩ — `openspec/changes/replace-designer-sequence-images/`

**What:** Add explicit Replace actions for selected images and for a folder in the Designer Sequence inspector.

**Why:** Owner workflow confirmed on 2026-11-10.

**Acceptance:**

- WHEN Replace imports successfully THEN the new sorted picture pages replace the old pictures in one undoable edit, preserving text and composition pages. WHEN the picker is cancelled or no pictures are readable THEN preserve the old pages.

## [~] D-208 — Set defaults for new projects ⟨priority: high — owner, 2026-11-10⟩ — `openspec/changes/new-project-defaults/`

**What:** Provide Designer settings for the initial New project choices, including frame rate, format, duration and other supported defaults.

**Why:** Owner workflow confirmed on 2026-11-10.

**Acceptance:**

- WHEN defaults are changed THEN a later New project dialog starts from them, including after restart. Per-project changes do not change the defaults or existing projects.

## [~] D-209 — Author clock separators and count display ⟨priority: high — owner, 2026-11-10⟩ — `openspec/changes/author-clock-display/`

**What:** Add independent spacing and vertical placement for clock separators, including custom formats like `HH-mm-ss`, one-click countdown display as total minutes or hours and minutes, and a countup start and optional ceiling.

**Why:** Owner workflow confirmed on 2026-11-10.

**Acceptance:**

- WHEN the countdown is 90 minutes THEN the author can choose 90 or 01:30. WHEN a countup range is authored THEN it starts at that value on Play and holds at the ceiling. Absent settings preserve existing clocks.
- WHEN separator spacing or vertical offset changes THEN the separators in the default and custom formats move consistently in Designer, Preview and exported output. The digits keep their vertical position.
- WHEN the author chooses a format preset THEN countdown and countup offer `HH:mm:ss`, `HH:mm`, `mm:ss`, `m` and `ss`. Wall clocks offer `HH:mm:ss`, `HH:mm`, `hh:mm a` and `hh:mm:ss a`.
- WHEN the preset displays multiple numeric parts THEN the author can separate them with a colon, period, hyphen, slash or space. The setting preserves the space before the meridiem.
- WHEN the author selects **Custom** THEN the current format is available for editing. Opening a saved clock preserves its format and behavior. Display choices leave countdown target precision and deadlines unchanged.

## [~] D-211 — Export renamed VCG files as independent templates ⟨priority: high — owner, 2026-11-10⟩ — `openspec/changes/export-named-template-variants/`

**What:** A deliberate change to the proposed .vcg filename makes an independent named template in CG Control.

**Why:** Owner workflow confirmed on 2026-11-10.

**Acceptance:**

- WHEN the suggested filename is used THEN the existing composition package id is preserved. WHEN the author chooses another filename THEN that name gets a stable, separate package identity; re-exporting the same variant updates it.

## [~] D-212 — Embed a still preview in exported templates ⟨priority: high — owner, 2026-11-12⟩ — `openspec/changes/embed-designer-template-thumbnails/`

**What:** Include a small PNG of the exported composition in every Designer VCG for browsing shared packages in CG Control.

**Acceptance:**

- WHEN a composition has an authored Hold start THEN the thumbnail uses that timeline frame. Otherwise it uses the midpoint of the active range before Outro start, or the active range midpoint when there is no Outro start.
- WHEN a VCG is exported THEN the preview travels as `thumbnails/320.png` and CG Control displays it in Shared folder. If capture is unavailable the package still exports with a fallback preview.
- WHEN the composition has live plates or a picture Sequence THEN the preview shows the authored plate fallback and a representative authored picture. An operator-filled Sequence without pictures has a visible image-sequence placeholder.
- WHEN a live layout has several presets THEN the preview shows the shared composition with the single preset that has the most visible plates. The last authored preset wins ties.

## [~] D-213 — Allow live plates to overlap in authored order ⟨priority: high — owner, 2026-11-12⟩ — `openspec/changes/allow-live-plate-overlap/`

**What:** **Allow live plate overlap** is enabled by default on a Designer composition. Unchecking it restricts that composition. It appears
under **CG Control** when one or more live plates are selected and in the Composition Inspector
with nothing selected. Validation follows the open output and its nested plates. When the option is
enabled, co-visible live plates can overlap and their authored back-to-front order governs the
overlap in Designer and in output, including nested frames and each preset.

**Acceptance**

- WHEN the option is explicitly off THEN ordinary overlap blocks export and valid linked
  reveals keep their existing behavior.
- WHEN the setting is absent and a foreground plate has a valid mask over another plate THEN
  export succeeds and keeps the upper picture inside its own mask.
- WHEN the author selects a plate THEN the Inspector offers the single-plate mask controls.
  New overlaps are configured with **Allow live plate overlap**. Saved linked reveals remain
  playable and survive editing and re-exporting the project.
- WHEN the option is enabled THEN Preview and export carry the authored paint order of co-visible
  plates, including instances nested in the composition.
- WHEN different presets require different layering THEN each preset uses its own authored order.
  If the order cannot be represented or safely changed with the available producer layers,
  preflight or Bridge refuses with the affected preset and a precise reason.
- WHEN output is refused THEN the current programme remains in force.
- WHEN the author enables **Allow overlap when moving or resizing** for an ordinary
  live plate under **CG Control** THEN its permitted movement or resize may create an
  overlapping destination in CG Control. This per-plate setting defaults off and
  the composition continues to control overlap in the authored design.

## [~] D-214 — Set a shared frame title's visibility per preset ⟨priority: high — owner, 2026-11-14⟩ — `openspec/changes/set-instance-title-visibility/`

**What:** Let the Designer hide a text layer in one composition instance while reusing the
same live frame and title in another preset.

**Acceptance**

- WHEN the author selects a nested frame instance THEN its Inspector lists the direct text
  layers that can be hidden on this instance.
- WHEN the title is hidden in the solo preset THEN only that preset loses the title. The other
  presets still show it with the same data key, and the frame remains available for switching.
- WHEN the project is saved, reopened or exported THEN the authored visibility survives and
  appears in Designer, PVW and on air.

## [~] D-215 — Adjust text vertically inside its box ⟨priority: medium — owner, 2026-11-15⟩ — `openspec/changes/offset-text-in-box/`

**What:** The Designer Inspector provides **Text vertical offset** in signed scene pixels for
Text, Ticker, Clock and text pages in Sequence. It follows the authored vertical alignment and
stays with the project and exported template.

**Acceptance**

- WHEN the offset is negative or positive THEN only the text moves up or down respectively in
  Canvas, Preview and programme output. Fit, clipping, background and padding retain their authored behavior.
- WHEN a Ticker already has an offset on its separator image THEN the text and separator retain
  independent offsets. Clock punctuation keeps its own correction and Sequence pictures keep their placement.
- WHEN a fixed Text box switches to Auto size THEN its offset is held for the next fixed box.
- WHEN the offset is absent or zero THEN the text uses the original placement.

## [~] D-216 — List project fonts first ⟨priority: medium — owner, 2026-11-15⟩ — `openspec/changes/prioritize-project-fonts/`

**What:** The shared Inspector font selection shows the project's imported fonts at the top.

**Acceptance**

- WHEN the project contains added fonts THEN Project fonts is the first option group in Text,
  Ticker, Clock and Sequence.
- WHEN new fonts appear THEN the current font selection remains in force.

## [~] D-217 — Show elapsed playback in Designer ⟨priority: medium — owner, 2026-11-15⟩ — `openspec/changes/show-designer-playback-elapsed/`

**What:** Show the time spent playing next to the actual frame readout, in ordinary playback and
Rehearse. Keep the elapsed readout available while stopped.

**Acceptance**

- WHEN the playhead freezes and the ticker keeps moving THEN elapsed time continues.
- WHEN the operator pauses ordinary playback THEN elapsed time stands still until Resume.
- WHEN playback ends, including after a Rehearse outro, THEN elapsed time resets.
- WHEN the author clicks or drags the ruler, selects a timeline keyframe or steps while idle THEN
  the elapsed readout shows the selected frame time in minutes, seconds and hundredths at project fps.
  At 25 fps, frame 136 reads `00:05:44`. A new playback session starts its own clock.

## [~] D-218 — Author Focus controls for Designer live layouts ⟨priority: medium — owner, 2026-11-15⟩

**What:** Let Designer authors enable numbered per-frame Focus in CG Control and set Focus, Return and solo switch effects for their presets.
**Why:** Authored live layouts such as 3ghab need the operator shortcuts available to Control-authored layouts while retaining their own linked artwork.
**Acceptance:**

- WHEN the author enables Focus and exports a preset with valid frame destinations THEN CG Control offers numbered Focus controls for the configured frames in PVW and PGM.
- WHEN the operator selects Focus, switches solo frames or returns THEN the applicable Designer-authored effect runs and Return restores the original preset with its input, title, crop and mask geometry.
- WHEN a graphic belongs to a frame in the authored destination THEN it follows the frame and its per-preset visibility throughout the supported Focus workflow.

- WHEN a source has no matching solo preset THEN the Inspector still offers creation and links the new editable solo to that source. Undo removes the preset and its link together.

**Change:** `openspec/changes/author-designer-focus-effects/`. Each numbered Focus shortcut can use an existing or freshly created single-plate preset carrying the same source key.

## [~] D-219 — Author and play Upcoming Programs ⟨priority: high — owner, 2026-11-24⟩ — `openspec/changes/add-upcoming-programs/`

**What:** Add Upcoming Programs as a native Designer element. CG Control can air a list prepared in
Designer, edit a list for the current show, or use the active Playout playlist with display overrides.
The same presentation can run as a full-screen playlist item or over a running program.

**Why:** A channel can promote its next programs with the right titles, airtimes and media even
when the rundown changes close to transmission.

**Acceptance:**

- WHEN a designer adds Upcoming Programs THEN its dedicated Inspector authors Single, Side by side,
  Sequential or Carousel, with controls for airtime, visible card capacity and page advance where applicable.
- WHEN the designer edits the card design THEN every card in that element uses its authored size,
  background and border, with separate Carousel focus styling. The title, airtime and photo/video frame
  have their own positions and sizes. Title and airtime style, including font size and color, is
  independently adjustable. Designer can show the photo/video frame with a safe preview placeholder.
- WHEN titles or airtimes include Persian text, Latin text or numbers by themselves THEN each region
  follows its own Auto, RTL or LTR direction and stays at the authored alignment. Focused title and
  airtime settings can be styled independently. Unset focused settings inherit from their ordinary card.
- WHEN the author chooses Keyboard, Persian, Latin or Arabic-Indic in Digits THEN title and airtime
  each use their own display choice. The focused roles can Inherit or override those settings.
  Stored titles and airtimes keep their original text and digits.
- WHEN the author chooses Fixed Carousel focus THEN focus stays in its chosen Start, Center or End
  slot as programs advance. With Across cards, focus moves over the same stationary cards in
  program order and the Next effect runs when the group changes. Focus move duration controls
  the scale and opacity animation within a group.
- WHEN the author enables Allow overlap THEN the focused Carousel card can extend over its
  neighbors and appear above them while their positions stay fixed. The setting works with both
  focus behaviors and starts disabled.
- WHEN the designer creates a new Upcoming Programs element THEN it starts with an updated
  broadcast card design and seven editable English sample titles and airtimes. The established
  Carousel placement and timing defaults apply. Opening saved projects preserves their styles and
  rows, including a deliberately empty list.
- WHEN a new sample has no selected media THEN it can show Designer's generated artwork in
  Rehearsal. Selecting Prepared hides the built-in artwork until the author assigns real media.
- WHEN the author styles the Media frame THEN its border color, width, radius and letterbox
  background are adjustable independently of the card border. A zero media border width hides
  the media border. The media frame keeps its authored position, size and fit. The appearance
  survives save and export.
- WHEN the author lays out Side by side or Carousel cards THEN their spacing can stay Auto or use
  a Fixed gap in scene pixels, including zero. Side by side and fixed Carousel without overlap
  measure visible card edges. Across cards and Carousel with overlap measure the stationary slots.
  The layout fits the available bounds and the saved setting survives export.
- WHEN the author sets Vertical alignment to Top, Center or Bottom THEN each Side by side or Carousel
  row lines up its cards on the chosen edge or center, including with a larger overlapping focus
  card. Fixed-height Side by side also aligns the entire row group in the available height. New
  elements start at Center. An older fixed-height Side by side element with the setting absent
  keeps Top, which the Inspector displays.
- WHEN a Sequential or Carousel element changes pages THEN it uses the saved Next motion.
  Page effect uses the authored page transition and duration. Exit then enter finishes every
  outgoing card's effect before starting the new page. Each phase has its own effect, motion,
  duration and, for Staggered cards, interval and logical order.
- WHEN Carousel moves focus within an Across cards group THEN it still uses Focus move duration.
  Moving between groups, stepping through Fixed Carousel, or changing the page in Sequential
  uses Next motion. Normal Out uses the run's Exit and Quick Stop cancels pending card motion.
- WHEN an Upcoming Programs graphic first appears THEN Entrance uses the authored effect and
  duration. Together animates the visible group. With Staggered cards, each card starts in the
  chosen logical order, with a separate start interval and effect duration per card. Staggered
  Entrance starts first to last by default. Page turns and focus moves keep their own timing.
- WHEN the operator uses normal Out or a finite run ends THEN Exit uses its independently authored
  motion settings once on the currently visible cards. Staggered Exit starts last to first by
  default. Content-driven completion waits for the final card's effect before the authored
  composition Outro. Quick Stop cancels a running stagger and clears the cards.
- WHEN the author saves or exports the graphic THEN each phase keeps its mode, effect, duration,
  start interval and order. Existing graphics keep Together by default and absent effects stay
  disabled.
- WHEN the designer sets Repeat for Sequential or Carousel THEN rehearsal loops through the selected
  list indefinitely or completes the configured number of full passes. The authored setting stays
  with the element and the full-screen playlist slot keeps its own duration.
- WHEN the designer includes Upcoming Programs in Content-driven Hold and its finite run finishes THEN
  the whole composition plays its authored Outro after its other enabled drivers and any Exit delay.
  Single and Side by side finish after one Dwell. Sequential and Carousel finish after their configured passes.
- WHEN the included list repeats indefinitely THEN the graphic remains in Hold until the operator takes
  it Out or the scheduled window ends. Existing templates retain their previous Hold settings until the author opts in.
- WHEN the designer previews the element without a playlist THEN seven sample programs exercise the
  layouts and timed or manual navigation in browser rehearsal. The author can add, remove or reorder
  test entries, enter titles and times, and choose Project images or videos. Rehearse displays the chosen
  media in the authored frame.
- WHEN a card displays video THEN motion is limited to the active Single or Sequential card or the
  focused Carousel card. Side by side and surrounding Carousel cards show the poster generated from
  the selected video. A decoded frame or text fallback covers missing posters. During a transition
  the outgoing card's video and sound stop as soon as focus moves.
- WHEN the author opens the Test media picker THEN it lists the project's existing images and videos
  in a modal. Choosing a video assigns it and generates a reusable poster linked to the conformed
  clip. Project Assets and the picker show the video as one item with that poster as its thumbnail.
  A generated poster appears on its own only when the project uses it independently. The empty
  picker points to the normal Project Assets import workflow. Canceling preserves the assignment.
- WHEN the author assigns a Project Sound as Test sound and enables Audition focused video in Designer
  THEN Rehearse can play that sound with the playing focused video in Single, Sequential or Carousel.
  Audition begins off, Side by side stays silent, and the sound ends on pause, focus change or Out.
- WHEN the designer exports without a Prepared source THEN the package retains design and timing and
  omits private rehearsal rows and their sole-use assets. The default creation preset carries no approval to air.
- WHEN the designer explicitly prepares rows for air THEN the package includes those selected titles,
  airtimes and approved media, including generated video posters, so the prebuilt show can use them directly.
- WHEN the operator prepares an Upcoming Programs stack row in CG Control THEN each program can
  have its own display title, airtime and optional photo or video. The operator can add, remove or
  reorder programs without Playout, starting from a copy of published Designer rows or an empty
  list. Each stack row keeps its own list.
- WHEN the operator previews a manual draft THEN CG Control shows its content in the authored
  graphic. Confirming valid changes readies that stack row for Take. Preview and confirmation leave
  program output unchanged until the operator explicitly takes the row.
- WHEN an operator adds an MP4 in CG Control THEN local preparation converts it to a WebM that
  stock CasparCG can decode, generates the poster from the prepared clip and uploads those assets
  for Preview and Take. A ready WebM keeps its original bytes. Preparation leaves the operator's
  source file and last confirmed list intact on failure. An older MP4 card can display its poster
  while the operator reselects the original clip or chooses a compatible replacement.
- WHEN the operator opens the Upcoming Programs media picker THEN authored photos and video
  posters are visible as thumbnails alongside uploaded media. A missing thumbnail uses the
  existing media icon and label.
- WHEN the operator confirms deletion of an uploaded picker item THEN it leaves the picker if
  it is free of confirmed, on-air and other local draft references. Cards using it only in the
  current draft revert to their confirmed or default media and keep their title and airtime edits.
  Packaged Designer media and original local files stay intact.
- WHEN the operator selects the active Playout source or explicitly updates a graphic already on air
  THEN the later integration and live-update contracts apply. An approved live update preserves the
  graphic lifecycle while replacing its content.
- WHEN an operator selects an eligible count of future programs THEN the graphic uses Playout order and
  keeps the selected count independent of per-page capacity, the current page and the highlighted card.
- WHEN an operator sets an event's display title or airtime THEN the override stays with that occurrence
  through schedule changes, can be cleared independently and leaves the source playlist metadata intact.
- WHEN a card uses a photo or video THEN the current focus determines what must be ready for motion
  before display. Other frames use ready stills. A video can use an approved excerpt of the program
  or a separate promo, with a poster or text-only fallback when unavailable.
- WHEN a graphic uses promo audio THEN the selected role and mix policy can make the focused clip
  audible while keeping the other cards silent. Preview listening leaves program audio and mixer levels unchanged.
- WHEN the operator previews and takes Upcoming Programs as a secondary event THEN it appears over the
  playing picture within the host event's window. Page navigation operates inside the graphic.
- WHEN Playout schedules Upcoming Programs as a primary event THEN it occupies a full-screen playlist row
  with its own duration and hands the output to the next playlist item at the scheduled boundary. A prepared
  video asset is available for stations that can schedule clips but cannot schedule dynamic graphics primaries.
- WHEN a feed or asset changes close to transmission THEN the operator can verify the exact prepared revision
  and readiness of each configured output. A take uses one prepared set, and an unavailable set follows the configured
  fallback without displaying stale schedule data, samples, a blank picture or unrequested audio.

**Notes:** Designer authoring covers card design, page and card effects, repeat, Content-driven Outro,
rehearsal data, local sound and explicit preparation for output. Standalone CG Control preparation
can be used before the Playout contract is available. Updating an active graphic, Playout integration,
engine media and audio readiness, and both scheduled air paths retain their own acceptance stages.

## [~] D-220 — Schedule a rolling list of cities by Azan time ⟨priority: high — owner, 2026-12-09⟩ — `openspec/changes/schedule-repeater-rows/`

**What:** A Repeater can order rows by a date and time field bound to the row composition's countdown. It displays a configurable number of the nearest rows and keeps a reached row for a configurable period.

**Why:** An Excel workbook can list dozens of cities, while a broadcast graphic has room for only the next group. Each card needs its own countdown and zero appearance.

**Acceptance:**

- WHEN the author connects an Excel workbook containing 30 cities and sets the visible count to 10 THEN the workbook keeps all 30 rows and Preview shows the nearest 10 in chronological order.
- WHEN a visible row reaches its date and time THEN the child countdown runs its authored At zero step, including a background colour change.
- WHEN a reached row finishes its one-minute retention THEN it leaves the list and the next eligible city fills the opening.
- WHEN the graphic is exported THEN the receiving runtime applies the same schedule and the workbook remains available through the existing Repeater data flow.

## [~] D-221 — Maghrib in Iran's provincial capitals for Ramadan 1448 ⟨priority: high — owner, 2026-12-09⟩ — `openspec/changes/add-iran-maghrib-starter/`

**What:** Add an editable Persian lower-third to Designer Home. The template ships with Maghrib times for the 31 provincial capitals of Iran for all of Ramadan 1448. It displays the scheduled local time for each of the six nearest capitals.

**Acceptance:**

- WHEN an author opens the Home card THEN Designer opens an editable, title-safe RTL graphic with six shaped city tiles over a shared background and a real rendered poster. The 1920 × 1080 frame is transparent outside the city lane and title. The on-air title names Ramadan without displaying a Hijri year.
- WHEN the graphic plays THEN it shows rows with entered deadlines for the current Iran date and displays each city's fixed Maghrib time in Persian digits.
- WHEN a visible city reaches its deadline THEN its tile turns green. Its name and displayed time alternate together between their normal colors and bright amber `#FFBE43` for three one-second cycles without disappearing. After 30 seconds the authored 500 ms **fade-left** exit runs before the next eligible city fills the slot. Setting **Item exit** to **None** refills immediately at 30 seconds.
- WHEN an author creates a fresh Maghrib starter from Home THEN Designer reads the Iran clock once and writes 31 editable **Demo** deadlines with zero seconds. Tabriz and Urmia share the start of the next minute. Cities 3 through 31 follow at minutes 2 through 30 measured from the start of the opening minute. Each row keeps its actual date across midnight. Saved projects, manual entries and Excel imports retain their original seconds.
- WHEN playback starts THEN the first frame reflects the actual time elapsed since each deadline. Already expired cards are omitted. Cards still within their 30 seconds are green and show only any remaining portion of the first three seconds of blinking. Play never restarts either interval.
- WHEN Tabriz and Urmia reach their shared deadline THEN both switch artwork in source order and blink their names and times together for three seconds. At 30 seconds both start the configured exit, and two eligible successors fill their places upon removal.
- WHEN an author enters a city date and time together in the Repeater or connected workbook THEN the row uses that deadline and derives its displayed local time from it. A blank deadline leaves the row unscheduled and its derived hour empty.
- WHEN an author chooses a timetable date and selects **Fill blank deadlines** THEN the matching values appear in blank draft cells, preserving any manual or imported deadlines.
- WHEN an author opens the calendar Repeater's data dialog THEN the single-day picker starts at today in Iran for **Demo** rows, otherwise at **Choose date…**. The picker uses the same Jalali, Gregorian and Lunar Hijri grid as the deadline editor. Choosing or clearing the day alone leaves the rows, displayed times and Excel values unchanged.
- WHEN an author selects **Move demo to date** THEN only unchanged **Demo** deadlines move to the chosen day, keeping their local times and any overnight date offsets.
- WHEN an author selects **Update timetable deadlines** for a supported day THEN the matching bundled times replace only unchanged **Demo** or **Timetable** deadlines. Manual and imported values stay intact. Dates outside the timetable supply no calculated times. Designer can rehearse an explicitly applied timetable outside its season.
- WHEN an author saves the Maghrib workbook THEN Designer writes the current deadline cells as one native date-and-time column using Tehran wall time. It preserves empty cells. The save icon shares the visual treatment of the adjacent file actions.
- WHEN an author inspects the calendar Repeater THEN Designer names the deadline source, displayed-hour destination and countdown steps. The row editor uses the timetable timezone when entering and displaying deadlines, and shows each entered deadline's hour and date.
- WHEN a user inspects the timetable THEN it has 30 times for each of the 31 provincial capitals. The published documentation records the date range, coordinate sources and calculation method.

## [~] D-222 — Configure Steps blink and group changes by element ⟨priority: high — owner, 2026-12-09⟩ — `openspec/changes/order-countdown-steps/`

**What:** The Steps dialog lets authors choose visibility or alternate-colour blink, adjust its
speed independently of its duration, and edit each element's changes together in one table row.

**Why:** An author can highlight a caption or shape with colour while keeping its content readable.
A grouped Changes editor makes it easier to follow a step that affects several properties of
the same element.

**Acceptance:**

- WHEN an author selects Blink THEN Off, On and Timed retain their meanings. An enabled Blink
  offers a full cycle period of 400–10000 ms, defaulting to 1000 ms, and Timed keeps its
  independently authored duration.
- WHEN an author selects alternate-colour Blink THEN the editor offers the selected element's
  applicable colour properties. Playback starts with the current colour and alternates to the
  chosen colour. Visibility Blink starts with the element's normal visible appearance and keeps
  its space in the layout.
- WHEN a timed Blink ends or the step is left THEN the element returns to its effective colour
  and visibility at that point. A configured Blink keeps this appearance steady under reduced
  motion. Preview and exports use the same behaviour.
- WHEN a step has several changes to one element THEN the Changes table shows its heading once
  and lets the author edit or remove each change inside that row. The filter and Add change stay
  available. The step list is visually distinct from the editor and identifies the selected step.

## [~] D-223 — Ping-pong direction for Loop cycle ⟨priority: high — owner, 2026-12-09⟩ — `openspec/changes/ping-pong-loop-cycle/`

**What:** Designer authors can use Forward or Ping-pong for Loop cycle. Ping-pong runs the active composition frames backward between forward passes in Designer playback, exported VCG and single-file HTML.

**Acceptance:**

- WHEN the author selects Ping-pong THEN a forward Intro, Hold and Outro play. If another pass remains, the graphic waits its configured delay and returns through its authored frames at the original frame rate.
- WHEN a finite repeat is configured THEN it counts forward passes and finishes on its final normal Outro. One pass plays forward once.
- WHEN playback pauses during the delay or return THEN Resume continues from the paused position. Stop ends the pending repetition through the normal exit.
- WHEN the timeline returns THEN independent media and content follow their own lifecycle and re-arm only at the next forward pass.
- WHEN an active Ping-pong graphic is exported THEN its runtime requirement is 1.3.6. Existing Forward scenes retain their current runtime requirements.

## [~] D-224 — Remove a shared background from an image sequence ⟨priority: high — owner, 2026-12-12⟩ — `openspec/changes/remove-image-sequence-background/`

**What:** Crop or remove a shared background from PNG, JPEG or WebP images through **Project Assets → + → Image sequence… → Crop or remove backgrounds…**.

**Why:** Authors need consistent removal across frames, even when the background contains several colors or a foreground detail shares one of those colors.

**Acceptance:**

- WHEN the author uses **Choose images…** or **Choose folder…** in **Image sequence**, then selects **Crop or remove backgrounds…**, THEN the picked frames are ready in natural filename order without selecting them again. The active frame shows an original and processed preview that responds to color, tolerance and edge softness. Closing the editor returns to the selected sequence.
- WHEN the author selects a filename in **Preview frame** or uses **First frame**, **Previous frame** or **Next frame** THEN the filename, previews and current position agree. The icon buttons have tooltips and stop at each end. Navigation preserves the palette, color areas, crop, zoom and prepared PNGs.
- WHEN the editor opens or the author removes the last color THEN **Background colour** reads **None**. The preview and prepared PNGs keep the original colors and transparency until a color is sampled or set directly. Cropping works independently.
- WHEN the selection contains images for background removal without a numbered video sequence THEN the sequence dialog shows a thumbnail of the first and last supported inputs in natural filename order. A single input shows one thumbnail.
- WHEN the author selects numbered JPEG or WebP frames THEN **Import as video…** uses the same video conversion flow as PNG.
- WHEN the author samples a color THEN the default **All matching pixels** removes exact matches anywhere in the frame. Tolerance bounds all affected colors and edge softness feathers within that range. The editor identifies the scope and explains when **Connected to edges** protects a sample isolated from the original image border.
- WHEN the author chooses **Use all matching pixels** beside the enclosed sample notice THEN the editor switches scope and removes the sampled color without another click on the image.
- WHEN the author chooses **Add colour** THEN an empty picker opens. Closing it untouched cancels the addition. The first chosen color creates one swatch. Adding another, even for the same color, requires **Add colour** again.
- WHEN the picker opens THEN **Eyedropper** starts off inside it. Only enabling it permits sampling from **Original**. Subsequent samples or manual edits replace the active color, preserving its area and custom settings.
- WHEN the author opens an existing **Background colour** swatch THEN the picker edits that entry. **Clear background colour** removes only the active entry.
- WHEN the author clicks the active palette chip again THEN editing stops and the area overlay disappears. All entries, removal effects and prepared PNGs remain intact. Selecting the chip again restores access to its area and settings.
- WHEN the author enables **Custom settings** THEN the active entry takes a copy of the current shared tolerance, edge softness and scope for independent adjustment. Disabling it restores the current shared values and preserves that entry's area.
- WHEN the author selects **Limit to area** THEN they can draw, move and resize a rectangle on **Original** for that color alone. When a rectangle is present, the author can also set X, Y, W and H in pixels during editing. **Done editing area** returns to the ordinary controls. **Edit area** reopens the rectangle and **Entire image** restores the default. Each rectangle uses relative source coordinates across the batch and leaves the crop unchanged.
- WHEN the author chooses **Connected to edges** THEN every color uses the original image border independently. The rectangle limits where that color affects the result.
- WHEN several colors match one pixel THEN preview and PNGs apply the strongest removal to its original alpha once, then apply any crop.
- WHEN the author moves the crop or uses its handles THEN the palette and the open or closed state of the picker stay unchanged.
- WHEN crop controls are visible THEN **Reset crop** aligns with the X, Y, W and H inputs.
- WHEN the author dismisses the picker with Escape or an outside click THEN the eyedropper turns off and the crop editor stays open with the chosen palette.
- WHEN the author uses the **Zoom in** and **Zoom out** icons in the Original preview THEN the current level is visible as **Fit**, **2×** or **4×**. They can scroll and sample from a higher-resolution image. Zoom preserves the palette, color areas, crop and output dimensions.
- WHEN the author sets **Preview background colour** in the result caption THEN the color appears behind the result alone, including after changing frames or cropping. **Checkerboard** restores the default. Neither control alters the source, sampled colors, output alpha or previously prepared PNGs.
- WHEN the author uses **Zoom result in** or **Zoom result out** in **Result zoom** THEN the result steps between **Fit**, **2×** and **4×** and scrolls independently. The Original view, palette, color areas, crop and prepared PNGs stay unchanged.
- WHEN the author opens the editor THEN each zoom group sits in the caption directly above its own preview. The two preview frames remain equal, aligned and fixed while each image zooms and scrolls independently.
- WHEN either preview scrolls THEN its scrollbar tracks and corner use an opaque theme background independent of the checkerboard and the preview color.
- WHEN a **16:9** selection is shown at **Fit** in a 16:9 viewport THEN opaque pixels fill the frame, even when the crop or its reduced preview is rounded to whole pixels. Other ratios still fit without clipping and the PNG retains the requested dimensions.
- WHEN the author sets a **Free** crop in the preview THEN every frame uses the same relative rectangle at the original pixel scale. Background removal uses the full source image before cropping. Turning off **Remove matching colour** keeps the original colors inside the crop.
- WHEN the author selects **Original**, **1:1**, **16:9**, **9:16**, **4:3** or **3:4** under **Aspect ratio** THEN **Keep** turns on and the largest centered rectangle of the chosen ratio fits inside the current crop.
- WHEN the author enables **Keep** THEN the current pixel ratio is locked, showing **Custom** for a ratio outside the presets. Corner resizing anchors the opposite corner. Editing W or H adjusts the other dimension. X and Y only move the rectangle. Selecting **Free** or clearing **Keep** unlocks it.
- WHEN other frames have different dimensions THEN locked crops use the same relative center and fit the locked pixel ratio within the mapped bounds, allowing for pixel rounding. **Limit to area** stays independent. **Reset crop** and turning **Crop** off restore the full frame and clear the lock.
- WHEN **Prepare PNGs** finishes THEN **Import images** adds the processed frames directly to Project Assets with ordinary image deduplication, and **Download PNG ZIP** packages those same PNGs. The prepared files preserve the filename stems and numbering, and use the original dimensions when crop is off.
- WHEN a prepared batch contains a sequence of at least two numbered PNGs THEN **Use for video…** opens the standard sequence review with the prepared files and keeps the selected frame rate.
- WHEN conversion is cancelled, a source cannot be processed or output names collide THEN Designer produces no partial ZIP and identifies any file error.

## [~] D-225 — Set the time per picture when importing a sequence ⟨priority: high — owner, 2026-12-12⟩ — `openspec/changes/set-image-sequence-hold/`

**What:** Offer **Time per image** in seconds or whole project frames beside the existing frame rate mode and show the total duration before converting the sequence to one video.
**Why:** An animation needs one picture per frame. A series of stills needs enough time to read each picture, including the last one.
**Acceptance:**

- WHEN the sequence opens THEN the initial rate remains the project frame rate and the author can still enter another source rate.
- WHEN the author switches between seconds and frames THEN the per-picture hold converts at the project rate, rounding to whole frames when needed.
- WHEN five images are set to two seconds each or 100 frames each at 50 fps THEN the review and converted video last ten seconds, with 100 frames of each image in order.
- WHEN the author places the timed video THEN a shorter active composition extends automatically by default, a longer one remains unchanged, and undo reverses placement and extension together.
- WHEN the author changes timing or exceeds the conversion budget THEN deduplication respects the effective rate and an oversized job is refused before conversion.

## [~] D-226 — Choose when a timed Hold starts and finish the active Middle pass ⟨priority: high — owner, 2026-12-12⟩ — `openspec/changes/choose-timed-hold-start/`

**What:** Save a per-composition timer origin in Playback. The owner simplified the choice to Hold start and Outro start. Use Outro start by default in both Freeze and Loop middle, including when a project has no stored choice. Preserve explicit choices.

**Acceptance:** Count in playback time and finish the initial traversal. A timed loop completes the current pass before flowing directly into Outro, including on the last forward pass of Loop cycle. An exact boundary never adds a pass. Freeze waits only for any remaining time. Pause preserves position and Stop remains immediate. Preview, Rehearse and exported players agree. The empty-content timed fallback respects the same origin.

## [~] D-227 — Pin the left edge, centre or right edge of Auto text ⟨priority: medium — owner, 2026-12-12⟩ — `openspec/changes/choose-auto-text-fixed-edge/`

**What:** When an author shortens or lengthens a field, keep a clearly chosen point of the Auto box in place, independently of text direction and line alignment.

**Acceptance:** Preserve the visible pose on anchor changes. Keep legacy direction defaults. Verify the same point during Persian field updates in Designer and Preview, selection at the new edge and versioned runtime output.

## [~] D-228 — Enter Follow video Outro delay in milliseconds ⟨priority: medium — owner, 2026-12-12⟩ — `openspec/changes/edit-follow-video-delay-in-milliseconds/`

**What:** Set the delay in the Video Inspector in whole milliseconds. Preserve the playback timing of projects that stored a frame count.

**Acceptance:** Keep one frame for the video tail. Preserve authored millisecond delays in saved projects and exports, including values between frame boundaries. Match B-431 for old and new scenes, with text starting immediately and video at the authored delay.
