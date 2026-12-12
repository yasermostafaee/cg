import {
  activeRangeOf,
  collectOperatorFrameTargets,
  collectPresetFrameTargets,
  compositionKeyframeFrame,
  countdownTargetForField,
  elementLoopsOnHold,
  flattenElements,
  followsComposition,
  followWindowMs,
  listBoundSequenceIds,
  liveForegroundKeys,
  migrateScene,
  playoutOf,
  sequenceItemInstanceId,
  sequenceItemTextFieldIds,
  SEQUENCE_ROWS_FIELD_NAMESPACE,
  type ClockTarget,
  type DynamicField,
  type FollowAnchors,
  type FrameRange,
  type ListItem,
  type NestedFieldValues,
  type Playout,
  type Scene,
  type ArrangementView,
  defaultLookOf,
  elementDigitsOf,
  lookGroupOf,
  pageMediaHashPath,
  readCgControl,
  sequenceStepsByOperator,
  stripCgControl,
  upcomingProgramsCanStep,
  upcomingProgramsDrivesHold,
  upcomingProgramsPreviewItems,
  upcomingProgramsSceneEffectsOf,
  upcomingProgramsUsesPagination,
  managedResumePlan,
  CG_MANAGED_BOOK_RESUME_RUNTIME_VERSION,
  CG_MANAGED_SEQUENCE_RESUME_RUNTIME_VERSION,
  CG_MANAGED_STATIC_RESUME_RUNTIME_VERSION,
  type CgControl,
  type CgLiveFallback,
  type CgPage,
  type FrameTransitionPhase,
  type LiveFramePlacement,
  type LiveMaskPlacement,
  type Look,
  type SequenceElement,
  type UpcomingProgramsElement,
  type UpcomingProgramsOverrides,
  type UpcomingProgramsSampleItem,
} from '@cg/shared-schema';
import { writeFieldDigits } from '@cg/text-shaping';
import { itemsInDigits } from './typed-digits.js';
import { sequenceHasRepeaterExit } from './sequence-item-outros.js';
import {
  applyAnimationAtFrame,
  entranceSettleFrame,
  type AnimatedElement,
} from './animation-applier.js';
import {
  applyScopedFieldValues,
  fieldValueText,
  isNamespace,
  type FieldDocLite,
} from './bindings.js';
import { applyArrangementToNodes } from './arrangement-view.js';
import { animateFocusSlide } from './focus-slide.js';
import { animateFocusArtwork } from './focus-artwork.js';
import { createFramePlacementRenderer } from './frame-placement.js';
import { createMaskPlacementRenderer } from './mask-placement.js';
import { LookMediaPark } from './look-media.js';
import {
  createUpcomingProgramsDriver,
  syncUpcomingProgramsPreviewAudio,
} from './upcoming-programs.js';
import {
  pagedRepeaterItems,
  pagedRepeaterSequenceOf,
  type PagedRepeaterSequence,
} from './paged-repeater-sequence.js';

/**
 * Deep-merge a nested field-value patch into the current values. Plain objects
 * (namespaces) merge recursively; scalars / image `{assetId}` / arrays replace.
 * So a partial `update({ home: { score: 2 } })` keeps `home.teamName`.
 */
function mergeNestedValues(base: NestedFieldValues, patch: NestedFieldValues): NestedFieldValues {
  const out: NestedFieldValues = { ...base };
  for (const [k, v] of Object.entries(patch)) {
    const prev = out[k];
    if (
      v !== null &&
      typeof v === 'object' &&
      !Array.isArray(v) &&
      !('assetId' in v) &&
      prev !== null &&
      typeof prev === 'object' &&
      !Array.isArray(prev) &&
      !('assetId' in prev)
    ) {
      out[k] = mergeNestedValues(prev, v);
    } else {
      out[k] = v;
    }
  }
  return out;
}

/**
 * D-083 — navigate a nested value object to the sub-object at a dotted scope path
 * (`''` = root). Used to read a sequence item's per-item values at the sequence's OWN
 * scope (so a sequence nested in a composition instance reads its scoped sub-object,
 * not a root-level one).
 */
function resolveScopeValues(values: NestedFieldValues, path: string): NestedFieldValues {
  if (path === '') return values;
  let cur: NestedFieldValues = values;
  for (const seg of path.split('.')) {
    const next = cur[seg];
    cur =
      next !== null && typeof next === 'object' && !Array.isArray(next)
        ? (next as NestedFieldValues)
        : {};
  }
  return cur;
}
import { ensureBaselineCss } from './css.js';
import { createManagedStaticStage } from './managed-static-stage.js';
import { ensureStepCss, STEP_ROOT_DATASET, stepAttribute, stepPlanOf } from './step-css.js';
import { createStepEffects, type StepEffects, type StepInstance } from './step-effects.js';
import { imageSourceUrl } from './image-source.js';
import { EventBus } from './event-bus.js';
import { LifecycleStateMachine } from './lifecycle.js';
import { PlayoutController } from './playout-controller.js';
import { mergePlayoutOverride } from './playout-merge.js';
import {
  buildRepeaterRows,
  buildScene,
  buildSequenceCompositionItem,
  buildSequenceImageItem,
  isPvwRehearsal,
  repeaterItemValues,
} from './scene-builder.js';
import {
  createLottiePlayer,
  lottieClipMeta,
  lottieClipMidpoint,
  lottieFollowWindow,
  lottieTiming,
} from '@cg/lottie-bridge';
import { registerLottiePlayer } from './lottie-registry.js';
import { ClockDriver, parseClockTarget } from './clock-driver.js';
import { LottieDriver } from './lottie-driver.js';
import {
  VideoDriver,
  elementOutroWatchdogMs,
  type VideoHandle,
  type ElementOutroDriver,
} from './video-driver.js';
import { AudioDriver, gainOfDb } from './audio-driver.js';
import { createAudioHandle, setSoundMuted, type SoundAudition } from './audio-graph.js';
import { hostPagePicture } from './page-pictures-host.js';
import {
  RepeaterDriver,
  registerRepeaterDriver,
  type RepeaterRowHandle,
} from './repeater-driver.js';
import {
  SequenceDriver,
  registerSequenceDriver,
  type RenderedSequenceItem,
  type SequenceCompositionRenderer,
  type SequenceDriverImageItem,
} from './sequence-driver.js';
import { TickerDriver, registerTickerDriver, type TickerSeparatorImage } from './ticker-driver.js';
import type {
  ElementTimingOverrides,
  FieldScope,
  FieldScopeChild,
  LifespanGateEntry,
  LifecycleSource,
  PlayOptions,
  PlayoutOverride,
  RuntimeBootOptions,
  StopOptions,
  TemplateRuntime,
  UpdateOptions,
} from './types.js';

/**
 * D-112 — one of a scope's OWN hold-eligible content sources (ticker / countdown clock / sequence),
 * UNFILTERED by `drivesHold`, so the PARENT's aggregation can re-filter it per the instance override
 * (which may force-include a child-excluded element or force-exclude a child-included one). `drivesHold`
 * is the element's OWN authored flag (absent ⇒ `true`); `id` is the content element's stable id.
 */
interface ContentDriver {
  id: string;
  drivesHold: boolean;
  whenComplete: () => Promise<void>;
  hasContent?: () => boolean;
}

/**
 * D-199 — a Sequence can author its whole-element closing state with the normal timeline
 * keyframes. Such a Sequence must survive Stop's blanket content hide so the composition frame
 * driver can actually paint those Outro keyframes. Its page-turn `transitionOut` remains a
 * separate, Sequence-owned operation.
 */
function hasAuthoredContentFrameOutro(
  source: LifecycleSource,
  element: Pick<SequenceElement, 'animation'>,
): boolean {
  const active = activeRangeOf(source);
  const outPoint = source.lifecycle?.outPoint;
  if (outPoint === undefined || outPoint >= active.out) return false;
  return Object.values(element.animation?.tracks ?? {}).some((track) =>
    track?.keyframes.some((keyframe) => keyframe.frame > outPoint && keyframe.frame <= active.out),
  );
}

function upcomingProgramsUsesContentVisibility(element: UpcomingProgramsElement): boolean {
  return (
    upcomingProgramsUsesPagination(element) ||
    upcomingProgramsDrivesHold(element) ||
    upcomingProgramsSceneEffectsOf(element).entrance.edge !== 'none'
  );
}

/** D-026 — a node in the controller tree paralleling the field-scope tree. */
interface FollowVideoOutro {
  readonly driver: VideoDriver;
  readonly startFrame: number;
  readonly delayed: boolean;
}

interface ScopeNode {
  /** D-032 — only linked artwork is painted by the enclosing layer's frame driver. */
  paintFromParent: ((frame: number) => void) | null;
  controller: PlayoutController;
  /** Wiring-tree children: nested composition instances AND stamped repeater rows (the cascade walks these). */
  children: ScopeNode[];
  /** D-104 — this scope's hold is content-driven (a "coordinator"). */
  isCoordinator: boolean;
  /** Whether the current Take gives the coordinator an effective content source. */
  hasHoldDrivers: () => boolean;
  /** D-104 — reset + start this scope's OWN content drivers (tickers / clocks / sequences). */
  startOwnContent: () => void;
  /** D-104 — this scope's OWN content completion (`Promise.all` of its content sources), or null if it has none. */
  ownContentWait: () => Promise<void> | null;
  /**
   * D-112 — this scope's OWN hold-eligible drivers, UNFILTERED (each with its own `drivesHold`), so
   * an instancing PARENT can re-filter them by its per-instance `holdOverrides` (see {@link
   * nestedContentWait}). `ownContentWait` is the `drivesHold`-only subset used by THIS scope's own hold.
   */
  contentDrivers: readonly ContentDriver[];
  /**
   * D-112 — the per-instance hold overrides from the composition-instance element that produced THIS
   * scope (keyed by nested content element id), set by the instancing parent. Applied to
   * `contentDrivers` when the PARENT aggregates; absent key ⇒ the element's own `drivesHold`.
   */
  holdOverrides?: Readonly<Record<string, boolean>> | undefined;
  /** D-104 — composition-INSTANCE children only (NOT repeater rows), for content aggregation up the tree. */
  instanceChildren: ScopeNode[];
  /**
   * D-125 §D7 — this scope's OWN element-outro drivers: the `LottieDriver`s that own a real
   * outro segment and are VISIBLE. `out()`/`stop()` await these before the background outro
   * (see `collectElementOutros`).
   *
   * B-034 — the `visible: false` HARD GATE is applied HERE, where the list is BUILT, so a
   * hidden Lottie can never be resurrected by a parent override; hidden ANCESTORS are handled
   * by the `visible` skip in the collection walk.
   */
  // D-128 — holds BOTH Lottie and Video outro drivers (the shared element-outro
  // seam); typed to the common `ElementOutroDriver` so ONE ledger serves both.
  outroLotties: readonly ElementOutroDriver[];
  /** Videos started by this composition's Outro frames, outside the independent pre-exit gate. */
  followVideoOutros: readonly FollowVideoOutro[];
  /**
   * B-031 — resolves when THIS scope's controller SETTLES (after its own outro). A
   * content-driven parent waits on a nested CONTENT-DRIVEN (coordinator) child's settle,
   * so a content-driven nested composition DRIVES the parent's hold while still
   * self-settling (its own outro) — the staggered content-first / background-last exit.
   */
  whenSettled: () => Promise<void>;
  /** B-033 — re-arm this scope's self-settle deferred for a fresh run, so a REPLAY's content-driven hold waits again. */
  resetSettled: () => void;
  /**
   * B-034 — the instance's own `visible` (root = true). A HIDDEN instance's whole subtree is inert:
   * the parent's `aggregateContentWait` + content-start skip it, so a visible content driver INSIDE a
   * hidden instance can't keep the parent open. Set by the parent from its `FieldScopeChild`.
   *
   * `DELTA-RUN-NEXT-VERSION-01-F` — and flipped by a countdown step's cue: an instance waiting
   * hidden for its step is out of the graphic exactly as a hidden one is, until it is shown.
   */
  visible: boolean;
  /**
   * `DELTA-RUN-NEXT-VERSION-01-F` — re-arm and start THIS scope's own Lotties, videos and sounds,
   * as `play()` and a loop-cycle boundary do: what a step's SHOW runs beside the instance's
   * entrance, so its media enters with it.
   */
  restartOwnMedia: () => void;
}

/** A countdown with steps, its driver, and what its steps do beyond CSS. */
interface StepDriverEntry {
  id: string;
  driver: ClockDriver;
  effects: StepEffects;
}

/**
 * `DELTA-RUN-NEXT-VERSION-01-F` — a composition instance a countdown step can cue. `state`: `in`
 * (entering or holding), `exiting` (its own exit is playing), or `out` (waiting hidden — the
 * graphic's own lifecycle cascade skips it). `token` makes a late settle of an exit that a show
 * superseded a no-op.
 */
interface InstanceCue {
  node: ScopeNode;
  /** The instance ELEMENT's node — hidden by `visibility` while out, so no `display` writer fights it. */
  el: HTMLElement;
  /** Its authored state at Take: in, unless it `startsHidden`. */
  authoredIn: boolean;
  state: 'in' | 'exiting' | 'out';
  token: number;
}

/**
 * D-104 — reset + start `node`'s own content drivers and those of its
 * non-coordinator nested-composition descendants, so a coordinator parent starts
 * nested content at ITS hold entry (after the parent's intro). A coordinator
 * descendant owns + self-starts its own subtree, so the recursion STOPS at it.
 */
function startContentTree(node: ScopeNode): void {
  node.startOwnContent();
  for (const child of node.instanceChildren) {
    // B-034 — a HIDDEN instance's subtree is inert: don't start its content (it never drives the hold
    // and is display:none), mirroring render. The whole subtree is skipped at the hidden boundary.
    if (child.visible && !child.isCoordinator) startContentTree(child);
  }
}

/**
 * B-031 — aggregate a scope's content completion for a content-driven hold: its OWN
 * content sources (already D-107 `drivesHold`-filtered) PLUS, for each
 * composition-instance child, EITHER the recursed wait of a NON-coordinator child
 * (whose content this coordinator starts + waits on), OR a CONTENT-DRIVEN
 * (coordinator) child's SELF-SETTLE (`whenSettled`). A content-driven nested
 * composition self-starts and self-settles its own content (honoring its own
 * `drivesHold`); the parent holds until it has played out — so it DRIVES the parent's
 * hold too (the D-104 unconditional skip is removed). An infinite nested coordinator
 * never settles, so the parent holds until `stop()`. null when nothing finite is
 * coordinated (a zero-length hold).
 */
function aggregateContentWait(
  ownWait: Promise<void> | null,
  instanceChildren: readonly ScopeNode[],
): Promise<void> | null {
  const waits: Promise<void>[] = [];
  if (ownWait !== null) waits.push(ownWait);
  for (const child of instanceChildren) {
    // B-034 — a HIDDEN instance's whole subtree is inert: it contributes NOTHING to the parent's hold
    // (mirrors render's display:none), so a visible infinite driver inside a hidden instance can't keep
    // the parent open. Skip BEFORE descending — neither its settle nor its content gates the hold.
    if (!child.visible) continue;
    if (child.isCoordinator && child.hasHoldDrivers()) {
      waits.push(child.whenSettled());
    } else {
      const childWait = nestedContentWait(child);
      if (childWait !== null) waits.push(childWait);
    }
  }
  return waits.length > 0 ? Promise.all(waits).then(() => undefined) : null;
}

/**
 * D-112 — does content driver `d` drive the hold of the PARENT that instanced its scope? The
 * instance's per-instance `overrides[d.id]` wins when defined; otherwise the element's own
 * `drivesHold`. This is consulted ONLY by the parent's aggregation — the child's own hold uses
 * `ownContentWait` (its own `drivesHold`), and content still starts/runs regardless.
 */
function effectiveDrivesParentHold(
  overrides: Readonly<Record<string, boolean>> | undefined,
  d: ContentDriver,
): boolean {
  const o = overrides?.[d.id];
  return o !== undefined ? o : d.drivesHold;
}

/**
 * D-112 — a NON-coordinator nested child's content as seen by its PARENT: its OWN drivers re-filtered
 * by THIS instance's `holdOverrides` (so a parent can include/exclude a nested element without
 * touching the shared child), PLUS its instance children (a coordinator grandchild self-settles;
 * a non-coordinator grandchild recurses, applying ITS OWN overrides — cascade per level). Replaces
 * the old `contentTreeWait` (which used `ownContentWait`, baking only the child's own `drivesHold`).
 */
function nestedContentWait(node: ScopeNode): Promise<void> | null {
  const waits: Promise<void>[] = [];
  for (const d of node.contentDrivers) {
    if (d.hasContent?.() !== false && effectiveDrivesParentHold(node.holdOverrides, d)) {
      waits.push(d.whenComplete());
    }
  }
  for (const child of node.instanceChildren) {
    if (child.isCoordinator && child.hasHoldDrivers()) {
      waits.push(child.whenSettled());
    } else {
      const childWait = nestedContentWait(child);
      if (childWait !== null) waits.push(childWait);
    }
  }
  if (waits.length === 0) return null;
  /*
    🔴 `B-030` — A COVERED CHILD THAT SETTLES ON ITS OWN ENDS ITS PART OF THE WAIT.

    A non-coordinator child set to TIMED `auto-out` plays out on its own hold; its settle runs
    `stopScopeContent`, which halts the very drivers this wait is on, so they never complete —
    and the content-driven parent held ON AIR forever, a frozen graphic only `stop()` could take
    off. Once the child has settled its content cannot complete, so its settle resolves this
    child's share. It never cuts a live hold short: a child that has not settled (a manual one,
    or one still holding) is still waited on for its content, exactly as before.
  */
  return Promise.race([Promise.all(waits).then(() => undefined), node.whenSettled()]);
}

/**
 * B-032 — does this scope's content tree have any EFFECTIVE hold driver: an OWN ticker / sequence /
 * countdown clock that EFFECTIVELY drives, OR one reachable through a nested instance child
 * (recursively)? Mirrors `@cg/shared-schema`'s `hasEffectiveHoldDrivers` (which walks the scene
 * tree) over the already-BUILT `FieldScope` tree. Consumed by `effectivePlayoutFor` to fall a
 * `content-driven` hold with NO drivers back to `timed`, so the authored `holdMs` is honored.
 * D-112 — effective participation through a nested instance is the instance's `holdOverrides[id]`
 * when defined (force-include / force-exclude per instance), else the element's own `drivesHold`
 * (matching the parent's `nestedContentWait` aggregation), cascading per instance level. `overrides`
 * is undefined at the scope's own level (its own content uses its own `drivesHold`).
 */
function scopeHasEffectiveHoldDrivers(
  scope: FieldScope,
  overrides?: Readonly<Record<string, boolean>>,
  upcomingItems?: ReadonlyMap<string, readonly UpcomingProgramsSampleItem[]>,
): boolean {
  // B-034 — a HIDDEN content element (`visible: false`) is never an effective driver, regardless of
  // `drivesHold` / `holdOverrides` (a comp whose only content is hidden has no drivers ⇒ B-032 timed).
  const drives = (el: {
    id: string;
    drivesHold?: boolean | undefined;
    visible?: boolean;
  }): boolean => el.visible !== false && (overrides?.[el.id] ?? el.drivesHold !== false);
  for (const t of scope.tickers) if (drives(t.element)) return true;
  for (const c of scope.clocks)
    if (c.element.mode === 'countdown' && drives(c.element)) return true;
  for (const sq of scope.sequences) if (drives(sq.element)) return true;
  for (const { element, items } of scope.upcomingPrograms) {
    if (
      (overrides?.[element.id] ?? upcomingProgramsDrivesHold(element)) &&
      (upcomingItems === undefined || (upcomingItems.get(element.id) ?? items).length > 0)
    ) {
      return true;
    }
  }
  // D-125 §D2.1 — a Lottie is a driver ONLY when it OPTED IN (`=== true`, the INVERSE
  // default), so it can't be folded into `drives()` above. Without this a composition
  // whose only hold driver is an opted-in Lottie would fall back to `timed` (B-032) and
  // never wait for its intro. B-034 — a hidden Lottie is never a driver.
  for (const l of scope.lotties)
    if (l.element.visible !== false && (overrides?.[l.element.id] ?? l.element.drivesHold === true))
      return true;
  // D-128 — a video is an effective hold driver only when it OPTED IN (`=== true`),
  // same inverse default as the Lottie; a hidden video is never a driver (B-034).
  for (const v of scope.videos)
    if (v.element.visible !== false && (overrides?.[v.element.id] ?? v.element.drivesHold === true))
      return true;
  for (const child of scope.children)
    // B-034 — a HIDDEN instance's whole subtree is inert: don't descend (so a content-driven comp
    // whose only drivers live inside hidden instances resolves to timed, matching the runtime hold).
    if (
      child.visible !== false &&
      scopeHasEffectiveHoldDrivers(child.scope, child.holdOverrides, upcomingItems)
    )
      return true;
  return false;
}

/**
 * D-030 — one WIRED subtree: the controller tree + every driver of one scope
 * tree, with symmetric teardown. The static scene is one subtree; a repeater
 * stamps one more per row at each fresh play and destroys them on re-stamp.
 * Wiring-tree membership is what the play/pause/resume/next/settle cascades
 * iterate — distinct from the D-025 NAMESPACE tree (`scope.children`), which
 * feeds field aggregation/GDD and which stamped rows never join.
 */
interface WiredSubtree {
  node: ScopeNode;
  /**
   * B-089 — the scope this subtree wires. The wiring tree is the ONLY membership that
   * includes stamped scopes (`scope.children` excludes them by design), so it is what the
   * designer scrubber walks to gate every trimmed element — static or stamped.
   */
  scope: FieldScope;
  tickers: TickerDriver[];
  clocks: ClockDriver[];
  sequences: SequenceDriver[];
  applyUpcomingPrograms: (() => void)[];
  repeaters: RepeaterDriver[];
  /** D-125 — Lottie drivers of this subtree (driven-frame players). */
  lotties: LottieDriver[];
  /** D-128 — Video drivers of this subtree (self-clocked media players). */
  videos: VideoDriver[];
  /** `D-165` — sound drivers of this subtree (they never gate a hold). */
  audios: AudioDriver[];
  /** `DELTA-RUN-NEXT-VERSION-01-A` — the countdowns with steps wired in this subtree. */
  stepDrivers: StepDriverEntry[];
  /** Stop + destroy every driver and controller of this subtree, deregister. */
  destroy(): void;
}

/** A linked instance participates in its parent's hold checklist under its layer id. */
type FrameEntry = AnimatedElement | { id: string; paint: (frame: number) => void };

function childKeyframeFrame(parent: FieldScope, child: FieldScopeChild, frame: number): number {
  return child.keyframeLayer === undefined
    ? frame
    : compositionKeyframeFrame(
        child.keyframeLayer,
        frame,
        child.scope.source,
        parent.source.lifecycle?.outPoint,
      );
}

function linkedEntry(
  scope: FieldScope,
  child: FieldScopeChild,
  paint: (frame: number) => void,
): FrameEntry {
  return {
    id: child.elementId ?? child.compositionId,
    paint: (frame) => paint(childKeyframeFrame(scope, child, frame)),
  };
}

function paintEntries(entries: readonly FrameEntry[], frame: number): void {
  for (const entry of entries) {
    if ('paint' in entry) entry.paint(frame);
    else applyAnimationAtFrame(entry, frame);
  }
}

/** Scrub: flatten ordinary children, retaining the clock boundary at each opt-in instance. */
function collectScopeAnimated(scope: FieldScope, out: FrameEntry[]): void {
  for (const entry of scope.animated) out.push(entry);
  for (const child of scope.children) {
    if (child.keyframeLayer === undefined) collectScopeAnimated(child.scope, out);
    else {
      const entries: FrameEntry[] = [];
      collectScopeAnimated(child.scope, entries);
      out.push(linkedEntry(scope, child, (frame) => paintEntries(entries, frame)));
    }
  }
}

/**
 * D-062 — set `src` on every built `<img data-cg-asset-id>` whose id is in the
 * host-supplied `assetUrls` map. The single seam both exporters use to render
 * image elements; the Designer preview passes no map and wires `src` itself.
 *
 * D-128 Phase 5 — widened to `<video data-cg-asset-id>`: the exported page
 * (`.vcg` index.html with a packaged relative path, single-file HTML with a
 * base64 `data:video/webm` URI) wires the video source through the SAME map,
 * so a video element plays on air with zero external requests. The Designer
 * preview still wires video src itself (preview.ts owns the poster ladder).
 */
function applyAssetUrls(
  container: HTMLElement,
  assetUrls?: Readonly<Record<string, string>>,
): void {
  if (assetUrls === undefined) return;
  // `D-165` — and `<audio data-cg-asset-id>`: a sound's WAV rides the same map in both exports.
  const nodes = container.querySelectorAll<HTMLImageElement | HTMLVideoElement | HTMLAudioElement>(
    'img[data-cg-asset-id], video[data-cg-asset-id], audio[data-cg-asset-id]',
  );
  nodes.forEach((node) => {
    const id = node.dataset['cgAssetId'];
    if (id === undefined) return;
    const url = node instanceof HTMLImageElement ? imageSourceUrl(node, assetUrls) : assetUrls[id];
    if (url !== undefined && url !== '') node.src = url;
  });
}

/** D-201 — split one authored scene into its below-producer and above-producer DOM passes. */
function applyOutputPass(
  container: HTMLElement,
  pass: NonNullable<RuntimeBootOptions['outputPass']>,
): void {
  if (pass === 'full') return;
  const marker = '[data-cg-live-foreground]';
  const nodes = Array.from(container.querySelectorAll<HTMLElement>('[data-cg-element-id]'));
  if (pass === 'background') {
    // Only remove marker roots. Descendants disappear with a marked composition/container, and an
    // individually marked title leaves its unmarked siblings on the background page.
    for (const node of nodes) if (node.matches(marker)) node.remove();
    return;
  }
  // A foreground leaf needs every composition/container ancestor that positions it. Conversely,
  // every descendant of an explicitly marked composition belongs to that marked foreground tree.
  for (const node of nodes.reverse()) {
    const keep =
      node.matches(marker) || node.closest(marker) !== null || node.querySelector(marker) !== null;
    if (!keep) node.remove();
  }
}

/**
 * Sweep legs that cross lifespan boundaries (B-088/B-089) or that run through a
 * media settle point (D-125 Lottie entrance or B-482 Follow Video Freeze).
 * Later static legs still collapse to a single paint.
 */
function buildNeedsFrameSweep(
  lifespanGateChangesInRange: ((inF: number, outF: number) => boolean) | undefined,
  mediaSettle: number | null,
): ((inF: number, outF: number) => boolean) | undefined {
  if (lifespanGateChangesInRange === undefined && mediaSettle === null) return undefined;
  return (inF: number, outF: number): boolean =>
    (lifespanGateChangesInRange?.(inF, outF) ?? false) ||
    (mediaSettle !== null && outF > inF && outF <= mediaSettle);
}

/**
 * Build the runtime. Caller is responsible for `await`ing
 * `runtime.ready` before the first `runtime.play()`. The CasparCG
 * adapter (installed by `installCasparGlobals`) does this internally.
 */
export function createRuntime(scene: Scene, options: RuntimeBootOptions = {}): TemplateRuntime {
  const doc = options.root?.ownerDocument ?? document;
  const root = options.root ?? doc.body;

  ensureBaselineCss(doc);
  doc.body.classList.add('cg-pending');

  // B-059/B-062 — legacy paths (pre size==visualBBox convention) are migrated
  // IN MEMORY at ingestion, so old `.vcg` packages render pixel-identically under
  // the new viewBox mapping without touching the signed package. Identity for
  // conforming scenes (the Designer migrates at load, so its streams are no-ops).
  // TEXT-FIT-01 — and every other registered migration (scene-migrations.ts), in order.
  scene = migrateScene(scene);

  // DELTA-RUN-NEXT-VERSION-01-A — compile this scene's countdown STEPS into `<style id="cg-steps">`,
  // beside the baseline block. Emitted from the SCENE by the runtime, which is what makes
  // preview/export parity structural: the single-file export embeds the scene and boots this same
  // code, so both carry byte-identical rules and neither exporter needs a step code path. A scene
  // with no steps injects nothing. Runs AFTER the migrations (D-141's zones arrive here as steps),
  // so the compiler and the builder see one object.
  // D-137 §9 — the render mode, named once and threaded to BOTH consumers (the
  // step compiler and the builder). Absent ⇒ `'output'`: a forgotten boot site
  // paints nothing, which is the safe direction on air. See `RenderMode`.
  const mode = options.mode ?? 'output';
  const outputPass = mode === 'output' ? (options.outputPass ?? 'full') : 'full';
  const managedPlan =
    mode === 'output' && outputPass === 'full' ? managedResumePlan(scene) : undefined;
  if (managedPlan !== undefined) scene = managedPlan.scene;
  const showUpcomingProgramsSampleItems =
    mode === 'author' && options.showUpcomingProgramsSampleItems === true;
  const onOutputPosition = mode === 'output' ? options.onOutputPosition : undefined;
  let editCountdowns = mode === 'author' && options.editCountdowns === true;
  // B-134 — the editor backdrop paints on the editing CANVAS only. A second axis
  // rather than a third `RenderMode`, because the Preview modal wants `'author'` for
  // Live Sources and `false` here at the same time. Absent ⇒ true, which is a no-op
  // in `'output'` (the backdrop is never painted there anyway).
  const paintEditorBackdrop = options.paintEditorBackdrop ?? true;

  const stepCss = ensureStepCss(scene, doc, mode);
  for (const warning of stepCss.warnings) {
    // A build-time drop (an invalid colour) degrades the styling, never the render — reported,
    // never thrown.
    console.warn(`[cg] step stylesheet: ${warning}`);
  }
  const stepPlan = stepPlanOf(scene);

  const holdsLiveFallback =
    mode === 'output' && outputPass !== 'foreground' && !isPvwRehearsal(doc);
  const lookGroup = lookGroupOf(scene);
  const canRenderPresetEffects = mode === 'output' && (lookGroup?.looks.length ?? 0) > 1;
  const hasOperatorGeometry = [scene, ...(scene.compositions ?? [])].some(({ layers }) =>
    layers.some(({ children }) =>
      children.some(
        (element) =>
          element.type === 'video-placeholder' &&
          (element.operatorPlacement !== undefined ||
            element.operatorMove === true ||
            (element.allowOperatorMaskEdit === true && element.liveMask !== undefined)),
      ),
    ),
  );
  const flattened = hasOperatorGeometry || canRenderPresetEffects ? flattenElements(scene) : [];
  const frameTargets = collectOperatorFrameTargets(scene, flattened);
  const presetFrameTargets = canRenderPresetEffects
    ? collectPresetFrameTargets(scene, flattened)
    : new Map();
  const frameArtworkKeys = new Set<string>();
  for (const { artworkKey } of frameTargets.values()) frameArtworkKeys.add(artworkKey);
  for (const { artworkKey } of presetFrameTargets.values()) frameArtworkKeys.add(artworkKey);
  const presetDepartureKeys = new Set<string>();
  const presetTitlePlates = new Map<string, Set<string>>();
  for (const { key, ancestorKeys, element } of flattened) {
    if (!presetFrameTargets.has(key)) continue;
    presetDepartureKeys.add(key);
    for (const ancestor of ancestorKeys.slice(1)) {
      presetDepartureKeys.add(ancestor);
      if (element.type === 'video-placeholder' && element.routeKey) {
        const routes = presetTitlePlates.get(ancestor) ?? new Set<string>();
        routes.add(element.routeKey);
        presetTitlePlates.set(ancestor, routes);
      }
    }
  }
  const built = buildScene(
    scene,
    doc,
    mode,
    paintEditorBackdrop,
    outputPass === 'full' ? undefined : liveForegroundKeys(scene),
    frameArtworkKeys,
    canRenderPresetEffects ? presetDepartureKeys : undefined,
    showUpcomingProgramsSampleItems,
  );
  let upcomingProgramsPreviewAudioEnabled = false;
  let upcomingProgramsPreviewAudioRunning = false;
  const syncUpcomingAudio = (): void => {
    if (showUpcomingProgramsSampleItems) {
      syncUpcomingProgramsPreviewAudio(
        built.container,
        upcomingProgramsPreviewAudioEnabled && upcomingProgramsPreviewAudioRunning,
      );
    }
  };
  const silenceUpcomingAudio = (): void => {
    upcomingProgramsPreviewAudioRunning = false;
    syncUpcomingAudio();
  };
  applyOutputPass(built.container, outputPass);
  root.appendChild(built.container);
  const authoredBorders =
    mode === 'output' && outputPass === 'foreground' && !isPvwRehearsal(doc)
      ? Array.from(built.container.querySelectorAll<HTMLElement>('[data-cg-layout-plate-border]'))
      : [];
  let nativeBorderEffectId: string | undefined;
  const setNativeBorders = (plateIds: readonly string[], effectId?: string): void => {
    const ids = new Set(plateIds);
    let hasSuppressedBorder = false;
    // Preset instances are all mounted. Hide the corresponding borders in both the
    // visible and parked instances so the next look cannot briefly draw a duplicate.
    for (const node of authoredBorders) {
      const hidden = ids.has(node.dataset['cgLayoutPlateBorder'] ?? '');
      node.toggleAttribute('data-cg-native-border-hidden', hidden);
      hasSuppressedBorder ||= hidden;
    }
    nativeBorderEffectId = hasSuppressedBorder ? effectId : undefined;
  };
  const departureArtwork = new Map(
    Array.from(built.container.querySelectorAll<HTMLElement>('[data-cg-preset-departure-key]')).map(
      (node) => [node.dataset['cgPresetDepartureKey'], node] as const,
    ),
  );
  const presetTitles = Array.from(
    built.container.querySelectorAll<HTMLElement>('[data-cg-preset-title-key]'),
  );
  const framePlacement = createFramePlacementRenderer(
    built.container,
    flattened,
    frameTargets,
    presetFrameTargets,
    options.clock,
  );
  const renderMaskPlacements = createMaskPlacementRenderer(built.container, flattened, lookGroup);
  let framePlacements: readonly LiveFramePlacement[] = [];
  let maskPlacements: readonly LiveMaskPlacement[] = [];
  let frameTransitionHold:
    | { nodes: HTMLElement[]; timer: unknown; restore?: (() => void) | undefined }
    | undefined;
  let presetEffectId: string | undefined;

  /**
   * ⭐ **`multibox-layout-switch` `tasks.md` 4.3 — UNIT B′'s re-punch pass.**
   *
   * The mask used to be computed ONCE, at build, and nothing recomputed it — which is the
   * whole of UNIT B′: every mutator in `design.md` §6b's table moves or removes a plate, and
   * the hole stayed where the plate used to be. A hole with no plate behind it is not a
   * cosmetic defect; it is the backdrop punched through to nothing, i.e. BLACK on air, in
   * the shape of a box that has gone.
   *
   * It reassigns the mask properties on the nodes that are already there (§6: the mask is
   * inline CSS on a live node), so nothing the page is holding — a playing animation, a
   * `<video>`'s decode position, a sequence's dwell, the operator's field values — is lost
   * to keeping the mask honest.
   */
  /**
   * 🔴 **NO DEFAULT PARAMETER — and that is a fix, not a style choice.**
   *
   * This read `(view = arrangementView)`, which meant `repunch(undefined)` — exactly what
   * `setArrangementView(undefined)` does for the Designer's "As authored" — fell into the
   * default and RE-APPLIED the previous arrangement instead of clearing it. Switching back to
   * "As authored" left every box parked at the last arrangement's cells. `undefined` is a
   * MEANINGFUL value here ("no arrangement"), so it must never be a stand-in for "not passed".
   */
  const repunch = (view: ArrangementView | undefined): void => {
    // 🔴 MOVE THE BOXES FIRST, then re-punch. Both halves are needed and the order is
    // load-bearing: `liveArrangementView` reads the page's CURRENT layout back, so the mask
    // is computed against where the nodes now ARE rather than where the view said to put
    // them — one source of truth for the geometry, which is the same rule that keeps the
    // hole the page punches and the hole the bridge fills a single computation.
    applyArrangementToNodes(scene, built.elementMap, view, arrangementView);
    arrangementView = view;
    /*
      🔴 **`single-clock-look-switch` — THE RE-PUNCH IS GONE, and `liveArrangementView` with
      it.** The page no longer cuts holes in itself: a plate-bearing package is composited
      BELOW its plates, so there is nothing of the page in front of a picture to remove. What
      REMAINS in this function is everything else it always did — the arrangement geometry is
      still applied to the nodes above, and `B-150`'s media park still follows from the same
      `view` below, which is why the function itself survives rather than being deleted with
      the punch it used to end in.
    */
    /*
      🔴 `B-150` — THE MEDIA PARK IS DERIVED FROM THE SAME `view`, HERE, and not at
      `applyLook`. Both statements of visibility flow through this one function — the look
      flip and the A′ `setArrangementView` — so deriving the park anywhere else would give it
      a second, narrower idea of what is on screen than the mask has. The case that proves
      it: `setArrangementView(undefined)` un-hides every look instance (its own header calls
      that out), and a park updated only by `applyLook` would go on holding those instances'
      media frozen while they were visible on the canvas.

      One derivation, one `view`. A member is hidden exactly when this view says its look
      instance is — never `!== true`, because an ABSENT entry means "this view does not speak
      about it" and must leave the member live, which is what makes the `undefined` view
      revive everything by construction rather than by a special case.

      Late-bound on purpose (`lookGroup` / `lookMediaPark` are declared below): this closure
      runs long after wiring, the same shape `arrangementView` above already relies on.
    */
    if (lookGroup !== undefined) {
      lookMediaPark.setHiddenRoots(
        lookGroup.looks
          .filter((l) => view?.visibility?.[l.instanceId] === false)
          .map((l) => built.elementMap.get(l.instanceId))
          .filter((n): n is HTMLElement => n !== undefined),
      );
    }
  };
  let arrangementView: ArrangementView | undefined;

  // ── LOOKS (`design.md` §14, phase 1D) — the look-state driver ─────────────────────────
  //
  // Exactly ONE look's instance is visible; a switch is a VISIBILITY FLIP plus a re-punch,
  // and deliberately nothing else — no geometry override machinery, because under LOOKS the
  // geometry is authored inside each look's own sub-scene (that is the whole point of the
  // model). The flip rides the same `repunch` seam as the A′ view during the one-session
  // coexistence window: the derived view carries ONLY `visibility`, the ancestry check in
  // `sceneMaskHoles` suppresses the hidden instances' punches, and phase 2 re-plumbs the
  // internals when the A′ machinery is deleted — the PUBLIC seam (`setActiveLook`) does not
  // change then. ⚠ Consequence of the shared seam, accepted for the window: a later
  // `setArrangementView(undefined)` clears the look state too. No template authors both.
  let currentLookId: string | undefined;
  /**
   * `B-150` — content inside a look that is not on screen is PARKED. See `look-media.ts`
   * for the whole argument; what belongs here is the wiring: the park learns which look
   * instances are hidden from the same `visibility` map the punch is computed from, so the
   * boxes that go dark and the drivers that go quiet can never be decided from two facts.
   */
  const lookMediaPark = new LookMediaPark();
  /**
   * The visibility map for ONE look — "this instance, and no other". The one place a look id
   * becomes a visibility statement, so the entering look and (during a switch) the outgoing
   * look are spelled the same way.
   */
  const visibilityOfLook = (lookId: string): Record<string, boolean> => {
    const visibility: Record<string, boolean> = {};
    for (const l of lookGroup?.looks ?? []) visibility[l.instanceId] = l.id === lookId;
    return visibility;
  };
  const applyLook = (look: Look): void => {
    if (lookGroup === undefined) return;
    clearFrameTransitionHold();
    currentLookId = look.id;
    /*
      🔴 `SKEW-INTERSECT-01` — **`from` NARROWS THE MASK; it does not change which look is
      active.** `currentLookId` is set above, the look's own subtree is what becomes visible,
      and the media park follows the entering look exactly as before — the outgoing look is
      hidden and parked at this instant, as it always was. The ONLY thing `from` changes is
      which holes are punched through everything below: `outgoing ∩ entering` instead of
      `entering`, for this one punch.

      A `from` naming the look being entered, or one this template does not have, states no
      second geometry and is dropped — the mask is then the entering look's own, which is
      what "no transition" means.
    */
    // The park follows from INSIDE `repunch`, off this same `visibility` map — see the note
    // there for why it cannot be done at this line without acquiring a second answer.
    repunch({ visibility: visibilityOfLook(look.id) });
    applyFramePlacements();
    renderMaskPlacements(maskPlacements, look.id);
  };
  /**
   * `tasks.md` 6.7 — ENTER A LOOK BY ID. **The one implementation, two entry points.**
   *
   * The public `setActiveLook` (the Designer preview's caller since phase 1) and the
   * `CG UPDATE` control payload (the bridge's caller, on air) both come through here, so the
   * page cannot grow a second answer to "which look is active" — the same one-predicate-two-
   * doors shape the bridge's own exclusivity refusal uses. Returns whether the id named a
   * real look, so a caller can tell "switched" from "there is no such look".
   *
   * An id equal to the current look is a NO-OP by way of `applyLook` being idempotent: it
   * recomputes the same visibility map and re-punches the same holes. Deliberately not
   * short-circuited — a re-punch is how the page RECOVERS if a previous one was lost, and the
   * bridge re-asserts the look on a re-take for exactly that reason.
   */
  const enterLook = (lookId: string): boolean => {
    if (lookGroup === undefined) return false;
    const look = lookGroup.looks.find((l) => l.id === lookId);
    if (look === undefined) return false;
    applyLook(look);
    return true;
  };
  {
    // A fresh build enters the DEFAULT look — "exactly one active" holds from the first
    // frame, whatever the instances' authored `visible` says. Synchronous with the build,
    // so no other state is ever painted.
    const entry = lookGroup === undefined ? undefined : defaultLookOf(lookGroup);
    if (entry !== undefined) applyLook(entry);
  }

  // D-062 — wire image `src` from a host-supplied assetId→URL map. The scene
  // builder emits `<img data-cg-asset-id>` with no `src`; exporters pass the
  // resolved URLs here (packaged relative paths for `.vcg`, base64 data URIs for
  // single-file HTML) so images render in exported output. Absent ⇒ no-op, so the
  // Designer preview keeps wiring `src` host-side, unchanged.
  applyAssetUrls(built.container, options.assetUrls);

  // D-020/D-026 — per-scope, non-persistent overrides (preview session / future
  // rundown) override the stored playout — and the scope's tickers' own
  // repeat/boundary — for THIS run only, keyed by the scope's instance-name path
  // (`''` = root). `playoutOverride` is the legacy root-only alias for
  // `scopeOverrides['']`.
  const overrides: Record<string, PlayoutOverride> = { ...(options.scopeOverrides ?? {}) };
  if (options.playoutOverride !== undefined && overrides[''] === undefined) {
    overrides[''] = options.playoutOverride;
  }

  const machine = new LifecycleStateMachine();
  const bus = new EventBus();
  // Nested so namespaced child-instance values (e.g. { home: { teamName } }) route
  // by namespace; a flat scene just uses top-level keys.
  let currentValues: NestedFieldValues = {};

  // D-083 — sequences whose ITEM-LIST is data-bound (across the scene + every comp): the
  // bound list owns their items, so the per-item operator TEXT override is suppressed for
  // them (no double-drive) — matching the field aggregation, which exposes per-item fields
  // only for NON-bound sequences.
  const listBoundSeqIds = new Set<string>([
    ...listBoundSequenceIds(scene),
    ...(scene.compositions ?? []).flatMap((c) => [...listBoundSequenceIds(c)]),
  ]);
  // D-083 follow-up — EXPLICIT per-item TEXT bindings across the scene + every comp, as
  // `sequence elementId → (item id → bound field id)`. A text item is operator-editable ONLY
  // when present here; unbound items stay static. Element ids are globally unique, so one
  // merged map serves every scope (each sequence reads its own entry by element id).
  /*
    `D-163` — PAGES OF PICTURES. An operator page's ADDRESS arrives with the page turn that shows it
    (`__cg.page.media`: `/page/<sha256>.<ext>` on this template's own origin — never its bytes, which
    CasparCG would keep in memory for every turn), and the page keeps only the last few: the one on
    screen, the one coming in, one spare. A book of 300 pages is never held, let alone decoded, at
    once.
  */
  const PAGE_MEDIA_KEPT = 3;
  const pageMedia = new Map<string, string>();
  /**
   * `RUN-NEXT-VERSION-03` 1.1 — where a page's picture is drawn from: the host's own copy when it gave
   * one (`providePagePicture` — CG Control's PVW, whose origin has no page route), else the address
   * the turn named. Only a hash the turns have named is drawn at all.
   */
  const pagePictureFor = (sha: string): string | undefined => {
    const named = pageMedia.get(sha);
    if (named === undefined) return undefined;
    return hostPagePicture(sha, doc) ?? named;
  };
  const sequenceElementOf = new WeakMap<SequenceDriver, string>();
  /** Scope address + page recipe for the operator-resizable paged Repeaters. */
  const sequenceValuePathOf = new WeakMap<SequenceDriver, string>();
  const pagedRepeaterOf = new WeakMap<SequenceDriver, PagedRepeaterSequence>();
  // `D-163` — the sequences the operator does NOT step (`sequenceStepsByOperator`): `CG NEXT`,
  // Previous and Go to pass them by; they run by themselves. A take still sets a book's first page.
  const operatorFixed = new WeakSet<SequenceDriver>();
  // Which sequences a list field drives (`sequence-items`), across the scene and every composition:
  // a page turn names its FIELD, and every sequence that field feeds turns.
  const pageListTargets = new Map<string, Set<string>>();
  const pageListFieldByElement = new Map<string, string>();
  for (const d of [scene, ...(scene.compositions ?? [])]) {
    for (const b of d.bindings ?? []) {
      if (b.target.kind !== 'sequence-items') continue;
      const set = pageListTargets.get(b.fieldId) ?? new Set<string>();
      set.add(b.target.elementId);
      pageListTargets.set(b.fieldId, set);
      const field = (d.fields ?? []).find((candidate) => candidate.id === b.fieldId);
      if (
        field?.type === 'list' &&
        field.pages === true &&
        !pageListFieldByElement.has(b.target.elementId)
      ) {
        pageListFieldByElement.set(b.target.elementId, b.fieldId);
      }
    }
  }
  const decodeImage = (img: HTMLImageElement): Promise<boolean> => {
    if (options.decodeImage !== undefined) return options.decodeImage(img);
    if (typeof img.decode !== 'function') return Promise.resolve(true);
    return img.decode().then(
      () => true,
      () => false,
    );
  };
  /**
   * `D-163` — one picture item, drawn by the image element's own renderer. It is READY when its
   * picture is decoded, so the driver never swaps it in over a blank: an operator page whose bytes
   * this page does not hold is NOT ready at all, and the previous page stays.
   */
  const renderPageImage = (
    element: SequenceElement,
    item: SequenceDriverImageItem,
  ): RenderedSequenceItem => {
    const built = buildSequenceImageItem(element, item, doc);
    const noop = (): void => undefined;
    let ready: Promise<boolean> | undefined;
    if (item.assetId !== undefined) {
      applyAssetUrls(built.cell, options.assetUrls);
      // The Designer preview passes no map and wires `src` itself once the node is on stage, so
      // waiting for a decode there would wait forever. Only a picture with a `src` waits.
      if (built.img.getAttribute('src') !== null) ready = decodeImage(built.img);
    } else {
      const protocol = doc.defaultView?.location.protocol;
      const url =
        item.media === undefined
          ? undefined
          : (pagePictureFor(item.media) ??
            (takeToken !== undefined && (protocol === 'http:' || protocol === 'https:')
              ? pageMediaHashPath(item.media)
              : undefined));
      if (url !== undefined) {
        built.img.src = url;
        ready = decodeImage(built.img);
      } else {
        ready = Promise.resolve(false);
      }
    }
    return {
      node: built.cell,
      show: noop,
      pause: noop,
      resume: noop,
      hide: () => built.cell.remove(),
      ...(ready !== undefined ? { ready } : {}),
    };
  };

  const seqItemTextFields = sequenceItemTextFieldIds(scene);
  // FIELD-DIGITS-01 — and the fields of the doc that owns each such sequence, so a bound item
  // is written in its field's digits exactly as a bound text element is.
  const seqItemDocFields = new Map<string, readonly DynamicField[]>();
  for (const elId of seqItemTextFields.keys()) seqItemDocFields.set(elId, scene.fields);
  for (const c of scene.compositions ?? []) {
    for (const [elId, m] of sequenceItemTextFieldIds(c)) {
      seqItemTextFields.set(elId, m);
      seqItemDocFields.set(elId, c.fields ?? []);
    }
  }

  // B-029 — per-element lifespan visibility, evaluated at a given frame, for EVERY scope
  // at once. Used by the designer scrubber's `tick`, which paints one parent frame across
  // the whole tree (like `allAnimated`). Playback does NOT go through this: each scope's
  // controller applies its OWN gates along its own timeline (B-089) — see
  // `applyScopeLifespanGatesAtFrame`. Late-bound because the gates' natural display is
  // snapshotted after the scene builds, while the controllers are wired before that.
  let applyLifespanGatesAtFrame: (frame: number) => void = () => undefined;

  const ready: Promise<void> = options.skipFontLoad ? Promise.resolve() : waitForFonts(doc);
  void ready.then(() => bus.emit('ready'));

  // D-020/D-028 — each controller owns its scope's playhead. The default is
  // play-once-and-hold: it plays `[activeRange.in → outPoint]` once (an absent
  // `outPoint` is the last active frame) and holds, then the `mode` orchestration
  // (auto-out / loop-cycle) runs, with `holdSource` deciding what ends each hold
  // (timed `holdMs` vs. the scope's content sources completing). The stored
  // `playout` carries the defaults; `overrides` layers the session knobs per scope.
  const effectivePlayoutFor = (scope: FieldScope, path: string): Playout => {
    const b = playoutOf(scope.source);
    const o = overrides[path];
    // 🔴 `TIMING-BUILD-21` §2(b) — the merge is `mergePlayoutOverride`, which SPREADS the base
    // instead of re-listing its keys. See that function for why an exhaustive literal here was
    // a silent drop site on the path to air.
    const merged: Playout = mergePlayoutOverride(b, o);
    // B-032 — a content-driven hold with NO effective content drivers (own + nested, drivesHold-aware)
    // is a zero-length, meaningless hold: resolve it to TIMED so the authored `holdMs` is honored and
    // export + on-air agree. The static `@cg/shared-schema` `hasEffectiveHoldDrivers` does the same on
    // the scene tree for the exporter / inspector.
    if (merged.holdSource === 'content-driven' && !scopeHasEffectiveHoldDrivers(scope)) {
      return { ...merged, holdSource: 'timed' };
    }
    return merged;
  };

  // D-026 — the root scope alone drives the global lifecycle machine + events: its
  // exit settles the whole template's state/visibility once per exit.
  const rootOnExitStart = (): void => {
    if (machine.state === 'on-air' || machine.state === 'playing') {
      silenceUpcomingAudio();
      presetEffectId = undefined;
      cancelFrameTransition();
      machine.transition('exiting');
      bus.emit('stop.start');
    }
  };
  const rootOnSettle = (): void => {
    if (machine.state === 'exiting') machine.transition('stopped');
    doc.body.classList.add('cg-pending');
    bus.emit('stop.end');
  };

  /*
    🔴 `SELF-STOP-24` / `C-013` — **WHICH TAKE THIS PAGE IS RUNNING, as last told.**

    Lifted from `__cg.take` on BOTH delivery doors and carried on the `self-end` event so a
    report names the RUN that ended. `undefined` until something tells us, and `undefined` is a
    real answer: a Designer preview and a single-file artifact over `file://` never receive one,
    and the reporter opens no connection without it.

    ⚠ **LAST WRITER WINS, and that is the re-take contract.** A take of a still-resident producer
    sends no `CG ADD` — the page is the SAME page — so the bridge refreshes the token with a
    pre-PLAY update. Overwriting is how run 2 stops naming run 1.

    ⚠ It survives `play()`, deliberately. The bridge's refresh arrives BEFORE the play on the
    resident path, and clearing it here would throw away the value that take just seated.
  */
  let takeToken: string | undefined;

  const noop = (): void => undefined;
  // Assigned once the wiring exists (the closure below fires long after). The
  // ROOT settling on its own (auto-out / finite loop-cycle / finite
  // content-driven) takes the whole template off air: cascade stop() to every
  // nested scope (settled children no-op per D-026) and freeze every driver —
  // otherwise an infinite nested lifecycle keeps timers/rAF rolling under the
  // hidden stage, with stop() unreachable (machine already 'stopped').
  let onRootSettled: () => void = noop;

  // Every wired subtree, in wiring order (the static tree first; repeater rows
  // join per stamp). The runtime-level cascades iterate this set.
  const subtrees = new Set<WiredSubtree>();
  let activeUpcomingPrograms = new Map<string, readonly UpcomingProgramsSampleItem[]>();
  let nextUpcomingPrograms: UpcomingProgramsOverrides | undefined;
  const setUpcomingProgramTake = (snapshot: UpcomingProgramsOverrides): void => {
    activeUpcomingPrograms = new Map(
      Object.entries(snapshot).map(([id, sampleItems]) => [
        id,
        upcomingProgramsPreviewItems({ sampleItems }),
      ]),
    );
    for (const subtree of subtrees) for (const apply of subtree.applyUpcomingPrograms) apply();
  };
  const cuttableUpcomingOutros = new WeakMap<ElementOutroDriver, () => void>();
  let upcomingOutrosCut = false;

  /**
   * D-030 — wire ONE scope subtree: instantiate its drivers (tickers with
   * per-scope overrides, clocks, sequences) and build its controller tree,
   * returning a handle with symmetric teardown. Extracted from the original
   * inline wiring so a repeater can stamp/tear down row subtrees with exactly
   * the same machinery the static tree uses; behavior-preserving for the
   * static tree (`isRootSubtree` gates the root-only hooks: the external
   * `contentHold` override and the global machine/event wiring).
   *
   * D-102 Phase 2 — `inheritedTiming` carries the HOST scope's per-element timing maps into a
   * STAMPED subtree (a repeater row / a sequence composition item). Those subtrees are wired under
   * a synthetic path (`…#<elementId>[i]`) that no `scopeOverrides` key addresses, and every stamped
   * row is built from the SAME authored element (the same element id) — so the authored element's
   * override reaches each stamp's own driver only by inheriting the map. ONLY the element maps are
   * inherited: the per-scope LIFECYCLE axes are not, so a row keeps its own independent lifecycle.
   */
  /**
   * D-141 — per-SCOPE `elementId → ClockDriver`, so a `clock-target` binding
   * re-aims the right instance's clock when one child composition is instanced
   * twice (the D-025 namespace rule, applied to a driver instead of a DOM node).
   * A WeakMap keyed by the scope object, so a re-stamped subtree's entries go with
   * it rather than accumulating.
   */
  const clockDriversByScope = new WeakMap<FieldScope, Map<string, ClockDriver>>();
  // A rehearsal duration deliberately replaces even a bound wall-clock deadline for this run.
  const rehearsalCountdowns = new WeakSet<ClockDriver>();
  const reportedClockTargets = new Set<string>();
  const applyClockTargets = (
    doc_: FieldDocLite,
    values: NestedFieldValues,
    scope: FieldScope,
    resolvedCalendarField?: string,
  ): void => {
    const drivers = clockDriversByScope.get(scope);
    if (drivers !== undefined && drivers.size > 0) {
      const defaults = new Map<string, unknown>();
      for (const field of doc_.fields ?? []) {
        defaults.set(field.id, 'default' in field ? field.default : undefined);
      }
      for (const binding of doc_.bindings ?? []) {
        if (binding.target.kind !== 'clock-target') continue;
        const driver = drivers.get(binding.target.elementId);
        if (driver === undefined || rehearsalCountdowns.has(driver)) continue;
        const raw =
          binding.fieldId in values ? values[binding.fieldId] : defaults.get(binding.fieldId);
        if (raw === undefined) continue;
        const target = parseClockTarget(raw);
        if (target === undefined) {
          const key = `${binding.target.elementId}:${String(raw)}`;
          if (!reportedClockTargets.has(key)) {
            reportedClockTargets.add(key);
            bus.emit('error', {
              code: 'clock-target-unparseable',
              message: `clock target value ${JSON.stringify(raw)} is not HH:mm, HH:mm:ss or an ISO date and time; keeping the current target`,
              elementId: binding.target.elementId,
            });
          }
          continue;
        }
        driver.retarget(
          target,
          binding.fieldId === resolvedCalendarField ? 'resolved-calendar' : 'input',
        );
      }
    }
    for (const child of scope.children) {
      const childDoc = scene.compositions?.find((c) => c.id === child.compositionId);
      if (childDoc === undefined) continue;
      const sub = values[child.name];
      applyClockTargets(childDoc, isNamespace(sub) ? sub : {}, child.scope);
    }
  };

  /*
    `DELTA-RUN-NEXT-VERSION-01-F` — A COUNTDOWN STEP CUES A COMPOSITION INSTANCE'S OWN ENTRANCE AND
    EXIT, through the nested lifecycle every instance already has (its own `PlayoutController`). No
    second lifecycle: `show` is the instance's `play()` cascade, `hide` its `stop()` cascade, exactly
    the operations the graphic's own Take and Stop cascade into it — and therefore with the engine's
    own interruption behaviour (a hide during the entrance jumps to the exit's first frame and plays
    it forward; a show during the exit starts the entrance again). There is no reverse in the engine.
  */
  /**
   * `DELTA-RUN-NEXT-VERSION-01-G` — every sound of the page with its place on the timeline, for the
   * Designer's timeline Play ({@link TemplateRuntime.auditionSounds}). `active` is whether the
   * audition is sounding it now.
   */
  const soundAuditions: {
    audition: SoundAudition;
    startFrame: number;
    durationMs: number;
    active: boolean;
  }[] = [];

  const nodeByScope = new WeakMap<FieldScope, ScopeNode>();
  const cues = new Map<ScopeNode, InstanceCue>();
  /** At rest (Take, wiring): in or out, playing nothing. */
  const setCueAtRest = (c: InstanceCue, isIn: boolean): void => {
    c.token += 1;
    c.state = isIn ? 'in' : 'out';
    c.node.visible = isIn;
    c.el.style.visibility = isIn ? '' : 'hidden';
  };
  // Assigned below, once the cascade and the outro ledger exist; only ever called at a step change.
  let showInstanceCue: (c: InstanceCue) => void = noop;
  let hideInstanceCue: (c: InstanceCue) => void = noop;
  const handleOf = (c: InstanceCue): StepInstance => ({
    show: () => showInstanceCue(c),
    hide: () => hideInstanceCue(c),
    prime: (isIn) => setCueAtRest(c, isIn),
  });
  /**
   * The instances of composition element `elementId` that a countdown in `scope` governs: its own
   * scope's instances and those nested in compositions WITHOUT a countdown with steps of their own
   * (nearest wins — the same reach the step stylesheet has).
   */
  const stepInstancesOf = (scope: FieldScope, elementId: string): StepInstance[] => {
    const out: StepInstance[] = [];
    const walk = (s: FieldScope): void => {
      for (const child of s.children) {
        const node = nodeByScope.get(child.scope);
        const cue = node === undefined ? undefined : cues.get(node);
        if (child.elementId === elementId && cue !== undefined) out.push(handleOf(cue));
        if (child.scope.container.dataset[STEP_ROOT_DATASET] === undefined) walk(child.scope);
      }
    };
    walk(scope);
    return out;
  };
  /** Instances a step may cue: every one that starts hidden or that some step shows or hides. */
  const cuedInstanceIds = new Set<string>();
  for (const el of stepPlan.byId.values()) {
    if (el.type === 'composition' && el.startsHidden === true) cuedInstanceIds.add(el.id);
    if (el.type !== 'clock' || el.mode !== 'countdown' || el.steps === undefined) continue;
    const sets = [el.steps.before?.changes ?? [], ...el.steps.steps.map((s) => s.changes)];
    for (const change of sets.flat()) {
      if (change.property === 'visible') cuedInstanceIds.add(change.elementId);
    }
  }

  const wireScopeSubtree = (
    subtreeScope: FieldScope,
    subtreePath: string,
    isRootSubtree: boolean,
    inheritedTiming?: ElementTimingOverrides,
  ): WiredSubtree => {
    const tickers: TickerDriver[] = [];
    const clocks: ClockDriver[] = [];
    const sequences: SequenceDriver[] = [];
    const applyUpcomingPrograms: (() => void)[] = [];
    const repeaters: RepeaterDriver[] = [];
    const lotties: LottieDriver[] = [];
    const videos: VideoDriver[] = [];
    const audios: AudioDriver[] = [];
    const controllers: PlayoutController[] = [];
    const stepDrivers: StepDriverEntry[] = [];
    /** The cue entries this subtree registered — dropped with it on teardown. */
    const subtreeCues: ScopeNode[] = [];

    const wireScope = (
      scope: FieldScope,
      path: string,
      isSubtreeRoot: boolean,
      hasContentDrivingAncestor: boolean,
      parentPaints = false,
    ): ScopeNode => {
      const scopeOverride = overrides[path];
      const hasHoldDrivers = (): boolean =>
        scopeHasEffectiveHoldDrivers(scope, undefined, activeUpcomingPrograms);
      // D-187 — resolve the composition's Hold picture once, before media drivers are built.
      // Furniture, Video and Lottie all consume this same value; an element-local copy would
      // let the background move while its bed freezes (or the reverse).
      const effPlayout = effectivePlayoutFor(scope, path);
      // D-102 — this scope's PER-ELEMENT timing maps: its own scope override, layered over any
      // inherited (stamped-subtree) map. An element id is unique within the scene, so the merge is
      // unambiguous; the scope's own entry wins where both address the same element.
      const elementTiming: ElementTimingOverrides = {
        tickers: { ...inheritedTiming?.tickers, ...scopeOverride?.tickers },
        sequences: { ...inheritedTiming?.sequences, ...scopeOverride?.sequences },
        countdowns: { ...inheritedTiming?.countdowns, ...scopeOverride?.countdowns },
      };
      // D-028 — one treadmill driver per ticker element, per scope (the same
      // child composition instanced twice gets two independent drivers).
      // Instantiated BEFORE the initial field application so a `list` field
      // default can already reconcile into its driver. The node→driver
      // registries are how the bindings applier routes `*-items` values.
      // D-107 — content whose `drivesHold !== false` (absent ⇒ participates) DRIVES the
      // content-driven hold; the full `scope*` driver arrays still START/STOP every
      // content element (this is about the HOLD, not starting/visibility).
      // D-112 — every hold-eligible OWN driver, UNFILTERED by `drivesHold`, so an instancing parent
      // can re-filter by its per-instance override (the `hold*` arrays stay the own-hold subset).
      const contentDrivers: ContentDriver[] = [];
      const holdTickers: TickerDriver[] = [];
      const scopeTickers = scope.tickers.map((t) => {
        // D-028 inner loop — the element's authored repeat/boundary. D-102 Phase 1 — the session
        // override is PER-ELEMENT (keyed by the ticker's element id), so two tickers in one scope
        // are tuned independently; each maps to its OWN driver here. D-102 Phase 2 — for a
        // repeater-stamped row the map is INHERITED from the host scope, so the authored (template)
        // ticker's override reaches every stamp's own driver.
        const tickerOverride = elementTiming.tickers?.[t.element.id];
        const effRepeat = tickerOverride?.repeat ?? t.element.repeat;
        const effBoundary = tickerOverride?.cycleBoundary ?? t.element.cycleBoundary;
        // D-056 — the ticker has no box padding; the crawl viewport is full-bleed, so
        // the travel width is the full band width.
        const driver = new TickerDriver({
          band: t.band,
          track: t.track,
          viewportWidth: Math.max(0, t.element.transform.size.w),
          direction: t.element.direction,
          // D-045 — vertical placement of crawl items within the band (mirrors authoring).
          verticalAlign: t.element.verticalAlign,
          textOffsetY: t.element.textOffsetY,
          speed: t.element.speed,
          gap: t.element.gap,
          // D-039ext — pass a text separator through; for an image separator, attach the
          // host-resolved `url` from `assetUrls` so the driver can set `src` on the nodes it
          // FEEDS (the one-time applyAssetUrls walk can't reach driver-created nodes). The node
          // also carries data-cg-asset-id/-source for a host re-walk when no url is known yet.
          // `TEXT-DIGITS-01` — a text separator and the authored items in the ticker's Digits
          // choice; a bound list's items arrive through `setItems` in the list field's.
          separator:
            t.element.separator === undefined
              ? undefined
              : typeof t.element.separator === 'string'
                ? writeFieldDigits(t.element.separator, elementDigitsOf(t.element))
                : ({
                    ...t.element.separator,
                    url: options.assetUrls?.[t.element.separator.assetId],
                  } satisfies TickerSeparatorImage),
          items: itemsInDigits(t.element.items, elementDigitsOf(t.element)),
          repeat: effRepeat,
          cycleBoundary: effBoundary,
          clock: options.clock,
          measure: options.tickerMeasure,
        });
        registerTickerDriver(t.band, driver);
        // D-102 Phase 1 — stamp the EFFECTIVE (post-override) timing on the band so the operator
        // (and tests) can see which repeat/seam each ticker is actually running this session.
        t.band.dataset['cgTickerRepeat'] = String(effRepeat);
        t.band.dataset['cgTickerBoundary'] = effBoundary;
        // D-105 — mark the content root so the coordinated exit (out/stop) can fade/hide it.
        t.band.dataset['cgContent'] = 'ticker';
        tickers.push(driver);
        /*
          `B-150` — a crawl still crawling in a hidden look is the same defect in a different
          hat: the treadmill runs, the transform is recomputed every tick, and nobody sees it.

          🔴 The `parkable` test INVERTS here, and the inversion is the whole reason this is
          not a copy of the video line: a ticker's `drivesHold` is OPT-OUT (absent ⇒ it DOES
          gate the hold), so most crawls are NOT parkable and are only silenced — which for a
          soundless kind means nothing happens at all. Parking one that gates the hold would
          keep the graphic on air forever (see `look-media.ts`). Read `!== false` here and
          `!== true` there, exactly as the hold arrays do.
        */
        lookMediaPark.register({
          node: t.band,
          driver,
          parkable: t.element.drivesHold === false,
        });
        // B-034 — a HIDDEN content element (`visible: false`) is fully inert: it NEVER drives the
        // hold (its own or a parent's, regardless of `drivesHold` / `holdOverrides`), so it is
        // excluded from BOTH the own-hold array AND `contentDrivers` (no override can force it in).
        if (t.element.visible !== false) {
          // D-107 — joins the hold wait unless explicitly excluded.
          if (t.element.drivesHold !== false) holdTickers.push(driver);
          // D-112 — exposed UNFILTERED so a parent instance override can re-filter it.
          contentDrivers.push({
            id: t.element.id,
            drivesHold: t.element.drivesHold !== false,
            whenComplete: () => driver.whenComplete(),
          });
        }
        return driver;
      });
      // D-027 — clock drivers (no bindings: no fields in v1). D-102 Phase 2 — a COUNTDOWN takes a
      // session-only per-element duration override: it REPLACES the authored target (a duration OR
      // an absolute datetime deadline) with a duration target for this run, which is the only way to
      // rehearse a countdown to a wall-clock time. `wall`/`countup` never complete — no timing to
      // tune, so they are never overridden (and never listed in the preview panel).
      const holdCountdowns: ClockDriver[] = [];
      // D-141 — this scope's clock drivers by element id (the `clock-target` route).
      const scopeClockDrivers = new Map<string, ClockDriver>();
      clockDriversByScope.set(scope, scopeClockDrivers);
      const scopeClocks = scope.clocks.map((c) => {
        const durationOverride =
          c.element.mode === 'countdown'
            ? elementTiming.countdowns?.[c.element.id]?.durationMs
            : undefined;
        const effTarget: ClockTarget | undefined =
          durationOverride !== undefined
            ? { kind: 'duration', ms: durationOverride }
            : c.element.target;
        // DELTA-RUN-NEXT-VERSION-01-A — the countdown's steps, published on THIS scope's own
        // container. `FieldScope.container` is the root stage for the scene and the
        // `.cg-comp-inner` div for a nested instance, which is exactly the scope-root granularity
        // nearest-wins resolves at: a nested instance with its own countdown with steps governs its
        // own subtree, one without is reached by its host's steps. `onStep` applies what CSS
        // cannot — a picture, a composition instance's own entrance and exit (`-F`).
        const countdownIndex =
          c.element.mode === 'countdown' ? stepPlan.countdowns.get(c.element.id) : undefined;
        let effects: StepEffects | undefined;
        if (countdownIndex !== undefined && c.element.steps !== undefined) {
          effects = createStepEffects({
            steps: c.element.steps,
            root: scope.container,
            plan: stepPlan,
            countdownIndex,
            clock: options.clock,
            ...(options.assetUrls !== undefined ? { assetUrls: options.assetUrls } : {}),
            instances: (elementId) => stepInstancesOf(scope, elementId),
          });
        }
        const driver = new ClockDriver({
          node: c.node,
          mode: c.element.mode,
          format: c.element.format,
          digits: c.element.digits,
          target: effTarget,
          targetPrecision: c.element.targetPrecision,
          timezone: c.element.timezone,
          utcOffsetMinutes: c.element.utcOffsetMinutes,
          blinkColon: c.element.blinkColon,
          blinkPeriodMs: c.element.blinkPeriodMs,
          separatorSpacingPx: c.element.separatorSpacingPx,
          separatorOffsetYPx: c.element.separatorOffsetYPx,
          countupStartSeconds: c.element.countupStartSeconds,
          countupLimitSeconds: c.element.countupLimitSeconds,
          steps: countdownIndex === undefined ? undefined : c.element.steps,
          stepRoot: scope.container,
          stepAttr: countdownIndex === undefined ? undefined : stepAttribute(countdownIndex),
          onStep: effects?.apply,
          onBlinkStop: effects?.stopColorBlink,
          afterZero: c.element.mode === 'countdown' ? c.element.afterZero : undefined,
          clock: options.clock,
        });
        if (editCountdowns) driver.setAuthoringEditing(true);
        if (effects !== undefined) stepDrivers.push({ id: c.element.id, driver, effects });
        if (durationOverride !== undefined) rehearsalCountdowns.add(driver);
        scopeClockDrivers.set(c.element.id, driver);
        // D-105 — mark the content root for the coordinated exit (out/stop).
        c.node.dataset['cgContent'] = 'clock';
        // D-102 Phase 2 — stamp the EFFECTIVE (post-override) countdown duration so the operator
        // (and the tests) can see what each countdown is actually counting down this session. Only
        // a duration target has an ms value; a datetime deadline carries none.
        if (c.element.mode === 'countdown' && effTarget?.kind === 'duration') {
          c.node.dataset['cgCountdownMs'] = String(effTarget.ms);
        }
        clocks.push(driver);
        // D-107 — only a COUNTDOWN drives the hold (wall/countup never complete), and only
        // when not explicitly excluded. D-112 — a countdown is also exposed UNFILTERED.
        // B-034 — a HIDDEN countdown is fully inert (never drives the hold).
        if (c.element.mode === 'countdown' && c.element.visible !== false) {
          if (c.element.drivesHold !== false) holdCountdowns.push(driver);
          contentDrivers.push({
            id: c.element.id,
            drivesHold: c.element.drivesHold !== false,
            whenComplete: () => driver.whenComplete(),
          });
        }
        return driver;
      });
      // D-029 — sequence drivers; the host→driver registry routes
      // `sequence-items` bindings, and `runtime.next()` dispatches per scope.
      // Shared element-outro array for this scope. Books join it below; Lottie, Video and
      // exit-start Audio join it in their own blocks.
      const scopeOutroLotties: ElementOutroDriver[] = [];
      const scopeRepeaters: RepeaterDriver[] = [];
      const holdSequences: SequenceDriver[] = [];
      const scopeSequences = scope.sequences.map((s) => {
        // D-102 Phase 2 — the session override is PER-ELEMENT (keyed by the sequence's element id),
        // so two sequences in one scope are tuned independently; each maps to its OWN driver. The
        // dwell override wins over every authored dwell (see `dwellOverrideMs`).
        const seqOverride = elementTiming.sequences?.[s.element.id];
        const effSeqRepeat = seqOverride?.repeat ?? s.element.repeat;
        const effDwellMs = seqOverride?.dwellMs;
        // D-083 — a COMPOSITION item renders the referenced composition's HELD content
        // with LIVE inner drivers (a clock ticks): build the comp subtree and wire it
        // through the SAME machinery as repeater rows (`wireScopeSubtree`), then drive
        // its time sources directly from the sequence item's lifecycle. The comp's own
        // intro/outro controllers are NOT run (held content); teardown is on advance.
        const renderComposition: SequenceCompositionRenderer = (item): RenderedSequenceItem => {
          const built = buildSequenceCompositionItem(
            scene,
            item.compositionId,
            { width: s.element.transform.size.w, height: s.element.transform.size.h },
            { depth: s.depth, visited: s.visited },
            doc,
            mode,
            paintEditorBackdrop,
            showUpcomingProgramsSampleItems,
          );
          if (built === null) {
            // Missing / over-deep / cyclic reference ⇒ an empty grid-cell box.
            const empty = doc.createElement('div');
            empty.style.gridArea = '1 / 1';
            const noop = (): void => undefined;
            return { node: empty, show: noop, pause: noop, resume: noop, hide: noop };
          }
          // 🔴 B-102 — this item is built NOW, long after the page-wide `applyAssetUrls` walk
          // at build, so its images get their `src` here or never (the exported page has no
          // other wiring; only the Designer preview re-attaches on its own).
          applyAssetUrls(built.cell, options.assetUrls);
          // D-102 Phase 2 — a sequence composition item is a STAMPED subtree (a synthetic path no
          // scope override addresses): it inherits this scope's per-element timing maps, so an
          // authored element's preview override reaches the drivers built inside the item.
          const itemSub = wireScopeSubtree(
            built.scope,
            `${path}#${s.element.id}:item:${item.id}`,
            false,
            elementTiming,
          );
          // D-083 — apply this item's namespaced field values (so the operator can edit
          // e.g. the label next to a clock INSIDE the composition item), applying the
          // comp's bindings (falling back to the comp's field defaults). The value KEY is
          // the stable id-based `sequenceItemInstanceId` (matching the field aggregation,
          // so two same-named sequences never collide); the item's values live under THIS
          // scope's namespace path (`path`), so a sequence nested in a composition instance
          // reads the correctly-scoped sub-object, not a root-level one.
          const childComp = scene.compositions?.find((c) => c.id === item.compositionId);
          const namespace = sequenceItemInstanceId(s.element.id, item.id);
          const applyFields = (values: Record<string, unknown>): void => {
            if (childComp === undefined) return;
            const sub = resolveScopeValues(values as NestedFieldValues, path)[namespace];
            const suppliedItemValues =
              sub !== null && typeof sub === 'object' ? (sub as NestedFieldValues) : {};
            const itemValues = mergeNestedValues(
              (item.fieldValues ?? {}) as NestedFieldValues,
              suppliedItemValues,
            );
            applyScopedFieldValues(scene, childComp, itemValues, built.scope, options.assetUrls);
          };
          applyFields(currentValues); // initial render uses the current values (defaults pre-play)
          let torndown = false;
          return {
            node: built.cell,
            applyFields,
            show: (): void => {
              for (const c of itemSub.clocks) c.start();
              for (const t of itemSub.tickers) t.start();
              for (const sq of itemSub.sequences) sq.start();
              for (const rep of itemSub.repeaters) rep.start(true);
            },
            pause: (): void => {
              for (const c of itemSub.clocks) c.pause();
              for (const t of itemSub.tickers) t.pause();
              for (const sq of itemSub.sequences) sq.pause();
              for (const rep of itemSub.repeaters) rep.pause();
            },
            resume: (): void => {
              for (const c of itemSub.clocks) c.resume();
              for (const t of itemSub.tickers) t.resume();
              for (const sq of itemSub.sequences) sq.resume();
              for (const rep of itemSub.repeaters) rep.resume();
            },
            // Keep held items outside the controller cascade. Their owner explicitly awaits
            // the active content's element outros, then plays its own page transition.
            playOutro: (): Promise<void> => {
              for (const repeater of itemSub.repeaters) repeater.endSchedule();
              return playElementOutrosOnce(collectSubtreeOutros(itemSub.node)) ?? Promise.resolve();
            },
            outroDurationMs: (): number =>
              Math.max(0, ...collectSubtreeOutros(itemSub.node).map(elementOutroWatchdogMs)),
            hide: (): void => {
              if (torndown) return; // idempotent — stop() then reset() both hide
              torndown = true;
              itemSub.destroy();
            },
          };
        };
        const bookField = pageListFieldByElement.get(s.element.id);
        const driver = new SequenceDriver({
          host: s.host,
          direction: s.element.direction,
          // `TEXT-DIGITS-01` — the authored text items in the sequence's Digits choice; a bound
          // item takes its field's (`textValueFor`), a bound list its list field's (`setItems`).
          items: itemsInDigits(s.element.items, elementDigitsOf(s.element)),
          defaultDwellMs: s.element.defaultDwellMs,
          dwellOverrideMs: effDwellMs,
          advance: s.element.advance,
          transitionIn: s.element.transitionIn,
          transitionOut: s.element.transitionOut,
          transitionTiming: s.element.transitionTiming,
          transitionMs: s.element.transitionMs,
          prewarmCompositionItems: s.element.prewarmCompositionItems,
          repeat: effSeqRepeat,
          glyphGradientCss: s.glyphGradientCss,
          textOffsetY: s.element.textOffsetY,
          renderComposition,
          // D-083 follow-up — per-item TEXT override is EXPLICIT: an item is operator-editable
          // only when the designer bound it (a `sequence-item-text` binding → a `text` field).
          // Map each bound itemId to its field id from THIS doc's bindings; unbound items
          // return undefined and stay static (the driver falls back to `item.text`). Suppressed
          // entirely when the item-list is bound (the bound list owns the items). Read at the
          // sequence's OWN scope path (nesting-safe), keyed by the bound field id.
          textValueFor: ((): ((itemId: string) => string | undefined) | undefined => {
            if (listBoundSeqIds.has(s.element.id)) return undefined;
            const itemFieldIds = seqItemTextFields.get(s.element.id);
            if (itemFieldIds === undefined || itemFieldIds.size === 0) return undefined;
            const docFields = seqItemDocFields.get(s.element.id) ?? [];
            return (itemId: string): string | undefined => {
              const fieldId = itemFieldIds.get(itemId);
              if (fieldId === undefined) return undefined;
              const v = resolveScopeValues(currentValues, path)[fieldId];
              if (typeof v !== 'string') return undefined;
              return fieldValueText(
                v,
                docFields.find((f) => f.id === fieldId),
              );
            };
          })(),
          renderImage: (item) => renderPageImage(s.element, item),
          onItemUnavailable: (item) => {
            console.warn(`[cg] page "${item.id}" could not be shown; the previous page stays`);
          },
          ...(bookField !== undefined
            ? {
                onItemShown: (index: number): void => {
                  bus.emit('book-page', {
                    field: bookField,
                    index,
                    ...(takeToken !== undefined ? { take: takeToken } : {}),
                  });
                },
                onComplete: (): void => {
                  bus.emit('book-end', {
                    ...(takeToken !== undefined ? { take: takeToken } : {}),
                  });
                },
              }
            : {}),
          clock: options.clock,
        });
        registerSequenceDriver(s.host, driver);
        sequenceElementOf.set(driver, s.element.id);
        sequenceValuePathOf.set(driver, path);
        const pagedRepeater = pagedRepeaterSequenceOf(scene, s.element);
        if (pagedRepeater !== undefined) pagedRepeaterOf.set(driver, pagedRepeater);
        if (!sequenceStepsByOperator(s.element)) operatorFixed.add(driver);
        // D-105 — mark the content root for the coordinated exit (out/stop).
        s.host.dataset['cgContent'] = 'sequence';
        const frameOutro = hasAuthoredContentFrameOutro(scope.source, s.element);
        if (s.element.visible !== false && frameOutro) {
          // D-199 — this host closes on the composition frame clock. Excluding it from Stop's
          // blanket hide is what lets ordinary opacity/position/scale keyframes remain visible.
          s.host.dataset['cgOutro'] = 'sequence-frame';
        } else if (
          s.element.visible !== false &&
          (bookField !== undefined || sequenceHasRepeaterExit(scene, s.element))
        ) {
          s.host.dataset['cgOutro'] = 'sequence';
          scopeOutroLotties.push(driver);
        }
        // D-102 Phase 2 — stamp the EFFECTIVE (post-override) timing on the host so the operator
        // (and the tests) can see which passes/dwell each sequence is actually running this session.
        s.host.dataset['cgSequenceRepeat'] = String(effSeqRepeat);
        s.host.dataset['cgSequenceDwell'] = String(effDwellMs ?? s.element.defaultDwellMs);
        sequences.push(driver);
        // `B-150` — a sequence rotating inside a hidden look is worse than wasted ticks: it
        // advances past items nobody saw, so the operator returns to the look and finds it on
        // item 7 instead of item 3. Same OPT-OUT hold rule as the ticker above.
        lookMediaPark.register({
          node: s.host,
          driver,
          parkable: s.element.drivesHold === false,
        });
        // B-034 — a HIDDEN sequence is fully inert (never drives the hold, own or via an override).
        if (s.element.visible !== false) {
          // D-107 — joins the hold wait unless explicitly excluded.
          if (s.element.drivesHold !== false) holdSequences.push(driver);
          // D-112 — exposed UNFILTERED so a parent instance override can re-filter it.
          contentDrivers.push({
            id: s.element.id,
            drivesHold: s.element.drivesHold !== false,
            whenComplete: () => driver.whenComplete(),
          });
        }
        return driver;
      });
      const holdUpcomingPrograms: ContentDriver[] = [];
      const staticUpcomingPrograms: SequenceDriver[] = [];
      for (const { element, host, items } of scope.upcomingPrograms) {
        let currentItems = activeUpcomingPrograms.get(element.id) ?? items;
        const paged = upcomingProgramsUsesPagination(element);
        const drivesHold = upcomingProgramsDrivesHold(element);
        const frameOutro = hasAuthoredContentFrameOutro(scope.source, element);
        const effectOutro = upcomingProgramsSceneEffectsOf(element).exit.edge !== 'none';
        const driver = createUpcomingProgramsDriver(
          host,
          element,
          currentItems,
          options.clock,
          options.assetUrls,
          syncUpcomingAudio,
          drivesHold || frameOutro,
          showUpcomingProgramsSampleItems,
        );
        if (upcomingProgramsUsesContentVisibility(element) || effectOutro) {
          host.dataset['cgContent'] = 'upcomingPrograms';
        }
        if (frameOutro) host.dataset['cgOutro'] = 'upcoming-programs-frame';
        if (effectOutro && !frameOutro) host.dataset['cgOutro'] = 'upcoming-programs-effect';
        if (effectOutro || (paged && element.nextPageEffect !== undefined)) {
          // A staged page turn must stop at Out even when the composition owns the final paint.
          const outro = effectOutro
            ? driver
            : {
                playOutro: (): Promise<void> => {
                  driver.stop();
                  return Promise.resolve();
                },
              };
          scopeOutroLotties.push(outro);
          cuttableUpcomingOutros.set(outro, () => driver.cutOutro(frameOutro));
        }
        sequences.push(driver);
        scopeSequences.push(driver);
        if (!paged) staticUpcomingPrograms.push(driver);
        if (!upcomingProgramsCanStep(element, currentItems.length)) operatorFixed.add(driver);
        applyUpcomingPrograms.push(() => {
          const replacement = activeUpcomingPrograms.get(element.id) ?? items;
          if (replacement === currentItems) return;
          currentItems = replacement;
          driver.replaceUpcomingItems(replacement);
          if (upcomingProgramsCanStep(element, replacement.length)) operatorFixed.delete(driver);
          else operatorFixed.add(driver);
        });
        lookMediaPark.register({ node: host, driver, parkable: !drivesHold });
        const content = {
          id: element.id,
          drivesHold,
          hasContent: () => currentItems.length > 0,
          whenComplete: (): Promise<void> => {
            // Static cards have a duration only when a content-driven hold waits for them.
            if (!paged) driver.setAdvance('auto');
            return driver.whenComplete();
          },
        };
        contentDrivers.push(content);
        if (drivesHold) holdUpcomingPrograms.push(content);
      }

      // D-125 — Lottie drivers. The scene-builder registered the mount container; here
      // we resolve the parsed `animationData` from `options.lottieAssets`, mount the
      // `lottie_light` player (`autoplay: false` — the driver owns the playhead), and
      // drive it frame-by-frame off the injected clock. An UNRESOLVED asset ⇒ no driver
      // (the container renders empty, like an image whose bytes did not resolve).
      // D-125 PHASE 2 — the full IN/HOLD/OUT lifecycle: the driver contributes
      // `whenComplete()` to the content-driven hold when it OPTS IN (`drivesHold === true`)
      // and registers in `scopeOutroLotties` for the element-outro seam (§D6.2).
      const scopeLotties: LottieDriver[] = [];
      // D-128 — Lottie and Video join the shared array declared beside sequences above.
      /** §D6.3 — only the Lotties that OPTED IN (`drivesHold === true`) gate this hold. */
      const holdLotties: LottieDriver[] = [];
      // D-128 — this scope's Video drivers (all, for the cascades) + the opted-in
      // subset that gates the hold (mirrors scopeLotties / holdLotties).
      const scopeVideos: VideoDriver[] = [];
      const scopeFollowVideoOutros: FollowVideoOutro[] = [];
      const holdVideos: VideoDriver[] = [];
      // D-186 — every Freeze reports the composition Out point. A visible Follow media
      // element can still own an asynchronous composition-timed Outro gate: observe that
      // forward exit without changing paint or restarting any content driver.
      const timedFollowLoops: (VideoDriver | LottieDriver)[] = [];
      let followObserverHasOutro = false;
      const noteFollowObserver = (hasOutro: boolean): void => {
        if (hasOutro) followObserverHasOutro = true;
      };
      // `D-165` — this scope's sound drivers. None of them ever joins a hold array.
      const scopeAudios: AudioDriver[] = [];
      /**
       * D-125 Phase 3a — each VISIBLE, phase-marked Lottie's intro completion, in COMPOSITION
       * frames OFFSET from `active.in` (the frame the Lottie's intro starts — `play()` resets +
       * starts every Lottie, see the play path). Fed to `entranceSettleFrame` below so the
       * furniture's intro derives the scope's entrance settle exactly like keyframe tracks do.
       *
       * media-phases-follow-composition — computed as a PRE-PASS (it used to live inside the
       * driver loop) because a FOLLOW-source element's window needs the EFFECTIVE content
       * start at driver construction, and that value aggregates every settle first. A
       * follower is fed the marker-less shape (`phases: undefined`) ON PURPOSE — it derives
       * FROM the effective content start, so it must not vote on it. That is EXACTLY the
       * existing marker-less null rule ("the ABSENCE of information, not an authored claim"),
       * reused rather than re-derived: no new branch in the aggregation.
       */
      const lottieSettleOffsets: number[] = [];
      for (const l of scope.lotties) {
        const data = options.lottieAssets?.[l.element.assetId];
        // Mirrors the driver loop's gates below: an unresolved asset builds no driver, and a
        // HIDDEN Lottie is fully inert (B-034) — neither contributes a settle.
        if (data === undefined || l.element.visible === false) continue;
        const timing = lottieTiming({
          data,
          speed: l.element.speed,
          phases: followsComposition(l.element.phases) ? undefined : l.element.phases,
          compositionFps: scene.frameRate,
        });
        if (timing.settleOffset !== null) lottieSettleOffsets.push(timing.settleOffset);
      }
      // D-104 follow-up — the frame where content starts: the designer's EXPLICIT
      // content-start marker (`lifecycle.contentStart`) when placed, else the
      // `entranceSettleFrame()` heuristic (entrance completion). The marker is the
      // deterministic source of truth; the heuristic is only its default. Clamp to
      // [active.in, outPoint] defensively (the schema already constrains it).
      // (Hoisted above the media driver loops for media-phases-follow-composition: a
      // follower's window is derived FROM these anchors at driver construction. ONE
      // computation — the hold-entry wiring below reads these same consts.)
      const activeRange = activeRangeOf(scope.source);
      const outPoint = scope.source.lifecycle?.outPoint ?? activeRange.out;
      const marker = scope.source.lifecycle?.contentStart;
      // D-125 Phase 3a — the Lottie-derived settles in ABSOLUTE composition frames (the
      // offsets above ride `active.in`, where their intros start).
      const lottieSettles = lottieSettleOffsets.map((o) => activeRange.in + o);
      const holdEntry =
        marker !== undefined
          ? Math.max(activeRange.in, Math.min(outPoint, marker))
          : entranceSettleFrame(scope.animated, activeRange.in, outPoint, lottieSettles);
      // media-phases-follow-composition — the comp-side anchors a FOLLOW-source element
      // derives its window from. `null` when the composition has no lifecycle: there is
      // nothing to follow, and the follower behaves as marker-less (the Inspector says why).
      const followAnchors: FollowAnchors | null =
        scope.source.lifecycle !== undefined
          ? {
              activeIn: activeRange.in,
              contentStart: holdEntry,
              outPoint,
              activeOut: activeRange.out,
              fps: scene.frameRate,
            }
          : null;
      // Only a checked Follow clip sharing this composition's Middle can use
      // its pass count. Keep independent and mismatched source windows intact.
      const followsLoopBoundary = (outroStartMs: number): boolean =>
        isRootSubtree &&
        holdEntry < outPoint &&
        Math.round((outroStartMs * scene.frameRate) / 1000) === outPoint - activeRange.in;
      for (const l of scope.lotties) {
        const data = options.lottieAssets?.[l.element.assetId];
        if (data === undefined) continue;
        const meta = lottieClipMeta(data);
        const handle = createLottiePlayer(l.container, data, {
          autoplay: false,
          speed: l.element.speed,
        });
        // D-125 Phase 3c — expose the mounted player to the binding path, so a
        // `lottie-override` field routes to this animation (mirrors tickerDriverFor).
        registerLottiePlayer(l.container, handle);
        // media-phases-follow-composition — resolve the phase WINDOW. Three shapes:
        //  - markers/manual: the shipped mapping (the window is the clip's own [ip, op]);
        //  - follow + lifecycle: the DERIVED window (`lottieFollowWindow` — the one
        //    derivation, anchored at the hold time H);
        //  - follow + NO lifecycle: nothing to follow — marker-less behaviour exactly
        //    (a follower's stored numbers are ignored either way; the Inspector says why).
        const follows = followsComposition(l.element.phases);
        // D-176 — Follow is owned entirely by the composition. Stored media markers and
        // manual phase values remain readable for old projects, but cannot influence a
        // follower: the composition's entrance and OUT spans divide the clip here.
        const fw =
          follows && followAnchors !== null
            ? lottieFollowWindow(meta, l.element.speed, followAnchors)
            : null;
        const phasesEff = follows ? undefined : l.element.phases;
        // Resolve the phase frames onto the animation's frame space: absent `phases`
        // ⇒ the whole clip is the intro, held (frozen) at `op`. The idle segment
        // defaults to the hold window `[introEnd, outroStart]` (§D2.2). Under Follow that
        // middle is derived from the composition: end of its intro through start of its
        // outro. The clip's own stored idle markers are deliberately ignored.
        const introStart = fw?.introStartFrame;
        const introEnd = fw !== null ? fw.holdFrame : (phasesEff?.introEnd ?? meta.op);
        const idleIn = fw !== null ? fw.holdFrame : (phasesEff?.idle?.[0] ?? introEnd);
        const idleOut =
          fw !== null
            ? fw.outroStartFrame
            : (phasesEff?.idle?.[1] ?? phasesEff?.outroStart ?? meta.op);
        // §D1 — the OUT phase maps to `[outroStart → outroEnd]` in ANIMATION frames, BY
        // PHASE (never rescaled onto the composition's `outPoint`): the element owns its
        // own outro timing at the authored speed. Absent `phases` ⇒ `outroStart = op` ⇒ a
        // DEGENERATE outro, which `playOutro()` resolves immediately (§D6.4.1). Under
        // follow (session Y) the outro is THE CLIP'S OWN ENDING — authored
        // `[outroStart → op]`, or end-anchored `[op − outSpan → op]` — never the
        // hold-anchored static middle the superseded rule played.
        const outroStart = fw !== null ? fw.outroStartFrame : (phasesEff?.outroStart ?? meta.op);
        const outroEnd = fw?.outroEndFrame;
        const hasOutro = fw !== null ? fw.window.hasOutro : outroStart < meta.op;
        const holdBehaviorEff =
          (effPlayout.holdBehavior ?? 'freeze') === 'freeze'
            ? 'freeze'
            : elementLoopsOnHold(effPlayout, l.element.id)
              ? 'idle-loop'
              : 'continue';
        // Separate the held picture from introEnd so Follow Freeze agrees with Video
        // without stretching the entrance or delaying its content-completion signal.
        const freezeTargetFrame =
          fw !== null && holdBehaviorEff === 'freeze' ? fw.outroStartFrame : undefined;
        // D-125 — the STATIC canvas poster frame. When phase markers define the hold
        // start (`introEnd`, fully ON) park there. ABSENT markers `introEnd` fell back to
        // `op` (the LAST frame): for a real AE furniture clip that animates OFF in its
        // outro, `op` is the outro-END (invisible), so parking there leaves the editor
        // canvas EMPTY (the bug). The clip MIDPOINT sits in the held/visible region, so it
        // is the representative "settled" look; never `op`. Only the poster frame — the
        // always-revealed canvas — changes; play() still resets()→the window start.
        // D-135 — the midpoint comes from `@cg/lottie-bridge`, which is also where the
        // Designer's manual-phase SEED reads it. One definition: if the two drifted,
        // converting a marker-less clip to manual phases would move its picture.
        // Follow Freeze uses the derived Outro-start picture; Loop/Continue keep Hold entry.
        const posterFrame =
          fw !== null
            ? (freezeTargetFrame ?? fw.holdFrame)
            : (phasesEff?.introEnd ?? lottieClipMidpoint(meta));
        const driver = new LottieDriver({
          handle,
          fr: meta.fr,
          ip: meta.ip,
          op: meta.op,
          speed: l.element.speed,
          introStart,
          introDelayMs: fw?.introDelayMs,
          introEnd,
          freezeTargetFrame,
          continuousMiddleScrub: fw !== null,
          outroStart,
          outroEnd,
          // D-135 — the SAME `hasOutro` the `cgOutro` guard and the scope's outro ledger
          // read, computed once above. The driver needs it to know that a degenerate
          // outro takes the INTRO mapping past the composition's out-point.
          hasOutro,
          idleIn,
          idleOut,
          holdBehavior: holdBehaviorEff,
          posterFrame,
          clock: options.clock,
        });
        // D-125 — paint a REPRESENTATIVE, VISIBLE static frame (`posterFrame`), NOT an END
        // frame: the editor canvas is a static design surface that never plays, and a
        // furniture clip is blank at BOTH `ip` (intro-start) and `op` (outro-end). On
        // play() the lotties reset()→`ip` and play the intro from the start, and the
        // exported/on-air stage stays blank (cg-pending) until then, so this only affects
        // the always-revealed editor canvas.
        driver.poster();
        scopeLotties.push(driver);
        lotties.push(driver);
        if (l.element.visible !== false && fw !== null) {
          noteFollowObserver(fw.window.hasOutro);
          if (holdBehaviorEff === 'idle-loop' && followsLoopBoundary(fw.window.outroStartMs)) {
            timedFollowLoops.push(driver);
          }
        }
        // `B-150` — a Lottie is a DRIVEN-FRAME renderer: hidden, it goes on computing a
        // frame per tick and pushing `goToAndStop` into a node nobody can see. No audio, so
        // no `audio` member — the silence half has nothing to act on here. `drivesHold` is
        // OPT-IN for this kind too (D-125 §D2.1).
        lookMediaPark.register({
          node: l.container,
          driver,
          parkable: l.element.drivesHold !== true,
        });
        // D-105 — mark the content root so the coordinated exit can select it.
        l.container.dataset['cgContent'] = 'lottie';
        // §D6.2 — a Lottie that OWNS an outro animates ITSELF off; guard it from the
        // blanket `fadeContentOut` / `hideContentNow` so an opacity transition doesn't
        // fight the driver's `goToAndStop`. A DEGENERATE-outro Lottie has no self-exit,
        // so it keeps the normal content fade/hide (nothing to fight).
        if (hasOutro) l.container.dataset['cgOutro'] = '1';
        // B-034 — a HIDDEN Lottie is FULLY INERT. The hard gate is applied HERE, where the
        // collections are BUILT, so no parent `holdOverrides` can resurrect it: it never
        // gates a hold, and `out()`/`stop()` never await its outro (a hidden element must
        // not stall the exit by its outro duration for something nobody can see).
        if (l.element.visible !== false) {
          // D-125 §D2.1 — `drivesHold` is read as `=== true` (OPT-IN), and NEVER as
          // `!== false`. This is the INVERSE of the ticker / clock / sequence default
          // (absent ⇒ participates): an absent flag here means the Lottie does NOT gate the
          // hold — a ticker on top drives it and the furniture holds beneath. Load-bearing
          // one-liner; do not "normalize" it to match the other content kinds.
          const drivesHold = l.element.drivesHold === true;
          if (drivesHold) holdLotties.push(driver);
          // D-125 Phase 3a — this Lottie's settle contribution now happens in the PRE-PASS
          // above (media-phases-follow-composition hoisted it: a follower's window needs the
          // aggregated result at construction time). Same gates, same `lottieTiming`.
          // D-112 — exposed UNFILTERED so a parent instance override can re-filter it.
          contentDrivers.push({
            id: l.element.id,
            drivesHold,
            whenComplete: () => driver.whenComplete(),
          });
          if (hasOutro) scopeOutroLotties.push(driver);
        }
      }

      let mediaSettle =
        lottieSettles.length > 0 ? Math.min(Math.max(...lottieSettles), outPoint) : null;

      // D-128 Phase 4 — the video lifecycle, mirroring the Lottie block above but
      // INVERTING who owns the playhead (§D3 / decision (e)): the <video> advances
      // itself and the driver keeps it in lockstep with the injected clock.
      for (const v of scope.videos) {
        const el = v.element;
        const durationMs = el.durationMs;
        // media-phases-follow-composition — resolve the phase WINDOW, mirroring the Lottie
        // block above. Video is the ms-native kind, so it consumes the comp-side core
        // (`followWindowMs`) directly — no unit adapter. Follow without a lifecycle behaves
        // as absent phases (nothing to follow).
        const followsV = followsComposition(el.phases);
        // D-176 — Follow is composition-owned. Internal/manual media marks (including old
        // `holdAt` values) are intentionally absent from this call: entrance duration maps
        // to the clip head, OUT duration maps backward from the clip end, and the remainder
        // is the optional looping middle.
        const holdBehaviorEff =
          (effPlayout.holdBehavior ?? 'freeze') === 'freeze'
            ? 'freeze'
            : elementLoopsOnHold(effPlayout, el.id)
              ? 'loop'
              : 'continue';
        // Sequence items and repeater rows have their own transition owners outside the
        // composition lifecycle cascade. Keep their existing element-outro policy.
        const followsScopeOutro = isRootSubtree && holdBehaviorEff !== 'continue';
        const vw =
          followsV && followAnchors !== null
            ? followWindowMs(followAnchors, {
                durationMs,
                outroDelayMs: followsScopeOutro ? el.phases?.outroDelayMs : undefined,
                outroDelayFrames: followsScopeOutro ? el.phases?.outroDelayFrames : undefined,
              })
            : null;
        const phasesEffV = followsV ? undefined : el.phases;
        const hasPhases = phasesEffV !== undefined;
        // Absent phases (decision (b)): the whole clip is the intro, the hold loops
        // the whole clip, and there is NO outro (outroStart = duration ⇒ degenerate).
        const introEndMs = vw !== null ? vw.holdMs : (phasesEffV?.introEnd ?? durationMs);
        const introStartMs = vw?.introStartMs;
        const introDelayMs = vw?.introDelayMs;
        const outroStartMs = vw !== null ? vw.outroStartMs : (phasesEffV?.outroStart ?? durationMs);
        const outroEndMs = vw?.outroEndMs;
        // Follow's middle is `[end of composition intro → start of composition outro]`.
        // The authored hold behaviour decides whether that derived range freezes at its
        // first frame or loops; stored media idle markers apply only outside Follow.
        const idle = phasesEffV?.idle;
        const loopStartMs =
          vw !== null ? vw.holdMs : idle ? idle.start : hasPhases ? introEndMs : 0;
        const loopEndMs =
          vw !== null ? vw.outroStartMs : idle ? idle.end : hasPhases ? outroStartMs : durationMs;
        // Composition-owned Freeze parks a Follow Video on the same derived boundary from which
        // its Outro will later continue. Manual/non-Follow Video keeps the driver's intro-end
        // default, and Loop/Continue do not consume a Freeze target.
        const freezeTargetMs =
          vw !== null && holdBehaviorEff === 'freeze' ? vw.outroStartMs : undefined;
        // B-482 — Hold start cues content. A visible Follow clip still needs
        // the composition clock through to Outro start, even without keyframes.
        // Keep the end-anchored mapping when the source has surplus footage.
        const sweepMiddle =
          isRootSubtree &&
          el.visible !== false &&
          effPlayout.mode !== 'static' &&
          marker !== undefined &&
          holdEntry < outPoint &&
          freezeTargetMs !== undefined;
        // A clip with no separate Hold start still has a visible entrance. If
        // the scene has no keyframes, the controller would otherwise count
        // that entrance as part of the wait at Outro start.
        const timedFollowEntrance =
          isRootSubtree &&
          el.visible !== false &&
          vw !== null &&
          marker === undefined &&
          effPlayout.holdSource !== 'content-driven' &&
          (effPlayout.mode === 'auto-out' || effPlayout.mode === 'loop-cycle');
        if (sweepMiddle || timedFollowEntrance) mediaSettle = outPoint;
        const playThroughMiddle =
          sweepMiddle &&
          freezeTargetMs > introEndMs &&
          Math.round((freezeTargetMs * scene.frameRate) / 1000) <= outPoint - activeRange.in;
        const hasOutro = vw !== null ? vw.hasOutro : outroStartMs < durationMs;
        // MUTABLE: `recover()` rebuilds the element in place (a terminal decode
        // error kills the NODE, not the driver) and re-points every handle member,
        // and B-137's `live()` below re-points it when a HOST reparents the node.
        let media = v.container;
        /**
         * B-137 — THE NODE THE DRIVER COMMANDS MUST BE THE NODE THE VIEWER SEES.
         *
         * A host may legitimately REPARENT a `<video>` across a rebuild rather than
         * let it reload: the Designer preview pools the live element and transplants
         * it back over the freshly built one (`preview.ts` `reconcileVideos`), so
         * that a transform-only edit never re-fetches the media. Nothing told the
         * NEW driver about that swap, so it went on commanding the node it captured
         * at build time — by then detached, and never given a `src` (the host's src
         * walk uses `document.querySelectorAll`, which cannot see a detached node).
         * Meanwhile the node actually on screen was the one the OUTGOING driver
         * paused during teardown, and no code path ever played it again. That is
         * the whole of B-137: a frozen picture with a healthy driver behind it,
         * commanding an orphan.
         *
         * Re-resolving by `data-cg-element-id` fixes it at the binding rather than
         * at the host, so it is HOST-AGNOSTIC — any future harness that reparents
         * nodes is covered without knowing this driver exists.
         *
         * `isConnected === false` is the trigger, and it is precise: it is true
         * ONLY when this node has left the document, which is exactly the swap.
         * A node that is merely moved WITHIN the document stays connected and is
         * never re-resolved, so the normal path costs one boolean read. The scan
         * (rather than a selector) avoids escaping an arbitrary author-supplied id
         * — and a scene's video count is small, on a path taken only after a swap.
         *
         * This is the same re-pointing `recover()` already performs on a different
         * trigger (a terminal decode error), deliberately reusing that precedent
         * instead of inventing a second mechanism.
         */
        const live = (): HTMLVideoElement => {
          if (media.isConnected) return media;
          const nodes = media.ownerDocument.querySelectorAll<HTMLVideoElement>(
            'video[data-cg-element-id]',
          );
          for (const node of nodes) {
            if (node.dataset['cgElementId'] === el.id) {
              media = node;
              return media;
            }
          }
          // No replacement in the document — keep the last known node. The driver
          // then commands a detached element harmlessly, exactly as before.
          return media;
        };
        /**
         * B-137 — `play()` REJECTIONS ARE REPORTED, ONCE PER ELEMENT.
         *
         * Every rejection here was swallowed blind, which is why a video commanding
         * an orphan looked like nothing at all for weeks: no console line, no
         * evidence, a frozen picture and a driver reporting success. The silence was
         * load-bearing to the bug's invisibility, so the logging is part of the fix.
         *
         * ONCE per element, latched — this sits on a path that can be re-entered every
         * tick, and a per-frame log would be its own defect. Rejections remain
         * NON-FATAL (a src-less node during export wiring, an autoplay refusal, jsdom
         * with no media stack): the driver carries on exactly as it did.
         */
        let playFailureReported = false;
        const reportPlayFailure = (reason: unknown): void => {
          if (playFailureReported) return;
          playFailureReported = true;
          console.warn(`[cg] video "${el.id}": play() was rejected`, reason);
        };
        const handle: VideoHandle = {
          play: () => {
            const node = live();
            try {
              const p = node.play();
              if (p !== undefined && typeof p.catch === 'function') {
                void p.catch((reason: unknown) => {
                  reportPlayFailure(reason);
                });
              }
            } catch (reason) {
              reportPlayFailure(reason);
            }
          },
          pause: () => live().pause(),
          seek: (sec) => {
            live().currentTime = sec;
          },
          currentTime: () => live().currentTime,
          // D-128 sync fix — a corrective seek must never stack on one still settling
          // (`media.seeking`): that seek-storm wedged the decoder and painted half-decoded
          // frames. jsdom has no real seek, so `seeking` is simply false there.
          seeking: () => live().seeking,
          // D-128 seek-fragility recovery — `media.error` is TERMINAL: no seek or
          // play on the dead node ever paints again (the pause/resume freeze the
          // owner hit on a pre-alignment asset). jsdom has no MediaError: null ⇒ alive.
          dead: () => {
            const node = live();
            return node.error !== null && node.error !== undefined;
          },
          // Rebuild the element IN PLACE: fresh node, same attributes (src, class,
          // style, playsinline, preload, every data-* — so the Designer preview's
          // video pool re-adopts it by `data-cg-element-id`), positioned where the
          // dead one stood. EXPLICITLY DISTINGUISHED from the Phase-3
          // no-remount-on-drag guard: a transform change never sets `media.error`,
          // so recovery can only fire on a genuinely dead decoder — never on a drag.
          recover: () => {
            // Rebuild the node that is ON SCREEN — recovering an orphan would
            // replace a node nobody can see and leave the frozen one in place.
            const old = live();
            const wasPlaying = !old.paused && !old.ended;
            const at = Number.isFinite(old.currentTime) ? old.currentTime : 0;
            const fresh = old.ownerDocument.createElement('video');
            for (const name of old.getAttributeNames()) {
              const val = old.getAttribute(name);
              if (val !== null) fresh.setAttribute(name, val);
            }
            // `muted` is a PROPERTY in the builder (no attribute) — carry it, plus
            // the inline transform/geometry the attribute walk already copied via
            // `style`. An unmuted rebuilt element would be blocked from autoplay.
            fresh.muted = true;
            old.replaceWith(fresh);
            media = fresh;
            try {
              fresh.currentTime = at;
            } catch {
              /* not loaded yet — the pending seek applies once metadata lands */
            }
            if (wasPlaying) handle.play();
          },
        };
        const driver = new VideoDriver({
          handle,
          durationMs,
          introStartMs,
          introDelayMs,
          introEndMs: playThroughMiddle ? freezeTargetMs : introEndMs,
          freezeTargetMs,
          outroStartMs,
          outroEndMs,
          outroDelayMs: vw?.outroDelayMs,
          outroFirstFrameOffsetMs: vw?.outroFirstFrameOffsetMs,
          loopStartMs,
          loopEndMs,
          holdBehavior: holdBehaviorEff,
          clock: options.clock,
        });
        scopeVideos.push(driver);
        videos.push(driver);
        const followsOutro = vw !== null && hasOutro && followsScopeOutro;
        if (
          el.visible !== false &&
          vw !== null &&
          holdBehaviorEff === 'loop' &&
          followsLoopBoundary(vw.outroStartMs)
        ) {
          timedFollowLoops.push(driver);
        }
        if (el.visible !== false && vw !== null && !followsOutro) {
          noteFollowObserver(vw.hasOutro);
        }
        /*
          `B-150` — the video joins the look park. The ONE kind with sound, so it is the one
          that passes an `audio` element; `media` is both the node whose look membership is
          asked and the thing to silence, which is what makes the two answers impossible to
          split. Registered UNCONDITIONALLY, including a `visible: false` video: a member
          outside every look instance is never parked, so this costs an authored-hidden
          element nothing, while one hidden INSIDE a hidden look is parked correctly.
        */
        lookMediaPark.register({
          // `B-217` — through `live()`, not the build-time node: the Designer preview
          // transplants a pooled `<video>` over this one on every rebuild, and a member
          // registered by the detached node is never inside any look root again.
          node: () => live(),
          driver,
          // OPT-IN, matching the hold arrays below. A video that gates the hold is silenced
          // but never paused — a paused driver never completes (see `look-media.ts`).
          parkable: el.drivesHold !== true,
          audio: () => live(),
        });
        // media-phases-follow-composition — the at-rest poster shows the effective held picture.
        // Freeze uses the derived Outro-start boundary; Loop/Continue use the derived Hold entry.
        // This is presentation only: Play still starts Intro from the composition-derived start.
        if (vw !== null) {
          media.dataset['cgPosterMs'] = String(
            Math.round(holdBehaviorEff === 'freeze' ? vw.outroStartMs : vw.holdMs),
          );
        }
        // D-105 — content root so the coordinated exit can select it (data-cg-content='video').
        media.dataset['cgContent'] = 'video';
        // §D6.2 — a video that OWNS an outro animates itself off; guard it from the
        // blanket fade/hide (design.md decision (d)). A no-outro video keeps the
        // normal content fade — nothing to fight.
        if (hasOutro) media.dataset['cgOutro'] = '1';
        // B-034 — a HIDDEN video is FULLY INERT (never gates a hold, never awaited on exit).
        if (el.visible !== false) {
          // D-128 (c) — `drivesHold` is OPT-IN (`=== true`), the INVERSE of ticker/clock/
          // sequence: absent ⇒ the video does NOT drive the hold; a ticker on top drives it
          // and the video holds beneath. Do not normalize to the opt-out kinds.
          const drivesHold = el.drivesHold === true;
          if (drivesHold) holdVideos.push(driver);
          contentDrivers.push({
            id: el.id,
            drivesHold,
            whenComplete: () => driver.whenComplete(),
          });
          if (followsOutro) {
            scopeFollowVideoOutros.push({
              driver,
              startFrame: outPoint + vw.outroDelayFrames,
              delayed: vw.outroDelayMs > 0,
            });
          } else if (hasOutro) {
            scopeOutroLotties.push(driver);
          }
        }
      }

      /*
        🔴 `D-165` — THE SOUNDS. Each plays ONCE per occurrence and never gates a hold, so it joins
        no hold array and no `contentDrivers` list. An EXIT sound joins the element-outro list so the
        exit starts it; its `playOutro()` resolves at once, so a sound never holds the exit
        (`audio-driver.ts`). Every sound joins the look park: one inside a hidden look is silenced
        (its `silence` gain) and paused — it gates nothing, so it is always parkable.
      */
      for (const a of scope.audios) {
        const el = a.element;
        // B-034 — a HIDDEN element is fully inert: a hidden sound never plays.
        if (el.visible === false) continue;
        let playRejectionReported = false;
        const { handle, silence, audition } = createAudioHandle(
          a.node,
          {
            gain: 10 ** ((el.normalisationGainDb ?? 0) / 20) * gainOfDb(el.volumeDb),
            fadeInMs: el.fadeInMs ?? 0,
            fadeOutMs: el.fadeOutMs ?? 0,
            durationMs: el.durationMs,
          },
          (reason) => {
            // Once per element, as a video reports its own (B-137): a silent failure to play is
            // the one that is otherwise invisible.
            if (playRejectionReported) return;
            playRejectionReported = true;
            console.warn(`[cg] audio "${el.id}": play() was rejected`, reason);
          },
        );
        const driver = new AudioDriver({ handle, start: el.start, clock: options.clock });
        scopeAudios.push(driver);
        audios.push(driver);
        lookMediaPark.register({ node: a.node, driver, parkable: true, audio: silence });
        if (el.start.at === 'exit') scopeOutroLotties.push(driver);
        // DELTA-RUN-NEXT-VERSION-01-G — where this sound sits on THIS scope's timeline, for the
        // Designer's timeline Play: the entrance at the active range's first frame, the exit at
        // the out point, a time `ms` after the entrance.
        const startFrame =
          el.start.at === 'exit'
            ? outPoint
            : el.start.at === 'time'
              ? activeRange.in + Math.round((el.start.ms * scene.frameRate) / 1000)
              : activeRange.in;
        soundAuditions.push({ audition, startFrame, durationMs: el.durationMs, active: false });
      }

      // D-028/D-027/D-029 — this scope's OWN content completion from its CONTENT
      // SOURCES that DRIVE the hold. D-107 — only content with `drivesHold !== false`
      // (absent ⇒ participates) gates the hold, so a permanent/looping/decorative
      // element no longer keeps the graphic on-air forever; the `hold*` arrays were
      // collected above as each driver was built (countdowns also filtered by kind —
      // wall/countup never complete and are never content sources). An infinite
      // SELECTED ticker/sequence still never resolves (holds until stop()). No
      // HOLD-DRIVING sources ⇒ null — including the case where every content element
      // is EXCLUDED (a zero-length hold, consistent with the no-content case).
      // Reset + start THIS scope's own drivers (a fresh crawl / count / run from
      // item 1 per open/close cycle). D-104 — a coordinator also calls this for
      // its non-coordinator nested descendants, so nested content begins at the
      // PARENT's hold entry.
      const startOwnContent = (): void => {
        for (const t of scopeTickers) {
          t.reset();
          t.start();
        }
        for (const c of scopeClocks) {
          c.reset();
          c.start();
        }
        for (const s of staticUpcomingPrograms) s.setAdvance('manual');
        for (const s of scopeSequences) {
          s.reset();
          s.start();
        }
        // `B-150` — CONTENT-START CALLER 1 of 3. This just started every time-driven driver
        // in the scope regardless of which look it sits in, so the park has to be re-asserted
        // or a hidden look's crawl would run from here to the end of the graphic.
        lookMediaPark.reassert();
      };
      const ownContentWait = (): Promise<void> | null => {
        const upcomingHolds = holdUpcomingPrograms.filter(
          (driver) => driver.hasContent?.() === true,
        );
        return holdTickers.length > 0 ||
          holdCountdowns.length > 0 ||
          holdSequences.length > 0 ||
          upcomingHolds.length > 0 ||
          holdLotties.length > 0 ||
          holdVideos.length > 0
          ? Promise.all([
              ...holdTickers.map((t) => t.whenComplete()),
              ...holdCountdowns.map((c) => c.whenComplete()),
              ...holdSequences.map((s) => s.whenComplete()),
              ...upcomingHolds.map((s) => s.whenComplete()),
              // D-125 §D6.3 — only OPTED-IN (`drivesHold === true`) Lotties are in this
              // array: a freeze Lottie completes at `introEnd`, an idle-loop one never does.
              ...holdLotties.map((l) => l.whenComplete()),
              // D-128 — an opted-in `freeze` video completes at the hold point; a `loop`
              // video never does (an infinite hold-driver, like an idle-loop Lottie).
              ...holdVideos.map((v) => v.whenComplete()),
            ]).then(() => undefined)
          : null;
      };
      const stopScopeContent = (): void => {
        for (const t of scopeTickers) t.stop();
        for (const c of scopeClocks) c.stop();
        for (const s of scopeSequences) s.stop();
        // D-125 §D6.4.5 — halt the Lottie rAF on settle, so no driver is left ticking after
        // the background settles CLEARED. The element outro already ran — EVERY exit path
        // awaits it before its background leg (out()/stop() via the registry, auto-exit via
        // §D6.2b's beforeOutro gate) — so this only stops an idle-loop / a driver whose
        // outro was superseded.
        for (const l of scopeLotties) l.stop();
        // D-128 — halt the video rAF on settle (mirror the Lottie halt): a loop hold or
        // a superseded outro must not keep ticking after the background settles CLEARED.
        for (const v of scopeVideos) v.stop();
        // `D-165` — entrance and timed sounds stop here; an exit sound plays on to its end.
        for (const a of scopeAudios) a.stop();
      };
      // B-031 — resolves when THIS scope settles (after its outro), so a content-driven
      // parent can hold until a nested content-driven (coordinator) child has played out.
      // B-033 — re-mintable per run: a REPLAY must re-arm this (via `resetSettled`, before the
      // controller cascade) so the parent — which captures `whenSettled()` FRESH at each hold
      // entry — waits on a PENDING settle again instead of the one already resolved last play.
      let resolveSettled: () => void = () => undefined;
      let settled = new Promise<void>((res) => {
        resolveSettled = res;
      });
      const resetSettled = (): void => {
        settled = new Promise<void>((res) => {
          resolveSettled = res;
        });
      };
      const isGlobalRoot = isSubtreeRoot && isRootSubtree;
      // D-104 — a "coordinator" is a content-driven (non-manual) scope: its hold lasts
      // until its OWN content PLUS its nested descendants' content completes. B-031 — a
      // content-driven nested comp is ALSO coordinated (the parent waits on its
      // self-settle), so it drives the parent's hold; a non-coordinator nested comp's
      // content is started + awaited by this coordinator. An EXPLICIT boot `contentHold`
      // still wins for the ROOT.
      const isCoordinator =
        effPlayout.mode !== 'manual' && effPlayout.holdSource === 'content-driven';
      // D-104 follow-up — a scope DRIVES content (starts its OWN + its non-coordinator
      // nested descendants' content, at its hold entry) when it is a subtree root (no
      // content-driving ancestor) OR a coordinator. Every other scope is driven by an
      // ancestor and must NOT self-start — self-starting decoupled nested content from
      // the parent's intro (it began at the nested instance's own hold entry, or at play).
      const drivesContent = isCoordinator || !hasContentDrivingAncestor;
      // Build the nested composition-instance children FIRST (they don't depend on
      // this scope's controller), so the content closures below can close over them
      // without a forward reference. Each child's path appends its instance name to
      // the parent's dotted path (root = ''): '' → 'home' → 'home.inner' — the key
      // `effectivePlayoutFor`/`scopeOverrides` use to target one scope's timing.
      // D-104 follow-up — every child has a content-driving ancestor (this scope drives
      // it, or this scope is itself driven and `startContentTree` recurses through it),
      // so a nested non-coordinator never self-starts: its content begins at the nearest
      // driving ancestor's hold entry.
      const instanceChildren = scope.children.map((c) => {
        const child = wireScope(
          c.scope,
          path === '' ? c.name : `${path}.${c.name}`,
          false,
          drivesContent || hasContentDrivingAncestor,
          parentPaints || c.keyframeLayer !== undefined,
        );
        // D-112 — attach this instance's per-instance overrides so the PARENT's aggregation
        // (`nestedContentWait`) re-filters THIS child's content without touching the shared child.
        child.holdOverrides = c.holdOverrides;
        // B-034 — a HIDDEN instance's whole subtree is inert for the parent's hold (mirrors render's
        // display:none): the aggregation/start below skip it, so a visible driver inside it can't hold.
        child.visible = c.visible !== false;
        return child;
      });
      // D-104 follow-up — `activeRange` / `outPoint` / `holdEntry` are computed ONCE, above
      // the media driver loops (media-phases-follow-composition hoisted them: a follower's
      // window derives from these anchors at driver construction). The wiring below reads
      // those same consts — a second computation here is exactly the two-reads trap
      // golden rule 7 exists to prevent.
      // D-104 follow-up (content-start VISIBILITY) — a content host must show its static
      // initial content (a clock's frozen time, a sequence's item 1, a ticker's band) only
      // FROM the content-start frame, matching the ticker's empty-until-crawl behaviour;
      // before then the clock/sequence HOST showed frozen content (only the driver's run was
      // gated). Collect this scope's content hosts so a per-FRAME gate can HIDE each until the
      // playhead reaches `holdEntry` (the marker or its heuristic), then reveal + (the driver)
      // start it. A per-frame gate (NOT a one-shot at `start()`) so it holds under seek / loop;
      // `natural` is the BUILT display (already `none` for a #197-hidden element), so the gate
      // composes with the visible flag AND with B-029 lifespan (revealed only while in range).
      const contentGates: {
        node: HTMLElement;
        lifespan: FrameRange | undefined;
        natural: string;
      }[] = [];
      const collectContentHost = (element: {
        id: string;
        lifespan?: FrameRange | undefined;
      }): void => {
        // 🔴 `B-099` — THIS SCOPE's map, never the root's. A nested composition registers its
        // elements in its own `scope.elementMap`; read through `built.elementMap` (the ROOT's
        // alias) every nested host missed, the gate list stayed empty, and a nested clock or
        // sequence showed its frozen content from frame 0 — PROBED: `flex` at frame ~30 under a
        // marker at 60. The same root-map lookup `B-089` removed from the lifespan gates, ten
        // lines below; for the root scope the two maps are one, so nothing changes there.
        const node = scope.elementMap.get(element.id);
        if (node !== undefined) {
          contentGates.push({ node, lifespan: element.lifespan, natural: node.style.display });
        }
      };
      for (const t of scope.tickers) collectContentHost(t.element);
      for (const c of scope.clocks) collectContentHost(c.element);
      for (const sq of scope.sequences) collectContentHost(sq.element);
      for (const { element } of scope.upcomingPrograms) {
        if (upcomingProgramsUsesContentVisibility(element)) collectContentHost(element);
      }
      // Content starts on its existing lifecycle. Its trim follows the painted frame.
      let visualFrame = activeRange.in;
      let lifecycleFrame = activeRange.in;
      const applyContentGateAtFrame = (frame: number): void => {
        const started = frame >= holdEntry;
        const trimFrame = parentPaints ? visualFrame : frame;
        for (const g of contentGates) {
          const inLifespan =
            g.lifespan === undefined || (trimFrame >= g.lifespan.in && trimFrame <= g.lifespan.out);
          g.node.style.display = started && inLifespan ? g.natural : 'none';
        }
      };
      // B-089 — this scope's OWN trims, applied along ITS OWN timeline. The gate list is
      // populated at BUILD time, but each entry's `naturalDisplay` is snapshotted only after
      // the whole scene builds — hence the lazy read here, at call time.
      const applyScopeLifespanGatesAtFrame = (frame: number): void => {
        for (const gate of scope.lifespanGates) {
          const inside = frame >= gate.lifespan.in && frame <= gate.lifespan.out;
          gate.node.style.display = inside ? gate.naturalDisplay : 'none';
        }
      };
      /**
       * Re-arm and start THIS scope's own Lotties, videos and sounds: a loop-cycle boundary
       * (`onCycleRestart`) and a countdown step's SHOW of this instance (`-F`) both run it, so the
       * media of an instance enters with it however it entered.
       */
      const restartOwnMedia = (): void => {
        for (const l of scopeLotties) {
          l.reset();
          l.start();
        }
        // D-128 — this scope's OWN videos re-arm too (reset re-mints whenComplete + parks at intro
        // start; start replays it).
        for (const v of scopeVideos) {
          v.reset();
          v.start();
        }
        // `D-165` — a new occurrence: its entrance sound plays again, once.
        for (const a of scopeAudios) {
          a.reset();
          a.start();
        }
      };
      // D-032 — compile one visual sampler for each linked subtree. No keyframe data is
      // rewritten. Child controllers still schedule their own cues, media and content, but
      // only the parent writes the linked keyframes and trims, including during Hold/Outro.
      const visualEntries: FrameEntry[] = [...scope.animated];
      scope.children.forEach((child, i) => {
        const paint = instanceChildren[i]?.paintFromParent;
        if (paint) visualEntries.push(linkedEntry(scope, child, paint));
      });
      const paintFromParent =
        parentPaints && (visualEntries.length > 0 || scope.lifespanGates.length > 0)
          ? (frame: number): void => {
              visualFrame = frame;
              paintEntries(visualEntries, frame);
              applyScopeLifespanGatesAtFrame(frame);
              applyContentGateAtFrame(lifecycleFrame);
            }
          : null;
      // Preserve the child's existing lifecycle timing, including its static leg collapse.
      const animated = parentPaints ? scope.animated : visualEntries;
      const holdLoopAnimated = animated.filter((entry) => elementLoopsOnHold(effPlayout, entry.id));
      const holdLoopGates = scope.lifespanGates.filter((gate) =>
        elementLoopsOnHold(effPlayout, gate.elementId),
      );
      const holdTailAnimated =
        (effPlayout.holdBehavior ?? 'freeze') === 'loop'
          ? animated.filter((entry) => !elementLoopsOnHold(effPlayout, entry.id))
          : [];
      const holdTailGates =
        (effPlayout.holdBehavior ?? 'freeze') === 'loop'
          ? scope.lifespanGates.filter((gate) => !elementLoopsOnHold(effPlayout, gate.elementId))
          : [];
      const outroAnimated =
        (effPlayout.holdBehavior ?? 'freeze') === 'loop' ? holdLoopAnimated : animated;
      const outroGates =
        (effPlayout.holdBehavior ?? 'freeze') === 'loop' ? holdLoopGates : scope.lifespanGates;
      const holdLoopHasMedia =
        scope.lotties.some(
          (entry) =>
            entry.element.visible !== false &&
            options.lottieAssets?.[entry.element.assetId] !== undefined &&
            elementLoopsOnHold(effPlayout, entry.element.id),
        ) ||
        scope.videos.some(
          (entry) =>
            entry.element.visible !== false && elementLoopsOnHold(effPlayout, entry.element.id),
        );
      const holdLoopEnabled =
        effPlayout.holdBehavior === 'loop' &&
        (holdLoopAnimated.length > 0 || holdLoopGates.length > 0 || holdLoopHasMedia);
      const applyAnimatedAtFrame = (entries: readonly FrameEntry[], frame: number): void => {
        paintEntries(entries, frame);
        if (!isGlobalRoot || entries.length === 0 || options.onRootElementFrames === undefined) {
          return;
        }
        try {
          options.onRootElementFrames(entries.map((entry) => ({ elementId: entry.id, frame })));
        } catch {
          // Observation is non-authoritative and must stay inert on air.
        }
      };
      // B-490 — a manual Hold marker or a timed Auto-out gives the still
      // picture a duration. Keep empty roots, nested scopes and coordinated
      // content on their existing clocks.
      const nativeStill = (el: { type: string }): boolean =>
        ['shape', 'path', 'image', 'text'].includes(el.type);
      const timedStill =
        effPlayout.mode === 'auto-out' &&
        scope.source.lifecycle !== undefined &&
        // Existing D-020 stills with just mode + holdMs start their timer on Play.
        // Designer writes the Hold settings explicitly when authoring timed Freeze.
        (scope.source.playout?.holdBehavior === 'freeze' ||
          scope.source.playout?.holdSource === 'timed') &&
        scene.layers.every((layer) => layer.children.every(nativeStill));
      const markedFreeze =
        isGlobalRoot &&
        (marker !== undefined || timedStill) &&
        !isCoordinator &&
        effPlayout.mode !== 'static' &&
        (effPlayout.holdBehavior ?? 'freeze') === 'freeze' &&
        scene.layers.some(
          (layer) =>
            layer.visible !== false &&
            layer.children.some(
              (el) =>
                el.visible !== false &&
                (nativeStill(el) || el.type === 'container' || el.type === 'composition'),
            ),
        );
      const controller = new PlayoutController({
        frameRate: scene.frameRate,
        active: activeRange,
        lifecycle: scope.source.lifecycle,
        holdEntryFrame: holdEntry,
        playout: effPlayout,
        hasAnimation: animated.length > 0,
        // An element-owned exit already consumes the interval. Check the same
        // owners as beforeOutro, including those in visible nested instances.
        preserveMarkedFreeze: () => markedFreeze && collectSubtreeOutros(node).length === 0,
        // B-088 + B-089 — a `lifespan` gate boundary crossing this leg means the leg cannot
        // collapse to a single end-frame paint. B-088 wired this for the ROOT scope only,
        // because gates were collected against the root `elementMap` and a nested scope had
        // none to cross. B-089 gives every scope its own gates, so the reason applies to
        // EVERY scope — verified empirically, not assumed: with per-scope gates but a
        // root-only predicate, a nested element trimmed to [33,60] in a keyframe-less comp
        // never appeared (the one collapsed paint at the out-point sits outside the trim),
        // and one trimmed to [33,90] was visible from frame zero (that paint sits inside it)
        // — B-088's two failure modes exactly, one scope down. Each scope asks only about
        // its OWN trims, so a scope with no trims still collapses.
        //
        // D-125 Phase 3a — a LOTTIE-derived settle is the second reason a leg cannot
        // collapse, and it applies to EVERY scope (a nested comp has its own `lotties`), not
        // just the root. With no keyframes `hasAnimation` is false, so the entrance leg
        // `[active.in → settle]` collapsed to a single `applyFrame(settle)` and fired
        // `onContentStart` at PLAY — content appeared instantly while the furniture was still
        // animating on, making the derived settle inert. Sweeping the leg makes it consume its
        // real duration (`(settle − active.in) / frameRate` seconds — by construction the
        // Lottie's intro duration), so content starts exactly when the furniture settles.
        // B-482 — a visible Follow Video also consumes the leg from Hold start to
        // Outro start, even in a scene with no native animation or lifespan gates.
        needsFrameSweep: buildNeedsFrameSweep(
          scope.lifespanGates.length > 0
            ? (inF: number, outF: number): boolean =>
                lifespanGateChangesInRange(scope.lifespanGates, inF, outF)
            : undefined,
          mediaSettle,
        ),
        applyFrame: (frame: number): void => {
          if (parentPaints) {
            lifecycleFrame = frame;
            applyContentGateAtFrame(frame);
            return;
          }
          applyAnimatedAtFrame(animated, frame);
          // B-029 + B-089 — honor per-element lifespan during PLAYBACK, not only the
          // scrubber, so a start-trimmed (lifespan.in > 0) element appears at its in-point +
          // plays instead of staying hidden / being dropped. Each scope gates its OWN
          // elements at its OWN frame: a nested comp's trims are authored in that comp's
          // frame space, and its controller is the one running that timeline.
          applyScopeLifespanGatesAtFrame(frame);
          // D-104 follow-up — hide this scope's content hosts (clock / sequence / ticker)
          // until its content-start frame, so a clock/sequence no longer shows frozen content
          // during the intro. After the lifespan gate so it is the final word for content.
          applyContentGateAtFrame(frame);
        },
        // D-187 — a Middle wrap updates only checked elements. Unchecked elements retain the
        // Out-point picture already painted by Intro; content-driver clocks are never restarted.
        holdLoopEnabled,
        onTimedLoopStart: (passes) => {
          for (const media of timedFollowLoops) media.limitLoopPasses(passes);
        },
        holdFrameDependent: holdLoopAnimated.length > 0 || holdLoopGates.length > 0,
        applyHoldFrame: (frame: number): void => {
          if (parentPaints) return;
          applyAnimatedAtFrame(holdLoopAnimated, frame);
          for (const gate of holdLoopGates) {
            const inside = frame >= gate.lifespan.in && frame <= gate.lifespan.out;
            gate.node.style.display = inside ? gate.naturalDisplay : 'none';
          }
        },
        // D-187 — unchecked native elements advance on a once-only local clock. They are never
        // painted by the wrapping Middle cursor and therefore cannot jump backwards at a seam.
        holdTailEnabled: holdTailAnimated.length > 0 || holdTailGates.length > 0,
        applyHoldTailFrame: (frame: number): void => {
          if (parentPaints) return;
          applyAnimatedAtFrame(holdTailAnimated, frame);
          for (const gate of holdTailGates) {
            const inside = frame >= gate.lifespan.in && frame <= gate.lifespan.out;
            gate.node.style.display = inside ? gate.naturalDisplay : 'none';
          }
        },
        // Once Hold ends, only the repeat participants follow the composition Outro. Unchecked
        // elements have already entered their independent tail and must not replay it.
        outroFrameDependent: outroAnimated.length > 0 || outroGates.length > 0,
        applyOutroFrame: (frame: number): void => {
          if (parentPaints) return;
          applyAnimatedAtFrame(outroAnimated, frame);
          for (const gate of outroGates) {
            const inside = frame >= gate.lifespan.in && frame <= gate.lifespan.out;
            gate.node.style.display = inside ? gate.naturalDisplay : 'none';
          }
        },
        // D-182/B-376 — root playhead telemetry is separate from `applyFrame`. An active
        // content-driven hold loop reports its authored Middle cursor even when time-driven media
        // is the only moving picture and composition paint stays collapsed. Only the global root
        // reports; independently advancing nested controllers stay local.
        ...(isGlobalRoot && options.onRootFrame !== undefined
          ? {
              observeFrame: (frame: number): void => {
                try {
                  options.onRootFrame?.(frame);
                } catch {
                  // Observation is non-authoritative and must stay inert on air.
                }
              },
              ...(followObserverHasOutro ? { observeOutroGate: true } : {}),
            }
          : {}),
        onExitStart: isGlobalRoot ? rootOnExitStart : noop,
        /*
          🔴 `SELF-STOP-24` — THE GLOBAL ROOT ONLY.

          A nested composition instance completing its own lifecycle is not the template
          finishing: its parent is still on air, and the existing cascade already takes every
          nested scope off with the root when the root does end. Wiring this per scope would
          report a run as over while its graphic was still on screen.
        */
        ...(isGlobalRoot
          ? {
              onSelfEnd: (): void => {
                bus.emit('self-end', { ...(takeToken !== undefined && { take: takeToken }) });
              },
            }
          : {}),
        onSettle: isGlobalRoot
          ? (): void => {
              onRootSettled();
            }
          : (): void => {
              stopScopeContent();
              for (const repeater of scopeRepeaters) repeater.endSchedule();
              resolveSettled(); // B-031 — let a content-driven parent's wait resolve
            },
        // The content closures aggregate THIS scope's own content with its nested
        // descendants' via the module helpers: a non-coordinator child's content is
        // started + awaited here; a content-driven (coordinator) child self-settles and
        // the parent waits on that (B-031). `waitForContent` supplies a content-driven
        // hold's completion (at the hold entry); `onContentStart` starts the content at
        // the entrance-settle frame (the moment the intro completes).
        waitForContent: isCoordinator
          ? (): Promise<void> | null => {
              if (isGlobalRoot && options.contentHold !== undefined) return options.contentHold();
              return aggregateContentWait(ownContentWait(), instanceChildren);
            }
          : undefined,
        emptyContentUsesTimedHold: (): boolean =>
          (!isGlobalRoot || options.contentHold === undefined) && !hasHoldDrivers(),
        onContentStart: drivesContent
          ? (): void => {
              startOwnContent();
              for (const child of instanceChildren) {
                // B-034 — skip a HIDDEN instance's subtree (inert; never starts, never gates the hold).
                if (child.visible && !child.isCoordinator) startContentTree(child);
              }
            }
          : undefined,
        // D-125 §D6.2b — the AUTO-exit seam (closes tasks 7.6): every path into
        // `startOutro()` plays this scope SUBTREE's element outros through the one-shot
        // ledger before its background leg. `node` is declared a few lines below —
        // safe: this closure runs only when an exit begins, long after wiring, and the
        // late BINDING is deliberate (the Phase-3a lifespan lesson — never capture a
        // to-be-initialised value eagerly), so the walk sees stamped repeater rows and
        // each instance's CURRENT visibility at exit time (B-034: hidden subtrees are
        // skipped by the walk; hidden leaves never entered `outroLotties`).
        beforeOutro: (finalExit: boolean): Promise<void> | null => {
          if (finalExit) {
            if (isGlobalRoot) endRepeaterSchedules();
            else for (const repeater of scopeRepeaters) repeater.endSchedule();
          }
          // B-034 — a scope under a HIDDEN ancestor is fully inert: its cascaded exit
          // must not play (or await) outros for a subtree nobody can see. Checked at
          // exit time from the root, because this node cannot see its own ancestors.
          if (!isEffectivelyVisible(node)) return null;
          // A FINAL exit takes the whole visible subtree off air, so it plays the
          // subtree's outros; a NON-final loop-cycle boundary exits only THIS scope's
          // furniture — a descendant scope's controller holds independently across the
          // parent's cycles, so its Lottie must persist (own-scope reach, symmetric
          // with onCycleRestart's own-scope re-arm below).
          return playElementOutrosOnce(finalExit ? collectSubtreeOutros(node) : scopeOutroLotties);
        },
        duringOutro: (finalExit) => prepareFollowVideoOutros(node, finalExit),
        onCycleRestart: (): void => {
          // D-125 §D6.2b — loop-cycle boundary: the ledger forgets THIS scope's OWN
          // drivers (the next cycle's exit owns a fresh outro — exactly once per
          // cycle) and this scope's OWN Lotties re-arm: reset() re-paints `ip` and
          // RE-MINTS `whenComplete` (B-033 — a stale resolved completion would close
          // the next content-driven hold instantly), start() replays the intro
          // alongside the background IN. Deliberately OWN-SCOPE, matching the
          // non-final gate's reach above: descendants were not exited at the
          // boundary, so there is nothing of theirs to re-arm.
          for (const d of scopeOutroLotties) outroLedger.delete(d);
          for (const { driver } of scopeFollowVideoOutros) outroLedger.delete(driver);
          restartOwnMedia();
          // `B-150` — CONTENT-START CALLER 2 of 3: a loop-cycle boundary re-arms this scope's
          // own media, which un-pauses whatever the park had frozen.
          lookMediaPark.reassert();
        },
        clock: options.clock,
      });
      controllers.push(controller);
      // `children` (the cascade tree) starts as the instance children and also
      // receives stamped repeater rows below; `instanceChildren` stays rows-free
      // for D-104 content aggregation.
      const node: ScopeNode = {
        paintFromParent,
        controller,
        children: [...instanceChildren],
        isCoordinator,
        hasHoldDrivers,
        startOwnContent,
        ownContentWait,
        contentDrivers,
        instanceChildren,
        // D-125 §D7 — already B-034-gated at build (hidden Lotties never enter this list).
        outroLotties: scopeOutroLotties,
        followVideoOutros: scopeFollowVideoOutros,
        whenSettled: () => settled,
        resetSettled,
        // B-034 — default visible; the parent overrides each child from its FieldScopeChild (below),
        // like `holdOverrides`. The root scope has no instancing parent, so it stays visible.
        visible: true,
        restartOwnMedia,
      };
      nodeByScope.set(scope, node);
      // DELTA-RUN-NEXT-VERSION-01-F — register the instances a countdown step may cue, at rest in
      // their AUTHORED state, so one that starts hidden is hidden before any Take. An instance
      // hidden with the eye (`visible: false`) stays inert (B-034): no step shows it.
      scope.children.forEach((c, i) => {
        const child = instanceChildren[i];
        if (child === undefined || c.elementId === undefined || c.node === undefined) return;
        if (c.visible === false || !cuedInstanceIds.has(c.elementId)) return;
        const cue: InstanceCue = {
          node: child,
          el: c.node,
          authoredIn: c.startsHidden !== true,
          state: 'in',
          token: 0,
        };
        cues.set(child, cue);
        subtreeCues.push(child);
        setCueAtRest(cue, cue.authoredIn);
      });

      // D-030 — repeater drivers (after the node exists: stamped rows attach
      // under it so the cascade reaches them like authored children). Each
      // stamp wires a fresh ROW subtree through wireScopeSubtree — real
      // per-scope semantics by reuse — and teardown is symmetric. Row scopes
      // are NOT in scope.children, so they never join the D-025 namespace
      // aggregation; the single bound list field is the data surface.
      for (const entry of scope.repeaters) {
        const comp = scene.compositions?.find((c) => c.id === entry.element.compositionId);
        const schedule = entry.element.schedule;
        const targetPrecision =
          comp && schedule
            ? countdownTargetForField(comp, schedule.targetFieldId)?.precision
            : undefined;
        const stampRows = (items: ListItem[], firstIndex = 0): RepeaterRowHandle[] => {
          const rows = buildRepeaterRows(
            scene,
            entry.element,
            entry.host,
            items.length,
            { depth: entry.depth, visited: entry.visited },
            doc,
            mode,
            paintEditorBackdrop,
            showUpcomingProgramsSampleItems,
            firstIndex,
          );
          return rows.map((row, i) => {
            // 🔴 D-064 — a row is stamped at every bound-list change, after the page-wide
            // `applyAssetUrls` walk at build: its images get their `src` here or never.
            applyAssetUrls(row.cell, options.assetUrls);
            // D-102 Phase 2 — a repeater row is a STAMPED subtree: every row is built from the SAME
            // child-composition layers, so its ticker/sequence/countdown carries the SAME authored
            // element id, and its synthetic path is addressed by no scope override. Inheriting this
            // scope's per-element timing maps is what makes the AUTHORED (template) element's
            // preview override govern EVERY stamped row's own driver.
            const rowSub = wireScopeSubtree(
              row.scope,
              `${path}#${entry.element.id}[${String(firstIndex + i)}]`,
              false,
              elementTiming,
            );
            node.children.push(rowSub.node);
            const rowAnimated: FrameEntry[] = [];
            collectScopeAnimated(row.scope, rowAnimated);
            const apply = (values: Record<string, unknown>): void => {
              if (comp !== undefined) {
                const nestedValues = values as NestedFieldValues;
                applyScopedFieldValues(scene, comp, nestedValues, row.scope, options.assetUrls);
                // The calendar driver has already applied the child's precision in local time
                // and converted to an instant, including the Designer sample-day shift.
                applyClockTargets(
                  comp,
                  nestedValues,
                  row.scope,
                  schedule?.calendar && schedule.targetFieldId,
                );
              }
            };
            const item = items[i];
            if (item !== undefined) apply(repeaterItemValues(item));
            return {
              cell: row.cell,
              motion: row.motion,
              apply,
              place: row.place,
              start(heldSequencePage): void {
                if (heldSequencePage) {
                  // A Sequence page runs inner time sources without playing its composition intro.
                  for (const c of rowSub.clocks) c.start();
                  for (const t of rowSub.tickers) t.start();
                  for (const s of rowSub.sequences) s.start();
                  for (const r of rowSub.repeaters) r.start(true);
                } else {
                  startLiveRepeaterRow(rowSub);
                }
              },
              applyFrame: (frame: number): void => {
                paintEntries(rowAnimated, frame);
              },
              destroy: (): void => {
                rowSub.destroy();
                const idx = node.children.indexOf(rowSub.node);
                if (idx >= 0) node.children.splice(idx, 1);
                row.cell.remove();
              },
            };
          });
        };
        const driver = new RepeaterDriver({
          element: entry.element,
          host: entry.host,
          stampRows,
          clock: options.clock,
          authorCalendarSample: mode === 'author',
          targetPrecision,
        });
        registerRepeaterDriver(entry.host, driver);
        repeaters.push(driver);
        scopeRepeaters.push(driver);
        if (entry.element.visible !== false && (entry.element.itemExit ?? 'none') !== 'none') {
          scopeOutroLotties.push(driver);
          entry.host.dataset['cgOutro'] = '1';
        }
      }
      return node;
    };

    // A subtree root has no content-driving ancestor, so it self-drives its content at
    // its OWN hold entry. This is the static scene root AND each repeater row / sequence
    // composition-item subtree: by design (D-030 / D-083) those keep an INDEPENDENT
    // per-instance lifecycle (own out-point + own outro), so they are NOT driven by the
    // host's hold entry — only directly-nested compositions are (via instanceChildren).
    const node = wireScope(subtreeScope, subtreePath, true, false);
    const sub: WiredSubtree = {
      node,
      scope: subtreeScope,
      tickers,
      clocks,
      sequences,
      applyUpcomingPrograms,
      repeaters,
      lotties,
      videos,
      audios,
      stepDrivers,
      destroy(): void {
        for (const n of subtreeCues) cues.delete(n);
        // Symmetric teardown: rows first (each tears down its OWN subtree),
        // then controllers (stop timers/rAF before the drivers release their
        // DOM), then drivers — matching remove()'s original order.
        for (const r of repeaters) r.destroy();
        for (const c of controllers) c.destroy();
        for (const t of tickers) t.destroy();
        for (const c of clocks) c.destroy();
        for (const s of sequences) s.destroy();
        // D-125 — destroy the lottie-web instances (idempotent).
        for (const l of lotties) l.destroy();
        // D-128 — tear down the video drivers (stops ticking + pauses; DOM removed above).
        for (const v of videos) v.destroy();
        // `D-165` — the page is going away: every sound stops, an exit sound included.
        for (const a of audios) a.destroy();
        subtrees.delete(sub);
      },
    };
    subtrees.add(sub);
    return sub;
  };

  // The static scene is the first (and for non-repeater scenes, only) subtree.
  const rootSub = wireScopeSubtree(built.scopeTree, '', true);
  const rootNode = rootSub.node;

  /**
   * 🔴 `TIMING-WIRE-22` — THE ONE PLACE a live pass-timing change is applied.
   *
   * Two callers reach it and they must never diverge: the public `setPassTiming` (the Designer
   * preview, tests) and `update()`'s `__cg.timing` member (the console, through `CG UPDATE` —
   * the only road to a loop running inside CEF). A second copy is how the wire and the API come
   * to disagree about what a count means (golden rule 6).
   *
   * ⚠ DELAY BEFORE PASSES, and the order is not arbitrary. `setRemainingPasses(0)` during a gap
   * settles the graphic; doing that first would leave a delay write landing on a controller that
   * has just finished, which is a write nobody can observe. Setting the gap first means the
   * value is in place for whatever the count then decides.
   *
   * 🔴 **IT GOES TO EVERY SCOPE THAT ACTUALLY LOOPS, NOT TO THE ROOT.** An earlier spelling of
   * this said "root only — pushing a count into every nested instance would silently re-time
   * furniture the operator never addressed". That was a guess, and it was wrong in the way that
   * makes a feature dead rather than dangerous.
   *
   * Measured across all five starter templates: every one has `layers: []` and a set
   * `entryCompositionId`, so the ROOT scope resolves to `static` — and a static controller is
   * not cyclic, so `setRemainingPasses` early-returned and the whole road from the console
   * delivered nothing. The `loop-cycle` is on the entry composition, or a level below it again
   * (`logo-bug`'s entry is `manual`; its `comp-logo-mark` child is the infinite loop).
   *
   * ⚠ The "re-timing furniture" worry the old note raised is answered by the FILTER, not by the
   * scope: `setRemainingPasses` and `setDelayMs` are no-ops on a controller that is not cyclic,
   * so this reaches exactly the loops and nothing else. A template with no loop takes no effect
   * at all, which is the same outcome the old rule gave for the wrong reason.
   */
  const applyPassTiming = (timing: { passes?: number | 'infinite'; delayMs?: number }): void => {
    if (machine.state === 'removed') return;
    const visit = (node: ScopeNode): void => {
      if (timing.delayMs !== undefined) node.controller.setDelayMs(timing.delayMs);
      if (timing.passes !== undefined) node.controller.setRemainingPasses(timing.passes);
      for (const child of node.children) visit(child);
    };
    visit(rootNode);
  };

  applyScopedFieldValues(scene, scene, {}, built.scopeTree, options.assetUrls);

  // D-026 / D-032 — one scrub list, with local keyframe samplers at linked instances.
  const allAnimated: FrameEntry[] = [];
  collectScopeAnimated(built.scopeTree, allAnimated);

  // D-135 — the COMPOSITION→CLIP anchor the scrubber positions frame-mapped media by.
  //
  // A Lottie's intro starts at `play()`, which on the timeline is the composition's
  // ACTIVE IN (`activeRangeOf`), and its OUT phase starts at the lifecycle's out-point
  // (IN = `[active.in, outPoint]`, HOLD = the held `outPoint`, OUT =
  // `[outPoint, active.out]`). Both are converted to elapsed TIME here, because the clip
  // plays at its own authored `fr × speed` and is never rescaled onto the composition's
  // markers (§D1.1) — the driver owns the frame mapping, this owns only the anchor.
  //
  // The ROOT scene's range and lifecycle anchor EVERY scope, including nested instances:
  // Media keeps ONE shared clock across the tree (independent of D-032 keyframe links and
  // the lifespan-gate note below), and a Lottie inside a nested instance is started by
  // the same `play()` as the root's own. Anchoring it anywhere else would make the
  // canvas disagree with what goes on air.
  const scrubActiveIn = activeRangeOf(scene).in;
  const scrubOutPoint = scene.lifecycle?.outPoint;
  const scrubMsPerFrame = scene.frameRate > 0 ? 1000 / scene.frameRate : 0;

  // Per-element lifespan gates — only elements with an explicit
  // `lifespan` are tracked here; the rest stay visible for every
  // frame (the default behaviour the Designer ships with). We
  // remember the prior display value so the toggle restores the
  // element's own visibility instead of forcing `display: block`.
  // B-089 — every scope registered its own trimmed elements (with their built display) at
  // build time; now that `applyScopedFieldValues` above has run, re-read the display for the
  // scopes the namespace tree reaches, so a boot-time visibility binding still wins.
  refreshLifespanGateDisplays(built.scopeTree);
  // B-029 / D-032 — the scrubber carries the local frame across each linked boundary.
  // Playback applies those same trims through the per-scope visual sampler.
  //
  // It iterates the LIVE wiring tree (`subtrees`) rather than a union captured at boot,
  // because that is the only membership stamped scopes join — a repeater re-stamps fresh row
  // scopes at each play and on `setItems`, long after any boot-time walk. Using a frozen union
  // left scrub ungating exactly the rows that playback gates, so the canvas and the on-air
  // render disagreed about a trimmed row element.
  //
  // Both dimensions are needed: `subtrees` supplies every STAMPED scope (each row / item is
  // its own subtree), and the `scope.children` recursion supplies the nested composition
  // instances INSIDE each of those, which are wired by `wireScope` and never become
  // subtrees of their own. Together they cover exactly the scopes playback gates.
  const applyGatesInScopeTree = (scope: FieldScope, frame: number): void => {
    for (const gate of scope.lifespanGates) {
      const inside = frame >= gate.lifespan.in && frame <= gate.lifespan.out;
      gate.node.style.display = inside ? gate.naturalDisplay : 'none';
    }
    for (const child of scope.children) {
      applyGatesInScopeTree(child.scope, childKeyframeFrame(scope, child, frame));
    }
  };
  applyLifespanGatesAtFrame = (frame: number): void => {
    for (const sub of subtrees) applyGatesInScopeTree(sub.scope, frame);
  };

  // Apply an operation to every controller in the tree (parent first), so
  // play/stop/pause/remove cascade to every nested instance.
  const cascade = (node: ScopeNode, op: (c: PlayoutController) => void): void => {
    // DELTA-RUN-NEXT-VERSION-01-F — an instance waiting HIDDEN for its step takes no part in the
    // graphic's lifecycle: the Take does not play it, a Stop does not exit it (it is not on screen).
    if (cues.get(node)?.state === 'out') return;
    op(node.controller);
    for (const child of node.children) cascade(child, op);
  };

  function endRepeaterSchedules(): void {
    for (const sub of subtrees) for (const repeater of sub.repeaters) repeater.endSchedule();
  }

  /** A newly seated scheduled row gets the same entrance as fresh-play rows. */
  function startLiveRepeaterRow(row: WiredSubtree): void {
    const descendants = new Set<ScopeNode>();
    const visit = (node: ScopeNode): void => {
      descendants.add(node);
      for (const child of node.children) visit(child);
    };
    visit(row.node);
    for (const sub of subtrees) {
      if (!descendants.has(sub.node)) continue;
      for (const r of sub.repeaters) r.start();
      for (const media of [...sub.lotties, ...sub.videos, ...sub.audios]) media.start();
      for (const step of sub.stepDrivers) step.effects.prime(step.driver.currentStep);
    }
    lookMediaPark.reassert();
    cascade(row.node, (controller) => controller.play());
    for (const sub of subtrees) {
      if (!descendants.has(sub.node)) continue;
      for (const step of sub.stepDrivers) step.driver.syncStep();
    }
  }

  onRootSettled = (): void => {
    setNativeBorders([]);
    cascade(rootNode, (c) => c.stop()); // root itself is settled — a no-op
    for (const sub of subtrees) {
      for (const t of sub.tickers) t.stop();
      for (const c of sub.clocks) c.stop();
      for (const s of sub.sequences) s.stop();
      for (const r of sub.repeaters) r.stop();
      // D-125 §D6.4.5 — halt every Lottie on the root settle: the CLEARED terminal state
      // has no driver still ticking. The outro already played — every exit path (operator
      // AND §D6.2b auto-exit) awaits it before its background leg reaches this settle.
      for (const l of sub.lotties) l.stop();
      // D-128 — halt every video on the root settle (the CLEARED terminal state has no
      // driver still ticking; the outro already played on every exit path).
      for (const v of sub.videos) v.stop();
      // `D-165` — the settle silences entrance and timed sounds; an exit sound plays on.
      for (const a of sub.audios) a.stop();
    }
    rootOnSettle();
  };

  // D-029 — the per-scope next() dispatch, parent-first in wiring order (the
  // static tree first, then any stamped subtrees in stamp order). Today the
  // consumers are each scope's sequence drivers; this dispatch is DELIBERATELY
  // the seam the D-031 authored steps model will join (steps register as
  // another per-scope consumer here, defining their precedence vs. in-scope
  // sequences in that change). A template with no consumers is a safe no-op —
  // the optional `TemplateRuntime.next?` contract that the CasparCG `CG NEXT`
  // global (caspar-globals) already calls.
  const dispatchNext = (): void => {
    for (const sub of subtrees) {
      for (const s of sub.sequences) if (!operatorFixed.has(s)) s.next();
    }
  };

  /**
   * `D-163` — one page turn: keep the pictures it carried (the last {@link PAGE_MEDIA_KEPT}), then
   * move every sequence its page-list field drives to the ABSOLUTE index. A field this template does
   * not bind turns nothing.
   */
  const applyPageTurn = (page: CgPage): void => {
    for (const [sha, url] of Object.entries(page.media ?? {})) {
      pageMedia.delete(sha);
      pageMedia.set(sha, url);
      /*
        `RUN-NEXT-VERSION-03` 1.1 — A PAGE ALREADY DRAWN WITHOUT ITS PICTURE GETS IT NOW. The scene's
        static first item and a run's first page are drawn at once, before any address can have
        arrived; until this, such a page stayed empty for good. Every picture of this hash that has
        no source is filled, however it was drawn.
      */
      const picture = pagePictureFor(sha) ?? url;
      for (const img of built.container.querySelectorAll<HTMLImageElement>(
        'img[data-cg-page-media]',
      )) {
        if (img.dataset['cgPageMedia'] === sha && img.getAttribute('src') === null) {
          img.src = picture;
        }
      }
    }
    while (pageMedia.size > PAGE_MEDIA_KEPT) {
      const oldest = pageMedia.keys().next().value;
      if (oldest === undefined) break;
      pageMedia.delete(oldest);
    }
    const targets = pageListTargets.get(page.field);
    if (targets === undefined) return;
    for (const sub of subtrees) {
      for (const s of sub.sequences) {
        const el = sequenceElementOf.get(s);
        if (el === undefined || !targets.has(el)) continue;
        if ('index' in page) s.goTo(page.index);
        else if (page.turn === 'next') s.next();
        else s.previous();
      }
    }
  };

  /** Change one book's Auto/Manual mode in place, without rebuilding or replaying it. */
  const applyPageAdvance = (field: string, mode: 'auto' | 'manual'): void => {
    const targets = pageListTargets.get(field);
    if (targets === undefined) return;
    for (const sub of subtrees) {
      for (const s of sub.sequences) {
        const el = sequenceElementOf.get(s);
        if (el !== undefined && targets.has(el)) s.setAdvance(mode);
      }
    }
  };

  // D-083 — re-apply the operator's per-item field values to any on-screen sequence items
  // (a COMPOSITION item's inner fields AND a TEXT item's text). Their nodes are built
  // dynamically by the sequence driver (NOT in the static scope tree applyScopedFieldValues
  // walks), so a plain field update misses them; this routes the FULL value object to each
  // driver, which extracts each item's namespace.
  const reapplySequenceItemFields = (): void => {
    for (const sub of subtrees)
      for (const s of sub.sequences) s.applyFieldsToCurrent(currentValues);
  };

  /**
   * A paged Repeater's authored Sequence items are its design shell, not its
   * operator capacity. When CG Control supplies the reserved flat row list,
   * derive the exact number of composition pages and reconcile the driver.
   * Absence preserves the authored pages for old payloads and old projects.
   */
  const applyDynamicSequenceRows = (): void => {
    for (const sub of subtrees) {
      for (const driver of sub.sequences) {
        const definition = pagedRepeaterOf.get(driver);
        const path = sequenceValuePathOf.get(driver);
        if (definition === undefined || path === undefined) continue;
        const scopeValues = resolveScopeValues(currentValues, path);
        const namespace = scopeValues[SEQUENCE_ROWS_FIELD_NAMESPACE];
        if (!isNamespace(namespace)) continue;
        const rows = (namespace as NestedFieldValues)[definition.sequenceId];
        if (!Array.isArray(rows)) continue;
        driver.setItems(pagedRepeaterItems(definition, rows as ListItem[]));
      }
    }
  };

  /**
   * D-141 — route every `clock-target` binding to its clock DRIVER, on play() and
   * on every update(), so a `CG UPDATE` re-aims a LIVE countdown without replaying
   * it. The sibling of {@link reapplySequenceItemFields}: both exist because their
   * value has no DOM node for `applyOne`'s walk to write.
   *
   * Walks the D-025 NAMESPACE tree, so the same child composition instanced twice
   * re-targets each instance's own clock from its own namespace.
   *
   * A value that does not parse applies NOTHING — the current, possibly on-air
   * target is KEPT and the failure is reported once per (element, value). That is
   * the house rule for operator input reaching air: never a countdown blanked or
   * zeroed by a typo.
   */
  const reapplyClockTargets = (): void => {
    applyClockTargets(scene, currentValues, built.scopeTree);
  };

  // D-105 — coordinated split exit. Content roots (ticker / clock / sequence)
  // carry `data-cg-content`; the keyframed background does NOT. `out()` fades the
  // content off, awaits it, then plays the background outro (the existing stop
  // cascade) so the background never closes over fully-visible content; `stop()`
  // hides the content immediately, then plays the background outro. The pre-exit
  // inline opacity/visibility/transition is saved and restored on the next play
  // (so an authored opacity isn't clobbered and a replay shows the content again).
  // A generation token supersedes an in-flight `out()` fade when stop()/play() arrives.
  const OUT_FADE_MS = 400;
  let exitGen = 0;
  // D-105 — pause-aware exit: a pause arriving during an out() fade defers the
  // background outro until resume(), so the graphic does not close while paused.
  let paused = false;
  let pendingExitOutro = false;
  const scheduleTimeout =
    options.clock?.setTimeout ?? ((cb: () => void, ms: number): unknown => setTimeout(cb, ms));
  const cancelTimeout =
    options.clock?.clearTimeout ??
    ((h: unknown): void => {
      clearTimeout(h as never);
    });

  // The normal release follows the mixer commit. A missing release must never leave
  // the author's fallback hidden for an ongoing signal loss or an empty plate.
  const LIVE_FALLBACK_WATCHDOG_MS = 2000;
  let lastFallbackPhaseId: string | null = null;
  let fallbackHold: { id: string; nodes: HTMLElement[]; timer: unknown } | undefined;
  function releaseLiveFallback(id?: string): void {
    if (fallbackHold === undefined || (id !== undefined && fallbackHold.id !== id)) return;
    cancelTimeout(fallbackHold.timer);
    for (const node of fallbackHold.nodes) node.hidden = false;
    fallbackHold = undefined;
  }
  function holdLiveFallback({ id, plateIds }: Extract<CgLiveFallback, { phase: 'hold' }>): void {
    releaseLiveFallback();
    lastFallbackPhaseId = id;
    const affected = new Set(plateIds);
    const nodes = Array.from(
      built.container.querySelectorAll<HTMLElement>('[data-cg-live-fallback]'),
    ).filter(
      (node) => !node.hidden && affected.has(node.parentElement?.dataset['cgLiveSource'] ?? ''),
    );
    if (nodes.length === 0) return;
    for (const node of nodes) node.hidden = true;
    fallbackHold = {
      id,
      nodes,
      timer: scheduleTimeout(() => releaseLiveFallback(id), LIVE_FALLBACK_WATCHDOG_MS),
    };
  }

  function clearFrameTransitionHold(): void {
    if (frameTransitionHold === undefined) return;
    cancelTimeout(frameTransitionHold.timer);
    for (const node of frameTransitionHold.nodes) {
      node.removeAttribute('data-cg-frame-transition-hidden');
    }
    frameTransitionHold.restore?.();
    frameTransitionHold = undefined;
  }
  function applyFramePlacements(): void {
    clearFrameTransitionHold();
    framePlacement.apply(framePlacements, currentLookId);
  }
  function cancelFrameTransition(): void {
    if (frameTransitionHold !== undefined) applyFramePlacements();
  }
  function animateFrameTransition(phase: FrameTransitionPhase): void {
    clearFrameTransitionHold();
    const fullFocusArtwork = phase.focusArtwork !== undefined && outputPass !== 'background';
    const affected = new Set(phase.hideFallbackPlateIds);
    const nodes =
      holdsLiveFallback && affected.size > 0
        ? Array.from(
            built.container.querySelectorAll<HTMLElement>('[data-cg-live-fallback]'),
          ).filter((node) => affected.has(node.parentElement?.dataset['cgLiveSource'] ?? ''))
        : [];
    // A departing subtree belongs to the outgoing preset and must never cover a frame
    // that is still moving in this phase. Keys resolve to exact instances in each output pass.
    const instance = phase.authoredPreset
      ? lookGroup?.looks.find(({ id }) => id === currentLookId)?.instanceId
      : undefined;
    const isCurrentArtwork = (key: string): boolean =>
      instance !== undefined && key.startsWith(instance + '/');
    const opacityArtwork = phase.opacityArtwork?.filter(({ key }) => isCurrentArtwork(key));
    if (instance !== undefined) {
      for (const key of fullFocusArtwork ? [] : (phase.hidePresetArtworkKeys ?? [])) {
        const prefix = key + '/';
        const node = departureArtwork.get(key);
        if (
          node !== undefined &&
          isCurrentArtwork(key) &&
          !phase.frames.some(
            ({ frameKey, lookId }) => lookId === currentLookId && frameKey.startsWith(prefix),
          )
        ) {
          nodes.push(node);
        }
      }
      const holdTitles = new Set(fullFocusArtwork ? undefined : phase.hidePresetTitlePlateIds);
      if (holdTitles.size > 0) {
        const affectedArtwork = [...presetTitlePlates]
          .filter(
            ([key, plates]) =>
              isCurrentArtwork(key) && [...plates].every((id) => holdTitles.has(id)),
          )
          .map(([key]) => key + '/');
        for (const node of presetTitles) {
          const key = node.dataset['cgPresetTitleKey'];
          if (key !== undefined && affectedArtwork.some((prefix) => key.startsWith(prefix))) {
            nodes.push(node);
          }
        }
      }
      const destination = lookGroup?.looks.find(({ id }) => id === phase.destinationLookId);
      if (
        phase.focusSlide === undefined &&
        phase.focusArtwork === undefined &&
        phase.hidePresetTitlePlateIds === undefined &&
        destination !== undefined &&
        destination.instanceId !== instance
      ) {
        for (const node of presetTitles) {
          const key = node.dataset['cgPresetTitleKey'];
          if (key === undefined || !isCurrentArtwork(key)) continue;
          // Captions and text nested in imported artwork travel with their plate.
          // Each look already owns the visibility of its individual children.
          if (node.closest('[data-cg-frame-artwork]') !== null) continue;
          if (opacityArtwork?.some(({ key: group }) => departureArtwork.get(group)?.contains(node)))
            continue;
          nodes.push(node);
        }
      }
    }
    for (const node of nodes) node.setAttribute('data-cg-frame-transition-hidden', '');
    const target = lookGroup?.looks.find(({ id }) => id === phase.destinationLookId);
    const outgoing = instance === undefined ? undefined : built.elementMap.get(instance);
    const incoming = target === undefined ? undefined : built.elementMap.get(target.instanceId);
    const restore =
      (phase.focusSlide !== undefined || fullFocusArtwork) &&
      scene.controlLiveLayout !== undefined &&
      outgoing !== undefined &&
      incoming !== undefined &&
      incoming !== outgoing
        ? fullFocusArtwork
          ? animateFocusArtwork(outgoing, incoming, phase, options.clock)
          : animateFocusSlide(outgoing, incoming, phase, options.clock)
        : undefined;
    frameTransitionHold = {
      nodes,
      restore,
      timer: scheduleTimeout(
        applyFramePlacements,
        (phase.delayMs ?? 0) + phase.durationMs + LIVE_FALLBACK_WATCHDOG_MS,
      ),
    };
    framePlacement.animate(
      { ...phase, opacityArtwork, ...(fullFocusArtwork && { frames: [] }) },
      currentLookId,
      outgoing,
    );
  }

  const contentRoots = (): HTMLElement[] =>
    Array.from(built.container.querySelectorAll<HTMLElement>('[data-cg-content]'));
  /**
   * D-125 §D6.2 / D-199 — content roots the blanket fade/hide may touch: every
   * `data-cg-content` EXCEPT the ones that animate themselves off (`data-cg-outro`: a Lottie
   * owning an outro segment, a held page with an element-owned exit, or a Sequence carrying
   * ordinary frame keyframes after Out point). Hiding those roots would erase their authored exit.
   */
  const fadeableContentRoots = (quickStop = false): HTMLElement[] =>
    contentRoots().filter((node) => {
      const ownOutro = node.closest('[data-cg-outro]');
      return (
        ownOutro === null ||
        (quickStop && ownOutro === node && node.dataset['cgOutro'] === 'upcoming-programs-effect')
      );
    });
  /**
   * D-125 §D6.2 — THE ELEMENT-OUTRO REGISTRY. Every `LottieDriver` that owns an outro and
   * is reachable through VISIBLE scopes, walked over the wiring tree (root scope + nested
   * composition instances + stamped repeater rows).
   *
   * B-034 — the walk SKIPS a hidden instance's whole subtree, so a Lottie inside a hidden
   * ancestor is fully inert: its outro is never awaited (it would otherwise stall the exit
   * by its outro duration for a subtree nobody can see). The per-element `visible` gate was
   * already applied where `outroLotties` was BUILT, so both the leaf and the ancestor case
   * are covered.
   *
   * BOUNDARY — a sequence composition ITEM's subtree is deliberately NOT walked: those items
   * are shown/hidden by the sequence driver and own their D-116 item transitions, so a
   * transient (possibly off-screen) item must not gate the composition's exit.
   */
  const collectSubtreeOutros = (from: ScopeNode): ElementOutroDriver[] => {
    const out: ElementOutroDriver[] = [];
    const walk = (n: ScopeNode): void => {
      out.push(...n.outroLotties);
      for (const child of n.children) {
        if (!child.visible) continue;
        walk(child);
      }
    };
    walk(from);
    return out;
  };
  /**
   * B-034 (§D6.2b) — is `target` reachable from the root through VISIBLE instances only?
   * The subtree walk above gates DESCENDANTS, but a scope's own controller does not know
   * its ancestors: a visible-at-the-leaf Lottie inside a HIDDEN instance would otherwise
   * have its outro played by its OWN scope's exit (the cascade still stops hidden
   * children), stalling the exit for furniture nobody can see. The root registry walk
   * never descends into a hidden instance; this is the same rule, asked from below.
   */
  const isEffectivelyVisible = (target: ScopeNode): boolean => {
    const walk = (n: ScopeNode): boolean => {
      if (n === target) return true;
      for (const child of n.children) {
        if (!child.visible) continue;
        if (walk(child)) return true;
      }
      return false;
    };
    return walk(rootNode);
  };
  // The full registry (root walk) for the runtime-level exits; each controller's
  // §D6.2b `beforeOutro` walks from ITS OWN node instead, so a nested scope that
  // auto-exits awaits its own subtree's outros — not the root's, not its siblings'.
  const collectElementOutros = (): ElementOutroDriver[] => collectSubtreeOutros(rootNode);
  /**
   * D-125 §D6.2b — THE ONE-SHOT OUTRO LEDGER. An exit episode can be triggered more
   * than once for the same drivers: an auto-exit (`startOutro()` from a hold expiry /
   * content completion) followed by an operator `stop()`, or the runtime's
   * `out()`/`stop()` awaiting the registry and THEN cascading `stop()` into every
   * controller — whose `startOutro()` asks again. The ledger makes the outro
   * exactly-once STRUCTURALLY: the first caller drives each driver's outro; a later
   * caller gets the in-flight promise (awaits, never re-drives); when everything it
   * asked about is already done it gets `null`, so that caller's background leg stays
   * fully SYNCHRONOUS (the pre-Lottie ordering, and the no-Lottie scene, byte for byte).
   *
   * Re-armed by `play()` (clear all — the new run owns fresh outros) and per
   * loop-cycle boundary by `onCycleRestart` (that scope's drivers only), so every
   * cycle's exit plays the outro again — once. B-030 safety: `playOutro()` ALWAYS
   * resolves (§D6.4.1 — degenerate/destroyed/superseded all settle), so a ledger
   * entry can never strand an awaiting exit.
   */
  const outroLedger = new Map<ElementOutroDriver, { promise: Promise<void>; done: boolean }>();
  const outroWatchdogs = new Set<{ pause(): void; resume(): void; cancel(): void }>();
  const playElementOutrosOnce = (drivers: readonly ElementOutroDriver[]): Promise<void> | null => {
    const waits: Promise<void>[] = [];
    for (const d of drivers) {
      if (upcomingOutrosCut && cuttableUpcomingOutros.has(d)) continue;
      let entry = outroLedger.get(d);
      if (entry === undefined) {
        const rec: { promise: Promise<void>; done: boolean } = {
          promise: Promise.resolve(),
          done: false,
        };
        const outro = d.playOutro();
        rec.promise = boundedOutro(outro, elementOutroWatchdogMs(d)).then(() => {
          rec.done = true;
        });
        outroLedger.set(d, rec);
        entry = rec;
      }
      if (!entry.done) waits.push(entry.promise);
    }
    if (waits.length === 0) return null;
    return Promise.all(waits).then(() => undefined);
  };
  /**
   * The composition's existing Outro driver starts its Follow videos at their authored frames.
   * A final parent exit also waits for descendant scopes with Follow video, so it cannot clear
   * their media while their own Outro is still playing.
   */
  const prepareFollowVideoOutros = (node: ScopeNode, finalExit: boolean) => {
    if (!isEffectivelyVisible(node)) return null;
    const waits: Promise<void>[] = [];
    if (finalExit) {
      const startDescendant = (child: ScopeNode): void => {
        if (!child.visible) return;
        if (child.followVideoOutros.length > 0 && !child.controller.isSettled()) {
          child.controller.stop();
          if (!child.controller.isSettled()) waits.push(child.whenSettled());
          return;
        }
        for (const next of child.children) startDescendant(next);
      };
      for (const child of node.children) startDescendant(child);
    }
    const pending = new Set(node.followVideoOutros);
    if (pending.size === 0 && waits.length === 0) return null;
    for (const entry of pending) {
      if (entry.delayed) entry.driver.parkBeforeOutro();
    }
    return {
      ...(pending.size > 0 && {
        applyFrame: (frame: number): void => {
          for (const entry of pending) {
            if (frame < entry.startFrame) continue;
            pending.delete(entry);
            const wait = playElementOutrosOnce([entry.driver]);
            if (wait !== null) waits.push(wait);
          }
        },
      }),
      whenComplete: (): Promise<void> | null =>
        waits.length === 0 ? null : Promise.all(waits).then(() => undefined),
    };
  };
  /**
   * Session Z — THE LEDGER'S OWN BACKSTOP, and the reason it is LOUD. Every driver bounds
   * its own outro (§D6.4.1), so this must never fire. If it does, some driver's
   * never-strand invariant is broken, and the consequence is severe AND silent: the
   * background outro is never reached, so the graphic cannot come off air and the
   * operator's stop/out appear to do nothing with nothing logged anywhere. Continuing the
   * exit without the stranded element is strictly better than a graphic stuck on air;
   * SAYING SO is what makes the next occurrence diagnosable instead of another "sometimes
   * the button is dead". The bound is at least thirty seconds and extends for a driver's
   * known finite exit duration, including a held Sequence page's inner repeater exit.
   *
   * Armed ONCE, around the LEDGER ENTRY — not around each caller's await. Both awaiting
   * sites (this runtime's `stop()`/`out()`, and every controller's `beforeOutro` gate)
   * subscribe to that one promise, so one bound covers both and a strand cannot be paid
   * for twice; per-caller watchdogs would each wait the full window in turn.
   */
  const boundedOutro = async (outro: Promise<void>, watchdogMs: number): Promise<void> => {
    let timer: unknown = null;
    let remaining = watchdogMs;
    let startedAt = 0;
    let finished = false;
    const now = options.clock?.now ?? (() => Date.now());
    let expire = (_outcome: 'timeout' | 'cancelled'): void => undefined;
    const expiry = new Promise<'timeout' | 'cancelled'>((res) => {
      expire = res;
    });
    const watchdog = {
      pause(): void {
        if (timer === null) return;
        cancelTimeout(timer);
        timer = null;
        remaining = Math.max(0, remaining - Math.max(0, now() - startedAt));
      },
      resume(): void {
        if (finished || timer !== null) return;
        startedAt = now();
        timer = scheduleTimeout(() => {
          timer = null;
          finished = true;
          expire('timeout');
        }, remaining);
      },
      cancel(): void {
        watchdog.pause();
        finished = true;
        expire('cancelled');
      },
    };
    outroWatchdogs.add(watchdog);
    if (!paused) watchdog.resume();
    try {
      const outcome = await Promise.race([outro.then(() => 'settled' as const), expiry]);
      if (outcome === 'timeout') {
        bus.emit('error', {
          code: 'exit.outro-timeout',
          message: `an element outro did not settle within ${String(watchdogMs)} ms; the exit continued without it`,
        });
      }
    } finally {
      finished = true;
      watchdog.pause();
      outroWatchdogs.delete(watchdog);
    }
  };
  const saveExitStyles = (n: HTMLElement): void => {
    if (n.dataset['cgExit'] !== undefined) return;
    n.dataset['cgExit'] = `${n.style.opacity}|${n.style.visibility}|${n.style.transition}`;
  };
  const fadeContentOut = (ms: number): Promise<void> => {
    for (const n of fadeableContentRoots()) {
      saveExitStyles(n);
      n.style.transition = `opacity ${String(ms)}ms linear`;
      n.style.opacity = '0';
    }
    return new Promise<void>((res) => {
      scheduleTimeout(res, ms);
    });
  };
  const hideContentNow = (): void => {
    for (const n of fadeableContentRoots(true)) {
      saveExitStyles(n);
      n.style.transition = '';
      n.style.opacity = '0';
      n.style.visibility = 'hidden';
    }
  };
  const restoreContent = (): void => {
    for (const n of contentRoots()) {
      const saved = n.dataset['cgExit'];
      if (saved === undefined) continue;
      const [op = '', vis = '', tr = ''] = saved.split('|');
      n.style.opacity = op;
      n.style.visibility = vis;
      n.style.transition = tr;
      delete n.dataset['cgExit'];
    }
  };
  // The existing exit: each scope's controller plays its OUT [outPoint → out] (the
  // keyframed background), settling cleared (D-085) via onRootSettled / onSettle.
  const playBackgroundOutroAndSettle = (): void => {
    cascade(rootNode, (c) => c.stop());
  };

  /*
    DELTA-RUN-NEXT-VERSION-01-F — a step SHOWS an instance: it is re-armed as `play()` re-arms a
    run (its settle signal, its one-shot element outros, its own media), then its controller cascade
    PLAYS — its own entrance, then its own hold — and its content starts. A step HIDES it: its
    controller cascade STOPS — its own exit, element outros included — and once it has settled it is
    hidden, because a nested exit leaves the instance painted at its last frame.
  */
  showInstanceCue = (c: InstanceCue): void => {
    if (c.state === 'in') return;
    c.token += 1;
    c.state = 'in';
    c.node.visible = true;
    c.el.style.visibility = '';
    const rearm = (n: ScopeNode): void => {
      n.resetSettled();
      for (const d of n.outroLotties) outroLedger.delete(d);
      for (const { driver } of n.followVideoOutros) outroLedger.delete(driver);
      n.restartOwnMedia();
      for (const child of n.children) rearm(child);
    };
    rearm(c.node);
    cascade(c.node, (ctl) => ctl.play());
    // A coordinator starts its own content at its own hold entry; any other instance's content was
    // the graphic's to start, and the graphic's content start has long passed.
    if (!c.node.isCoordinator) startContentTree(c.node);
    lookMediaPark.reassert();
  };
  hideInstanceCue = (c: InstanceCue): void => {
    if (c.state !== 'in') return;
    c.token += 1;
    const token = c.token;
    c.state = 'exiting';
    cascade(c.node, (ctl) => ctl.stop());
    void c.node.whenSettled().then(() => {
      if (c.token !== token) return; // a show superseded this exit
      c.state = 'out';
      c.node.visible = false;
      c.el.style.visibility = 'hidden';
    });
  };

  /**
   * At Take, BEFORE the entrance cascade: every instance at rest in its authored state, then each
   * countdown's CURRENT step primes the instances it governs — so the cascade plays an instance the
   * step shows WITH the graphic's entrance and skips one it hides.
   */
  const primeStepsForTake = (): void => {
    for (const c of cues.values()) setCueAtRest(c, c.authoredIn);
    for (const sub of subtrees)
      for (const s of sub.stepDrivers) s.effects.prime(s.driver.currentStep);
  };
  /** At Take, AFTER the cascade: publish each countdown's step (the clock itself starts later). */
  const publishStepsForTake = (): void => {
    for (const sub of subtrees) for (const s of sub.stepDrivers) s.driver.syncStep();
  };

  const managed =
    managedPlan === undefined
      ? undefined
      : createManagedStaticStage(scene, managedPlan.pageCount, {
          stage: built.container,
          ready,
          ...(managedPlan.bookField !== undefined && { bookField: managedPlan.bookField }),
          ...(options.assetUrls === undefined ? {} : { assetUrls: options.assetUrls }),
          ...(options.skipFontLoad === undefined ? {} : { skipFontLoad: options.skipFontLoad }),
          canApply: () => machine.state === 'pending',
          applyAssetUrls,
        });

  const runtime: TemplateRuntime = {
    ready,
    ...(managed === undefined || managedPlan === undefined
      ? {}
      : {
          applyManagedState: managed.applyState,
          managedResumeVersion:
            managedPlan.bookField !== undefined
              ? CG_MANAGED_BOOK_RESUME_RUNTIME_VERSION
              : managedPlan.pageCount > 1
                ? CG_MANAGED_SEQUENCE_RESUME_RUNTIME_VERSION
                : CG_MANAGED_STATIC_RESUME_RUNTIME_VERSION,
        }),

    async play(data, _opts?: PlayOptions): Promise<void> {
      if (machine.state === 'removed') {
        throw new Error('Runtime removed; play() unavailable');
      }
      await ready;
      if (managed?.active === true) return;
      presetEffectId = undefined;
      cancelFrameTransition();
      setNativeBorders([]);
      releaseLiveFallback();
      lastFallbackPhaseId = null;
      // The stopped Canvas may expose an expired clock for editing. A Take is always real:
      // restore deadline/Step evaluation before applying fields or priming any nested cues.
      editCountdowns = false;
      for (const sub of subtrees) for (const clock of sub.clocks) clock.setAuthoringEditing(false);
      /*
        `tasks.md` 6.7 — THE CONTROL PAYLOAD IS LIFTED HERE TOO, and both halves of that
        were missing rather than merely tidy.

        The bridge attaches the active look to the `CG ADD` data payload (its `#sendAdd`
        chokepoint), and CasparCG hands a template's load-time data to the page through
        whichever global it uses — so this path can and does receive it. Without the two lines
        below:

        - the reserved key was MERGED INTO `currentValues`, where `isFieldNamespace` reads
          `{look: …}` as a nested-composition namespace. It matched no scope so nothing
          visibly broke, but it persisted in the value map and was re-walked on every later
          apply — control data living permanently in the field state, which is exactly what
          `CG_CONTROL_KEY`'s strip rule exists to prevent;
        - and the LOOK ITSELF WAS DROPPED. 6.7's re-take fix depends on the ADD payload being
          honoured: a row switched to a solo look and then re-taken rebuilds the page, which
          enters the AUTHORED DEFAULT, and only this payload can move it to the look the
          bridge actually seated. Read on `update()` alone, that fix was inert on any host
          that delivers load data through `play`.
      */
      const control = readCgControl(data);
      const upcomingSnapshot = control?.upcomingPrograms ?? nextUpcomingPrograms;
      nextUpcomingPrograms = undefined;
      if (!showUpcomingProgramsSampleItems && upcomingSnapshot !== undefined) {
        setUpcomingProgramTake(upcomingSnapshot);
      }
      // Merge (don't replace) so a `CG PLAY` with no data preserves whatever a
      // prior `CG ADD`/`UPDATE` already set — the CasparCG flow updates first,
      // then plays with no args. play(data) still applies its data. Order no
      // longer matters (D-018/D-019 acceptance).
      currentValues = mergeNestedValues(
        currentValues,
        stripCgControl(data as Record<string, unknown>) as NestedFieldValues,
      );
      applyScopedFieldValues(scene, scene, currentValues, built.scopeTree, options.assetUrls);
      applyDynamicSequenceRows();
      reapplySequenceItemFields();
      reapplyClockTargets();
      // D-163 — the take's page: AFTER the fields (a new book is in place first), BEFORE the run
      // starts (a goTo before start sets the page the run opens on).
      if (control?.pageAdvance !== undefined) {
        applyPageAdvance(control.pageAdvance.field, control.pageAdvance.mode);
      }
      if (control?.page !== undefined) applyPageTurn(control.page);
      machine.transition('playing');
      bus.emit('play.start');
      // D-105 — clear any out()/stop() exit styling so a fresh play shows the
      // content again, and supersede an in-flight out() fade.
      exitGen += 1;
      pendingExitOutro = false;
      paused = false;
      // D-125 §D6.2b — the new run owns fresh element outros: forget every one-shot
      // mark, so this run's exit (auto or operator) plays them again — exactly once.
      for (const watchdog of outroWatchdogs) watchdog.cancel();
      outroLedger.clear();
      upcomingOutrosCut = false;
      restoreContent();
      machine.transition('on-air');
      upcomingProgramsPreviewAudioRunning = true;
      // D-030 — repeaters re-stamp FIRST: the row COUNT comes from the
      // CURRENT effective items (a retained pre-play update() included),
      // and the fresh row subtrees join `subtrees` before the per-kind
      // resets below and the controller cascade — Set iteration visits
      // entries added mid-walk, so nested repeaters inside rows stamp too.
      for (const sub of subtrees) {
        for (const r of sub.repeaters) {
          r.reset();
          r.start();
        }
      }
      // D-028 — a fresh run restarts every crawl from its entering edge (the
      // controllers' first hold then starts the treadmills).
      for (const sub of subtrees) for (const t of sub.tickers) t.reset();
      // D-027 / D-104 follow-up — clocks reset to their initial value but do NOT
      // tick yet: like the ticker crawl and the sequence rotation, EVERY clock
      // (absolute wall / datetime-countdown AND relative count) is HELD through the
      // entrance and starts at the scope's CONTENT-START frame (the hold entry — the
      // content-start marker or its heuristic), so the marker gates all three content
      // kinds uniformly. `startOwnContent` (onContentStart) resets + starts them there.
      for (const sub of subtrees) for (const c of sub.clocks) c.reset();
      // D-029 — sequences reset to item 1, displayed statically through the
      // intro; advancing begins at hold entry (which resets + starts them).
      for (const sub of subtrees) for (const s of sub.sequences) s.reset();
      // D-125 §D1 — the Lottie intro starts at PLAY (not at hold entry like the
      // time-driven content): the furniture plays its intro-once and then holds
      // (freeze / idle-loop) while the background entrance runs concurrently.
      for (const sub of subtrees)
        for (const l of sub.lotties) {
          l.reset();
          l.start();
        }
      // D-128 §D1 — like the Lottie, a video's intro starts at PLAY (not at hold
      // entry): it plays [0 → introEnd] once, then holds (loop / freeze) beneath the
      // background entrance.
      for (const sub of subtrees)
        for (const v of sub.videos) {
          v.reset();
          v.start();
        }
      // 🔴 `D-165` — the ENTRANCE: an entrance sound starts at PLAY, a timed one is armed from
      // here. A new play also silences an exit sound still ringing from the last run.
      for (const sub of subtrees)
        for (const a of sub.audios) {
          a.reset();
          a.start();
        }
      /*
        `B-150` — CONTENT-START CALLER 3 of 3, and the one that matters most: a run's `play()`
        resets and starts EVERY driver in EVERY subtree, in every look, because the lifecycle
        knows nothing about looks. Without this line the whole park would be undone at the
        moment the graphic goes to air — which is precisely when it is worth having.
      */
      lookMediaPark.reassert();
      // Play the IN once and hold (no full-range loop, no auto-outro by default);
      // the mode orchestration (auto-out / loop-cycle / content-driven) then runs.
      // Absent lifecycle: the whole timeline is the entrance and the hold is its
      // last frame. D-026 — cascades to every nested instance's own controller.
      // B-033 — re-arm every scope's self-settle signal for THIS run BEFORE the controller cascade,
      // so a replay's content-driven hold waits on a FRESH (pending) nested-coordinator settle
      // instead of the one already resolved last play (which made the 2nd+ play close instantly).
      const rearmSettled = (n: ScopeNode): void => {
        n.resetSettled();
        for (const child of n.children) rearmSettled(child);
      };
      rearmSettled(rootNode);
      /*
        🔴 **`DELTA B6` — THE OPERATOR'S PASS TIMING IS SEATED HERE, BEFORE THE CASCADE.**

        `play()` has lifted the control payload since the look fix, and that fix's own note says
        why: the bridge attaches control data to the `CG ADD` payload, and CasparCG hands a
        template's LOAD-TIME data to the page through whichever global it uses — for many hosts
        that is `play(data)`, not `update(data)`. "Read on `update()` alone, that fix was inert
        on any host that delivers load data through `play`."

        `control.timing` was never added beside `control.look`, so on that delivery path the
        count was read and then DROPPED. Measured on the plant (owner, 2026-09-15): «روی تعداد
        هم فرقی نداره هر تعدادی باشه» — whatever count is set, the take ignores it. `DELTA B0`
        made `play()` HONOUR a count seated before it; this is the half that seats it.

        ⚠ **THE POSITION IS LOAD-BEARING AND IT IS THE OPPOSITE OF THE LOOK'S.** The look is
        entered LAST because `restoreContent()` would otherwise un-hide what it hid. The timing
        must be applied BEFORE the cascade, because `PlayoutController.play()` SNAPSHOTS the
        count into `cyclesLeft` — applied afterwards it would be read as a live edit to a loop
        that has already chosen its total, which is a different quantity entirely (`DELTA A1`:
        the running count is "remaining FROM NOW", the pre-take one is a TOTAL).

        ⚠ ABSENT MEANS UNCHANGED, exactly as on `update()`: an ordinary take carries no
        `timing` and must leave the authored `repeat` alone, so this is guarded on the member's
        presence and never called with defaults.
      */
      if (control?.timing !== undefined) applyPassTiming(control.timing);
      /*
        🔴 `SELF-STOP-24` — THE TAKE TOKEN, LIFTED ON THIS DOOR TOO.

        `0f54e00d` is the whole reason this line exists rather than only its twin in `update()`:
        the bridge attaches control data to the `CG ADD` payload, and CasparCG hands a
        template's LOAD-TIME data to the page through whichever global it uses — for many hosts
        that is `play(data)`. A token read on `update()` alone would be dropped on exactly the
        delivery path a fresh take uses, and the feature would silently do nothing.

        ⚠ ABSENT MEANS UNCHANGED, like every other member: an ordinary take of a page that was
        already told keeps the token it has.
      */
      if (control?.take !== undefined) takeToken = control.take;
      /*
        🔴 `RUN-NEXT-VERSION-02` Q9 — THE ROW'S SOUND MUTE, seated BEFORE the cascade starts the
        entrance sounds, so a muted row's take is silent from its first frame. Through the page's
        host mute (the master gain), the one switch PVW and the Designer's preview use. Absent:
        unchanged.
      */
      if (control?.sound !== undefined) setSoundMuted(control.sound.muted, doc);
      // DELTA-RUN-NEXT-VERSION-01-A / -F — the step current at Take is in force from the first
      // frame of the entrance: instances primed before the cascade, the step published after it.
      primeStepsForTake();
      // B-414 — reveal after every data-driven subtree has been reset from current values.
      // Prepared Sequence pages remain independently paint-hidden after the stage opens.
      doc.body.classList.remove('cg-pending');
      cascade(rootNode, (c) => c.play());
      publishStepsForTake();
      // Session Z — THE TRIPWIRE. Everything above put a graphic ON AIR. If the machine
      // did not follow, the two have diverged, and the consequence is SILENT and total:
      // `stop()`/`out()` return at their `on-air`/`playing` guard for the life of this
      // runtime, so both operator buttons go dead with nothing logged anywhere (that is
      // exactly how the dead-Preview-buttons bug reached the owner). Every legal entry —
      // including superseding an in-flight exit — is in the transition table, so reaching
      // here in any other state is an invariant break, not an expected refusal. Say so.
      if (machine.state !== 'on-air') {
        bus.emit('error', {
          code: 'lifecycle.play-not-on-air',
          message: `play() left the lifecycle machine in '${machine.state}'; stop()/out() will silently no-op until this runtime is rebuilt`,
        });
      }
      /*
        THE LOOK IS ENTERED LAST, and the position is load-bearing: `restoreContent()` above
        clears exit styling by writing `display` back onto content nodes, so a look applied
        earlier in this method would have its hidden instances un-hidden again by it. Entered
        here, the final visibility state of the frame is the look's.

        Through the SAME `enterLook` as `setActiveLook` and the update path — one
        implementation, three entry points, so the page cannot grow a second answer to "which
        look is active".
      */
      if (control?.framePlacements !== undefined) framePlacements = control.framePlacements;
      if (control?.maskPlacements !== undefined) maskPlacements = control.maskPlacements;
      const enteredLook = control?.look !== undefined && enterLook(control.look);
      if (!enteredLook && control?.framePlacements !== undefined) {
        applyFramePlacements();
      }
      if (!enteredLook && control?.maskPlacements !== undefined) {
        renderMaskPlacements(maskPlacements, currentLookId);
      }
      bus.emit('play.end');
    },

    setArrangementView(view: ArrangementView | undefined): void {
      if (machine.state === 'removed') return;
      repunch(view);
    },

    /**
     * 🔴 `TIMING-BUILD-21` §6 / §7 — see the doc on `TemplateRuntime.setPassTiming`.
     *
     * ⚠ It MUTATES the root scope's live playout object rather than rebuilding the scene, and
     * that is the entire point. Every other route to a playout knob goes through
     * `scene-replace` → `remove()` + `createRuntime()`, which on air is a black frame.
     *
     * ⚠ ROOT ONLY — deliberately not cascaded. `markFinalCycle` cascades because a parent's
     * exit must end its children's; a TIMING configuration is the row's own, and pushing a
     * count into every nested instance would silently re-time furniture the operator never
     * addressed.
     */
    setPassTiming(timing: { passes?: number | 'infinite'; delayMs?: number }): void {
      applyPassTiming(timing);
    },

    setActiveLook(lookId: string): boolean {
      if (machine.state === 'removed') return false;
      presetEffectId = undefined;
      return enterLook(lookId);
    },

    activeLookId(): string | undefined {
      return currentLookId;
    },

    auditionSounds(state: { playing: boolean; frame: number }): void {
      if (machine.state === 'removed') return;
      const fps = scene.frameRate > 0 ? scene.frameRate : 50;
      for (const s of soundAuditions) {
        const t = (state.frame - s.startFrame) / fps;
        const inside = state.playing && t >= 0 && t < s.durationMs / 1000;
        if (inside) {
          // Start it at its place; re-seat it only when the playhead and the sound drift apart
          // (a loop wrap, a jump) — never every frame, which would stutter it.
          if (!s.active || Math.abs(s.audition.position() - t) > 0.25) {
            s.audition.playAt(t);
            s.active = true;
          }
        } else if (s.active) {
          s.audition.pause();
          s.active = false;
        }
      }
    },

    rehearseStep(clockId: string, step: 'before' | number | null | undefined): void {
      if (machine.state === 'removed') return;
      for (const sub of subtrees) {
        for (const s of sub.stepDrivers) if (s.id === clockId) s.driver.forceStep(step);
      }
    },

    async update(data, opts: UpdateOptions = {}): Promise<void> {
      if (machine.state === 'removed') {
        throw new Error('Runtime removed; update() unavailable');
      }
      if (managed?.active === true) return;
      /*
        `tasks.md` 6.7 — THE BRIDGE→PAGE CONTROL PAYLOAD, lifted off BEFORE anything treats
        this as field values.

        Stripping first is half of the reserved key's collision proof (see `CG_CONTROL_KEY`):
        control data can never reach `applyScopedFieldValues`, so it can never be written into
        a field and a field can never be silently fed a look id — true even for a hand-edited
        scene the export preflight never saw.
      */
      const receivedControl = readCgControl(data);
      if (
        !showUpcomingProgramsSampleItems &&
        receivedControl?.upcomingPrograms !== undefined &&
        (machine.state === 'pending' ||
          machine.state === 'stopped' ||
          receivedControl.take !== undefined)
      ) {
        // Even a resident take tell leaves the currently painted snapshot intact until PLAY.
        nextUpcomingPrograms = receivedControl.upcomingPrograms;
      }
      const releaseNativeBorderEffectId = receivedControl?.releaseNativeBorderEffectId;
      if (releaseNativeBorderEffectId !== undefined) {
        if (releaseNativeBorderEffectId === nativeBorderEffectId) setNativeBorders([]);
        return;
      }
      const isPresetRestore = receivedControl?.restorePresetEffectId !== undefined;
      const control: CgControl | undefined = isPresetRestore
        ? receivedControl.restorePresetEffect
        : receivedControl;
      if (isPresetRestore) {
        if (receivedControl.restorePresetEffectId !== presetEffectId || control === undefined)
          return;
        presetEffectId = undefined;
        cancelFrameTransition();
      } else if (control?.take !== undefined) {
        presetEffectId = undefined;
        setNativeBorders([]);
      } else if (
        control?.presetEffectId !== undefined &&
        (machine.state === 'on-air' || machine.state === 'playing')
      ) {
        presetEffectId = control.presetEffectId;
      } else if (control?.look !== undefined && control.liveFallback?.phase !== 'release') {
        presetEffectId = undefined;
      }
      const values = isPresetRestore ? {} : stripCgControl(data as Record<string, unknown>);
      // A move on its own has no field work: in particular, do not restamp a
      // paged repeater or reapply the operator's countdown target.
      if (
        control?.position !== undefined &&
        opts.mode !== 'replace' &&
        Object.keys(values).length === 0 &&
        Object.keys(control).length === 1
      ) {
        onOutputPosition?.(control.position);
        bus.emit('update');
        return;
      }
      const mode = isPresetRestore ? 'merge' : (opts.mode ?? 'merge');
      if (mode === 'replace') {
        currentValues = { ...(values as NestedFieldValues) };
      } else {
        currentValues = mergeNestedValues(currentValues, values as NestedFieldValues);
      }
      applyScopedFieldValues(scene, scene, currentValues, built.scopeTree, options.assetUrls);
      applyDynamicSequenceRows();
      reapplySequenceItemFields();
      reapplyClockTargets();
      /*
        🔴 THE LOOK IS APPLIED INSTEAD OF the ordinary re-punch, never in addition to it.

        `enterLook` re-punches with the NEW look's visibility, so re-punching the OUTGOING
        view first would paint the old holes for one pass and then the new ones — work that
        can only be seen if it goes wrong. When the payload names no look, or names one this
        template does not have, the ordinary re-punch is what happens, exactly as before.
      */
      const phase = holdsLiveFallback ? control?.liveFallback : undefined;
      // A late rollback also carries a look. Ignore it once another cut or take owns the page.
      const staleRelease = phase?.phase === 'release' && lastFallbackPhaseId !== phase.id;
      const previousLook = currentLookId;
      const nextPlacements = staleRelease ? undefined : control?.framePlacements;
      const frameTransition = staleRelease ? undefined : control?.frameTransition;
      const nextMasks = staleRelease ? undefined : control?.maskPlacements;
      if (!staleRelease && control?.nativeBorderPlateIds !== undefined) {
        setNativeBorders(control.nativeBorderPlateIds, control.presetEffectId);
      }
      if (nextPlacements !== undefined) framePlacements = nextPlacements;
      if (nextMasks !== undefined) maskPlacements = nextMasks;
      const enteredLook = !staleRelease && control?.look !== undefined && enterLook(control.look);
      if (!enteredLook) {
        repunch(arrangementView);
        if (
          frameTransition === null ||
          (frameTransition === undefined && nextPlacements !== undefined)
        )
          applyFramePlacements();
        if (nextMasks !== undefined) renderMaskPlacements(maskPlacements, currentLookId);
      }
      if (frameTransition != null && machine.state !== 'exiting')
        animateFrameTransition(frameTransition);
      if (phase?.phase === 'hold' && (control?.look === undefined || enteredLook)) {
        holdLiveFallback(phase);
      } else if (phase?.phase === 'release') {
        releaseLiveFallback(phase.id);
      } else if (enteredLook && currentLookId !== previousLook) {
        releaseLiveFallback();
        lastFallbackPhaseId = null;
      }
      /*
        🔴 `TIMING-WIRE-22` (b) — THE ROW'S LIVE PASS TIMING, applied to the RUNNING controller.

        This is the far end of the only road from the console to a running loop: the pass loop
        lives in this page's own JS inside CEF, and no AMCP verb carries timing, so a `CG UPDATE`
        with a `__cg.timing` member is the whole mechanism.

        ⚠ AFTER the field values and AFTER the look, deliberately. A timing change is a
        CONFIGURATION verb (golden rule 10): it must not race the content the same payload
        carries, and applying it last means the graphic the new count applies to is the graphic
        this update just produced.

        ⚠ ABSENT MEANS UNCHANGED. An ordinary field update carries no `timing` and must leave a
        running count exactly where it is — `setPassTiming` is not called at all in that case,
        rather than called with defaults, because "no opinion" and "reset to the template's
        value" are different instructions and only one of them was given.
      */
      if (control?.timing !== undefined) applyPassTiming(control.timing);
      /*
        🔴 `SELF-STOP-24` — THE TAKE TOKEN ON THE UPDATE DOOR.

        This is the door the RE-TAKE refresh arrives on. A take of a still-resident producer
        sends no `CG ADD`, so the bridge tells the page its new token with a pre-PLAY
        `CG UPDATE` — the same seam `B-191` already uses to tell a resident page its look.
      */
      if (control?.take !== undefined) takeToken = control.take;
      // `RUN-NEXT-VERSION-02` Q9 — the row's sound mute, on a sound already playing too. Absent: unchanged.
      if (control?.sound !== undefined) setSoundMuted(control.sound.muted, doc);
      /*
        `D-163` — A PAGE TURN, after the fields: when the same payload carries a new book and its
        page, the book is in place before the page is looked up in it.
      */
      if (control?.pageAdvance !== undefined) {
        applyPageAdvance(control.pageAdvance.field, control.pageAdvance.mode);
      }
      if (control?.page !== undefined) applyPageTurn(control.page);
      if (control?.position !== undefined) onOutputPosition?.(control.position);
      bus.emit('update');
    },

    async stop(_opts?: StopOptions): Promise<void> {
      if (machine.state === 'removed') return;
      presetEffectId = undefined;
      cancelFrameTransition();
      if (machine.state !== 'on-air' && machine.state !== 'playing') return;
      endRepeaterSchedules();
      silenceUpcomingAudio();
      // D-105 — QUICK exit: remove the content IMMEDIATELY (before the background
      // moves), then play the background outro and settle cleared. Lifecycle scenes
      // play the OUT [outPoint → active.out]; absent lifecycle settles instantly.
      // The controller drives onExitStart/onSettle (stop.start / stop.end + hide);
      // D-026 — each nested instance plays its OWN outro in cascade.
      const gen = ++exitGen;
      pendingExitOutro = false;
      const outros = collectElementOutros();
      upcomingOutrosCut = true;
      for (const outro of outros) cuttableUpcomingOutros.get(outro)?.();
      // D-125 §D6.2 — an ELEMENT that owns its outro still plays it on stop(): the
      // acceptance is that BOTH stop() and out() play the Lottie outro. Everything else
      // still hard-hides immediately (the quick exit is unchanged for non-owning content).
      hideContentNow();
      // §D6.2b — finalize every cycle SYNCHRONOUSLY before awaiting: a loop-cycle
      // boundary whose element outro is in flight would otherwise resolve first
      // (its gate subscribed to the same ledger promise earlier), re-arm, and let the
      // cascade below re-drive the whole outro. Finalized, that boundary settles as
      // the final exit instead — no restart, no re-arm, no double-play.
      cascade(rootNode, (c) => c.markFinalCycle());
      // §D6.2b — through the ONE-SHOT ledger: fresh outros start now; one already in
      // flight from an AUTO-exit is awaited, never re-driven (no double-play); a null
      // gate (no owners, or all done) keeps stop()'s SYNCHRONOUS hide → background
      // ordering exactly as before.
      const outroGate = playElementOutrosOnce(outros);
      if (outroGate !== null) {
        await outroGate;
        // Superseded mid-outro by a play()/stop()/out() — that command owns the scene now.
        if (gen !== exitGen) return;
        if (machine.state !== 'on-air' && machine.state !== 'playing') return;
        if (paused) {
          // D-105 — paused mid-outro: hold the half-played frame and defer the background
          // outro to resume(), so the graphic does not close while paused.
          pendingExitOutro = true;
          return;
        }
      }
      playBackgroundOutroAndSettle();
    },

    async out(_opts?: StopOptions): Promise<void> {
      if (machine.state === 'removed') return;
      presetEffectId = undefined;
      cancelFrameTransition();
      if (machine.state !== 'on-air' && machine.state !== 'playing') return;
      endRepeaterSchedules();
      silenceUpcomingAudio();
      // D-105 — COORDINATED animated exit: fade the content off FIRST, await it,
      // then (unless a stop()/play()/out() superseded this exit during the fade)
      // play the background outro and settle cleared — the background never closes
      // over fully-visible content.
      const gen = ++exitGen;
      // D-125 §D6.2 — THE ELEMENT-OUTRO SEAM. The 400 ms content fade and every element
      // outro run CONCURRENTLY, and the background waits for BOTH: a Lottie plays its own
      // authored `[outroStart → op]` (it is excluded from the fade so the two don't fight),
      // while ticker/clock/sequence roots fade as before. Background LAST — D-105's
      // content-first ordering, now honoring element-owned exits.
      // §D6.2b — finalize every cycle synchronously first (see stop() — the same
      // loop-cycle boundary race exists during this await), then route through the
      // one-shot ledger, so an out() landing during an AUTO-exit outro awaits the
      // in-flight one instead of re-driving it from `outroStart`.
      cascade(rootNode, (c) => c.markFinalCycle());
      const outroGate = playElementOutrosOnce(collectElementOutros());
      await Promise.all([fadeContentOut(OUT_FADE_MS), outroGate ?? Promise.resolve()]);
      if (gen !== exitGen) return;
      if (machine.state !== 'on-air' && machine.state !== 'playing') return;
      if (paused) {
        // Paused mid-fade — defer the background outro until resume() so the
        // graphic does not close while paused.
        pendingExitOutro = true;
        return;
      }
      playBackgroundOutroAndSettle();
    },

    pause(): void {
      if (machine.state === 'removed') return;
      paused = true;
      for (const watchdog of outroWatchdogs) watchdog.pause();
      cascade(rootNode, (c) => c.pause());
      // D-028/D-027/D-029 — freeze the crawls, clocks, and sequences (dwell
      // AND in-flight transitions) in lockstep with the frozen hold timers.
      for (const sub of subtrees) for (const t of sub.tickers) t.pause();
      for (const sub of subtrees) for (const c of sub.clocks) c.pause();
      for (const sub of subtrees) for (const s of sub.sequences) s.pause();
      for (const sub of subtrees) for (const r of sub.repeaters) r.pause();
      // D-125 §D3 — freeze the Lottie playhead in lockstep (no wall-clock drift).
      for (const sub of subtrees) for (const l of sub.lotties) l.pause();
      // D-128 §D3 — pause the <video> AND capture its clock elapsed, so resume re-seeks.
      for (const sub of subtrees) for (const v of sub.videos) v.pause();
      // `D-165` — a sound pauses where it is; a timed one's countdown holds.
      for (const sub of subtrees) for (const a of sub.audios) a.pause();
    },

    resume(): void {
      if (machine.state === 'removed') return;
      paused = false;
      for (const watchdog of outroWatchdogs) watchdog.resume();
      cascade(rootNode, (c) => c.resume());
      for (const sub of subtrees) for (const t of sub.tickers) t.resume();
      for (const sub of subtrees) for (const c of sub.clocks) c.resume();
      for (const sub of subtrees) for (const s of sub.sequences) s.resume();
      for (const sub of subtrees) for (const r of sub.repeaters) r.resume();
      // D-125 §D3 — continue the Lottie playhead from the frozen frame (a settled
      // freeze-hold stays frozen; a still-running intro / idle-loop continues).
      for (const sub of subtrees) for (const l of sub.lotties) l.resume();
      // D-128 §D3 — resume each video by RE-SEEKING to the clock-derived clip-time then
      // playing (the anti-drift re-anchor); a settled freeze-hold stays frozen.
      for (const sub of subtrees) for (const v of sub.videos) v.resume();
      for (const sub of subtrees) for (const a of sub.audios) a.resume();
      // D-105 — finish an out() exit that was deferred because pause arrived mid-fade.
      if (pendingExitOutro) {
        pendingExitOutro = false;
        playBackgroundOutroAndSettle();
      }
    },

    async next(): Promise<void> {
      if (machine.state === 'removed') return;
      // D-029 — implemented for real: dispatch to every wired scope's
      // sequence drivers, resolving immediately (a pre-run or mid-transition
      // next() is each driver's own no-op). See dispatchNext for the D-031
      // steps-model seam.
      dispatchNext();
    },

    async previous(): Promise<void> {
      if (machine.state === 'removed') return;
      for (const sub of subtrees) {
        for (const s of sub.sequences) if (!operatorFixed.has(s)) s.previous();
      }
    },

    async goTo(index: number): Promise<void> {
      if (machine.state === 'removed') return;
      for (const sub of subtrees) {
        for (const s of sub.sequences) if (!operatorFixed.has(s)) s.goTo(index);
      }
    },

    showSequenceItem(elementId: string, index: number): void {
      if (machine.state === 'removed') return;
      for (const sub of subtrees) {
        for (const s of sub.sequences) if (sequenceElementOf.get(s) === elementId) s.goTo(index);
      }
    },

    setUpcomingProgramsPreviewAudio(enabled: boolean): void {
      if (!showUpcomingProgramsSampleItems || machine.state === 'removed') return;
      upcomingProgramsPreviewAudioEnabled = enabled;
      syncUpcomingAudio();
    },

    remove(): void {
      if (machine.state === 'removed') return;
      presetEffectId = undefined;
      cancelFrameTransition();
      setNativeBorders([]);
      releaseLiveFallback();
      for (const watchdog of outroWatchdogs) watchdog.cancel();
      // D-125 §D6.4.4 — remove() is the PANIC path and stays a SYNCHRONOUS hard kill: it
      // awaits NO element outro. `destroy()` tears the Lottie players down immediately
      // (settling any in-flight `playOutro()` so a concurrent out()/stop() can't strand).
      // stop()/out() are the graceful paths that play the outro.
      // Symmetric subtree teardown (controllers, then drivers — see
      // WiredSubtree.destroy). Copy first: destroy() deregisters itself.
      for (const sub of [...subtrees]) sub.destroy();
      machine.forceTransition('removed');
      bus.clear();
      built.container.remove();
      doc.body.classList.remove('cg-pending');
      doc.body.classList.add('cg-removed');
    },

    tick(frame: number): void {
      paintEntries(allAnimated, frame);
      // D-030 — scrub parity: stamped repeater rows paint the same frame as
      // authored nested instances (their scopes aren't in the static
      // allAnimated list, so walk the live rows).
      for (const sub of subtrees) {
        for (const r of sub.repeaters) {
          r.sample(frame, scene.frameRate, sub.scope.source.lifecycle?.outPoint);
          for (const row of r.stampedRows) row.applyFrame(frame);
        }
      }
      // D-135 — position every LOTTIE at the playhead's frame. Until this landed the
      // canvas painted keyframed properties, stamped rows and lifespan gates only, so a
      // Lottie sat on its poster frame while the composition moved underneath it — the
      // canvas silently misrepresenting the composition during the one operation the
      // operator uses to judge it.
      //
      // EVERY Lottie, regardless of `drivesHold` (design §9.4 (a)). The two flags are
      // ORTHOGONAL: `drivesHold` answers "does this element gate the HOLD"; whether the
      // canvas shows its frame under the playhead is a different question. Furniture that
      // deliberately does not gate the hold is exactly what would sit frozen otherwise.
      //
      // `subtrees` (not the boot-time `lotties` union) because a repeater re-stamps fresh
      // row scopes at every play and on `setItems` — the same reason the lifespan gates
      // below iterate the live tree.
      //
      // The CARVE-OUT holds here by construction: ticker / sequence / clock drivers are
      // NOT in this loop and must never join it. They are functions of REAL time, not of
      // composition frame — there is no frame N of a crawl to show, and an invented
      // mapping would disagree with what goes on air.
      const introElapsedMs = (frame - scrubActiveIn) * scrubMsPerFrame;
      const outroElapsedMs =
        scrubOutPoint !== undefined && frame >= scrubOutPoint
          ? (frame - scrubOutPoint) * scrubMsPerFrame
          : null;
      for (const sub of subtrees) {
        for (const l of sub.lotties) l.positionAt(introElapsedMs, outroElapsedMs);
        // D-135 §5 (§9.5 answered (a), 2026-08-13) — and every VIDEO, through the same
        // elapsed pair and the same rule set: §9.4 (a) (regardless of `drivesHold`), no
        // direction special case (§9.3 (a)), the driver's own `expectedClipMs` as the one
        // mapping, `live()` inside the handle for every node access (B-137). The driver's
        // positionAt seeks a PAUSED element and skips while a seek is in flight — the
        // nearest-decodable-frame contract of §5.2–§5.3.
        for (const v of sub.videos) v.positionAt(introElapsedMs, outroElapsedMs);
      }
      applyLifespanGatesAtFrame(frame);
    },
    on(event, listener) {
      return bus.on(event, listener);
    },
  };

  return runtime;
}

/**
 * B-089 — REFRESH each reachable gate's `naturalDisplay` after the build and the initial
 * `applyScopedFieldValues`. Every gate already carries the display its builder settled on
 * (captured in `buildLayer`); this re-reads it for the scopes the D-025 NAMESPACE tree can
 * reach, because a `visibility` binding writes `style.display` directly (`bindings.ts`) and
 * the pre-B-089 gate restored that post-binding value.
 *
 * It deliberately does NOT define which gates exist: STAMPED scopes (repeater rows,
 * sequence composition items) never join `scope.children`, so this walk cannot see them —
 * which is exactly why the build-time capture is the source of truth and this is only a
 * refresh. A walk-derived gate LIST would silently omit every stamped scope.
 */
function refreshLifespanGateDisplays(root: FieldScope): void {
  for (const gate of root.lifespanGates) gate.naturalDisplay = gate.node.style.display;
  for (const child of root.children) refreshLifespanGateDisplays(child.scope);
}

/**
 * B-088 — a gate is a step function of the frame: it turns ON at `lifespan.in` and OFF
 * again at `lifespan.out + 1`. A leg `[inF, outF]` only needs a real frame-by-frame sweep
 * when one of those transitions lands INSIDE it — i.e. in `(inF, outF]`, since the
 * collapsed path already paints `outF` correctly. A trim entirely outside the leg (or
 * spanning it end to end) paints the same at every frame, so that leg still collapses.
 *
 * B-089 — takes the gate list as a parameter so each scope asks about ITS OWN trims,
 * against its own timeline's leg bounds.
 */
function lifespanGateChangesInRange(
  gates: readonly LifespanGateEntry[],
  inF: number,
  outF: number,
): boolean {
  return gates.some((gate) => {
    const turnsOnAt = gate.lifespan.in;
    const turnsOffAt = gate.lifespan.out + 1;
    return (turnsOnAt > inF && turnsOnAt <= outF) || (turnsOffAt > inF && turnsOffAt <= outF);
  });
}

function waitForFonts(doc: Document): Promise<void> {
  const fonts = (doc as Document & { fonts?: { ready: Promise<unknown> } }).fonts;
  if (!fonts?.ready) return Promise.resolve();
  return fonts.ready.then(() => undefined);
}
