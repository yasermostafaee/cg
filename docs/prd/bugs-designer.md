# Bugs — Designer

Bug reports for the **Designer** app (`apps/designer`) and the scene-rendering it
authors/previews (`@cg/template-runtime` text/shape/lifecycle behavior). For the bug
format and Claude's per-bug loop, see [bugs.md](bugs.md).

> **B- numbers are GLOBAL** across all three bug files and are **never reused**.
> When filing a new bug, pick the next unused `B-` number regardless of which file
> it goes in. Bug files: [bugs-designer.md](bugs-designer.md) ·
> [bugs-runtime.md](bugs-runtime.md) · [bugs.md](bugs.md) (cross-cutting / tooling).

---

## [x] B-005 — inspector diamond reverts an animated property to its base value ⟨priority: high⟩ — focused fix

**Repro:**

1. Select a shape; on any animatable property (e.g. Position X) click the diamond at frame F1 to add a keyframe.
2. Move the shape on F1 (the F1 keyframe captures the new value V).
3. Scrub to a later frame F2.
4. Click the diamond (add-keyframe) next to Position X on F2.

**Expected:** a keyframe is added at F2 holding the evaluated value V (the value the field shows and the canvas renders at F2); the shape does not move. (Dragging on F2 already does this correctly.)
**Actual:** the shape reverts to the previous keyframe's pre-move base value — the diamond captured `row.read(element)` (the element's static transform) instead of the evaluated value at the playhead.
**Env:** Browser / Designer dev; reproduces on `main` (preview branch).
**Notes:** Root cause shared with B-006 — the inspector read the static value while the canvas drag path reads the evaluated value at the current frame. Fix: `TransformSection.togglePropertyKeyframe` / `StyleSection.animPointIcon` / `TextStyleSection.animPoint` now capture `effectiveAnimatableValue(el, prop, frame, staticFallback)`. Regression test: `apps/designer/tests/store-animation.test.ts` ("B-005 …"). Living-spec scenario added to `openspec/specs/designer-animation-timeline/spec.md`.

## [x] B-006 — colour field display stays stale when the property is animated ⟨priority: high⟩ — focused fix

**Repro:**

1. Select a shape that has a colour keyframe (e.g. a `fill.color` track).
2. With the playhead on a frame, edit the colour in the colour-picker / hex input.

**Expected:** both the input's displayed value AND the shape update to the new colour, and they stay in sync.
**Actual:** the shape changes (the edit lands as a keyframe via `commitAnimatable`), but the input keeps showing the old value — the colour field displayed the element's static `fill.color`/`stroke.color`/text colour instead of the evaluated colour at the current frame.
**Env:** Browser / Designer dev; reproduces on `main` (preview branch).
**Notes:** Same root cause as B-005 (read path used the static value, not the evaluated value at the playhead). Fix: colour/numeric display in `StyleSection` + `TextStyleSection` now uses `effectiveColorAt` / `effectiveNumberAt` (new colour-aware evaluators in `keyframe-helpers.ts`). Regression test: `apps/designer/tests/store-animation.test.ts` ("B-006 …").

## [x] B-007 — timeline diamond add-keyframe captures the stale base value (all properties) ⟨priority: high⟩ — focused fix

**Repro:**

1. Select a shape; on any animatable property, click the diamond to add a keyframe at frame F1, then move/edit it there (e.g. Position X → 200). The F1 keyframe correctly holds 200.
2. Move the playhead to a later frame F2. The shape correctly DISPLAYS the held value (200).
3. Click the add-keyframe diamond **in the timeline track row** for that property at F2.

**Expected:** a keyframe is added at F2 with the current evaluated value (200); the shape does not move.
**Actual:** the keyframe is added with the property's ORIGINAL/pre-move base value (e.g. 0) and the shape jumps. Dragging or editing the input at F2 captures the correct value — only the diamond was wrong. Affects ALL animatable property kinds (transform numbers, dimensions, opacity, colour).
**Env:** Browser / Designer dev; reproduces on `main` (preview branch).
**Notes:** Distinct from B-005 (which fixed the **inspector** diamonds). This is the **timeline** track-row diamond — a second add-keyframe path. Root cause: `TrackRowLabel.toggleKeyframeHere` captured `row.read(element)` — the element's static base, which is NOT updated when a keyframe is moved — instead of the evaluated value at the playhead (`effectiveRowValue`, which the row's own value readout already used). Fix: the shared `addOrToggleKeyframeAtFrame` (in `apps/designer/src/renderer/features/timeline/TrackRow.tsx`) now captures `effectiveRowValue(element, row, frame)` — one path, all value kinds. Regression tests: `apps/designer/tests/store-animation.test.ts` ("B-007 …", parametric over position.x / size.w / opacity / fill.color). Living-spec requirement generalized + scenario added in `openspec/specs/designer-animation-timeline/spec.md`.

## [x] B-008 — "Bind from canvas" creates duplicate bindings ⟨priority: high⟩ — focused fix

**Repro:**

1. Give a text element a Data key (creates a field), or add a field manually.
2. On that field click **Bind from canvas**, then click a canvas element. A binding is added and bind mode exits.
3. Re-activate **Bind from canvas** and click the **same** element again. Repeat.

**Expected:** binding the same field to the same target is idempotent — no duplicate is added (e.g. one "text on Text" binding, not five). Binding the field to a _different_ element/target is still allowed.
**Actual:** each activation+click added another identical binding, stacking duplicates (5× "text on Text" for one field).
**Env:** Browser / Designer dev; reproduces on `main` (preview branch).
**Notes:** Two requirements: (a) one activation = one bind — `CanvasOverlay` already exits bind mode (`setBindMode(null)`) after a click, verified; (b) the missing guard — `designerStore.addBinding` now **dedupes**: it no-ops when a binding with the same `fieldId` AND structurally-equal `target` already exists (helper `sameBindingTarget`). Same field → a _different_ target (other element, or same element different property) is still added. Store-level guard protects every caller. Regression test: `apps/designer/tests/fields-and-bindings.test.ts` ("B-008 …"). Spec note: the `designer-dynamic-fields` living spec is absent from the working tree (the `add-dynamic-text-fields` change is deleted), so there is no present spec to add a scenario to — the regression test is the executable spec for this fix.

## [x] B-009 — inspector inputs show a STALE value when switching elements mid-edit ⟨priority: high⟩ — focused fix

**Repro:**

1. Two text elements A and B.
2. Type a Data key (e.g. "text1") into element A's **Data key** input but do NOT press Enter / blur (value uncommitted).
3. Click element B.

**Expected:** the inspector shows B's OWN Data key (empty), not A's in-progress value.
**Actual:** the input shows "text1" (A's uncommitted draft) as B's Data key. Saving was already CORRECT ("text1" saved to A, new typing saves to B) — only the DISPLAY was wrong. Same class of bug on the element **Name** input and the **Title / Description / Pattern / Value** text fields and the **stroke / shadow colour** hex fields.
**Env:** Browser / Designer dev; reproduces on `main` (preview branch).
**Notes:** Root cause — these inspector inputs are **uncontrolled** (`defaultValue`, which only applies at mount) and relied on a React `key` derived from the committed **value** (`dk-${currentKey}`, `key-${name}`, `${label}-${value}`). When the selection moves from A to B and both share the same committed value (e.g. both Data keys empty), the key is identical, so React **reuses the same DOM node** and keeps its in-progress draft — A's uncommitted text shows under B. (Commit was fine because `onBlur` fires on A before the switch.) Fix: fold the **selected element id** into each uncontrolled input's key so it re-initialises whenever the selection changes, regardless of value equality — data-key (`dk-${element.id}-${currentKey}`) and Name (`name-${elementId}-${name}`) inputs, and a new `resetKey` prop on the shared `TextField`/`ColorField` (threaded as `element.id` from `StyleSection`/`FieldMeta`, `field.id` from `FieldsPanel`). `RealtimeNumberInput`/`SelectField` are already controlled (buffer resyncs while unfocused / native `value`) and don't exhibit it; the colour popover remounts on open, so it's unaffected. Commit-on-blur is unchanged, so a pending edit still saves to the PREVIOUS element. Regression test: `apps/designer/tests/inspector-input-resync.test.ts` (renders `DynamicDataSection`, types into A, switches to B → B shows its own value AND A's value is saved). Spec: `openspec/changes/fix-inspector-input-selection-resync/` (new `designer-inspector` capability requirement).

## [ ] B-010 — Double-click on a bound text element shows a different value ⟨priority: medium⟩

**Repro:**

1. Bind a text element to a data field (so it renders the field value, not its raw
   authored text).
2. Double-click the element to edit it on the canvas.

**Expected:** editing reflects/keeps the value consistently with what's rendered (no
mismatch between the displayed bound value and the edit surface).
**Actual:** the double-click edit surface shows a different value than the rendered
bound value (the authored/placeholder text vs the field value).
**Env:** Browser / Designer dev — confirm whether it still reproduces on the latest
`main`.
**Notes:** DEFERRED bug, logged for hygiene — **full repro / Expected / Actual and a
regression test to be detailed when scheduled**. Likely the canvas text-edit path
reads the element's authored `text` while the render path applies the binding; relates
to the bindings/`textOriginals` placeholder substitution in `@cg/template-runtime` and
the inspector read-path bugs (B-005/B-006/B-009 family).

## [ ] B-011 — Playwright preview-iframe E2E test is timing-flaky ⟨priority: low⟩

**Repro:**

1. Run the Designer E2E suite (`pnpm --filter @cg/designer test:e2e`) repeatedly.
2. Occasionally the critical-flow test fails at the live-preview assertion (the
   preview iframe hasn't rendered the field value within the 7s `expect` timeout);
   re-running passes.

**Expected:** the preview-iframe assertions are deterministic — they wait on a
"preview ready / rendered" signal, not on elapsed time, so the test never flakes.
**Actual:** intermittently fails on a timing window and passes on re-run.
**Env:** Browser / Designer dev + CI. Observed once on the `refactor/store-slices`
branch (the selection-slice commit): `setPreviewField('headline', 'Hello E2E')`
then `expect(previewFrame.getByText('Hello E2E')).toBeVisible()` timed out, green on
re-run. **Pre-existing**, unrelated to that refactor; currently **masked in CI by
`retries: 1`** (`apps/designer/playwright.config.ts`).
**Notes:** DEFERRED test-infra bug, logged for hygiene — **do not fix now.** Spec:
`apps/designer/tests/e2e/critical-flow.spec.ts` (the `compose → data key → live
preview → …` test, ~line 22); fixture: `apps/designer/tests/e2e/fixtures/designer.ts`
(`previewFrame` / `setPreviewField`). Suspected cause: the test waits on timing
rather than a deterministic "preview ready" signal from the iframe. **Proposed fix
(when scheduled):** have the preview iframe expose a readiness flag once the
runtime's ready promise resolves (post a message / set a marker attribute), and make
the E2E fixture wait on THAT instead of on time; then re-evaluate whether `retries: 1`
can stay or be removed.

## [x] B-014 — Switching a keyframed colour fill to gradient leaves an orphaned, still-applied colour track ⟨priority: high⟩

**Repro:**

1. Select a shape; give its `fill.color` (solid) a couple of keyframes so the colour animates.
2. In the inspector switch the fill from **solid** to **gradient** (or linear).

**Expected:** switching to a fill mode that is NOT keyframe-able removes the colour keyframes for that property (one undo step); the gradient renders statically and is freely editable; no colour animation remains.
**Actual:** the diamond correctly disappears (D-051: gradient isn't keyframe-able), BUT the previous colour keyframes are NOT removed — they stay on the track and the runtime KEEPS animating the colour, while the gradient colour can't be edited; switching back to solid reveals the keyframes were never gone, just hidden. UI says "not keyframe-able" while the data + playout engine still animate it — an inconsistent half-state.
**Env:** Browser / Designer dev; reproduces on `main` after D-051. PRE-EXISTING (the orphaned track predates D-051; D-051 only corrected the diamond's visibility, which exposed the contradiction). Affects every colour property with a solid↔gradient distinction — `fill` on shapes AND `text.color` / `backgroundColor` on text (same keyframeable-iff-solid rule from D-051's registry).
**Notes:** Decision (owner): **Option A** — switching to a non-keyframe-able fill/colour mode DELETES that property's keyframes, as ONE undo step (so an accidental switch is recoverable via undo). Fix where the fill/colour MODE is changed (the inspector's solid→gradient switch handler — likely in `FillPopover.tsx` / the colour-field commit path): when the new mode makes the property non-keyframe-able, remove that property's keyframe track in the same store transaction. Use D-051's registry predicate (`keyframeable(el)` — the gradient ⇒ false rule already exists) as the SINGLE source for "is this still keyframe-able", so the delete triggers exactly when the diamond would disappear — no parallel condition. Cover ALL solid↔gradient colour properties (shape `fill`, text `text.color` + `backgroundColor`), not just shape fill. Regression test: keyframe a solid fill → switch to gradient → assert the colour track is gone, the runtime no longer animates the colour, and one undo restores both the solid mode and its keyframes; parametrize over shape-fill + text-colour. (Confirm during repro that the runtime currently DOES still apply the orphaned track — i.e. the colour visibly animates after the switch — and that the value also stops being editable; if the observed symptom differs, report before fixing.) **DONE** — fixed on `main` (PR #97, `10cf6c8`: `clearOrphanColourTrack` in `fill-commit.ts`). No OpenSpec change; the regression tests are B-014's spec — `apps/designer/tests/fill-commit.test.ts` (unit, parametrized over shape-fill + text-colour) and `apps/designer/tests/e2e/regressions.spec.ts` (E2E).

## [x] B-019 — Dragging an image THUMBNAIL doesn't add it to the canvas (native img-drag steals the cell drag) ⟨priority: medium⟩

**Repro:**

1. Open the Project Assets panel with at least one imported image.
2. Drag the asset by its **thumbnail picture** onto the canvas.

**Expected:** an image element is inserted at the drop point (same as dragging by the asset
NAME), with a drag ghost showing the whole cell (image + name).
**Actual:** nothing is inserted, and the drag ghost is the image ONLY. Dragging by the NAME
works (inserts; ghost = image + name). It looks size-related (a large thumbnail "fails")
only because a bigger thumbnail fills the cell, so the grab lands on the `<img>`.
**Env:** Browser / Designer; both grid and list layouts of the assets panel.
**Root cause:** in `AssetThumb.tsx` the cell `<div>` is `draggable` and its `onDragStart`
sets `dataTransfer 'application/x-cg-asset-id'` (the key the canvas drop reads —
`CanvasOverlay.onDrop`). But the thumbnail `<img>` is **natively draggable**, so grabbing
the picture starts a browser image-drag (no `x-cg-asset-id` payload → the drop sees nothing →
no insert; ghost = the image). Grabbing the name (a `<span>`, not natively draggable) bubbles
to the cell drag, which works (default ghost = the whole cell). The `<img>` is the only
natively-draggable child of the cell.
**Fix:** set `draggable={false}` on the thumbnail `<img>` so the cell `<div>` is the SOLE drag
source. Both grab points then start the cell drag → the payload is set (canvas inserts the
image) AND the default ghost becomes the whole cell (image + name) consistently. No custom
`setDragImage` — the default cell ghost is already the desired image+name. Code defect, no
behaviour spec change (the drag-onto-canvas insert is the existing, working name-drag path).
Test: a component test asserting the thumbnail `<img>` is `draggable={false}` and the cell
carries `draggable` + an `onDragStart` that sets `application/x-cg-asset-id` to the asset id
(`apps/designer/tests/asset-thumb-drag.test.ts`). Branch: `fix/asset-thumb-drag`.
**DONE** — merged on `main` (PR #130, `adaac87`).

## [x] B-020 — adding an image fails intermittently (picker focus-timer races the change event) ⟨priority: high⟩ — focused fix

**Repro:**

1. In the Designer, open the Project Assets panel (or the Shared Library panel) and
   click **Add** → pick a single image in the OS file dialog.
2. Repeat several times.

**Expected:** every pick adds the image — reliably, no retries.
**Actual:** the import fails "most of the time" and only succeeds after a few tries —
the picked file is silently dropped (no loading tile, nothing imported). Intermittent
= a timing race.
**Env:** Browser / Designer dev (Chrome 149); regression on
`feature/D-067-image-import-loading`, introduced by the D-069 freeze fix.
**Root cause:** the D-069 cancel-hang fix added an **unconditional** 400ms
window-`focus` fallback to `pickFiles` (`apps/designer/src/platform/createDesignerBridge.ts`)
to detect a cancelled dialog. But on a **real selection** the dialog's close fires
`focus` too, arming that timer; when its 400ms elapsed before the input's slightly-later
`change` event, the fallback resolved `[]` (a false cancel) and the real selection was
dropped. When `change` happened to beat the timer it worked — hence "try several times".
**Fix:** the host fires the input `cancel` event (Chrome 149; Baseline since
Chromium 113 / Firefox 91 / Safari 16.4 — the app's whole support matrix, incl. the
Firefox File-System-Access fallback path), so cancellation is detected by `cancel`
**alone** and the racing focus-timer fallback is **removed** — nothing pre-empts
`change`. Cancel still resolves `[]` via `cancel` (the D-069 freeze/leak stays fixed) and
a real selection settles via `change` unimpeded. `pickFiles` extracted to its own module
(`apps/designer/src/platform/pickFiles.ts`) for the regression test. No spec-level
behavior change (the D-069 freeze fix touched no OpenSpec spec) → focused fix, no OpenSpec
change. Regression test: `apps/designer/tests/pick-files.test.ts` (focus-then-late-`change`
delivers the selection; ×10 reliability; multi-select; cancel resolves `[]`). Branch:
`feature/D-067-image-import-loading` (same branch as the D-067 PR).
**DONE** — merged on `main` with D-067 (PR #138, `21d9174`).

## [x] B-021 — non-image/font files import as broken tiles (picker `accept` is a bypassable hint) ⟨priority: high⟩ — focused fix

**Repro:**

1. In the Designer, open the Project Assets panel (or Shared Library) and click
   **Add** → **Image…** (or **Add library image**).
2. In the OS dialog switch the file-type filter to **All files** (the picker opens on
   images, but with "All files" set you can navigate and select any format).
3. Select a **pdf / mp3 / mp4**.

**Expected:** unsupported files are rejected — not imported, no tile — and a
non-blocking notice says which were skipped; any valid image(s) in the same selection
still import.
**Actual:** the pdf/mp3/mp4 is added with a **broken thumbnail**. The `<input accept>`
attribute only _hints_ the dialog; it does not constrain what the user can actually
select, and the store imported whatever it was given (`AssetStore.importFile` falls back
to `kind: 'image'` for any extension; `SharedImageStore` is always `image`), so the
broken tile rendered.
**Env:** Browser / Designer; both Project Assets (image + font) and Shared Library.
Reproduces on `feature/D-067-image-import-loading`.
**Root cause:** `accept` is a UI hint, trivially bypassed via "All files". The selection
was never validated after the picker returned, and the stores accept any bytes.
**Fix:** validate the SELECTION after `pick()` returns, before `store`. New single
source of truth `apps/designer/src/shared/asset-types.ts` (allowed extensions + canonical
MIME per kind, mirroring the store's `KIND_BY_EXT`) drives BOTH the picker `accept` hint
(`acceptAttr`, now consumed by `pickFiles`) and the post-pick gate (`partitionSupported`
/ `isSupportedFile`, by extension primarily, MIME as a fallback). Both panels
(`SharedLibraryPanel.addImage` for image; `ProjectAssetsPanel.importKind` for image AND
font) now split the picked files: unsupported ones are dropped before any `begin()`/tile
or `store` and reported through the app's EXISTING toast (`designerStore.showNotice` →
the bottom-centre `<Toast>` in `App.tsx`, auto-dismiss + close), with a concise message
(`skippedFilesMessage` — count + first few names for a large batch); valid ones still
import + prepend. Mixed batch → valid import, rest noticed; all-invalid → just the toast.
No bridge/schema change (renderer-side gate) → focused fix, no OpenSpec change.
Regression tests: `apps/designer/tests/import-loading.test.ts`
("post-pick file-type validation (B-021)" — shared all-invalid, shared mixed,
project-assets Image…+pdf, project-assets Font…+non-font; asserting no store call, no
tile, the valid file still imports, and the toast message via `designerStore`). Branch:
`feature/D-067-image-import-loading` (same branch as the D-067 PR).
**DONE** — merged on `main` with D-067 (PR #138, `21d9174`).

## [x] B-015 — border-radius keyframes don't migrate on uniform↔per-corner toggle ⟨priority: high⟩ — archived: openspec/changes/archive/2026-06-15-migrate-radius-keyframes-on-toggle/

<!-- Change: openspec/changes/migrate-radius-keyframes-on-toggle -->

**Repro:**

1. یک shape با border-radius کلی (uniform) بساز و رویش حداقل یک کیفریم بگذار.
2. روی toggle بزن تا به حالت ۴تایی (per-corner) برود.
3. (سناریو ب) در حالت ۴تایی یک کیفریم اضافه کن — کار می‌کند و در پریویو دیده می‌شود.
4. به حالت uniform برگرد، سپس دوباره به ۴تایی.

**Expected:** کیفریم‌ها هنگام toggle مهاجرت کنند (گزینهٔ ۲):

- uniform→per-corner: مقدار و کیفریم‌های uniform به **هر چهار گوشه** کپی شوند (بدون از-دست-رفتن).
- per-corner→uniform: اگر هر چهار گوشه یکسان بودند همان مقدار/کیفریم‌ها؛ اگر متفاوت بودند **top-left** نماینده شود و سه گوشهٔ دیگر دور ریخته شوند.
- toggle هرگز کیفریمِ زنده را بی‌سکوت گم نکند؛ آنچه روی صفحه بود بعد از toggle همان رفتار را بدهد.

**Actual:** uniform و per-corner دو دستهٔ کیفریمِ **جدا**ی غیرمرتبط‌اند و toggle فقط نمایش را عوض می‌کند (هیچ داده‌ای منتقل نمی‌شود):

- uniform دارای کیفریم → ۴تایی: کیفریم‌های uniform دیده نمی‌شوند (مخفی، نه پاک — با toggle برگشت دوباره دیده می‌شوند).
- در ۴تایی کیفریم اضافه می‌شود و کار می‌کند، ولی بعد از رفت‌وبرگشت uniform↔per-corner، کیفریم‌های چهارگوشه ناپدید می‌شوند (به‌نظر toggle موقعِ جابجایی track را بازنویسی/پاک می‌کند — recon باید روشن کند).

**Env:** Browser / Designer dev؛ روی `main` بازتولید می‌شود.
**Notes:** Root cause در `BorderRadiusSection` / `toPerCorner` / `toUniform` در `apps/designer/src/renderer/features/inspector/StyleSection.tsx`. keyframe/schema-touching — **دو-فازی (recon-only اول)**. هم‌فایل با D-055؛ **بعد از merge شدنِ D-055** برداشته شود تا تداخلِ branch نشود. تستِ رگرسیون: رفت‌وبرگشتِ toggle با کیفریمِ uniform و per-corner، و موردِ چهار-گوشهٔ-متفاوت→uniform (انتخابِ top-left).

## [x] B-016 — gradient text color wipes the box background (text element only) ⟨priority: medium⟩ — fixed: `openspec/changes/archive/2026-06-16-fix-text-gradient-shadow-rendering/` (shared with B-017)

**Repro:**

1. یک المانِ **text** بساز که هم background داشته باشد (رنگ یا fill) هم رنگِ متن.
2. رنگِ متن را روی linear/radial gradient بگذار.

**Expected:** متنِ gradient و پس‌زمینهٔ جعبه مستقل رندر شوند — پس‌زمینه نباید
محو/clip شود.
**Actual:** پس‌زمینه ترنسپرنت می‌شود و جعبه gradient ِ متن را می‌گیرد. علت: متنِ
gradient از shorthand ِ `background: <gradient>` + `background-clip: text` روی همان
node استفاده می‌کند که `background-color`/`background-image` ِ پس‌زمینهٔ واقعی را پاک
می‌کند، و بعد `background-clip: text` هرچه مانده را به glyph می‌برد.
**Env:** Browser / Designer dev؛ روی `main`. **فقط المانِ text** — ticker/clock/
sequence بعد از D-056 دیگر background ندارند (تداخل منتفی)، و ticker اصلاً colorFill
نداشت.
**Notes:** Root cause در `buildText` (`scene-builder.ts:328-337`): متنِ gradient و box
background روی یک node با هم تداخل دارند. `background-clip: text` همهٔ backgroundهای آن
node را به متن clip می‌کند، پس یک node نمی‌تواند هم متنِ gradient هم پس‌زمینهٔ جعبه
داشته باشد. **fix: یک node ِ جدا برای متنِ gradient** (یک wrapper ِ داخلیِ
layout-transparent) — box styling روی el ِ بیرونی می‌ماند. ریسکِ مهم: node ِ جدید نباید
auto-size/fit/measurement، alignment، RTL/bidi، یا target ِ inline-edit را عوض کند.
pre-existing (مستقل از D-052/D-056). تستِ رگرسیون: gradient متن + box background روی
text با هم رندر شوند (background clip نشود). keyframe/render-touching → **دو-فازی**.

## [x] B-017 — text-shadow lands ON gradient text instead of behind it ⟨priority: high⟩ — fixed: `openspec/changes/archive/2026-06-16-fix-text-gradient-shadow-rendering/` (shared with B-016)

**Repro:**

1. یک المانِ **text** بساز و رنگِ متن را روی linear/radial gradient بگذار.
2. یک **Text Shadow** بهش بده.

**Expected:** سایه **زیرِ** متن بیفتد (مثلِ حالتِ رنگِ solid)، و گرادیانِ متن کامل
دیده شود.
**Actual:** سایه **روی** متن می‌افتد و گرادیان را می‌پوشاند — متن شبیهِ «یک سایهٔ
خیلی ریز» دیده می‌شود. با تغییرِ پوزیشنِ سایه معلوم می‌شود گرادیانِ متن **درست** است
ولی زیرِ سایه پنهان شده.
**Env:** Browser / Designer dev؛ هر دو preview و export (فرقی ندارد).
**Notes:** فقط وقتی رنگِ متن **گرادیان** است رخ می‌دهد؛ با رنگِ **solid** سایه درست
زیرِ متن می‌افتد. **box-shadow و shape درست‌اند** (مشکل فقط text-shadow روی متنِ
گرادیان). ریشهٔ محتمل: گرادیانِ متن از `background-clip: text` + `color: transparent`
استفاده می‌کند؛ روی متنِ transparent، لایه‌بندیِ text-shadow نسبت به گرادیان به‌هم
می‌خورد و سایه روی glyphها می‌افتد. **هم‌ریشه با B-016** (هر دو تداخلِ
`background-clip: text` روی node ِ مشترک‌اند). نامعلوم که pre-existing است یا رگرسیونِ
D-057 (recon از git روشن کند). احتمالاً یک fix ِ مشترکِ «node ِ جدا برای متنِ گرادیان»
هر دو B-016 و B-017 را حل می‌کند. render-touching → **دو-فازی، recon مشترک با B-016.**

## [x] B-018 — Box-shadow Spread static value not writable (writeStaticAnimatable missing shadow.spread / boxShadow.spread cases) ⟨priority: high⟩ — fixed on `main`

**Repro:**

1. Add a **shape** (or a **text** element) and open its **Box Shadow** section.
2. Type a value into the **Spread** field with no keyframe on it (a plain static edit).

**Expected:** the box-shadow spread (the CSS 4th length) updates — the shadow grows /
shrinks in the preview and persists.
**Actual:** nothing happens; `el.shadow.spread` is never written. A KEYFRAMED spread
already animated correctly — only the STATIC write was broken, on BOTH the shape
(`shadow.spread`) and the text box (`boxShadow.spread`).
**Env:** Browser / Designer; both preview and export.
**Root cause:** `writeStaticAnimatable` (`apps/designer/src/renderer/state/slices/timeline.ts`)
is a `switch (property)` with cases for `shadow.offsetX/offsetY/blur/color` and
`boxShadow.offsetX/offsetY/blur/color` but NO case for `shadow.spread` or
`boxShadow.spread`, so a static Spread edit (`commitAnimatable` → `writeStaticAnimatable`)
fell through and never wrote `el.shadow.spread`. Introduced by D-043 — the keyframed path
was tested, the static path was not, so the green gate didn't catch it.
**Fix:** add a combined `shadow.spread` / `boxShadow.spread` case writing `el.shadow.spread`
(both kinds' box-shadow lives on `el.shadow`; a NEGATIVE spread / shrink is valid — no
clamp), plus a store test driving the static write path on a shape AND a text element. NO
OpenSpec change — the merged D-043 spec already requires Spread to be settable. Branch:
`fix/B-018-spread-static-write`. Mark `[x]` on merge.
**DONE** — fixed on `main`: `apps/designer/src/renderer/state/slices/timeline.ts:545-562` adds
the combined `shadow.spread` / `boxShadow.spread` case (comment cites B-018), so a static
Spread edit now writes `el.shadow.spread` (negative spread / shrink allowed, no clamp).

## [x] B-022 — scaleX/scaleY detaches the selection box, then rotate spins wrong ⟨priority: medium⟩ — archived: `openspec/changes/archive/2026-06-20-fix-selection-overlay-scale-rotate/`

> **Done** — merged (PR #141), archived
> `openspec/changes/archive/2026-06-20-fix-selection-overlay-scale-rotate/`. Sibling of the
> fixed [B-004](#) (rotation handle position) — same selection-overlay transform module.

**Repro:**

1. Select a shape (or text).
2. In the Inspector set a NON-UNIFORM scale (e.g. Scale X = 2, Scale Y = 1) — ideally
   with a non-top-left anchor, and/or a rotation already applied.
3. Then rotate the shape via the corner rotate gesture.

**Expected:** the selection border + handles stay glued to the shape under ANY scale
(uniform or not), and rotation pivots about the shape's anchor correctly regardless of
the prior scale.
**Actual:** under non-uniform scale the selection border/handles drift off the shape;
rotating afterwards pivots/spins about the wrong point. The overlay draws a rotated
RECTANGLE of the scaled size, while the renderer applies `scale(sx,sy) rotate(deg)` about
the anchor — i.e. a PARALLELOGRAM (scale applied AFTER rotation, in scene axes). The two
only agree when the scale is uniform _and_ the anchor is top-left.
**Env:** Browser / Designer dev; reproduces on `main`. The authoring shapes are rendered
by the real `@cg/template-runtime` (`scene-builder.ts` → `composeTransform`) in the
`cgpreview` iframe, so the gizmo must match that exact transform.
**Root cause:** the selection overlay composes the transform differently from the renderer
and the hit-test:

- `apps/designer/src/renderer/features/canvas/Gizmo.tsx` — the visual box bakes scale into
  width/height (`w = size.w * t.scale.x`) with the top-left pinned at `position`, then
  rotates a RECTANGLE about `anchor%` of the SCALED box. Scale-before-rotate ≠ the
  renderer's scale-after-rotate; a rotated rectangle can never trace the renderer's
  parallelogram when `scaleX ≠ scaleY`.
- `apps/designer/src/renderer/features/canvas/geometry.ts` — `localToScene` (the resize /
  rotate math, line ~84) **omits scale entirely**, so resize grab points and the rotate
  pivot (`pivotClientFromGrab`) are computed as if scale = 1. Compare the authoritative
  inverse in `hit-test.ts` (`inverseToLocal`), which DOES invert `Scale·Rotate` about the
  anchor.

**Fix:** align the overlay's transform composition (and the rotate pivot/origin) with the
renderer/hit-test `Scale·Rotate`-about-anchor map: make `geometry.ts`'s forward map and
resize/rotate math scale-aware, and render the gizmo frame + handles at the projected
parallelogram corners (screen-sized handles, not a scaled box). Keep B-004's rotate-handle
fix intact.
**Regression:** unit-test the pure forward map round-trips against `hit-test.inverseToLocal`
under non-uniform scale + rotation, and that `computeResize` keeps the fixed corner glued
under scale; a component/E2E test that scales then rotates and asserts the box tracks the
shape; re-confirm B-004 (rotate updates handle position) still passes. Capability:
`designer-shapes` (MODIFIED — the selection-gizmo requirement). **DONE** — merged on `main`
(PR #141, `bc0aa4f`), archived `openspec/changes/archive/2026-06-20-fix-selection-overlay-scale-rotate/`.

## [x] B-023 — repeater-mediated nesting cycle slips past the author-time guard ⟨priority: medium⟩ — fixed in D-086 Phase A, merged (#144, `7f21f86`); D-086 archived (#147)

> **Fixed (Phase A of D-086)** on `feat/D-086`, change
> `openspec/changes/per-composition-export-and-chrome/`. Surfaced by the D-086 export-scoping
> recon (`docs/recon/d-086-export-scoping.md`).

**Repro:**

1. Composition A contains a **repeater** whose child composition is B (A → B via a repeater
   edge).
2. Try to nest an instance of A inside B (or point B's repeater at A).

**Expected:** refused — A already reaches B, so nesting would close an infinite playout loop.
**Actual (pre-fix):** allowed. The author-time guard (`canNestComposition` →
`collectCompRefs`) only followed `composition` instance edges; a `repeater` also references a
child composition (`RepeaterElementSchema.compositionId`) but that edge was invisible to the
walker, so a repeater-mediated cycle passed the check and the runtime would recurse until its
depth cap.
**Root cause:** two ref-collectors had drifted — the field-aggregation collector
(`composition`-only, correct for fields) and the cycle-guard collector (also `composition`-only,
WRONG for reachability, since repeaters pull in a child composition's template + assets).
**Fix:** one shared, repeater-aware ref-collector in `@cg/shared-schema`
(`collectChildCompositionRefs` → `compositionClosure`), reused by the cycle guard. Field
aggregation deliberately keeps the `composition`-only collector (repeater rows don't form field
namespaces). **Regression:** `apps/designer/tests/composition-cycle-guard.test.ts` (repeater
cycle blocked, composition cycle still blocked, safe nesting allowed) +
`packages/shared-schema/tests/composition-fields.test.ts` (`compositionClosure` follows both
edge kinds). Capability: `designer-compositions` (MODIFIED — the cycle-guard requirement).

## [x] B-024 — Width / height / scale must reject negative values ⟨priority: medium⟩ — focused fix, merged (#175)

**What:** The width, height, and scale inputs must not accept negative values.
**Why:** Negative width/height/scale produce broken/invalid geometry.
**Acceptance:**

- WHEN the operator enters a negative value in width / height / scale THEN it is clamped to a non-negative value (or reverted) and no negative is committed

**Notes:** apps/designer/src/renderer/features/inspector/transform-fields.tsx (scale.x/scale.y) + the width/height size fields — add non-negative (min 0) clamping at commit.

## [x] B-025 — selection box (gizmo frame) doesn't render ⟨priority: high⟩ — merged (#146, `3e8327c`) (B-024 reserved in ROADMAP for the negative guard)

> **Fixed** — the gizmo frame is painted again; the teal accent is reverted to blue as a
> separate D-094 follow-up (see designer.md D-094).

**Repro:**

1. Select any shape on the canvas.

**Expected:** the selection frame (B-022's parallelogram outline) is visible around the shape,
on any background.
**Actual:** the corner handles render but the FRAME outline is invisible — the stroke is
absent/clipped, not teal-on-dark.
**Diagnosis (NOT a colour / D-094 token issue):** the frame's stroke reads `colors.accent`
(`Gizmo.tsx:198`, `strokeWidth={1}` at `:199`), which is a VALID token — at runtime the computed
stroke is `rgb(45,212,191)` (the teal). The frame is invisible because B-022 (`bc0aa4f`) draws
the polygon inside an SVG with `width={0} height={0}` (`Gizmo.tsx:190-191`) relying on
`overflow:'visible'` to paint outside its zero-size box; an ANCESTOR with `overflow:hidden`
clips that overflow paint, so the stroke never shows. The handles (separate absolutely-positioned
divs) are unaffected and render. **D-094 did NOT cause this** — D-094 (`5afc2f9`) changed only
`theme.ts` (accent value blue→teal + new `onAccent`) and `Button.css.ts`; it did not remove/rename
`accent` nor touch `Gizmo.tsx`. The invisibility predates and is independent of D-094.
**Root cause:** a zero-size SVG whose overflow paint is clipped by an ancestor `overflow:hidden`.
**Fix:** give the gizmo SVG a real size (`width/height: 100%`, covering the overlay) so the
polygon paints inside the viewport instead of as clipped overflow; `pointer-events:none` keeps the
handles on top and interactive. **Regression:**
`apps/designer/tests/e2e/selection-overlay-scale-rotate.spec.ts` — a new test asserts the frame's
owner SVG is non-zero-sized with a real, non-zero-width stroke; B-022's tracking + B-004 tests
still pass. Capability: `designer-shapes` (the selection-gizmo requirement — bug fix, no spec change).

## [x] B-026 — pasteboard extent clips shapes parked far off-frame ⟨priority: high⟩ — shipped (#157) + archived `openspec/changes/archive/…-pasteboard-extent-fits-content/`

> **Shipped + archived.** D-071 follow-up: the fixed 2× pasteboard extent now grows to contain
> off-frame content (grow-to-fit, Q1 = B). Merged on `main` (PR #157) and verified working (shapes
> park off-frame, stay visible/editable, export-excluded); the change `pasteboard-extent-fits-content`
> (capability `designer-canvas-viewport`, MODIFIED) is archived into `openspec/specs/`.
> **One deferred follow-up:** the whole-canvas jitter while dragging a shape FAR past the 2× boundary
> (a during-drag transient that settles correctly on drop) is filed as **B-027** [DEFERRED].

**Repro:**

1. Open the Designer, add a rectangle to the canvas.
2. Set its X position far off-frame — e.g. `x = 4000` (past the right pasteboard margin) or
   `x = -3000` (past the left margin) for a 1920×1080 frame.

**Expected:** the parked shape stays visible on the pasteboard and remains selectable/draggable so
the author can grab it back.
**Actual:** the shape leaves the iframe (which is sized to the FIXED 2× extent, scene
x∈[−960,2880]) and is **clipped — invisible and unselectable**. Parking a shape beyond ~50% of the
frame loses it.
**Env:** Browser + Designer (the authoring canvas only — export/broadcast unaffected).
**Diagnosis:** `geometry.pasteboardLayout(resolution)` (D-071 Phase B) is a pure function of the
resolution — `frame + PASTEBOARD_MARGIN_RATIO (0.5) × frame` per side — ignoring element positions.
The authoring iframe is sized to that extent and clips to its own element box, so content past the
margin is clipped away.
**Root cause:** a fixed, content-independent extent for a surface whose purpose is parking content
off-frame.
**Fix:** make the extent **grow-to-fit** (Q1 = B): a new `contentBounds(layers, currentFrame)` AABB
feeds `pasteboardLayout(resolution, content?)`, which grows the extent + frame offset only **past**
the 2× boundary (within it, byte-identical to today), shrinks back to the 2× floor (never below),
and clamps at `MAX_EXTENT_RATIO` (12×). The frame inset updates **live** via a `:root` CSS variable
on the existing `scene-replace` message (no reload), and an origin-shift `useLayoutEffect`
scroll-compensates so the visible content never jumps. `fitToViewport` still fits the FRAME;
export + broadcast (frame offset `{0,0}`) untouched. **Regression:**
`apps/designer/tests/content-bounds.test.ts` + `pasteboard.test.ts` (the B invariant, grow, shrink,
clamp, scroll-comp Δ) + `apps/designer/tests/e2e/pasteboard-extent.spec.ts` (far off all 4 sides
stays visible/selectable, within-2× no growth, left-growth no jump, shrink-to-2×, clamp).
Capability: `designer-canvas-viewport` (MODIFIED — the off-frame pasteboard requirement).

## [x] B-027 — dragging a shape far off-frame jitters the whole canvas during the drag ⟨priority: medium⟩ — merged (#234, `89db501`), archived `openspec/changes/archive/2026-07-07-fixed-pasteboard-extent/`. Switched the pasteboard from grow-to-fit to a FIXED extent (a pure function of resolution). The frame offset is now CONSTANT, so scene (0,0) never moves on a drag → no origin shift → no jitter, by construction. **Final design (extended):** (1) extent margin per side = the **larger of an absolute minimum or one full frame** — `marginX = max(5000, W)`, `marginY = max(3000, H)`; extent `W + 2·marginX` × `H + 2·marginY`, frame inset `(marginX, marginY)` (was the interim 1× multiplier, before that 7×5). The absolute floor (5000 X / 3000 Y) fixes a **small-resolution zoom-lock**: a 100×100 frame under a plain 1× multiplier was only a 300×300 pasteboard, so the cover-fit forced a ~428% min-zoom and froze zoom; with the floor it is a 10100×6100 pasteboard and zoom-out stays free. Once a frame exceeds a floor on an axis (e.g. 8000 > 5000) the margin grows with it (one frame per side → 24000-wide pasteboard); (2) **drag + nudge CLAMPED to the pasteboard**, eliminating the dead zone (a fixed extent clips the iframe + overlay, so a shape dragged beyond it was invisible AND unselectable). New pure `clampDeltaToPasteboard` + `pasteboardSceneBounds` (`geometry.ts`) bound the move so the element's full box — for a multi-selection, the whole group box (`collectGroupMoveTargets` now returns it) — stays inside; wired into `beginDrag`, `beginGroupDrag`, and `nudgeSelection`. Clamp **tightens only** (a pre-existing-outside/imported shape isn't yanked or pushed further out and can be dragged back in); a shape **larger than the pasteboard** on an axis is centered there. (3) **Edge marker** — surround `s.outer` darkened to `#0e1018` (distinct from the `#161927` pasteboard) + a subtle 1px `box-shadow` ring on `s.stage`, so the workable area reads as a defined rectangle (clamp makes this insurance, not load-bearing). (4) **Colour-doc fix** — corrected stale `#080a10` / `#a7a7a7` frame-backdrop refs to the actual `#3d4253` (+ `#5b6075` checker) in the README, `preview.ts` / `CanvasArea.css.ts` comments, and the spec. DELETED the grow-to-fit machinery: `content-bounds.ts` (`contentBounds`), `geometry.ts` `offsetShiftScroll` + `SceneAabb` + `PASTEBOARD_MARGIN_RATIO` + `MAX_EXTENT_RATIO`, and CanvasArea's `contentBox` memo + Seam 2 (the origin-shift scroll-comp `useLayoutEffect`). Seam 1 (the `--cg-frame-x/-y` inset) stays but is idempotent per-move. The minimum zoom is now the **dynamic cover-fit** (`coverZoom` = `MAX((viewportW+ε)/extentW, (viewportH+ε)/extentH)`, biased up by `COVER_OVERSHOOT_PX`): a full zoom-out always leaves the pasteboard COVERING the viewport on **all four edges** so NO empty surround ever shows (one axis may overflow + scroll). Two things had let the **trailing** (right/bottom) edges under-cover: the cover axis met the viewport EXACTLY (zero slack → a sub-pixel scroll exposed a hairline — fixed by the over-cover hair) and `s.outer` had a `0.5rem` padding that offset the stage off the **leading** edge (the cover-fit already overflows the viewport, so the padding never framed a smaller stage — REMOVED so the box the stage fills equals the box `coverZoom` targets). It recomputes on viewport (ResizeObserver) + resolution change and clamps the current zoom up if the floor rises; `ZOOM_HARD_MIN` (0.02) is just a safety net. Fit still frames the FRAME and lands above the floor (never clamped down). B-035 fit+center still works (simpler — constant offset). Capability `designer-canvas-viewport` (MODIFIED). Tests: `pasteboard.test.ts` (fixed `max(min, frame)` extent across all worked examples + the tiny-frame small-min-zoom + `clampDeltaToPasteboard` cases) + `pasteboard-extent.spec.ts` (no-grow, no-drift, **drag/nudge clamp at every edge**, a tiny 100×100 resolution does not freeze zoom, clamp holds at a small resolution); `content-bounds.test.ts` removed.

> **DEFERRED follow-up to [[B-026]] / #157.** Grow-to-fit shipped and works; this is its one
> remaining rough edge. A during-drag COSMETIC transient only — it settles correctly on pointer-up,
> nothing is lost or mispositioned. Recommended fix below is decided; not yet scheduled.

**Repro:**

1. Open the Designer, add a shape, and drag it with the pointer FAR past the 2× pasteboard boundary
   (for a 1920×1080 frame the boundary is scene x∈[−960,2880], y∈[−540,1620]) — i.e. far enough that
   the extent grows and, on the LEFT/TOP, the frame origin shifts.

**Expected:** only the dragged shape follows the cursor; the frame and every other element stay put
(the dark area STRETCHING as the extent grows is expected and fine).
**Actual:** DURING the drag the WHOLE canvas (frame + other content) jitters/drifts per pointer-move,
then SETTLES CORRECTLY on pointer-up. Within-2× drags (no origin shift) are unaffected.
**Env:** Browser + Designer (authoring canvas only — export/broadcast unaffected; the grow-to-fit
extent + scroll-comp math are correct, this is purely a paint-timing artifact).
**Root cause:** cross-document SUB-FRAME timing. The host-side origin-shift scroll-comp
(`useLayoutEffect` on `frameOffset` → `offsetShiftScroll`, `CanvasArea.tsx`) runs SYNCHRONOUSLY per
pointer-move, but the thing it compensates for — the iframe `.cg-stage` inset (`--cg-frame-x/-y`) — is
applied ASYNCHRONOUSLY (it rides the rAF-throttled `scene-replace` postMessage, and each move also
does a full runtime rebuild via `await applyScene`). So the host scroll and the iframe inset don't
land in the same paint: for the lagging frame the content drifts by the per-move delta, then snaps
back. The shape-drag cursor→scene map is NOT involved (it's a pure pointer-client delta,
`startPos + (client − start)/scale`, origin-independent — confirmed, no feedback loop).
**NOT auto-testable (important):** the drift is a SUB-FRAME transient that self-corrects after each
frame, so Playwright cannot sample it — a prior fix attempt (PR #158, now closed) passed a new E2E
drag suite while the bug remained. Do NOT trust a green gate as proof this is fixed; verify by hand
(drag a shape far off-frame and watch the frame/other content during the gesture).
**Recommended fix (decided):** switch the pasteboard to a GENEROUS FIXED extent — drift-free by
construction. No dynamic origin shift, so: remove Seam 2 (the origin-shift scroll-comp), remove Seam
1's per-move inset postMessage (bake the inset once at load), and drop the `contentBounds`-driven
layout. Accept clipping only at extreme parking distances; the fixed margin is tunable (e.g. ~2× the
frame each side — i.e. roughly today's 2× baseline made permanent). This trades the grow-to-fit reach
for guaranteed smoothness. **Alternative** (only if grow-to-fit is ever wanted back): properly solve
the cross-document sync — force the iframe to flush layout synchronously right after the host writes
the inset, AND stop doing a full per-move runtime rebuild (re-inset without `applyScene`) so the inset
and scroll land in one paint.
**Touch points:** `apps/designer/src/renderer/features/canvas/CanvasArea.tsx` (the `frameOffset`
`useLayoutEffect` + the `scene-replace` rAF effect), `geometry.ts` (`pasteboardLayout` /
`offsetShiftScroll` / `contentBounds`), `apps/designer/src/platform/preview.ts` (the `--cg-frame-x/-y`
CSS-var inset + the scene-replace `frameOffset`). Capability: `designer-canvas-viewport`.

## [x] B-028 — changing the scene size doesn't resize the canvas frame page; Fit breaks ⟨priority: high⟩ — focused fix

> Regression introduced by the pasteboard work ([[B-026]] / D-071 Phase B). The off-frame
> grow-to-fit invariant itself is fine — this is a frame-PAGE-vs-resolution sync bug on the
> scene-size-change path. Confirmed: dragging a shape does NOT change scene.resolution; the
> visible checkered page just stops matching the (new) scene size.

**Repro:**

1. Open the Designer (default 1920×1080).
2. In the composition inspector, change the size (e.g. W 1280, H 720).

**Expected:** the checkered FRAME page resizes to the new resolution and Fit re-fits/centers it; only
the dark surrounding pasteboard grows/shrinks with off-frame content (the frame page never grows from
dragging a shape).
**Actual:** the checkered frame page STAYS at the load-time resolution (1920×1080) — it no longer
matches the scene size, so it looks oversized ("the visible page grew"), and **Fit is broken after a
size change** (it fits the new resolution but the actual frame is the stale size). scene.resolution is
correct (the inspector W/H are right); only the rendered frame page is stale.
**Env:** Browser + Designer (authoring canvas; broadcast/export reload per scene so they were
unaffected).
**Root cause:** the authoring `.cg-stage` (frame page) `width`/`height` were baked as `!important`
LITERALS into the iframe srcDoc at LOAD time (`preview.ts` `#buildHtml`). A scene-size change does NOT
reload the iframe (the load effect is keyed on `sceneId` only) — it rides the no-reload
`scene-replace` postMessage, which rebuilds the runtime so the runtime sets a fresh INLINE
`.cg-stage` width from the new resolution — but the stale baked `!important` rule overrides that
inline. The frame OFFSET already avoided this by using live CSS vars (`--cg-frame-x/-y`); the
width/height did not.
**Fix:** make the frame SIZE live CSS vars too — `width: var(--cg-frame-w, <load>px) !important;
height: var(--cg-frame-h, <load>px) !important;` — and set `--cg-frame-w/-h` from `scene.resolution`
on load and on every `scene-replace` (mirrors `applyFrameOffset`). The baked value stays the
first-paint fallback.
**Acceptance:**

#### Scenario: Drag off-frame grows the pasteboard, not the frame page

- **WHEN** a shape is dragged far off the right/bottom of the frame
- **THEN** the dark pasteboard (iframe extent) grows to contain it, the checkered frame page stays
  `scene.resolution`-sized, scene.resolution is unchanged, and Fit still fits the original frame

#### Scenario: A scene-size change resizes the frame page and Fit re-centers it

- **WHEN** the composition width/height is changed in the inspector
- **THEN** the checkered frame page resizes to the new resolution and Fit fits + centers the
  resolution-sized frame (not the pasteboard extent)

**Touch points:** `apps/designer/src/platform/preview.ts` (authoring `.cg-stage` width/height →
`--cg-frame-w/-h` vars + `applyFrameSize` on load/scene-replace). Regression E2E:
`apps/designer/tests/e2e/scene-size-vs-pasteboard.spec.ts`. Capability: `designer-canvas-viewport`.

## [x] B-029 — trimming a clock/ticker/sequence's START on the timeline drops it from play/export ⟨priority: high⟩ — focused fix, merged (#187, 9737ab9)

> A content element trimmed at its START edge (lifespan.in > 0) disappears entirely from the preview
> playout + export — it never plays. scene.resolution / geometry are untouched; this is a lifespan-vs-
> playback bug.

**Repro:**

1. Add a clock (or ticker, or sequence) to a composition.
2. On the timeline, drag its START edge right by even one frame (giving it `lifespan.in > 0`).
3. Open the preview modal and Play (or export the single-file HTML and play it).

**Expected:** the element simply appears at its in-point and plays normally; its content-driven
behavior respects its lifespan (a content element that starts at frame N participates from frame N).
**Actual:** the element is hidden for the ENTIRE playout — it never appears, as if dropped. (On the
authoring canvas, scrubbing past the in-point still shows it, so it looks fine until you Play/export.)
**Env:** Browser + Designer (preview modal + exported single-file HTML).
**Root cause:** the per-element lifespan gate (`runtime.ts` `collectLifespanGates` →
`frame ∈ [in,out] ? naturalDisplay : 'none'`) was applied ONLY in `tick(frame)` — the designer
scrubber. The PlayoutController's per-frame `applyFrame` callback applied animation but NOT the
lifespan gate. So during PLAYBACK the gate was never re-evaluated: the preview modal's open-time
scrub to frame 0 (< in) hid the element, and Play never restored it (it stayed `display:none` the
whole playout). The element is never pruned from the scene/HTML — it's stuck hidden. (The export's
own off-frame prune is spatial-only and was never involved.)
**Fix:** evaluate the lifespan gate during playback too — the root scope's controller `applyFrame`
now calls the same `applyLifespanGatesAtFrame(frame)` helper as `tick`, so a start-trimmed element
appears at/after its in-point and plays, and lifespan is honored during play (not just scrubbing).
**Acceptance:**

#### Scenario: A start-trimmed content element plays instead of being dropped

- **WHEN** a clock / ticker / sequence is trimmed at its start (`lifespan.in > 0`) and the scene is
  played or exported
- **THEN** the element is present in the output and becomes visible at/after its in-point and plays
  normally (it is NOT hidden for the whole playout)

**Touch points:** `packages/template-runtime/src/runtime.ts` (`applyLifespanGatesAtFrame` shared by
`tick` + the root controller's `applyFrame`). Regression tests:
`packages/template-runtime/tests/runtime.test.ts` (B-029) +
`apps/designer/tests/e2e/trimmed-content-start.spec.ts`. Capability: `designer-playout-lifecycle`.

## [x] B-030 — a nested TIMED-auto-out content-holder under a content-driven parent strands the parent on-air until stop() ⟨priority: low⟩ — D-104 follow-up — `openspec/changes/archive/2026-10-21-designer-fix-02/`

— **Reproduced red and closed in code (DESIGNER-FIX-02, 2026-10-14), fix option (a):** a covered
child that SETTLES on its own ends its share of the parent's wait (`nestedContentWait` races the
child's content against its `whenSettled()`), because its settle has halted that content. A child
that has not settled is still waited on. Tests: `nested-content-lifecycle.test.ts` › "B-030 — …" —
the STRAND (red before: still on air at 3.3 s; and red again with the fix ablated), plus two
controls (content that ends first; a manual child). Whole template-runtime suite green (1,170).

> A non-coordinator nested composition that contains finite content (ticker / countdown / sequence) but
> is itself set to `auto-out` with `holdSource: 'timed'`, nested under a content-driven parent, stops its
> own content drivers on its own outro BEFORE they complete — so the parent's aggregated content-wait
> (D-104) never resolves and the parent holds ON AIR indefinitely (a frozen graphic), exitable only by an
> external `stop()`. Surfaced by the D-104 adversarial review; see the archived design note
> `openspec/changes/archive/2026-06-27-nested-content-lifecycle/design.md` ("Risks / edges").

**Repro:**

1. Author a composition C with finite content (e.g. a duration countdown clock) and set C's playout to
   `auto-out` + `holdSource: 'timed'` with a short `holdMs` (shorter than the content's duration).
2. In a PARENT composition, set playout to a content-driven mode (`auto-out` / `loop-cycle` +
   `holdSource: 'content-driven'`) and nest C as a composition instance (parent has no other content).
3. Play the parent (preview modal or exported single-file HTML).

**Expected:** the parent reaches a terminal state — it holds until the nested content completes and then
plays out, and never becomes a permanently-stuck-on-air graphic.
**Actual:** C auto-outs on its `holdMs`; `onSettle` → `stopScopeContent()` halts C's countdown before it
reaches zero; the parent's content-driven hold awaits a promise that now never resolves, so the parent
stays on air indefinitely until an external `stop()`.
**Env:** Browser + Designer preview + exported single-file HTML (runtime `@cg/template-runtime`).
**Root cause / fix options:** the covered child's content lifecycle is owned by the D-104 coordinator
ancestor, but the child's OWN controller settle still halts the coordinated drivers. Either (a) when a
covered child's controller settles, resolve / drop the coordinator's wait on that child so the parent can
play out; or (b) warn at authoring when a content-bearing nested comp under a content-driven parent is set
to timed `auto-out`.
**Regression test:** a `@cg/template-runtime` test (the D-104 "STRAND" scenario) asserting the parent
reaches a terminal state (settles, or is cleanly stoppable) instead of hanging on air. Capability:
`designer-playout-lifecycle`.

## [x] B-031 — a content-driven nested composition does not drive its parent's hold, so the parent never closes on the nested content ⟨priority: high⟩ — D-104 follow-up (distinct from B-030); fixing on `fix/nested-content-drives-parent-hold` (`openspec/changes/nested-content-drives-parent-hold`)

> A composition instance whose own playout is content-driven (a "coordinator") is SKIPPED by its parent's
> aggregated content-wait (D-104's `contentTreeWait` / `startContentTree` skip nested coordinators, assuming
> they self-settle). So the parent never waits on the nested content. Compounding it, the preview's per-scope
> timing tree computes `hasContent` SHALLOWLY (own elements only, not recursing into nested instances — unlike
> the inspector's recursive `hasContentElement`), so the parent isn't even OFFERED the content-driven hold in
> the preview. Net: a graphic whose closing content lives inside a content-driven child never closes its
> background.

**Repro:**

1. Author a child composition C with a finite ticker (repeat: 1); set C's playout to content-driven (`auto-out` + `holdSource: 'content-driven'`).
2. In a PARENT P with a background animation + an out-point, nest C as a composition instance (P has no other content); mark C's ticker as hold-driving via the D-107/D-108 checklist.
3. In the preview timing, try to set P's hold to content-driven.
4. Play P (preview modal / exported single-file HTML); let the ticker finish its pass.

**Expected:** P can be set to content-driven; P holds until the nested content completes, then plays its outro — content first, background last. Per-element `drivesHold === false` opts a nested item OUT of driving the parent.
**Actual:** the preview offers P only a numeric (timed) hold, no content-driven option; and at runtime the content-driven child C is skipped, so P never waits on the ticker and the background never closes (P holds on air until `stop()`).
**Env:** Browser + Designer preview + exported single-file HTML (runtime `@cg/template-runtime`; preview UI `features/fields/PreviewScopeTiming.tsx`).
**Root cause / fix:** TWO coupled fixes for one behavior. (a) UI: make the preview's per-scope content check recurse into nested composition instances (match the inspector's recursive `hasContentElement`) so a parent whose content is entirely nested IS offered content-driven hold. (b) Runtime: stop unconditionally skipping a content-driven nested comp in `contentTreeWait`; instead include its content in the parent's wait, honoring each element's `drivesHold` (D-107) — default drives the parent, `drivesHold === false` opts out. The nested comp still runs its own outro (self-settles), giving the staggered content-first / background-last exit. Coordinate with B-030 (the inverse timed-auto-out strand) — both touch the coordinator's child handling. Verify no existing fixture/test relies on the old skip. HIGH-RISK playout engine → RECON FIRST.
**Fix:** runtime waits on a content-driven nested child's reset-safe `whenSettled()` (in `aggregateContentWait`) instead of skipping it; the preview's `hasAnyContentIn` recurses nested instances. Honors `drivesHold`; `startContentTree` unchanged (no double-start). The ticker-runtime "finite root self-settle past a nested infinite content-driven child" test is rewritten (that scenario now holds until `stop()`).
**Regression test:** `@cg/template-runtime` tests: (1) a parent with a content-driven nested child (finite content, `drivesHold` default) holds until the nested content completes then settles; (2) `drivesHold === false` on the nested item makes the parent NOT wait on it. Plus a designer/E2E test: the preview offers content-driven hold on a parent whose only content is nested. Capability: `designer-playout-lifecycle`.

## [x] B-032 — timed hold (`holdMs`) ignored for a content-less auto-out / loop-cycle composition ⟨priority: high⟩ — half 1: persist + bake holdMs (`openspec/changes/persist-timed-hold`, merged); half 2: resolve a content-less content-driven hold → timed at the boundary on `fix/content-less-timed-hold-resolution` (`openspec/changes/resolve-content-less-hold-source`, local/UNPUSHED)

> A content-less `auto-out` / `loop-cycle` composition with a timed `holdMs` closes ~immediately on
> EXPORT / on-air (any value behaving like 0). Root cause (RECON): `holdMs` was preview-session-only —
> the runtime honors it, but it was never persisted to the stored playout, so the single-file export
> baked no `holdMs`. Fix (decided): author + store `holdMs`.

**Repro:** a NEW content-less composition with an entrance + an out-point; set `auto-out` (or
`loop-cycle`) and `holdMs`; export the single-file HTML (or play on-air without a rundown).
**Root cause (preview vs export):** the runtime/controller honor `holdMs` (stored OR a preview-session
`playoutOverride`, incl. loop-cycle's between-cycle hold and the no-out-point / empty-outro case) — so
the PREVIEW holds. But the export bakes only the STORED playout (`buildPlayoutMetadata` → `playoutOf`
plus the inlined scene), and the inspector never persisted `holdMs` (D-020 made it preview-only) ⇒
exported `holdMs` undefined ⇒ `scheduleHold(0)` ⇒ collapse.
**Fix (Option 1 — persist + bake):** the inspector's Playout section now authors the STORED
`playout.holdMs` (the SAME optional field — no schema change) for a TIMED hold under `auto-out` /
`loop-cycle`; the preview session override still layers on top (`effectivePlayoutFor`:
`override.holdMs ?? stored.holdMs`). The exporter already bakes a present `holdMs` (both modes) and the
inlined scene carries it, so a standalone export now holds for the authored duration. `repeat` stays a
preview/rundown session override.
**Regression test:** `@cg/vcg-format` `buildPlayoutMetadata` bakes a stored `holdMs` (auto-out +
loop-cycle); a designer E2E for the inspector `holdMs` control (appears for timed auto-out / loop-cycle,
persists across a mode round-trip, hidden for manual); the `content-less-timed-hold` runtime + preview
guards. Capability: `designer-playout-lifecycle`.

## [x] B-033 — preview replay does not re-arm the content-driven hold (closes instantly on 2nd play) ⟨priority: high⟩ — `openspec/changes/archive/2026-06-28-replay-rearms-content-hold`

> In the preview, a content-driven hold waits correctly on the FIRST play, but pressing Play again (without reopening) makes it close instantly — it no longer waits for content. Closing and reopening the preview fixes it.

**Repro:** 1) Open a scene whose content-driven hold waits on a finite content element (own or nested). 2) Preview → Play; confirm it holds until the content completes. 3) Without reopening, press Play again.
**Expected:** every replay re-arms the hold and waits for content exactly like the first play.
**Actual:** the 2nd+ play ignores content and closes immediately; only reopening the preview restores correct behavior.
**Env:** Designer preview (runtime `@cg/template-runtime` reset/replay path + the preview Play control).
**Root cause / fix:** replay isn't fully resetting the content-completion state, so the coordinator's wait sees stale "already complete" drivers (the child's `whenComplete`/`whenSettled` is re-minted on `reset()` per B-031 — confirm replay actually triggers that reset for every driver and re-arms the coordinator's captured wait). On replay, fully reset content drivers + re-arm the content-driven hold. RECON FIRST.
**Regression test:** a runtime test that resets+replays a content-driven scene and asserts the hold re-arms (waits again) on the 2nd play; a preview/E2E play-twice guard. Capability: `designer-playout-lifecycle`.

## [x] B-034 — a hidden ticker/sequence still affects playout (drives the hold, renders, shows in preview timing) ⟨priority: high⟩ — `openspec/changes/archive/2026-06-28-hidden-content-inert`

> Hiding a content layer (ticker/sequence, possibly loop-infinite) should make it fully inert, but it still drives the content-driven hold, still renders, and still appears in the preview timing controls.

**Repro:** 1) A composition with a ticker/sequence (e.g. `repeat: infinite`). 2) Hide that layer (`visible: false`). 3) Play / preview.
**Expected:** a hidden content element is fully inert — it does NOT drive the hold, does NOT render, and does NOT appear (settings or effects) in the preview timing controls.
**Actual:** it still drives the hold (an infinite one freezes the graphic), still renders/affects output, and still shows in preview timing.
**Env:** runtime `@cg/template-runtime` (hold-driver aggregation + scene render) + Designer preview timing UI (`PlayoutSection.tsx` driver walk, `PreviewScopeTiming.tsx`).
**Root cause / fix:** visibility isn't consulted anywhere in the hold-driver determination (confirmed). Rule: `visible === false` ⟹ excluded from hold drivers (regardless of `drivesHold`/`holdOverrides`), not rendered, not listed in preview timing. Apply in the driver predicate (runtime + the D-107/D-112 walks) and the render/timing paths.
**Regression test:** a hidden infinite driver does NOT force an infinite hold (parent/comp still settles); a hidden element is absent from the preview timing list and from render. Capability: `designer-playout-lifecycle`.

## [x] B-035 — composition not fit-to-canvas on project / template open ⟨priority: medium⟩ — merged (#229, `da94a6b`). ROOT CAUSE (two compounding bugs; supersedes the first attempt): the sharper repro showed the ZOOM is correct but the CENTERING fails (frame in a corner, Fit fixes it at the same zoom), worst on the warm SWITCH path. (A) the fit gate was marked fitted on ZOOM success — `fitToViewport` set the zoom then `requestAnimationFrame(centerFrameInView)` and returned `true` before centering ran, so the gate consumed the one fit even when the deferred center later landed wrong → never retried (the first attempt's fit-once gate made the old self-correcting re-fire impossible). (B) centering ran in a single fixed rAF reading transitional `getBoundingClientRect()` + stale `scrollLeft`, raced against the switch's async iframe reload (`Preview.load().then(setHtml)`) + un-reset prior scroll → corner. PLUS a third gap (sub-question d): `editSceneOf` spreads the root scene so `scene.id` is the PROJECT id, stable across composition switches — a same-resolution comp switch never re-fit. FIX: (1) key fit on `activeCompositionId` (new `CanvasArea` prop), not `sceneId`; (2) compute centering ARITHMETICALLY from numbers — `frameCenterScroll` in `fit-on-open.ts` = `stageContentPad + (frameOffset + resolution/2)·zoom − viewport/2` — inside a layout-effect keyed on a `centerNonce` (bumped per fit request), so it runs AFTER the zoom commit + layout (settled, no rAF race) and reads no live scroll; (3) mark the gate fitted (`markFitted`) only INSIDE that centering effect, after the scroll applies, so a fit isn't consumed until centering happened (and a not-yet-measured viewport is still retried by the cold effect). Manual Fit shares the path (re-centers even at the same zoom). Unit test `fit-on-open.test.ts` (fit-once gate + the centering math — the assertion the first attempt missed) + E2E `fit-on-open.spec.ts` (new project, bundled template, AND a same-resolution composition switch are all fit + CENTERED — scroll off the corner — without a manual Fit).

**Repro:**

1. Save a project (or open a bundled template) with a composition open.
2. Reopen the project / load the template.

**Expected:** the opened composition is automatically fit and centered in the canvas viewport (identical to pressing **Fit**).
**Actual:** sometimes the composition is NOT fit — the user has to press **Fit** manually.
**Env:** Browser + Designer authoring canvas.
**Notes:** Capability `designer-canvas-viewport`. The fit-on-open path exists (the pasteboard specs reference "on project open, fit from frame bounds and center"), but it intermittently doesn't apply on template / project load — likely a timing / ordering race between scene load and the fit effect (the fit may run before the composition / resolution is ready, or before the iframe has laid out). Touch points to check: the `CanvasArea.tsx` fit effect, and the project-open / template-load path.
**Regression test:** open a saved project (and load a bundled template) with a composition that is larger / smaller than the viewport, and assert the canvas zoom + scroll match the Fit result (frame fully visible and centered) WITHOUT a manual Fit — deterministically, after scene + iframe layout settle (wait on a ready signal, not a timer).

## [x] B-036 — inspector input icons (rotate / opacity / W·H) misaligned with the value ⟨priority: low⟩ — merged (#226, `8e9bc39`): added `display:flex` + `align-items/justify-content:center` to the shared `icon` span style (`TransformSection.css.ts`), which the W/H/rotate/opacity rows (`transform-fields.tsx`) use across single- + multi-select — one shared style, so it covers every icon-input row. CSS-only (owner-verified locally).

**Repro:**

1. Open the Transform / Style inspector for any element.
2. Look at the leading icons (rotate, opacity, the W / H arrows) next to their numeric inputs.

**Expected:** each leading icon is vertically centered against its input's value text.
**Actual:** the icons sit misaligned (not vertically centered) against the value.
**Env:** Browser + Designer inspector.
**Notes:** The user verified a local fix: setting `display: flex` on the inspector icon span (`.TransformSection_icon__*`) resolves it — the icon wrapper likely lacks `display: flex` / `align-items: center`. Fix the icon-wrapper CSS (vanilla-extract) so the icon is flex-centered against the input, and check every section reusing the same icon-input row pattern (TransformSection, opacity, etc.) so all rows are consistent.
**Regression test:** a component / DOM test (or visual check) asserting the icon span uses the centered flex layout in the icon-input row, across the Transform and the other sections that reuse the pattern.

## [x] B-037 — pen tool is hard to use and only edits the first shape ⟨priority: medium⟩ — merged (#267, `ade2f9f`), archived (`openspec/changes/archive/2026-07-10-fix-pen-multi-shape`): explicit draft lifecycle (any pen exit — tool switch, composition switch, unmount — finishes a ≥2-anchor draft open / cancels a smaller one), pen stays armed after a finish (N draws → N independent elements), Esc cancels the draft, the mid-draw gizmo hijack fixed (gizmo gated off while the pen is armed), rubber-band + first-anchor close affordance, stale-draft guard (Delete/undo mid-draw), collision-safe ids. Owner-verified drawing feel 2026-07-10. Unblocks D-119

**Repro:**

1. Select the pen tool.
2. Draw a shape, then try to draw a SECOND shape on the canvas.

**Expected:** each pen draw creates a new, independent shape.
**Actual:** subsequent draws only modify the FIRST shape; you cannot create multiple pen shapes.
**Env:** Browser + Designer canvas.
**Notes:** Owner decision 2026-07-07: **KEEP + fix (direction a)** — fix the multi-shape bug and keep the pen (this also keeps the queued D-110 path-morphing meaningful). Priority raised low → medium: it now gates D-119 (rebuild starter templates) per the ROADMAP Designer order. Touch points: the pen / path tool in `CanvasOverlay` and the path-tool state (`pen-draw.ts` keeps a module-level draft that only `finishPen` clears — a tool switch mid-draw leaks it into the next pen session, which then appends to the first path; `finishPen` also forces the tool back to `cursor` after every shape, and there is no draw-state feedback, so an unfinished path silently swallows the "second" shape's clicks).
**Regression test:** (only if direction (a) is chosen) draw two pen shapes in sequence and assert two independent path elements exist, the second NOT mutating the first; if direction (b), the test/coverage follows the simplified behavior.

## [x] B-042 — at high zoom, rendered shape edges don't sit on the pixel-grid lines (sub-pixel misalignment in a repeating pattern) ⟨priority: medium⟩ — merged (#251, `b8ca72e`), archived (`openspec/changes/archive/2026-07-07-fix-pixel-grid-content-alignment`): device-raster-aligned grid layer + containing-pixel stroke snap, ruler-mark lockstep, gizmo layout-lattice fidelity (`quantizeBoxToLayout` + 1-device-px frame stroke); the residual stale-paint phenomenon split to B-045 (mitigated in the same PR). Owner-verified on the affected machine (arrow steps track live and land on the lines)

**Repro:**

1. New project → in `comp1` draw a Rectangle; set X=0, Y=0, W=320, H=120.
2. Zoom to max (6400%); scroll so the shape's right edge (scene x=320) is in view (ruler ≈318–326).
3. Compare the rendered edge against the pixel-grid line at scene x=320 (and the top edge against y-lines; repeat at other integer columns).

**Expected:** with 1 grid cell = 1 scene pixel, an edge at an integer scene coordinate lies ON the corresponding grid line (within the grid's own ≤½-device-px tolerance) — at every position and every zoom ≥ the grid threshold.
**Actual:** the edge is slightly off the line — a bit before or after — and the offset varies along the canvas in a repeating pattern (position-dependent). The grid agrees with the rulers but not with the rendered scene.
**Env:** Chrome, Designer dev + built dist, main @ 2812533; owner's new laptop (record `devicePixelRatio`). Screenshots: `docs/designer-guide/sample-assets/B-042-pic-*.jpg` (reference only if the owner has added them).
**Notes:** Suspected D-120 follow-up: the grid overlay snaps each line to the device-pixel raster (`Math.round(pos·dpr)+0.5`, same mapping as the rulers) while the stage content (scaled preview iframe) is composited un-snapped — reconcile them without breaking D-120's guarantees (crisp 1-device-px lines at ANY zoom; grid↔ruler ≤½ device px; 1-px nudge visibly moves one cell) or the B-027/B-035 viewport invariants (fixed pasteboard extent, dynamic cover-fit min zoom, fit+center math). Capability: `designer-canvas-viewport` (MODIFIED). HIGH-visibility precision defect in the D-120 headline feature (it gates D-119 starter-template work per the ROADMAP). RECON FIRST.
**Root cause (confirmed by measurement — see the change's `design.md`):** the content composites un-snapped at its IDEAL position (measured ≈0 layer displacement at dpr 1/1.25/1.5) — it's the GRID's painted strokes that land off their own math: (1) the grid canvas bitmap was stretched by `round(w·dpr)/(w·dpr)` (backing device-rounded, CSS box not — 1.00031 at dpr 1.25), so the misalignment GREW across the viewport past ½ device px; (2) the canvas element sits at a fractional device position (the studio layout's viewport is at CSS x=298.390625 — fractional at EVERY dpr), so the compositor snapped/resampled the whole layer (−0.39 device px at dpr 1, −0.5 at dpr 1.25, measured). Fix: device-raster-align the grid canvas layer (floor-align via a sub-CSS-px `left/top` nudge + CSS size = backing/dpr → raster scale exactly 1) and snap each line on the SCREEN raster (`gridCanvasAlignment` phase folded into `pixelGridLines`); stage/scroll untouched. Residual = the unavoidable per-line snap ≤½ device px, CONSTANT at integer `zoom·dpr` (6400% at dpr 1/1.25/1.5/2).
**Split (2026-07-08):** the offset still owner-visible AFTER the fix set (owner's lossless-intent `grid.jpg`, 2026-07-07) measured as the PAINTED edge sitting 22.5 device px (exactly 18/64 scene px — the previous position) left of layout, while grid strokes AND gizmo matched layout EXACTLY — a DISTINCT defect (stale raster after small position edits, not an alignment error), filed as **B-045** and mitigated in the same change dir. B-042's alignment fix set stands as measured. The original "repeating pattern" arrow-key reports are B-045's signature too (each 1-scene-px step is 1 CSS px inside the preview iframe — below the invalidation-loss threshold).

## [~] B-045 — small position edits update layout but not paint: the painted element stays frozen at its previous position (stale raster at high zoom) ⟨priority: high⟩ — MITIGATED (authoring position pin, merged with #251 `b8ca72e`; owner-verified: paint follows every edit live). Stays open for: (1) ROOT fix — engine positions via `transform: translate()`, rides D-096 (`designer.md`, rider attached; removes the pin); (2) UPSTREAM — PENDING: tracker unreachable from the owner's network (Google 403 region/IP restriction); report package preserved at `docs/upstream/b045-chromium-repro/` (minimal repro + report text), ready to submit verbatim whenever access is available; record the issue number here once filed

**Repro (deterministic, both compositors — emulated dpr 1.25 headless AND the owner's real native 1.25):**

1. New project → Rectangle; X=6.4125, Y=0, W=320, H=120; zoom 6400%; scroll the right edge into view; deselect; let it settle.
2. Select, set X=6.69 in the inspector (Δ = +0.2775 CSS px inside the preview iframe), deselect. NO scroll/zoom afterwards.
3. Compare the painted right edge against the gizmo/grid stroke (or measure a `scale:'device'` screenshot).

**Expected:** the painted edge moves to the new position (rendered scene 326.6875 — +22.5 device px at 6400%·dpr 1.25) within a frame or two.
**Actual:** the painted edge STAYS at the previous position (scene 326.40625) — measured Δ = −23.0 device px vs layout, persisting through +3 s idle AND a scroll jog. The owner's screenshot (`grid.jpg`, 2026-07-07) carries the exact same signature (−22.5). DOM truth is correct the whole time: ONE element node, `style.left` / computed style / `getBoundingClientRect` all at the NEW value — layout, grid strokes, gizmo and rulers all agree with each other; ONLY the raster is stale. Any large edit, reload, or fill change self-corrects, which made the defect look intermittent and move-history-dependent (B-042's original "repeating pattern" arrow-key reports are this bug: each 1-scene-px step is 1 CSS px inside the iframe).
**Env:** Chrome (headless emulated dpr 1.25 and headed native 1.25), Designer dev + built dist, `fix/B-042-pixel-grid-content-alignment` @ 8ed5a52 + B-042 fix set. Evidence chain: owner `grid.jpg` pixel measurement + live repro scripts (session scratchpad `b042-stale-paint.cjs`, `b042-dom-truth.cjs`) — numbers in the change's `design.md` (Take 6).
**Notes / mechanism:** the canvas preview iframe sits inside the stage scaled ×64 at 6400% (raster ≈ zoom·dpr = 80 device px per scene px). A position change of ≤ ~1 CSS px in the iframe's own coordinate space fails Chromium's paint invalidation for the composited stage layer — even though the scene-replace path REBUILDS the runtime DOM (`runtime.remove()` + `createRuntime`), i.e. node replacement does not invalidate the stale tiles either. Fix plan, three prongs: (1) **NOW (this entry)** — authoring-scoped forced invalidation in `apps/designer/src/platform/preview.ts` after `applyScene`, scoped to the changed elements' old∪new regions (not the whole stage); gated to the canvas document (`REVEAL_ON_LOAD`) so exported `.vcg` / playout output is byte-identical (baseline cg.js untouched). (2) **ROOT** — position via `transform: translate()` (compositor-tracked, never misses invalidation), queued as a rider on D-096 (`designer.md`); the mitigation is removed there. (3) **UPSTREAM** — Chromium bug with a standalone minimal repro (package preserved in-repo at `docs/upstream/b045-chromium-repro/`; the owner submits). Capability: `designer-canvas-viewport` (ADDED requirement, same change dir as B-042). NOTE: the implemented mitigation ended up STRONGER than prong (1)'s forced-invalidation sketch — every poke was measured dead; the merged fix is the authoring position pin (box at 0 + lattice-quantized translate), see the archived change's `design.md` Take 6.

## [x] B-051 — Path Style controls do nothing on pen paths (fill / stroke / width / dash silently no-op) ⟨priority: high⟩ — merged (#270, `c62c0be`), archived (`openspec/changes/archive/2026-07-13-fix-pen-path-style-commits`): `boxKind` in `writeStaticAnimatable` gains `path` and `fill.color` accepts `shape | path`, so the four dead writes (stroke width / colour / dash, solid fill) commit and render. D-056 strictness for the content-driven kinds (ticker/clock/sequence refuse stroke writes) is preserved and regression-tested. OWNER-VERIFIED in the Designer. New living-spec requirement: "Path Style edits apply" (`designer-path-element`)

**Repro:**

1. Draw a pen path (any anchors, close or finish open) — it stays selected.
2. In the Inspector's Path Style section, edit the stroke width (or the stroke colour, the dash array, or pick a new solid fill colour).

**Expected:** the value commits, the model changes, and the canvas preview re-renders with the new style (as it does for a rectangle/ellipse).
**Actual:** nothing changes — not even the model value; the field snaps back on the next re-render. Only `path` elements are affected (shapes are fine); transform and filter on the same path work.
**Env:** Browser + Designer inspector, main @ `6d1e3b0`.
**Notes:** RECON (red unit test against the live store, mechanism confirmed): the Inspector routes these edits through `commitAnimatable` → (no keyframe track) → `writeStaticAnimatable` (`state/slices/timeline.ts`), whose per-kind guards predate the D-109 `path` element: `boxKind = shape || text` gated `stroke.width` / `stroke.dash` / `stroke.color`, and `fill.color` was `shape`-only — all four writes silently no-op on a path ("pen left out of a code path"). The originally suspected cause — pen paths created without `fill`/`stroke` — is REFUTED: `pathFromScenePoints` seeds both (`element-defaults.ts`); and gradient/mode fill changes DID work (they bypass the guard via `applyFillModeChange` → raw `updateElement`), which is why only the common solid-colour/width/dash edits looked dead. Fix: `boxKind` gains `path`; `fill.color` accepts `shape | path`. The D-056 strictness for the content-driven kinds (ticker/clock/sequence refuse stroke writes) is preserved and regression-tested. Keyframed `stroke.*`/`fill.color` on paths were already fine (the registry marks them; `upsertKeyframe` is kind-agnostic); the runtime already renders path `stroke-dasharray`/fill/stroke, so the writes render and export with no runtime change.
**Regression test:** unit `apps/designer/tests/path-style-commit.test.ts` (red pre-fix: all four commits frozen at creation defaults; green post-fix; ticker refusal kept); E2E `apps/designer/tests/e2e/pen-path-style.spec.ts` — draw a pen path, set width 8 / dash 6 / stroke `#FF0000` / fill `#00AA00` via the real Inspector controls, assert the preview SVG attributes AND the single-file HTML export carry all four.

## [x] B-052 — pen/path layer shows the rectangle icon in the timeline layer list ⟨priority: low⟩ — merged (#270, `c62c0be`), archived (`openspec/changes/archive/2026-07-13-fix-pen-path-style-commits` — same change dir as [[B-051]]): `ElementRow.tsx`'s `layerTypeIcon` gains a top-level `case 'path'` → `PenTool` via the shared `Icon` (it previously fell through to the `default: Square`). Pinned by `layer-type-icon.test.ts`. OWNER-VERIFIED in the Designer

**Repro:**

1. Draw a pen path.
2. Look at its row icon in the timeline layer list.

**Expected:** the pen-tool icon (the same lucide `PenTool` the canvas toolbar uses).
**Actual:** the rectangle (Square) icon.
**Env:** Browser + Designer timeline.
**Notes:** RECON confirmed in `ElementRow.tsx` `layerTypeIcon`: the switch has no top-level `case 'path'` for the D-109 path ELEMENT type, so it falls to the `default: Square`. (The `case 'path'` that does exist sits inside the SHAPE sub-switch — the legacy `shape: 'path'` variant → `Spline`, a different thing.) Fix: top-level `case 'path'` → `PenTool` via the shared `Icon` (no new SVG). Audited the mapping while there: every other element type (text/image±shared/ticker/clock/sequence/repeater/lottie/video-placeholder/container/composition/shape variants) is correctly iconed — only `path` was missing.
**Regression test:** unit `apps/designer/tests/layer-type-icon.test.ts` — a `path` element maps to `PenTool` (and not `Square`); the other kinds keep their established icons (the helper is exported for the test).

## [x] B-057 — pen smooth-drag "sticks": points meant as corners come out curved ⟨priority: medium⟩ — merged (#272, `523d5d5`), archived (`openspec/changes/archive/2026-07-10-fix-pen-curve-and-hit-test`): corner-vs-smooth decided at pointer-UP against a SCREEN-px guard (`PEN_SMOOTH_PX`, zoom-independent; the old 3-scene-px incremental guard curled every human click), jitter-set handles cleared at release, previous smooth anchor's handles untouched (Illustrator semantics). Owner-verified 2026-07-10. RENUMBERED from B-053 (2026-07-10, owner rule for cross-track collisions): the runtime track filed its B-053 (`bugs-runtime.md`, false-ON-AIR badge) first in #271, concurrently with this filing in #272 — the runtime keeps the number. Historic references in #272's commit/PR text say B-053; in-repo docs and code refer to B-057

**Repro:**

1. Pen tool: place a point, then press-drag on the second point (segment curves — correct).
2. Place a third point with a plain click.

**Expected:** the third point is a CORNER (its side of the segments is straight; the previous smooth anchor keeps its handle — Illustrator semantics, owner decision 2026-07-08).
**Actual:** the third point comes out smooth too — with a real mouse, virtually every click curls.
**Env:** Browser + Designer canvas, main @ `c62c0be`.
**Notes:** RECON (red unit tests): two compounding defects in `pen-draw.ts` drag-to-smooth. (1) The jitter guard was 3 SCENE px — at fit zoom (~0.3) a 1-screen-px click slip is already ~3.2 scene px, so ordinary clicks fired the smooth branch (proved: a 2-screen-px slip at scale 0.5 → smooth). (2) The decision was incremental and never revisited: once `onMove` crossed the guard the anchor stayed smooth (proved: drag out 20 px, return to 1 px, release → smooth with the excursion's handles). Fix: corner-vs-smooth decided AT POINTER-UP from the total displacement against a SCREEN-px guard (`PEN_SMOOTH_PX = 3`, zoom-independent — the D-122 hysteresis lesson); the mid-hold preview stays live (corner restored when the pointer dips back under the guard); jitter-set handles actively cleared at release; only the just-placed anchor is touched (captured by reference, re-validated against the live draft) so a previous smooth anchor's handles survive — its segment side keeps the curve, per the owner's rule (`pathD` curves on either side's handle).
**Regression test:** unit `apps/designer/tests/pen-smooth-placement.test.ts` (red pre-fix); E2E `pen-curve-edit.spec.ts` — corner/smooth/corner/corner drawn with 2-px click slips → the final segment is a straight `L` and the d-string has exactly two `C`s.

## [x] B-056 — can't add a SMOOTH point to a finished path (segment insert is corner-only) ⟨priority: medium⟩ — merged (#272, `523d5d5`), archived (`openspec/changes/archive/2026-07-10-fix-pen-curve-and-hit-test`): click-DRAG on a selected path's segment inserts a SMOOTH anchor with mirrored drag-defined handles (live preview, one undo entry, at-release corner/smooth decision); plain click still inserts a corner. Owner-verified 2026-07-10. RENUMBERED from B-054 (2026-07-10, owner call): #273 concurrently filed the runtime `#loaded`-staleness bug as B-054 (`bugs-runtime.md`) — the runtime bug keeps B-054; this designer bug moved to the next free number. Historic references in #272's commit/PR text say B-054; in-repo docs and code refer to B-056

**Repro:**

1. Finish a pen path; with the Select tool, click one of its segments (an anchor is inserted — good).
2. Try to make that inserted point curved.

**Expected:** an inserted point can be smooth — press-DRAG on the segment pulls out mirrored handles (the pen's drag-to-smooth gesture on insertion); a plain click still inserts a corner.
**Actual:** only corners can be inserted; there is no gesture that yields a smooth point.
**Env:** Browser + Designer canvas (PathEditor).
**Notes:** RECON: `PathEditor.insertOnSegment` created a corner mid-point only. The "insert a corner then pull its handles" fallback was checked and REFUTED: handle dots render only for an anchor's EXISTING `in`/`out` (a fresh corner has neither — nothing to grab), and `dragHandle` computes `smooth = breakPair ? false : p.smooth` — it never converts a corner TO smooth. Fix (approach stated in `design.md`): drag-on-insert — pointer-down inserts the corner as today, window move/up listeners run the pen's gesture (mirrored handles follow the drag live, in point-space units via the same `/scale/sx|sy` mapping `dragHandle` uses), corner-vs-smooth decided at release by the B-057 screen-px guard, ONE history boundary at pointer-up (the whole insertion = one undo entry), still routed through `applyPoints` → `normalizePathPoints` → `updateElement`.
**Regression test:** unit `path-tools.test.ts` (an inserted smooth anchor round-trips `normalizePathPoints`; a corner insert carries no handles); E2E `pen-curve-edit.spec.ts` — a plain segment click inserts a corner (no `C` in the d-string), a segment click-drag inserts a smooth anchor (the path gains a `C`).

## [x] B-055 — clicking a curved shape only selects near its center (hit-test ignores bézier curvature) ⟨priority: high⟩ — merged (#272, `523d5d5`), archived (`openspec/changes/archive/2026-07-10-fix-pen-curve-and-hit-test`): `hitsPath` flattens the exact rendered cubics (16 sub-segments) into the ray-cast + grab-margin — bulges hit, concavities miss; display mapping mirrors the runtime viewBox's `max(bbox, 1)` clamp (degenerate-axis fix). Owner-verified 2026-07-10

**Repro:**

1. Draw a curved pen shape (e.g. two anchors, second placed with a big smooth drag, closed).
2. With the Select tool, click on the shape away from its center (under a curved bulge).

**Expected:** the shape selects from anywhere on its rendered area.
**Actual:** only clicks near the center (near the straight chord between anchors) select; the curved regions miss.
**Env:** Browser + Designer canvas.
**Notes:** RECON (red unit tests): `hit-test.ts` `hitsPath` ray-cast the ANCHORS-ONLY polygon and measured stroke distance to the straight chords — curvature was invisible: a bulge outside the anchor polygon missed, a concavity inside it FALSE-hit, and a two-anchor closed arc (zero-area anchor "polygon") was selectable only within the ~7-px grab margin of its chord — exactly the "only near center" symptom. Bonus defect found by the open-arc red test: the display mapping collapsed a degenerate anchors-bbox axis to factor 0, flattening a horizontal arc's curve extent. Fix: flatten each segment from the exact cubic the runtime renders (`c1 = a + a.out`, `c2 = b + b.in`, straight only when both absent — mirrors `pathD`) into 16 line sub-segments and run the SAME ray-cast + grab-margin over the flattened outline; the display mapping now mirrors the runtime viewBox's `max(bbox, 1)` clamp. Module stays pure (no `Path2D`/canvas — jsdom-testable); chord deviation shrinks ~1/N², so 16 steps stay within ~2 px of the true curve even for frame-spanning segments (well inside the grab margin) at negligible cost. The resized-path bbox mapping and open-path stroke-margin behavior are preserved.
**Regression test:** unit `apps/designer/tests/path-hit-curved.test.ts` (red pre-fix: bulge hits, concavity misses, interior hits, open arc grabs at the real curve, straight-path guard); E2E `pen-curve-edit.spec.ts` — a two-anchor closed curved lens selects from a click 15 px off its chord.

## [x] B-058 — the anchor "Delete point" menu is styled unlike the app's other context menus ⟨priority: low⟩ — merged (#280, `b841ebe`), archived (`openspec/changes/archive/2026-07-10-fix-pen-edit-mode-and-bbox`): shared `ui/ContextMenu.css.ts` chrome extracted (LayerContextMenu values canonical); the anchor/segment menu consumes it and `LayerContextMenu.css.ts` re-exports it. Owner-verified

**Repro:**

1. In a path's point-edit mode, right-click an anchor.

**Expected:** the menu looks like every other right-click menu (the timeline layer menu's chrome).
**Actual (owner, on the D-123 preview):** one-off chrome — rounder corners (6px vs 0.3rem), larger text (0.8 vs 0.74rem), and a GRAY hover instead of the app's cyan tint (the bare `Control`'s hover selector out-specified the menu item's).
**Env:** Browser + Designer canvas, main @ `c47e3bf`.
**Notes:** RECON found SIX hand-rolled context menus with drifted chrome (radius 0.3 vs 0.25rem, shadow 8/24 vs 6/18, three item paddings, two danger reds, one hard-coded background, z-index 40→3000) and NO shared primitive — the owner's "the shared component it builds on" didn't exist. Fix: the timeline `LayerContextMenu` values extracted as canonical into a NEW shared `renderer/ui/ContextMenu.css.ts` (backdrop/menu/item/itemDisabled/shortcut/divider, + the button resets and an equal-specificity hover override so the cyan tint wins on `Control bare` items); `AnchorContextMenu` consumes it (own css deleted, keyboard/aria layer kept — focus-first, arrow wrap, capture-owned Esc); `LayerContextMenu.css` re-exports the shared pieces (timeline markup untouched). The four other drifted menus converge in a follow-up (noted in the change's `design.md`).
**Regression test:** E2E `anchor-context-menu.spec.ts` (menu still opens/deletes/dismisses); the chrome share is structural (one stylesheet), asserted by the shared-class import.

## [x] B-059 — the selection box and Inspector W/H hug a path's ANCHORS, ignoring curve extents ⟨priority: high⟩ — merged (#280, `b841ebe`), archived (`openspec/changes/archive/2026-07-10-fix-pen-edit-mode-and-bbox`): size==visualBBox model — `pathVisualBBox` (exact cubic extrema) with `transform.size` == the visual extents, so the box/Inspector/off-frame consumers are generically correct. Owner-verified

**Repro:**

1. Pen: place a point; place a second with a big smooth drag; close (a two-anchor lens).
2. Select it and look at the selection box and the Inspector H.

**Expected:** the box and W/H enclose the whole visible curved shape.
**Actual (owner, screenshot):** the box hugs only the anchors — a ~1-px band across the middle — and Inspector H reads ~1.
**Env:** Browser + Designer canvas.
**Notes:** RECON (4-reader sweep, findings in the change's `design.md`): `pathBBox` is anchors-only BY CONVENTION — stored `transform.size` and the runtime viewBox are defined against it, so making it curve-aware globally re-scales every legacy path; a load-time re-bake is impossible for `.vcg` packages (integrity/signing hash `template.json`) and inexact for animated/rotated transforms — option (a) DISQUALIFIED. Fix (option b, the gizmo's auto-text display-override precedent): NEW `pathVisualBBox` in `@cg/shared-schema` (exact cubic extrema via derivative roots, the runtime's control-point convention) + closed-form display↔stored mapping (`features/canvas/path-bounds.ts`); the gizmo (single + multi) traces the visual box, resize maps back through the exact inverse, Inspector W/H shows/edits visual extents, and the off-frame export filter — found sharing the defect (a bulge-visible path with off-frame anchors was WRONGLY DROPPED from export) — folds the visual box. Stored schema, runtime render, hit-test, `.vcg`/HTML export: byte-identical.
**Regression test:** unit `packages/shared-schema/tests/path-visual-bbox.test.ts` (exact extrema incl. one-sided handles, closing segments, inward dips) + `apps/designer/tests/path-bounds.test.ts` (mapping round-trip, resize-through-display exactness, off-frame keep/drop); E2E `pen-edit-mode.spec.ts` (a curved lens's Inspector H and gizmo-polygon extent).

## [x] B-060 — right-click while drawing a pen draft should cancel it (like Esc) ⟨priority: medium⟩ — merged (#280, `b841ebe`), archived (`openspec/changes/archive/2026-07-10-fix-pen-edit-mode-and-bbox`): overlay-layer `onContextMenu` guarded `tool==='pen' && isPenDrawing()` cancels the draft (one undo restores it whole; pen stays armed); structurally disjoint from the edit-mode menus. Owner-verified

**Repro:**

1. Pen: place two or three points (draft in progress).
2. Right-click the canvas.

**Expected (owner decision):** the in-progress path cancels exactly like the drawing-Esc (element removed, one undo restores the whole path), no browser menu; with the pen armed but idle, nothing changes.
**Actual:** nothing (the native menu is suppressed app-wide; the draft stays).
**Env:** Browser + Designer canvas.
**Notes:** Implemented as `onContextMenu` on the CanvasOverlay pointer LAYER (spans the pasteboard; the pen feedback SVG is pointer-inert), guarded exactly `tool === 'pen' && isPenDrawing()` → `preventDefault` + `cancelPen()` + feedback clear. Disambiguation from the edit-mode anchor menu is structural (table in `design.md`): the anchor menu lives in `PathEditor` (cursor tool + point-edit mode only, stops propagation) and this handler requires the pen tool, which unmounts `PathEditor` — the two right-click meanings cannot cross; everywhere else right-click is untouched.
**Regression test:** E2E `pen-edit-mode.spec.ts` — right-click mid-draw cancels (element gone, pen stays armed, redraw works, undo restores the canceled path); pen-armed-idle right-click is a no-op.

## [x] B-061 — the point-edit overlay ignores rotation: anchors/handles sit on the unrotated shape ⟨priority: high⟩ — merged (#280, `b841ebe`), archived (`openspec/changes/archive/2026-07-10-fix-pen-edit-mode-and-bbox`): `PathEditor.screen()` maps through the full Scale·Rotate-about-anchor transform with exact inverse drags, and the owner re-verify round made the per-edit re-normalize render-neutral (`position' = position + (I − M)(A − A') + M·vmin`) so dragging one anchor of a rotated path leaves every untouched point in place. Owner-verified ("rock-solid")

**Repro:**

1. Draw a path, rotate it (Inspector Rotation), double-click into point-edit mode.

**Expected:** anchors, handle dots, and the segment affordances sit ON the rotated outline; drags track the pointer.
**Actual:** the overlay stays unrotated while the SVG rotates — anchors float off the shape (the D-109 `screen()` applied position + viewBox scale but no rotation term).
**Env:** Browser + Designer canvas.
**Notes:** `PathEditor.screen()` now maps point space → box-local → the element's FULL `Scale·Rotate`-about-anchor transform (reusing `geometry.localToScene`), and every drag (anchor, handle, insert) runs the exact inverse on pointer deltas (unzoom → unscale → unrotate → unmap); positions invert via the shared `hit-test.inverseToLocal`. Filed with the Prompt-11 owner batch (Issue A). **Owner re-verify round (2026-07-11):** verification found a second rotated-editing defect in this scope — dragging ONE anchor of a rotated path drifted every OTHER anchor per move tick (the per-edit re-normalize keeps `size == bbox`, which moves the pivot `anchor⊙size`; probe: 2.07 scene px per 8-px bbox tick at 30°). Fixed by making the `normalizePathPoints` reframe render-neutral under the full transform — `position' = position + (I − M)(A − A') + M·vmin`, reducing to the old `position += vmin` at rotation 0 / scale 1; reconciliation stays continuous (decision + derivation in the change's design.md).
**Regression test:** unit — the anchor-drag inverse under rotation (a dragged anchor lands under the pointer on a 30°-rotated path, `anchor-context-menu.test.ts` harness family) + `path-rotated-edit.test.ts` (drift: 30°, 90°+non-uniform scale over 3 ticks, rotated handle drag — untouched anchors render-stable to 1e-9; rotation-0 identity limit); E2E `pen-edit-mode.spec.ts` (rotated path: anchors render on the rotated outline; dragging one anchor leaves the others stationary within 1 px).

## [x] B-062 — resize-then-edit snap-back: dragging an anchor after a W/H resize reverts the size ⟨priority: high⟩ — merged (#280, `b841ebe`), archived (`openspec/changes/archive/2026-07-10-fix-pen-edit-mode-and-bbox`): a static W/H resize BAKES the scale into the point coordinates (`bakePathSize`) keeping size==visualBBox, so a later anchor-drag normalize is a no-op; `size.*` keyframes keep render-stretch semantics; ONE in-memory migration (`migratePathGeometry`/`migrateScenePaths`) converts legacy scenes at Designer load and runtime `.vcg` ingestion pixel-identically. Owner-verified incl. old-scene migration

**Repro:**

1. Draw a path; resize it via the gizmo or Inspector W/H.
2. Double-click into point-edit mode and drag any anchor.

**Expected:** the shape keeps its resized scale; only the dragged anchor moves.
**Actual:** the whole shape snaps back to its pre-resize size (points lived in a fixed local frame; W/H only wrote `transform.size`, and the anchor-drag normalize reset size to the points' bbox).
**Env:** Browser + Designer canvas.
**Notes:** OWNER MODEL DECISION (2026-07-10): converge on **size == visualBBox** — a static W/H resize now BAKES the scale into the anchor coordinates + handle vectors (like a rectangle's corners; `writeStaticAnimatable` path branch), `normalizePathPoints` re-anchors against the curve-aware `pathVisualBBox`, the runtime viewBox becomes the visual bbox, and ONE pure migration (`migratePathGeometry`/`migrateScenePaths` in `@cg/shared-schema`) converts legacy content at Designer scene load AND runtime ingestion — old projects and signed `.vcg` packages render pixel-identically (anchors keep scene spots; `size.*` keyframes scale by the constant ratio, `position.*` shift by the constant delta, static rotation/scale pivots compensated exactly; animated-rotation + legacy-resize + curves is a documented corner). `size.*` KEYFRAMES keep render-stretch semantics. This also delivers B-059's fix structurally (size IS the visual box — no display-mapping layer). Filed with the Prompt-11 owner batch (Issue B).
**Regression test:** unit `packages/shared-schema/tests/path-migration.test.ts` (conforming identity; resized-legacy pixel-fidelity; curved-arc migration; rotated-pivot compensation; keyframe compensation) + `apps/designer/tests/path-resize-bake.test.ts` (bake scales points/handles; invariant holds; anchor-drag after resize keeps the size — the exact symptom); E2E `pen-edit-mode.spec.ts` (resize → edit → no snap).

## [x] B-063 — the Ctrl add-point affordance sits off the real edge on curved/rotated paths ⟨priority: medium⟩ — merged (#280, `b841ebe`), archived (`openspec/changes/archive/2026-07-10-fix-pen-edit-mode-and-bbox`): the segment hit surfaces are per-segment cubic `<path>`s built from the same control points the runtime renders, mapped through the rotated screen transform — the copy-cursor affordance and inserts hug the true curved edge. Owner-verified

**Repro:**

1. Draw a curved path; double-click into edit mode; hold Ctrl and hover where the add affordance appears.

**Expected:** the affordance (and the insert hit surface) hugs the visible curved outline.
**Actual:** the hit-lines were straight chords between anchors in the unrotated anchor-bbox mapping — the affordance activated inside/off the shape (same root as B-059).
**Env:** Browser + Designer canvas.
**Notes:** The segment hit surfaces are now per-segment cubic `<path>`s built from the SAME control points the runtime renders, mapped through the rotation-aware `screen()` (B-061) — the affordance and inserts follow the true curved, rotated outline, and insertion lands at the NEAREST point on the curve under the cursor (32-sample search) rather than the straight midpoint. Segments stay pointer-interactive always (a plain left press falls through to normal select/drag; Ctrl/Cmd inserts; right-press opens the Issue-D Add menu). Filed with the Prompt-11 owner batch (Issue C).
**Regression test:** unit `anchor-context-menu.test.ts` (segment `data-cg-segment` surfaces; nearest-point inserts via the Add menu); E2E `pen-curve-edit.spec.ts` (Ctrl-gated insert on the curve) + `pen-edit-mode.spec.ts`.

## [x] B-068 — ensureCompositions drops scene-root lifecycle/playout when migrating a legacy root-layers scene ⟨priority: medium⟩ — merged (#293, `aede129`): `ensureCompositions` now carries `lifecycle` and `playout` into the migrated composition, so a legacy root-layers scene keeps its out-point hold and authored exit instead of resolving to `static` and freezing on the post-exit pose. Focused fix, no change dir. Confirmed shipped by the 2026-07-13 `[~]` audit

> (Originally filed as B-066 during D-119; renumbered — main's merged PR #289
> consumed B-066 for the CEF `replaceAll` boot abort. Main's merged numbers win.)

**Repro:**

1. Author (or import) a scene whose content lives in top-level `scene.layers` (no `compositions`), with `lifecycle: { outPoint }` and `playout` set at the scene root — a schema-valid shape.
2. Open it in the Designer (`designerStore.setScene` → `ensureCompositions`).
3. Preview the migrated composition and Play.

**Expected:** the migrated composition preserves the scene's `lifecycle`/`playout`, so the graphic enters, HOLDS at the out-point, and plays its authored exit per its playout mode.
**Actual:** `ensureCompositions` (apps/designer/src/renderer/state/scene-doc.ts) copies resolution/frameRange/activeRange/background/layers into the migrated composition but **silently drops `lifecycle` and `playout`** — `playoutOf` then resolves the comp to `static`: the whole timeline plays as one entrance (exit keyframes included), the hold freezes on the post-exit (typically fully transparent) pose, and stop is a hard cut. The graphic simply "disappears" after its intro.
**Env:** Browser / Designer dev; found 2026-07-12 during D-119 (the first-cut root-layer starters hit exactly this — rebuilt composition-centric as the fix).
**Notes:** One-line-ish fix: carry `...(scene.lifecycle !== undefined ? { lifecycle: scene.lifecycle } : {})` and same for `playout` into the migrated comp, + a unit test on `ensureCompositions`. The Zod schema deliberately allows root lifecycle/playout, so load must not lose them.

## [x] B-080 — preview timing durations show MILLISECONDS while the element properties show SECONDS ⟨priority: medium⟩ — merged (#322, `1002fdb`): the preview's countdown-duration and sequence-dwell controls now DISPLAY and ACCEPT seconds, each mirroring its inspector counterpart's rounding (INTEGER seconds for the countdown, fractional `step 0.5` for the dwell); the session override, the drivers and the schema still speak milliseconds. Display/input conversion only, no change dir. Follow-up to #320 (D-102 Phase 2)

**Repro:**

1. Author a composition with a countdown clock (duration target, e.g. 60s) and a sequence (default dwell e.g. 5s).
2. Note the values in the element properties / inspector: countdown `duration` = `60 s`, sequence `default dwell` = `5 s`.
3. Open the preview and look at the per-element timing rows (D-102 Phase 2, #320): the countdown's "duration" and the sequence's "item dwell".

**Expected:** the preview timing controls DISPLAY (and accept) the same unit as the element properties — SECONDS — so the operator reads `60` / `5`, edits in seconds, and never has to convert in their head.
**Actual:** both preview controls render raw MILLISECONDS (`60000` / `5000`, labelled "ms"), so the same quantity reads `6` in properties but `6000` in the preview — an operator setting a 6-second rehearsal duration can trivially type `6` and get a 6-millisecond countdown.
**Env:** Browser / Designer preview modal; post-#320.
**Notes:** Introduced by #320 (D-102 Phase 2 — per-element preview timing). UI display/input-conversion ONLY: the session override, the drivers and the schema keep milliseconds; only the two controls convert (ms ÷ 1000 to display, × 1000 on commit). Each preview row mirrors its inspector counterpart's rounding exactly — the countdown duration is INTEGER seconds (`step 1`), the sequence dwell allows FRACTIONAL seconds (`step 0.5`, `min 0.1`), as `StyleSection` does. The preview's per-scope HOLD control is deliberately NOT changed: the inspector's Playout section shows hold in milliseconds too, so it is already consistent — converting it would create the very mismatch this bug is about. No schema / session-shape / runtime / export / on-air change ⇒ no CasparCG hardware validation needed.
**Regression test:** unit `preview-timing-rows.test.ts` (a 60000 ms countdown DISPLAYS `60`; a 5000 ms dwell DISPLAYS `5`; typing `6` writes `durationMs: 6000`; typing `0.8` writes `dwellMs: 800`); E2E `preview-timing-phase2.spec.ts` (drive the seconds inputs, assert the runtime's EFFECTIVE ms stamps `data-cg-countdown-ms` / `data-cg-sequence-dwell` are unchanged in ms).

## [x] B-088 — a start-trimmed element ignores its in-point during play: the whole intro is ONE painted frame ⟨priority: high⟩ — code merged (#342, `62bbb44`) but DELIBERATELY still `[~]`: this fix changes playout TIMING and reaches the exported outputs, and ONE of its two verification gates is still outstanding. **Gate 2 (Linux `pnpm gate:e2e`) is DISCHARGED 2026-08-11** — <https://github.com/yasermostafaee/cg/actions/runs/31414808016>, commit `bd88ede`, a later `dev` HEAD that CONTAINS `62bbb44`; run `conclusion: success` and the `E2E (Playwright)` job's own conclusion is `success` (it RAN). **Gate 1 (real-CasparCG hardware check, PREVIEW + EXPORTED OUTPUT) is still OWED and has never been performed** — that is the sole reason this item is not `[x]`, and no e2e run can substitute for it: the gate exists precisely because a green suite cannot settle elapsed-time behaviour on air. See **Gates still OWED** below. Focused fix, no change dir

— owner decision 2026-10-14 (DESIGNER-DECISIONS Q16): **accepted without the real-CasparCG check.** The fix `62bbb44` is on `dev` and changes playout timing; no hardware run was done, by the owner's choice. Closed.

**Repro:**

1. In a ROOT composition (1920×1080 @50fps) whose elements carry **no keyframe animation** — e.g. furniture supplied by a D-125 `lottie` element plus a plain text/subtitle — trim the subtitle on the timeline to `lifespan = [33, 60]`.
2. Set the composition out-point past 33 (say 70).
3. Preview → Play.
4. Then extend the trim's END past the out-point (`[33, 90]`) and play again.

**Expected:** the subtitle is hidden through frames 0–32 and appears at frame 33 (0.66 s in at 50fps), in both cases.
**Actual:** step 3 — the subtitle is **never shown at all**. Step 4 — it is visible **from frame 0**, immediately at Play; the start trim never delays it. The two cases are the same defect seen from opposite sides.
**Env:** Browser / Designer preview; reproduces on `main` with and without a Lottie present (byte-identical behaviour), and in the exported outputs.

**Root cause:** `PlayoutController.playRange` (`packages/template-runtime/src/playout-controller.ts:305`) short-circuits an entire leg to a single paint when nothing is deemed frame-dependent — `if (!this.o.hasAnimation || outF <= inF) { this.o.applyFrame(outF); onEnd(); return; }`. `hasAnimation` is `scope.animated.length > 0` (`runtime.ts:963`), and `scope.animated` is populated ONLY by keyframe tracks (`scene-builder.ts:125`). Trimming writes only `lifespan`; `buildLottie` registers on `scope.lotties`, never `animated`. With `animated` empty, `entranceSettleFrame` returns `outPoint` verbatim (`animation-applier.ts:617`), so `holdEntry === outPoint`, the static settle leg is skipped (`playout-controller.ts:221`), and **the whole intro becomes one `applyFrame(outPoint)` call**. Since B-029 (#187) made the per-element lifespan gate frame-dependent (`runtime.ts:1139`), that gate is therefore evaluated **exactly once per leg** — at the out-point. If the out-point falls outside `[in, out]` the element is never shown; if inside, it is shown from the first paint. `hasAnimation` had come to conflate two different questions: "does anything need interpolating?" (a legitimate rAF optimisation) and "does anything care WHICH frame we're on?" — no longer answerable by keyframes alone.

**PRE-EXISTING, not D-125.** `git diff 89c1163 HEAD -- playout-controller.ts frame-driver.ts animation-applier.ts` (89c1163 = the commit before D-125 Phase 1) is **empty**; `playout-controller.ts` was last touched by D-114. D-125 did **not** make this likelier, either: keyframe-less root scopes were always the norm — this repo's own `lowerThirdScene` fixture carries no `animation`, so B-029's own regression tests already ran the collapse path (and, see below, encoded its output as correct). What D-125 changed is **OBSERVABILITY**: `LottieDriver` runs on its own rAF clock started inside `play()`, so a multi-second animating intro is now on screen while the composition playhead has already teleported to the out-point. Before that, a keyframe-less composition snapped to the hold instantly and there was no perceptible intro during which a mis-gated element could be noticed. That is how this surfaced.

**Fix:** separate the two questions. `playRange` sweeps when `hasAnimation || needsFrameSweep(inF, outF)`, where the new per-leg predicate is true only when a lifespan gate's boundary — it turns ON at `lifespan.in`, OFF at `lifespan.out + 1` — lands in `(inF, outF]`, i.e. when the gate's value would actually change during that leg. A leg that crosses no boundary still collapses to one paint, so the optimisation is preserved. Applied at `playRange` itself, so it covers all three legs (both intro legs and the outro) without touching `entranceSettleFrame`. Only the ROOT controller supplies the predicate, mirroring the existing `isGlobalRoot` guard on the gate.

**Two existing tests encoded this bug as correct and were corrected** (`packages/template-runtime/tests/runtime.test.ts`): one asserted `display !== 'none'` synchronously after `play()` for `lifespan {in:5,out:50}` ("play must restore it — the played frame is within [5,50]"), the other asserted `'none'` for `{in:0,out:3}`. Both were artefacts of the single collapsed paint at the out-point.

**Regression test:** `packages/template-runtime/tests/lifespan-frame-sweep.test.ts` — `[33,60]` and `[33,90]` with no keyframes (hidden at 0/10, visible at 40); a keyframed control (no regression); the collapse preserved for a no-lifespan and a leg-spanning lifespan, asserted by **rAF count** (no `FrameDriver` scheduled at all), not just visibility; and a boundary inside the OUTRO leg.

**On-air impact:** this changes playout TIMING — a composition that previously snapped through its intro instantly now sweeps it in real time whenever a trim boundary is crossed (which is the point: the trim needs elapsed time to be honoured). Warrants a real-CasparCG check before it is considered done.

**Gates still OWED — this is why the item is `[~]` and not `[x]` (updated 2026-08-11).** The code is
merged (#342, `62bbb44`). **Gate 2 is now DISCHARGED; gate 1 is not, and it is the only thing holding
this item open.** Gate 1 has never been attempted, and it may not be inferred from the merge nor from
gate 2 — a merged branch is not a discharged gate, and a green suite is not an on-air observation:

1. **Real-CasparCG hardware check (PREVIEW + EXPORTED OUTPUT) — OWED, never performed.** Required by
   this entry's own **On-air impact** line above: the fix changes playout TIMING, so an intro leg
   that previously snapped through in one paint now consumes real elapsed time whenever a trim
   boundary falls inside it. A green unit suite cannot settle that — the elapsed-time behaviour has
   to be observed on air. BOTH output paths are in scope because the **Env** line above records that
   this reproduces "in the exported outputs" as well as in preview, and the export path renders
   through the same `PlayoutController` without the preview's driver, so one can hold while the
   other fails.
2. **Linux `pnpm gate:e2e` — ✅ DISCHARGED 2026-08-11.** The fix is in `packages/template-runtime`
   (a render-path change), which is exactly the class P-009's spec (`docs/prd/platform.md`) says
   owes an E2E run, and a `win32` pass is explicitly NON-AUTHORITATIVE there. That debt is now
   settled by a COMPLETED, GREEN `e2e` job on `ubuntu-latest`:
   <https://github.com/yasermostafaee/cg/actions/runs/31414808016> — commit `bd88ede`, a later
   `dev` HEAD that CONTAINS `62bbb44` (verified with `git merge-base --is-ancestor`, not assumed
   from dates). Checked by reading the job conclusions, not merely that a run exists: run
   `status: completed` / `conclusion: success`, `E2E (Playwright)` job conclusion `success` with
   its `E2E` step actually executing (~10 min), alongside
   `Lint • Typecheck • Test • Build=success`. The job is not diff-scoped — it runs `pnpm test:e2e`,
   the entire Playwright suite — so it verifies the TREE at that SHA, this fix included.

   **SUPERSEDED text, recorded so the change is legible:** this entry previously read "OWED, and
   demonstrably NOT RUN", because #342's own `E2E (Playwright)` check was `SKIPPED` under the
   Actions billing outage and WSL is not installed on this host. Both conditions are gone — CI is
   restored and `pr.yml` runs on every push to `dev`. Do not go install WSL on the strength of the
   old sentence; it no longer applies.

**Same debt as [[B-089]], and for the same reason** — both change playout timing in the
template-runtime render path. B-089's hardware gate has since been discharged by owner report
(2026-07-20); **that report covered B-089 and says nothing about this item.** Do not carry it across:
the two fixes touch different legs (B-088 is about how OFTEN the gate runs, B-089 about WHICH
elements it covers) and were merged from different branches. B-088 needs its own observation.

## [x] B-089 — nested-instance element lifespans are never gated at all ⟨priority: medium⟩ — code merged (#369, `7f9868f`); BOTH verification gates are now discharged, so the item closes. (1) Real-CasparCG hardware check — DISCHARGED by owner report, 2026-07-20 (preview + single-file export). (2) Linux `pnpm gate:e2e` — DISCHARGED 2026-08-11 by a COMPLETED, GREEN `e2e` job on `ubuntu-latest`: <https://github.com/yasermostafaee/cg/actions/runs/31414808016>, commit `bd88ede`, a later `dev` HEAD that CONTAINS `7f9868f` (verified with `git merge-base --is-ancestor`). Run `conclusion: success`; the `E2E (Playwright)` job's own conclusion is `success` and its `E2E` step RAN for ~10 min — not `skipped`. The job is not diff-scoped: it runs `pnpm test:e2e`, the whole Playwright suite, so it verifies the TREE at that SHA including this fix. Focused fix, no change dir

**Repro:**

1. Build a composition containing an element trimmed to `lifespan = [33, 60]`.
2. Place that composition as a nested composition INSTANCE inside another composition.
3. Preview → Play the parent.

**Expected:** the nested element honours its trim, as it does when the same composition is previewed directly.
**Actual:** the trim is ignored entirely — the element is visible for the whole lifespan of the instance.
**Env:** Browser / Designer preview; also the exported outputs.
**Notes:** `collectLifespanGates` (`packages/template-runtime/src/runtime.ts:1579`) walks only `scene.layers` and resolves ids against the ROOT `built.elementMap`; every composition instance owns its own `elementMap`, so nested elements are unreachable and never enter the gate list. The per-frame application is likewise root-only (`if (isGlobalRoot) applyLifespanGatesAtFrame(frame)`, `runtime.ts:969`). Its `el.type === 'container'` recursion branch is **effectively dead** as well: `container` is built by `buildPlaceholder`, which builds no children, so container children never enter any `elementMap` either. Distinct from B-088 (which is about how OFTEN the gate runs); this is about WHICH elements it covers. Do not fold the two — B-088's fix deliberately leaves nested scopes' collapse behaviour untouched.

**Gates — BOTH DISCHARGED (closed 2026-08-11).** The code is merged and both verification gates
below now carry independent evidence, so the item is `[x]`. Each was independently confirmed or
carries an explicit owner attestation — neither was taken from a prompt or a hand-off note as if it
were a measurement this session made:

1. **Linux `pnpm gate:e2e` — ✅ DISCHARGED 2026-08-11.**
   <https://github.com/yasermostafaee/cg/actions/runs/31414808016> — commit `bd88ede`, a later
   `dev` HEAD that CONTAINS this fix's `7f9868f` (verified with `git merge-base --is-ancestor`).
   Run `status: completed` / `conclusion: success`; the `E2E (Playwright)` job's OWN conclusion is
   `success` and its `E2E` step actually executed (~10 min) — a `skipped` job would have proved
   nothing (P-029). `pnpm test:e2e` runs the whole suite, so the run verifies the TREE at that SHA.
   **SUPERSEDED text:** this entry previously read "NOT RUN … the Linux run must be done locally",
   which was true only under the Actions billing outage and the absence of WSL on this host. CI is
   restored and `pr.yml` runs on every push to `dev`; do not install WSL on the strength of the old
   sentence.
2. **Real-CasparCG hardware check (PREVIEW + SINGLE-FILE EXPORT) — DISCHARGED by OWNER REPORT,
   2026-07-20.** The owner ran the check on their own CasparCG hardware and reported it covering
   BOTH output paths — PREVIEW and SINGLE-FILE EXPORT. This project's definition of done is
   owner-verified on owner hardware, so that report discharges this gate.

   **Attribution — this session did not measure this.** It is recorded here as the owner's report,
   on the owner's authority. No hardware was available to this session and none was exercised by
   it; nothing here claims the check was independently reproduced.

   Why the gate existed: the change alters on-air timing (see On-air impact below) — a nested
   composition containing a trimmed element now sweeps its intro leg in real time where it
   previously snapped through it. A green unit/E2E suite could not settle that; the elapsed-time
   behaviour had to be observed on air. Both output paths were needed because export renders
   through the same per-scope controllers but WITHOUT the preview's driver, so one could hold
   while the other failed.

**Provenance note (why this block is worded so defensively).** An earlier close-out attempt flipped
this item to `[x]` carrying the text "`gate:e2e` green on WSL" and "the real-CasparCG check is
DISCHARGED". Both came from a session hand-off assertion, neither was independently verified, and the
first was demonstrably false — WSL is not installed on this host. The commit was reset before it
reached `main`. **Standing rule adopted from that miss: a gate asserted in a prompt, hand-off, or
CONTEXT block is NOT evidence. Verify it independently or leave the debt recorded here.**

**How the 2026-07-20 discharge above differs — the rule is intact.** What was rejected was a session
asserting that a MEASUREMENT had been taken when it had not: a claim about evidence, made by a party
who had gathered none, and false on its face for the WSL half. What gate 2 now records is the OWNER
attesting to their own check on their own hardware, labelled as an owner report rather than dressed
up as a session measurement. The first is hearsay about evidence; the second IS the evidence this
project treats as authoritative. The test is not "where did the words arrive from" but "who is
attesting, to what they personally did". Note what did NOT change: gate 1 is untouched, because
nobody has attested to it.

**Not the same root as B-090** (which is about `container` children). `flattenElements` recurses ONLY into
`container`, never `composition`, so a nested comp's elements have no timeline row at all — their WRITE
path was always fine (you author them inside their own comp, where they are top-level and `locate()`
resolves). B-089 is purely a READ/gating gap, and the two were fixed on separate branches.

**Fix:** gates are now collected PER SCOPE at BUILD time (`FieldScope.lifespanGates`, registered in
`buildLayer` beside `scope.animated`), so every composition instance owns its own — reaching nested
elements by construction instead of re-walking `scene.layers` against the root `elementMap`. Each scope's
controller applies its OWN gates at ITS OWN frame.

**Frame space:** a child's `lifespan` sits in its OWN scope's frames, not the root's — the Designer
clamps a trim to `activeDocOf(scene).frameRange`, i.e. the frame range of the composition being edited,
which is exactly the timeline that scope's controller runs. This follows the existing per-scope
lifecycle model (D-026 controllers, D-125 Phase 3a's per-scope Lottie settle); no second convention was
invented.

**Sweep predicate — B-088 one scope down, confirmed EMPIRICALLY.** Per-scope gates were wired FIRST with
`needsFrameSweep` left root-only, then the probe was run: a nested element trimmed to `[33,60]` in a
keyframe-less comp never appeared (the single collapsed paint at the out-point sits outside the trim),
and `[33,90]` was visible from frame zero (that paint sits inside it) — B-088's two failure modes exactly.
So the predicate now applies to EVERY scope, each asking only about its own gates, and is passed
`undefined` when a scope has no trims so trim-free scopes keep the collapse. Both rAF-count optimisation
tests still assert zero `FrameDriver`s for a static nested scene.

**STAMPED scopes — caught by adversarial review, would have been a live regression.** A repeater row and
a sequence composition item each get a FRESH scope that is deliberately never in `scope.children` (only
the wiring tree sees them). A first cut filled `naturalDisplay` by walking the namespace tree after the
build, which cannot reach those scopes — so their gates kept a placeholder and, on re-entering the trim,
wrote `display: ''` instead of the built value: a `visible: false` element became VISIBLE on air (a direct
B-034 violation) and a `flex`/`grid` element (text `verticalAlign`, clock, sequence) collapsed to `block`.
Newly introduced, because the old root-only collector never produced a gate for anything in a row at all.
Fixed by capturing `naturalDisplay` at BUILD time in `buildLayer` (correct for every scope by
construction), keeping the post-build walk only as a REFRESH so a boot-time `visibility` binding — which
writes `style.display` (`bindings.ts`) — retains its established semantics for reachable scopes. `tick`
likewise now walks the LIVE wiring tree plus each subtree's `scope.children`, instead of a boot-time
union, so scrub and playback agree about rows (a repeater re-stamps scopes at each play and on
`setItems`).

**Regression test:** `packages/template-runtime/tests/nested-lifespan-gate.test.ts` — nested `[33,60]` and
`[33,90]` during PLAY; nested trims under SCRUB; root + nested trims coexisting in one scene (no B-029
regression); a HIDDEN nested element staying inert (B-034); the static-case collapse preserved one scope
down, asserted by rAF count; a keyframed-sibling control; and three STAMPED-scope tests (a hidden row
element staying hidden inside its trim, a row element restoring its built `flex` rather than `''`, and
scrub gating a row) — each verified to FAIL against the placeholder version.

**On-air impact:** this changes playout TIMING. A nested composition containing a trimmed element now
sweeps its intro leg in real time where it previously snapped through it — same class as B-088, and for
the same reason (the trim needs elapsed time to be honoured). Root-scope timing is unchanged. Warrants a
real-CasparCG check before it is considered done.

## [x] B-090 — trimming a NESTED element silently does nothing ⟨priority: medium⟩ — merged (#370, `9d0ef16`): resolved by REMOVING the affordance, not by making it write — `flattenElements` (`TimelineDock.tsx`) and `flattenLayerChildren` (`state/slices/elements.ts`) now list each layer's DIRECT children only, so a container child gets no timeline row and therefore no trim gripper. The write-path branch was rejected on the evidence (a container child provably never gets a DOM node, so a persisted trim would be observable by nothing). Focused fix, no change dir

**Repro:**

1. Put an element inside a container.
2. In the timeline, drag that element's trim gripper.

**Expected (as filed):** either the trim applies, or the gripper is not offered.
**RESOLVED AS:** the gripper is **not offered** — the affordance was removed, not made to write. See the Fix
below for why the write-path branch was rejected on the evidence.
**Actual (before the fix):** nothing happens — no trim, no error, no visual feedback. The gripper is rendered and drags, then the value is discarded.
**Env:** Browser / Designer timeline.
**Notes:** The timeline renders rows for everything `flattenElements` returns, and it DOES recurse into containers — but `updateElementLifespan` resolves the target through `locate()` (`apps/designer/src/renderer/state/scene-doc.ts:182`), which searches only top-level `layer.children` via `findIndex` with no recursion, returns `null`, and the mutation early-returns (`slices/elements.ts`). So the UI offers an affordance the state layer cannot honour. Note this is a WRITE-path gap and is independent of B-089 (a READ/gating gap) — an element inside a container would still not be gated even if the trim did persist.

**Not the same root as B-089.** B-090 is about `container` children; B-089 is about `composition`
INSTANCE children. `flattenElements` recurses ONLY into `container`, never `composition`, so a nested
comp's elements have no timeline row and no gripper at all — their write path was always fine (you
author them inside their own comp, where they are top-level and `locate()` resolves). Fixed on separate
branches.

**Finding — the affordance is for a feature that does not exist yet.** `container` dispatches to
`buildPlaceholder` (`scene-builder.ts:159`), which creates an empty div and builds NO children
(`M3.2-α: not yet supported`), so a container child reaches no scope's `elementMap` and is invisible in
preview AND export. Containers are also unauthorable: `DesignerTool` has no container member, the
`TOOLS` rail has no Group button, there is no `defaultContainer` factory, and no group/ungroup/reparent
action exists anywhere — a container only enters a scene via a hand-authored `.vcg`. Every other
surface already refuses these elements: `locate()` is direct-children-only across its 17 call sites,
`reorderElement` guards them out explicitly, the canvas hit-test skips them, and the Inspector's
`findSelected` cannot find them (so selecting such a row shows no Inspector at all). The timeline's
`flattenElements` was the ONLY place in the app that recursed into containers.

**Fix — the affordance was REMOVED; the write path was deliberately NOT fixed.** `flattenElements`
(`TimelineDock.tsx`) and `flattenLayerChildren` (`state/slices/elements.ts`) now list each layer's
DIRECT children only, so no row — and therefore no trim gripper — is rendered for a container child.
The two must stay in lockstep, because `reorderElement` maps a displayed row index back through the
latter.

**Why the write-path branch was rejected.** Making the trim persist would have produced a value that
NOTHING can ever observe. A container child provably never gets a DOM node: `container` dispatches to
`buildPlaceholder`, which builds no children, so the element enters no scope's `elementMap` and is
absent from preview, export, and air alike. A `lifespan` gate needs a node to toggle; with no node there
is nothing to gate. So the two candidate write-path fixes both fail on the evidence:

- Making `locate()` recursive is a non-starter regardless — its 17 call sites all write back via
  `layer.children[elIdx]`, an index a nested element does not have, so recursion would force a 17-site
  signature refactor or silently overwrite the wrong element.
- A local recursive patcher in the D-107 (`patchDrivesHold`) / D-112 (`patchHoldOverride`) style would
  compile and would persist the value — but those patch FLAGS the runtime reads back off the scene doc,
  whereas this needs a rendered node. It would have traded a VISIBLY-inert control for an
  INVISIBLY-inert one: the gripper would move and the bar would persist while the element stayed
  invisible everywhere. That is a worse bug than the one filed, so it was rejected.

When containers are genuinely implemented (the `buildPlaceholder` TODO), the recursion returns alongside
the render — noted at both call sites and in the timeline README.

**Regression test:** `apps/designer/tests/nested-element-trim.test.ts` — the container gets a row and
grippers but its child gets neither; a trim aimed at a container child writes nothing anywhere; and the
real top-level trim path still persists and undoes.

**On-air impact:** none — designer-authoring state only, no runtime or export behaviour changes.

**Verification — and why this one closes while [[B-089]] does not.** Merged #370; local `pnpm gate`
green. That is the whole of the evidence, deliberately: this is a Designer authoring-surface fix that
REMOVES a timeline row. It has no export path and no on-air surface, so unlike B-089 it owes **no
real-CasparCG hardware check** — there is no playout behaviour for hardware to disagree with. Its
load-bearing evidence is the regression test above plus the merged fix.

**Linux `gate:e2e` — owed but NOT blocking.** It touches the timeline UI, so a Linux E2E run is owed
on the same terms as every other UI merge in this window (#330, #334, #336, #337): WSL is not
installed on this host and GitHub Actions is billing-exhausted until ~2026-08-01. It is recorded here
rather than holding the item open, because the fix's correctness does not turn on pixel geometry —
the assertion is that a row is ABSENT. Note there is no consolidated Linux-E2E backlog file in the
repo; P-009's spec (`docs/prd/platform.md`) establishes the owed-run rule, and each entry carries its
own debt, which is why it is written out here.

## [x] B-099 — UNVERIFIED: `wireScope`'s content-start gate resolves a nested scope's hosts through the ROOT `elementMap`, so the D-104 visibility gate is likely inert for nested compositions ⟨priority: medium⟩ — `openspec/changes/archive/2026-10-21-designer-fix-02/`

— **PROBED, CONFIRMED and closed in code (DESIGNER-FIX-02, 2026-10-14).** The probe this item asks
for: a nested composition holding a wall clock and a sequence under a content-start marker at frame
60; at frame ~30 the nested clock's host read **`flex`** (visible, frozen) where it must read
`none`. The gate's lookup (`runtime.ts`, `collectContentHost`) now reads THIS scope's
`scope.elementMap` — for the root the two maps are one, so the root is unchanged. Test (the probe,
kept): `content-start-hold-entry.test.ts` › "🔴 B-099 (NESTED, visibility) …" — red before, green
after; the whole template-runtime suite (1,167 tests) passes. Templates with a clock / sequence /
ticker inside a nested composition must be re-exported and re-imported (`C-034`) until
`PAGE-REBUILD-01`.

**Status: UNVERIFIED — filed from a static reading, no runtime probe run.** The code path below is
confirmed present on merged `main`; the _behaviour_ it implies is not. Do not treat the impact
claim as established until the probe at the bottom runs.

**Verified against merged `main` (`5a8c34a`, i.e. AFTER [[B-089]]/#369 reworked this exact
function).** #369 did not change it.

**Where:** `packages/template-runtime/src/runtime.ts:1044-1055`, inside `wireScope`.
`collectContentHost` is invoked over **per-scope** lists —

```ts
for (const t of scope.tickers) collectContentHost(t.element);
for (const c of scope.clocks) collectContentHost(c.element);
for (const sq of scope.sequences) collectContentHost(sq.element);
```

— but resolves each node through the **root** map:
`const node = built.elementMap.get(element.id)`.

**Why those are not the same map.** `scene-builder.ts:103` sets the built scene's `elementMap` to
`rootScope.elementMap` — an alias for the root scope's map alone — while `scene-builder.ts:123`
registers every element into `ctx.scope.elementMap`, i.e. _its own_ scope's map, and each nested
scope is created with a fresh `new Map` (`newScope`). No step merges a child's map into the root.
A per-scope `elementMap` is already the established way to read these nodes — `bindings.ts:89`
resolves through `scope.elementMap`.

**Expected (if the probe confirms):** a nested composition's clock / ticker / sequence HOST is
hidden until the content-start frame, then revealed — the D-104 follow-up rule that a host shows
its static initial content (a clock's frozen time, a sequence's item 1, a ticker's band) only FROM
`holdEntry`.
**Suspected actual:** for any non-root scope the lookup misses, the `if (node !== undefined)` guard
**silently skips**, `contentGates` stays empty, and `applyContentGateAtFrame` iterates nothing — so
the gate never applies and the nested host presumably shows frozen content from frame 0. Note the
failure is silent by construction: the guard turns a missed lookup into a no-op, not an error,
which is why this would not surface as a crash.

**Same bug class as [[B-089]], on the adjacent code path — and B-089's own comment names it.**
`runtime.ts:1082` records that B-088 "wired this for the ROOT scope only, **because gates were
collected against the root `elementMap`** and a nested scope had none to cross". B-089 fixed that
for the **lifespan** gates by giving every scope its own gates and carrying the node on
`scope.lifespanGates` — deliberately _not_ going through the root map. The **content** gate,
ten lines above in the same function, still does. So the defect B-089 diagnosed was repaired on one
of the two gate lists and left standing on the other.

**Probe needed (do this before fixing anything):** build a nested composition instance containing a
clock or ticker, with a `lifecycle.contentStart` marker on the nested scope; drive the playhead and
assert the HOST node's `display` is `'none'` before the content-start frame and its natural value
at/after it. If the host is visible from frame 0 — or `contentGates` is empty for that scope — the
bug is confirmed. The root-scope case should pass either way, which is the control.

**Candidate fix if confirmed:** resolve through `scope.elementMap` instead of `built.elementMap`,
matching what `bindings.ts` already does and what B-089 did for the lifespan gates. Worth checking
in the same pass whether any other consumer inside `wireScope` reaches for `built.elementMap`.

**Impact if confirmed:** playout/preview visibility only for nested compositions — the driver's
_run_ is gated separately (D-104 gated the driver; this follow-up gated the HOST), so the symptom
would be premature static content rather than a mistimed crawl.

## [ ] B-096 — the Lottie Inspector's clip total counts `op` frames, ignoring a nonzero in-point ⟨priority: low⟩

**Repro:** import a bodymovin clip whose `ip` is not 0 (e.g. `ip: 10`, `op: 120`) and select it; open
the Lottie section's "animation details" disclosure.

**Expected:** the clip total is the clip's LENGTH — `op − ip` (110 frames here).
**Actual:** it reads `clip 120 frames @ 30 fps`, i.e. `op` verbatim, overstating the clip by `ip`
frames. The seconds figure beside it is correct (it comes from `lottieTiming`'s `clip` span, which
already spans `[ip, op]`), so the two disagree.
**Env:** Designer Inspector → Lottie → animation details.

**Where:** `apps/designer/src/renderer/features/inspector/StyleSection.tsx` — the disclosure renders
`clip {timing.meta.op} frames` (raw metadata) instead of the span already computed for it. The fix is
to use the span's frame count (`timing.clip.frames`) so the frames and seconds come from ONE source,
matching the D-125 Phase-3a rule that the number shown is the number the runtime uses.

**Impact:** display-only and confined to the advanced disclosure — no runtime, export, or timing
behaviour reads it. Filed as a carried-forward remainder when D-125 was archived (2026-07-19) so it
would not be lost with the change dir; a real AE furniture clip usually has `ip: 0`, which is why it
survived the phase.

## [x] B-091 — the preview's `lottie-assets` handler rebuilds the scene mid-playback ⟨priority: low⟩ — merged (#348, `df37de2`) as part of D-125 Phase 3b-1

**Repro:** with a composition containing a Lottie playing in the preview, have a `lottie-assets` message arrive (e.g. an asset import completing during playback).

**Expected:** the live graphic is left alone while playing, as the `update` handler already guarantees.
**Actual:** the runtime is torn down and rebuilt underneath the playing graphic.
**Env:** Browser / Designer preview.
**Notes:** `apps/designer/src/platform/preview.ts:730` — the `lottie-assets` branch does `lottieAssets = msg.lottieAssets; if (currentScene && …) { await applyScene(currentScene); }`, a full rebuild with **no `!playing` guard**, unlike the `update` handler ~13 lines below (`if (runtime && !playing) runtime.tick(currentFrame)`). Introduced by D-125 (Phase 1). **Not causal for B-088** — it cannot produce that symptom, and B-088 reproduces with no Lottie at all — but it is a real latent teardown. Candidate for D-125 Phase 3.

## [~] B-102 — images inside a sequence-item composition render in preview but NOT on CasparCG hardware ⟨priority: high⟩ — CLOSED IN CODE 2026-10-14 by `IMAGE-PAGES-01` §0.1

— **Cause:** the exported page wired image `src` from its `assetUrls` map ONCE, at build (`runtime.ts` `applyAssetUrls(built.container, …)`); a sequence composition item is built later, when it comes on stage (`renderComposition`), so its `<img>` never got a `src`. The Designer preview hid it by re-attaching images itself. **Fix:** `renderComposition` runs the same `applyAssetUrls` on the item it just built. **Pinned** by `packages/template-runtime/tests/nested-image-assets.test.ts` (the first item at play, the next item at the transition; 4 red without the fix, a top-level image as the positive control). Stays `[~]` until the on-air check on CasparCG and a Linux `e2e` that RAN.

**Repro:**

1. Create a composition containing an `image` element.
2. Add it as a `composition`-kind item of a `sequence`.
3. Preview — the image shows.
4. Export single-file HTML; play on real CasparCG 2.3.x.

**Expected:** the image renders on air exactly as in preview.
**Actual:** the image is absent on hardware.
**Env:** Designer preview vs real CasparCG 2.3.x (CEF, `file://`). HARDWARE-AFFECTING — a
preview/on-air parity break, the class the export pipeline exists to prevent.
**Notes:** the initial suspicion — that the exporter's asset collection may not walk compositions
referenced via sequence ITEMS, the same root-`elementMap`-only traversal class as B-089/B-099 — is
**PARTIALLY CONTRADICTED by filing-time recon**: `collectImageElements`
(`packages/single-file-export/src/image-export.ts:26`) walks the main scene AND **all**
`scene.compositions` (a sequence-item composition lives there too, however it is referenced), and
both exporters collect through it — so the naive "bytes never collected" theory does not hold for
the image-bytes path as read. The defect more likely sits elsewhere on the parity chain: how a
sequence's `composition` items mount/resolve image sources at play time under CEF, an
image-`source` variant (project vs D-040 shared) resolving differently at export than in preview,
or preview masking a failure by reading the LIVE AssetStore. Verify the real path at fix time —
the repro is the truth, the suspicion is not.
**Regression test:** exporter test asserting a sequence-item composition's image bytes land in
both `.vcg` and single-file output, PLUS the preview/hardware parity scenario (the render path,
not just collection).

## [x] B-103 — first sequence item enters WITHOUT its transition when `repeat: 'infinite'` ⟨priority: medium⟩ — `openspec/changes/archive/2026-10-21-designer-fix-02/`

— owner decision 2026-10-14 (DESIGNER-DECISIONS Q6): **(a)** — a looping sequence's first item slides in, always (no exit).
— **Closed in code `0ea672fa` (2026-10-14):** every sequence's first item enters with its `transitionIn`; a `next()` during that entrance is kept once. Tests: `sequence-driver.test.ts` › "🔴 an INFINITE sequence fades its first item in…", "🔴 a NEXT pressed during that entrance is kept…". Reaches existing templates on re-import (or with `PAGE-REBUILD-01`).

**Repro:**

1. Create a sequence with ≥2 items, `transitionIn` at its default (`bottom`).
2. Set `repeat` to a finite count → play: the first item animates in.
3. Set `repeat: 'infinite'` — the SCHEMA DEFAULT (`SequenceElementSchema.repeat` defaults to
   `'infinite'`, `packages/shared-schema/src/elements.ts:461`) → play.

**Expected:** the first item enters with the same `transitionIn` motion in both repeat modes.
**Actual:** with `'infinite'` it appears instantly.
**Env:** Designer preview / template-runtime playback. Because `'infinite'` is the schema default,
this IS the out-of-box behavior — every freshly created sequence shows the defect.
**Regression test:** template-runtime sequence test on the injected clock covering first-item
entry under BOTH repeat modes.

## [x] B-104 — project assets (images, fonts) are GONE after save → Designer restart → load ⟨priority: high⟩ — FIXED by [[D-150]] (the project becomes a self-contained package): `openspec/changes/archive/2026-08-11-designer-project-package/`

**Repro:**

1. Import an image + a font; use both in the scene.
2. Save the project.
3. Fully restart the Designer (close the tab/browser).
4. Load the same project.

**Expected:** assets present, scene renders as saved.
**Actual:** the assets are missing from the assets panel and the scene shows a broken image /
fallback font.
**Env:** Designer, across a full browser restart. **DATA LOSS class.**
**Notes:** recon pointers (verify, don't assume): asset bytes live in the WORKSPACE under
`projects/<projectId>/assets/<kind>/<sha>.<ext>` keyed by `projectId = scene.id`
(`apps/designer/src/platform/AssetStore.ts` — `setActiveProject` / `#bytesPath`;
`workspace.ts`), while the project file itself may be an EXTERNAL File System Access file
(`ProjectStore.ts` — `handleKey` → IndexedDB-persisted `FileSystemFileHandle`). TWO candidate
break points: (a) the projectId↔workspace linkage on reload (does loading an external file
re-activate the same `projects/<projectId>/` namespace?), and (b) the workspace ROOT itself —
`initWorkspace()` prefers a previously-connected on-disk directory and silently falls back to OPFS
when the remembered handle/permission is gone, so the same projectId can resolve against a
DIFFERENT root across sessions, orphaning the bytes. The exact repro conditions (external file vs
OPFS project; same/different browser session; whether the remembered-directory permission
survived) MUST be pinned during the fix — the fix is not credible without them.
**Regression test:** persistence round-trip covering save → reload → asset resolution (bytes AND
panel listing), including the restart boundary.

**FIELD REPORT — 2026-08-02, from the owner (via the `DEBT.md` sweep).** Independently reported as
"Designer JSON save/import loses assets": the project is saved and re-imported, and the assets do
not come back. Folded in here rather than filed as a new number because it is this defect — the
same save → reload → assets-missing boundary — reported from the other side of the same seam.

**⭐ DIAGNOSED 2026-08-11, and BOTH candidates turned out to be real** (`openspec/changes/archive/2026-08-11-designer-project-package/`, [[D-150]]). Candidate **(a)** is the primary one and needs no permission
subtlety at all: `openDisk` / `openRecent` returned a scene WITHOUT calling
`ProjectStore.#setActive`, and `activeChanged` is what relays into `assets.setActiveProject` —
so opening a project from a real file left the asset store scoped to whatever came before, which
at boot is `null`. The scene rendered; the panel was empty; every time. Candidate **(b)** is real
too and explains the restart specificity: `restoreRememberedDirectory` calls `requestPermission()`,
which **Chromium refuses outside a user gesture**, and `initWorkspace()` runs at boot where there
is none — so after a restart the remembered folder ALWAYS fails to reopen and a bare `catch {}`
substituted a different root in silence.

The fix does not repair either link. It removes the reason a link is needed: the project carries
its own assets. The paragraph below is kept as written, because it is the state of knowledge that
produced the requirement to pin the mechanism, and that requirement was the right one.

**The mechanism is STILL NOT DIAGNOSED, and this report does not change that.** It supplies the
reproduction this entry has been asking for, not a cause. **Do not promote either candidate (a) or
(b) above to "the cause" because a repro now exists** — both remain candidates, and the item's own
requirement stands unchanged: the exact conditions (external File System Access file vs OPFS
project; same or different browser session; whether the remembered-directory permission survived)
MUST be pinned before a fix is credible. What the report does add is that the loss is reproducible
on demand for the owner, so those conditions can now actually be captured rather than guessed.

## [x] B-105 — the sequence "Hide-show" transition produces no perceptible change ⟨priority: medium⟩ — `openspec/changes/archive/2026-10-21-designer-fix-02/`

— owner decision 2026-10-14 (DESIGNER-DECISIONS Q7): **(a)** — rename "Hide-show" to "Cut" and pin it with a test.
— **Closed in code (DESIGNER-FIX-02):** the preset reads **Cut** (key `cut`); pinned by `sequence-presets.test.ts` › "🔴 B-105 — the none/none preset is called "Cut"; no label says "Hide-show" again". The smooth alternative the owner asked for separately is `Crossfade` (`D-163`).

**Repro:**

1. Create a sequence with ≥2 items.
2. In the Inspector's transition preset select, pick **Hide-show** (the shipped preset key
   `hide-show` — `transitionIn: 'none'`, `transitionOut: 'none'` —
   `apps/designer/src/renderer/features/inspector/sequence-presets.ts`).
3. Play.

**Expected:** items visibly swap (out-then-in, or at minimum a clean cut between DIFFERENT items).
**Actual:** no change is perceived by the operator.
**Env:** Designer preview / playback.
**Notes:** filing-time recon sharpens what must be pinned at fix time: the preset is DOCUMENTED as
an instant hard swap — `none` = "instant cut" (`SequenceEdgeSchema`,
`packages/shared-schema/src/elements.ts:389-390`) and the preset comment reads "both sides cut
instantly (timing is moot with two `none`s)". So distinguish: (a) items fail to ADVANCE at all
under `none`/`none` — a real defect; or (b) items advance as the designed instant cut and the
operator reads it as "nothing happened" — working-as-designed, in which case the fix may be a
`fade` edge (a perceptible minimal transition) rather than a behavior repair. Decide there; the
observed behavior is filed as reported either way.
**Regression test:** sequence transition test asserting item advance is OBSERVABLE under the
Hide-show values (the item content actually changes at the boundary).

## [x] B-106 — repeater `maxItems` is not enforced end-to-end ⟨priority: medium⟩ — `openspec/changes/archive/2026-10-21-designer-fix-02/`

— **LOCATED (DESIGNER-FIX-02, 2026-10-14): no render path stamps past `maxItems`.** Every row is
built by `buildRepeaterRows` (`scene-builder.ts`), and both of its callers clamp — the build-time
stamp and the driver's restamp, on the canvas, before play, at the take, nested, inside a sequence
item, in Preview and in the export. The "more than `maxItems` rows" the client saw is therefore the
INSPECTOR (and the Preview form) listing and adding every row while the page shows the first
`maxItems` — or a build older than the clamp. Two real defects were under it: the Inspector's row
editor had no limit, and the two clamps spelled `maxItems` separately and disagreed on a hand-edited
value an exported page never re-parses (`0` stamped zero rows against the Designer's "0 =
unlimited"; `2.5` stamped 3 then 2; `-1` 0 then N-1).
— **Closed in code:** one reading, `repeaterRowLimit` (`@cg/shared-schema`), used by both clamps and
the row editor; anything that is not a number ≥ 1 is no limit, a fraction floored. The Inspector's
`Add item` is withheld at the limit with its reason, and rows past it read "not shown". Tests:
`repeater-row-limit.test.ts` (schema), `repeater-runtime.test.ts` › "B-106 — the row limit at every
stamp" (canvas, a longer bound list before play, mid-hold, the build stamp, the bad values), and
`repeater-row-limit.dom.test.ts` (the editor). **Not done (owner's call):** the Preview form's list
editor does not know the limit (the page still clamps), and the GDD does not emit `maxItems` for the
bound list (an export-format change).

**Repro:**

1. Create a repeater with `maxItems: 3`.
2. Author (or bind a list of) 5 items.
3. Open preview / play at runtime.

**Expected:** at most 3 rows stamp anywhere — and the Designer's authored-items editor
refuses/flags adding past the clamp.
**Actual:** more than `maxItems` rows appear (client report).
**Env:** Designer / preview / runtime.
**Notes:** the schema documents the contract — `RepeaterElementSchema.maxItems`: "Optional stamp
clamp — at most this many rows per fresh play" (`packages/shared-schema/src/elements.ts:497-498`).
Filing-time recon shows the runtime DOES clamp at both known sites: the static authored stamp
(`clampRowCount`, `packages/template-runtime/src/scene-builder.ts:904/912`) and the driver restamp
(`packages/template-runtime/src/repeater-driver.ts:164` slices to `maxItems`) — so this is NOT a
blanket "never enforced"; some path leaks past the clamp and must be LOCATED at fix time
(candidates: a render path that bypasses `clampRowCount`, a stale build, or a bound-list update
route). What recon DID confirm as missing: the Designer side has NO guard — `StyleSection.tsx`
only edits the `maxItems` number; the authored-items editor neither refuses nor flags adding past
the clamp, so the authored count and the clamp drift apart silently.
**Regression test:** template-runtime stamp clamp (both authored items AND a bound list, covering
the leaking path once located) + a Designer-side guard test (adding past `maxItems` is
refused/flagged).

## [ ] B-110 — `multi-select.spec.ts` tests are not isolated: `:19` reads Opacity `80` where it expects `100`, because `:181` scrubbed it in a concurrent worker ⟨priority: medium⟩

**Repro:** (intermittent — surfaces only when the two tests overlap in time)

1. `pnpm gate:e2e` (or `pnpm exec playwright test tests/e2e/multi-select.spec.ts`) with
   `fullyParallel: true` and `workers: undefined` — 6 workers on a 12-core box.
2. `multi-select.spec.ts:19` ("grouped unit-bearing inspector; per-shape boxes …") and
   `multi-select.spec.ts:181` ("dragging a shared number field scrubs all selected live") land in
   DIFFERENT workers and run at the same time.

**Expected:** `:19` selects two fresh shapes and the shared Opacity control reads `100`.
**Actual (observed 2026-07-27, local Windows):**

```
Error: expect(locator).toHaveValue(expected) failed
  - waiting for getByTestId('multi-select-inspector').getByRole('spinbutton', { name: 'Opacity' })
    17 × locator resolved to <input … value="80" … aria-label="Opacity"/>
       - unexpected value "80"
```

**Why this is an ISOLATION defect and NOT the timeout class:** the element was present and stable
for the whole 7 s wait — the locator resolved **17 times**, every time to `value="80"`. Nothing was
late. The value was simply already wrong when the test looked, and `80` is precisely what `:181`
leaves behind when it scrubs the shared Opacity field. That is stale persisted project state
crossing a test boundary, not a correct assertion arriving after its budget.

**Why the distinction matters — do not fold this into [B-078](bugs.md):** B-078's fan-out is what SURFACES
this (two tests in one file can only overlap because `fullyParallel` puts them in different
workers), so the two travel together and were found in the same run. But they are different
defects with opposite fixes. Bounding Playwright's workers — B-078's named next lever — would make
the overlap rarer and the symptom disappear, while leaving the shared-state coupling entirely
intact: the tests would still be non-isolated, just less often caught. **A worker cap HIDES this
bug rather than fixing it**, which is exactly why it needs its own entry and its own fix.

**Not yet established (do not assume):** WHERE the shared state lives. The Designer persists project
state, and these two tests exercise the same fixture; whether they collide through the persisted
project, a shared storage key, or a module-level store has not been traced. That trace is the first
step of any fix — the remedy (per-test isolation of whatever is shared) depends on which it is.

**Env:** Windows, local (`fullyParallel: true`, `workers: undefined` → 6, `retries: 0`).
CI is far less exposed (`workers: CI ? 1 : undefined` → 1 worker, so the two tests cannot overlap),
which is why this surfaces locally — the same exposure asymmetry [B-078](bugs.md) records.
**Files:** `apps/designer/tests/e2e/multi-select.spec.ts` (`:19` and `:181`),
`apps/designer/playwright.config.ts`.
**Regression test:** the fix is itself the test — `:19` must read `100` with `:181` running
concurrently. Verify by running the file at `--workers=6` repeatedly, NOT at `--workers=1` (which
removes the overlap and would pass vacuously).

## [x] B-127 — the VP8+alpha canvas spec fails with `PIPELINE_ERROR_DECODE` on a seek-fragile fixture ⟨priority: medium⟩

— owner decision 2026-10-14 (DESIGNER-DECISIONS Q18): **close the flake item and keep the test as a guard** (`video-canvas-render.spec.ts` stays as it is).

**Repro:** (intermittent — one red observed, passed on immediate re-run and in the two gate runs
before it)

1. `pnpm gate:e2e`.
2. `apps/designer/tests/e2e/video-canvas-render.spec.ts:146`.

**Expected:** the clip decodes and the canvas renders it.
**Actual:** `PipelineStatus::PIPELINE_ERROR_DECODE`.
**Env:** Designer E2E, Chrome media pipeline. Observed once in `.gate-logs/8372aa2a-…log`
(failing at log line 10600; green at 3530 and 7041 in the two preceding runs).

**Not a regression, and not touched.** The failing diff was entirely Runtime-app CSS/TSX plus a
Runtime E2E spec. `apps/designer/src` imports nothing from `apps/runtime/src/renderer/ui`, and the
Runtime suite was 32/32 green in the same run.

**Deliberately NOT filed under [[B-078]], and the distinction is the point.** `DEBT.md:1321`
groups this with the multi-select group-drag timeout, and that other half genuinely IS B-078 — a
_late_ assertion under harness contention, now recorded there as an occurrence. **This one is a
different failure mode.** B-078's every observed instance is a timeout or element-not-found: a
correct assertion arriving late because the machine is busy. `PIPELINE_ERROR_DECODE` is a Chrome
**media-pipeline decode fault** — the decoder rejected the bitstream. A longer timeout or a worker
cap would not change it.

**Why that matters more than the taxonomy:** filing a decode fault under a known-flaky banner is
how a real failure gets waved through. An intermittent red inside a shared gate already trains
people to re-run rather than read; parking a genuine decode bug there guarantees nobody reads it.

**Notes:** the fixture is named for this — the test's own wording calls the clip "seek-fragile"
and "the canvas-blank class", so a decode failure is the mode that fixture exists to probe. That
makes it a candidate to **stabilise or quarantine deliberately** (a fixture whose job is to be
fragile should not be able to redden a shared gate), rather than to "fix". Decide which before
touching it. Source: `DEBT.md:1343`.

## [x] B-128 — the ticker separator picker lists EVERY asset, and selecting a font or a video records it as `kind: 'image'` ⟨priority: medium⟩ — `openspec/changes/archive/2026-10-21-designer-fix-02/`

— **On-air behaviour MEASURED before the fix (DESIGNER-FIX-02, 2026-10-14):** the page draws the
separator as `<img alt="">` at its authored box (`ticker-driver.ts` `applyImageSeparator`), and the
exporter packs the font or video under `assets/font/…` / `assets/video/…` and maps the id to it. In
Chrome 155 (the engine CasparCG's CEF is built on) an `<img alt="">` 48×48 pointing at a `.woff2`
or a `.webm` paints a **broken-image icon with a grey border** — 421 of 2,304 px, the same as the
no-`alt` control — so every gap between ticker items shows it ON AIR. Not measured on CasparCG
itself (this run may not use it for this prompt).
— **Closed in code:** the picker offers project assets of kind `image` and the shared library only;
a project that opens with a separator pointing at a font, a video or an animation has it REMOVED
(outside the undo history, the project left unsaved so Save writes the repair) and the author is
told once, naming each ticker (`state/separator-repair.ts`, `hooks/useSeparatorRepairOnOpen.ts`).
Tests: `separator-repair.test.ts`, `separator-picker-repair.dom.test.ts` (the picker test was
ablated red by removing the filter).

**Repro:**

1. Import a font and a video into a project (alongside at least one image).
2. Select a ticker element; in the Inspector set the separator mode to **image**.
3. Open the separator picker.

**Expected:** only assets that can be an image separator are offered.
**Actual:** every project asset and every shared-library asset is listed, fonts and videos
included.
**Env:** Designer Inspector, ticker element.

**MECHANISM: the picker half is MEASURED; the render half is NOT.** Stated separately on purpose.

**Measured — why the list is unfiltered, and what a selection writes.**
`apps/designer/src/renderer/features/inspector/TickerSeparatorControl.tsx:46` and `:51` map the
project assets and the shared library into options with **no filter on asset kind**:

```
...project.map((a) => `project:${a.assetId}`),
...shared.map((a) => `shared:${a.assetId}`),
```

And `pickImage` (`:65`–`:78`) writes the chosen asset with `kind: 'image'` **hardcoded**,
whatever the asset actually is. The schema agrees only in form:
`TickerImageSeparatorSchema` (`packages/shared-schema/src/elements.ts`) requires
`kind: z.literal('image')`, and `separator` is `z.union([z.string(), TickerImageSeparatorSchema])`
— **there is no non-image separator shape**. So choosing a font produces a valid-looking record
that asserts a falsehood: an `image` separator pointing at a font.

**NOT measured, and not guessed here:** what that record does at render time. The runtime resolves
`url: options.assetUrls?.[separator.assetId]` (`packages/template-runtime/src/runtime.ts:621`) and
the ticker driver lays the separator out from its **declared** `size` box rather than measuring
the image (`packages/template-runtime/src/ticker-driver.ts:48`), so the visible outcome on air has
not been established. **Establish it before fixing.**

**THE PRIOR QUESTION, and the reason a picker filter is not obviously the fix.** If selecting a
font or a video does _silently nothing_, there is a worse bug underneath and filtering the picker
hides it. The measurement above already shows the data model is being lied to — a non-image asset
is recorded as `kind: 'image'` — so a filter alone would stop _new_ bad records while leaving
**every template already authored with one** carrying an image separator that is not an image.
Any fix must say what happens to those.

**Acceptance:**

- The separator picker offers only assets that can serve as an image separator.
- A project that already carries a non-image separator is handled deliberately — repaired,
  or reported — not left asserting `kind: 'image'` over a font.
- The on-air behaviour of an existing bad record is established and recorded before the fix
  lands.

**Related:** [[D-039]] is the feature that introduced image/logo separators. Source:
`DEBT.md` sweep, external report (no `DEBT.md` line — reported directly by the owner).

## [x] B-129 — the Designer canvas background colour reaches the OUTPUT: air must stay transparent unless a real element was placed ⟨priority: high — reaches air⟩ · ARCHIVED 2026-10-04 (`openspec/changes/archive/2026-10-04-designer-export-fidelity/`, `RELEASE-0110-01` §0.3)

**What:** the canvas backdrop the author sees while editing is carried into the rendered output.
Output must be **transparent** unless the author deliberately placed a large rectangle — which is
a real element, with a real entry in the scene, and behaves like one.

**Why:** a graphic that carries an opaque background onto air covers the video behind it. On a
broadcast overlay that is the difference between a lower-third and a full-frame card, and nothing
in the Designer tells the author it will happen — the editor looks the same either way.

⭐ **MECHANISM DIAGNOSED 2026-08-11** (was: _"MECHANISM NOT DIAGNOSED"_) — in progress:
`openspec/changes/designer-export-fidelity/`.

- `BackgroundControl.tsx` is an _"always-on scene background picker"_ writing `scene.background`.
- `scene-builder.ts:98` applied it to `.cg-stage` in **every** render mode, `output` included —
  and `:278` / `:900` / `:1041` did the same for a nested composition.

One field carried TWO facts — _"let me see my white text while I work"_ and _"this paints a
background on air"_ — and the render path could not tell them apart.

🔴 **AND A SECOND FINDING, which sharpens the item: the author never saw the backdrop ANYWAY.**
The D-071 authoring pasteboard pins `.cg-stage { background-color: #3d4253 !important }` plus the
broadcast checkerboard (`preview.ts:162-190`), and `!important` beats the runtime's inline style.
So the control had NO effect on the surface the author was looking at and FULL effect on air —
the exact reason _"nothing in the Designer tells the author it will happen"_. The fix is therefore
a pure removal of harm, not a trade.

**THE DECISION:** the backdrop MEANS the editor's affordance and nothing else. `background` is
renamed `editorBackdrop` on `Scene` and `Composition` (the name is the contract), a legacy
`background` key is normalized onto it **at parse time**, the renderer paints it **only in
`author` mode**, and both exporters emit it transparent via ONE shared `withoutEditorBackdrop`
helper. An authored background stays expressible as a real full-frame element, unchanged.

⚠ **NOT a schema-version bump + registry migration, and the reason is a measured finding worth
keeping:** `migrations.migrate()` has **ZERO production call sites**. Its docstring claims _"the
loader in `@cg/vcg-format` walks the registry"_ — nothing outside `@cg/shared-schema` and its own
tests imports `migrations`, and `schemaVersion: 1` is WRITTEN by `ProjectStore.ts:72` and
`pack.ts:87` and never read back. A registered migration would have been a conversion that never
runs. Parse-time normalization is the codebase's own precedent (`PlayoutSchema`) and executes on
every load path, because every load path parses.

**Fate of existing templates:** their EDITING appearance is unchanged (the legacy value survives
onto `editorBackdrop`); their ON-AIR appearance changes, which IS the fix. **No shipped template
is affected** — every `@cg/starter-templates` scene and composition already carried
`'transparent'` (verified, not assumed). The change is announced rather than silent: the control
now states it is editor-only and does not reach air.

**On `DEBT.md:1190` — that entry is NOT wrong, but its scope is narrower than it reads, and this
item must not be closed by citing it.** It states that two candidate causes for a separate defect
— an opaque authored `scene.background` painting `.cg-stage`, and the template's own `cg.css` —
"are both DEAD, and were measured dead". What was actually measured: in the **PVW-white**
reproduction, `.cg-stage` read `rgba(0, 0, 0, 0)`, **and both scenes involved were authored
`background: 'transparent'`**. That establishes the background mechanism was not the cause **of
the PVW white box**. It establishes nothing about a scene authored with a NON-transparent
background, because no such scene was in the measurement. The entry closed one question; this item
is the other one.

**Acceptance:**

- A scene whose author never placed a background element renders with a transparent output
  background.
- A deliberately placed full-frame rectangle still renders, unchanged — the fix must not make
  "author wanted a background" unexpressible.
- The editor's own backdrop is never a property of the exported scene.

**FIX SHAPE — make the wrong state unrepresentable, do NOT keep two values in sync.** "Editor
backdrop" and "authored background" are two different facts that have been collapsed into one
field. The fix separates them so a scene cannot carry an editor preference into air by
construction. Two values kept in sync is the shape that drifts, and drift here is silent and
on-air.

**DESIGN-FIRST — implementation needs an OpenSpec change before code.** It alters the scene schema
(splitting one field into two facts) and therefore the `.vcg` contract between the Designer, the
exporter and `@cg/template-runtime`. **Filed now regardless of that**, because a backlog entry
must exist before the design does — otherwise the debt waits on the design and is lost.

**MIGRATION WARNING — this changes ON-AIR behaviour for existing templates.** Every template that
today carries a non-transparent `scene.background` will render differently once the split lands:
what currently paints will stop painting unless it is converted into a real element. That
conversion must be **deliberate and announced**, not a silent side effect of the fix — an operator
whose station ident quietly turns transparent mid-programme has been handed a worse defect than
the one being fixed.

**Env:** Designer → export → CasparCG. Source: `DEBT.md:1190` (scope-limited, see above) plus the
owner's direct report.

## [ ] B-131 — `Modal.css.ts` carries a UTF-8 BOM, and it is SOURCE that goes into the build ⟨priority: low⟩

**What:** `apps/designer/src/renderer/features/shell/Modal.css.ts` begins with the three bytes
`EF BB BF`. It is a vanilla-extract stylesheet module, so it is compiled and its output reaches
emitted CSS.

**Why:** a BOM is invisible in every editor and survives every gate this repo runs. `prettier` does
not strip one and no gate step fails on one, which is precisely how seven of them accumulated
unnoticed (`P-025`). A byte nothing checks, in a file that produces build output, is the shape that
gets discovered downstream.

**MEASURED 2026-08-03 — the full remainder, so nobody re-runs the scan.** A repo-wide first-three-
byte check over every tracked file returns **five** BOMs. Two more were stripped from PRD docs
during the `DEBT.md` sweep, giving the seven that sweep recorded.

| file                                                                                   | class        | disposition        |
| -------------------------------------------------------------------------------------- | ------------ | ------------------ |
| `apps/designer/src/renderer/features/shell/Modal.css.ts`                               | **source**   | **this item**      |
| `openspec/changes/archive/2026-07-10-harden-redundancy-single-and-two-server/tasks.md` | archived doc | harmless remainder |
| `openspec/changes/archive/2026-07-10-runtime-server-settings/tasks.md`                 | archived doc | harmless remainder |
| `openspec/changes/archive/2026-07-10-surface-orphan-layers/tasks.md`                   | archived doc | harmless remainder |
| `openspec/changes/archive/2026-07-11-fix-setconfig-serve-restart/tasks.md`             | archived doc | harmless remainder |

The four archived `tasks.md` are markdown in a frozen archive — they are compiled by nothing and
rendered by tools that tolerate a BOM. They are listed so the count reconciles, **not** as owed
work.

**⚠ THE EFFECT ON EMITTED OUTPUT WAS NOT MEASURED.** This item records a byte, not a symptom. No
build was run, no emitted CSS was diffed, and no rendering fault has been observed or reported. The
`low` rating reflects that: it assumes no effect until measured, and **should be raised if the
measurement shows one**. Stating this explicitly because filing an unmeasured byte at a high
priority would be the same over-claim this repo has twice paid for.

**NOT A SWEEP ARTIFACT — the BOM is old.** It is present in **every** revision of the file:
`3ed7738` (_"Fix/style (#67)"_) and `aa0138a` (2026-07-23, D-128 Phase 2) both carry it. So this is
not one of `P-025`'s PowerShell `Set-Content` injections; it predates that class and arrived with
the file. Recorded because the natural assumption — "the sweep's tooling did this" — is wrong and
would send someone auditing the wrong commits.

**Acceptance:**

- The emitted CSS for `Modal.css.ts` is diffed with and without the BOM, and the result is recorded
  in this item — including "no difference" if that is the answer.
- The BOM is removed in a change that carries that measurement, with the Designer's own gate green.
- If the diff is non-empty, the item is re-rated and the visual effect is checked in the app before
  the change lands.

**DELIBERATELY NOT STRIPPED WHEN FILED.** A byte change to a `.css.ts` can reach emitted CSS, and a
measurement session must not make a product change it cannot gate. Stripping it here would be a
drive-by edit to shipped source inside a docs-only commit — exactly the kind of unmeasured change
that produces the next entry in this file.

**Env:** Designer, build. Source: the repo-wide BOM sweep recorded by the `DEBT.md` sweep's closing
session and left unfiled.

## [x] B-133 — the editor backdrop control writes to a field nobody renders, so changing it does nothing ⟨priority: high⟩ — fixed in `openspec/changes/archive/2026-08-11-designer-project-package/` (same session; a B-129 rename ripple)

**Repro:**

1. Create a project (this lands you inside `comp1` — every new project does).
2. Change the editor backdrop colour on the canvas header.

**Expected:** the authoring canvas shows the chosen colour.
**Actual:** nothing changes; the canvas stays as it was.
**Env:** Designer canvas, any project. Reported by the owner 2026-08-11.

**Mechanism — a stale STRING in a routing table.** `updateScene`
(`renderer/state/slices/document.ts`) decides whether a patch lands on the ACTIVE COMPOSITION or on
the scene ROOT by testing the key against a `docKeys` set of string literals. [[B-129]] renamed
`background` → `editorBackdrop` across the schema, the renderer, the runtime and both exporters —
and this literal stayed behind as `'background'`. So `editorBackdrop` was not recognised as a doc
key, fell through to the ROOT patch, and was written to `scene.editorBackdrop`; meanwhile the canvas
renders `editSceneOf`, which reads the ACTIVE COMPOSITION's `editorBackdrop`. **Written to one
place, read from another.**

⚠ **This also CORRECTS a conclusion recorded during B-129.** That change's `tasks.md` §5.4(a) said
the author never sees the backdrop because the D-071 pasteboard pins
`.cg-stage { background-color: #3d4253 !important }`. That is not the cause: in the pasteboard branch
neither `background-color` nor `background-image` carries `!important`, and the runtime sets the
`background` SHORTHAND inline — which beats both. The CSS was never the obstacle; the value simply
never arrived.

**Regression test:** `apps/designer/tests/editor-backdrop-routing.test.ts` — asserts the patch lands
on the active composition and that `editSceneOf` (what the canvas is handed) sees it. The fix also
adds a `satisfies` constraint so the next rename of a doc field is a BUILD ERROR at this table
rather than a control that quietly stops working.

## [x] B-134 — the editor backdrop paints in the Preview modal, which is a preview of AIR ⟨priority: medium⟩ — fixed in `openspec/changes/archive/2026-08-11-designer-project-package/` (same session)

**Repro:**

1. Set an editor backdrop colour.
2. Open the Preview modal.

**Expected:** the preview shows what air shows — no backdrop ([[B-129]]: the backdrop is an EDITOR
affordance that never reaches air).
**Actual:** the backdrop paints in the preview, so the preview disagrees with the export.
**Env:** Designer Preview modal. Reported by the owner 2026-08-11, immediately after [[B-133]].

**Mechanism.** B-129 gated the backdrop on `mode === 'author'`, and the Preview modal boots in
`'author'` **deliberately** — it cannot show real live video either, so a Live Source must still
paint its SMPTE bars there (D-137 §9). One flag was carrying two different questions, and the modal
is the surface where their answers differ.

**Fix.** A SECOND axis, `paintEditorBackdrop`, rather than a third `RenderMode`: the modal needs
`'author'` and "no backdrop" **simultaneously**, which no single enum value can express. Threaded on
`BuildCtx` for the same reason `mode` is — a nested composition inherits it by construction, so a
composition three levels down cannot paint a backdrop the surface above it suppressed.

**Regression test:** `packages/template-runtime/tests/editor-backdrop-surface.test.ts` — canvas
paints, preview does not, output never does, and the axis defaults to ON so no existing caller
changes meaning.

## [x] B-136 — video is NEVER visible in PVW, though CasparCG, the HTML export and the Designer preview all render it ⟨priority: high — PVW is the operator's pre-air check⟩

> **✅ FIXED — and the mechanism is now OBSERVED, not inferred.**
> `openspec/changes/archive/2026-08-11-video-plays-in-preview-and-pvw`. `apps/runtime/index.html` gained
> `media-src 'self' data:`; no other directive was touched.
>
> **The runtime confirmation this item asked for was obtained — programmatically, not by hand.**
> A real-Chromium E2E (`apps/runtime/tests/e2e/pvw-video.spec.ts`) put a `data:video/webm` on the
> PVW surface and recorded Chromium's own refusal, verbatim:
>
> > Loading media from `'data:video/webm;base64,…'` violates the following Content Security Policy
> > directive: `"default-src 'self'"`. **Note that 'media-src' was not explicitly set, so
> > 'default-src' is used as a fallback.** The action has been blocked.
>
> That is the exact line the item predicted DevTools would show. **Present ⇒ proved**, by this
> item's own stated test. Pre-fix the `<video>` never left `readyState 0`; post-fix it decodes and
> no violation is raised. The FINAL spec was re-run against a build with the directive removed, to
> confirm it still fails there.
>
> **The `blob:` scheme was deliberately NOT admitted**, though the Designer's policy carries it:
> nothing in `apps/runtime` creates an object URL (no `createObjectURL`, no `blob:` anywhere in
> `apps/runtime/src`), and the exporter inlines video as `data:`. Narrowest policy that covers the
> real need; the reasoning sits in a comment beside the directive.
>
> **The availability rider is CLOSED, and it gates [[D-150]]'s archive: a video asset DOES survive
> a `.cgproj` save → reopen.** Established by test, not by claim —
> `apps/designer/tests/project-package-restart.test.ts` now reopens a package into a workspace
> holding NONE of the bytes and asserts the video is still listed, still `kind: 'video'`, under a
> STABLE `assetId` (so a placed element still resolves), with byte-identical content and its D-128
> `provenance` intact. The existing restart cases covered images and fonts only, which is why the
> gap could sit open. **D-150 is therefore cleared as a cause of this bug on both axes** — it
> changed neither resolution (established from diffs when filed) nor availability (established
> here).
>
> The latent trap the rider pointed at is real and is filed separately as [[B-138]] — `preview.ts`'s
> unresolved-asset branch has an `IMG` leg only, so a missing VIDEO is silently invisible. It is not
> fixed here; see that item.
>
> **Linux `gate:e2e` DISCHARGED** — completed, green, `e2e` job actually RAN (not P-029-skipped), on
> the commit that carries the change (`f3812408`):
> https://github.com/yasermostafaee/cg/actions/runs/31537842955

**Repro:**

1. Import a video into a project and place it on a scene.
2. Export / import the template into CG Control (the Runtime app) and put the row into REHEARSE.
3. Look at the PVW (PREVIEW) panel. Press PLAY.

**Expected:** PVW shows the video, because PVW's whole purpose is to show what air will show.
**Actual:** the video is not visible in PVW. Everything else on the scene renders. CG Control's PVW
does not show videos at all.
**Env:** CG Control (Runtime SPA) PVW. Found in live testing by the owner on the `.cgproj` build.

**🔴 THREE SURFACES RENDER IT AND ONE DOES NOT — that asymmetry IS the bug.** The same video plays
correctly in the **CasparCG output**, in the **HTML export**, and in the **Designer's** own preview.
Reported as UNCONDITIONAL: it holds for a small in-scene clip and for a full-frame background video,
and in the scene configurations where [[B-137]] does not occur.

**Why this is not cosmetic.** It does not reach air — but PVW is what an operator trusts BEFORE
taking something to air, and [runtime.md](runtime.md):2059 already states the requirement it
violates: "an operator must **never** be able to believe PVW is showing the real picture". A PVW
that silently omits an element teaches the operator to trust a picture that is not the picture.

**The Designer's PVW and CG Control's PVW are TWO separate implementations, not one shared surface**
— established from code, and the reason this is filed as ONE bug against the Runtime:

|           | Designer                                                                                                       | CG Control (Runtime)                                                                     |
| --------- | -------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Surface   | canvas iframe + Preview modal (`CanvasArea.tsx:940`, `PreviewModal.tsx:402`)                                   | PVW panel (`PreviewPanel.tsx:144` → `RehearsalStage.tsx:446` → `RehearsalFrame.tsx:232`) |
| Document  | generated at runtime by `apps/designer/src/platform/preview.ts`, importing the live ESM `@cg/template-runtime` | the **already-exported single-file page**, replayed verbatim from `LibraryStore.html()`  |
| Video src | `blob:` object URLs (`assetUrlCache.ts:41`)                                                                    | a base64 `data:video/webm` URI inlined by `@cg/single-file-export`                       |

The only shared layer is `@cg/template-runtime`'s scene builder. `frameEnvironment.ts:30-47` states
outright that the Runtime SPA deliberately does not depend on it. **The Designer's preview is a
different asset path under a different CSP, and it works — so the fix belongs to the Runtime.**

**Mechanism — strongly supported by code, needs one runtime confirmation.** `apps/runtime/index.html:8`
declares a CSP with `img-src 'self' data: blob:` and `font-src 'self' data:` but **no `media-src`**,
so media falls back to `default-src 'self'` and a `data:` video is refused. `apps/designer/index.html:8`
**does** carry `media-src 'self' blob: data:`. PVW's frame is an `<iframe srcDoc>`
(`RehearsalFrame.tsx:232`), and a `srcdoc` document **inherits its embedder's CSP** — the exported
page declares its own permissive `media-src data:` (`exporter-single-file.ts:409`), but an inherited
policy is enforced IN ADDITION and the intersection wins. This predicts the reported asymmetry
exactly, including why only video fails: images, fonts and inline scripts all survive the
intersection because the Runtime CSP admits them, and **media is the only class it omits**.

The repo already knows this failure mode. `openspec/changes/archive/2026-07-27-video-import-element/design.md:265-269`
records it verbatim for the Designer: "the app CSP had no `media-src`, so `default-src 'self'`
blocked every `blob:` `<video>` — stored WebMs were byte-perfect but undecodable… srcdoc documents
INHERIT the embedding page's CSP".

**⚠️ NOT A REGRESSION — established from git, not from a build.** `git log -S"media-src" -- apps/runtime/index.html`
returns **zero commits**: that directive has never existed in the Runtime page, across all 8 commits
that file has ever had. The same pickaxe on the Designer returns `aa0138a` (D-128 Phase 2), i.e. the
Designer gained the directive at the exact moment it first needed to play video. **The Runtime was
never given the equivalent when D-128 Phase 5 taught the exporter to inline video**, so this is an
ORIGINAL GAP, not something recent work broke — there was never a working state to regress from.

**The two named suspects were diffed and both CLEAR — established from git, no build and no
worktree.** ⚠ **First, a correction to the premise:** `94be0efb` is NOT "the head prior to SESSION
D" — it **is** one of that run's own commits, the B-129 fix (`fix(schema,runtime,export): B-129 —
the canvas backdrop is an EDITOR fact…`, 2026-08-11 13:59). The true prior head is **`bd9dc57`**
(2026-08-11 14:24, docs + one comment). The window below is therefore `94be0efb..HEAD`, which is the
WIDEST honest window since it contains B-129 itself.

- **D-150 / B-104 (`8cad898`) moved asset resolution into the `.cgproj` package — the PVW asset path
  did NOT change.** That commit touches none of `preview.ts`, `assetUrlCache.ts`, `useAssets.ts`,
  `CanvasArea.tsx`, `PreviewModal.tsx`, `scene-builder.ts`, `runtime.ts`, `video-driver.ts`,
  `video-poster.ts`, or any `apps/runtime/.../monitors/` file. `AssetStore.ts`'s diff is two hunks,
  both pure additions; every pre-existing method including `bytes()` is byte-identical, and
  `assets.url` does not appear in the diff at all.
- **B-129 / B-133 / B-134 — the render MODE PVW renders through did NOT change.** In `267cf3b`'s
  `preview.ts` diff `mode: 'author'` is a **context line**, unchanged on both surfaces. B-134 added a
  SECOND boolean axis (`paintEditorBackdrop`) read at exactly four sites that do nothing but set a
  background colour. B-133 (`a3ed312`) is confined to a string table in `document.ts`.
- **Last commit to touch the PVW render path:** `267cf3b` (2026-08-11 15:46, B-134) for the preview
  host / scene builder / runtime boot; the Runtime's own PVW monitor files were last changed
  behaviourally at `f075570` (2026-07-31). The video element renderer itself last changed at
  `7379dad` (2026-07-25) and `VideoDriver` at `404558b` (2026-07-25) — all before this build.

**⚠️ ONE RIDER — the single way D-150 could still be causal WITHOUT showing in a diff.** It did not
change asset RESOLUTION, but it did change asset **AVAILABILITY** (`adoptFromPackage` replaces the
asset index wholesale), and diffs cannot say whether the video asset survives a `.cgproj`
save → reopen. That matters because of a **latent trap in unchanged code**: `preview.ts:414-448`'s
unresolved branch has an `IMG` leg **only**, so an unresolved VIDEO assetId yields a `<video>` with
no `src`, **no placeholder, no `data-cg-missing` marker and no console line** — silently invisible,
which is exactly the reported symptom. That code dates to `cb5a3ad` (2026-07-26) and is unchanged.
**One-glance runtime check: does the Project Assets panel still list the video after reopening the
`.cgproj`?** If NO, D-150 is implicated via availability rather than resolution, and the silence is
the missing VIDEO leg. Worth fixing regardless of this bug's outcome.

**⚠️ WHICH SURFACE "PVW" NAMES is worth pinning with the owner.** The literal `PREVIEW (PVW)` panel
is the **Runtime's**; the Designer's modal is titled `Preview · WxH`, not PVW. This item is filed
against the Runtime PVW on that reading, which also matches "CG Control's PVW does not show videos
at all". If the owner meant the Designer modal, the CSP mechanism does not apply (the Designer's CSP
already admits media) and the availability rider above becomes the leading candidate instead.

**A perception confound to rule out first, since it landed in the same build.** After `267cf3b`
(B-134) the Preview modal no longer paints the scene's backdrop colour — a checkerboard now sits
where a colour used to. That CANNOT make a video invisible, but "the video is not visible" and "the
area behind the video looks different now" are easy to conflate in a live test.

**Four candidates checked and dispositioned before filing** (none covers this):

- **[[B-127]] — RULED OUT.** A test-flake item about one E2E spec on the **Designer editor canvas**,
  a third surface again. That spec asserts `paused === true` — it pins an at-rest poster, never
  playback. The "canvas-blank class" its fixture probes is a CLOSED root cause (the VP8 alpha-plane
  keyframe misalignment, fixed by the poster ladder + GOP pinning — `video-poster.ts:9-13`).
- **[[B-102]] — OVERLAPS AS A CLASS, DOES NOT SHARE THE SURFACE.** It is the standing example of a
  preview/air parity break, so cite it — but its direction is INVERTED and its element kind differs:
  B-102 is _Designer preview good / CasparCG hardware bad_ on **images**; this is _CasparCG + HTML
  export good / Runtime PVW bad_ on **video**. B-102's failing surface is this bug's working one.
- **`preview-blank-until-play` (the watch item inside [[B-095]], [bugs.md](bugs.md):722) — RULED
  OUT.** It is a gate-contention flake watch about `cg-pending` never clearing, which blanks the
  WHOLE stage, all element kinds, at preview boot. Here the rest of the scene renders.
- **The PVW-white reproduction at `DEBT.md:1190` — SAME SURFACE, but NOT a re-open.** It did measure
  this surface: `.cg-stage` reading `rgba(0,0,0,0)` inside the PVW rehearsal frame
  (`RehearsalFrame.tsx:53-56`). But the defect it closed was an **opaque canvas that occluded
  EVERYTHING** — `DEBT.md:1171`: "the composite was correct and invisible". Here the rest of the
  scene is visible and only the video is missing, so the white-canvas mode has not returned. Its fix
  (`color-scheme: light`) governs canvas opacity and says nothing about `<video>`. Recorded
  explicitly so nobody closes this as "that white thing again".

**⚠️ FILING HAZARD — do not close this as by-design.** There IS a recorded decision that something
shows nothing in PVW: `openspec/changes/live-source-multibox/design.md:2029` — "v1 shows an EMPTY,
TRANSPARENT region in PVW". That covers **Live Source** (SDI/NDI) ONLY. This bug is D-128 **file
video**, which [designer.md](designer.md):3619 draws the line on explicitly. Discriminator: the HTML
export also renders through `mode: 'output'` and paints zero pixels for a Live Source, so the fact
that the HTML export SHOWS this element proves it is a real `video` element.

**Ruled out as mechanisms, so nobody re-checks them:** PVW renders **LIVE DOM, not a snapshot** —
zero hits for `toDataURL` / `html-to-image` / `drawImage` / `captureStream` in `apps/runtime/src`;
a real `<video>` is genuinely in that DOM. Render mode is not it either: `buildVideo`
(`scene-builder.ts:1209-1224`) has **no mode check at all** — no skip, no poster-only, no hide — and
`withoutEditorBackdrop` strips only the backdrop field. Nor is it CSS: the frame is
`background: transparent` with per-frame z-index from real layer order, none of it video-specific.

**Fix size: ~1 line + tests.** Add `media-src 'self' data: blob:;` to `apps/runtime/index.html:8`,
mirroring the Designer. **Why it was never caught:** `apps/runtime` has no test touching a real
`video` element — its only "video" is `type: 'video-placeholder'` (`template-delivery.test.ts:471`)
— and every CSP assertion tests the ARTIFACT's own CSP, never the embedding page's. The regression
test must assert the embedder's CSP contains `media-src` with `data:`, plus a PVW E2E.

**⚠️ NEEDS OWNER CONFIRMATION AT THE MACHINE — one minute, and it settles the mechanism.** Put a
video template into REHEARSE, open DevTools, and look for:
`Refused to load media from 'data:video/webm;base64,…' because it violates the following Content
Security Policy directive: "default-src 'self'"`. **Present ⇒ proved. Absent ⇒ the CSP mechanism is
wrong** and the next candidate is whether the `.vcg` packaged the video bytes at all (grep the
retained page for `data:video/` — though its absence would also break CasparCG, which the report
argues against). CSP inheritance into `srcdoc` is browser behaviour that cannot be executed from a
code read; the repo RELIES on it and documents it, but this session could not run it.

**Regression test:** an assertion that `apps/runtime/index.html`'s CSP admits `data:` media, plus a
PVW E2E mirroring `apps/designer/tests/e2e/video-import.spec.ts`.

## [x] B-137 — video stays PAUSED in the Designer preview after a scene rebuild, and reopening the preview is the only cure ⟨priority: high — the preview is the authoring feedback loop⟩

> **✅ FIXED — and the code-derived mechanism is now OBSERVED.**
> `openspec/changes/archive/2026-08-11-video-plays-in-preview-and-pvw`. Three changes, all in the fix shape this item
> specified: the video handle re-resolves its node by `data-cg-element-id` when the captured one
> reports `isConnected === false` (`runtime.ts`, host-agnostic, reusing `recover()`'s existing
> re-pointing precedent); the Lottie map a preview is handed is SCENE-SCOPED (`getForScene`),
> killing the stickiness at source; and a rejected `play()` is now reported once per element.
>
> **The mechanism reproduced exactly as diagnosed, on the first attempt.** In
> `apps/designer/tests/e2e/video-preview-rebuild.spec.ts`, pre-fix: the video plays and advances,
> then after the owner's own gesture (a ticker's `cycle seam` in the modal's session timing
> controls) it sits at `paused === true`, frozen at the IDENTICAL `currentTime`, on the ATTACHED
> node. Two independent code investigations had converged on this mechanism without ever running it;
> it is now run.
>
> ⚠️ **One correction to the reproduction recipe, worth carrying:** a rebuild returns the preview to
> its pending (blank, armed) state, because the modal is a BROADCAST surface that shows nothing
> until play. So a video sitting paused AT THAT INSTANT is correct, not the bug. **The defect is
> what happens on the NEXT play** — every other element starts and the video does not, which is
> precisely the owner's "it plays again only after CLOSING the preview". The regression test asserts
> after a second play for exactly this reason.
>
> **Linux `gate:e2e` DISCHARGED** — completed, green, `e2e` job actually RAN (not P-029-skipped), on
> the commit that carries the change (`f3812408`):
> https://github.com/yasermostafaee/cg/actions/runs/31537842955

### 🔴 THE OPEN QUESTION IS CLOSED — reading (A) and reading (B) are BOTH DISSOLVED

**The trigger is what forces a REBUILD.** Neither "any ANIMATING element" (A) nor "only a
timeline/lifecycle DRIVER" (B) survives, and the third answer code review proposed is confirmed.

**The evidence is experiment 2, and it is now a permanent test** — `EXPERIMENT 2` in
`video-preview-rebuild.spec.ts`. A video **ALONE** on the scene: no ticker, no Lottie, no animated
companion of ANY kind. It plays and advances; a preview TIMING knob then rebuilds the scene; on the
next play it is frozen. Pre-fix that test fails on exactly that assertion, post-fix it passes.
**With no animating companion anywhere on the scene, the companion cannot have been the variable.**

Every ticker-specific and Lottie-specific detail in the original report is therefore a red herring
about the TRIGGER — they force rebuilds, which is all they ever contributed. (The Lottie remains
special in one respect, and only one: it is what made the freeze STICKY, via the module-level cache.
That is a separate half of the bug and it is fixed separately.)

⚠️ **The two hypotheses the filing session refuted STAY REFUTED — do not re-run them.** Autoplay
policy is not the cause (it is why the failure was SILENT, which the new logging addresses), and a
stepped/deterministic frame driver does not exist in this engine. Nothing found here re-opens
either. Experiments 1, 3 and 4 in the list at the end are now MOOT: 3 was the decider and experiment
2 settled the same question more directly, without needing a GIF or a second video.

**Repro** (as reported by the owner):

1. Put a video and a ticker on the scene. Open the preview.
2. Toggle the ticker's `infinite` or `cycle seam` checkbox. **→ the video pauses.**
3. It plays again only after CLOSING the preview and opening it anew.

And the sticky variant:

1. Put a video on the scene. Add a Lottie element beside it. Open the preview. **→ the video shows
   paused.**
2. REMOVE the Lottie. **→ the video is STILL paused.** The state does not come back on its own.

**Expected:** the video keeps playing across an edit, as it does before the edit.
**Actual:** it pauses, and in the Lottie case the pause is sticky — undoing the change that caused
it does not undo it.
**Env:** Designer preview. **Preview-only — the CasparCG output is CORRECT in both cases.** Found in
live testing by the owner on the `.cgproj` build.

**SCOPE — a full-frame background video has NO immunity.** Video is also used as the background of
an ENTIRE template, full frame, and the same pausing occurs there. This is NOT a lower-third /
ticker-backdrop defect and must not be worded as one. Confirmed from code: there is no
background/full-frame video concept in the schema — a background is a real full-frame element — so
every video goes through the same `buildVideo`, the same pooling and the same driver binding. A
full-frame clip fails identically, and more visibly, because it is the whole frame.

**KNOWN GOOD, and the exact limit of what it proves.** Video alone, or beside only shapes and
live-source elements, plays correctly in the preview, the CasparCG output and the HTML export (video
there is `loop` on, `driven hold = no`). ⚠ **But a "live source" in the Designer today is only a
STATIC IMAGE PLACEHOLDER** — `buildLiveSource` (`scene-builder.ts:1426-1442`) paints SMPTE bars in
author mode and nothing in output mode; real live playback has never been tested. So it is a static
element and proves nothing about motion.

**🔴 OPEN QUESTION — the evidence does not separate two readings, and this is filed UNRESOLVED.**
Every known-good companion is STATIC and every known-bad companion is TIME-DRIVEN, so the
observations are equally consistent with:

- **(A) any ANIMATING element breaks it**, or
- **(B) only a timeline/lifecycle DRIVER breaks it.**

Do not resolve this by picking a reading. **Code review proposes a third answer that would dissolve
both** — see the mechanism below: what matters may be neither animation nor driving, but simply
**what forces a scene rebuild**. Experiment 3 in the list at the end is the one that decides it.

**Mechanism — strongly supported by code, and it is NOT either hypothesis the session started with.**
The preview iframe transplants the OLD `<video>` DOM node back over the freshly built one after
every in-iframe rebuild, but nothing re-points the newly built `VideoDriver` at it. The driver ends
up commanding a detached, src-less orphan; the node the operator can SEE is the one the previous
driver explicitly paused during teardown, and no code path ever plays it again.

1. An edit posts a rebuild into the already-open preview → `applyScene` (`preview.ts:531-599`).
2. `preview.ts:552` `harvestVideos()` stores the live `<video>` into `videoPool`; `:553`
   `runtime.remove()` tears the runtime down, which reaches `video-driver.ts:292-308` →
   **`this.handle.pause()`**. The pooled node is now explicitly paused.
3. `createRuntime` builds a FRESH `<video>` and `runtime.ts:999` — `let media = v.container` — closes
   over it. Only `recover()` (`:1042`) ever re-points that variable, and only on a terminal
   `media.error`.
4. `preview.ts:401` `fresh.replaceWith(pooled)` — the DOM now shows the pooled, PAUSED node while the
   driver holds the fresh one, now detached. Worse, the src walk at `:414` uses
   `document.querySelectorAll`, so the detached node **never receives a `src` at all**.
5. Play calls `handle.play()` on that orphan; the rejection is swallowed at `runtime.ts:1002-1007`.
   No console trace, no evidence.

**Why the stickiness.** `lottieAssetCache.getAll()` (`lottieAssetCache.ts:29-33`) returns the whole
MODULE-LEVEL cache, never scene-scoped. Deleting the Lottie ELEMENT does not evict the parsed
ASSET — only `clearAll()` on project change does (`:89-92`) — so the "are there Lottie assets?"
test at `preview.ts:884` stays true and keeps forcing rebuilds for the rest of the session. **The
stickiness lives in module state, not in the engine**, which is why removing the element cannot undo
it and why reopening the preview can: a fresh document starts with an empty `videoPool`, so the
transplant branch is not taken.

**Both hypotheses this session was asked to test are REFUTED — recorded so they are not re-run:**

- **Autoplay policy: refuted as the CAUSE.** The element is created `muted = true`
  (`scene-builder.ts:1216`) with `playsinline`, no `autoplay` attribute and no `loop` attribute, and
  the rebuild path re-asserts `fresh.muted = true` (`runtime.ts:1037-1040`) precisely because an
  unmuted rebuilt element would be blocked. A muted, `playsinline` video in a same-origin `srcdoc`
  iframe is allowed to autoplay without user activation. **But it is exactly why the real failure is
  SILENT:** `play()` rejections are swallowed everywhere (`runtime.ts:1002-1007`,
  `video-driver.ts:75` — documented as intentional).
- **A stepped / deterministic frame driver: refuted — it does not exist.** There is no stepped or
  hold-driver mode in `@cg/template-runtime`, and no code advances a `<video>` by writing
  `currentTime` per frame. `video-driver.ts:10-28` states the inverse architecture outright: a
  `<video>` **advances itself** and the driver only re-anchors it. The one state where a video
  legitimately sits paused and positioned by `currentTime` is `holdBehavior: 'freeze'`, an authored
  per-element property nothing about a ticker or a Lottie can flip. And the driver set is rebuilt
  from scratch on every `createRuntime` — **not latched** — which is a second reason it cannot
  explain the stickiness.
- **The multiple-computation-sites concern was checked and is CLEAN today.** The driving-element set
  is computed in six places (`scene.ts:470-511`, `runtime.ts:269-302`, the build-time collection at
  `runtime.ts:952`/`:1070`, `playout-metadata.ts:44`, `PlayoutSection.tsx:630`,
  `PreviewScopeTiming.tsx:112`). The prior `visible === false` finding appears fixed in both
  predicates — they agree, with the opt-in/opt-out asymmetry spelled identically. **None of it is on
  this bug's path.**

**⚠️ NOT A REGRESSION — established from git, no build and no worktree.** Every file that could
produce this is untouched across `94be0efb..HEAD` (the widest honest window — see [[B-136]] for why
`94be0efb` is not the commit the report assumed): `video-driver.ts`, `ticker-driver.ts` (last
changed **2026-06-26**, roughly seven weeks before this build), `playout-controller.ts`,
`lottie-driver.ts`, `CanvasArea.tsx`, `PreviewModal.tsx`, `PreviewHost.tsx`, and the
`videoPool` / `harvestVideos` / `reconcileVideos` block in `preview.ts` (unchanged since `cb5a3ad`,
2026-07-26). D-150 / B-104 touches no preview file at all; B-133's only edit is a routing string
table; B-134's only edit is a background-colour gate. **The structure that produces this dates to
`c41bba8` (2026-07-23) and `cb5a3ad` (2026-07-26)** — it predates the `.cgproj` build the owner
found it on. The build is where it was NOTICED, not where it was introduced.

**Corroboration worth recording: two independent code investigations converged on the same
mechanism**, from different starting points (one hypothesis-testing the preview, one reading diffs
for a regression verdict), and neither was looking for the other's answer. That is why the mechanism
below is stated with confidence despite no live observation — but it is still CODE-DERIVED, and the
experiments at the end are what would make it OBSERVED.

**Related, not duplicates.** [[B-091]] (`[x]`, merged) is the nearest mechanism precedent: the
preview's `lottie-assets` handler did a full `applyScene` rebuild mid-playback with no `!playing`
guard. Its fix covered the `lottie-assets` TRIGGER only; the edit-driven triggers here are a
different entry point, and the "removing the Lottie does not restore it" stickiness is new
information present in no existing item. [[B-027]] establishes that "any edit ⇒ full runtime
rebuild" is a known standing cost; this is the first item to report that rebuild destroying media
playback state.

**Do these two bugs share a root? NO.** [[B-136]] is a Content-Security-Policy gap in a different
application (`apps/runtime`), on a different asset scheme (`data:` vs `blob:`), on a surface that
does not run this code at all — `videoPool` / `harvestVideos` / `reconcileVideos` exist ONLY in
`apps/designer/src/platform/preview.ts`. They share a subsystem (video) and a symptom class ("video
missing where it should be"), and nothing else. Fixing either does not touch the other.

**Fix size: ~20 lines in one engine file + tests.** At `runtime.ts:999`, replace the captured
`let media = v.container` with a resolver that re-queries the live node by
`data-cg-element-id` when `media.isConnected === false` — the variable is already mutable, and
`recover()` already does exactly this re-pointing on a different trigger. Host-agnostic, so it also
covers any future harness that reparents nodes. Two cheap adjacent improvements worth doing in the
same change: scope the posted Lottie map to the scene's own Lottie ids (killing the stickiness at
source), and stop swallowing the `play()` rejection blind — logging it once per element would have
surfaced this in minutes.

**⚠️ Would `live-source-multibox` phases 5–6 make this WORSE? NO — answered explicitly.** A real live
element would NOT join the timeline driver set and would NOT be ticked by the `<video>` path. A Live
Source is a `<div>` hole by construction (`scene-builder.ts:1426-1442`), never a media element;
CasparCG composites the real picture on a LOWER channel layer, so nothing enters the DOM to be
pooled. Phases 5–6 are entirely bridge-side (`caspar-runtime.ts`, `command-builder.ts`) and mention
neither `drivesHold` nor `VideoDriver`. The Designer preview will still show SMPTE bars after phase
6 — `preview.ts:559-568` says so. **A fix here does not collide with phases 5–6**: no shared file,
no shared predicate.

### ⚠️ READY-TO-RUN EXPERIMENTS — for the owner, at the machine, in minutes

These are what the code cannot settle. Run them in order; each says what its outcome means.

1. **Does a plain SHAPE rebuild the preview, and does the video survive it?** With a video playing in
   the preview, add and then remove a plain rectangle. **Video keeps playing ⇒ a shape edit does not
   reach the rebuild path**, and rebuild-on-any-edit is not the trigger — narrowing which edits
   matter. **Video pauses ⇒ the trigger is far broader than the report suggests**, and the item's
   priority should rise.
2. **The decisive one — change a preview TIMING knob with NO ticker and NO Lottie on the scene.**
   Video alone; open the preview; change any knob in the preview's own timing panel (hold ms, mode,
   scope dwell). **Video freezes ⇒ the mechanism above is confirmed**, and everything
   ticker-specific and Lottie-specific in the report is a red herring — the trigger is simply "what
   forces a rebuild". **Video keeps playing ⇒ the mechanism is incomplete** and something
   ticker/Lottie-specific is really in play.
3. **Separate "any animating element" from "timeline driver" — the open question above.** Add an
   element that ANIMATES but does NOT drive the timeline. **All three are authorable today**, so
   there is no excuse to skip this: a keyframe-animated shape, an **animated GIF** (`gif` is an
   accepted image import — `asset-types.ts:26-27`), or a **second video**. Code review PREDICTS the
   GIF and the animated shape will NOT reproduce the freeze (they force no rebuild), while a second
   video WILL (it is pooled identically). **That predicted split kills reading (A) and reading (B)
   together** and confirms the third answer. **If instead the GIF DOES freeze it, both the mechanism
   above and reading (B) are wrong**, and reading (A) survives.
4. **See the orphan directly.** With the freeze showing, in the preview iframe's console:
   `document.querySelectorAll('video[data-cg-element-id]')`. **Two nodes, one detached with no
   `src` ⇒ the transplant mechanism is visible in the DOM**, which is proof rather than inference.
5. **Settle WHICH checkbox the report means** — this one changes the diagnosis if it goes the other
   way. Code review assumes the `infinite` / `cycle seam` controls are the **preview modal's own**
   per-ticker session controls (`PreviewTimingControls.tsx:296-317`), not the Inspector's. That
   matters because the modal renders a SNAPSHOT of the scene, so an INSPECTOR edit cannot reach an
   already-open modal at all. **If the owner is certain the toggle was in the Inspector, a second,
   undiagnosed mechanism is in play** and this item needs re-opening at the diagnosis level.

**Regression test (once the mechanism is confirmed):** a Preview-**modal** E2E — play, post a scene
rebuild, play again, assert the VISIBLE `video[data-cg-element-id]` has `paused === false` and an
advancing `currentTime`. The existing coverage misses exactly this: `video-import.spec.ts:229-259`
pins the transplant, but against the **canvas** iframe, which never plays, and it asserts node
identity and `currentTime` — never `!paused` after a rebuild.

## [x] B-138 — an unresolved VIDEO asset in the preview is SILENTLY invisible: no placeholder, no marker, no console line ⟨priority: medium — it makes a whole class of asset failure undiagnosable⟩ — `openspec/changes/archive/2026-10-21-designer-fix-02/`

— owner decision 2026-10-14 (DESIGNER-DECISIONS Q3): **(a)** — a video whose file is missing shows the image "missing" picture as its still frame.
— **Closed in code (DESIGNER-FIX-02, FAST lane):** the unresolved leg of `applyAssetUrls` is no
longer image-only — a `<video>` gets `MISSING_IMG` as its `poster` and the `data-cg-missing` marker,
and drops the poster when its URL arrives. Tests: `preview-video-missing.test.ts` (the generated
source), e2e `video-missing-still.spec.ts` — measured in Chromium: the pixels in the video's box
are the picture's fill `#2a2f45`; with the fix ablated the spec fails (no poster).

**Repro (constructed — this is a latent trap, not a reported field failure):**

1. Place a video element on a scene.
2. Put the preview in a state where that `assetId` does not resolve to a URL — the asset is missing,
   or simply not yet primed at the moment the preview walks the tree.
3. Look at the preview, and at the console.

**Expected:** the same treatment an unresolved IMAGE gets — a visible placeholder and a
`data-cg-missing` marker — or, failing that, SOME evidence that an asset did not resolve.
**Actual:** a `<video>` with no `src`. Nothing is painted, nothing is marked, nothing is logged. The
element is indistinguishable from one that was never placed.

**Mechanism — exact, and confined to one branch.** In `apps/designer/src/platform/preview.ts`, the
asset walk in `applyAssetUrls()` ends:

```js
} else if (tag === 'IMG' && node.getAttribute('data-cg-missing') !== '1') {
  node.src = MISSING_IMG;
  node.setAttribute('data-cg-missing', '1');
}
```

The unresolved leg tests `tag === 'IMG'`. The walk itself admits BOTH kinds a few lines above
(`if (tag !== 'IMG' && tag !== 'VIDEO') return;`), so a VIDEO reaches this branch and falls straight
out of it. The resolved leg handles VIDEO properly; only the UNRESOLVED leg is image-only. Dates to
`cb5a3ad` (2026-07-26) and is unchanged since.

**Why it is worth its own item.** It is a DIAGNOSABILITY defect, and its cost is paid by other bugs:
"the video is not visible" is exactly what [[B-136]] reported, and this branch is the reason such a
report cannot be told apart from a CSP refusal, a missing asset, or a packaging failure without
attaching a debugger. [[B-136]] named it as the leading alternative candidate precisely because it
produces an identical symptom through a completely different cause.

**⚠️ It is NOT what caused [[B-136]], and that is now settled rather than assumed.** B-136's
mechanism was proved directly (Chromium's own CSP refusal, captured verbatim), and the availability
question that would have implicated this path — does a video survive a `.cgproj` reopen? — was
answered YES by test. So this is a trap that has not yet sprung, filed before it does.

**Why it was NOT fixed in the session that found it** (session I, which fixed B-136 and B-137), even
though a fix was authorised if it stayed confined. It did not meet the bar, on two counts:

- **It needs a product decision that is the owner's, not the implementer's:** what should a missing
  VIDEO actually SHOW? `MISSING_IMG` is an image data URI and cannot be a `<video>`'s `src`. The
  options — a poster frame, a CSS background, an overlaid box, or marker-and-log only with no visual
  at all — are a design call. Shipping marker-and-log alone would half-close the item and make the
  remaining half harder to see.
- **Its test cannot be a unit test.** This code lives inside the generated `<script>` string that
  `#buildHtml` emits, so covering it honestly means another Designer E2E — more than "confined to
  that one branch, with its own test".

**Fix shape when taken:** decide the visual treatment, then extend the unresolved leg to VIDEO —
setting `data-cg-missing="1"` and logging once per element (the once-per-element discipline [[B-137]]
established for `play()` rejections applies here for the same reason: this walk re-runs on DOM
mutations). An E2E asserting the marker appears on a video whose assetId resolves to nothing.

**Related:** [[B-136]] (the identical symptom from a different cause, and the item that surfaced
this), [[B-137]] (the once-per-element logging precedent).

## [x] B-147 — three schema spellings of "make the text fit" and the runtime implements NONE; the Designer ships an `autoSqueeze` control that writes a field nothing reads ⟨priority: high — it is a control that silently does nothing, and the failure lands on air with the next long name⟩ · archived 2026-10-21 (`openspec/changes/archive/2026-10-21-designer-fix-02/`, `openspec/changes/archive/2026-10-21-add-text-fit/`)

— owner decision 2026-10-14 (DESIGNER-DECISIONS Q8): **(a) now** — the toggle shows as unavailable with one short reason (the D-159 pattern); **then real shrink-to-fit** (bundle 4) as soon as possible.
— **Interim closed in code (DESIGNER-FIX-02, `openspec/changes/designer-fix-02/`):** the Auto Squeeze
row is a `Tag` reading "not available", titled "Not built yet: on air the text keeps its size and
may overflow its box." — no toggle, no disabled control; a saved `autoSqueeze` is kept. The two
comments that claimed auto-squeeze handles fit (`bindings.ts`, `slices/fields.ts`) now say it is not
built. Test: `auto-squeeze-unavailable.dom.test.ts` (the absence pinned). **Still open:** real
shrink-to-fit — `TEXT-FIT-01`.
— **Built (`TEXT-FIT-01`, 2026-10-15, `openspec/changes/add-text-fit/`):** one spelling, `fitMode:
'shrink-to-fit'`, with a REGISTERED migration (`migrateTextFit`) that rewrites `autoSqueeze` and
`overflow: 'shrink'` on every load and leaves a text that asked for none of it untouched; real
shrink-to-fit on the page, measured on the shaped, laid-out run, down to half size, then clip or
ellipsis, re-fitted with no jump frame; the Inspector's `Shrink to Fit` control is back
(`ba494463`, `c6df4c2f`, `9e83ffe6`, `851a0bad`). Measured on CasparCG 2.5.0: a long Persian name that
spilled 320 px past its 900 px box now fits at 47 px. `auto-squeeze-unavailable.dom.test.ts` became
`text-fit-inspector.dom.test.ts`. `[x]` at archive.

**What:** the schema offers **three** ways to say "shrink the text so it fits its box". The runtime
honours **none** of them.

| Spelling                                     | Where                                                                            | State                                                                                                                                                                                                                                                                                                                                                                                                        |
| -------------------------------------------- | -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `fitMode: 'shrink-to-fit'`                   | `packages/shared-schema/src/elements.ts:188`                                     | **Not implemented** — the schema's own docstring says so: _"`shrink-to-fit` (font-shrink) is NOT yet implemented — it renders like `fixed` today"_ (`:185-187`)                                                                                                                                                                                                                                              |
| `autoSqueeze: boolean`                       | `elements.ts:205`, documented as _"the runtime shrinks the font to fit the box"_ | 🔴 **The runtime never reads it.** `SEARCH:` `git grep -rn "autoSqueeze" -- packages/` → **one hit: the declaration itself.** The Designer's Inspector WRITES it (`apps/designer/src/renderer/features/inspector/TextStyleSection.tsx:67,120`), and `bindings.ts:130` carries a comment asserting _"the element's own auto-size / auto-squeeze then handles fit"_ — describing behaviour that does not exist |
| `overflow: 'clip' \| 'ellipsis' \| 'shrink'` | `elements.ts:189`                                                                | **Never read.** `SEARCH:` `git grep -rn "\.overflow" -- packages/template-runtime/src` → every hit is a hardcoded `style.overflow = 'hidden'`/`'visible'`; the one `textOverflow = 'ellipsis'` (`scene-builder.ts:1660`) is the Live Source plate's **id label**, an author-mode affordance, not authored text                                                                                               |

Only `fitMode: 'autosize'` is implemented (D-060) — and it does the **opposite** of what is wanted:
it **hugs the content**, growing the box to the text, rather than shrinking the text to the box.

**Repro:** author a text element, set the Inspector's squeeze control to "yes", give it a string
longer than its box. Export or preview.
**Expected:** the font shrinks to fit, as the control says it will.
**Actual:** nothing happens. The text overflows or clips exactly as it did with the control off.
**Env:** Designer + `@cg/template-runtime`, any build. Read from the code at `056ffdd5`.

**Why it is filed at high priority.** Two reasons, and the second is the one that dates it:

1. **A shipped control that writes a field nothing reads is the same class as [[B-146]]** — the
   operator/author is told an action happened and it did not. Here it is worse in one way: the author
   sets it, sees the Designer look correct at the length they typed, and ships.
2. 🔴 **The multi-box arrangement switch makes it load-bearing.** A per-box TITLE must fit a wide
   1-box cell **and** a narrow 4-box cell (`multibox-layout-switch` `design.md` §13.7.4). Without a
   fit rule the first long Persian guest name overflows the narrow cell **on air**.

⚠ **THE RULE THAT FIXES IT MUST MEASURE THE RENDERED BOX, AFTER SHAPING — not the string.** Persian
shaping means glyph advances are not the sum of character advances: contextual forms and ligatures
change the width, so a rule based on character COUNT works for Latin and fails for Persian.
`@cg/text-shaping`'s `truncate()` is exactly that shape — code-unit based, and its own docstring
admits _"Persian text with combining diacritics or ZWNJ-joined compounds may still split at
inconvenient boundaries"_ (`packages/text-shaping/src/truncate.ts:1-10`). It is a **length cap, not a
width fit**, and it cannot answer "does this fit the narrow cell". Measure `scrollWidth` /
`getBoundingClientRect` after layout. **A rule that works for Latin and not for shaped Persian is not
a rule** — it looks fine in the Designer and breaks on air with the next guest's name.

**The three shapes, posed rather than chosen** (`design.md` §13.7.4 recommends (b) first):

- **(a)** a per-arrangement font-size override on the text element — most control, most authoring
- **(b)** a real shrink-to-fit measured after shaping — least authoring, one rule everywhere
- **(c)** both, with (b) the default and (a) the escape

🔴 **And whichever lands, the three spellings must become ONE.** Leaving two unimplemented synonyms
beside a working one is how the next author picks the dead one.

**Acceptance:**

- WHEN a text element is set to shrink to fit and its content is too wide THEN the rendered font
  shrinks until it fits, in the Designer preview AND in the export
- WHEN that text is shaped Persian THEN the fit is decided from the RENDERED box, so ligatures and
  contextual forms are accounted for
- WHEN the schema is read by a new author THEN there is ONE spelling of "make the text fit", not
  three, and no control writes a field the runtime ignores

- **Cross-refs:** [[D-152]] (the arrangement authoring that needs this for per-box titles),
  [[R-057]] (the operator half), [[B-146]] (the same class — a control that silently does nothing),
  [[D-060]] (`fitMode: 'autosize'`, the one that IS implemented).

## [x] B-148 — instancing ONE box composition twice exports TWO declarations with the SAME `elementId` and `sourceId`: the boxes fight over one live layer, and nothing refuses it ⟨priority: high — a template that exports clean and cannot work⟩ — `openspec/changes/archive/2026-10-21-designer-fix-02/`

— **Closed in code (DESIGNER-FIX-02), shape 1 (REFUSE):** in a template without a look group, more
than one rendered plate on one source id is refused at export as `live-source-repeated` (not the
bridge's `live-source-duplicate`), naming every copy — instances by their names, the composition
they copy, and the remedy — and marking each copy on the canvas. Two separate plates on one source
are refused alike. The predicate is `platesSharingASource` (`@cg/shared-schema`, beside the
stamped-scope one); the `look-carrier.test.ts` pin that recorded the hazard as shipped now asserts
the predicate finds the pair. Tests: `repeated-source-preflight.dom.test.ts`,
`plates-sharing-a-source.test.ts`, e2e `live-source.spec.ts` › "B-148 — one source on TWO plates is
refused…". Shape 2 (carry the instance path) stays `multibox-layout-switch` work.

**What:** a multi-box template authored the obvious way — one `box` composition, instanced N times —
produces N Live Source declarations that are **identical in both identity fields**. The bridge keys
plate assignment on `(templateId, plateId)` where `plateId` IS the `sourceId`, so N boxes resolve to
ONE live layer and fight over it. Export raises nothing.

🔴 **The tree ALREADY REFUSES THIS EXACT HAZARD one door along, in these words:**

> _"…every stamp would carry the same source id, so the copies would fight over one live layer."_
> — `apps/designer/src/renderer/state/live-source-preflight.ts`, the `live-source-in-stamped-scope`
> refusal (added for `repeater` / `sequence` stamps)

A stamped scope is refused for it. **A composition instance is not, and produces the same
collision.** One hazard, one reasoning, one refusal — currently applied to one of the two doors.

### MEASURED, not read (2026-08-19, session AX)

`collectLiveSources` over a scene with two root-level instances of one box composition emits:

|            | `elementId` | `sourceId` | `rect`          |
| ---------- | ----------- | ---------- | --------------- |
| instance A | `plate`     | `guest-1`  | `0,0 960×540`   |
| instance B | `plate`     | `guest-1`  | `960,0 960×540` |

**The GEOMETRY is right and the IDENTITY collides.** The cause is one line: `collectLiveSources`
emits `elementId: el.id` / `sourceId: el.routeKey` from the **authored** element, which is shared by
every instance — while `FlatElement.key` (the composition-instance path + element id, _"UNIQUE per
rendered copy, where the element id alone is not"_) is in the same loop, in hand, and unused.

### ⚠ The binding route does NOT rescue it — established, because it decides the wording

`live-source-id` bindings exist and D-025 gives each composition instance its own field namespace, so
in principle one composition instanced N times could carry N different source ids. **It does not
work today.** Re-measured with a `live-source-id` binding on the box composition: both declarations
come back `dynamic: true` and **still carry the same `elementId` and `sourceId`**, and the
declaration block has **no instance path at all** — so nothing downstream can tell the two apart, and
the bridge is handed two records it cannot distinguish.

⇒ **The item is therefore "instancing a box composition is REFUSED, full stop"**, not "refuse the
unbound case only".

### The fix, named but deliberately not taken here

Two shapes, and they are not equivalent:

1. **REFUSE** it in `live-source-preflight.ts`, in the stamped-scope refusal's own family and
   wording — cheap, immediate, and it makes the author's next move obvious (author N box
   compositions, each with its own `routeKey`).
2. **CARRY the instance path** — emit `FlatElement.key` so N instances are N distinct plates. This
   is the better end state and is a **carrier change** (`TemplateInfo.liveSources`), touching the
   bridge's assignment keying and `boxRelativeRect`'s pairing. It is `multibox-layout-switch` work,
   not a bug fix.

⚠ **Refusing first does not foreclose carrying later** — a refusal removed when the carrier grows is
an ordinary widening. Shipping the carrier change under a bug number is what would foreclose review.

**Acceptance:**

- WHEN a scene has two root-level instances of one composition containing a Live Source plate THEN
  export is refused with a named error, in the same family and wording discipline as
  `live-source-in-stamped-scope`
- WHEN the refusal fires THEN it names both instances and says what to do instead — author one
  composition per box, each with its own source id
- WHEN a template has one instance of a box composition THEN nothing is refused
- WHEN two DIFFERENT compositions each hold a plate with a distinct `routeKey` THEN nothing is
  refused, because that is the correct authoring shape

- **Cross-refs:** [[D-153]] (the surface's legibility gap, filed the same session — that one is a
  missing EXPLANATION, this is a missing REFUSAL, which is why they are two items), [[D-152]] /
  [[R-057]] (the arrangement feature this arises in), [[D-137]] (the Live Source element and its
  `routeKey`), [[C-015]] (the `(templateId, plateId)` assignment keying this collides on), and the
  `live-source-in-stamped-scope` refusal whose reasoning it shares.

## [x] B-149 — the arrangement mask punched every hole at the CELL'S POSITION and the AUTHORED SIZE, opening the live layer where no box exists ⟨priority: high — on-air crosstalk, reintroduced by the feature built to prevent it⟩ — FIXED 2026-08-19 (session AY patch)

**What:** `applyArrangementToNodes` writes all four geometry properties onto a box's node, but
`liveArrangementView` — in the same file — read back only `left` and `top` and took width/height
from the **authored** rect. So the mask was computed at the cell's POSITION with the AUTHORED SIZE.

🔴 **This reached air, and it is the exact failure the multi-box feature exists to prevent.** A hole
larger than its box opens the live layer BENEATH the template in places where no box is — §1's
crosstalk, arriving from inside the feature itself rather than from a neighbouring template.

**The owner photographed it:** in a 3-box arrangement a large transparent region covered most of the
frame below the top two cells; only cell 3 looked right, because only cell 3's authored size was
close to its cell.

| box  | authored size     | 3-box cell              | hole actually punched                        |
| ---- | ----------------- | ----------------------- | -------------------------------------------- |
| box1 | 1851.58 × 1018.79 | 42, 0, **922 × 534**    | 42, 0, **1851.58 × 1018.79**                 |
| box2 | 896.24 × 1020.19  | 1002, 16, **876 × 516** | 1002, 16, **896.24 × 1020.19**               |
| box3 | 926.57 × 486.99   | 505, 568, 928 × 488     | ≈ the cell — hence the one that looked right |

### 🔴 The mechanism was CLOBBERING, not omission — and that matters for the fix

`liveArrangementView` seeds its map from `base.geometry`, which already holds the **correct** cell.
With a cell that only RESIZED a box, the old readback added no entry and the correct value survived —
so that case was never broken. The fault was that the readback **OVERWROTE** the correct base entry
with `{cell position, authored size}` the moment it detected a MOVE.

⚠ **That is why the fix is not "seed the base better".** It is why the test file keeps a size-only
case even though it passed before: without it, a later change could repair the base and leave the
clobber in place.

### The fix

Read `width` / `height` back the same way `left` / `top` are read, and widen the "only when it
actually differs" guard to compare size as well as position (comparing position alone meant a
size-only cell produced no override at all).

⚠ **`scale` and `rotation` remain deliberately UNREAD, and that distinction is preserved in the
comment rather than collapsed:** they are written into a CSS `transform` that the binding layer
documents as OVERRIDING the baseline rather than composing with it, so a mask derived from one would
be worse than a mask derived from none. `width`/`height` carry no such ambiguity — they are plain px,
written by that same module.

### 🔴 The test axis nobody had asserted

`packages/template-runtime/tests/arrangement-hole-size.test.ts`. **C1's eleven-row UNIT B′ matrix
asserted where the hole WAS, and every one of its cases moved a box without resizing it** — so a
size-blind readback passed all eleven. The new file asserts position-only, size-only and both, plus a
positive control and a restore.

**Measured, red → green:** the position-and-size case punched `42,0 1851×1018` for a `922×534` cell
before the fix and the cell exactly after. At app level the hole came back **320 px** wide — the
plate scaled by the cell's 0.5 `preScale` — where the pre-fix value would have been the unscaled 640.

- **Cross-refs:** [[D-154]] (the Designer control defect found in the same session — that one never
  reached air, this one did), [[D-152]] / [[R-057]] (the arrangement feature), [[D-153]] (the
  legibility item over the same surface), [[B-148]] (the other runtime-adjacent defect in this area).

<!--
  CROSS-REFERENCE, deliberately NOT a second item.

  `apps/designer/src/renderer/features/shell/Splitter.tsx` carries the SAME defect as the Runtime's
  `ShellDivider`, and it is filed ONCE, as [[B-140]] in `bugs-runtime.md`. One root cause with two
  spellings must not get two fixes — that is the failure the item exists to close.

  The Designer half is the MORE SEVERE of the two: its `pointermove` / `pointerup` listeners are
  added inside `onPointerDown` (`Splitter.tsx:51-52`) and removed only in `onUp` (`:45-46`), so a
  release that lands inside the canvas preview iframe (`features/canvas/CanvasArea.tsx:937`, and
  `features/fields/PreviewModal.tsx:405`) leaves them attached PERMANENTLY — the panel then follows
  every later pointer move with no button held. The Runtime's version leaks a stuck highlight and a
  stuck body cursor; this one leaks a panel that never stops moving.

  It is also AHEAD in two ways worth keeping when the fix lands: it is already on Pointer Events,
  and it already separates the hit area from the visible line (`HIT = 10` around `LINE = 2`,
  `Splitter.tsx:13-16`) — which is the pattern B-140 asks the Runtime to adopt.
-->

## [~] B-175 — `D-154` fixed the gizmo's DRAW and its WRITE and left the RESIZE MATH reading the authored transform, so a handle on an arranged box computes against a rect that is not where it is drawn ⟨priority: high — the author grabs a handle they can see and the box jumps⟩ — FIXED 2026-08-24 (`8507fcf7`), Linux e2e discharged

<!--
  🔴 STATUS CORRECTED 2026-08-25 — this sat at `[ ]` OPEN for a day after it was FIXED.

  The fix landed in `8507fcf7` (the ONE read side, `renderedTransformAt`) and its tests are in
  `apps/designer/tests/arrangement-gizmo-read.dom.test.ts`, proven red by reverting. The
  checkbox was simply never flipped, which is the same false-record class this project has now
  corrected four times — and the one the owner caught on `D-155` when a `[~]` claimed an
  implementation that did not exist. A stale `[ ]` is the cheaper direction of that error
  (someone re-does finished work rather than shipping nothing) but it is the same fault.

  ⚠ LINUX E2E: `8507fcf7` got NO run of its own — a `B-132`/`P-029` dropped run. It is
  discharged by the run for `22bb2768`, which CONTAINS it:
  **https://github.com/yasermostafaee/cg/actions/runs/32754736681** — `e2e` job conclusion
  `success`, and the `E2E` step RAN (7m53s) rather than being skipped. That is legitimate under
  the discharge rule's "a later `dev` HEAD that contains the change is fine", and it holds
  because the `e2e` job is whole-tree rather than diff-scoped.
-->

**Found by inspection while scoping [[D-155]] (the aspect lock), not by a bug report.** [[D-154]]'s
own question — _"does the resize COMMIT land on the arrangement's CELL, or still on the authored
transform?"_ — was asked and answered, and the answer turned out to be **"the commit is fine; the
INPUT is not."**

### What D-154 actually fixed, and the one place it did not reach

D-154's argument is that the arranged rect has a READ side and a WRITE side and both must go through
it. Both were done:

| side                                | goes through the arranged rect?                                            |
| ----------------------------------- | -------------------------------------------------------------------------- |
| gizmo DRAWING                       | ✅ `Gizmo.tsx:151` — `arrangedTransform(element, effectiveTransformAt(…))` |
| the overlay's hit rect              | ✅ `CanvasOverlay.tsx:362`                                                 |
| the Transform panel's numbers       | ✅ `TransformSection.tsx:43`                                               |
| every geometry COMMIT               | ✅ `timeline.ts:481` → `commitToActiveCell` — the one chokepoint           |
| **the resize gesture's START rect** | ❌ `Gizmo.tsx:397` — `const t0 = effectiveTransformAt(element, …)`         |
| **the rotate gesture's START rect** | ❌ `Gizmo.tsx:473` — same                                                  |

`beginResize` takes `t0` from `effectiveTransformAt` — the **authored** transform — and everything
the gesture is built on is derived from it: `rect0 = boxRect(t0)` (`:402`), the grabbed handle's
scene position `grabScene = localToScene(t0, …)` (`:406-407`), the fixed corner
`fixedScene = localToScene(t0, fc.x, fc.y)` (`geometry.ts:194`), and the ratios taken against
`rect.w`/`rect.h` (`geometry.ts:204-205`).

### 🔴 Why it is worse than "the numbers are slightly off"

With an arrangement active the box RENDERS at its cell and the handles are DRAWN there, so:

1. **`grabScene` is not where the handle is.** The gesture believes the author grabbed the authored
   box's corner. The pointer delta is added to that wrong origin, so **the box jumps by the
   authored→cell offset on the first pointer-move.**
2. **The fixed corner is the AUTHORED box's corner**, so the corner that is supposed to stay put is
   a corner the author cannot see — and the visible opposite corner moves instead.
3. **The ratios are taken against the AUTHORED size**, so a cell half the authored width makes every
   drag apply twice the intended scale factor.

None of this is caught by D-154's acceptance, which asserts the gizmo is DRAWN in the right place
and that edits REACH the cell. **Both are true. The gesture in between reads the wrong box**, and it
is precisely the shape D-154's own comment warns about — _"the owner's handles did not touch what he
could see"_ — surviving in the one code path that comment did not audit.

**Repro:** activate an arrangement, select a box whose cell differs from its authored transform,
drag any resize handle.
**Expected:** the handle tracks the pointer from where it is drawn; the opposite corner stays put.
**Actual:** the box jumps on the first move, and the corner that holds still is not the one on
screen.
**Env:** established by reading `Gizmo.tsx`, `geometry.ts`, `arrangements.ts` and `timeline.ts` on
`dev` @ `f6d2033d`. **NOT reproduced in the running app** — the mechanism is a straight read of the
data flow, and the visual consequence above is deduced from it, not observed. ⚠ Whoever picks this
up should reproduce it first: if it does NOT reproduce, that is itself informative and means
something else is normalising the two rects.

### The fix is one line each, and that is a reason for suspicion rather than confidence

`t0` in `beginResize` (`:397`) and `beginRotate` (`:473`) should be
`arrangedTransform(element, effectiveTransformAt(element, currentFrame))` — the same expression the
render path already uses at `:151`. ⚠ **But check `NO_CELL` before shipping it:** a box with no cell
in the active arrangement gets the zero-sized sentinel (`arrangements.ts:327`, `NO_CELL`), and
`computeRectResize` divides by `Math.max(rect.w, 1e-6)`. A zero-width start rect therefore yields a
ratio of ~1e6 rather than an error. The write side already refuses that case (`isNoCell` →
`commitToActiveCell` returns `true` having written nothing), so the gesture must refuse it too
rather than rely on the commit swallowing it.

**Regression test:** `apps/designer/tests/` — with an active arrangement whose cell differs from the
authored transform, assert that a resize drag's FIRST emitted rect differs from the start rect by
the pointer delta alone (no jump), and that the fixed corner's scene position is unchanged. A test
that only asserts the final committed cell will pass against the current code.

- **Cross-refs:** [[D-154]] (the item that fixed the read and write sides — this is the third side it
  did not name), [[D-155]] (found while scoping it; the aspect lock lands on this same drag path, so
  whichever ships second must not re-derive the other's decision), [[D-153]] (the legibility half of
  the same surface), [[B-149]] (the other place a plate's rendered rect and its authored rect came
  apart, that one on air).

---

## [x] B-180 — the Live Source overlap rule is violable INVISIBLY: a sub-ULP residue blocks the Export, the Inspector prints it as a clean integer, and no reachable drag removes it ⟨priority: high⟩ — fixed on `dev` (`openspec/changes/fix-overlap-float-residue`): the owner chose **(a) + a comparison-side guard**; a drag/resize now QUANTISES ITS POINTER to a whole scene pixel at EVERY zoom (`Alt` bypass preserved, Inspector-typed values free), and one ULP-relative `lessThanBeyondNoise` guards the inputs of all three predicate copies with the strict `<` unchanged. Inspector display deliberately left rounding — see the decision below. ⚠ This heading first said "commits whole scene pixels", which is stronger than what was built; corrected 2026-08-27 with the exceptions enumerated in the body

**What:** two Live Source plates can overlap by an amount the author **cannot see, cannot read and
cannot drag away** — and the export is blocked for it. Found while building [[D-157]] (which marks the
offending box on the canvas): the mark would then point at two boxes that look perfectly fine and are
perfectly fine to every surface the author has.

**Why it is not theoretical:** the overlap predicate is a strict `<` with **no epsilon anywhere**, over
**pure floating-point** rects, and three ordinary authoring actions manufacture residue the author
never typed.

### The three parts, each measured

**1. The predicate fires on ANY positive area, including 1e-17 px.** All three copies use a strict
inequality and none has a tolerance (`git grep` for `EPSILON` / `1e-6` / `tolerance` across the files
returns nothing):

```ts
// live-source-preflight.ts:158 — "Do two AABBs share any area? Edge-touching is NOT an overlap"
function overlaps(a: Aabb, b: Aabb): boolean {
  return a.minX < b.maxX && b.minX < a.maxX && a.minY < b.maxY && b.minY < a.maxY;
}
// live-source-preflight.ts:545 — the same rule on LiveSourceRects
```

⚠ The strict `<` is **correct** and is not the defect: edge-touching must not be an overlap, or flush
abutment would be unbuildable. The defect is that the numbers reaching it carry residue.

**2. The rects are floats, and three generators produce residue from all-integer authored values.**
`Vec2Schema` / `SizeSchema` are bare `z.number()` — unlike `ResolutionSchema`, which is `.int()`. The
residue comes from ordinary division:

- a composition instance's `preScale = size.w / comp.resolution.width`;
- the arrangement flattener's `fitAffine` (`sx = to.width / from.width`);
- the Inspector's scale field, `fromPercent = n / 100`.

The class in one line: `0.1 + 0.2 === 0.30000000000000004`, so a box whose right edge is computed as a
sum landing there **overlaps** a neighbour starting at `0.3` by `5.55e-17` px. That is 14 orders of
magnitude below one pixel at 800 % zoom.

**3. 🔴 Nothing the author can look at will show it, and nothing they can do will remove it.**

- **The Inspector rounds it away.** `formatNumberDisplay` (`controls.tsx:449`) is
  `Number.isInteger(v) ? String(v) : Number(v.toFixed(2)).toString()`, and `position.x/y` + `size.w/h`
  use an identity `toDisplay`. A stored `124.00000000000001` is printed **`124`**. The only numeric
  surface the author has agrees with them that the box is where they put it.
- **The drag does not round.** `pixelSnapActive` (`geometry.ts:651`) gates whole-pixel snapping on
  `pixelGridVisible(zoom)` — i.e. **800 % zoom and above**. At every ordinary zoom `commitAnimatable`
  receives a raw float.
- **And dragging cannot land on zero residue**, because drag positions are quantised in `1/scale`
  steps: no reachable pointer position makes the difference exactly `0`.
- **Every existing boundary test is blind to it.** Three tests pin "exactly touching is not an
  overlap", and each runs on exactly-representable arithmetic — `preScale` 1, scale 1, anchor 0,
  integer positions — so none can produce residue and none can see this class.

### 🔴 NO TOLERANCE IS ADDED HERE, and that is deliberate

An epsilon on a rule whose whole justification is _"two live sources over the same pixels and which one
shows is a z-order accident"_ is a decision with on-air consequences, and it is the owner's. It also
would not be a small decision: the same predicate governs whether two plates may sit **flush**, which is
exactly the gesture [[B-181]] is about. Pick the wrong epsilon and flush abutment becomes an overlap, or
a genuine 1-px collision stops being one.

**The candidate fixes, none chosen here:**

- **(a) QUANTISE AT THE SOURCE** — round committed geometry to whole scene pixels on every drag/resize,
  not only at 800 % zoom. Removes the residue rather than tolerating it, and matches what the Inspector
  already claims is stored. ⚠ Changes what every drag writes, for every element kind.
- **(b) QUANTISE AT THE PREDICATE** — compare rounded rects inside the preflight only. Narrow and safe
  for authoring, but leaves the scene carrying values the Inspector misreports, and the exported rect
  still differs from what was shown.
- **(c) AN EPSILON IN THE PREDICATE** — smallest change, and the one that most needs the owner's call,
  because the number chosen IS the product decision about how close two holes may sit.

### ⭐ THE OWNER'S DECISION (2026-08-26) — (a), **plus** a comparison-side guard

The owner chose **(a)**; on being shown that (a) alone cannot work, he chose **(a) plus a guard at the
comparison**. Both halves shipped in `openspec/changes/fix-overlap-float-residue`.

**🔴 Why (a) alone was insufficient — the reason is recorded here so nobody re-derives it.** All three
generators listed above are **DIVISIONS, not drags**, and two of them run every time the scene is
READ, long after the author's value is stored:

| generator                                                   | when it runs | reachable by rounding the drag? |
| ----------------------------------------------------------- | ------------ | ------------------------------- |
| `startPos + clientDelta / scale` (the drag commit)          | at commit    | **yes — (a) fixes this**        |
| `preScale = size.w / comp.resolution.width` (the flattener) | every read   | no                              |
| `fitAffine`'s `sx = to.width / from.width` (arrangements)   | every read   | no                              |

A perfectly integer authored rect times `1234 / 1920` still carries residue. The number reaching the
predicate is always the product of a division, so **no amount of upstream rounding cleans it.**

**Half 1 — quantise at the source, at EVERY zoom.** The drag and resize gestures round their
POINTER to a whole scene pixel regardless of zoom, superseding [[D-122]]'s 800 % threshold (its PRD
entry is amended in place; its archived change directory is a dated record and was not rewritten).
`Alt` is preserved as the momentary bypass on a drag and is the ONLY way to place sub-pixel by one;
`Shift` is the resize gesture's bypass; Inspector-typed values are still stored exactly as typed.
Only the axes a smart guide did NOT claim are quantised — a guide has landed the box on a real
target, which inside a scaled instance is very often legitimately fractional.

### ⚠ WHAT "WHOLE PIXELS" ACTUALLY GUARANTEES — corrected 2026-08-27 ([[B-181]] session)

**The sentence this item shipped with — _"a drag/resize now commits whole scene pixels at EVERY
zoom"_ — is too strong, and the owner caught it:** _"drag and resize at ordinary zoom produce far
fewer decimals than with Alt, but sometimes it is still fractional."_

**What was actually built is a quantised POINTER**, at every zoom. What the COMMIT then contains is
whole pixels only where the geometry between the pointer and the commit is itself exact — and for
several gestures it deliberately is not. **The fix itself is unaffected**: half 2's ULP guard is
what stops residue reaching the overlap rule, and no fraction below is a defect in it.

⚠ **Note first what the owner is NOT seeing.** `formatNumberDisplay` prints a non-integer through
`toFixed(2)`, so a sub-ULP residue displays as a clean integer. **Every fraction he can read is
≥ 0.005 — a real number, not dust.** That rules the whole sub-ULP class out of his report.

**DELIBERATE — consequences of decisions already taken, and they stay:**

| #   | path                                                               | why it must stay                                                                                                                                                                                                                                                      |
| --- | ------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **an axis a guide/snap CLAIMED** takes the target's value verbatim | 🔴 the load-bearing one. Quantising it would pull the box back off a real target and **destroy the exact flush abutment [[B-181]] exists to deliver.** Not a gap; the point.                                                                                          |
| 2   | **the aspect LOCK's derived axis** (`lockExtents`)                 | the lock's entire purpose. A 16:9 lock on an integer width is almost never an integer height — measured, width `900` ⇒ height `506.25`. **This is the readable fraction the owner is most likely reading**, since he tests with live plates and the lock defaults ON. |
| 3   | **a ROTATED element**                                              | a quantised pointer cannot yield integer position AND size; `Gizmo.tsx` already says so.                                                                                                                                                                              |
| 4   | **`Alt` (drag) / `Shift` (resize)**                                | the bypasses, by design.                                                                                                                                                                                                                                              |
| 5   | **a fraction inherited from the START transform**                  | [[B-175]]'s fixed-corner pin _guarantees_ it survives — a resize can never clean one.                                                                                                                                                                                 |

**GAPS — real, and filed separately as [[B-182]] rather than grown into that session:** the element
`scale ≠ 1` division inside the gesture; group-drag members other than the anchor; the pasteboard
clamp running _after_ the quantise; the keyframed-path morph rect; `cfg.freeW`/`freeH` (element-local
flags) gating a SCENE pointer axis under rotation; path anchor/handle drags, which were never in
scope at all; the Inspector scrub; and `lockedCellEdit`'s division.

🔴 **One shipped COMMENT was falsified and is corrected in the same commit.** `Gizmo.tsx` claimed
_"for an unrotated element that also makes the committed size and position whole"_. It does not:
`sizeNew.w = size.w * (wNew / rect.w)` is not an identity in IEEE754, so the plainest possible
resize can commit e.g. `62.00000000000001`. Sub-ULP and invisible — but a future reader would have
trusted the comment.

**Half 2 — a NOISE GUARD, and in the owner's own terms it is NOT a product tolerance.** One
`lessThanBeyondNoise` in `@cg/shared-schema` is used by all three copies of the predicate. It is
expressed in **ULPs relative to the magnitudes being compared** — `EPSILON · 8 · max(1, |a|, |b|)` —
and never as an absolute pixel figure. That is the whole point of the owner's choice: a ULP-scaled
guard is provably a **noise filter, not a product tolerance**, so **no on-air decision about how close
two holes may sit is being made here.** It says only that two numbers the arithmetic cannot
distinguish are not evidence of a collision. **The strict `<` is unchanged** — exactly touching is
still not an overlap, so flush abutment stays buildable; only the inputs are guarded. A genuine
`0.01` px overlap is ten orders of magnitude above the floor and still fires, asserted by test.

**The measured fixture, by value.** Two plates abutting at exactly `x = 350` in their composition's
units, inside an instance 1234 px wide of a 1920-wide composition, flatten to
`a.maxX = 224.94791666666669` against `b.minX = 224.94791666666666` — a **`2.842170943040401e-14` px**
"overlap" nobody authored, 13 orders of magnitude below one pixel. Pinned by value in
`packages/shared-schema/tests/overlap-residue.test.ts`, beside the flattener that produces it.

**Each of the three copies is proved end to end by a test that was measured to FAIL with that copy's
guard reverted to a bare `<`.** Two earlier fixtures in this change passed either way and proved
nothing — the traps are recorded in the change's `design.md` §5.

### The fourth acceptance bullet (the Inspector) — DECIDED: no change

`formatNumberDisplay` keeps rounding to 2 dp. **Half 1 stops the display ever having to lie about a
new drag** (a drag now commits an integer, which it prints exactly); **half 2 removes the consequence**
for residue already stored in an older project, and this item's complaint was precisely that the
display CONTRADICTED a refusal — with the refusal gone the rounded reading describes a box that
behaves exactly as it reads. Making it honest would be a **regression in this item's own scenario**:
printing `124.00000000000001` in a narrow cell, for a box that is correct and now exports fine, turns
invisible dust into visible alarm.

🔴 **Verified, not assumed:** a rounded display is only harmless while the rounded TEXT cannot become
the value. It cannot — `onChange` (real typing) is the only path that commits from the buffer, `onBlur`
merely resyncs it, and Arrow up/down computes from the true value. Pinned by
`apps/designer/tests/inspector-residue-display.dom.test.ts`, including a focus-then-blur that must
commit nothing. **Nothing was filed separately**, because with that round-trip ruled out there is no
residual defect.

**Acceptance:**

- WHEN two plates are authored at values that produce sub-pixel residue THEN either the residue does not
  reach the rect (a), or the rule does not fire on it (b/c) — by whichever the owner picks
- WHEN two plates genuinely overlap by 1 px THEN the rule still fires — the fix must not blunt the real
  case, which is [[D-137]]'s reason for the rule
- WHEN two plates are authored exactly flush THEN there is still no overlap error
- WHEN the Inspector prints a geometry value THEN it does not disagree with what is stored, or it is
  honest that it is rounding

### Notes

- **Priority `high` because it BLOCKS the author with no way out.** The export is refused, the Issues
  panel names two boxes that look correct, and [[D-157]]'s new canvas mark will now draw a red outline
  around geometry the author cannot fault. A refusal nobody can act on is worse than a silent one.
- ⚠ **Found by reading, not by an owner report** — the owner's report was "1 px triggers it", which is
  the rule working as designed. This is the case one order of magnitude further down, where the rule
  works as designed and the author cannot tell.
- **Connected to [[B-181]]**: with the snap fixed to land on the box EDGE, an author who snaps two
  plates flush gets an exactly-equal coordinate and no residue. So the snap fix makes the good path
  reliable — it does not make this case unreachable, because free (unsnapped, or `Shift`-held)
  placement still commits raw floats.
  ⚠ **This paragraph was struck through on 2026-08-26 with a note that `B-181` DID NOT EXIST, and
  that note is now itself out of date — restored 2026-08-27.** The reference was written forward to
  a number an earlier brief said the next session would take; that session was queued behind two
  others and skipped, so for one day the six `[[B-181]]` links on this page pointed at nothing. The
  item is now filed at [B-181](#b-181) and every one of them resolves. **This fix still did not
  depend on it:** the residue reaching the predicate comes from the flattener's divisions, which no
  snapping change can remove, and half 2 is what handles them.
- **Cross-refs:** [[D-157]] (the canvas mark that would point at it); [[D-137]] (the overlap rule and
  why it is an error); [[B-181]] (the snap that makes exact abutment reachable); [[D-122]] (the
  pixel-grid snapping whose 800 % gate is why the drag does not round).
- The number was verified free by the heading sweep immediately before this heading was written:
  highest `B-` heading was **`B-179`**; the duplicate audit printed exactly `B-056` and `B-080` and
  nothing else; a whole-tree `git grep` for `B-180` returned only
  [b-number-registry.md](b-number-registry.md)'s own "next free" pointers, never a heading; `B-181`
  and `B-182` returned nothing at all.

---

## [x] B-181 — resize snapping is computed on the POINTER, not on the box edge, so under an aspect lock the box lands nowhere near the guide the canvas drew ⟨priority: high — it breaks the one gesture a multibox layout is built with⟩ — FIXED on `dev` (`openspec/changes/resize-snaps-the-edge`) · ARCHIVED 2026-10-04 (`openspec/changes/archive/2026-10-04-resize-snaps-the-edge/`, `RELEASE-0110-01` §0.3)

**What:** one defect with two faces, both reported by the owner, both in the Designer canvas.

> _"When a live box is aspect-locked and you grab an edge and drag, the mouse pointer drifts away
> from the box, and it is the POINTER that reacts to the guides and the canvas corners and snaps —
> not the box. With other shapes, and with a live box when it is NOT locked, the pointer and the
> grabbed edge move together and nothing goes wrong."_

> _"Making the boxes touch each other is very hard — you have to zoom in a lot so the edges do not
> overlap or leave the frame."_

**These are the same bug.** The aspect lock applies to exactly one thing — a `video-placeholder`
with an `expectedAspect` ([[D-155]]) — so the broken path is the one an author uses to build a
multibox layout, which is why "make two boxes touch" was the symptom that surfaced.

### The cause, read from the code

`apps/designer/src/renderer/features/canvas/Gizmo.tsx`, the resize `onMove` (**`:463`** — the brief
that commissioned this said `~:461`, which is the `thr = SNAP_PX / scale` line one above). The order
of operations was:

```ts
const pScene = { x: grabScene.x + (e.clientX - startX) / scale, ... };   // the POINTER, in scene units
if (snapping && e.shiftKey !== true) {
  if (cfg.freeW) { const sx = snapValue(pScene.x, targets.xs, thr); if (sx !== null) { pScene.x = sx; guideX = sx; } }
  if (cfg.freeH) { const sy = snapValue(pScene.y, targets.ys, thr); if (sy !== null) { pScene.y = sy; guideY = sy; } }
}
const next = computeRectResize(t0, rect0, handle, pScene, lockRatio);    // the LOCK is applied HERE, AFTER
```

🔴 **`snapValue` is given `pScene` — the pointer — and the lock is applied afterwards.**

### 🔴 WHY IT ONLY SHOWS UNDER THE LOCK — and, measured, only at CORNERS

- **Unlocked** (`lockRatio === undefined`): `computeRectResize` puts the grabbed edge exactly at
  `pScene`. The identity is exact and survives a non-uniform element scale, because
  `rawW = |p.x − fixed.x| / scale.x` and the edge is `fixed.x + scale.x · rawW` — the scale divides
  back out. So snapping the pointer **is** snapping the edge. This is why nobody saw it.
- **Locked EDGE handle** (`r` / `l` / `t` / `b`): `lockExtents` takes its `freeW`-only branch and
  passes the driven extent through unchanged (`lw = w`, `lh = w / lockRatio`), so **the driven edge
  is still exactly at the pointer.** Measured, plate `(100, 100, 640, 360)` at 16:9, handle `r`,
  pointer `x ∈ {900, 1000, 300}` ⇒ committed right edge **900, 1000, 300**. ⚠ **An aspect-locked
  edge handle therefore CANNOT see this bug**, and it is the fixture anybody will reach for first.
- **Locked CORNER handle**: `lockExtents` **projects `(rawW, rawH)` onto the locked diagonal**,
  which separates pointer from corner by construction whenever the pointer is off that diagonal.
  Same plate, handle `br`, pointer `(900, 300)` ⇒ the moving corner lands at
  **`(793.18, 489.91)`** — **106.8 px away in `x`, 189.9 px in `y`.** The pointer lands on the
  target; the box does not.

⚠ **The owner's "the pointer drifts away from the box" is real for EDGE handles too**, and is a
different thing: the DERIVED axis changes, which moves the handle's own midpoint out from under the
cursor. That is inherent to the lock and is not a defect. What was a defect is the sentence after
it — _"it is the POINTER that … snaps, not the box"_ — and that part is the corner case.

### 🔴 The guide announced a snap that never happened

`guideX` / `guideY` were set to the snapped **pointer** coordinate, so the canvas drew a line
claiming a snap the geometry had refused. **The surface reported success for something that did not
occur.**

That is this repo's named pattern — **"the system knows something and does not say it"**
([[B-141]], [[B-143]], [[B-144]]) — in its inverted form: the system saying something it does not
know. Measured, with the old code and a ruler guide at `y = 600`: a single corner drag published
guides on **both** axes (`x: [1000]`, `y: [600]`) while the box was on neither.

### The fix

Snapping is evaluated in **box-edge space**, on the rect that will actually be committed:

1. solve from the raw pointer with the lock applied → a candidate rect;
2. read that candidate's **moving edge** (`movingCornerScene`, beside the solver);
3. test those coordinates against the existing `targets` at the existing `thr`;
4. re-solve through the **same** `computeRectResize` via an inverse (`pointerForMovingEdge`) — never
   by nudging the pointer and hoping;
5. **draw the guide from the FINAL rect**, and only where the edge is genuinely ON a target.

Step 5 is what makes the lie structurally impossible: the guide is a function of the committed
geometry rather than of the intent, so it cannot outrun what the box did. `lockExtents`'s `MIN_SIZE`
up-scale can still override a target, and only measuring can tell.

### 🔴 The corner DECISION (a real design choice, not a spelling)

Under a lock the two extents are tied, so satisfying one axis **forces** the other and a corner drag
generally cannot land on two targets at once. **The rule adopted: the NEARER target wins; a tie goes
to `x`.**

- It is the same currency the threshold already uses. `thr` is `SNAP_PX / scale`, and both axes are
  tested against that one value, so a scene-px distance is a screen-px distance times the same
  constant on both axes — "nearest" means nearest **on screen**, which is what the author sees.
- The alternative "the axis with the larger pointer delta drives" is actively wrong here, because
  `lockExtents` projects a corner pointer onto the diagonal: the larger delta is then an artefact of
  that projection rather than a statement of intent.
- The tie-break is fixed rather than "keep whichever axis led last", so the same pointer position
  always means the same thing. A stateful tie-break is how a box starts to feel like it is fighting
  the author.
- **The FORCED axis gets no guide** — it did not snap, it was derived. It gets one only if the
  committed edge lands genuinely ON a target (within the floating-point noise floor, reusing
  [[B-180]]'s `noiseFloor`), in which case both lines are true and both are drawn.

**Acceptance:**

- WHEN an aspect-locked plate's corner is dragged within the snap threshold of a neighbour's edge
  THEN the committed rect's moving edge is EXACTLY on that target, not the pointer
- WHEN a snap is taken THEN the guide is drawn at the committed edge's coordinate
- WHEN no snap is taken THEN no guide is drawn, even if the pointer is near a target
- WHEN a locked corner is in range of targets on both axes THEN the nearer one wins and the forced
  axis is not given a guide it did not earn
- WHEN the element is unlocked THEN the gesture is unchanged
- WHEN `Shift` is held THEN nothing snaps and nothing is drawn

### What was deliberately NOT changed

Each verified against the tree before the work started, and each left alone:

- **`SNAP_PX = 7`** (`Gizmo.tsx:47`) and **`thr = SNAP_PX / scale`** (`:461`) — the catch radius is
  already a constant 7 SCREEN px at every zoom. ⚠ The gloss "the threshold is in screen pixels" is
  worth stating precisely: the CONSTANT is screen px, `thr` is in SCENE units, and the division is
  what makes the effective radius zoom-independent.
- **`buildSnapTargets`** (`:373-398`) already returns canvas edges + centre, every other element's
  edges + centre, and the ruler guides — so a neighbour's opposite edge was always a target and
  flush abutment was always expressible. No new target set was needed.
- **[[B-175]]'s rule inside it** — targets read from `renderedTransformAt`, i.e. where a box IS
  DRAWN, never the authored rect.
- **`lockRatio` resolved ONCE at press** (`:454-459`) — a lock toggled mid-drag would relocate the
  box under a pointer that never moved.
- **The `t0.rotation === 0` gate** (`:433`) on snapping.
- **`Shift` as this gesture's bypass.**

### Notes

- **Priority `high` because it breaks the gesture the feature exists for.** [[D-155]] added the lock
  so a Live Source keeps its shape while being resized; this defect means that as soon as the lock
  is on, the author can no longer place the box accurately by hand.
- **The second face needed no separate fix and no tolerance.** Once the edge is what snaps, an
  aspect-locked plate abuts its neighbour exactly at 100 % zoom in a single drag — asserted in
  `resize-edge-snap.dom.test.ts`, which mounts the gizmo at `scale: 1`. No epsilon, no new
  threshold, no widened catch radius.
- **Cross-refs:** [[D-155]] (the aspect lock, whose `lockExtents` projection is what exposes this);
  [[D-122]] (the pixel-snap item — ⚠ **not** [[D-015]], which is the View-menu ruler/snapping
  TOGGLES and is a different thing); [[B-180]] (the sub-ULP residue next door, whose `noiseFloor`
  this reuses for the "is the edge genuinely on the target" test); [[D-157]] (the canvas mark for a
  blocked Export — ⚠ `[~]`, in progress, not shipped); [[B-175]] (the ONE read side these targets
  obey); [[D-137]] (the Live Source element, inside which the overlap rule lives).
- The number was verified free immediately before this heading was written, by the registry's own
  documented method: highest `B-` heading anywhere was **`B-180`**, across all seven refs
  (`dev`, `origin/dev`, `main`, `origin/main`, `origin/HEAD`, `ai-stale`,
  `design/live-source-multibox`), with `git stash list` empty and `git worktree list --porcelain`
  showing this checkout only. `B-001` … `B-180` is contiguous; the duplicate audit printed exactly
  `B-056` and `B-080` and nothing else. `B-181`'s only prior occurrences tree-wide were six prose
  cross-references inside [[B-180]] — the registry's documented forward-reference false-positive
  class, a mention and never a heading.

---

## [ ] B-182 — the whole-pixel commit has eight holes `B-180` did not cover: a division inside the gesture, the clamp that runs after the rounding, and three canvas paths never in scope ⟨priority: medium⟩

**What:** [[B-180]] half 1 quantises the drag/resize POINTER at every zoom. Several paths between
that pointer and the committed value still introduce a fraction the author did not type. Five of
them are deliberate consequences and are enumerated as such in [[B-180]]; **these eight are not
consequences of any stated decision — nobody decided them.**

**Why it is filed rather than fixed:** found while auditing [[B-180]]'s guarantee during [[B-181]],
after the owner reported _"drag and resize at ordinary zoom produce far fewer decimals than with
Alt, but sometimes it is still fractional."_ Fixing them would have grown that session well past
its brief, and several need a decision rather than a patch.

⚠ **None of these is a defect in [[B-180]]'s actual fix.** The ULP guard at the overlap predicate is
what keeps residue from blocking the Export, and it is unaffected. This item is about the OTHER
half — the promise that what a gesture commits is a number the author can read back.

### The eight, each measured

| #   | path                                             | file:line                                           | what it does                                                                                                                                                                                                                                                                                                                                                                                            |
| --- | ------------------------------------------------ | --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **element `scale ≠ 1`**                          | `geometry.ts:294-295`                               | `vx = (pointerScene.x − fixedScene.x) / scale.x` — a DIVISION inside the very gesture [[B-180]] set out to clean, and its own named residue class. Measured: scale 1.25, anchor .5, `tl` ⇒ `pos=(132.4, 123.4) size=(171.2, 99.2)`.                                                                                                                                                                     |
| 2   | **group-drag members**                           | `CanvasOverlay.tsx:1207-1213`                       | only the ANCHOR is quantised; every other member commits `m.x + fdx`. Measured: anchor start `100.4` ⇒ `fdx = 33.599999999999994`, so an untouched member at `12` lands on `45.599999999999994`.                                                                                                                                                                                                        |
| 3   | **the pasteboard clamp runs AFTER the quantise** | `CanvasOverlay.tsx:1084-1092`, `:1203-1206`         | `B-027`'s clamp is applied to the rounded value. When it bites the result is `bounds.maxX − w`, and `w` is the SCALED width — measured `w = 173.5` ⇒ `nx = 6746.5`. The oversized branch (`geometry.ts:544-547`) is an explicit halving.                                                                                                                                                                |
| 4   | **the ratio round-trip**                         | `geometry.ts:314-316`                               | `sizeNew.w = size.w * (wNew / rect.w)`; `w · (n / w)` is not an identity in IEEE754. Measured: unrotated, scale 1, integer start, `tl` at a whole-pixel pointer commits `size.h = 62.00000000000001`. Exact only when `size.w` is a power of two. 🔴 **This is the one that falsified a shipped comment** (`Gizmo.tsx`, corrected under [[B-181]]). Sub-ULP, so invisible behind `formatNumberDisplay`. |
| 5   | **a SCENE axis gated on an ELEMENT-LOCAL flag**  | `Gizmo.tsx` (the `cfg.freeW`/`freeH` quantise gate) | those flags are element-local axes; `pointer.x`/`.y` are scene axes. Under rotation they do not correspond, so one scene component the size still depends on is left un-quantised. Measured at 30°, handle `t`: `h = 175.2855…` vs `175.4160…` if both axes were rounded. At rotation 0 they agree, which is why no test catches it.                                                                    |
| 6   | **path anchor / handle drags**                   | `PathEditor.tsx:207-226`, `:228`, `:272`            | a whole canvas drag class that writes `transform.position` AND `transform.size` (through `normalizePathPoints`' Bézier bbox) with no quantisation and no `Alt`/`Shift` bypass. **Never in [[B-180]]'s scope at all.**                                                                                                                                                                                   |
| 7   | **Inspector SCRUB**                              | `controls.tsx:65-78`                                | [[D-122]]'s carve-out says _"Inspector-TYPED values stay free"_, but the fields are also drag surfaces. Measured: **Shift** ⇒ `100 → 100.7`; a fractional start ⇒ `100.37 → 107.37`. The wording never contemplated the scrub.                                                                                                                                                                          |
| 8   | **`lockedCellEdit`**                             | `arrangements.ts:527-543`                           | `height: round(value / aspect)` — a division on a `NumberField` that is itself a scrub-drag, and the cell rect IS the box's rendered position/size. Measured (16:9): width `641` ⇒ height `360.56`.                                                                                                                                                                                                     |

### 🔴 The two to take first, and why

- **#4**, because a shipped comment asserted the opposite and a future reader would have trusted it.
  The comment is already corrected; the arithmetic is not. It is sub-ULP, so it is a correctness-of-
  documentation problem more than a user-visible one — but it is also the reason the "unrotated ⇒
  whole numbers" intuition is false, and that intuition will be reached for again.
- **#6**, because it is an entire gesture class writing geometry with no rounding, no bypass and no
  test, and nothing in [[B-180]] or [[D-122]] ever claimed to cover it.

**Acceptance:**

- WHEN a drag or resize commits at ordinary zoom THEN the enumerated paths either produce a value
  the author can read back, or the item records WHY they cannot and that becomes the documented
  guarantee
- WHEN a group of elements is dragged THEN every member lands on the same lattice as the anchor, or
  the item states why only the anchor can
- WHEN a path anchor is dragged THEN the same rule as every other canvas drag applies, including the
  bypass modifier
- WHEN the whole-pixel guarantee is stated anywhere in the PRD THEN it names its own exceptions

### Notes

- **Not `high`:** none of these blocks anything. [[B-180]]'s Export refusal is fixed by half 2, and
  [[B-181]] delivers exact flush abutment through the snap, which is the gesture that actually needs
  exactness. These are honesty-and-polish debts on the commit path.
- ⚠ **Do not "fix" the DELIBERATE five** listed in [[B-180]] while working here. In particular, an
  axis a guide claimed must keep the target's value verbatim — quantising it would destroy exact
  abutment, which is precisely what [[B-181]] was built to deliver.
- **Cross-refs:** [[B-180]] (the quantise, and the enumeration this item is the other half of);
  [[B-181]] (the edge-space snap, and the audit that produced this list); [[D-122]] (the original
  pixel-snap decision and its Inspector carve-out); [[B-175]] (the fixed-corner pin, which is why #4
  cannot be fixed by rounding the solver's output); [[B-027]] (the pasteboard clamp in #3).
- The number was verified free immediately before this heading was written: highest `B-` heading
  anywhere was `B-181` (this session's own, one heading above), `B-182` returned zero hits tree-wide
  and on every ref, `git stash list` was empty and `git worktree list --porcelain` showed this
  checkout only.

---

## [x] B-183 — a new Live Source plate is born pointing at `live-1`, a name the author never chose and nothing declares, so drawing a box creates a preflight error and blames the author for it ⟨priority: high⟩ — FIXED on `dev` (`openspec/changes/plate-source-unassigned`) · ARCHIVED 2026-10-04 (`openspec/changes/archive/2026-10-04-plate-source-unassigned/`, `RELEASE-0110-01` §0.3)

**What:** the owner opened a template on the root composition and found a plate flagged
`look-source-undeclared`: its `routeKey` was `live-1` while the group declared `l1` and `l2`.

> _"I never used `live-1`. I declared `l1` and `l2`."_

He is right, and the surface was not lying to him — **the tool was.** Two independent paths handed
every new plate a `live-N`:

| path                                               | value                               |
| -------------------------------------------------- | ----------------------------------- |
| `defaultLiveSource(id, x, y, routeKey = 'live-1')` | `live-1`                            |
| `nextLiveSourceId(scene)`, from the canvas tool    | the first free `live-N`, scene-wide |

🔴 **`live-N` is the PLACEHOLDER TEXT of the Looks panel's `+ Source` input** — the panel's
suggested next name, a suggestion the author had not accepted. Nothing declared it. So drawing a box
created a plate already referencing an undeclared source, and the group-scope preflight then
reported the tool's own guess as the author's mistake.

⭐ **The owner's decision, 2026-08-26: a new plate defaults to NO source.** His principle, stated in
the same breath: **nothing lands unconfirmed.**

**Rejected by the owner, with his reasons — recorded so they are not relitigated:**

- **default to the first DECLARED source** — silently binds two plates to one input, and the error
  is never seen;
- **keep `live-N` and auto-declare it** — creating a box would edit the group's source list without
  being asked.

### 🔴 What was MEASURED first — and the half of the brief it killed

The brief carried a second, independent hypothesis: that the Inspector's `source` control renders
the group's DECLARED list and falls back to its first option, which is why it showed `l1` for an
element holding `live-1`. Both were tested against one fixture — a plate holding `live-1` under a
group declaring `l1`/`l2` — comparing the scene, the preflight and the Inspector **in the same
test**.

| hypothesis                                          | verdict                                                                                                   |
| --------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| the creation default is an undeclared `live-N`      | **CONFIRMED**                                                                                             |
| the Inspector substitutes the first declared option | 🔴 **FALSE** — `select.value = "live-1"`; `options = ["live-1\|live-1 (undeclared)", "l1\|l1", "l2\|l2"]` |

⚠ **The Inspector was already honest, and its own comment already said so** — _"A dangling legacy
value is shown as itself, labeled undeclared, so the select never lies about the scene."_ **Nothing
about that rendering is changed.** It is now pinned by test, because an honest control that nothing
tests is one refactor from becoming a dishonest one.

⚠ **So why did the owner read `l1` off the screen?** Not established, and not guessed at here. What
is established is that the Inspector cannot produce that reading from an element holding `live-1`.
The most likely remaining explanation is that the plate he had selected was not the plate the error
named — see [[B-185]]'s neighbourhood and the note under "What was NOT reproduced" below.

### What changed

- **`routeKey` is OPTIONAL on the element** — and only there. `LookSource.routeKey` stays required:
  a plate may not yet have a source, a DECLARATION always names one. Widening the shared
  `LiveSourceIdSchema` instead would have let a group declare an empty source.
- **`defaultLiveSource` drops the parameter entirely**, and **`nextLiveSourceId` is deleted** rather
  than left unused, with its (expired) argument recorded where it stood.
- **A new refusal, `live-source-unset`**, in DOCUMENT scope so it fires with or without a
  group. It replaces two messages that were both false about this state: the device-id refusal
  (_"is not symbolic (“undefined”)"_) and the undeclared one (_"references source “”"_, after a
  `?? ''`). Both describe a plate that HAS a source and got it wrong.
- **Both refusals name the remedy** — the panel, the row, and the choice — resolved once from
  `scene.lookGroups`, because which row exists differs by template (`source` picker with a group,
  free-text `source id` without). `look-source-undeclared` names BOTH legitimate remedies: fix the
  plate, or declare the name.
- **The Inspector gains the unassigned state** as its own selectable entry (`— no source —`), via a
  `''` sentinel that cannot collide (`LiveSourceIdSchema` is `.min(1)`) and never reaches the store.
- **The bars label reads `no source`** — which is what the old `live-1` default only pretended to
  say.

### 🔴 What is NOT changed

- **The rule is not weakened.** No tolerance, no severity downgrade, no suppression in the root
  scope. `look-source-undeclared` keeps its reasoning and its `error` severity.
- **No one-click fix button.** The owner considered and declined it: it needs an undoable scene
  mutation and is a separate item if ever wanted.
- **Existing data is not repaired.** An undeclared `routeKey` is the author's to fix, and rendering
  the Inspector performs no write — pinned by test.
- **The check is not extended into look compositions.** Opened as its own composition a look has no
  group in scope, so §B.1 never runs there; whether it should is a separate decision, noted and not
  taken.

### ⚠ What was NOT reproduced, and is therefore NOT filed

The brief also asked for the canvas error mark to be filed as marking the wrong element — the dashed
red rect wrapping the whole 1920×1080 frame rather than the offending nested plate. **It did not
reproduce.** Measured with a plate at `(100,100,640,360)` nested inside an instanced look
composition: `flattenElements(scene, 'document')` returns `inst-a` at the full frame **and**
`nested-plate` at its own composed rect, the preflight carries `elementId: "nested-plate"`, and
`ErrorMarkOverlay` therefore draws at `{x:100, y:100, width:640, height:360}` — the plate, correctly.

No bug is filed for it, because filing one would reserve a number for a defect nobody has shown to
exist. What would settle it is the owner's actual scene file; the likeliest innocent explanation is
that the offending plate in his template genuinely is full-frame.

- **Cross-refs:** [[B-184]] (the colour of the very refusal this item produces — same session, same
  panel); [[B-186]] (why `tsc` did not catch the two stale call sites this change created);
  [[D-137]] (the Live Source element and its creation path); [[B-141]] / [[B-143]] / [[B-144]] —
  _"the system knows something and does not say it"_. ⭐ **This item is one step worse than that
  family and is worth distinguishing from it:** the surface did not stay quiet, it **stated
  something the author had not chosen and then blamed him for it.**
- The number was verified free before this heading was written: highest `B-` heading across every
  ref was `B-182`; `B-183` … `B-190` returned **zero** hits tree-wide (no forward references this
  time); `git stash list` empty; `git worktree list --porcelain` showed this checkout only.
- ✅ **Linux `e2e` DISCHARGED** — <https://github.com/yasermostafaee/cg/actions/runs/33246214343>
  on `9a6e0eff`, `completed` + `success`, **`E2E (Playwright)` CONFIRMED RAN** (not skipped). The
  same run discharges [[B-184]] and, because `9a6e0eff` is a later `dev` HEAD containing
  `aa01681c`, [[B-181]]'s long-owed debt as well.

---

## [x] B-184 — one fact, two colours: the Looks panel draws an EXPORT REFUSAL in amber while the status bar draws the same refusal in red ⟨priority: medium⟩ — FIXED on `dev` (`openspec/changes/plate-source-unassigned`) · ARCHIVED 2026-10-04 (`openspec/changes/archive/2026-10-04-plate-source-unassigned/`, `RELEASE-0110-01` §0.3)

**What:** the right-hand Looks panel printed `1 ISSUE — EXPORT WILL REFUSE` with its issue rows in
`colors.caution` (amber), while `StatusBar.tsx` printed `1 error` in red for the same preflight
issues. **The owner's call: it must be red.** Amber for a hard export refusal understates it — the
author cannot export at all.

**Why this is not a taste question.** The theme's own tokens already decide it:

- `caution` — _"a legitimate state the operator should NOTICE, but which is not an error"_;
- `danger` — _"red is reserved for real errors"_.

These rows are `severity: 'error'` issues that block the export. The amber was contradicting the
token that carried it.

**Checked before changing anything, as the brief required:** `danger` appears **nowhere** in
`LooksSection.css.ts` (its only colours were `accent`, `border`, `caution`, `textMuted`), so the
panel does not reserve red for something else. No new colour is introduced and no third state
invented.

⚠ The summary line gets its own `issueSummary` style rather than a recoloured `groupLabel`:
`groupLabel` is the neutral heading for **every** group in this panel, and recolouring it would turn
all of them red.

⚠ Noted and not fixed: `StatusBar.tsx:71-72` hard-codes `#fda4af` / `#fcd34d` rather than using the
`danger` / `caution` tokens. Out of scope here; it produces the right colours today.

- **Cross-refs:** [[B-183]] (filed together; that item's refusal is what this panel prints);
  [[D-157]] (the canvas error mark, whose own docstring reserves `danger` for real errors).

---

## [x] B-185 — under an aspect lock the resize HANDLE slides out from under the pointer, by far more than the snap threshold; the owner has now objected twice and the anchoring is a decision he has not been offered ⟨priority: medium — a DECISION is wanted, not a patch⟩

— owner decision 2026-10-14 (DESIGNER-DECISIONS Q1): **keep it as it is — accepted by the owner, 2026-10-14.** The opposite corner holds and the handle drifts along the edge; parked, and no option (d) visual handle either. Closed.

**What:** immediately after [[B-181]] shipped, the owner reported _"dragging the edges is not
fixed."_ Three separate readings were measured against an aspect-locked plate before anything was
touched, because the report and [[B-181]]'s own measurement could both be true about different
things.

### The three readings, each answered by value

Fixture: plate `(100, 100, 640, 360)`, 16:9 lock, zoom 1 unless stated.

**1. Does the grabbed edge land under the pointer? — YES, exactly. Not a defect.**

| handle | pointer (driven axis) | committed edge   | error |
| ------ | --------------------- | ---------------- | ----- |
| `r`    | 900 / 1300 / 400      | 900 / 1300 / 400 | **0** |
| `l`    | 300 / 40              | 300 / 40         | **0** |
| `t`    | 40 / 300              | 40 / 300         | **0** |
| `b`    | 700 / 300             | 700 / 300        | **0** |

Held under stress too — element `scale` `1.5/0.8`, anchor `.5/.5`, and both together: error `0` to
nine decimals on all four handles. [[B-181]] did its job.

**3. Is abutting two boxes still hard? — NO. It is exact, at every zoom.**

Dragging the plate's right edge to a neighbour's left edge at `x = 1000`: the target is taken for
pointer x ∈ `[994, 1006]` and the committed right edge is **exactly `1000`**, gap `0`, guide drawn
at `1000`. Repeated at zoom **0.25, 0.5, 1, 2 and 4** with the pointer ±3 SCREEN px off the target:
**flush every time.** The other direction (the neighbour's `l` handle back to the plate's right edge
at `740`) is flush for pointer x ∈ `[735, 745]`.

⇒ The owner's original 2026-08-25 complaint — _"you have to zoom in a lot"_ — **is fixed.**

**2. Where does the HANDLE's drawn midpoint end up? — THIS is what he is describing.**

Under a lock the derived extent grows from a pinned corner, so the handle's midpoint slides along
the cross axis even though the edge is exact:

| handle → pointer | committed rect       | handle midpoint | cross-axis drift |
| ---------------- | -------------------- | --------------- | ---------------- |
| `r` → 900        | (100,100,800,450)    | (900, 325)      | **+45**          |
| `r` → 1300       | (100,100,1200,675)   | (1300, 437.5)   | **+157.5**       |
| `r` → 400        | (100,100,300,168.75) | (400, 184.375)  | **−95.6**        |
| `t` → 300        | (100,300,284.4,160)  | (242.2, 300)    | **−177.8**       |
| `b` → 700        | (100,100,1066.7,600) | (633.3, 700)    | **+213.3**       |

🔴 **The drift EXCEEDS THE SNAP THRESHOLD in every case measured — by 2.4× to 30×.** `thr` is 7
scene px at zoom 1; the smallest drift measured was 16.9 px. It crosses `thr` almost immediately:
for `r`/`l` at 16:9 a width change of ~**25 px** is enough, and for `t`/`b` a height change of
~**8 px**. By the commissioning brief's own criterion that makes this a **functional** matter, not a
preference — which is why it is filed rather than closed.

⚠ **Stated honestly, because it cuts the other way too:** the drift is **parallel to the driven
edge**, never across it, so it can never make the edge take the wrong target — readings 1 and 3
prove that. What it does do is put the handle graphic far from the cursor, and when SHRINKING it
puts the cursor **off the box entirely** (`r` → 400: box bottom `268.75`, cursor `280`).

### `B-175`'s pin contract for a locked EDGE handle — measured, since every option below touches it

`RESIZE_CFG` pins a **CORNER**, not the opposite edge: `r`→`tl`, `l`→`tr`, `t`→`bl`, `b`→`tl`.
Verified against the committed rects above — `r`→900 keeps `tl` at `(100,100)`; `l`→300 keeps `tr`
at `(740,100)`; `t`→40 keeps `bl` at `(100,460)`; `b`→700 keeps `tl` at `(100,100)`. **That is
exactly why the drift is `Δcross / 2`:** the cross axis is anchored at one end, so all of its growth
happens in one direction and the midpoint moves by half of it.

### The three anchorings, each with its cost

1. **Keep the opposite corner pinned (today).** The handle slides away from the pointer by
   `Δcross/2`. ⭐ **Its unstated virtue, which the other two lose:** in a top-aligned row of plates,
   dragging any plate's `r` keeps the row's TOP alignment and makes only the bottom ragged.
2. **Centre the derived extent on the grabbed handle's own midpoint.** The handle stays under the
   pointer. **Cost:** the box grows BOTH ways on the cross axis, so a neighbour that was flush on
   that axis is pushed — and `B-175`'s pin degrades from a corner to an edge. For a multibox layout
   this is strictly worse than 1: it breaks alignment on both sides instead of one.
3. **Anchor the derived extent to the nearest pinned corner.** 🔴 **Not a free compromise.** "Nearest"
   flips as the cursor crosses the box's midline, so the box JUMPS mid-drag — the exact failure
   `lockExtents`'s own docstring records as the reason `D-155` resolves the lock once at press
   ("swapping which axis is preserved part-way through a drag changes the solution the box is
   tracking, so the box relocates under a pointer that did not change direction").

**Which I would pick, and why:** **1 — keep the geometry** — because it is the only one that
preserves an alignment invariant a multibox layout depends on, and options 2 and 3 pay for cursor
tracking with layout damage and a mid-drag jump respectively. ⚠ **But that does not close the
complaint**, and there is a fourth lever the brief did not list: **draw the edge handle at the
cursor's position ALONG the edge during an active drag.** That answers exactly what the owner sees —
the square running away from his mouse — at zero geometric cost, since it changes only where a
decoration is painted. **I would put 1 + the fourth lever to him together.**

🔴 **Nothing is implemented.** The owner chooses on his return; a swap made on a naked-eye report is
what this repo keeps paying for.

- **Cross-refs:** [[B-181]] (the edge-space snap, which readings 1 and 3 confirm is working);
  [[B-175]] (the fixed-corner pin, stated above); [[D-155]] (the aspect lock and `lockExtents`).
- The number was verified free before this heading was written, in the same sweep as [[B-183]].

---

## [x] B-186 — the Designer's tests are NEVER typechecked: `tsconfig.json` includes `src/**` only, so a call site with a removed argument compiles green ⟨priority: medium⟩

— owner decision 2026-10-14 (DESIGNER-DECISIONS Q20): **(a)** — one workspace at a time, the Designer first.

— **FIXED 2026-10-14** by `be1c01f0` (`DESIGNER-FIX-01` Part A): `pnpm typecheck` covers all 249 Designer test files and the vite/vitest/playwright configs, in two programs (`tsconfig.json` and `tsconfig.page-realm.json`, one per `window.cg` realm). 45 errors surfaced and were fixed in the tests; none was a product defect. A planted error in a test fails `pnpm typecheck` twice with no cache hit.

**What:** `apps/designer/tsconfig.json` has `"include": ["src/**/*", "vite.config.ts"]`. The
`tests/**` tree is not in it, so `pnpm typecheck` never looks at a single designer test.

**How it was found — by a `git grep`, not by `tsc`.** [[B-183]] removed the 4th parameter from
`defaultLiveSource`. Two call sites kept passing one:

- `apps/designer/tests/live-source-inspector.dom.test.ts:132` — `defaultLiveSource('live-1', 100, 100, 'guest-1')`
- `apps/designer/tests/live-source-preflight.test.ts:372` — `defaultLiveSource('el-1', 0, 0, 'guest-1')`

`pnpm typecheck` reported **38 successful, 38 total**. At runtime JS discards the extra argument, so
both elements silently became UNASSIGNED — the tests kept passing while asserting something other
than what they say.

⚠ **This is the MIRROR IMAGE of the notch CLAUDE.md already records** for `tools/caspar-bridge`
(session BS: typecheck was widened to `tests/**` while turbo's `typecheck` inputs still hashed
`src/**` only). Here the halves are swapped: turbo's `typecheck` inputs **do** hash `tests/**`, but
the tsconfig does not INCLUDE them — so the cache key is honest about a check that never runs.

**Why it is filed rather than fixed:** widening the `include` will surface whatever has accumulated
across ~137 test files that have never been typechecked, and that is a change with its own diff and
its own gate — not something to bolt onto a behaviour fix. ⚠ **Whoever takes it must widen the
tsconfig and confirm turbo's `typecheck` inputs still cover every path the wider check now reads, in
the SAME commit** (CLAUDE.md's rule: widen what a task READS and widen its `inputs` together).

⚠ **Check the other apps and packages before assuming this is one file's problem** — the sweep that
found it only looked at `apps/designer`.

- **Cross-refs:** [[B-183]] (the change whose stale call sites exposed it).
- The number was verified free before this heading was written, in the same sweep as [[B-183]].

---

## [x] B-187 — a new Live Source plate starts UNASSIGNED even where a default could not be wrong, so a six-plate layout is six manual assignments ⟨priority: medium — the TWO-HALF rule COLLAPSED to one by [[B-188]]; still unimplemented⟩ — `openspec/changes/archive/2026-10-21-designer-fix-02/`

— owner decision 2026-10-14 (DESIGNER-DECISIONS Q2): **(c)** — a newly drawn Live Source box gets the next free automatic name in its look (`live-1`, `live-2` …), marked "auto" in the Inspector until the author confirms or renames it. Nothing reaches air differently: the operator still maps it.
— **Closed in code (DESIGNER-FIX-02).** Schema first: `routeKeyAuto?: true` on the plate. The canvas
tool names a drawn plate with `nextAutoSourceId` (`state/auto-source-id.ts`): the next free `live-N`
among the plates on air with it — the look's own plus the plates outside every look when drawn in a
look's composition (so the owner's `l1` / `l1,l2` / `l1,l2,l3` falls out), every plate in the project
otherwise — read through the shared `flattenElements` + `lookContaining`, never a second spelling.
The Inspector shows an "auto" `Tag` (titled "Named automatically when the plate was drawn. Keep it,
or type your own.") beside a keep control; typing another id drops it, an unchanged blur does not,
clearing unassigns. The factory still makes an unassigned plate. The open questions above answered:
applied at creation (not staged), shown as "auto", nested plates in the look COUNT. Tests:
`auto-source-id.test.ts` (incl. the real preflight finding no one-seat refusal),
`live-source-auto-name.dom.test.ts`, e2e `live-source.spec.ts` (placeable, keep, two plates).

**What:** [[B-183]] stopped the tool inventing a source id. It stopped it in BOTH cases, and only one
of them was the defect. The owner is now assigning every plate by hand.

### 🔴 SUPERSEDED IN PART, 2026-08-29 — the two halves are now ONE, and the surviving rule is the GROUPLESS one

**[[B-188]] shipped (`openspec/changes/derive-look-sources`): the multi-frame group no longer declares
sources.** The source list is derived from the plates, and `look-source-undeclared` is deleted. So
the entire distinction this item was built on — _"a declaration list EXISTS, so a guessed name can
contradict it"_ — **no longer describes anything.** There is nothing anywhere for a guess to
contradict.

🔴 **THE RULE, restated as one:**

> A new plate takes a **generated label** — the same rule with a group and without one, because
> there is no declaration in either case. ⚠ The label must not COLLIDE with a key another plate
> already uses IN THE SAME LOOK, because one source is one seat and
> `look-source-duplicate` — which survives `B-188` untouched — would refuse it.

**What that costs and what it buys, stated plainly.** The old GROUPED half claimed the six-plate
layout for free by consuming the author's own declared names in order; a generated label cannot do
that, so the owner's six plates get six generated ids he will still want to rename. 🔴 **But renaming
is now N plate edits and nothing else** — `B-188` retired the no-rename policy along with the
declaration, because nothing can be left dangling when the list IS the plates. That is the trade this
item now faces, and it is a different trade from the one it was filed under.

⚠ **Still UNIMPLEMENTED.** `defaultLiveSource` still produces no `routeKey`, and the open questions
below still stand — except the collision one, which is now answerable: a generated label can only
collide with another PLATE's key, never with a declaration that no longer exists.

### ⚠ The original two-half rule, kept for its reasoning

_The text below is what was filed on 2026-08-29 before `B-188` shipped. It is retained because the
GROUPLESS half's argument survives intact and is now the whole rule; the GROUPED half's argument is
what `B-188` dissolved._

> **GROUPED** — a new plate takes the **next declared source not already used by another plate IN THE
> SAME LOOK**, in declaration order. When all are taken, or none are declared → **unassigned**, and the
> Export refuses exactly as it does today. 🔴 **Never invent a name here.**
>
> **GROUPLESS** — a **generated label is legitimate**, because there is no declaration to contradict.

Both halves obeyed the owner's standing principle, **"nothing lands unconfirmed"**, by different
routes, because the two situations differed in what a guess could be wrong ABOUT:

- **Grouped** — a declaration list EXISTED, so a guessed name could contradict it. That contradiction
  is precisely the orphan [[B-183]] fixed. But choosing an ALREADY-DECLARED source contradicted
  nothing: the author declared it, and taking the next FREE one meant **two plates never landed on
  one input**.
- **Groupless** — there was **no declaration list at all** to contradict. Verified in the owner's own
  export: `live1.vcg` carries `lookGroups: []` and `compositions: []` and the export SUCCEEDED. A
  generated label there is not a claim about anything the author wrote.

⭐ **And a groupless label commits nothing ON AIR — verified, not assumed.** `plateId` is documented as
_"the template's DECLARED `sourceId`, read as the PLATE IDENTIFIER"_
(`packages/shared-ipc/src/channels/sources.ts:370`), and `collectLiveSources` emits
`sourceId: el.routeKey` (`packages/vcg-format/src/live-sources.ts:221`). So the label is a **mapping
key the operator must still bind in CG Control** before anything reaches a producer. Nothing lands
until they do.

### ⚠ This is PARTLY A RE-SCOPE OF [[B-183]], and it should be read that way

[[B-183]] deleted `nextLiveSourceId` **outright** — its own words: _"`nextLiveSourceId` is **deleted**
rather than left unused"_, and `defaultLiveSource` _"drops the `routeKey` parameter entirely (not
merely its default), so the next caller cannot reopen the door"_.

**That removal is what the owner is now feeling, and the grouped/groupless split is the line that
should have been drawn then.** `B-183`'s evidence was entirely about the GROUPED case — a plate holding
`live-1` under a group declaring `l1`/`l2` — and the fix was applied to both. The groupless half of
this item restores a capability `B-183` over-removed; the grouped half is genuinely new.

⚠ **Do NOT implement the groupless half by reviving `nextLiveSourceId` as it was.** It swept
`live-N` scene-wide with no notion of a group, so the moment a group is added it would start handing
out undeclared names again — `B-183` by the back door. Whatever generates the label must know whether a
group is in scope. (See the open question on collisions below.)

### What was MEASURED first — all four, by value (Task A1)

| #   | question                                                      | measured                                                                                                                                                  |
| --- | ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | a new plate INSIDE a group                                    | `defaultLiveSource('p1',100,100).routeKey` ⇒ **`undefined`**                                                                                              |
| 2   | a new plate with NO `lookGroups`                              | **identical** — the canvas tool calls the same factory with no 4th argument and **does not branch on whether a group exists**, so 1 and 2 have one answer |
| 3   | does an UNSET `routeKey` block EXPORT with no group in scope? | **YES — the hole is not real**                                                                                                                            |
| 4   | is a groupless plate's `routeKey` what the operator maps?     | **YES** (see the two anchors above)                                                                                                                       |

**Q3 in full, because the brief asked for it to be ruled out or filed separately.** On a scene with
`lookGroups: []` holding one unset plate, `Exporter.preflight` returns `["live-source-unset"]` at
`severity: 'error'` — which is exactly the set `produce` filters and throws on
(`Exporter.ts:370`) ⇒ **export IS BLOCKED**. `live-source-unset` is raised in DOCUMENT scope, before
and independently of the group block, precisely so it does not depend on a group being present.

⚠ **Control, and it reproduces the owner's own file exactly:** the same groupless scene with
`routeKey: "l1"` yields `codes = []` — which is why `live1.vcg` exported. ⇒ **No sourceless plate is
exporting quietly, and no separate item is filed.**

### ⚠ Rejected, with reasons — recorded so they are not relitigated

- **Always the first declared source** — silently binds two plates to one input, and the error is never
  seen. (The same alternative [[B-183]] rejected, for the same reason.)
- **Keeping `live-N` inside a group** — recreates the orphan [[B-183]] fixed.
- **Restricting the grouped half to "exactly one free source"** — the owner's `livegroup.vcg` declares
  `l1`/`l2`/`l3` across three looks holding 1, 2 and 3 plates; under that restriction **five of the six
  plates would still be manual**, which is the complaint unfixed.

### The owner's evidence, attributed

⚠ Recorded as HIS reading, not as something re-derived here — **the two `.vcg` files were not available
to this session**, so `livegroup.vcg`'s contents below are his report and the `live1.vcg` shape was
reproduced from its stated fields rather than read from the ZIP:

- `live1.vcg` — one plate, `routeKey: "l1"`, `lookGroups: []`, `compositions: []`, export SUCCEEDED.
- `livegroup.vcg` — `group-1` declares `l1`, `l2`, `l3`; three looks holding 1, 2 and 3 plates; every
  look consumed the declared sources **in declaration order**, all six assigned by hand. **The rule
  above reproduces all six.**

### Open questions — RECORDED, not answered

- Is the auto-assignment **STAGED** like every other edit, or applied at creation? (⚠ [[R-059]] takes
  the staged answer for the fit-mode override; whether a CREATION default is the same kind of act is a
  separate question, not a corollary.)
- What happens when a declared source is later **removed** — does the plate revert to unassigned, or
  keep a now-undeclared value and go red under `look-source-undeclared`?
- **Does the surface show that a value came from a DEFAULT rather than from the author?** ⚠ [[B-183]]
  already made the control mark an INVALID value (`(undeclared)`); this is the adjacent question and it
  is the [[B-141]] / [[B-143]] / [[B-144]] family — _"the system knows something and does not say it"_.
  A default the author never typed, presented indistinguishably from one they did, is that pattern
  exactly, and it is the reason `B-183` exists at all.
- 🔴 **ANSWERED by [[B-188]]: it cannot.** The question was _"can a generated label collide with a
  name a group later declares?"_ — a group declares nothing now, so a plate labelled `live-1` stays
  valid whatever group is created later. What a generator must still avoid is another PLATE's key in
  the same look, which `look-source-duplicate` refuses.
- Does _"already used in this look"_ count plates in **nested compositions**, or only direct children?
  (⚠ The look's plates ARE nested — a look is an instanced composition — so this is not academic.)

- **Cross-refs:** [[B-188]] (SUPERSEDES the two-half rule — there is no declaration, so the grouped
  half's premise is gone); [[B-183]] (the removal this partly re-scopes, and the orphan the grouped
  half must not recreate); [[C-028]] / [[B-178]] (the per-look resolution precedent — the authored fit mode already
  resolves PER LOOK, which is the same granularity the grouped half's "in the same look" reads at);
  [[B-141]] / [[B-143]] / [[B-144]] (the family the third open question belongs to); [[R-059]] (the
  staged-vs-live question, answered there for a different act); [[B-186]] (the Designer's tests are not
  typechecked — relevant to whoever implements this).
- **Number:** highest `B-` HEADING across **every** ref was `B-186`; `B-187` … `B-193` returned **no
  headings anywhere** and no forward references (the only tree-wide hits for that range are this
  registry's and `B-183`'s own prose about the range being clear). `git stash list` empty;
  `git worktree list --porcelain` showed this checkout only. **Nothing is implemented by this item.**

---

## [x] B-188 — the group's source DECLARATION stores a fact the plates already carry, and `look-source-undeclared` is the cost of storing it twice ⟨priority: medium — ADOPTED and IMPLEMENTED; `openspec/changes/derive-look-sources`⟩ · ARCHIVED 2026-10-04 (`openspec/changes/archive/2026-10-04-derive-look-sources/`, `RELEASE-0110-01` §0.3)

**The proposal, in the owner's words:**

> _"Instead of declaring sources for a multi-box group in the Designer, we should just define a source
> id for each frame, like a plain plate. The source isn't a fixed thing — the operator decides it in
> CG Control."_

### 🔴 IMPLEMENTED 2026-08-29 (`SOURCE-DECLARATION-DROP-02`) — the owner answered all three, and the change shipped

`openspec/changes/derive-look-sources`. **The three conditions, with the owner's answers verbatim:**

- **(a) [[B-179]] — its PREMISE IS REJECTED, so the blocking condition is discharged rather than
  satisfied.** The owner: _"aspect and fit are per-plate right now and have nothing to do with the
  source — which I think is correct."_ `expectedAspect` is the author's intention for the BOX, not
  a claim about the feed; the real feed wins when known (`resolvePlateAspect`: source `format` —
  source `aspect` — element `expectedAspect` — `assumed`), and [[C-028]] already settled fit per
  element. 🔴 **So there was no per-source property to rehome, and `B-179` is FIXED by consequence
  rather than deleted** — see its own entry, re-scoped, not silently dropped.
- **(b) ORDER — document order of FIRST USE.** The scene's own layers, then each composition in
  array order. **Stable under APPEND, not under deletion**, and pinned as a test in both directions.
  Assignments survive either way: CG Control keys them on `{templateId, plateId}`, never on index.
- **(c) THE TYPO TRADE — accepted, with the soft warning.** `live-source-near-miss`,
  `severity: 'warning'`, in DOCUMENT scope. 🔴 **It must never be promoted to an error** — the
  whole point is to keep the check's benefit without recreating a second copy of the truth. The rule
  is one Damerau edit on the NORMALISED forms (lower-cased, `-`/`_` removed), MINUS a numbering
  exclusion: `l1` vs `l2` share the skeleton `l#` and are silent, because a warning that shouts at
  the owner's own convention is one authors learn to ignore.

**What else the implementation settled, beyond the three answers:**

- The Inspector's control is now the FREE-TEXT box in both cases, with the keys in use offered
  through a datalist. A picker could only ever offer what other plates had already chosen, so under
  a derived model there would be no way to create the first source at all. **Typing is how a source
  comes into existence.**
- `dynamic` is deleted with the declaration, and the ASYMMETRY §1 recorded went with it: the carrier
  flag is computed from field bindings on BOTH paths now, not from bindings on one and a hardcoded
  `false` on the other.
- 🔴 **Section 1's open question about `live-look-bindings.ts` is ANSWERED, by reading it.**
  `resolveLookBindings` iterates `carrier.sources` — the already-derived export — and dedupes
  seats on `producerArg`, the WIRE argument. The declaration appears nowhere in that file, so two
  looks sharing a key still resolve to ONE seat. Had that been false the change would have stopped.
- ⚠ **A trap the deletion opened and closed in the same commit:** `look-source-duplicate` read
  `routeKey ?? ''`, bucketing every UNASSIGNED plate under one empty key. That was harmless only
  because the loop then required the key to be DECLARED, and `''` never was. Removing the
  declaration removed the guard, so two unset plates would have been reported as a duplicate of an
  EMPTY source id — [[B-183]]'s exact defect, through the door this change opened. Skipped now,
  and pinned by a test.

**Discrimination was proved by reverting**, and the result is reported as measured: 42 red across 6
files, of which THREE are structural crashes rather than behavioural disagreements (the reverted
preflight indexes a `sources` array the new fixtures no longer write). See the change's `tasks.md`
4.9 — the honest count is there, not a rounded one.

### 🔴 VERDICT: **ADOPT, WITH THREE CONDITIONS.** The declaration is not load-bearing downstream.

The four readings support it, and one measurement decides it: **what the operator and the bridge
already receive is the DERIVED set, not the declared one.** The declaration is authoring-side
machinery whose only surviving downstream contribution is list ORDER.

**The conditions are in `§ Conditions` below and are not optional** — one of them ([[B-179]]) must be
answered first, because this proposal deletes the only place its answer could live.

### Section 1 — the four readings, by value

**1. `dynamic` has ONE reader, and it is a pass-through. The flag is INERT end to end.**

| where           | what                                                                                                                                                                                                                                            |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| written         | `addLookSource` (`slices/looks.ts:110`) — hardcoded `{ routeKey, dynamic: false }`, always                                                                                                                                                      |
| read            | **`packages/vcg-format/src/live-sources.ts:409`** — `dynamic: src.dynamic`, copied onto the exported carrier. **The only read in the tree.**                                                                                                    |
| read downstream | 🔴 **NONE.** `grep -rn dynamic tools/caspar-bridge/src/` returns only layer-allocation prose ("dynamic ranges", "dynamic pool") — **the bridge never mentions the flag.** `apps/runtime/src` has one hit, a `MockRuntime` fixture _writing_ it. |

⚠ And its docstring claims a consumer that does not exist: `live-source.ts:95-104` says _"**The bridge
needs this** to know whether `sourceId` is the FINAL answer or merely the authored default"_. Nothing
reads it.

⚠ **A latent asymmetry, recorded because deleting the declaration would silently erase it:** the
GROUPLESS path computes the flag from field bindings (`dynamic: roles?.has('fill') ?? false`,
`live-sources.ts:228`) while the GROUP path hardcodes `false` (`:409` ← `addLookSource`). So a
look-group template whose plate is retargeted by a field binding already exports `dynamic: false`.
That is the same _"nothing writes this field"_ shape as [[B-178]] and [[B-179]], one field wider — and
it **costs nothing today only because nothing reads it.** If a reader is ever added, it is a defect on
arrival.

**2. CG Control consumes the CARRIER, never the declaration.** `lookGroups` does not appear anywhere
in `apps/runtime/src/` or `tools/caspar-bridge/src/` — verified, zero hits. The operator surface reads
`info.liveSources.sources` (`LivePlatesSection.tsx:118`, `Inspector.tsx:453`,
`useTemplatePicker.tsx:197`, `LooksBindingsSection.tsx:234/256`), i.e. `TemplateInfo.sources`, which is
the EXPORTED `LiveSourceDeclaration[]`. ⇒ **the change is authoring-side; the operator surface and the
bridge are already downstream of a derivation.**

Fact 3 of the brief re-verified at both anchors: `sources.ts:370` does document `plateId` as _"the
template's DECLARED `sourceId`, read as the PLATE IDENTIFIER"_, and `live-sources.ts:221` does emit
`sourceId: el.routeKey`.

**3. Everything that reads `lookGroups[].sources` — the complete set, five readers, four of them
authoring-side:**

| reader                                             | what it does                                                                  |
| -------------------------------------------------- | ----------------------------------------------------------------------------- |
| `LooksSection.tsx:55` (`SourcesPart`)              | the `+ Source` list the author adds to / removes from                         |
| `StyleSection.tsx:660`                             | the Inspector `source` picker's option list                                   |
| `live-source-preflight.ts:493-497`                 | `look-source-undeclared`'s `declared` set **and** its message's declared list |
| `LookGroupSchema.superRefine` (`looks.ts:139-152`) | refuses a source declared twice                                               |
| `vcg-format/live-sources.ts:380-409`               | 🔴 the **only** one that reaches anything outside the Designer                |

**4. 🔴 THE MEASUREMENT THAT DECIDES IT — the export already reduces the declaration to the used set.**
`collectLookCarrier` on the owner's scene shape (3 looks using `l1` / `l1,l2` / `l1,l2,l3`):

| declared            | carrier `sourceId`s                                              |
| ------------------- | ---------------------------------------------------------------- |
| `l1,l2,l3`          | `["l1","l2","l3"]`                                               |
| `l1,l2,l3,`**`l9`** | `["l1","l2","l3"]` — 🔴 **`l9` is DROPPED**                      |
| `l3,l9,l1,l2`       | `["l3","l1","l2"]` — order follows the DECLARATION, minus unused |

The loop skips any declared source with no rect in any look (`if (rect === undefined) continue;`,
`:388`), and `rectsByLook` is populated only for plates whose `routeKey` **is** declared (`:339`).
Since the preflight refuses undeclared plates, `used ⊆ declared`, therefore
**carrier ≡ used ≡ the derived set.**

⇒ **The declaration contributes exactly ONE thing downstream: the ORDER of the operator's list.**
Everything else about it is an authoring-time constraint on the Designer.

### Section 2 — the questions, answered from the code

- **Ordering.** Today the operator's list is in the author's DECLARATION order (measured above:
  `l3,l9,l1,l2` ⇒ `l3,l1,l2`). Derived, it would need a defined order — document order of first use is
  the obvious one. ⚠ **It is stable under APPEND and not under deletion**: removing the plate that
  first used a key moves that key later. **Assignments survive regardless** — they key on
  `{templateId, plateId}` (`sources.ts:715`), never on index — so the cost is the operator's list
  visibly reordering, not a lost mapping. **This is condition (b).**
- **A typo.** 🔴 **This is the one real loss, and it must be accepted deliberately rather than
  discovered.** Today `cam1` for `cam-1` is `look-source-undeclared`, an exact, cheap, hard error that
  names the plate. Derived, it silently becomes a fourth source the operator sees and must map — the
  system knowing something (that this key is used by exactly one plate and resembles another) and not
  saying it, which is the [[B-141]] / [[B-143]] / [[B-144]] family. **Arguing the other way:** the
  declaration only catches a typo because it is a second copy of the same fact, and a second copy is
  what golden rule 6 and [[B-100]] / [[B-101]] exist to warn about — the check and the defect class are
  the same mechanism. A derived world can still warn (a key used by exactly one plate, near-matching
  another), but that is a HEURISTIC where today's is EXACT. **Honest verdict: derivation is more
  honest about what the data IS, and less helpful about one class of mistake. Condition (c).**
- **Renaming — 🔴 THE BRIEF'S PREMISE IS WRONG, and it inverts this argument.** The brief says a rename
  is _"one edit today, N plate edits after"_. **There is no rename today.** The store has only
  `addLookSource` and `removeLookSource` (`slices/looks.ts:103,120`); no `renameLookSource` exists
  anywhere; and `LooksSection.tsx:35` states it as policy — _"The routeKey is FIXED at declaration (no
  in-place rename): a rename would have to rewrite every referencing plate in every look, and a missed
  one is a dangling reference that surfaces only at export."_ So `l1` → `cam1` today is **N plate
  edits PLUS two declaration edits, with a window in which the scene is red.** Derived it is N plate
  edits. ⇒ **renaming is a cost the declaration ADDS.**
- **Declared but unused.** Possible today, and **nothing downstream depends on it** — measured above,
  it is dropped at export. It is purely an authoring affordance (declare the inputs up front, build
  looks against them). Derivation removes that workflow; the item records it as a real, small loss.
- **[[R-059]] is UNAFFECTED.** Its override key is `{templateId, plateId, sourceId, fitMode?}` and
  `plateId` is the carrier's `sourceId` — which is already derived. Deriving the list changes no key
  it uses.
- **`.vcg` format.** Removing `lookGroups[].sources` is a scene-format change. Under `P-031`'s
  compatibility floor no shim is owed before first delivery, and the precedent is in this very schema:
  [[B-178]] deleted `fitMode` from `LookSourceSchema` on the reasoning that _"a stored scene carrying
  the key simply has it stripped by zod at load"_. **What would break at the plant: nothing that is
  already imported.** CG Control holds `TemplateInfo.sources` from import time; a template is only
  re-derived when re-imported, and because carrier ≡ used the re-derived set is **identical in
  content** — only possibly in ORDER. Assignments are keyed by `plateId`, so they survive the reorder.

### Section 1 Q4 / the [[B-179]] collision — 🔴 THIS IS CONDITION (a), AND IT BLOCKS

[[B-179]] exists because `LookSource.expectedAspect` is never written, so a look-group template exports
no aspect and the take's mismatch refusal is disarmed. `looks.ts:92-94` states its two possible fixes:
_"it needs **either a writer here or a hoist from the element** with a refusal when two looks' elements
disagree."_

**The declaration is the natural home for a per-FEED property** — an aspect is a property of the feed
and cannot differ between looks, which is exactly why `looks.ts:35` keeps `expectedAspect` there and
why [[B-178]] moved `fitMode` OUT (a fit is per-box, an aspect is not).

⇒ **This proposal deletes the "writer here" option outright.** It does not merely interact with
[[B-179]] — it decides it, in favour of the hoist. **[[B-179]] must therefore be decided FIRST, or
adopted here as decided-by-consequence and said so out loud.** It is not decided in this item.

### § Conditions

- **(a)** [[B-179]] answered first — the hoist-from-element mechanism, with its refusal when two looks'
  plates disagree about one feed's aspect. Without it, adopting this deletes the aspect's only home.
- **(b)** A defined and documented ORDER for the derived list (document order of first use), with the
  reorder-on-delete behaviour stated where the operator can find it.
- **(c)** The typo trade accepted explicitly — either a replacement warning, or a recorded decision
  that near-miss keys become the operator's problem. **Not left to be discovered.**

### ⚠ Supersession

**If adopted, this SUPERSEDES [[B-187]]'s two-half rule** (grouped = next free declared source in that
look; groupless = a generated label), because grouped and groupless collapse into one case: there is no
declaration to be contradicted anywhere, so the groupless answer becomes the only answer. `B-187` is
filed at `docs/prd/bugs-designer.md` — **anchor verified**, and it remains correct as written **until**
this item is adopted. ⚠ [[B-183]] is unaffected either way: a plate must still be pointed at something
deliberately, and `live-source-unset` is document-scoped and needs no group.

### Open questions — RECORDED, not answered

- Does the Looks panel keep a source list at all afterwards — read-only, derived, as an overview? Or
  does the section lose its first half entirely?
- Does anything still need "declare before you author", and if so what replaces it?
- The `dynamic` asymmetry above: delete the field with the declaration, or fix the group path's writer
  first so the history is not lost? (Nothing reads it either way.)
- Does the Looks panel's stated guarantee survive derivation — _"two looks referencing the same source
  start on the same input"_? On the face of it yes: `l1` in look-1 and `l1` in look-3 are one key
  whether or not a declaration lists it, and seats dedupe on the resolved WIRE ARGUMENT
  (`live-look-bindings.ts`, per `looks.ts:31`), not on the declaration. **Read that file before
  relying on this** — it was not opened for this item.

- **Cross-refs:** [[B-179]] (condition (a) — this proposal deletes its only home and decides it by
  consequence); [[B-183]] (unaffected — unset is document-scoped); [[B-187]] (superseded if adopted);
  [[R-059]] (unaffected — its key is already derived); [[C-028]] / [[B-178]] (the precedent for moving
  a field OFF the declaration, and for deleting one under the compatibility floor);
  [[B-141]] / [[B-143]] / [[B-144]] (the family the typo trade belongs to).
- **Number:** highest `B-` HEADING across every ref was `B-187`; `B-188` … `B-195` returned **no
  headings anywhere** and no forward references (the only tree-wide hits are this registry's own prose
  about the range being clear). `git stash list` empty; one worktree. **Nothing is implemented.**

## [x] B-190 — every project package carries the WALL CLOCK in its first zip header, so "byte-identical re-export" is a guarantee that holds about 99 % of the time ⟨priority: medium — a determinism guarantee that fails at random, and the failure surfaces as an unrelated gate red⟩ — filed AND FIXED 2026-08-31 (`SKEW-HOLD-01`, found as a gate red)

**Observed 2026-08-31** as a red `pnpm gate` on a commit that touched neither `@cg/vcg-format` nor
anything it depends on: `packages/vcg-format/tests/project-package.test.ts` — _"re-packing the same
input is byte-identical"_ — failed with two 2033-byte archives differing at **byte 10**, which is the
DOS **last-modified time** field of the archive's FIRST local file header. It passed on the next run,
and CI passed on the same tree, which is exactly the shape of the defect.

**Mechanism, established from the code and reproduced.** `writeZip` (`packages/vcg-format/src/zip.ts`)
pins `date: FIXED_DATE` on every entry it adds — and JSZip then materialises the intermediate
DIRECTORIES of every asset path (`assets/`, `assets/image/`) as entries of its own, stamped with
`new Date()`:

```
assets/            dir=true   date=<now>
assets/image/      dir=true   date=<now>
assets/image/x.png dir=false  date=2024-01-01T00:00:00.000Z
```

Those directory entries sort FIRST, so the wall clock sits at the top of the file. DOS time has
**2-second** resolution, so two packs of identical input agree whenever they fall inside the same
tick and differ whenever they straddle one — a probe that packed the same fixture 200 times found
**189 of them** differing from the first, all at byte 10, the difference appearing at the moment the
clock crossed an even second.

🔴 **The product consequence is not the flaky test.** `docs/designer-guide/README.md` promises
_"re-exporting the same scene produces a byte-identical archive"_ and `phase-4` names it a CI-verified
property; a `.vcg` or `.cgproj` whose bytes change with the clock breaks content-hash dedupe, makes
two exports of one scene look like two different files to any store keyed on the hash, and turns a
signature over the archive bytes into something that depends on WHEN it was packed. Only the flake
was ever visible, because nothing else compared two packs.

**Fixed** by pinning after the fact rather than at each `file()` call — the loop reaches every entry
the archive will actually contain, including the ones nobody asked for:

```ts
for (const entry of Object.values(zip.files)) entry.date = FIXED_DATE;
```

**Pinned** by a test that turns the coin-flip into a statement — `B-190` in `project-package.test.ts`
fakes ONLY `Date` (never the timers JSZip's own async pipeline runs on), moves the clock four seconds
between two packs, and asserts the bytes do not notice. Verified RED against the unfixed writer and
green after, with the whole package suite run three times.

- **Cross-refs:** [[B-104]] / `D-150` (the project package this guarantees), [[B-188]] (the previous
  `@cg/vcg-format` item — unrelated mechanism, same file family).
- **Number:** highest `B-` HEADING across every ref was `B-189`; the registry's dated pointer said
  _"Next free after this session is `B-190`"_ — headings and pointer agreed, so `B-190` is taken here
  and the next free becomes `B-191`.

---

## [~] B-217 — a canvas video went BLANK after look switches and undo, and a brand-new video rendered nothing; the reported blank is NOT reproduced, and three defects in the seam it went through are closed in code ⟨priority: high — the canvas misrepresents the composition and the owner's only cure is a reload⟩ — FILED 2026-09-04 from `DESIGNER-FIX-0902` §1; the three mechanisms CLOSED IN CODE the same day; the owner's specific blank still OPEN; Linux `gate:e2e` DISCHARGED for `48ef55ce` — <https://github.com/yasermostafaee/cg/actions/runs/33910015631> (`E2E (Playwright)` RAN, 601 s, `success`)

— owner decision 2026-10-14 (DESIGNER-DECISIONS Q17): **stays open.** The owner has seen it since early September (2026-10-14); waiting for the browser console lines (F12) the next time it happens in the browser Designer.

**Repro (owner, 2026-08-30):** a LOOKS template with a video used as the background. Several look
switches through the `Active look` picker, then some `Ctrl+Z`.

**Expected:** the canvas keeps painting the video at the playhead's frame, through every switch and
every undo; a video added afterwards paints too.

**Actual:** the background video stopped rendering on the canvas. `Ctrl+Z` did not bring it back.
Adding a brand-new video rendered nothing either. The Inspector's own thumbnail rendered the same
asset correctly the whole time. Saving and reopening the project cured it. The element read healthy
(`X 0 Y 0 W 1918 H 1080`, opacity 100 %, visible, full range, `duration 8.00 s`, `on hold: Loop`,
`3721366285-preview.mp4` 898×506 conformed 29.97→50 fps).

### What was already narrowed, and is not re-derived here

Reopen cures ⇒ the document is intact: runtime VIEW state. The Inspector thumbnail is fine ⇒ file,
decode and element data are fine: only the canvas layer is dead. A NEW video is blank too ⇒ the
broken thing is SHARED, not per element. Undo does not restore it ⇒ it is not in undoable state.
So the search is for something released across a composition unmount and never re-acquired.

### 1. The WebGL hypothesis — dead by inspection, nothing to listen for

The Designer canvas has **no WebGL context anywhere**: the only `getContext` calls in
`apps/designer/src/renderer` and `packages/template-runtime/src` are `2d` (the snap-grid probe, the
canvas ruler, the video converter's frame reader). The canvas is a DOM iframe rendering `<video>`
elements through `@cg/template-runtime`. There is no `webglcontextlost` to fire, so the hypothesis
is dropped on that evidence rather than on a listener that stayed quiet.

### 2. MEASURED — a video inside a look PLAYS in the static canvas after one hide/show

The instrument, `apps/designer/tests/e2e/video-looks-blank.spec.ts`, walks the report against the
real canvas: a root background video, a multi-frame group, two looks with a plate each and a second
video INSIDE look-1, four look switches, a scrub, a nudge + two undos, a second round trip, a new
video — sampling the visible `<video>` at every stage (blob src, decoded, at the playhead's mapped
time, paused, rate 1, and visible pixels when drawn). Pre-fix, three stages failed and all three
were the same fact:

| stage                                        | measured                                                  |
| -------------------------------------------- | --------------------------------------------------------- |
| in-look video after ONE hide → show          | `paused: false`, `currentTime` 3.38 s — **PLAYING**       |
| after four more switches                     | still playing, looped (`currentTime` 0.455 s)             |
| after a scrub to frame 150 (should be 3.0 s) | `currentTime` 1.086 s, playing — **the playhead lost it** |
| after an undo (a rebuild)                    | paused at 2.0 s, renders — the rebuild "cures" it         |
| root background video, every stage           | fine                                                      |
| a brand-new video                            | fine                                                      |

**Mechanism.** `B-150`'s `LookMediaPark` (`look-media.ts`, `e04760e0`, 2026-08-21) parks the
content of a hidden look and, on the way back, calls `driver.resume()` on every member it recorded.
It recorded every parked member **unconditionally**, and `VideoDriver.resume()` /
`LottieDriver.resume()` are continue-OR-START: `if (destroyed || running || settledHold) return;
running = true; handle.play()`. The ticker and sequence drivers refuse a resume when they were not
running; the two media drivers do not. The Designer canvas never plays, so every driver there is
idle — one look switch away and back was enough to set the clip playing, and `positionAt()` (the
playhead's positioning, `D-135` §5) is a no-op for a running driver, so scrubbing no longer moved
it until the next rebuild made a fresh, idle driver.

**Fix.** `ParkableDriver` gains `isRunning()` (implemented on the video, Lottie, ticker and
sequence drivers), and `#park` records a member as owing a resume **only when the pause actually
stopped a running driver**. On air nothing changes: a running driver is still recorded and still
resumed in place. RED-first: with the unconditional add restored, the new park test fails at
_"still a paused frame after hide → show: expected false to be true"_.

### 3. READ — the park's membership was asked of a node the preview's pool had detached

The video registered its build-time `media` node with the park, and the park asks `contains()` of
that node. The Designer preview pools every live `<video>` across a rebuild and transplants it over
the freshly built one (`preview.ts` `reconcileVideos`, `D-128` Phase 3) — so from the first rebuild
on, the registered node is detached, `contains()` is false for every root, and the member is never
parked or silenced again. `B-137` gave the driver a `live()` resolver for exactly this swap; the
park now registers `node: () => live()` and `audio: () => live()`, and `LookMediaMember` accepts a
getter. Pinned by a transplant-in-miniature test: an UNMUTED replacement node inside the hidden look
is silenced by the next reassert. Editor-only in consequence (the playout page never transplants),
and it is what MASKED §2 after the first rebuild in the instrument's stage 6.

### 4. READ — the pool re-adopted a node with a TERMINAL media error, forever

`harvestVideos` pooled every `<video>` node and `reconcileVideos` transplanted it back whenever the
element id and asset matched — **with no look at `media.error`**. A node whose media hit a terminal
error (the seek-fragile decode class `video-poster.ts` documents, a revoked blob URL) is a corpse,
and pooling it puts the corpse back on screen after EVERY rebuild: the transplanted node carries
`data-cg-poster-armed="1"` so the asset walk never re-arms it, and nothing in the static canvas
ever rebuilds it — the driver's `recover()` runs only while a driver is running, which the canvas
never is. **That is the one shape in this seam that survives `Ctrl+Z` and is cured only by a
reload** — the owner's signature for the EXISTING video. The pool now drops a dead node at harvest
and refuses one at reconcile, so the fresh node takes over and gets a normal src + poster. Pinned
on the generated preview source (`preview-video-pool-dead-node.test.ts`), the contract style
`preview-video-poster-guard.test.ts` established; a real terminal error is not reproducible with
the committed fixtures, and that limit is stated rather than papered over.

### 5. Ruled out, with the reason

- **A stuck rebuild** (`busy` never released, every later `scene-replace` coalesced away — which
  would leave src-less fresh `<video>` nodes on screen and never draw a new element): the only
  awaits between the harvest and the asset walk are `runtime.ready` (`document.fonts.ready`) and
  `runtime.update()`, and `update()` contains no `await` at all.
- **Revoked blob URLs held by the renderer's cache**: the bridge revokes every asset URL on
  `projects.activeChanged`, and the renderer's `assetUrlCache` is cleared only while the Assets
  panel is mounted — a real hole, but the handle-tier Save the owner uses never re-emits
  `activeChanged`, and nothing in a look switch or an undo does either. Recorded here as a latent
  gap (a project switch with the panel closed, same-content asset ids); not this defect's path.
- **Duplicate element ids across look instances** (the pool is keyed by element id): each look is
  its own fresh composition (`looks.ts` `addLook`), and paste re-ids, so ids do not repeat.

### When it started

§2 began with `e04760e0` (2026-08-21, `B-150`'s park). §4 dates from `D-128` Phase 3 (the pool,
July). The single-clock reorder (`a7976e14`, 2026-09-01) landed AFTER the 2026-08-30 report and is
not on this path; `C-028` (2026-08-25) touched the plate fit payload only; `B-188` (2026-08-29)
touched look SOURCES only. The report cannot be blamed on either recent seam change.

### What is NOT closed — and what would close it

The instrument does not reproduce the owner's blank with the committed fixtures in headless
Chromium: the root background rendered at every stage, and so did a brand-new video. §4 explains a
persistent blank for the EXISTING video once a node dies; it does not, on its own, explain a NEW
video rendering nothing — unless the new video's own poster load failed on the same asset, which a
console line would have shown. **The owner's project (`livegroup`) is not in the repo and not on
this host's disk**, so the walk was against fixtures. To close: open that project with the console
visible, repeat the switches and undos, and report (a) whether the background video is INSIDE a
look's composition or at the root, and (b) any `[cg-preview]` / `[cg]` console line. Until then
this stays `[~]`: three defects closed in code, the reported blank filed and open.

- **Regression tests:** `packages/template-runtime/tests/looks-media-park.test.ts` (three `B-217`
  pins: never-started stays paused across a round trip; a running driver is still resumed; a
  transplanted node is still silenced), `apps/designer/tests/preview-video-pool-dead-node.test.ts`,
  and the instrument `apps/designer/tests/e2e/video-looks-blank.spec.ts` (fourteen stages, all
  green post-fix; three RED pre-fix).
- **Cross-refs:** [[B-150]] (the park), [[B-137]] (the `live()` resolver this reuses), `D-128`
  Phase 3 (the pool), `D-135` §5 (the playhead owns the canvas frame), [[B-218]] (the sibling
  Designer report of the same day).
- **Number:** highest `B-` HEADING across the three bug files was `B-216`; the registry's dated
  pointer said _"Next free after this session is `B-217`"_ — headings and pointer AGREE, so `B-217`
  is taken here.

---

## [~] B-218 — "keep aspect / free" was ONE flag for every plate in every look: setting one box to FREE freed all of them ⟨priority: medium — a per-plate control that silently reaches every other plate⟩ — FILED AND CLOSED IN CODE 2026-09-04 (`DESIGNER-FIX-0902` §2; `openspec/changes/aspect-lock-live-source/` 3.5–3.7); Linux `gate:e2e` DISCHARGED for `48ef55ce` — <https://github.com/yasermostafaee/cg/actions/runs/33910015631> (`E2E (Playwright)` RAN, 601 s, `success`)

— owner decision 2026-10-14 (DESIGNER-DECISIONS Q4): **(a)** — keep-aspect is NOT saved: every plate opens locked (`aspect-lock-live-source` task 3.7).

**Repro (owner, 2026-08-30):** a two-box look. Select one box, press its `keep aspect` toggle to
`FREE`.

**Expected:** that box resizes freely; the other box keeps its aspect; boxes in other looks are
untouched.

**Actual:** every box in the look reads `FREE`, and so do the boxes in the other looks.

**Evidence already measured:** in `livegroup.vcg`'s exported `template.json`, `aspectLock` has
ZERO occurrences while `expectedAspect` sits on every plate — the lock state was not per element.

### Which kind of defect it was — established before anything was fixed

🔴 **Genuinely ONE app-level flag, by design, not a per-element value with a shared write path.**
`store-core.ts:183` declared `aspectLockEnabled: boolean` with a docstring arguing for exactly
this: _"Per author, not per plate. A per-plate session flag would be invisible state whose extent
the author cannot see."_ — `D-155`'s third reason, spelled the same way in the in-flight change's
`designer-live-source` delta, in `StyleSection.tsx`'s `AspectRow` (which read the one flag), in
`Gizmo.tsx:457-460` (the lock condition `video-placeholder` + `expectedAspect` + the flag — the
anchor the brief gave as `~:455` had drifted by two lines) and in `ArrangementsSection.tsx`, whose
`CELLS` fields read the SAME flag as "one value, two surfaces". So the fix is the other design, not
a plumbing repair: the report is the design's own argument measured the other way round — the
shared flag was the invisible state, because an author freeing one box could not see that every
other box changed with it, and the toggle beside the SELECTED plate showing that plate's own state
is the visible extent.

### The fix

- `aspectLockOff: ReadonlySet<string>` replaces the boolean — the set of lock KEYS whose lock is
  OFF; absent ⇒ locked, so the default and every plate after a reopen need no entry.
- `isAspectLocked(state, key)` (`slices/view.ts`) is the ONE predicate the gizmo, the aspect row
  and the `CELLS` fields ask; `setAspectLock(key, enabled)` takes the key.
- A plate's key is its element id. The arrangement `CELLS` fields, which constrain a different
  quantity (the box composition's resolution aspect, `lockedCellEdit`) and can no longer ride a
  plate's toggle, get a toggle of their own beside the cells, keyed by the arrangement's id.
- Still session-only. `D-155`'s two reasons for keeping it out of the scene stand.

### ⚠ Should it PERSIST? — answered separately, and NOT done

It does not survive an export today, and after this fix it still does not. Persisting the per-plate
choice would be a **format change**: a schema field on `video-placeholder` in `@cg/shared-schema`,
an export path in `@cg/vcg-format`, and a value the runtime never reads — `D-155`'s reason 2. It is
therefore not made silently here. Recorded as the owner's open decision (tasks 3.7); the
recommendation is to leave it session-only unless authors report re-freeing plates after every
reopen.

- **Regression tests:** `apps/designer/tests/aspect-lock-per-plate.test.ts` (five store pins:
  default locked with no entry, freeing one leaves the rest locked, re-locking removes only its
  own entry, no-op writes do not churn, scene/dirty/undo untouched);
  `resize-edge-snap.dom.test.ts` now calls `setAspectLock('plate', …)`; scenario-level
  `apps/designer/tests/e2e/aspect-lock-per-plate.spec.ts` (green on Windows, 2026-09-04).
- **Not touched, deliberately:** [[D-155]] (the lock's justification — corrected in place, not
  reopened), [[B-175]] (the fixed-corner pin), [[B-185]] (the handle drift — ACCEPTED and PARKED
  by the owner; nothing here changes the resize solve).
- **Cross-refs:** [[D-155]], [[D-147]] (the aspect declaration), [[B-217]] (the same day's other
  Designer report).
- **Number:** taken immediately after `B-217` in the same sweep; `git grep -n "B-218"` returned
  nothing anywhere before this heading was written.

## [x] B-219 — deleting a look leaves an ORPHAN composition the Looks panel does not mention, and the next `+ Look` is named `look-1` again ⟨priority: medium — two panels contradicting each other in one frame⟩ — FILED AND CLOSED IN CODE 2026-09-05 (`DESIGNER-FIX-0905` §5; `openspec/changes/inspector-state-over-prose/` 5.1–5.4); Linux `gate:e2e` DISCHARGED for `c305f9ad` — <https://github.com/yasermostafaee/cg/actions/runs/33921378832> (`E2E (Playwright)` RAN, 621 s, `success`) — archived 2026-10-04 (`openspec/changes/archive/2026-10-04-inspector-state-over-prose/`); status corrected by DESIGNER-TRIAGE-01

**Current contract supersedes this historical fix (owner, 2026-11-03; [[D-195]]):** Look lifecycle
now belongs only to the Compositions panel, and deleting a registered Look atomically deletes its
registration, home instance and backing composition. The material below records the earlier reusable-
orphan model and its then-valid evidence; it is not the current product behaviour.

**Repro (owner, screenshot):** a multi-frame group with three looks. Remove all three from the Looks
section.

**Expected:** the two panels agree about what exists, and the author can get the authored looks
back or knows how to be rid of their leftovers.

**Actual:** the Compositions panel lists `comp1`, `look-1`, `look-2`, `look-3`; the Looks section
reads **"No looks yet."** — in the same frame. Pressing `+ Look` creates a look named `look-1`,
unrelated to the leftover `look-1`, so the orphans must be deleted by hand.

### 🔴 Established BEFORE fixing — what a colliding default name actually did

Three readings were possible, in rising order of harm: (1) a second entry appears — clutter; (2)
the new look reuses the orphan's entry; (3) 🔴 the new look silently ADOPTS the orphan's content,
arriving pre-populated with an old look's plates. The third had not been reported, which is why it
was measured rather than assumed. **Measured on `e02215c5` by the first version of
`apps/designer/tests/looks-orphan.test.ts`: case (1).** `addLook` built a fresh composition with a
fresh id (`comp-N`, skipping existing ids) and no layers, named it `look-1` because `freshLookId`
counted only `group.looks`, and left the orphans untouched. No reuse, no adoption — but in the
Compositions panel a second `look-1` beside the first is indistinguishable from either.

### Which model — private storage, or a reusable object?

**A reusable object a look points at, by design.** `looks.ts` `removeLook`'s docstring and the trash
button's title: _"its COMPOSITION stays in the project (the authored sub-scene is recoverable work,
listed in the Compositions panel — deleting it is the author's separate, explicit act)"_. So the
orphan is not the bug. **The bug is that nothing said so at the moment it mattered, and nothing let
the author reuse it.**

### The fix — in that model, with no cascade

- `freshLookId` avoids every existing composition NAME and id as well as every look id: after
  removing `look-1`…`look-3` the next look is `look-4`.
- `addLookFromComposition(compId)` — the reuse door: instances an existing composition full-frame
  in the group's home document and registers it, through the SAME `registerLook` path `addLook`
  takes for a fresh one. A composition named `look-N` whose id is free comes back as `look-N` (the
  id reaches the export). `detachedLookCompositions(scene)` is the list it is offered from: every
  composition the size of the home document that is not the home, not already a look, and nestable
  without a cycle (`compositionClosure`, the same reachability "Add to composition" uses; a
  box-sized composition is not offered for a full-frame job).
- The Looks section lists them under **Compositions that can become a look**, each with **Make it
  a look**; `removeLook` raises a notice naming the composition that stays and both doors.
- **No cascade.** Deleting a composition may take hours of authoring with it; it stays the author's
  own act in the Compositions panel, one undo step like every other scene write. Removing a look is
  undoable and never deletes a composition (pinned).

- **Regression tests:** `apps/designer/tests/looks-orphan.test.ts` (eight store pins: the orphans
  survive with their plates; the notice; `look-4`, empty, orphans untouched; the offered list
  excludes the home and a box; restore = same id, same composition, plate back, no new
  composition; a non-id-shaped name keeps its name; the refusals; undo), `looks-orphan.dom.test.ts`
  (the panel says both things in one frame; the button registers through the store),
  `e2e/look-orphan.spec.ts` (the walk).
- **Cross-refs:** [[D-152]] (looks), [[D-159]] (the same prompt's prose-to-state work, which the
  Looks section's wording rode in on), [[B-217]] (the look park — the other same-week Looks
  defect).
- **Number:** highest `B-` HEADING across the three bug files was `B-218`; `git grep -n "B-219"`
  returned only the registry's own "Next free" pointer (the documented false positive). The dated
  pointer reads `B-219` — headings and pointer AGREE.

## [x] B-220 — eight Designer strings still describe the retired mask "hole" ⟨priority: low — five of them are in a section the Inspector never mounts⟩ — FILED AND CLOSED IN CODE 2026-09-05 (`DESIGNER-FIX-0905` §1; `openspec/changes/inspector-state-over-prose/` 1.1–1.4); Linux `gate:e2e` DISCHARGED for `c305f9ad` — <https://github.com/yasermostafaee/cg/actions/runs/33921378832> (`E2E (Playwright)` RAN, 621 s, `success`) — archived 2026-10-04 (`openspec/changes/archive/2026-10-04-inspector-state-over-prose/`); status corrected by DESIGNER-TRIAGE-01

`D-158` recorded six Designer strings that still described the hole the page no longer punches
(`a7976e14`, `single-clock-look-switch`) and left them alone. The owner then photographed two of
them in the Live Source / fit and Frame panels — _"the hole paints nothing on air, and the picture
is composited on a layer behind it… the frame sits entirely outside the hole"_.

### Verdict on every string, checked against the tree on 2026-09-05

| where                                                            | verdict                                                                                                                                                                                                                                               |
| ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ArrangementsSection.tsx` mode label `Fade — the mask dissolves` | STALE and never true in code: the arrangement transition modes are implemented nowhere in the runtime or the bridge, and the whole section is compiled but **not rendered** (`InspectorPanel.tsx:92` — disabled 2026-08-19). Rewritten.               |
| `…` move hint _"drifts the picture off its hole"_                | ACCURATE IN SUBSTANCE (the CSS box and the CasparCG tween must share one curve) with the wrong noun — "away from its frame and title". Unreachable.                                                                                                   |
| `…` callout _"declares no hole and punches none"_                | STALE: a plate in a stamped scope declares no box, so no picture is seated. Unreachable.                                                                                                                                                              |
| `…` _"the hole is that fraction of whatever cell"_               | STALE: the picture is composited into that fraction. Unreachable.                                                                                                                                                                                     |
| `…` _"the plate is a hole filled edge-to-edge"_                  | STALE, and only under `cover`: under `contain` the margin shows the page. Unreachable.                                                                                                                                                                |
| `StyleSection.tsx` Live Source hint (the owner's #1)             | STALE: no hole, the page is composited BELOW the pictures, nothing on the page can reach one. Relocated to the panel's `i`, corrected; the constraints moved onto the withheld controls.                                                              |
| `StyleSection.tsx` Frame hint (the owner's #2)                   | TRUE IN EFFECT, wrong mechanism: the frame IS painted by the template and never covers the picture — because it is painted on the page just outside the rect, below the picture. Relocated to the `i`; the width-0 state moved onto the colour field. |
| ADDITIONAL — `live-source-preflight.ts` ×5                       | not in `D-158`'s list: the stamped-scope refusal ("declares no hole … punches none"), the animated refusal ("a moving hole would slide off the source behind it"), three overlap refusals ("overlapping holes"). All rewritten.                       |

The owner's two are `D-158`'s #6 and #7 — among the six, not additional. Nothing described a hole
the Designer still composes with: the Designer never composed with one; the mask was the
runtime's, and the runtime is untouched by this fix (the authorisation boundary).

- **Also:** the unset refusal read _'Live Source "Live Source" has no source'_ for a plate still
  wearing the factory name — the kind repeated as a name. It reads _"The unnamed Live Source at
  (x, y) has no source"_ now (`plateRef`, keyed on `DEFAULT_LIVE_SOURCE_NAME`). Not a collision with
  `PLATE-SOURCE-01` / [[B-183]]: that was a VALUE the author had not accepted; this is a NAME the
  factory gave.
- **Regression tests:** `apps/designer/tests/live-source-inspector.dom.test.ts` asserts the panel
  and the `i` carry no "hole" and describe the page below the pictures; `e2e/live-source.spec.ts`
  the same at browser level.
- **Cross-refs:** [[D-158]] (the list), [[B-195]] (the audit that established the reorder's answer),
  [[B-197]] (rounded corners on a plate — adjacent, untouched), [[D-159]].
- **Number:** taken immediately after `B-219` in the same sweep; `git grep -n "B-220"` returned
  nothing anywhere before this heading was written.

## [x] B-249 — a per-composition export writes an `entryCompositionId` the package does not contain ⟨priority: low — nothing reads it today, which is exactly why it will be trusted by whatever reads it next⟩ — FILED 2026-09-15 by `TIMING-WIRE-22 · DELTA B1.5` — `openspec/changes/archive/2026-10-21-designer-fix-02/`

— **Closed in code (DESIGNER-FIX-02):** `scopeSceneToComposition` OMITS the field (not rewritten);
the project keeps its own. ⚠ The "nothing reads it" premise no longer held: `D-163`'s
`pageListsOf` (`shared-schema/src/page-lists.ts`) reads the entry composition's page lists by this
id — with a `filter`, so a miss was already "not found", but an export of a composition that NESTS
the project main would have handed it a nested panel as the entry. Tests:
`per-composition-export.test.ts` › "B-249 — …" (the scoped scene AND the unpacked `template.json`),
`operator-steps.test.ts` › "B-249 — pageListsOf resolves the ENTRY by id, and a miss is NOT FOUND".

**What:** A Designer per-composition export flattens the chosen composition into the scene ROOT
and carries the compositions it NESTS in `compositions` — but it copies the project's
`entryCompositionId` through unchanged, and that id names the composition that was just
flattened away. Measured on the plant's saved records (`~/.cg-runtime/bridge-templates/`,
2026-09-15): `میان‌برنامه (روی آنتن)` carries `entryCompositionId: 'comp-irib'` while
`compositions` holds only `comp-irib-t/g/b`; `آرم (روی آنتن)` carries `'comp-logo-bug'` with
`compositions: []`.

**Why it is worth a number even though nothing breaks today:** a dangling id is a lie that reads
as data. `TIMING-WIRE-22`'s first resolver trusted it — `find(entryId) ?? comps[0]` — and the
`??` turned "the id names nothing" into "answer with whichever panel is first", so the console
published a clock panel's `static / timed` over a live crawler. That resolver has been fixed to
read the ROOT (`DELTA B1`), but the bad id is still in every package.

**Who reads it — established, 2026-09-15:**

- **The runtime: nobody.** Swept across the render path with every pathspec proven non-empty
  first — `template-runtime/src` (29 files), `shared-schema/src` (34), `single-file-export/src`
  (6), `vcg-format/src` (11), `caspar-bridge/src` (24). The only hits are the schema's own
  declaration and `templateTimingOf`. The runtime plays the ROOT.
- **The Designer on re-open: not reachable.** `ensureCompositions` (`scene-doc.ts:247`) is the
  one reader, and it opens PROJECT packages; the Designer has no path that unpacks a `.vcg`
  export (`git grep 'unpack(' -- apps/designer/src` returns nothing). So a dangling id in an
  export is never resolved by anything today.

**Acceptance:**

- WHEN a per-composition export is written THEN its `entryCompositionId` either names a
  composition the package contains or is ABSENT — never a dangling id
- WHEN a consumer resolves it THEN a miss is an explicit "not found", never a positional
  fallback

**Notes:** the safe fix is almost certainly to OMIT the field on a per-composition export (the
root IS the entry there, so the pointer has nothing to say) rather than to rewrite it. ⚠ Do not
"fix" this by making a consumer tolerate it — `DELTA B1` already had to delete one such
tolerance, and it is what made the defect invisible.

## [x] B-263 — The Designer's chrome renders Persian in Segoe UI, not Vazirmatn ⟨priority: low⟩ — FILED 2026-09-23 by `DESKTOP-APPS-01` §2B · FIXED 2026-09-24 by `MULTI-CHANNEL-01` §2 K (`4858c84b`, `openspec/changes/archive/2026-09-26-multi-channel`)

**Observed:** `apps/designer/src/renderer/index.css` sets the body stack to
`'Exo 2', Inter, system-ui, …, 'Segoe UI', Vazirmatn`; on Windows `system-ui` has Arabic glyphs, so
Persian chrome text never reaches Vazirmatn (measured: every Vazirmatn face `unloaded` after
rendering Persian in the body stack). Authored content is unaffected — it names Vazirmatn itself.
**Expected:** Persian chrome in the app's own Persian face. A visual change, so its own item.

**Fixed (`MULTI-CHANNEL-01` §2 K, `4858c84b`) — in BOTH apps, since the Runtime's page stack had
the same fault.** `'Vazirmatn Arabic'` — Vazirmatn's own Arabic files, each face limited by
`unicode-range` to the Arabic ranges (`chromeFonts.css`, kept out of `fonts.css` because that is
inlined into every export) — now leads the three chrome stacks: the Designer's `index.css` body and
`App.css.ts` page, and the Runtime's `layout.ts` page. Persian comes from it; any other character
matches none of its faces and falls through as before, so Latin keeps Exo 2 by construction. Every
`font-family` in both apps was walked (`openspec/changes/archive/2026-09-26-multi-channel/design.md` §11). Measured with
CDP `CSS.getPlatformFontsForNode` (`chrome-persian-font.spec.ts` in each app); red with the old
stacks planted — the Runtime's Persian row name in `Segoe UI Semibold`, the Designer's probe in
`Segoe UI, Exo 2`.

## [~] B-319 — A dialog's buttons leave the dialog when their labels are long ⟨priority: medium — the owner's `Cancel` sat outside the clip dialog's left edge⟩ — FILED 2026-10-07 by `RELEASE-0114-01` Part B1 · `openspec/changes/dialog-footer-fit/`

**Repro / Actual (the owner's `0.11.3`, picture 1):** CG Designer's "This clip is longer than the composition"
dialog — `Cancel`, `Add as backdrop — follow the composition`, `Extend the composition` — puts `Cancel` outside
the dialog, left of its edge, since the labels grew. The footer row does not wrap. **Expected:** the shared
dialog footer keeps every button inside the dialog at every window size and text scale the app supports — it
wraps, and stacks to a column when one row cannot hold it; fixed once in the shared footer, not per dialog; a
label may be shortened with its long form in a `title`. **Acceptance:** measured in Chromium: every button's box
lies inside the dialog's box, at the smallest supported window and at a large text scale, for every dialog of
three or more buttons in both apps.

## [x] B-342 — An imported clip is placed with its top-left corner at the scene centre ⟨priority: medium — a full-frame clip or image sequence lands three quarters off the frame⟩ — FILED 2026-10-14 by `PNG-SEQUENCE-IMPORT-01` §0.4 · `openspec/changes/archive/2026-10-21-add-image-sequence-import/`

**Repro / Actual:** import any clip (or, since `D-164`, an image sequence) through the Assets panel and press
`Place element`. `placeVideoElement` documents "place … at the scene centre" and hands the scene centre to the
element's `position` — which is the element's TOP-LEFT. A 1920 × 1080 clip in a 1920 × 1080 project therefore draws
from (960, 540): measured on the owner's local CasparCG 2.5.0 during `D-164` §0.4, the exported template's video
reported `getBoundingClientRect()` = `960, 540, 1920, 1080`, and the channel showed only the clip's top-left quarter
in the frame's bottom-right quarter. Nothing failed — the clip played, alpha intact — it was simply in the wrong
place. **Expected:** the fitted BOX is centred: its centre is the scene centre (a full-frame clip at 0, 0).
**Acceptance:** a full-frame clip is placed at 0, 0; a smaller one with its centre at the scene centre; a larger one
fitted, then centred — `apps/designer/tests/place-video-centre.dom.test.ts`, red on the old placement (3 of 3).
The drag-from-assets door places at the drop point and is unchanged.

## [ ] B-343 — A looping video skips frames at every loop point on air ⟨priority: low — measured, not yet seen by eye; D-128's 2-hour owner run on 2.3.2 saw no stutter⟩ — FILED 2026-10-14 by `PNG-SEQUENCE-IMPORT-01` §0.4 · measure-only

**Measured (owner's local CasparCG 2.5.0, channel 1080p50, single-file template by `CG ADD`):** a 150-frame 1080p50
video (from a PNG sequence) holding with `holdBehavior: loop`, timed inside the page by `requestVideoFrameCallback`.
`requestAnimationFrame` ran at exactly 50 per second, and BETWEEN loop points every frame was presented — 0 skipped
of about 600. At each of 5 loop points the next frames presented were 1 to 6 frames past the clip's start (12 skipped
in all; `presentedFrames` gaps 7), and a report caught the element `paused` at `currentTime` 3.00 just before one
wrap. A clip import control (a 25 fps fixture conformed to 50) showed one compositor gap per wrap as well (14 over 14
wraps), so this belongs to the hold loop's wrap (pause at the end, then seek to 0), not to image sequences.
**Expected:** a loop that repeats seamlessly — the frame after the last is the first. **Acceptance:** the same
measurement reads 0 skipped frames at the loop point over ≥ 10 wraps, on CasparCG 2.5.0. Nothing is changed by this
filing.

## [x] B-344 — The clock Inspector shows a `timeofday` countdown as a date-time and rewrites it to one ⟨priority: medium — the Azan countdown's own target, and the first edit loses it silently⟩ — FILED 2026-10-15 by `AZAN-DESIGNER-01` (found by `DESIGNER-TRIAGE-01` row 7) · `openspec/changes/archive/2026-10-21-add-azan-countdown/`

**Repro / Actual:** a clock in `countdown` mode whose target is `{ kind: 'timeofday', time: '20:32' }`. This comes
from a `.vcg` or a hand-edited project, because no Designer screen could author one. The Inspector's `target` select
offers only `duration` and `datetime`. Its value `timeofday` matches neither option, so the control shows whatever the
browser picks, and the branch under it renders the `datetime-local` input, empty. The first touch of that input, or
choosing `datetime` to "fix" the empty field, writes `{ kind: 'datetime', iso: … }`. The `timeofday` target is gone,
and nothing says so. On air, a countdown to the next 20:32 has become a countdown to one fixed date. **Expected:**
`timeofday` is a target kind of its own in the select, with its own `HH:mm[:ss]` input. A stored `timeofday` target
loads as `timeofday`, with its time intact, and is never rewritten by opening the Inspector. **Acceptance:** a dom
test loads a `timeofday` clock, sees `timeofday` selected and `20:32` in its input, and after editing an unrelated
field the stored target is still `{ kind: 'timeofday', time: '20:32' }`. The test is red on the old select.

## [x] B-345 — Image sequence… does nothing: a multi-select or a folder never reaches the import ⟨priority: high — the import is the feature, and the failure is silent⟩ — FILED 2026-10-15 by `DELTA-RUN-NEXT-VERSION-01-G` (the owner's browser test) · `openspec/changes/archive/2026-10-21-add-image-sequence-import/`

**Repro / Actual:** Project assets → Image sequence…; pick ten numbered PNGs (or their folder) and confirm. Nothing
happens: no modal, no notice, no error. A one-picture pick is just as silent. **Cause:** `pickFiles` creates a
DETACHED `<input type="file">` and waits for its `change`. While the operating system's file dialog is open, nothing
references that input, so the garbage collector may free it — with its listener and the promise the import is
awaiting. A long pick (a folder of frames) gives it time to. Proven, not guessed: in Chrome over CDP,
`Page.setInterceptFileChooserDialog` held the dialog open and `HeapProfiler.collectGarbage` ran; setting the files
then failed with "No node found for given backend id" — the input was gone. **Expected:** a pick reaches the import
however long it takes; a multi-select or a folder imports ONE sequence or says why not; one picture is never silently
something else. **Fix:** `apps/designer/src/platform/pickFiles.ts:32` — a module `PENDING` set holds each input until
its pick settles. A single picture through Image sequence… is refused with a sentence ("One picture is not a
sequence…", `ProjectAssetsPanel.tsx:302`) and the modal's `sequence-single` callout disables Continue.
**Acceptance:** `tests/e2e/picker-held-input.spec.ts` collects garbage while the dialog is open and still imports —
red 3 / 3 before the fix, green after.

## [x] B-346 — The timeline's Play is silent; only the Preview plays sound ⟨priority: medium — an author cannot hear a sound where they place it⟩ — FILED 2026-10-15 by `DELTA-RUN-NEXT-VERSION-01-G` (the owner's browser test, corrected: the Preview plays) · `openspec/changes/archive/2026-10-21-add-audio-element/`

**Repro / Actual:** add a sound element; press the timeline's Play. The playhead runs, nothing is heard. The Preview
plays the same sound. **Cause:** the canvas page is only ever SEEKED, one frame at a time — it never plays, so its
sounds never start; and a browser starts audio only inside a user gesture, which a frame message is not.
**Expected:** the timeline's Play is heard, from where the playhead is; scrubbing and stepping stay silent; one sound
switch serves the timeline and the Preview, its state always visible. **Fix:** `runtime.auditionSounds({ playing,
frame })` (`packages/template-runtime/src/runtime.ts:3016`) plays each sound at its place through the page's own
audio graph while the transport PLAYS, and stops it with the playhead; the Play click resumes the page's audio output
inside the gesture (`window.cgResumeSound`); the shared `Sound on` / `Sound off` switch (`transport-sound`, ON by
default) sits in the transport and drives the Preview too. A sound longer than its composition plays to its end in
the Preview, as on air; the timeline stops it with the playhead. **Acceptance:** `tests/e2e/timeline-sound.spec.ts`
— red with the audition removed (a positive control proving the audio element exists), green with it.

## [x] B-347 — A colour picker opened in a dialog draws UNDER it ⟨priority: high — the Steps dialog's colour cells cannot be used⟩ — FILED 2026-10-15 by the owner (screenshot, the Steps dialog) · `openspec/changes/archive/2026-10-21-add-azan-countdown/`

**Repro / Actual:** Edit steps… → a change whose property is a colour → click its swatch. The picker opens BEHIND
the dialog: only its lower edge shows below the card, and pressing Escape to close it closes the whole dialog.
**Cause:** the inspector's popovers (`ColorPopover`, `FillPopover`, `TextSettingsPopover`) sat at `zIndex: 4000`,
under the Modal's `5000`; they were only ever opened from the Inspector until the Steps dialog put colour cells in a
dialog. And a popover is portaled to the body, so its Escape reached the Modal's capture listener first.
**Fix:** the three popovers sit at `6000` (above dialogs, below the tooltip layer's `10000`) and carry
`data-cg-popover`; the Modal stands aside on Escape (and on Tab) while one is open, as it does for a menu inside it.
**Acceptance:** e2e `steps-dialog.spec.ts` measures the picker on top where it is drawn (`elementFromPoint`) — red at
`4000`, green at `6000` — and Escape closes only the picker; a dom test pins the Modal standing aside (red with the
rule removed).

## [x] B-348 — Pictures named by far-apart numbers took the tab down ("Out of Memory"), or left it busy with nothing shown ⟨priority: high — a crashed tab loses unsaved work⟩ — FILED 2026-10-15 by `DELTA-RUN-NEXT-VERSION-01-I` (the owner's folder of ~38 pictures) · `openspec/changes/archive/2026-10-21-add-image-sequence-import/`

**Repro / Actual:** a folder of about 38 separate pictures named by large, unrelated numbers (time stamps). `Image
sequence…` with all of them selected → Chrome "Aw, Snap! Out of Memory"; `Image sequence folder…` → nothing for as
long as the owner waited. A folder of consecutive frames imported fine. **Cause (measured):**
`image-sequence.ts` took every numbered picture with the same name pattern as ONE sequence and then listed its holes
by counting from the first number to the last (`findImageSequences`, the `missing` loop) — and `framesToConvert`
filled the same span — so the work grew with the SPAN, not with the pictures: +4 MB at a span of 10⁵, +13 MB at 10⁶,
+247 MB at 10⁷ (the real code, measured); the owner's 38 time stamps span ~5×10¹⁰. **Fix:** a run's span is judged
by arithmetic BEFORE anything is listed — at most 4 missing numbers per picture to be one sequence, at most 30,000
frames to be listed — and a pick holding no sequence says why in one sentence ("These 38 pictures are numbered far
apart (… … …), so they are not an image sequence. To use them as pictures, import them with Image…."); numbers too
long to count exactly are not frame numbers. And what one import may CONVERT is now budgeted in pixels (3,000 frames
of 1920×1080, measured: 300 frames peaked at 459 MB, 900 at 589 MB), refused in the sequence step before it starts.
**Acceptance:** e2e `image-sequence-scattered.spec.ts` — both menu items, 38 far-apart pictures: a sentence, no
crash — red on the old code (no answer in 15 s), green now; unit tests in `image-sequence.test.ts` (red with the
refusal ablated); the modal's budget refusal in `image-sequence-import-modal.dom.test.ts`.

## [x] B-349 — An export that failed said nothing and left an EMPTY `.vcg` behind ⟨priority: high — the author believes a file was written; CG Control later calls it a "Corrupted zip"⟩ — FILED 2026-10-15 by `BOOK-EXPORT-01` (the owner's `telavat.vcg`, 0 bytes) · `openspec/changes/archive/2026-10-21-book-export-answers/`

**Repro / Actual:** a Sequence filled by `Add folder…`, `Export (.vcg)`, a name in the save dialog → no message;
the file is 0 bytes. **Cause (measured, two):** (1) the owner's Designer dev server (port 4000, running since
2026-10-14 13:36) served an `Exporter.ts` whose import list predated its body, so `preflight` threw
`ReferenceError: collectAudioElements is not defined` — on EVERY export, a book or not (an empty composition did the
same); a fresh dev server and the built app export the same book (29 MB, 1.5 s). That is the server, not the code.
(2) The product's own defect: Chrome's save dialog creates the chosen file EMPTY when the name is chosen, `runDisk`
then ran `produce`, and `CompositionActionBar.exportVcg` had no catch — an unhandled rejection: no word, and the empty
file left on disk. Also silent: a book page whose bytes could not be read was skipped (`continue`), so a book went to
air with a page missing; and the toolbar's Save / Save As had the same missing catch. **Fix:** the template is
validated BEFORE the save dialog (an error makes no file); after it, every throw is answered with the cause in the
author's words, the element at fault selected, and what became of the file — removed only when it is EMPTY and the
browser can, checked by reading it back; else "<file> was left empty; delete it" or "was not changed". The button
reads `Exporting… 60 %` while it works and both buttons wait; a written file is named with its size; a failure is held
until dismissed; a page that cannot be read fails the export naming it. No Cancel: the pack is one call with no point
to stop at. **Acceptance:** e2e `book-export.spec.ts` (the real folder pick, a real OPFS file handle made empty at
the pick as Chrome's is) — red at HEAD (no answer at all), green now; `book-export.test.ts`,
`export-answer.dom.test.ts`.

## [x] B-352 — Every composition exported from one project carried the PROJECT's id, so their imports replaced each other in CG Control ⟨priority: high — the owner could not have two outputs of one project side by side, and nothing said a template had been replaced⟩ — FILED 2026-10-16 by `RUN-NEXT-VERSION-02` (the owner: "each one takes the place of the previous one") · `openspec/changes/archive/2026-10-21-composition-package-ids/`

**Repro / Actual:** two compositions of one project (or one composition saved as two files), exported and imported
into CG Control: the second replaces the first, and the line reads `Imported · …` both times. **Cause (read in the
code):** `editSceneOf` spreads the project scene, so the export projection `scopeSceneToComposition` kept the project's
`scene.id`, and the Exporter writes the scene id as `manifest.id`; CG Control keys its library by it
(`templateDelivery.ts`, `templateId: manifest.id`) and CG Bridge's `importOn` listed the new version under the same id.
**Save As** kept the project id too, so a copy exported over its original (and the copy's file handle and Recent entry
were filed under the original's id). The owner calls the bug old; no entry existed. **Fix:** each composition's
package id is derived from the project id and the composition id (`compositionPackageId`), stable across re-exports
so a re-export still UPDATES its template; Save As writes a copy with its own project id (assets carried, undo history
renamed); CG Control asks when a package's id is already on the channel — `Update “<name>”` (default) or
`Add as a new template` (a new id, ` (2)` on a name clash) — and says `Updated · …` / `Imported · …`. A row on air keeps
its page until its next `CG ADD`, as before. **Migration:** a template already imported under a project-wide id stays;
the first import of a re-exported composition arrives beside it. **Acceptance:** e2e `import-clash.spec.ts`,
`save-as-copy.spec.ts`; `package-id.test.ts`, `per-composition-export.test.ts`, `package-ids.test.ts`,
`importClash.test.ts`, `template-rebuild.test.ts`.

## [x] B-353 — A book lost its page-list mark in the Designer, and CG Control showed six EMPTY text boxes instead of its pages ⟨priority: high — the owner's book could not be turned on air, and an Update from the boxes would have replaced the pages with empty text⟩ — FILED 2026-10-16 by `RUN-NEXT-VERSION-02` (the owner's `telavat2.vcg`, row 98) · `openspec/changes/archive/2026-10-21-book-page-lists/`

**Repro / Actual:** a Sequence, `Add folder…` (87 JPGs), a Data key `a1`, "Allow file source" ticked, `Export (.vcg)`;
in CG Control the row's Inspector reads `FIELDS · a1` with empty text boxes — no book bar, no `Load folder…`.
**Cause (read from the file, then reproduced):** `a1` is a `list` bound by `sequence-items` to the 87 pictures with no
`pages` mark, and `pageListsOf` required the mark. `a1`'s keys come in `rebuildField`'s order, so `rebuildField` wrote
it last: it rebuilds a list field from scratch and did not carry `pages` — any meta edit (Allow file source, Title,
Description, Required, Digits) dropped it. A second silent path beside it: `setSequenceItems` DROPPED the key when the
items changed text ↔ pictures, so a key set before `Add folder…` (which replaces the three text samples) vanished.
A re-adopted orphan list and a list bound from the canvas never took the mark at all. The file's `advance: 'auto'` was
set by the owner after `Add folder…` (its page ids are `addSequencePictures`', which sets `manual`). **Fix:** one rule
in `@cg/shared-schema` — a list bound to a sequence's items is a page list exactly when every item is a picture
(`isPageListField`) — kept by every Designer door and by a registered scene migration; a key survives a text ↔
pictures change; a stepped picture sequence with no key exports with a page list of its own (BOOK-EXPORT Q2); CG
Control applies the same at import (the owner's file needs only a re-import); a list of pictures in the generic editor
is named read only and stages nothing; a book on advance auto is said in the Designer's Inspector (CG Bridge owns the
page number and sends absolute pages, so CG Control's count cannot follow a page that turns itself). **Acceptance:**
e2e `telavat2-book.spec.ts` (the file's exact shape, 87 pages, through Import a .vcg) — red on a CG Control built from
HEAD's import, green now; `page-lists.test.ts`, `sequence-pages.test.ts`, `book-inspector.dom.test.ts`,
`telavat2-book.test.ts`, `listFieldPictures.test.ts`.

## [x] B-356 — The installed Designer refuses both shared-text-file commands as not allowed by ACL ⟨priority: high — fixed-file authoring cannot choose or reload its source in the shipped app⟩ — FILED 2026-11-01 from the owner's installed `0.12.3` screenshot · `openspec/changes/fix-installed-text-source-acl/`

**Repro:** install CG Designer `0.12.3`, enable **Use fixed file** or **Allow file source**, then press
**Browse shared file…**. **Expected:** the native Windows picker opens; after a selection, Reload may re-read that
same session-authorized file. **Actual:** the Inspector reports `Command pick_text_source_file not allowed by ACL`;
the native command is registered in `main.rs`, but the Tauri build manifest does not declare either new command and
the Designer capability grants neither generated permission. The browser development build does not enforce that
installed-shell boundary, so its UI/E2E coverage stayed green. **Regression:** a source-level contract compares every
custom command declared by each desktop shell with the permissions granted to that shell, and the installed-app smoke
invokes `reload_text_source_file` to prove the packaged Designer reaches the command rather than the ACL refusal.
**Acceptance:** local full gate and complete Designer/Runtime E2E passed; Linux run
[41294591200](https://github.com/yasermostafaee/cg/actions/runs/41294591200) passed workspace and Playwright E2E;
Desktop run [41294591199](https://github.com/yasermostafaee/cg/actions/runs/41294591199) passed the installed-app
ACL smoke and produced the matching `0.12.4` installer set.

## [x] B-359 — Multi-select offered Scale while a selected Live Source had its aspect locked ⟨priority: medium — one shared edit could deform a locked plate⟩ — FILED 2026-11-01 from the owner's Designer reproduction · `openspec/changes/prepare-0-12-6-installers/`

**Repro:** add several Live Sources, keep each plate's aspect lock on, then select them together.
The multi-selection Inspector still offered `Scale X` and `Scale Y`; those edits are independent per
axis and do not honour the plates' aspect locks. The same leak occurred for a mixed Live Source +
shape selection. **Fix:** when any selected Live Source has a declared, locked aspect, both Scale
fields remain visible but disabled and explain that Width or Height should be used. Scale returns only
when every selected Live Source is unlocked. **Acceptance:** `multi-select-inspector.test.ts` pins the
all-Live, mixed-kind and all-unlocked cases.

## [x] B-360 — Building a symmetric multi-frame composition required sizing and positioning every Live Source by hand ⟨priority: medium — routine 3/4/6-frame layouts were slow and easy to space unevenly⟩ — FILED 2026-11-01 by the owner · `openspec/changes/prepare-0-12-6-installers/`

**Repro / Actual:** add several Live Sources and try to make a balanced multi-frame composition.
Every plate had to be resized and positioned separately; no command made the inter-frame gaps or
the outer centring agree. **Fix:** `Auto layout` was introduced for a multi-selection of Live Sources.
It evaluates the available row counts against the selected plates' declared aspects, chooses the
layout that gives every plate the largest common height, centres the complete group, and lets the
author set horizontal and vertical gaps
independently; changing either gap updates the arrangement live. Two plates can be side by side or
top/bottom, and changing that mode rearranges them immediately. When a remainder exists (for example
three plates), the author chooses whether the fuller row is at the top or bottom (`2+1` / `1+2`),
and **Swap frame order** exchanges seats without changing layer/z order — useful when a portrait and
a 16:9 plate need to trade sides. Three portrait `9:16` plates on a `16:9` canvas therefore use one
three-column row when it fits them substantially larger than `2+1`; three wide plates remain `2+1`.
The complete transform fan-out is one Undo entry and remains
keyframe-aware. **Acceptance:** `live-source-auto-layout.test.ts` pins row choice, symmetry,
portrait three-column choice, independent gaps, vertical pairs, seat swapping and mixed-aspect fitting;
`multi-select-inspector.test.ts` pins one-step Undo; Playwright `live-source.spec.ts` measures the
rendered 2+1 geometry in Chromium.

D-201's authoring follow-up extends Auto layout to visual selections, including compositions with
a live frame and its title. See `openspec/changes/operator-live-frame-placement/`.

## [x] B-361 — The blue selection outline was lost against the red overlap mark ⟨priority: medium — selected overlapping frames were hard to identify⟩ — FILED 2026-11-01 by the owner · `openspec/changes/prepare-0-12-6-installers/`

**Repro / Actual:** overlap two frames so the red dashed error mark appears, then multi-select them.
The blue outline occupied the same edge and was difficult to distinguish from the stronger error
mark and busy frame content. **Fix:** keep the exact red dashed edge as the error signal and give
selection a dark separator plus a bright blue outer ring/glow. The single-selection outline gains
the same blue halo without changing its measured geometry. **Acceptance:** Playwright reads a
non-empty sky-blue outer shadow on every multi-selection box; existing geometry tests continue to
measure the unchanged selection rect.

## [x] B-362 — A Live Source could be rotated from the canvas although Rotation was withheld in the Inspector ⟨priority: high — the canvas bypass created a plate that playout cannot honour⟩ — FILED 2026-11-01 by the owner · `openspec/changes/prepare-0-12-6-installers/`

**Repro / Actual:** select a Live Source. `Rotation` and `Opacity` are correctly visible but disabled
because the CasparCG plate is static and axis-aligned, yet dragging just outside a corner still
started a rotation gesture. **Fix:** the single-selection Gizmo no longer renders rotation zones for
a Live Source, and the rotation gesture itself refuses that element kind as a second invariant.
Resize handles remain available and continue to obey the plate's aspect lock. **Acceptance:**
`resize-edge-snap.dom.test.ts` mounts a Live Source Gizmo and proves that it has no rotation zones.

## [x] B-363 — Single-select Scale remained editable while the Live Source aspect was locked ⟨priority: medium — the single Inspector contradicted the aspect lock and the guarded multi-selection⟩ — FILED 2026-11-01 by the owner · `openspec/changes/prepare-0-12-6-installers/`

**Repro / Actual:** select one Live Source with `keep aspect` enabled. Unlike the corrected
multi-selection Inspector, `Scale X` and `Scale Y` could still be edited independently. **Fix:** both
Scale fields remain visible but disabled while that plate's declared aspect is locked, with Width or
Height identified as the valid resize route. Turning `keep aspect` off restores both Scale fields.
**Acceptance:** `live-source-inspector.dom.test.ts` pins the locked and unlocked states.

## [x] B-364 — A Look and its backing composition exposed two unrelated names, while CG Control kept showing `look-N` ⟨priority: high — the author could not reliably set the operator-facing label⟩ — FILED 2026-11-01 by the owner · `openspec/changes/prepare-0-12-6-installers/`

**Repro / Actual:** add a Look; both the Look and its newly-created composition initially read
`look-1`. Rename the Look in its Inspector and the composition keeps the old name; rename the
composition and the Look keeps the old name. This presents two names for one authoring object, while
CG Control consumes the exported Look name and may continue to display the stale `look-1` label.
**Fix:** while a composition is registered as a Look, the Look label is the one author-facing name:
renaming it from the Look Inspector, the Compositions panel/context menu, or the open composition's
Scene Inspector atomically updates both records by resolving the actual composition instance, never
by comparing names. Export carries that synchronized label. Once a Look is removed, its kept
composition is independent again. **Acceptance:** `looks-orphan.test.ts` pins all three rename paths
and the exact label emitted by `buildTemplateLiveSources` for CG Control.

## [x] B-365 — Confirming an automatically generated Live Source id permanently removed its Auto control ⟨priority: medium — an accidental click could not be reversed⟩ — FILED 2026-11-01 by the owner · `openspec/changes/prepare-0-12-6-installers/`

**Repro / Actual:** draw a Live Source, then turn off the `auto` mark beside its generated `live-N`
source id. The control disappeared, so the same generated id could never be marked Auto again.
**Fix:** generated ids retain a private true/false Auto state and show one clearly labelled
`auto source id` checkbox in both states;
turning it off can be reversed even after the id itself is cleared. Re-enabling Auto on an empty field
generates the next free `live-N`. Typing a different id still removes the Auto state entirely because
that value is authored. The flag remains Designer-only and does not change playout. **Acceptance:**
`live-source-auto-name.dom.test.ts` turns Auto off, clears the id, turns Auto back on, verifies a free
id is restored, and verifies a newly typed id removes the control.

## [x] B-366 — The Issues dialog appended internal timestamp-like element ids to author-facing messages ⟨priority: medium — the suffix was meaningless and made otherwise clear guidance look technical⟩ — FILED 2026-11-01 by the owner · `openspec/changes/prepare-0-12-6-installers/`

**Repro / Actual:** open Issues for an unnamed Live Source. The message already identifies the frame
by its canvas position, but the row appended text such as `element el-1793551207639`. **Fix:** keep
`elementId` inside the issue for click-to-select and canvas marking, but never render it as copy in
the Issues row. **Acceptance:** `issues-panel.dom.test.ts` verifies the human position remains, the
internal id is absent from text, and clicking the row still selects the correct element.

## [~] B-369 — A drag entering the timeline ruler from another surface moved the playhead ⟨priority: medium — unrelated canvas/Inspector drags changed the current frame⟩ — FILED 2026-11-02 by the owner · `openspec/changes/timeline-ruler-owned-scrub/`

**Repro / Actual:** begin a drag anywhere outside the timeline, keep the pointer held, and cross
the timeline ruler. The ruler treated any pointer move with a pressed button as its own scrub and
moved the playhead, even though the gesture did not start there. **Required:** only a primary-pointer
gesture that begins on the ruler may scrub; foreign held drags crossing it are inert. Pointer-up,
cancel and lost capture end ownership. **Acceptance:** a DOM regression test enters with a foreign
held pointer, verifies no scrub, then verifies a ruler-owned captured drag still scrubs and stops on
release.

## [x] B-370 — Playout info icons did not share one alignment column ⟨priority: medium — contextual help made the Inspector look ragged⟩ — FILED 2026-11-02 by the owner · `openspec/changes/align-inspector-info-icons/`

**Repro / Actual:** open a loop-cycle composition and inspect Playout. Template settings and
Operator defaults placed help at the panel edge, Delay placed it after a short label, and Out point
and Content start placed it inside their label width. The icons formed several unrelated vertical
lines. **Required:** every contextual-help icon in this Playout group occupies the final fixed grid
column of its row; labels, values and actions keep their own columns. **Acceptance:** a DOM test
proves each rendered help button is the final direct item of its row, and visual/browser coverage
confirms the shared right-edge alignment.

## [x] B-371 — Static Preview jumped from frame 0 to the end and did not visibly reset on replay ⟨priority: medium — frame/time status disagreed during a basic rehearsal⟩ — FILED 2026-11-02 by the owner · `openspec/changes/preview-runtime-frame-counter/`

**Repro / Actual:** open an empty 50-frame composition at 50 fps, or add only a static rectangle, and
press Preview Play. Runtime correctly collapses a range with no frame-dependent pixels to repaint,
but exposing that optimisation made the status jump directly from `0 / 50` to `50 / 50`. Pressing
Play again restarted elapsed time while the frame readout appeared stuck at 50. **Fix:** whenever the
root has no keyframe/lifespan/Lottie-driven sweep and no content-driven hold, derive the displayed
authored frame from Preview's elapsed rehearsal clock; genuinely frame-driven compositions continue
to use root Runtime telemetry. A fresh Play synchronously resets both counters before dispatch.
**Acceptance:** DOM coverage pins `0 → 25 → 50` at 50 fps and loop wrap; Playwright uses a static
rectangle and observes frame 50 on the first run plus a visible `0 → …` reset on the second.

## [x] B-372 — Preview Stop cleared the picture but only paused its counters ⟨priority: medium — stopped state looked like a paused run⟩ — FILED 2026-11-02 by the owner · `openspec/changes/preview-command-data-workspace/`

**Repro / Actual:** play a static rectangle in Preview, then press Stop. The rectangle clears, but
frame and elapsed time remain frozen at their last running values. **Fix:** Pause alone preserves the
current counters; Stop resets both to the active-range start and zero time. Ignore late root-frame
messages emitted while Runtime completes Stop's outro so they cannot restore the terminal frame.
Natural self-completion remains distinct and preserves its completed value. **Acceptance:** browser
coverage plays and stops a static rectangle, verifies `00 / 50` and `00:00:00`, waits for late
messages, then verifies the reset remains stable.

## [x] B-373 — The composition lifecycle section was misleadingly titled Playout ⟨priority: medium — the heading described an external system rather than the authored behaviour⟩ — FILED 2026-11-02 by the owner · `openspec/changes/polish-composition-inspector-hierarchy/`

**Repro / Actual:** inspect a composition. The section containing mode, hold, out point and content
start is titled **Playout**, even though it configures the composition's own lifecycle and does not
connect to or configure the Playout application. **Required:** title the author-facing group
**Playback** and use the same wording in its accessible mode label; internal schema and source names
remain unchanged. **Acceptance:** focused DOM coverage finds the **Playback** heading and no visible
**Playout** heading in the composition Inspector.

## [x] B-374 — Composition width and height labels sat outside their inputs ⟨priority: medium — the size row looked unlike every other paired dimension control⟩ — FILED 2026-11-02 by the owner · `openspec/changes/polish-composition-inspector-hierarchy/`

**Repro / Actual:** with no element selected, the composition size row renders separate `W` and `H`
text between two standalone inputs. The extra labels disturb the field alignment. **Required:** use
the shared paired-vector control so `W` and `H` live inside their corresponding input segments,
while preserving the existing composition width/height commit path. **Acceptance:** focused DOM
coverage verifies one grouped size control with internal `W`/`H` axes and edits both dimensions.

## [~] B-375 — Timeline scrubbing stopped moving Video after Play was paused ⟨priority: high — the author could not judge the clip by dragging the playhead⟩ — FILED 2026-11-02 by the owner · `openspec/changes/polish-video-import-and-timeline-feedback/`

**Repro / Actual:** at initial rest, dragging the Designer timeline playhead positions a Video. Press
Play, press Pause, then drag the playhead: the index moves but the Video stays frozen. Pause preserves
`timelinePlaybackMode: lifecycle`, so Canvas marks every subsequent scrub `runtimeOwned` and the
iframe correctly refuses to fight the paused lifecycle driver. **Required:** a ruler-owned scrub is
an explicit switch back to static authoring: release lifecycle ownership before setting its frame,
rebuild once, then let the normal media `positionAt` path paint it. **Acceptance:** browser coverage
plays and pauses a Video, drags to a different frame, and observes its visible `currentTime` change;
ordinary Pause without a scrub remains resumable.

## [~] B-376 — The timeline playhead stayed parked on Out point while the authored hold range visibly looped ⟨priority: medium — the index contradicted the animation on canvas⟩ — FILED 2026-11-02 by the owner · `openspec/changes/polish-video-import-and-timeline-feedback/`

**Repro / Actual:** use a content-driven hold with a non-empty Middle loop, then play it on the main
canvas or in Preview. Time-driven media advances through `[Content start → Out point]`, but the root
controller reports only its parked lifecycle boundary and leaves the timeline/frame counter fixed at
Out point. **Required:** report the root hold-loop frames as the active playhead, including the wrap
back to Content start, while keeping content drivers uninterrupted and nested-scope frames isolated.
**Acceptance:** runtime tests observe advance and wrap during the hold; browser coverage sees the
Designer timeline index move inside the loop and continue into Outro when the hold completes.

## [~] B-377 — Follow Video Freeze and Outro were not reflected by the Preview cursor ⟨priority: high — the timeline index contradicted the picture⟩ — FILED 2026-11-02; contract superseded 2026-11-03 by the owner · `openspec/changes/align-follow-media-cursor-and-freeze-frame/`

**Repro / Actual:** attach a Video to **Follow composition**, choose **Freeze**, and use a
content-driven hold. The original cursor kept circling through Middle while the Video held, then
skipped visible Outro telemetry. An interim correction parked Follow Freeze at Content start, which
created a second exception beside native Out-point Freeze. **Required:** remove that exception:
Follow Video, every other element and the root cursor all derive Freeze from composition Out point.
When content completes, cursor and picture advance forward through composition Outro instead of
wrapping to Content start or jumping to the last frame. Loop middle continues to advance/wrap and
content-driver lifecycle remains uninterrupted. **Acceptance:** deterministic controller/runtime
tests cover the shared Out-point Freeze, Loop middle and an asynchronous element Outro; browser
coverage verifies the Video picture and timeline index agree through Hold and exit.

## [~] B-378 — Lifecycle Freeze leaked into every post-Intro frame during manual timeline scrub ⟨priority: high — the author could not inspect the Video Middle⟩ — FILED 2026-11-02; clarified 2026-11-03 by the owner · `openspec/changes/align-follow-media-cursor-and-freeze-frame/`

**Repro / Actual:** open `freeze-test.cgproj`, keep the composition on **Freeze**, then drag the
timeline index past Content start. The index moves, but lifecycle Hold policy replaces the authored
one-pass Video mapping and hides the intervening source frames. **Required:** Freeze is a running
lifecycle Hold policy only. A manual ruler scrub walks the Video's Intro and Middle forward once and
switches to the derived Outro mapping at Out point; it never freezes or wraps the static authoring
cursor. D-186 separately removes the per-Video Freeze-frame override. **Acceptance:** driver and
browser tests scrub past Content start and observe the corresponding source time while actual Play
parks the Video only on the composition Out-point-derived picture.

## [~] B-379 — Composition Freeze moved the cursor back to Content start while pictures stayed at Out point ⟨priority: high — the timeline contradicted the rendered result⟩ — FILED 2026-11-03 by the owner · `openspec/changes/align-follow-media-cursor-and-freeze-frame/`

**Repro / Actual:** open `rectangle-test.cgproj` (`Content start = 31`, `Out point = 38`), keep
composition Hold on **Freeze**, then Play. Intro correctly paints through frame 38 and the Rectangle
keeps the frame-38 picture, but the reported root cursor jumps back to frame 31 for the Hold. The
B-377 Content-start telemetry exception leaked into global Freeze. **Required:** one rule for native,
Lottie and Follow Video: rendered pictures and root cursor remain at Out point; Content start belongs
only to Loop middle. Manual, timed and content-driven Hold, Pause/Resume and both Canvas and Preview
SHALL preserve that rule, then continue Outro forward from Out point. **Acceptance:** deterministic
controller/runtime tests cover all element kinds on the same boundary, and browser tests observe an
animated Rectangle and Follow Video plus both frame counters agreeing on Out point before Outro
continues forward.

## [x] B-380 — Empty/static Canvas Play jumped directly from the entrance to the end ⟨priority: medium — a basic authoring rehearsal made one authored second look instantaneous⟩ — FILED 2026-11-03 by the owner · `openspec/changes/canvas-lifecycle-playback/`

**Repro / Actual:** create an empty 50-frame composition at 50 fps and press ordinary Play under
the main canvas. Runtime correctly collapses a leg with no frame-dependent pixels to repaint, but
the timeline exposed the boundary telemetry directly and jumped from frame 0 to frame 50. The same
optimisation must not make the authoring cursor look instantaneous. **Required:** while ordinary
lifecycle Play owns an empty/static root, advance only the visible Canvas cursor from authored
elapsed time, ignore collapsed boundary reports for that cursor, preserve Pause/Resume, and reset a
fresh Play to the entrance. Runtime paint, lifecycle timing, Preview behaviour and on-air output
remain unchanged. **Acceptance:** browser coverage uses a truly empty composition, observes an
intermediate frame before the end, pauses and resumes without a jump, and proves a fresh Play starts
from the entrance again; a static Rectangle remains covered as the non-empty parity case.

## [x] B-381 — Selection geometry drifted away from an element using an independent Hold clock ⟨priority: high — the visible selection no longer described the selected object⟩ — FILED 2026-11-03 by the owner · `openspec/changes/align-selection-overlay-with-element-clocks/`

**Repro / Actual:** select an animated element, set the composition to **Loop middle**, and exclude
that element from **Repeat during Hold**. The root cursor wraps through the Middle while the element
continues once on its independent tail clock, but the selection box, hit-test and transform gestures
keep evaluating the element at the root frame. The box therefore separates from the painted object
and a drag can begin from the wrong geometry. **Required:** expose observation-only visual-frame
telemetry for each root element and make every Canvas selection read path use that element's current
visual frame during lifecycle playback, falling back to the root authoring frame during ordinary
scrub. Runtime paint and on-air timing remain unchanged. **Acceptance:** deterministic runtime and
browser tests cover checked and unchecked Loop participants, composition Freeze across native and
Follow-media elements, single and multiple selection, and a drag that begins without a jump.

## [x] B-382 — Empty/static Preview did not match the Canvas lifecycle clock ⟨priority: high — the two authoring surfaces contradicted each other⟩ — FILED 2026-11-03 by the owner · `openspec/changes/canvas-lifecycle-playback/`

**Repro / Actual:** open a genuinely empty composition in the Preview modal. The legacy Preview
counter projects elapsed time across the whole active range, so Manual Freeze continues past the
authored Outro start and Manual Loop never repeats the Middle, while the Canvas correctly parks or
wraps. Empty Auto-out also accepts Runtime's collapsed stop before its authored Intro/Hold/Outro
display clock completes. **Required:** reuse one authored lifecycle projection for empty/static
Canvas and Preview, keep the elapsed-duration rules appropriate to each mode, and defer only a
collapsed early stop until the authored finite display completes. Animated, media-driven and
content-driven roots continue to use Runtime telemetry. **Acceptance:** browser coverage compares a
truly empty Canvas and Preview in Static, Freeze and Loop modes, including replay, Stop and an
Auto-out with a collapsed Runtime leg.

## [~] B-383 — Non-square video pixels failed verification after a successful conversion ⟨priority: high — a valid MOV waited through conversion and then imported nothing⟩ — FILED 2026-11-03 by the owner · `openspec/changes/validate-video-import-capability/`

**Repro / Actual:** import `logo dena.mov` (QuickTime Animation/QTRLE, coded 1445×2120,
SAR 2107:1445). The converter preserves the source sample-aspect metadata, so Chromium reports the
converted picture as 2107×2120 while the verifier expects the coded 1445×2120 and rejects it only
after the long encode. Ignoring the aspect metadata would instead squeeze the circular logo into an
oval. **Required:** identify non-square pixels during the fast probe, present the source using its
display aspect, and bake a square-pixel canonical WebM that preserves that appearance. Crop remains
authored in source pixels; its stored output dimensions and verification expectation are derived
from the same sample-aspect ratio. The operator can explicitly use coded `Pixel dimensions` when
the file's display metadata is wrong; no non-uniform scene Scale is required. **Acceptance:** a
QTRLE MOV with non-square pixels previews at
the intended display shape, converts to square pixels, verifies at the derived dimensions and can
be placed; the two picture-shape recipes stay distinct in dedupe; ordinary 1:1 sources keep the
existing filter-free fast path.

## [x] B-385 — A renamed composition kept its stale Variables namespace heading ⟨priority: high — the author could not identify the current composition in Variables⟩ — FILED 2026-11-03 by the owner · `openspec/changes/designer-variables-tab/`

**Repro / Actual:** place one composition inside another, rename the child composition, and open the
parent's Variables tab. The namespace heading kept the insertion-time instance name although the
composition list showed the new name. **Required:** keep the instance namespace stable for operator
payload compatibility, but derive the visible heading from the referenced composition's current
name. **Acceptance:** shared-schema coverage renames the child and proves the payload namespace does
not change while its display label does.

## [x] B-386 — Long Variable titles and bindings could neither be read nor comfortably edited ⟨priority: high — the narrow pane hid author-entered data⟩ — FILED 2026-11-03 by the owner · `openspec/changes/designer-variables-tab/`

**Repro / Actual:** enter a long operator-facing Title or bind a field to an element with a long
name. Both values are clipped by the compact table and the Title input remains confined to its small
column while editing. **Required:** preserve the scan-friendly four-column table at rest, expose the
complete values on hover, and temporarily give a focused Title the adjacent Type / binding column
without moving Actions. Native input scrolling must continue to follow the caret for even longer
text. **Acceptance:** DOM coverage verifies the complete hover values and browser/CSS coverage
verifies the focused editing width and fixed Actions column.

## [~] B-387 — Canvas tools overlapped the Inspector at the minimum supported window width ⟨priority: high — a supported layout became visually corrupt⟩ — FILED 2026-11-03 by the owner · `openspec/changes/designer-responsive-toolbar-look-visibility/`

**Repro / Actual:** open the Designer near its supported `1024px` minimum width. The fixed-width
left rail and Inspector leave the Canvas header narrower than its complete tool strip, Look picker
and zoom controls; the left-side tools and Look picker overflow across the Inspector tabs.
**Required:** respond to the Canvas area's actual width. Keep Select and Hand directly reachable and
move the remaining drawing/data tools plus the multi-frame action into a labelled **More canvas
tools** menu below the measured fit threshold; keep the full ordered strip at wider widths. When
Looks exist, constrain the Look selector's outer shell instead of letting it consume all free space,
and align it with the tool controls. The zoom group must remain inside the Canvas header.
**Acceptance:** browser coverage proves compact selection at `1024×700`, then resizes a Look project
through 1600, 1366, 1180 and 1024px while pinning the bounded Look width and header containment; the
existing wide-layout ordering test continues to pin the full strip.

## [~] B-388 — A registered Look exposed a Hide eye that could not hide it ⟨priority: high — the timeline offered a control whose result the Look state immediately overrode⟩ — FILED 2026-11-03 by the owner · `openspec/changes/designer-responsive-toolbar-look-visibility/`

**Repro / Actual:** create a multi-frame group with Looks, return to the main composition and click
the eye on a Look instance. The authored `visible:false` is stored, but Look visibility is one-of-N
and the active Look's resolved visibility immediately wins, so its contents stay on the Canvas.
**Required:** registered Look instances do not expose the ordinary Hide/Show eye; the Look picker is
their sole visibility owner and deliberately has no all-off state. Their lock remains aligned, and
ordinary elements inside each Look keep their Hide/Show control. **Acceptance:** the Looks browser
walk proves both managed root rows have no Hide/Show button, keep Lock/Unlock, and the picker still
switches the rendered visible set.

## [x] B-393 — A saved Sequence workbook looks disconnected after project import and Preview still offers page row editors ⟨priority: high — one persisted authority is presented as two conflicting data routes⟩ — FIXED 2026-11-06 · `openspec/changes/complete-weather-repeater-data/`

**Repro:** connect a Sequence page workbook, save the `.cgproj`, import it again and inspect the
Sequence and Designer Preview. **Actual:** `pageDataFile` survives in the scene, but the Inspector
derives **Connected** only from the session-only native file attachment, so it says **Not connected**;
Preview independently renders **Edit rows…** for every page Repeater. **Expected / Fix:** the
persisted Bridge-relative `pageDataFile` is the connection truth after import. The Inspector and
Page data modal show **Connected**, **CG Control · file managed** and the Share path; Reload remains
available only while the Designer still holds its local handle. Preview inherits the outer
Sequence's file ownership into every page namespace and replaces row editors with a read-only
connected-file fact. CG Control also displays the resolved Share path beside connected file status.

## [x] B-394 — A standalone Repeater workbook still rendered an incomplete editable-looking Preview table ⟨priority: high — the same file authority was described differently depending on its owner⟩ — FIXED 2026-11-07 · `openspec/changes/complete-weather-repeater-data/`

**Repro / Actual:** connect an `.xlsx` file through a standalone Repeater's **Rows and data file…**
surface, then open Designer Preview. Unlike a Sequence-owned workbook, Preview rendered the child
row schema as numbered cells. This is neither the complete data table nor an editable route, so it
looks broken and hides the file connection.

**Fix / Acceptance:** a structured Repeater whose list field owns a file source renders the same
read-only **Connected file** fact as a Sequence-owned Repeater, including the file name; neither
surface exposes partial numbered rows or **Edit rows…**. CG Control presents both workbook owners
through the same compact file-managed connection treatment: authority, connected filename, actions
and Share path.

## [x] B-395 — SVG was accepted by storage but omitted from the visible image-import filter ⟨priority: medium — authors could not import the same animated/weather icon format supplied by a project⟩ — FIXED 2026-11-07 · `openspec/changes/complete-weather-repeater-data/`

**Repro / Actual:** choose **Add image…** from Project Assets or Shared Library. The underlying
stores, URL resolver and exporters already handled `image/svg+xml`, but the broad native `image/*`
picker hint did not reliably list `.svg`; a new image field also defaulted to raster-only accepts.

**Fix / Acceptance:** both image import surfaces explicitly offer `.svg` and `image/svg+xml`, retain
post-selection extension/MIME validation, and new image fields allow SVG alongside the existing
raster formats. Imported SVG remains a Blob-backed `<img>` asset, never injected markup.

## [x] B-397 — The forecast Repeater shows the same data binding twice ⟨priority: high — duplicate wiring looks editable and can execute twice⟩ — FIXED 2026-11-07 · `openspec/changes/complete-weather-repeater-data/`

**Cause:** direct full-frame starters carried their fields and bindings both at the legacy scene root
and on the entry composition. The legacy-to-composition migration appended the root binding without
checking whether the composition already owned the identical field/target wire. A saved project could
then retain both copies permanently. **Fix / Acceptance:** project-open migration deduplicates exact
field/target wires both while moving legacy root data and in already-migrated compositions. Different
targets remain legal. The five-day forecast therefore shows one `forecast → repeater rows` binding,
and older saved projects repair on open.

## [x] B-398 — A connected Repeater conflates file ownership with CG Control edit authority and direct/Sequence file facts disagree visually ⟨priority: high — authors cannot express the required operator policy and operators see two meanings for one state⟩ — FIXED 2026-11-07 · `openspec/changes/complete-weather-repeater-data/`

**Repro / Actual:** connect a generated workbook directly to a Repeater or through an outer
Sequence. The connection automatically suppresses CG Control row editing with no author choice.
The direct Inspector also uses a light filename chip and different status/action wording, while the
Sequence Inspector uses a green icon, dark tag and labels such as **Reload file**.

**Expected / Fix:** connection and row-edit permission are independent. Both Designer data managers
show **Allow row editing in CG Control** only while a workbook is connected. Off keeps the one
file-managed read-only route; on restores one compact **Edit rows…** modal behind Update without
allowing CG Control to replace the authored workbook. Both Runtime owners use a green check plus
ordinary Connected text, dark filename/status tags, and the same **Reload**, **View current data…**,
**Save and connect another Excel…** and **Detach** labels where those actions are permitted. Legacy
connected projects with no explicit mode remain file-managed until the author opts in.

## [x] B-400 — Workbook paths conflate the author's selected path with CG Bridge's effective Shared-files path ⟨priority: high — two legitimate locations were presented as one ambiguous path⟩ — FIXED 2026-11-07 · `openspec/changes/complete-weather-repeater-data/`

**Repro / Actual:** connect a direct Repeater or outer Sequence workbook from a shared/UNC location,
then inspect it in Designer and CG Control. Designer reduced the connection to a filename, while CG
Control showed only the Bridge response's resolved path, with no distinction between the portable
file key and the actual folder configured under Shared files. The resolved `C:\...` path is correct
when that setting is local; it becomes UNC when the setting is UNC. **Expected / Fix:** Designer
shows both the selected full Windows/UNC path and the portable **CG Control file** key beside the
filename. CG Control shows the portable **Share file** key and, after resolution, a separate **Read
from** local/UNC path. Direct Repeaters and Sequence-owned Repeaters use the same rule and coverage.

## [x] B-405 — Dynamic Repeater logos existed in starters but had no normal Image authoring route ⟨priority: high — a visible example depended on an otherwise hidden feature⟩ — FIXED 2026-11-07 · `openspec/changes/complete-weather-repeater-data/`

**Repro / Actual:** inspect the league starter: every team row can select a different logo through an
image field and binding. Select a normal Image element in Designer, however, and Dynamic / Data is
absent, so an author cannot build the same structure without source code or hand-edited project JSON.

**Fix / Acceptance:** Image elements expose the normal **Data key** control. Assigning a key creates
an image field and an `image` binding while preserving image-specific metadata and SVG acceptance.
When the composition is used by a Repeater, that field appears as a row image picker populated from
Project Assets and Shared Library. DOM and store tests exercise the public route rather than relying
on the built-in league project.

## [x] B-406 — The province temperature strip changed colour while showing no rule of its own ⟨priority: high — the educational starter appeared to use hidden behavior⟩ — FIXED 2026-11-07 · `openspec/changes/complete-weather-repeater-data/`

**Repro / Actual:** open the province-weather starter, change a temperature past its hot/cold
threshold and select the coloured strip. Its fill changes, but the strip shows no Value rule because
the fill effects were stored on the neighbouring number element alongside that number's text rules.

**Fix / Acceptance:** the strip itself owns the two fill rules and is explicitly named as a
Value-rules example; the number owns only its two text-colour rules. Both use the same `temp` field,
so output is unchanged while each selected element openly explains the behavior that affects it.

## [x] B-407 — Dynamic image fields exposed an editable asset id instead of an authored operator control ⟨priority: high — raw internal filenames/ids are not an operator workflow⟩ — FIXED 2026-11-07 · `openspec/changes/complete-weather-repeater-data/`

**Repro / Actual:** create an Image Data key and open Designer Preview. The value is an unrestricted
text box labelled only by the field, so the author/operator can type an internal asset id or filename.
CG Control offers a package-derived dropdown but the author cannot restrict its contents or permit a
local replacement. **Fix / Acceptance:** Image Dynamic/Data lets the author choose **Allowed images**,
**Browse Windows** or both, and explicitly select the project/shared assets in the dropdown. Preview,
direct fields and Repeater rows obey that one policy; no surface edits the raw id. Browse accepts the
same PNG/JPG/WebP/SVG contract, selected choice assets join the export closure with their project or
shared ownership, and legacy fields remain choice-only. Every authored/operator image selector uses
the same compact thumbnail trigger and visual Project Assets + Shared Library picker rather than a
filename-only combo; thumbnails use contain sizing so portrait, square and wide artwork is not
cropped. Picker/table previews are small WebP derivatives cached for the session and generated at
most two at a time, so a grid of heavy originals does not decode every full-size picture at once;
canvas, export and playout still use the untouched original. A genuinely empty image value hides and
clears the bound `<img>` instead of painting the browser's broken-image glyph or alt/file text.

## [x] B-408 — Alternating Repeater fill protruded behind rounded row corners ⟨priority: medium — a standard table treatment rendered visibly broken⟩ — FIXED 2026-11-07 · `openspec/changes/complete-weather-repeater-data/`

**Repro / Actual:** give the Repeater child composition a full-row rounded background plate, then
enable **Alternating row background**. The generated alternate fill covered the rectangular cell,
so its square corners remained visible outside the plate; an entrance/exit wrapper made the same
artifact move with the row. **Fix / Acceptance:** when the child has a visible, full-size rectangular
plate at its origin, the generated alternate cell inherits that plate's scaled uniform or per-corner
radius as its clipping mask. The fill still travels with independent row motion, but no square corner
can protrude. Rows without such a full-size plate retain the compatible rectangular behavior.

## [x] B-409 — Repeater row edit authority could not be set per column ⟨priority: high — identity fields had to be editable just to update statistics⟩ — FIXED 2026-11-07 · `openspec/changes/complete-weather-repeater-data/`

**Repro / Actual:** allow CG Control row editing for a direct Repeater or a Repeater inside a
Sequence. Every child field becomes editable, so the operator can replace stable identity values
such as a football team's name and logo while updating wins, losses or points. Reloading a workbook
also overwrites those identity columns. **Fix / Acceptance:** the Repeater data modal lists every
child column as independently editable in CG Control. Cleared columns remain visible but disabled in
manual entry and retain their authored values when CG Control loads/reloads a workbook; editable
siblings still stage normally behind Update. The same schema and behavior apply to direct and
Sequence-owned Repeaters. Because a new/reordered row has no authored locked identity, any locked
column also makes row count/order author-owned: Add, Remove and Reorder are disabled, and a workbook
with a different row count is refused without staging. The bundled Iran league starter locks team
name/logo and leaves statistics editable.

## [x] B-410 — The obsolete Image loader remained visible beside normal canvas tools ⟨priority: medium — two image-placement routes suggested different object types⟩ — FIXED 2026-11-07 · `openspec/changes/complete-weather-repeater-data/`

**Repro / Actual:** Designer already imports and places images through **Project Assets**, while
Shared Library images are available through the same visual source picker used by dynamic image
fields. The canvas toolbar and legacy rail nevertheless still showed a separate **Image loader**
stamp tool. **Fix / Acceptance:** remove Image loader from both tool presentations without removing
image elements or breaking old projects. Project images continue to enter by dragging them from
Project Assets; project/shared source replacement remains available in the visual picker.

## [x] B-411 — Animated weather icons restarted or replayed row entrance after page 1 ⟨priority: high — later province pages visibly snapped as they appeared⟩ — FIXED 2026-11-07 · `openspec/changes/complete-weather-repeater-data/`

**Repro / Actual:** play the paged province-weather starter through page 2 and continue to pages 3
and 4. Each composition page was built only when its turn began, so its nested Repeater entrance and
each external animated SVG document started again from frame zero; a fade-through could hide part of
the first reset but later pages still showed a fast return/jump. **Fix / Acceptance:** the two paged
weather starters opt into composition-page prewarming. Future pages are mounted and their nested
content settles while hidden; the exact prepared DOM and SVG document is revealed on every turn.
Browser coverage walks pages 1→2→3→4 and proves that source, node identity and icon geometry do not
restart after page 1. Other Sequence books keep lazy rendering unless explicitly opted in.

## [x] B-413 — A modern image field with no checked allowed images widens to every packaged picture ⟨priority: high — the operator sees choices the author never allowed⟩ — FIXED 2026-11-08 · `openspec/changes/preserve-empty-authored-image-allowlist/`

**Repro:** create an Image Data key, leave every checkbox clear in **Choose images…**, export and
import the template, then open its image picker in CG Control (directly or inside a Repeater row).
**Actual:** the undefined allowlist falls through to every project/shared image in the package; after
checking any one image, the now-explicit list is honoured. **Expected / Fix:** an explicit modern
`inputMode` with no checked images means an empty allowlist on Preview, workbook schema and CG
Control. Only a legacy field that predates `inputMode` retains the compatibility fallback to every
packaged image. Focused Designer and shared-schema tests cover scalar and Repeater-row fields.

## [x] B-415 — A newly added text can sit at the top of the Timeline but paint behind a live plate ⟨priority: high — authoring and rendered stack disagree⟩ — FIXED 2026-11-08 · `openspec/changes/frontmost-new-elements/`

**Repro:** reorder any sibling once so the layer owns explicit increasing `zIndex` values, select
the Text tool and add text over a live plate. **Actual:** `addElement` appends the text, so its
Timeline row appears front-most, but keeps the factory's `zIndex: 0`; the renderer sorts by
`zIndex`, so an older plate with a higher value paints over it. Dragging the row away and back
renumbers the sibling set and makes the text appear. **Fix / Acceptance:** insertion through the
normal Add path assigns the new element one value above the current sibling maximum. Timeline,
array and renderer paint order therefore agree immediately, including after earlier reorders; one
undo still removes the addition as before.

## [~] B-416 — Long timelines overlap frame numbers and cannot zoom to individual frames ⟨priority: medium — the ruler becomes unreadable above about 1,500 frames⟩ — `openspec/changes/adaptive-timeline-ruler/`

**Repro:** set a composition duration to 5,000 frames and inspect the Timeline at fit zoom. **Actual:**
the ruler's stride stops growing at 25, so hundreds of 3–4 digit labels paint over each other; the
global 20× ceiling still leaves 250 frames in view and never reaches a distinct line per frame.

**Fix / Acceptance:** choose one shared density from the visible frame count, measured viewport
width and largest label. At fit zoom, 1,500 and 5,000-frame rulers keep readable numeric gaps and
draw one vertical line per number. Maximum zoom scales with duration until at most 12 frames
occupy the viewport, allowing every frame to have its own number and line. Short compositions
retain the historical 20× range and all pointer/frame mapping remains unchanged.

## [~] B-417 — The clock ticker starter can reference an unknown separator asset ⟨priority: high — blocks export⟩ — `openspec/changes/rebuild-production-starter-gallery/`

Opening «زیرنویس با ساعت» imports its starter images under project-local asset IDs. The asset
rewrite previously skipped the image inside a ticker's separator, leaving an unresolved seed key.
Give the ticker a bundled separator icon, resolve it to its imported Project Assets ID and keep
shared-library separator references distinct.

## [~] B-418 — Choose picture clips image thumbnails ⟨priority: medium — the owner, 2026-11-09⟩ — `openspec/changes/contain-designer-picker-thumbnails/`

The picture chooser's grid assigns each thumbnail a fixed row, while its image used intrinsic
sizing inside a centered grid item. Tall or high-resolution images could exceed that row and
get clipped. Give the thumbnail a definite padded box and fit the entire image in it.

## [~] B-419 — Inline text editing opens at the starting position of an animated text layer ⟨priority: medium — the owner, 2026-11-09⟩ — `openspec/changes/position-inline-editor-at-rendered-frame/`

Keyframe a text layer's Y position, move the playhead to a frame where the text has moved,
and double-click it on the Canvas. The pointer hits the animated text, but the edit box uses
the saved base transform. Use the same evaluated pose for hit testing and the inline editor.
The edited text is then visible on that element across the animation.

## [~] B-420 — The timeline draws a dotted Hold boundary when no Hold start was authored ⟨priority: medium — the owner, 2026-11-09⟩ — `openspec/changes/show-authored-hold-range-only/`

Clear Hold start on a composition with an Outro start, or open the revised forecast starter.
The timeline draws a dotted line and shaded range from the computed playback cue. Show the
Hold line and shading only after Set records an explicit Hold start. Draw the orange Outro
line from its authored marker independently.

## [~] B-423 — Deleting a lower Plate leaves stale reveal masks ⟨priority: high — the owner, 2026-11-09⟩ — `openspec/changes/live-plate-reveal-mask/`

Deleting Plate 3 left a reveal mask on Plate 2 that still targeted its source. Remove dependent masks
when the last Plate declaring their lower source is deleted. Undo restores both the Plate and its
masks. On open, repair already-dangling masks in memory, show a notice and mark the project unsaved.
The valid mask from Plate 1 to Plate 2 in the reported project survives.

## [~] B-428 — Rehearse Stop hides the Designer checkerboard ⟨priority: high — owner, 2026-11-10⟩ — `openspec/changes/keep-rehearse-checkerboard/`

**Repro / Actual:** Enter Designer Canvas Rehearse, play a graphic on a transparent stage, then Stop. The checkerboard disappears with the graphic.

**Expected / regression:** WHEN the Outro finishes THEN the graphic is hidden and the checkerboard remains visible; Play is still available.

**Follow-up:** The shared runtime CSS also hides the preview document body when pending. Restoring the stage alone leaves the entire frame transparent. The cleared Canvas restores body opacity and verifies both checker colors in the rendered frame.

## [~] B-430 — Space transport in the Designer timeline and Rehearse ⟨priority: high — owner, 2026-11-10⟩ — `openspec/changes/designer-space-transport/`

**Repro / Actual:** Press Space with focus outside inputs in normal Canvas editing and in Rehearse. The active transport is not consistently started.

**Follow-up:** Space starts playback in both modes, but pressing it again during playback has no effect.

**Expected / regression:** Space starts either idle transport. In normal editing it pauses the timeline at its current frame. In Rehearse it runs the same Stop action as the transport button and plays the authored Outro before clearing the graphic. Preserve typing, native button and dialog handling.

## [~] B-431 — A Follow video closes before a plain text Outro starts ⟨priority: high — owner, 2026-11-10⟩ — `openspec/changes/coordinate-follow-video-with-outro/`

**Repro / Actual:** Open text-and-videoBackground.cgproj, play and Stop. The composition-following video plays its tail before the plain Text layer’s 510–539 opacity fade.

**Expected / regression:** WHEN Stop begins the authored Outro THEN plain text keyframes and composition-following media share the authored time. Allow the author to place the text fade before the video tail. Cover a frame during the fade and the settled end.

## [~] B-435 — Normalising a Sound creates another project asset and changes its other uses ⟨priority: high — owner, 2026-11-11⟩ — `openspec/changes/normalise-audio-layer/`

**Repro / Actual:** Normalise a placed Sound. The Inspector measures the new WAV, the original remains alongside it in Project Assets, and all uses of the original asset are redirected. The action disappears at the target.

**Expected / regression:** Normalise the selected Sound layer without duplicating its asset. Show the applied gain and provide a way to remove it. Respect the measured true-peak ceiling and keep the layer's manual volume and fades separately editable.

## [~] B-436 — Adding a Sound that exceeds the timeline has no Extend choice ⟨priority: high — owner, 2026-11-11⟩ — `openspec/changes/extend-audio-duration/`

**Repro / Actual:** Add a Sound longer than the active range. Its measured length is available, but the placement skips the duration guard used for video.

**Expected / regression:** Show the clip duration and offer Extend for an overflowing Sound placement in the active composition. The sound remains a one-shot with its own entrance, offset or exit timing.

## [~] B-437 — Static media can repeat with its Hold setting hidden ⟨priority: high — owner, 2026-11-11⟩ — `openspec/changes/expose-static-media-hold/`

**Repro / Actual:** A Static composition with a retained Loop choice can repeat an unmarked video during Rehearse or Preview. Playback hides the Hold selector without an Outro marker. The supplied project stores Loop on a 50-frame composition at 25 fps and contains a 40.04-second video asset without a placed layer.

**Expected / regression:** Show the composition-owned Freeze and Loop media choices for Static compositions containing visible Video or Lottie. The media checklist appears for Loop and lets the author opt clips out of repeats. A Follow layer's Inspector shows its effective timing; composition Playback owns its Hold behavior.

## [~] B-438 — Clearing the project title shrinks the rename field ⟨priority: low — owner, 2026-11-12⟩ — `openspec/changes/keep-project-rename-field-usable/`

**Repro / Actual:** Double-click the project title in the Designer toolbar and delete the selected text. The inline field shrinks.

**Expected / regression:** While the empty draft is focused, the field stays large enough to enter a replacement and clears the adjacent Save control. Measure the field and confirm a new Persian title in Chromium.

## [~] B-439 — Duplicated compositions retain disconnected Data keys ⟨priority: high — owner, 2026-11-14⟩ — `openspec/changes/repair-duplicated-composition-data-keys/`

**Repro / Actual:** Duplicate a composition containing a Data-key-bound text element, then enter another key on the copied text. In `3ghab.cgproj`, copies `plate2` and `plate3` retain the `p1-t1` binding to an element ID found only in `plate1`. Both phantom fields appear in the exported template's operator form.

**Expected / regression:** Duplicating remaps bindings to the copied elements. Editing the copy's key renames its field and preserves the original. Opening or exporting the affected project and importing its existing VCG recover the valid titles and preserve authored fields without a binding.

## [~] B-451 — Help authors create the missing Focus destinations for a multi-plate preset ⟨priority: high — owner, 2026-11-23⟩ — `openspec/changes/author-designer-focus-effects/`

**Reported.** In a four-plate preset with host and three guests, the host can use an
existing one-plate preset. The other three Focus lists offer only No destination.
The Inspector does not identify the source each number refers to or show how to create
its matching one-plate destination.

**Expected.** Show the plate name beside each Focus number and explain the effect of
enabling it in CG Control. An author can select a matching existing destination or
create and link an editable one-plate preset for the same source. Creation and linking
are undone together. Existing destinations and presets retain their authored settings.

## [~] B-472 — Keep countdown steps in time order after zero ⟨priority: high — owner, 2026-12-09⟩ — `openspec/changes/order-countdown-steps/`

**Repro / Actual:** Add a countdown step and set it to run one minute after zero. The editor can leave it above At zero, so validation rejects the schedule.

**Expected / regression:** Adding and editing thresholds puts the steps in time order. Reopening retains At zero, one minute after, and two minutes after with their own changes. All three execute even when the displayed clock holds at zero.

## [~] B-473 — Use the Preview date and time picker in Repeater rows ⟨priority: high — owner, 2026-12-09⟩ — `openspec/changes/edit-repeater-clock-targets/`

**Repro / Actual:** Open Rows and data file on a Repeater whose child countdown exposes its target. The target cell is an ordinary text input showing the serialized timestamp.

**Expected / regression:** Use the same calendar and clock controls as Preview for the row target. After Apply rows and reopening, preserve the selected instant and its canonical value for Excel and playout.

## [~] B-474 — Keep image choice and upload legible in structured rows ⟨priority: medium — owner, 2026-12-09⟩ — `openspec/changes/edit-repeater-clock-targets/`

**Repro / Actual:** Open Repeater data with a calendar, a city field and an image field set to choices and upload. The browser's file input crowds and clips the image picker.

**Expected / regression:** Align the image controls with the calendar and city inputs. The cell shows the selected thumbnail, a compact choice picker, and an icon button with an Upload image tooltip. Both actions work and the uploaded image survives applying and reopening the rows.

## [~] B-475 — Preserve hidden layers and the active Step picture in Preview ⟨priority: high — owner, 2026-12-09⟩ — `openspec/changes/order-countdown-steps/`

**Repro / Actual:** Rehearse a countdown with an At zero picture change inside a Repeater. Refreshing asset URLs or reapplying row values can replace the active picture with the base image. A hidden background prepared for a Show in one step can also appear in a different step that changes only its opacity.

**Expected / regression:** The active step picture remains selected through browser repaints, URL resolution and updates to the base image. Leaving the step restores the latest base. An authored-hidden Rectangle shows only in a step with an explicit Show.

## [~] B-476 — Preserve Excel clock times and local timestamps in Repeater workbooks ⟨priority: high — owner, 2026-12-09⟩ — `openspec/changes/read-excel-clock-times/`

**Repro / Actual:** Type a time such as `19:28` into an Excel Repeater workbook and import it. The row shows the stored day fraction. A typed date with a time likewise arrives as its numeric serial.

**Expected / regression:** Excel time-formatted cells import as a clock string. Date-and-time cells import as an offset-free local timestamp using the workbook's 1900 or 1904 date system. Ordinary numeric and text identifiers retain their values. [Excel number formats](https://learn.microsoft.com/en-us/dotnet/api/documentformat.openxml.spreadsheet.numberingformat), [Excel date systems](https://support.microsoft.com/en-us/excel/date-systems-in-excel).

## [~] B-477 — Recover from browser write restrictions when saving a data sample — `openspec/changes/read-excel-clock-times/`

Saving and connecting an Excel sample surfaced a raw browser error if the selected file or folder did not allow writing. Designer falls back to a real download with the same workbook and offers to connect that file explicitly. Reload uses a successfully written or selected file. Cancellation and failed writes preserve the previous connection.

## [~] B-478 — Keep long frame counts on one line in Preview ⟨priority: medium⟩ — `openspec/changes/keep-preview-frame-count-together/`

**Repro / Actual:** Open Preview for a 1,307-frame composition. The fixed number box can split the frame count at the slash.

**Expected / regression:** Both numbers and the separator stay together and fully visible beside elapsed time. Check real text geometry for four and six digits at ordinary and compact window sizes.

## [~] B-479 — Play the Rehearse Outro before clearing ⟨priority: high⟩ — `openspec/changes/play-rehearse-outro-before-clear/`

**Repro / Actual:** Press Stop before Hold with an unchecked Loop middle shape fading after Out. The shape disappears immediately. With visibility changes alone the cursor jumps to the last frame while the shape is still visible.

**Expected / regression:** Follow the visible exit to completion. Play the unchecked tail once if Stop skipped Hold, and never replay a tail that already ran. Verify the picture and cursor in Chromium and the two clocks with deterministic controller tests.

## [~] B-480 — Preserve modal edits on a stray backdrop click ⟨priority: high⟩ — `openspec/changes/keep-designer-dialogs-open-on-backdrop/`

**Repro / Actual:** Open the crop and background editor, adjust a crop and click the dimmed area outside. The dialog closes and loses the draft.

**Expected / regression:** Keep all Designer modals open on backdrop presses. Retain the prepared PNGs, crop and parent file selection. Keep the existing close, Cancel and Escape behaviours.

## [~] B-481 — Keep wide video graphics visible in Project Assets ⟨priority: medium⟩ — `openspec/changes/show-complete-video-thumbnails/`

**Repro / Actual:** A wide lower third appears in the Inspector, but its square asset tile clips the artwork. A transparent centre or a blank midpoint can leave the tile empty.

**Expected / regression:** Fit the frame over a transparency grid in both grid and list. If the midpoint is transparent, try visible alternatives without changing the Inspector or playback. Check actual poster pixels at both edges.

## [~] B-483 — Give each Playback mode its own help line ⟨priority: medium⟩ — `openspec/changes/separate-playback-mode-help/`

**Repro / Actual:** Open the Info dialog next to Playback mode. The descriptions run together in pairs.

**Expected / regression:** Each existing mode has its own short line in selector order. Check actual layout at the reported window width.

## [~] B-484 — Keep the canvas frame count together at narrow widths ⟨priority: medium⟩ — `openspec/changes/keep-canvas-frame-count-together/`

**Repro / Actual:** Rehearse a 271-frame project in an 1116 px wide Designer window. The count beneath the canvas breaks before the total.

**Expected / regression:** The current frame and total remain together and readable alongside the elapsed time and playback controls at narrow widths.

## [~] B-485 — Select Auto text across its full rendered width ⟨priority: medium⟩ — `openspec/changes/pick-autosized-text-at-rendered-bounds/`

**Repro / Actual:** Set text to Auto and lengthen the Persian line. The visible right edge cannot be selected until the author switches to Fixed and back. A short line can also leave an invisible target.

**Expected / regression:** Use the current measured box for selection, inline editing and binding, with the same position, direction and zoom as the outline. Check both edits without toggling Sizing.

## [~] B-486 — Disable ineffective settings on Auto text ⟨priority: medium⟩ — `openspec/changes/disable-ignored-auto-text-controls/`

**Repro / Actual:** Text Wrap and manual width and height edits remain available when the runtime sizes text to its content.

**Expected / regression:** Disable automatic wrapping and manual dimensions in Auto. Keep explicit newlines and horizontal alignment usable. Preserve the Fixed wrapping preference and existing sizing safeguards.

## [~] B-487 — Make Follow composition easy to find ⟨priority: medium⟩ — `openspec/changes/highlight-media-follow-composition/`

**Repro / Actual:** The owner could barely distinguish Follow composition from the surrounding timing and source information.

**Expected / regression:** Give the Follow action a link icon and contrasting full-sized button while preserving timing and availability.

## [~] B-491 — Stabilise the Video Inspector poster ⟨priority: medium⟩ — `openspec/changes/stabilize-inspector-video-poster/`

**Repro / Actual:** Dragging a timing field while the clip poster updates can move the Inspector rows.

**Expected / regression:** Reserve the converted frame's aspect ratio so decoder metadata changes cannot shift the fields. Preserve the 140 px cap and contain fit.

## [~] B-488 — Size the Auto editing box while typing ⟨priority: medium⟩ — `openspec/changes/resize-auto-text-while-typing/`

**Repro / Actual:** Double-click a short Auto title on the canvas and type a longer Persian line. The inline editor keeps its fixed width and height until commit.

**Expected / regression:** Grow and shrink the box during input. Keep the Auto anchor still, respect explicit line breaks and preserve Fixed editing.

## [~] B-489 — Remove manual video timing controls ⟨priority: medium⟩ — `openspec/changes/simplify-video-timing-inspector/`

**Repro / Actual:** A detached video shows a manual editor. After testing direct manual creation the owner withdrew the request for editable video boundaries and frame equivalents.

**Expected / regression:** Keep Follow composition. Remove Add phase marks and both manual fields for all Video states. Keep old timing effective until changed. Remove Clear phase marks from saved and detached Video states. Keep Detach without promising an editor. Lottie is unchanged.

## [~] B-492 — Rehearse jumps to Outro start during a Manual Follow entrance ⟨priority: high⟩ — `openspec/changes/advance-manual-follow-ruler/`

**Repro / Actual:** Place a 271-frame Follow clip at 25 fps with Manual Freeze and automatic Hold start. The picture plays properly but the ruler jumps to frame 218 on Play.

**Expected / regression:** Show the entrance at project rate for 8.72 s, park the cursor at 218 and follow the real exit on Stop. Preserve the actual video and marked playback.

**Owner extension:** Check the same continuity through static artwork, animated text, groups, nested scenes, crawls, sequences, Lottie and mixed media across playback modes. Honour the authored range, frame rate, Hold timer and direction. Preserve deliberate loop seams, manual exits, seeks and immediate cuts. Rehearsal observation must leave actual content timing unchanged.

## [~] B-490 — Keep still artwork visible throughout marked Freeze playback ⟨priority: high⟩ — `openspec/changes/play-marked-native-freeze-to-end/`

**Repro / Actual:** Rehearse a 25 fps title with Hold start 19, Outro start 41 and end 50. The author sees a jump to 41 and removing the nested title makes the remaining static bar disappear at the start of the exit.

**Expected / regression:** Advance 19 through 41, then hold for the chosen duration and keep the rectangle visible through 49. Verify Manual and timed Auto-out with a trimmed title and the timed rectangle alone. Keep immediate Static cuts and avoid a second media exit.

## [~] B-482 — Play the Follow video middle before freezing ⟨priority: high⟩ — `openspec/changes/play-follow-video-through-freeze/`

**Repro / Actual:** Rehearse a 542-frame clip at 50 fps under Manual Freeze. At Hold start (217) both picture and cursor immediately advance to the Outro marker (449). Setting the markers after the video loads can hide the picture as soon as Stop starts. After Auto-out, dragging the ruler leaves the canvas empty.

**Expected / regression:** The **Freeze at stop** option plays through the marked middle once, parks at 449 and exits through 542 on Stop. Check decoded motion and cursor progression in Chromium. Seeking after either Manual or Auto-out should immediately show the requested frame with Rehearse still selected.
