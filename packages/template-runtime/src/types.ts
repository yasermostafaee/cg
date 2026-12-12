import type { ArrangementView } from '@cg/shared-schema';
import type {
  ClockElement,
  CompositionElement,
  LottieElement,
  RepeaterElement,
  SequenceElement,
  Element,
  ElementAnimation,
  FieldValues,
  FrameRange,
  HoldSource,
  Lifecycle,
  Playout,
  PlayoutMode,
  Position,
  Scene,
  TickerElement,
  VideoElement,
  AudioElement,
  UpcomingProgramsElement,
  UpcomingProgramsSampleItem,
} from '@cg/shared-schema';

/**
 * Lifecycle events emitted by the runtime. Subscribers attach via
 * `runtime.on(event, cb)` and may unsubscribe via the returned cleanup fn.
 */
export type LifecycleEvent =
  | 'ready'
  | 'play.start'
  | 'play.end'
  | 'update'
  /**
   * 🔴 `SELF-STOP-24` / `C-013` — the ROOT finished ON ITS OWN. Emitted once per run, before
   * `stop.start`/`stop.end`, and NEVER for an exit that `stop()`, `out()` or `remove()` began.
   *
   * It exists because `stop.end` cannot answer the question: every exit converges there, so a
   * listener on it cannot tell a template that FINISHED from one that was TAKEN OFF — and the
   * whole of `C-013` is that distinction.
   */
  | 'self-end'
  | 'book-end'
  | 'book-page'
  | 'stop.start'
  | 'stop.end'
  | 'error';

export interface ErrorEvent {
  code: string;
  message: string;
  elementId?: string;
}

/**
 * 🔴 `SELF-STOP-24` — what a `self-end` carries.
 *
 * `take` is the token the page was last given, which names the RUN that just ended. Absent when
 * the page was never given one — a Designer preview, a single-file artifact dropped over
 * `file://`, any host that is not this bridge.
 *
 * ⚠ **The event fires either way, and the absence is the reporter's problem rather than the
 * runtime's.** Keeping "the lifecycle ended" separate from "there is somewhere to report it"
 * is what lets the preview observe a self-end while opening no connection at all.
 */
export interface SelfEndEvent {
  take?: string;
}

export interface BookPageEvent {
  take?: string;
  field: string;
  index: number;
}

export type EventListener<E extends LifecycleEvent> = (
  payload: E extends 'error'
    ? ErrorEvent
    : E extends 'self-end' | 'book-end'
      ? SelfEndEvent
      : E extends 'book-page'
        ? BookPageEvent
        : void,
) => void;

/**
 * The contract a broadcast HTML template exposes. Lives on `window.cg`
 * inside the .vcg's index.html. Phase 4 §1.1.
 */
export interface TemplateRuntime {
  /** Resolves when fonts, assets, and DOM setup are complete. */
  readonly ready: Promise<void>;

  /** Available to External CG v2 for authored pages with an absolute settled state. */
  readonly managedResumeVersion?: string;
  applyManagedState?(snapshot: unknown): Promise<void>;

  /**
   * Play the entry animation. In M3.2-α this is a no-op transition —
   * the body's `cg-pending` class is removed and the runtime moves to
   * `on-air`. GSAP animation lands in M3.2-β.
   */
  play(data: FieldValues, opts?: PlayOptions): Promise<void>;

  /**
   * Apply new field values. Default mode is `merge` — only the keys
   * present in `data` are updated. `replace` clears any field that's
   * absent from `data` back to its declared default.
   */
  update(data: Partial<FieldValues>, opts?: UpdateOptions): Promise<void>;
  /**
   * `multibox-layout-switch` `tasks.md` 4.2 / 4.3 — switch the ACTIVE ARRANGEMENT (or clear
   * it with `undefined`), re-punching every mask against the new geometry and visibility.
   *
   * This is the seam an arrangement switch drives. It does not rebuild the scene: the boxes
   * are moved by the view's geometry and the masks are reassigned on the live nodes, so a
   * switch costs the page none of its content.
   *
   * ⚠ It does not ANIMATE the change — the transition modes are stage G. Called on its own
   * it is a CUT, which is exactly `design.md` §13.5's free mode and the one that ships first.
   */
  setArrangementView(view: ArrangementView | undefined): void;

  /**
   * 🔴 `TIMING-BUILD-21` §6 / §7 — CHANGE THE LIVE PASS TIMING WITHOUT RESTARTING THE GRAPHIC.
   *
   * The seam a console's "two more passes then out" reaches. Everything else that changes a
   * playout knob today does it by tearing the runtime down and rebuilding it (the Designer
   * preview's `scene-replace`), which is a black frame in the middle of a live template. This
   * changes the running controller in place.
   *
   * - `passes` is PASSES REMAINING FROM NOW; the pass on screen is not one of them, and `0`
   *   means "after this pass, go out" — an instruction, not a stop, so `mode`'s out behaviour
   *   still runs. `'infinite'` keeps it going.
   * - `delayMs` takes effect from the NEXT gap. The gap in flight keeps its original length:
   *   the controller re-reads the delay at every boundary rather than snapshotting it, so a
   *   change can never stretch or truncate a wait already running.
   *
   * ⚠ ROOT SCOPE ONLY. A nested composition instance keeps its own lifecycle, exactly as the
   * per-scope overrides do — a row's timing is the row's, not every child's.
   *
   * ⚠ A settled graphic ignores it, and so does a non-cyclic `mode`: see
   * `PlayoutController.setRemainingPasses` for why each is a silent no-op HERE rather than a
   * refusal. The refusal belongs at the surface, where a reason can be given.
   */
  setPassTiming(timing: { passes?: number | 'infinite'; delayMs?: number }): void;

  /**
   * `multibox-layout-switch` §14 (LOOKS) phase 1D — switch the ACTIVE LOOK. Exactly one
   * look's instance is visible; the switch is a visibility flip plus a re-punch — a CUT,
   * v1's only mode. Returns `false` (and changes nothing) for an unknown look id or a
   * scene with no multi-frame group; a fresh build enters the group's DEFAULT look.
   *
   * ⚠ Phase 2's Designer UI is this seam's first production caller (via the preview's
   * `look` message); in phase 1 it is exercised by tests only — said here so the next
   * reader does not take an unreferenced method for dead.
   */
  setActiveLook(lookId: string): boolean;

  /** The active look's id, `undefined` when the scene has no multi-frame group. */
  activeLookId(): string | undefined;

  /**
   * `DELTA-RUN-NEXT-VERSION-01-A` — REHEARSE a countdown's steps: show step `step` of countdown
   * `clockId` (`'before'`, a step index, or `null` for no step) whatever the remaining time, or
   * return to the live step with `undefined`. It runs the SAME latch, stylesheet and effects the
   * live steps run — a composition instance a step shows plays its own entrance — so the author
   * sees on the preview exactly what air will show. Session-only; the Designer preview's caller.
   */
  rehearseStep(clockId: string, step: 'before' | number | null | undefined): void;

  /**
   * `DELTA-RUN-NEXT-VERSION-01-G` — the Designer TIMELINE's sound: while `playing`, every sound whose
   * place on the timeline covers `frame` plays from where the playhead is in it (an entrance sound
   * at the active range's first frame, an exit sound at the out point, a timed one `ms` after the
   * entrance), through the page's own audio graph and master mute; outside its place, or with
   * `playing` false — scrubbing, stepping, a stopped playhead — it is silent. Called on every
   * playhead move. On air nothing calls it: a take plays sounds through the lifecycle.
   */
  auditionSounds(state: { playing: boolean; frame: number }): void;

  /** Play the exit animation. Stub for M3.2-α — instant transition. */
  stop(opts?: StopOptions): Promise<void>;

  /**
   * D-105 — the COORDINATED animated exit ("Out"). The content (ticker / clock /
   * sequence) animates off FIRST (a short opacity fade), then the background plays
   * its outro, then the composition settles cleared — the background never closes
   * over fully-visible content. Distinct from `stop()`, which removes the content
   * IMMEDIATELY and then plays the background outro.
   */
  out(opts?: StopOptions): Promise<void>;

  /**
   * D-020 — freeze playback at the current frame (intro, hold, or outro). The
   * timing orchestrator (auto-out / loop-cycle) is paused too. No args, so a
   * future `CG INVOKE "pause"` can reach it.
   */
  pause(): void;

  /** D-020 — continue playback from the frame `pause()` froze. */
  resume(): void;

  /**
   * D-029 — advance paginated content one step (`CG NEXT`). Implemented by
   * `createRuntime` as a per-scope dispatch, parent-first: today it routes
   * to each scope's sequence drivers (a pre-run or mid-transition next() is
   * the driver's own no-op); the D-031 authored steps model will join the
   * same dispatch. A template with no consumers is a safe no-op. Optional on
   * the interface so minimal runtimes stay conformant.
   */
  next?(): Promise<void>;

  /**
   * `D-163` — back one step: the mirror of {@link next} (a finite sequence does not wrap; an
   * infinite one wraps to its last item). Optional, like `next`.
   */
  previous?(): Promise<void>;

  /**
   * `D-163` — show step `index` (0-based) of every sequence: absolute and latest-wins. A bridge
   * drives a page list through `__cg.page` instead; this is the same move for a host that holds
   * the runtime directly (the Designer's preview). Optional, like `next`.
   */
  goTo?(index: number): Promise<void>;

  /**
   * `RUN-NEXT-VERSION-03` 1.7 — show item `index` (0-based, clamped) of ONE sequence, by its element
   * id: the Designer's canvas showing the item the author is working on. The same absolute,
   * latest-wins move as {@link goTo}, on that sequence only; an id this page does not draw shows
   * nothing new. Optional, like `next`.
   */
  showSequenceItem?(elementId: string, index: number): void;

  /** Designer rehearsal only: listen to the currently focused program sample. */
  setUpcomingProgramsPreviewAudio?(enabled: boolean): void;

  /**
   * Paint every animated element at the given frame, without starting an
   * rAF loop. Used by Designer's timeline scrubber (M12.2) to preview a
   * specific frame; the runtime's on-air play() loop manages its own
   * playhead via FrameDriver.
   */
  tick(frame: number): void;

  /**
   * Hard cleanup. Detaches every DOM node we created and clears
   * `window.cg`. After this, the runtime is unusable.
   */
  remove(): void;

  /** Subscribe to a lifecycle event. */
  on<E extends LifecycleEvent>(event: E, listener: EventListener<E>): () => void;
}

export interface PlayOptions {
  /** Starting frame within the entry animation (unused in M3.2-α). */
  frame?: number;
}

export interface UpdateOptions {
  mode?: 'merge' | 'replace';
}

export interface StopOptions {
  /** Skip the exit animation (unused in M3.2-α; transitions are instant). */
  immediate?: boolean;
}

/**
 * D-137 §9 — the render MODE, and the seam that did not exist before it.
 *
 * `buildScene` took no mode argument, so the only way a surface could differ from
 * an export was CSS injected into the page by the Designer's preview host. That is
 * fine for a pasteboard outline and catastrophic for a **Live Source**, whose whole
 * contract is that it paints nothing on air: bars shipped inside an export's
 * stylesheet would be one selector away from painting on air.
 *
 * - `'author'` — the Designer canvas and the Preview modal. A Live Source renders
 *   procedural SMPTE bars plus its id label (or its poster), because an invisible
 *   element cannot be authored against.
 * - `'output'` — both exporters (`.vcg` and single-file HTML). A Live Source paints
 *   **zero pixels**, and is excluded from zone compilation so no authored zone can
 *   fill the hole.
 *
 * DEFAULTS TO `'output'`, and the direction is deliberate: a boot site that forgets
 * to name its mode paints nothing, which is safe on air. The opposite default would
 * make a forgotten export site paint colour bars on air. **That default is not a
 * licence to omit it** — every production boot site names its mode explicitly, and
 * `mode-boot-sites.test.ts` fails if one stops doing so. A mode the exporters
 * DECLARE is auditable; a mode inferred from which stylesheet won is not.
 *
 * A third mode (`'rehearse'`) is deliberately ADDABLE here without reopening the
 * decision that rehearse shows an empty region in PVW — which is why this is an
 * enum and not a boolean (`live-source-multibox` design.md §12.2).
 */
export type RenderMode = 'author' | 'output';

/** D-201 — which half of a split broadcast page this runtime paints. */
export type OutputPass = 'full' | 'background' | 'foreground';

export interface RuntimeBootOptions {
  /**
   * Where the runtime renders. Defaults to `document.body`. In the
   * designer preview iframe this can be a sub-element instead.
   */
  root?: HTMLElement;

  /**
   * D-137 §9 — `'author'` (canvas / Preview modal) or `'output'` (both exporters).
   * See {@link RenderMode}: it drives whether a Live Source paints SMPTE bars or
   * nothing at all, and whether it participates in zone compilation. Absent ⇒
   * `'output'`, the safe direction.
   */
  mode?: RenderMode;

  /** Designer-only rehearsal data. Ignored unless mode is 'author'. */
  showUpcomingProgramsSampleItems?: boolean;

  /**
   * D-201 — output-only page split. `background` removes elements explicitly marked for the
   * foreground; `foreground` keeps only those elements and the ancestors needed to position them.
   * Absent/`full` preserves the existing single-page export and every authoring surface.
   */
  outputPass?: OutputPass;

  /** The exported output page's existing stage placement, reapplied on a live CG UPDATE. */
  onOutputPosition?: (position: Position) => void;

  /**
   * B-134 — whether this surface paints the EDITOR BACKDROP.
   *
   * A SECOND axis, deliberately not folded into {@link RenderMode}, because the two
   * genuinely disagree on one surface. `mode` answers "does a Live Source paint SMPTE
   * bars?" — and the Preview modal wants `'author'` there, because it cannot show real
   * live video either. This answers "is this the editing canvas?" — and the Preview
   * modal wants `false`, because it is a preview of AIR and the backdrop never reaches
   * air (B-129). Overloading `mode` for both would force one of the two answers to be
   * wrong on that surface.
   *
   * Absent ⇒ `true`, which changes nothing for `'output'` (where the backdrop is
   * already never painted) and preserves the canvas behaviour for every existing
   * `'author'` caller. Only the Preview modal passes `false`.
   */
  paintEditorBackdrop?: boolean;

  /**
   * Stopped Designer canvas only: keep countdown digits and authored Step visibility editable
   * without changing the deadline. Explicit Step rehearsal still wins; play() ends this override.
   * Ignored in output mode. The dedicated Preview must omit it.
   */
  editCountdowns?: boolean;

  /**
   * D-062 — image `assetId` → resolved URL. After building the scene the runtime
   * sets the `src` of each `<img data-cg-asset-id>` whose id is in this map, so
   * image elements render in exported output (`.vcg`: packaged relative paths;
   * single-file HTML: base64 data URIs — both exporters bake the map). Absent ⇒
   * image `src` is left unset, so the Designer preview (which wires `src`
   * host-side) is unaffected.
   */
  assetUrls?: Readonly<Record<string, string>>;

  /**
   * `D-163` — TEST SEAM: how a picture page is decoded before it replaces the one on screen.
   * Absent ⇒ the image's own `decode()` (resolved `true` where an engine has none). A test DOM
   * that loads no images passes one to say what decoding does.
   */
  decodeImage?: (img: HTMLImageElement) => Promise<boolean>;

  /**
   * D-125 — Lottie `assetId` → parsed bodymovin `animationData` (the JSON object,
   * NOT a URL: the player is passed `animationData` inline, never a `path:`). The
   * runtime mounts each `lottie` element's player from this map and drives it
   * frame-by-frame. Both exporters bake it (single-file: inlined as a JS literal;
   * `.vcg`: resolved from the packaged `assets/lottie/*.json`), and the Designer
   * preview passes the imported JSON. Absent ⇒ the element renders as an empty box
   * (mirrors an image whose bytes did not resolve).
   */
  lottieAssets?: Readonly<Record<string, unknown>>;

  /**
   * When `false`, the runtime does not install `window.cg` or the
   * CasparCG global adapters. Useful for tests that drive the runtime
   * directly without polluting the global namespace.
   */
  installGlobals?: boolean;

  /**
   * Skip the `document.fonts.ready` await. Useful in test environments
   * (happy-dom doesn't implement the FontFaceSet API).
   */
  skipFontLoad?: boolean;

  /**
   * D-020 — inject the rAF / timer clock so tests can drive lifecycle timing
   * (intro frames, hold timers, auto-out, loop-cycle) deterministically.
   * Defaults to the platform `requestAnimationFrame` / `setTimeout`.
   */
  clock?: RuntimeClock;

  /**
   * D-182 — optional host-side observation of the GLOBAL ROOT composition frame.
   *
   * Called from the root controller's authored lifecycle playhead: intro/outro report every frame;
   * an ordinary parked hold stays fixed; an active Middle loop reports its advance and wrap.
   * Follow media and native Freeze stay at Out point. A Follow media-owned exit gate reports
   * the root Outro while that media visibly exits.
   * Installing the observer reports collapsed-leg boundaries without making them consume time, so
   * Preview cannot change runtime/on-air timing. Throwing observers are isolated from playback.
   */
  onRootFrame?: (frame: number) => void;

  /**
   * B-381 — optional authoring-only observation of the frame last painted onto each animated
   * element in the GLOBAL ROOT composition.
   *
   * The root cursor is not an element clock during mixed Hold playback: checked participants may
   * wrap through Middle while unchecked elements advance once on a local tail. Follow media and
   * native Freeze share the Out-point cursor. This callback reports only those painted
   * element frames, in one batch per paint. It is
   * observation-only, excludes nested scopes, and is never installed by broadcast output.
   */
  onRootElementFrames?: (
    entries: readonly { readonly elementId: string; readonly frame: number }[],
  ) => void;

  /**
   * D-028 — external override for the root scope's `content-driven` hold (test
   * seam / future rundown): invoked at each hold entry; the hold lasts until
   * the returned promise resolves. Absent ⇒ the runtime self-wires completion
   * from the scope's ticker elements (all finite tickers done; an infinite
   * ticker holds until `stop()`; a scope with no tickers gets a zero-length
   * hold), so preview and the exported HTML need no boot wiring.
   */
  contentHold?: () => Promise<void>;

  /**
   * D-028 — injectable ticker item-width measurement (defaults to
   * `offsetWidth`). Test seam: happy-dom has no layout engine, so runtime-level
   * ticker tests supply deterministic widths.
   */
  tickerMeasure?: (node: HTMLElement) => number;

  /**
   * D-020 — non-persistent playout override. The composition stores its defaults
   * (`scene.playout`, play-once); these knobs override them for a single run
   * without touching the stored template. The designer preview supplies them for
   * session-only testing, and the rundown (the control app) will drive them live
   * on air later — this is the seam that keeps mode + hold + repeat overridable.
   * Absent fields fall back to the stored `scene.playout`. Equivalent to
   * `scopeOverrides['']` (the root scope); if both are given, `scopeOverrides['']`
   * wins.
   */
  playoutOverride?: PlayoutOverride;

  /**
   * D-026 — PER-SCOPE non-persistent playout overrides, keyed by the scope's
   * instance-name PATH within the composition-instance tree: `''` is the root
   * (this composition), `'home'` a direct child instance, `'home.inner'` a
   * grandchild — the same instance names the nested field scopes use. Each entry
   * overrides that scope's stored `playout` (mode / holdMs / repeat) for THIS run
   * only, so a parent can independently test each child's timing (e.g. `home`
   * loops 3×, `away` loops infinitely) without touching any stored template.
   * Absent scopes fall back to their own stored `playout`.
   */
  scopeOverrides?: Record<string, PlayoutOverride>;
}

/**
 * D-102 Phase 1 — a single ticker's session-only timing override, addressed by the ticker
 * element's id. Absent fields fall back to the element's authored `repeat` / `cycleBoundary`.
 */
export interface TickerTimingOverride {
  repeat?: number | 'infinite';
  cycleBoundary?: 'seamless' | 'drain';
}

/**
 * D-102 Phase 2 — a single sequence's session-only timing override, addressed by the sequence
 * element's id. `repeat` counts full passes; `dwellMs` is the PER-ITEM display time and wins over
 * BOTH the item's own authored `dwellMs` and the element's `defaultDwellMs` (a preview dwell that
 * skipped items carrying their own dwell would be a dead control). Absent fields fall back to the
 * element's authored values.
 */
export interface SequenceTimingOverride {
  repeat?: number | 'infinite';
  dwellMs?: number;
}

/**
 * D-102 Phase 2 — a single COUNTDOWN clock's session-only timing override, addressed by the clock
 * element's id. `durationMs` replaces the clock's authored `target` — a `duration` OR a `datetime`
 * deadline — with a duration target for this run, which is the only way to rehearse a countdown to
 * an absolute wall-clock time. `wall` / `countup` clocks never complete and are never overridden.
 */
export interface CountdownTimingOverride {
  durationMs?: number;
}

/**
 * D-020/D-028 — overridable playout knobs (non-persistent). They override the
 * stored `scene.playout` (and, per element, each content element's own timing)
 * for this run only. There is no continuous-loop flag: a looping playout is
 * `mode: 'loop-cycle'` with `repeat: 'infinite'`.
 */
export interface PlayoutOverride {
  mode?: PlayoutMode;
  holdSource?: HoldSource;
  holdMs?: number;
  repeat?: number | 'infinite';
  /**
   * `TIMING-BUILD-21` — the gap BETWEEN passes (not the hold WITHIN one; see `holdMs` and
   * `PlayoutObjectSchema.delayMs`). Session-only here, like every other key on this type.
   */
  delayMs?: number;
  /**
   * D-102 Phase 1 — PER-ELEMENT ticker timing, keyed by the ticker element's id (replaces the
   * old per-scope `tickerRepeat`/`tickerBoundary`, which could only address one ticker per
   * scope). Each ticker's override applies to its OWN driver. Session-only.
   */
  tickers?: Record<string, TickerTimingOverride>;
  /**
   * D-102 Phase 2 — PER-ELEMENT sequence timing, keyed by the sequence element's id. Same shape,
   * keying and session-only lifetime as {@link PlayoutOverride.tickers}.
   */
  sequences?: Record<string, SequenceTimingOverride>;
  /**
   * D-102 Phase 2 — PER-ELEMENT countdown timing, keyed by the clock element's id (countdowns
   * only — `wall`/`countup` have no timing to tune). Session-only.
   */
  countdowns?: Record<string, CountdownTimingOverride>;
}

/**
 * D-102 Phase 2 — the per-element timing maps of a scope override, resolved for one scope. Split
 * out because a STAMPED subtree (a repeater row / a sequence composition item) is wired under a
 * synthetic path no `scopeOverrides` key addresses: it INHERITS its host scope's maps so the
 * authored element's override reaches the stamped element's own driver. Only these ELEMENT maps are
 * inherited — the per-scope LIFECYCLE axes are not, so a stamped row keeps its own lifecycle.
 */
export interface ElementTimingOverrides {
  tickers?: Record<string, TickerTimingOverride>;
  sequences?: Record<string, SequenceTimingOverride>;
  countdowns?: Record<string, CountdownTimingOverride>;
}

/** Injectable rAF + timer clock for deterministic lifecycle/timing tests. */
export interface RuntimeClock {
  raf?: (cb: (timestamp: number) => void) => number;
  cancel?: (handle: number) => void;
  now?: () => number;
  setTimeout?: (cb: () => void, ms: number) => unknown;
  clearTimeout?: (handle: unknown) => void;
}

export interface BuildSceneResult {
  /** Map of top-level `Element.id` → the HTMLElement we created for it. */
  elementMap: Map<string, HTMLElement>;
  /** Original text per text element, before any binding substitutions. */
  textOriginals: Map<string, string>;
  /** Root container we added to `root`. */
  container: HTMLElement;
  /**
   * D-025 — the field-scope tree. Each scope owns the DOM nodes for ONE
   * composition instance (its own `elementMap`/`textOriginals`/container) and
   * lists its nested child instances by namespace, so namespaced (nested) field
   * values route to the right copy even when a child is instanced more than once.
   */
  scopeTree: FieldScope;
}

/**
 * D-025 / D-026 — one composition instance's scope. The root scope is the active
 * document; each nested `composition` instance gets its own child scope so the same
 * child instanced twice (e.g. `home`/`away`) has two independent element maps AND
 * its own lifecycle (D-026 cascade). One scope, two uses: field application
 * (`elementMap`/`textOriginals`) and lifecycle/animation (`animated`/`source`).
 */
export interface FieldScope {
  /** Element id → node, for elements rendered directly in THIS scope. */
  elementMap: Map<string, HTMLElement>;
  /** Original text per text element in this scope. */
  textOriginals: Map<string, string>;
  /** This scope's container (root stage, or an instance's inner box). */
  container: HTMLElement;
  /** Nested child instances, each under its (parent-unique) namespace `name`. */
  children: FieldScopeChild[];
  /** D-026 — animated elements rendered directly in this scope (its own lifecycle). */
  animated: NestedAnimatedEntry[];
  /** D-028 — ticker elements rendered directly in this scope (band + track nodes). */
  tickers: TickerEntry[];
  /** D-027 — clock elements rendered directly in this scope (time-span nodes). */
  clocks: ClockEntry[];
  /** D-029 — sequence elements rendered directly in this scope (host boxes). */
  sequences: SequenceEntry[];
  /** Program cards with resolved rehearsal data, including their optional hold drivers. */
  upcomingPrograms: UpcomingProgramsEntry[];
  /** D-030 — repeater elements rendered directly in this scope (host boxes). */
  repeaters: RepeaterEntry[];
  /** D-125 — Lottie elements rendered directly in this scope (mount containers). */
  lotties: LottieEntry[];
  /** D-128 — video elements rendered directly in this scope (the `<video>` hosts). */
  videos: VideoEntry[];
  /** `D-165` — audio elements rendered directly in this scope (never-painted `<audio>` nodes). */
  audios: AudioEntry[];
  /**
   * B-089 — elements rendered directly in this scope that carry an explicit
   * `lifespan` (a timeline trim). Registered at BUILD time, so every scope — not
   * just the root — has its own gate list to evaluate along its OWN timeline. The
   * trim is authored against the composition's frame range (the Designer clamps to
   * `activeDocOf(scene).frameRange`), which is exactly the frame space this scope's
   * controller runs in.
   */
  lifespanGates: LifespanGateEntry[];
  /** D-026 — the comp/scene this scope renders, for its lifecycle/playout/active. */
  source: LifecycleSource;
}

/**
 * B-089 — one built lifespan gate: the node to toggle and the authored trim.
 *
 * `naturalDisplay` is the display the gate restores when the playhead re-enters range. It
 * is captured at BUILD time (in `buildLayer`, from what the element builder just settled),
 * so it is correct for EVERY scope — including the stamped ones (repeater rows, sequence
 * composition items) that are deliberately absent from `scope.children` and therefore
 * unreachable by any walk of the namespace tree. It is already `none` for a hidden element
 * (B-034), which is what keeps such an element inert through the gate.
 *
 * `snapshotLifespanGates` then REFRESHES this for the scopes the namespace tree does reach,
 * after `applyScopedFieldValues` — a `visibility` binding writes `style.display` directly
 * (see `bindings.ts`), and the pre-B-089 gate restored that post-binding value.
 */
export interface LifespanGateEntry {
  /** D-187 — loop-checklist membership follows the owning element id. */
  elementId: string;
  node: HTMLElement;
  lifespan: FrameRange;
  /** Display value the scene-builder settled on, restored when entering range. */
  naturalDisplay: string;
}

/** D-125 — one built Lottie: its element config + the mount container. */
export interface LottieEntry {
  element: LottieElement;
  /** The container div the `lottie_light` SVG mounts into (also in the elementMap). */
  container: HTMLElement;
}

/** D-128 — one built video: its element config + the `<video>` host the driver commands. */
export interface VideoEntry {
  element: VideoElement;
  container: HTMLVideoElement;
}

/** `D-165` — one built sound: its element config + the `<audio>` node the driver plays. */
export interface AudioEntry {
  element: AudioElement;
  node: HTMLAudioElement;
}

/** D-028 — one built ticker: its element config + the band/track DOM nodes. */
export interface TickerEntry {
  element: TickerElement;
  /** The clipped band (registered in the scope's elementMap). */
  band: HTMLElement;
  /** The inner track the driver feeds and translates. */
  track: HTMLElement;
}

/** D-027 — one built clock: its element config + the inner time span the driver repaints. */
export interface ClockEntry {
  element: ClockElement;
  /** The LTR-isolated time span inside the clock box (the box is in the elementMap). */
  node: HTMLElement;
}

/** D-029 — one built sequence: its element config + the clipped host box. */
export interface SequenceEntry {
  element: SequenceElement;
  /** The clipped grid box the driver renders items into (also in the elementMap). */
  host: HTMLElement;
  /** B-016 — composed `background` for a gradient text colour, applied per item node. */
  glyphGradientCss?: string | undefined;
  /** D-083 — composition recursion depth at the build site (comp items build at depth+1). */
  depth: number;
  /** D-083 — composition ids on the build path (the cycle guard for comp-item rendering). */
  visited: ReadonlySet<string>;
}

export interface UpcomingProgramsEntry {
  element: UpcomingProgramsElement;
  items: readonly UpcomingProgramsSampleItem[];
  host: HTMLElement;
}

/** D-030 — one built repeater: element config + host box + the build-context guards. */
export interface RepeaterEntry {
  element: RepeaterElement;
  /** The clipped box rows are stamped into (also in the elementMap). */
  host: HTMLElement;
  /** Composition recursion depth at the build site (rows stamp at depth+1). */
  depth: number;
  /** Composition ids on the build path (the cycle guard for row stamping). */
  visited: ReadonlySet<string>;
}

/** The lifecycle-relevant fields of the comp/scene a scope renders (D-026). */
export interface LifecycleSource {
  frameRange: FrameRange;
  activeRange?: FrameRange | undefined;
  lifecycle?: Lifecycle | undefined;
  playout?: Playout | undefined;
}

export interface FieldScopeChild {
  /** Namespace key — the instance's name (parent-unique). */
  name: string;
  /** The referenced child composition id (resolved against `scene.compositions`). */
  compositionId: string;
  scope: FieldScope;
  /** D-032 — retained only for an explicitly linked composition instance. */
  keyframeLayer?: Pick<CompositionElement, 'keyframesFromLayerStart' | 'lifespan'>;
  /**
   * B-034 — the instance element's own `visible`. A HIDDEN instance (`false`) makes its WHOLE subtree
   * inert: the parent's hold aggregation skips it entirely (no descendant — visible or not — drives the
   * parent), mirroring render's `display: none`. Absent ⇒ visible.
   */
  visible?: boolean | undefined;
  /**
   * D-112 — the instance element's per-instance hold overrides (keyed by nested content element id).
   * Applied by the PARENT's content-wait aggregation to this child's OWN content; absent key ⇒ the
   * element's own `drivesHold`. Lives on the instance, so two instances of the same child differ.
   */
  holdOverrides?: Readonly<Record<string, boolean>> | undefined;
  /**
   * `DELTA-RUN-NEXT-VERSION-01-F` — the instance ELEMENT's id and node, so a countdown step can cue
   * this instance's own entrance and exit (`step-effects.ts`), and its `startsHidden`.
   */
  elementId?: string | undefined;
  node?: HTMLElement | undefined;
  startsHidden?: boolean | undefined;
}

/** A nested element + its node + animation, collected during comp expansion. */
export interface NestedAnimatedEntry {
  id: string;
  node: HTMLElement;
  source: Element;
  animation: ElementAnimation;
}

/** Hook the lifecycle state machine emits for the runtime to react to. */
export type LifecycleState = 'pending' | 'playing' | 'on-air' | 'exiting' | 'stopped' | 'removed';

export type SceneInput = Scene | unknown;
