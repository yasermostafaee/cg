# Engine architecture — the big picture

> **Read this first.** It's the map of how a graphic flows from the canvas editor
> to air. Each engine has its own deep-dive (linked below); this page is how they
> fit together. Keep it in sync — see the doc-sync rule in
> [`CLAUDE.md`](../../CLAUDE.md).

## The one-sentence version

The **Designer** edits a **`Scene`** (a [`@cg/shared-schema`](../../packages/shared-schema)
Zod document); [`@cg/template-runtime`](../../packages/template-runtime) turns that
same `Scene` into live DOM and drives its animation + playout; the **same runtime
code** powers the Designer's preview, the exported single-file HTML, and CasparCG
playout — so **what the Designer shows IS what airs**.

## Data flow

```
            AUTHOR (Designer canvas editor)
                       │  edits
                       ▼
            ┌──────────────────────┐
            │   Scene  (in memory)  │   one Zod document: layers/elements,
            │   @cg/shared-schema   │   fields, bindings, animation tracks,
            └──────────────────────┘   lifecycle, playout, compositions
                       │
        ┌──────────────┼───────────────────────────┐
        │ build+drive  │ pack                       │ pack
        ▼              ▼                            ▼
 ┌─────────────┐  ┌──────────────┐         ┌─────────────────────┐
 │  Preview    │  │  .vcg package │         │ single-file HTML     │
 │  iframe     │  │  @cg/vcg-format│        │ (file://-safe IIFE)  │
 └─────────────┘  └──────────────┘         └─────────────────────┘
        │                │                           │
        └────────────────┴───────────┬───────────────┘
                                      ▼
                         @cg/template-runtime
                  createRuntime(scene) → DOM + animation
                  + applyFieldValues   (live data binding)
                  + PlayoutController   (in → hold → out, loop/auto-out)
                                      │
                          installCasparGlobals(runtime)
                                      ▼
                    CasparCG HTML producer calls
                  window.play / update / stop / next / remove
```

### 1. Authoring → `Scene`

The Designer's canvas editor and inspector mutate a `Scene` in renderer state.
Every domain shape (elements, fields, bindings, keyframe tracks, lifecycle,
playout, nested compositions) is a **Zod schema in `@cg/shared-schema`** — the
single source of truth for the data model. The editor never invents structure the
schema doesn't define; **a data-model change starts in the schema**, then flows to
the editor UI and the runtime renderer (the "Where features go" map in
[`CLAUDE.md`](../../CLAUDE.md)).

### 2. `Scene` → live DOM (the runtime)

Ticker text measurements are isolated from composition visibility and ancestor transforms: a
temporary document-level probe uses the ticker's typography, then leaves the DOM. The same layout
coordinates therefore feed both a standalone ticker and one inside a hidden or scaled composition.

Live preset transitions share one motion phase planner in `@cg/shared-schema`. The Bridge uses
channel frames for native picture and mask tweens and sends matching endpoints to the resident
background and foreground pages. CG Control uses the same frame budget for a local rehearsal.
The temporary title hold uses authored composition scopes and ends after the destination settles.
Preview follows a confirmed programme action directly, while its separate rehearsal still runs
the effect.

[`@cg/template-runtime`](../../packages/template-runtime)'s `createRuntime(scene)`:

- **builds** the DOM tree from the scene (scene-builder),
- **applies** the current field values onto that DOM by walking the scene's
  declared bindings (`applyFieldValues`),
- **animates** keyframed properties per frame (animation-applier + keyframe-eval;
  values are numbers, hex colours, or D-110 whole-shape path snapshots — the
  path morph interpolates anchors by stable id via the schema's shared
  `lerpPathSnapshot` and feeds the same `pathD` builder the static render uses),
- exposes an **optional, observation-only root-element frame seam**
  (`RuntimeBootOptions.onRootElementFrames`) after animation paint. It reports the
  global root's animated element ids with the frame each element was actually
  painted at; nested composition scopes are deliberately excluded, observer
  failures are isolated, and broadcast hosts do not install it. The Designer
  preview is the sole production consumer: it relays the batches to the authoring
  shell so canvas geometry can follow elements whose Hold clocks differ without
  feeding anything back into runtime timing or paint,
- **renders a content-driven HOLD as a repeating `[contentStart → outPoint]`** — D-133's
  hold loop: the furniture replays the range while the content runs, instead of the
  timeline parking on one frame. It is a RENDERING of the existing hold, not a new phase
  and not a new `PlayoutMode`: the range is the two shipped lifecycle markers, and the
  hold's start/end conditions and the OUT after it are unchanged. 🔴 The wrap re-renders the
  COMPOSITION FRAME ONLY — it cannot reset or restart a content driver, because the loop
  driver's sole output is `applyFrame` and a content driver runs on its own clock. Under any
  hold that is not content-driven the range is INERT (the Designer's Playout panel says so,
  and names the missing condition),
- **drives** the broadcast lifecycle and playout timing — entrance → hold → exit,
  auto-out / loop cycles with timed or content-driven holds (PlayoutController +
  FrameDriver; the ticker's TickerDriver, the countdown clock's ClockDriver, and
  the finite sequence's SequenceDriver signal content completion for
  content-driven holds; `runtime.next()` dispatches per scope to sequence
  drivers — the D-031 steps seam; the repeater's RepeaterDriver stamps one
  child-composition scope per data row through the `wireScopeSubtree`
  factory — count at play and values live by default; a dated schedule instead refills the
  visible rows at their expiry times. A calendar schedule resolves each city's time from the
  active date at its configured offset. Pause-safe item entrance/exit motion uses the shared
  transition sampler and exits join the existing element-outro ledger),
- **returns through composition frames** for a Ping-pong Loop cycle. After the forward Outro
  and the authored delay, PlayoutController uses a once-only FrameDriver to paint the active
  range in descending order. The same scope renderer applies native animation and visibility,
  and the following forward pass runs the usual content and media re-arm. Finite repeats count
  forward passes and settle at the last Outro,
- **plays Upcoming Programs** through the dedicated authored element and shared sequence lifecycle.
  The first visible page and the exiting page resolve their own Entrance and Exit effects. The
  runtime animates either the page group or its cards at logical stagger offsets. A delayed card
  exit joins the element's completion before the composition can start its Content-driven Outro.
  Page changes use the shared sequence transition. The optional Exit then enter path samples two
  independent card effects at that boundary and waits for the last outgoing card before starting
  the incoming page. In-group focus changes keep their own effect targets.
  Designer Canvas and Rehearse enable private rows and sample artwork through an explicit boot
  option. CG Control PVW passes the selected stack row's current draft to its local runtime.
  Confirmed manual lists are stored per stack row and reach the resident output page in the
  explicit Take control payload. Playback snapshots the selected list for that run. In the absence
  of a manual list, the output can use the Designer's published Prepared list. The Bridge serves
  uploaded photos, videos and posters by a validated content hash from the template's own origin.
- **positions frame-mapped media at the Designer playhead** — D-135: `tick(frame)`
  reaches every `LottieDriver` AND every `VideoDriver` (`positionAt`), so scrubbing AND
  explicit playhead-only modes animate a Lottie and a `<video>` on the canvas instead of
  leaving them on a static poster. Ordinary forward Canvas Play uses the real lifecycle,
  just like Preview; reverse, Preview loop and ping-pong advance the authoring frame and
  post `scrub`. Lottie's `clipPositionAt` shares elapsed/rate/window arithmetic, with an explicit
  Follow-only continuous-scrub policy; Video's `positionedClipMs` resolves its continuous
  authoring view separately from the on-air `expectedClipMs` Hold policy. A driver that is running
  its own lifecycle owns the frame and is not fought. The video is positioned PAUSED by
  `currentTime` (§9.5 (a) — the forward-1× hybrid rejected): a tick that finds a seek in
  flight skips, so play shows the nearest decodable frame while the Preview stays the
  frame-true rendition; the node is resolved through the handle's `live()` on every
  access (B-137), and the at-rest canvas poster is now a pre-tick transient for video
  exactly as for the Lottie. The ticker, the clock and the sequence are DELIBERATELY
  carved out of scrub: they are functions of real time, with no frame N of a crawl to show.
  They run through real content drivers during ordinary Canvas Play. An optional read-only
  root-frame observer updates the host timeline/Preview counters without feeding scrub ticks
  back into the controller; static roots retain an authored display-only clock,
- **derives FOLLOW-source media windows from the composition's lifecycle** —
  `media-phases-follow-composition`: a Lottie/video whose `phases.source` is
  `'composition'` stores the RELATIONSHIP (intro settles at the content start, outro fits
  the OUT segment), and `createRuntime` derives the concrete window at
  driver construction through `followWindowMs` (`@cg/shared-schema`) + the
  `lottieFollowWindow` unit adapter (`@cg/lottie-bridge`) — one derivation, re-run on
  every scene replace, never baked. A follower contributes nothing to the entrance
  settle (it derives FROM it). Legacy media markers/`holdAt` do not govern Follow. Freeze
  parks both Follow Lottie and Video at the derived source Outro start, independently of
  entrance duration; native furniture and root telemetry share the composition Out point,
- lets an **element own its own exit** — the D-125 element-outro seam: `out()` /
  `stop()` route independent exits through a ONE-SHOT ledger before the background closes.
  Composition-following Video uses the same ledger but starts on its composition's Outro frame
  and completes alongside its native keyframes. That await is **bounded at the ledger entry** (session Z): a driver
  whose `playOutro()` never settles would otherwise strand the exit — and, because
  `stop()`/`out()` are guarded on the lifecycle state, take every later operator command
  with it — so the bound fires an `error` event and lets the exit proceed. The guard has a
  thirty-second minimum, extends for a driver's reported finite exit plus grace, pauses with
  playback and is cancelled by replay/removal; a held Sequence page includes its inner row exit,
- **parks the content of a LOOK that is not on screen** — `B-150`: a look switch shows one
  composition instance and hides the rest with `display: none`, and hiding a node stops
  nothing inside it. `LookMediaPark` (`look-media.ts`) SILENCES hidden content
  unconditionally and PAUSES it as the policy half, reviving it IN PLACE — `VideoDriver`
  re-anchors to the media position rather than seeking, so a switch back is seamless.
  `B-217`: a revive is owed ONLY to a driver that was running when parked (`isRunning()` is
  asked before the pause) — `VideoDriver.resume()` / `LottieDriver.resume()` START a
  never-started driver, and a blind revive set clips playing in the Designer canvas, which
  never plays. Membership is asked of the DOM (`Element.contains`) because `display: none` is
  a DOM fact and a parallel table could disagree with what is on screen; the video registers
  its node as a getter (`live()`), so a node the preview's pool transplanted is still the one
  asked. 🔴 Two things are deliberately
  never parked: content that GATES A HOLD (a paused driver never completes, so the graphic
  would never come off air) and CLOCKS (a parked countdown returns claiming time it does not
  have). ⚠ The pause is the half a future operator toggle governs; the silence is not a
  policy and must not become one,
- cascades all of the above through **nested composition instances**.

The renderer talks to its "backend" only through the typed `window.cg` bridge; the
runtime is the thing on the other side of that seam for graphics. See the
[template-runtime deep-dive](../../packages/template-runtime/README.md) for how it's
built and how to extend it.

### 3. `Scene` → preview / export (same runtime, three outputs)

The runtime source is bundled once into two payloads
(`packages/single-file-export/scripts/bundle-runtime.mjs` → `cgJs` ESM +
`cgJsIife` IIFE) so all three consumers run identical logic:

| Output               | Who runs it                   | How the runtime is delivered                                                  |
| -------------------- | ----------------------------- | ----------------------------------------------------------------------------- |
| **Preview iframe**   | Designer, live while editing  | ESM bundle injected via `srcDoc`                                              |
| **`.vcg` package**   | the Runtime app / a CG server | ESM bundle inside the package ([`@cg/vcg-format`](../../packages/vcg-format)) |
| **Single-file HTML** | CasparCG (file://)            | IIFE bundle, exposes `window.CG`, targets old CEF                             |

Accelerated Designer rehearsal injects a Preview-host clock. Each fresh Play rebases its epoch to
the real present; Resume keeps the existing epoch. This affects neither stored deadlines nor the
normal wall clock used by real-time Preview and exported output. An actually past deadline stays past.

The exported `index.html` calls `createRuntime(scene)` then
`installCasparGlobals(runtime)`, which wires CasparCG's bare global calls
(`play`/`update`/`stop`/`next`/`remove`, JSON **or** legacy XML payloads) to the
typed runtime.

The single-file page served by CG Bridge declares live placement in its page head.
Its `CG UPDATE` callback applies the reserved `__cg.position` control to the
resident stage using the channel raster from the served URL. The same scene,
media, and playback controller stay mounted. The authoring canvas has no output
placement callback.

**The served bundle runs on CasparCG's CEF, not a modern browser (B-066).**
The compat baseline is **Chromium 71** (CasparCG 2.3 LTS). esbuild `target`
lowers SYNTAX only — newer built-in METHODS (`replaceAll` et al.) pass
straight through a correctly-targeted bundle and abort the template at boot
on air. Guards: the broadcast-tier lint bans post-baseline built-ins at the
source line (`@cg/eslint-config` `cef-compat`, one curated list) and
`@cg/single-file-export`'s `cef-compat.test.ts` scans the exact emitted
bundle artifacts (covers bundled dependencies too); every CasparCG-facing
esbuild target is pinned to `chrome71`.

**Image assets (D-062 + D-040).** The runtime emits `<img data-cg-asset-id>` and
takes an `assetUrls` boot option that wires each `src`. Image bytes are resolved
through one seam — `resolveImageAsset` / `collectImageElements` in
[`apps/designer/src/platform/image-export.ts`](../../apps/designer/src/platform/image-export.ts) —
and inlined per output (preview: host blob URLs; `.vcg`: packaged relative paths;
HTML: base64 data URIs). An image element's `source` (`'project' | 'shared'`)
selects which store its `assetId` resolves from: a per-project `AssetStore` or the
device-level `SharedImageStore` (the shared image library; a `source: 'shared'`
image is a "logo"). `compositeImageSource` tries the source-indicated store first
and the other as a fallback, so the same resolver covers all three outputs; a
reference that resolves in neither store is reported by `Exporter.preflight`
(`.vcg` blocks, HTML warns) and renders a placeholder in preview.

**The page CasparCG plays is baked by CG Control, and rebuilt when its runtime
changes (`C-034`, `PAGE-REBUILD-01`).** CG Control never serves the `cg.js` inside a
`.vcg`. At import it runs `verify` → `unpack` → `ExporterSingleFile` with its OWN
`cgJsIife`, Lottie player, base CSS and font faces (`produceTemplateDelivery`), so a
page is as old as the console that built it. It also keeps the verified `.vcg` on
CG Bridge (`templates.source.put`) and stamps the page with a `PageBuild`: the
console's release, and `pageRuntimeBuild`, a fingerprint of those inputs plus
`EXPORTER_SHELL_REVISION`, which a test pins beside the shell's output.

A console whose fingerprint differs rebuilds each kept page on connect, through the
same call. CG Bridge stores the new page as a new version at a new serve path. It
swaps it into the channel lists only once no row has the old page on a layer.
Extension point: anything new that goes into every page must enter the fingerprint;
a change to the shell itself must bump the revision.

**External CG v2 HTML output.** The exporter adds the managed resume marker when the scene
and the embedded runtime support it. Playout calls `window.apasaiCg.applyState` with the restored
field data, visibility and absolute page. The [managed stage](../../packages/template-runtime/src/managed-static-stage.ts)
builds a fresh hidden scene, waits for fonts and images, and then publishes it in place without an
entrance animation. Playout owns the layer transform. The pilot supports a static scene on page
zero or one authored finite manual Cut sequence. The sequence marker declares the page limit.

The template catalogue also carries each managed Look's composition instance ID from the verified scene.
CG Control matches it to dynamic field groups in Inspector. Reload on a matching console and Bridge
populates this optional metadata for previously imported templates whose source package has Looks.

For PVW Pan, the console holds normalized focus in the row draft. Inspector Update submits one crop
batch to CG Bridge. Bridge validates each target with the Take seating plan, stores the matching crop
with the row state and uses it in the first FILL before reveal.

The retained page uses the same output renderer in PVW and PGM. The PVW host frame identifies
rehearsal without changing the HTML. The renderer shows the chosen Live Source background in
Designer and that frame, and applies the authored Show fallback on air setting in the programme page.
Bridge scopes a temporary fallback hold to plates whose coverage changes during a PGM look
switch. It releases the matching hold after the primary mixer commit and an output tick.
For editable own masks, PVW and Bridge use the carrier's authored plate identity to expand an edit
to each eligible preset. The retained page redraws the active preset's SVG clip on its existing
fallback node from the same normalized placements Bridge uses for the mixer. The foreground pass
reserves the editable plate's full extent when classifying higher artwork.

An authored plate can allow an operator move or resize to settle over another ordinary plate.
The carrier preserves that permission and the authored depth even when the preset starts with
separate pictures. The Bridge keeps verified producers seated and validates new overlaps before
writing to Programme. On supported pages both artwork passes acknowledge immediate placement,
and animated moves share a native mixer phase deadline with the artwork.

CG Control's live layout compiler packages its layout, frame and preset definitions, and embedded
background as a regular VCG scene and asset bundle. The catalogue retains the source package
revision for editing and duplication. Each preset gives Focus a stable origin. The PVW frame
applies its own preview state, and Bridge applies the Programme transition to the already-seated
inputs and restores that origin's placements on Return.
On Push and Slide over, the retained page receives the same aperture and progress as the native
mixer. It moves the pictures' attached graphics with their frames and clips the departing artwork
as the entering frame reveals itself. Existing pages receive this phase after their runtime rebuild
adds the Focus slide capability marker.

Designer writes optional Focus settings to the originating Look in the project. VCG import
carries the settings from the verified scene after checking that each destination still displays
exactly the origin's matching plate. CG Control uses the carrier to build the numbered controls.
The Bridge uses the same carrier to resolve the originating preset's input bindings and plan
Focus, direct switches and Return. The authored solo composition supplies its own crop and artwork.

**Countdown steps (`D-141`, `DELTA-RUN-NEXT-VERSION-01-A` … `-F`) are compiled by the runtime, from
the scene.** A countdown flips one attribute on its scope root per step crossing; `step-css.ts` turns
the steps' changes into one stylesheet of inherited custom properties at boot, and `step-effects.ts`
cues what a variable cannot carry (a picture swap, a composition instance's own entrance and exit).
The preview, the `.vcg` and the single-file page therefore run the same compiler over the same scene,
and neither exporter has a steps code path (see `packages/template-runtime/README.md`, "Countdown
STEPS"). D-141 v1's zones migrate into steps on load (`migrateCountdownZones`).

The `textOffsetY` scene property moves text ink after alignment in fixed Text, Ticker, Clock and
Sequence text pages. It is carried by the shared renderer and the static and animated text builders,
so the Designer Canvas and exported page use the same authored offset.

## The editor ↔ schema ↔ runtime triangle

```
        edits / validates            renders / drives
 editor ───────────────► Scene ◄─────────────── runtime
   ▲      (shared-schema)        (template-runtime)  │
   └──────────────────────────────────────────────┘
        preview reflects exactly what the runtime produces
```

- **Schema is the contract.** Both the editor and the runtime depend on
  `@cg/shared-schema`; neither encodes the data model independently. Change the
  schema and both sides adapt.
- Designer's composition load, VCG projection and CG Control import share the binding repair in
  `@cg/shared-schema`. It checks targets inside their owning document before the export or import
  builds its field metadata and rendered page.
- **The runtime is the renderer of record.** The Designer does not have a second,
  "preview-only" renderer — it embeds the real runtime. This is deliberate: it
  removes preview/playout drift.
- **Behaviour lives in specs, not prose.** The _what_ (the behavioural contract for
  lifecycle/timing, animation, bindings) is captured in OpenSpec living specs and
  changes under [`openspec/`](../../openspec); the engine docs describe _how it's
  built_. Don't duplicate behaviour between them.

## Programme-return transport

CG Bridge's `playout-pgm-topology.ts` joins a signed-in channel mapping to Playout's reciprocal
channel links. `PlayoutPgmMonitors` owns the demand-driven picture and sound relays for each
verified member. Opaque resource keys keep stream tickets and status events attached to the
same physical mapping. The Monitor Strip consumes that data through the Runtime Bridge.

## Library media-preview transport

`MediaPreviewService` resolves a library item on its serving Playout Engine and validates
the manifest's identity and resource paths. Socket-owned tickets expose file, proxy and
poster streams through the Bridge HTTP server. The service uses the streaming Playout
transport with range headers, backpressure and cancellation. `SourceMediaPreview` consumes
the typed open/close lifecycle and selects native video or the compatible sampled player.

`RoutedSourceReads` selects snapshot, PVW and audio reads per logical source while
retaining an independent preview client on each engine. Reserve selectors come from
B-local D10 mappings or fingerprint-matched D11 rows. Accepted frames and media
resources carry their serving-engine metadata; the UI applies provenance only when
the picture decodes. These read fallbacks do not change programme authority.

## Where the engines live

| Engine / package                                          | Responsibility                                                                                                                                                                                                                                                                                   |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [`@cg/shared-schema`](../../packages/shared-schema)       | The data model (Zod): scenes, elements, fields, bindings, animation, lifecycle, playout, compositions.                                                                                                                                                                                           |
| [`@cg/template-runtime`](../../packages/template-runtime) | Build DOM from a scene, bind data, animate, drive lifecycle/playout. **The heart.**                                                                                                                                                                                                              |
| [`@cg/vcg-format`](../../packages/vcg-format)             | Isomorphic pack / unpack / verify of `.vcg` template packages.                                                                                                                                                                                                                                   |
| [`@cg/text-shaping`](../../packages/text-shaping)         | Persian/RTL-aware transforms (digits, dates, truncation) used by bindings; the one reader of a number, time or duration typed in any digit set (`numerals.ts`); the one digit writer (`writeFieldDigits`) and what an editor writes as text is entered (`keyboard-digits.ts`, `TEXT-DIGITS-01`). |
| [`@cg/lottie-bridge`](../../packages/lottie-bridge)       | Lottie import allowlist, marker→phase mapping, and the `lottie_light` player mount (D-125).                                                                                                                                                                                                      |
| `apps/designer`                                           | Canvas editor, inspector, preview, exporters.                                                                                                                                                                                                                                                    |
| `apps/runtime`                                            | Playout controller (CasparCG via the local bridge / mock).                                                                                                                                                                                                                                       |

## Deeper reading

- **template-runtime deep-dive (how it's built + how to extend it):**
  [`packages/template-runtime/README.md`](../../packages/template-runtime/README.md)
- **Canvas editor deep-dive (the editing surface that overlays the runtime):**
  [`apps/designer/src/renderer/features/canvas/README.md`](../../apps/designer/src/renderer/features/canvas/README.md)
- **Animation timeline deep-dive (the keyframe model + the authoring dock/inspector):**
  [`apps/designer/src/renderer/features/timeline/README.md`](../../apps/designer/src/renderer/features/timeline/README.md)
- **Behavioural specs:** [`openspec/specs/`](../../openspec/specs) and the changes
  under [`openspec/changes/`](../../openspec/changes) (e.g. nested-lifecycle-cascade,
  nested-composition-field-scoping, animation-lifecycle-timing).
- **Browser migration & roadmap:**
  [`docs/adrs/0007-electron-to-browser-migration.md`](../adrs/0007-electron-to-browser-migration.md),
  [`docs/phases/phase-10-browser-migration.md`](../phases/phase-10-browser-migration.md).
