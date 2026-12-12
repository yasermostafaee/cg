import {
  clonePathPoints,
  isPathKeyframeValue,
  pathVisualBBox,
  type AnchorPoint,
  type AnimatableProperty,
  type Easing,
  type Element,
  type ElementAnimation,
  type Keyframe,
  type KeyframeValue,
  type Layer,
  type PathElement,
} from '@cg/shared-schema';
import { current, set, type KeyframeRef } from '../store-core.js';
import {
  activeDocOf,
  activeLayersOf,
  freshKeyframeId,
  locate,
  withActiveLayers,
} from '../scene-doc.js';
import { normalizePathPoints } from '../element-defaults.js';
import {
  patchAnchorShape,
  removeAnchorById,
  splitSegmentAt,
  type AnchorShapePatch,
  type PathInsertSpec,
} from '../path-structure.js';
import { designerStore } from '../store.js';
import { commitToActiveCell } from './arrangements.js';
import { clampTimelineZoom } from '../timeline-zoom.js';

/**
 * Apply an immutable transform to the located element's `animation` field.
 * If the result has zero tracks, the field is removed entirely so that the
 * scene-graph doesn't carry empty `animation: { tracks: {} }` shells.
 */
function mutateAnimation(
  elementId: string,
  patch: (anim: ElementAnimation) => ElementAnimation,
): void {
  if (current.scene === null) return;
  const found = locate(current.scene, elementId);
  if (found === null) return;
  const { layer, layerIdx, elIdx } = found;
  const existing = layer.children[elIdx];
  if (existing === undefined) return;
  const base: ElementAnimation = existing.animation ?? { tracks: {} };
  const next = patch(base);
  let merged: Element;
  if (Object.keys(next.tracks).length === 0) {
    const { animation: _omit, ...rest } = existing;
    void _omit;
    merged = rest as Element;
  } else {
    merged = { ...existing, animation: next } as Element;
  }
  const nextChildren = [...layer.children];
  nextChildren[elIdx] = merged;
  const nextLayer: Layer = { ...layer, children: nextChildren };
  const nextLayers = [...activeLayersOf(current.scene)];
  nextLayers[layerIdx] = nextLayer;
  set({ scene: withActiveLayers(current.scene, nextLayers) });
}

function sameKeyframeRef(a: KeyframeRef, b: KeyframeRef): boolean {
  return a.elementId === b.elementId && a.property === b.property && a.frame === b.frame;
}

/**
 * B-062 — bake a static W/H resize into a path's POINT coordinates (anchors +
 * handle vectors scale by `next/current` on the axis), preserving the
 * size==visualBBox invariant. Idempotent per call — each gizmo-drag tick scales
 * current→next. The min clamp mirrors the size fields' non-negative meta.
 */
function bakePathSize(elementId: string, el: Element, axis: 'w' | 'h', next: number): void {
  if (el.type !== 'path') return;
  const cur = axis === 'w' ? el.transform.size.w : el.transform.size.h;
  const target = Math.max(next, 1);
  if (!(cur > 0) || Math.abs(target - cur) < 1e-9) return;
  const r = target / cur;
  const scaleAxis = (pts: readonly AnchorPoint[]): AnchorPoint[] =>
    pts.map((p) => ({
      ...p,
      x: axis === 'w' ? p.x * r : p.x,
      y: axis === 'h' ? p.y * r : p.y,
      ...(p.in !== undefined
        ? { in: { x: axis === 'w' ? p.in.x * r : p.in.x, y: axis === 'h' ? p.in.y * r : p.in.y } }
        : {}),
      ...(p.out !== undefined
        ? {
            out: {
              x: axis === 'w' ? p.out.x * r : p.out.x,
              y: axis === 'h' ? p.out.y * r : p.out.y,
            },
          }
        : {}),
    }));
  // D-110 — a static bake rescales the element's LOCAL space, so every path
  // keyframe snapshot (stored in that same space) must scale by the same
  // factor, or the resize would silently shear every keyframed shape.
  const pathTrack = el.animation?.tracks['path'];
  const animation =
    el.animation !== undefined && pathTrack !== undefined
      ? {
          animation: {
            ...el.animation,
            tracks: {
              ...el.animation.tracks,
              path: {
                keyframes: pathTrack.keyframes.map((k) =>
                  isPathKeyframeValue(k.value)
                    ? { ...k, value: { kind: 'path' as const, points: scaleAxis(k.value.points) } }
                    : k,
                ),
              },
            },
          },
        }
      : {};
  designerStore.updateElement(elementId, {
    points: scaleAxis(el.points),
    transform: {
      ...el.transform,
      size: {
        w: axis === 'w' ? target : el.transform.size.w,
        h: axis === 'h' ? target : el.transform.size.h,
      },
    },
    ...animation,
  } as Partial<Element>);
}

/**
 * D-110 structure lock (owner decision 2026-07-11) — apply a STRUCTURAL point-set
 * transform to a path's static base AND every path keyframe snapshot, then
 * re-normalize the static base (size==visualBBox at local (0,0)) and shift every
 * snapshot by the SAME local-frame delta. The normalize's position compensation
 * is an affine identity of the local→scene map, so shifting all sets together is
 * render-neutral at EVERY frame while keeping the invariant the bake, the live
 * bounds, and the hit-test rely on. One `updateElement` → one undo entry (or one
 * coalesced gesture). Defensive on malformed external sets: `apply` no-ops on a
 * set it can't transform, and a snapshot is never dropped below the schema's
 * 2-anchor minimum.
 */
function applyPathStructure(
  elementId: string,
  el: PathElement,
  apply: (points: readonly AnchorPoint[]) => AnchorPoint[],
): void {
  const newStatic = apply(el.points);
  if (newStatic.length < 2) return; // callers gate; last-ditch guard
  // The normalize shift (vmin) the static base is about to undergo — snapshots
  // must shift by the same delta to stay in the one local space.
  const vb = pathVisualBBox(newStatic, el.closed);
  const norm = normalizePathPoints({ ...el, points: newStatic });
  const pathTrack = el.animation?.tracks['path'];
  const animation =
    el.animation !== undefined && pathTrack !== undefined
      ? {
          animation: {
            ...el.animation,
            tracks: {
              ...el.animation.tracks,
              path: {
                keyframes: pathTrack.keyframes.map((k) => {
                  if (!isPathKeyframeValue(k.value)) return k;
                  const applied = apply(k.value.points);
                  if (applied.length < 2) return k; // defensive: never break min(2)
                  const points = applied.map((p) => ({ ...p, x: p.x - vb.x, y: p.y - vb.y }));
                  return { ...k, value: { kind: 'path' as const, points } };
                }),
              },
            },
          },
        }
      : {};
  designerStore.updateElement(elementId, {
    points: norm.points,
    transform: norm.transform,
    ...animation,
  } as Partial<Element>);
}

/** Locate a path element for the D-110 structural actions (null otherwise). */
function locatePath(elementId: string): PathElement | null {
  if (current.scene === null) return null;
  const found = locate(current.scene, elementId);
  const el = found?.layer.children[found.elIdx];
  return el !== undefined && el.type === 'path' ? el : null;
}

/** After a keyframe moves frame, keep the selection (primary + set) pointing at it. */
function syncSelectionAfterMove(
  elementId: string,
  property: AnimatableProperty,
  fromFrame: number,
  toFrame: number,
): void {
  const matches = (r: KeyframeRef): boolean =>
    r.elementId === elementId && r.property === property && r.frame === fromFrame;
  const sk = current.selectedKeyframe;
  if (sk === null && current.selectedKeyframes.length === 0) return;
  const moved: KeyframeRef = { elementId, property, frame: toFrame };
  set({
    selectedKeyframe: sk !== null && matches(sk) ? moved : sk,
    selectedKeyframes: current.selectedKeyframes.map((r) => (matches(r) ? moved : r)),
  });
}

/**
 * Timeline / keyframes slice — the authoring playhead (`currentFrame`) + lane
 * zoom, the per-property keyframe CRUD (upsert / move / move-by-id / remove),
 * the keyframe selection + inspector toggles, per-keyframe value/easing/bézier
 * edits, and the track-aware `commitAnimatable` routing (keyframe when the
 * property is animated, else the element's static value via
 * `writeStaticAnimatable`). Cross-slice: the static-write + commit routing reach
 * the elements slice's `updateElement`/`updateTransform` through `designerStore`.
 * See `state/README.md`.
 */
export const timelineSlice = {
  /** B-416 — zoom far enough for frame-by-frame inspection, scaled to the active duration. */
  setTimelineZoom(z: number): void {
    const range =
      current.scene === null ? { in: 0, out: 300 } : activeDocOf(current.scene).frameRange;
    const clamped = clampTimelineZoom(z, range.in, range.out);
    if (clamped === current.timelineZoom) return;
    set({ timelineZoom: clamped });
  },

  /** D-175 — select and start/pause/settle one of the two canvas playback paths. */
  setTimelinePlayback(mode: 'lifecycle' | 'playhead' | null, playing: boolean): void {
    const nextPlaying = mode === null ? false : playing;
    if (current.timelinePlaybackMode === mode && current.timelinePlaying === nextPlaying) {
      return;
    }
    set({ timelinePlaybackMode: mode, timelinePlaying: nextPlaying, timelineSeeked: false });
  },

  /** `DELTA-RUN-NEXT-VERSION-01-G` — the one sound switch, shared by the timeline and the Preview. */
  setSoundMuted(muted: boolean): void {
    if (current.soundMuted === muted) return;
    set({ soundMuted: muted });
  },

  /** `DELTA-RUN-NEXT-VERSION-01-H` — show a countdown's step on the canvas (`null` — live). */
  setStepRehearsal(rehearsal: { clockId: string; step: 'before' | number } | null): void {
    const was = current.stepRehearsal;
    if (was?.clockId === rehearsal?.clockId && was?.step === rehearsal?.step) return;
    set({ stepRehearsal: rehearsal });
  },

  /** `DELTA-RUN-NEXT-VERSION-01-H` — open the Steps dialog on a countdown (filtered to an element). */
  openStepsDialog(clockId: string, filter: string | null = null): void {
    set({ stepsDialog: { clockId, filter } });
  },

  /** Close the Steps dialog; the canvas goes back to live. */
  closeStepsDialog(): void {
    if (current.stepsDialog === null && current.stepRehearsal === null) return;
    set({ stepsDialog: null, stepRehearsal: null });
  },

  /** Move the authoring cursor frame, clamped to the scene's frame range. */
  setCurrentFrame(frame: number, source: 'transport' | 'seek' = 'transport'): void {
    if (current.scene === null) return;
    const { in: lo, out: hi } = activeDocOf(current.scene).frameRange;
    const clamped = Math.max(lo, Math.min(hi, Math.round(frame)));
    const timelineSeeked = source === 'seek';
    if (clamped === current.currentFrame && current.timelineSeeked === timelineSeeked) return;
    set({ currentFrame: clamped, timelineSeeked });
  },

  /**
   * Insert (or replace, on frame collision) a keyframe on the given
   * property's track. Auto-creates `animation.tracks[property]` when the
   * track doesn't yet exist. Easing defaults to `linear`.
   */
  upsertKeyframe(
    elementId: string,
    property: AnimatableProperty,
    frame: number,
    value: KeyframeValue,
    easing: Easing = 'linear',
  ): void {
    mutateAnimation(elementId, (anim) => {
      const existing = anim.tracks[property];
      const next: Keyframe = { id: freshKeyframeId(), frame, value, easing };
      if (existing === undefined) {
        return { ...anim, tracks: { ...anim.tracks, [property]: { keyframes: [next] } } };
      }
      const filtered = existing.keyframes.filter((k) => k.frame !== frame);
      const inserted = [...filtered, next].sort((a, b) => a.frame - b.frame);
      return { ...anim, tracks: { ...anim.tracks, [property]: { keyframes: inserted } } };
    });
  },

  /**
   * Move an existing keyframe to a new frame. If a keyframe already sits at
   * `toFrame`, the moved one wins and the displaced one is dropped. No-op if
   * `fromFrame` has no keyframe on this property.
   */
  moveKeyframe(
    elementId: string,
    property: AnimatableProperty,
    fromFrame: number,
    toFrame: number,
  ): void {
    if (fromFrame === toFrame) return;
    let actuallyMoved = false;
    mutateAnimation(elementId, (anim) => {
      const existing = anim.tracks[property];
      if (existing === undefined) return anim;
      const target = existing.keyframes.find((k) => k.frame === fromFrame);
      if (target === undefined) return anim;
      const without = existing.keyframes.filter(
        (k) => k.frame !== fromFrame && k.frame !== toFrame,
      );
      const moved: Keyframe = { ...target, frame: toFrame };
      const next = [...without, moved].sort((a, b) => a.frame - b.frame);
      actuallyMoved = true;
      return { ...anim, tracks: { ...anim.tracks, [property]: { keyframes: next } } };
    });
    if (actuallyMoved) syncSelectionAfterMove(elementId, property, fromFrame, toFrame);
  },

  /**
   * Move a specific keyframe (by id) to a new frame WITHOUT displacing any
   * keyframe already sitting there — so dragging a point onto another keeps
   * both, and you can stack several on one frame (an instant step). Used by
   * the timeline drag; the frame-based `moveKeyframe` (overwrite-on-collision)
   * stays for the Keyframe Inspector's frame field.
   */
  moveKeyframeById(
    elementId: string,
    property: AnimatableProperty,
    keyframeId: string,
    toFrame: number,
  ): void {
    let oldFrame: number | null = null;
    mutateAnimation(elementId, (anim) => {
      const existing = anim.tracks[property];
      if (existing === undefined) return anim;
      const target = existing.keyframes.find((k) => k.id === keyframeId);
      if (target === undefined || target.frame === toFrame) return anim;
      oldFrame = target.frame;
      // Stable sort keeps relative order of same-frame points, so the step
      // direction stays defined.
      const next = existing.keyframes
        .map((k) => (k.id === keyframeId ? { ...k, frame: toFrame } : k))
        .sort((a, b) => a.frame - b.frame);
      return { ...anim, tracks: { ...anim.tracks, [property]: { keyframes: next } } };
    });
    // Frame-based selection follows the dragged point.
    if (oldFrame !== null) syncSelectionAfterMove(elementId, property, oldFrame, toFrame);
  },

  /**
   * Remove a keyframe by frame index. If it was the last keyframe in its
   * track, the track entry is dropped (the schema requires `min(1)`); if it
   * was the last track in the element's animation, the `animation` field is
   * removed entirely.
   */
  removeKeyframe(elementId: string, property: AnimatableProperty, frame: number): void {
    mutateAnimation(elementId, (anim) => {
      const existing = anim.tracks[property];
      if (existing === undefined) return anim;
      const filtered = existing.keyframes.filter((k) => k.frame !== frame);
      const tracks: ElementAnimation['tracks'] = { ...anim.tracks };
      if (filtered.length === 0) {
        delete tracks[property];
      } else {
        tracks[property] = { keyframes: filtered };
      }
      return { ...anim, tracks };
    });
    // Drop any selection refs that pointed at the removed keyframe.
    const removed: KeyframeRef = { elementId, property, frame };
    const nextList = current.selectedKeyframes.filter((r) => !sameKeyframeRef(r, removed));
    if (nextList.length !== current.selectedKeyframes.length || current.selectedKeyframe !== null) {
      const primaryGone =
        current.selectedKeyframe !== null && sameKeyframeRef(current.selectedKeyframe, removed);
      set({
        selectedKeyframes: nextList,
        selectedKeyframe: primaryGone
          ? (nextList[nextList.length - 1] ?? null)
          : current.selectedKeyframe,
        keyframeInspectorOpen: nextList.length > 0 ? current.keyframeInspectorOpen : false,
      });
    }
  },

  /**
   * Remove an element's ENTIRE keyframe track for a property (every keyframe),
   * pruning the `animation` field when no tracks remain. Used when a fill/colour
   * mode change makes the property non-keyframe-able (B-014) — the orphaned track
   * must not keep animating once the diamond is gone. No-op when there is no track.
   * Clears any selection refs that pointed at the removed track so the keyframe
   * inspector doesn't dangle. Wrap in `runAsSingleHistoryEntry` with the mode change
   * for one-undo recovery.
   */
  clearKeyframeTrack(elementId: string, property: AnimatableProperty): void {
    let hadTrack = false;
    mutateAnimation(elementId, (anim) => {
      if (anim.tracks[property] === undefined) return anim;
      hadTrack = true;
      const tracks: ElementAnimation['tracks'] = { ...anim.tracks };
      delete tracks[property];
      return { ...anim, tracks };
    });
    if (!hadTrack) return;
    // Drop selection refs that pointed at ANY keyframe of the removed track.
    const refsTrack = (r: KeyframeRef): boolean =>
      r.elementId === elementId && r.property === property;
    const nextList = current.selectedKeyframes.filter((r) => !refsTrack(r));
    const primaryGone = current.selectedKeyframe !== null && refsTrack(current.selectedKeyframe);
    if (nextList.length !== current.selectedKeyframes.length || primaryGone) {
      set({
        selectedKeyframes: nextList,
        selectedKeyframe: primaryGone
          ? (nextList[nextList.length - 1] ?? null)
          : current.selectedKeyframe,
        keyframeInspectorOpen: nextList.length > 0 ? current.keyframeInspectorOpen : false,
      });
    }
  },

  /**
   * Copy an element's ENTIRE keyframe track from one property to another — the
   * border-radius uniform↔per-corner migration (B-015). Each keyframe is deep-cloned
   * with a FRESH id (`{ ...k, id: freshKeyframeId() }`) so one source can fan into
   * several destination tracks without id collisions; frame / value / easing / bezier
   * survive via the spread. Overwrites any existing `to` track. No-op when `from` has
   * no keyframes. Wrap in `runAsSingleHistoryEntry` with the value-shape change for
   * one-undo recovery.
   */
  copyKeyframeTrack(elementId: string, from: AnimatableProperty, to: AnimatableProperty): void {
    mutateAnimation(elementId, (anim) => {
      const src = anim.tracks[from];
      if (src === undefined || src.keyframes.length === 0) return anim;
      const keyframes: Keyframe[] = src.keyframes.map((k) => ({ ...k, id: freshKeyframeId() }));
      return { ...anim, tracks: { ...anim.tracks, [to]: { keyframes } } };
    });
  },

  /**
   * D-110 structure lock — insert ONE anchor (the caller-minted shared `id`)
   * into segment `segIndex` at parametric `t`, on the static base AND every
   * path keyframe snapshot: each set's OWN cubic is evaluated at `t`, so the
   * anchor sits on the corresponding segment everywhere and (id-shared) tweens
   * between keyframes. `spec` shapes it per set (corner / drag-defined smooth /
   * per-set tangent smooth — see `path-structure.ts`).
   */
  insertPathAnchorAll(
    elementId: string,
    segIndex: number,
    t: number,
    id: string,
    spec: PathInsertSpec,
  ): void {
    const el = locatePath(elementId);
    if (el === null) return;
    applyPathStructure(elementId, el, (pts) => splitSegmentAt(pts, segIndex, t, id, spec));
  },

  /**
   * D-110 structure lock — remove the anchor `id` from the static base AND
   * every path keyframe snapshot. Below 2 remaining anchors the WHOLE element
   * is removed (the D-109 rule, now across all keyframes).
   */
  removePathAnchorAll(elementId: string, anchorId: string): void {
    const el = locatePath(elementId);
    if (el === null) return;
    if (removeAnchorById(el.points, anchorId).length < 2) {
      designerStore.removeElement(elementId);
      return;
    }
    applyPathStructure(elementId, el, (pts) => removeAnchorById(pts, anchorId));
  },

  /**
   * D-110 structure lock — patch one anchor's `smooth` flag / handle deltas on
   * the static base AND every snapshot. Used for the Alt-break propagation
   * (the FLAG is structure and propagates; when the patch carries no handle
   * fields, each keyframe's handle VALUES stay its own) and for streaming the
   * Ctrl-drag smooth insert's mirrored handles into every set.
   */
  setPathAnchorShapeAll(elementId: string, anchorId: string, patch: AnchorShapePatch): void {
    const el = locatePath(elementId);
    if (el === null) return;
    applyPathStructure(elementId, el, (pts) => patchAnchorShape(pts, anchorId, patch));
  },

  /**
   * Commit a value for an animatable numeric property. The "track-aware"
   * routing rule (D-006):
   *
   *   - If a track already exists for this property on this element
   *     (i.e. the operator has set at least one keyframe for it), the
   *     edit lands as a keyframe at `currentFrame` — replacing the
   *     existing keyframe on that frame, or inserting a new one when
   *     the playhead is off any existing keyframe. This is what builds
   *     the animation when the operator e.g. drags the shape after
   *     adding a position.x keyframe.
   *   - Otherwise the property has never been animated, so the edit
   *     flows to the element's static value as before.
   */
  commitAnimatable(elementId: string, property: AnimatableProperty, value: KeyframeValue): void {
    if (current.scene === null) return;
    // 🔴 D-154 — with an arrangement active, a BOX's geometry belongs to that arrangement's
    // CELL, not to the element's transform. Intercepted HERE because this is the one
    // chokepoint every geometry edit passes through: the gizmo drag, the gizmo resize, the
    // group move and the Transform panel's number fields. One intercept is what makes "the
    // gizmo and the CELLS fields are two views of one value" true by construction rather
    // than by four call sites remembering to agree.
    if (commitToActiveCell(elementId, property, value)) return;
    const found = locate(current.scene, elementId);
    if (found === null) return;
    const el = found.layer.children[found.elIdx];
    if (el === undefined) return;
    const track = el.animation?.tracks[property];
    const hasTrack = (track?.keyframes.length ?? 0) > 0;
    if (hasTrack) {
      designerStore.upsertKeyframe(elementId, property, current.currentFrame, value);
      return;
    }
    designerStore.writeStaticAnimatable(elementId, property, value);
  },

  /**
   * Set the keyframe selection (the yellow-diamond highlight). Closes
   * the dedicated Keyframe Inspector if it was open for a different
   * point, so that single-clicking a new diamond doesn't keep showing
   * a stale detail view.
   */
  setSelectedKeyframe(key: KeyframeRef | null): void {
    const cur = current.selectedKeyframe;
    const keepOpen =
      current.keyframeInspectorOpen && key !== null && cur !== null && sameKeyframeRef(cur, key);
    set({
      selectedKeyframe: key,
      selectedKeyframes: key === null ? [] : [key],
      keyframeInspectorOpen: keepOpen,
    });
  },

  /** Open the right-side Keyframe Inspector for a single point (single-click). */
  openKeyframeInspector(key: KeyframeRef): void {
    set({ selectedKeyframe: key, selectedKeyframes: [key], keyframeInspectorOpen: true });
  },

  /**
   * Toggle a keyframe in the multi-selection (shift / ctrl-click) and keep the
   * Keyframe Inspector open. Multiple selected points share batch easing edits.
   */
  addKeyframeToSelection(key: KeyframeRef): void {
    const exists = current.selectedKeyframes.some((r) => sameKeyframeRef(r, key));
    const nextList = exists
      ? current.selectedKeyframes.filter((r) => !sameKeyframeRef(r, key))
      : [...current.selectedKeyframes, key];
    set({
      selectedKeyframes: nextList,
      selectedKeyframe: exists ? (nextList[nextList.length - 1] ?? null) : key,
      keyframeInspectorOpen: nextList.length > 0,
    });
  },

  /** Close the right-side Keyframe Inspector (selection is preserved). */
  closeKeyframeInspector(): void {
    if (!current.keyframeInspectorOpen) return;
    set({ keyframeInspectorOpen: false });
  },

  /** Update an existing keyframe's value in place (no frame change). */
  setKeyframeValue(
    elementId: string,
    property: AnimatableProperty,
    frame: number,
    value: KeyframeValue,
  ): void {
    mutateAnimation(elementId, (anim) => {
      const existing = anim.tracks[property];
      if (existing === undefined) return anim;
      const updated = existing.keyframes.map((k) => (k.frame === frame ? { ...k, value } : k));
      return { ...anim, tracks: { ...anim.tracks, [property]: { keyframes: updated } } };
    });
  },

  /** Update an existing keyframe's easing. */
  setKeyframeEasing(
    elementId: string,
    property: AnimatableProperty,
    frame: number,
    easing: Easing,
  ): void {
    mutateAnimation(elementId, (anim) => {
      const existing = anim.tracks[property];
      if (existing === undefined) return anim;
      const updated = existing.keyframes.map((k) => (k.frame === frame ? { ...k, easing } : k));
      return { ...anim, tracks: { ...anim.tracks, [property]: { keyframes: updated } } };
    });
  },

  /**
   * Set (or clear) an existing keyframe's custom cubic-bézier easing. Passing a
   * tuple makes the runtime ease through that curve; passing null reverts to
   * the named `easing`. The two time components are clamped to [0, 1].
   */
  setKeyframeBezier(
    elementId: string,
    property: AnimatableProperty,
    frame: number,
    bezier: readonly [number, number, number, number] | null,
  ): void {
    const clamped: [number, number, number, number] | null =
      bezier === null
        ? null
        : [
            Math.max(0, Math.min(1, bezier[0])),
            bezier[1],
            Math.max(0, Math.min(1, bezier[2])),
            bezier[3],
          ];
    mutateAnimation(elementId, (anim) => {
      const existing = anim.tracks[property];
      if (existing === undefined) return anim;
      const updated = existing.keyframes.map((k) => {
        if (k.frame !== frame) return k;
        if (clamped === null) {
          const next = { ...k };
          delete next.bezier;
          return next;
        }
        return { ...k, bezier: clamped };
      });
      return { ...anim, tracks: { ...anim.tracks, [property]: { keyframes: updated } } };
    });
  },

  /**
   * Write the static value for an animatable property, bypassing the
   * keyframe branch. Used by `commitAnimatable` and by tests; the timeline's
   * "read current value" helper also pairs with this.
   */
  writeStaticAnimatable(
    elementId: string,
    property: AnimatableProperty,
    value: KeyframeValue,
  ): void {
    if (current.scene === null) return;
    const found = locate(current.scene, elementId);
    if (found === null) return;
    const el = found.layer.children[found.elIdx];
    if (el === undefined) return;
    const tx = el.transform;
    // The whole transform / numeric branch only handles numbers — the
    // color cases at the bottom of this switch handle strings.
    const numeric = typeof value === 'number' ? value : 0;
    // D-110 — the path snapshot writes the element's static points through the
    // normalize route (bbox reframe, size==visualBBox). Reached when the LAST
    // path keyframe was removed and an edit flows static again; the PathEditor
    // itself routes through `commitAnimatable`.
    if (property === 'path') {
      if (el.type !== 'path' || !isPathKeyframeValue(value) || value.points.length < 2) return;
      const next = normalizePathPoints({ ...el, points: clonePathPoints(value.points) });
      designerStore.updateElement(elementId, {
        points: next.points,
        transform: next.transform,
      } as Partial<Element>);
      return;
    }
    // D-056 — `stroke` is a box property: shape, text and path only (B-051 — the
    // D-109 `path` carries a real stroke; it was left out of this guard, so every
    // Path Style stroke edit silently no-oped). The content-driven kinds
    // (ticker/clock/sequence) carry no box, so a static stroke write is a no-op
    // for them (strict — prevents writing dead `stroke` data to those kinds).
    const boxKind = el.type === 'shape' || el.type === 'text' || el.type === 'path';
    switch (property) {
      case 'position.x':
        designerStore.updateTransform(elementId, { position: { ...tx.position, x: numeric } });
        return;
      case 'position.y':
        designerStore.updateTransform(elementId, { position: { ...tx.position, y: numeric } });
        return;
      case 'size.w':
        // B-062 (owner model) — a STATIC path resize BAKES the scale into the
        // point coordinates (like a rectangle's corners), keeping the
        // size==visualBBox invariant so a later anchor-drag normalize never
        // snaps the shape back. size.* KEYFRAMES are untouched (the keyframe
        // branch above) — animated size stays a render stretch.
        if (el.type === 'path') {
          bakePathSize(elementId, el, 'w', numeric);
          return;
        }
        designerStore.updateTransform(elementId, { size: { ...tx.size, w: numeric } });
        return;
      case 'size.h':
        if (el.type === 'path') {
          bakePathSize(elementId, el, 'h', numeric);
          return;
        }
        designerStore.updateTransform(elementId, { size: { ...tx.size, h: numeric } });
        return;
      case 'scale.x':
        designerStore.updateTransform(elementId, { scale: { ...tx.scale, x: numeric } });
        return;
      case 'scale.y':
        designerStore.updateTransform(elementId, { scale: { ...tx.scale, y: numeric } });
        return;
      case 'rotation':
        designerStore.updateTransform(elementId, { rotation: numeric });
        return;
      case 'opacity':
        designerStore.updateElement(elementId, { opacity: numeric } as Partial<Element>);
        return;
      // D-010 / D-042 — border radius. `cornerRadius` is the uniform value; the
      // per-corner sub-props each write one corner of the [tl,tr,br,bl] tuple.
      case 'cornerRadius':
        designerStore.updateElement(elementId, {
          cornerRadius: numeric,
        } as unknown as Partial<Element>);
        return;
      case 'cornerRadius.tl':
      case 'cornerRadius.tr':
      case 'cornerRadius.br':
      case 'cornerRadius.bl': {
        const cur = (el as { cornerRadius?: number | [number, number, number, number] })
          .cornerRadius;
        const tuple: [number, number, number, number] = Array.isArray(cur)
          ? [cur[0], cur[1], cur[2], cur[3]]
          : typeof cur === 'number'
            ? [cur, cur, cur, cur]
            : [0, 0, 0, 0];
        const idx =
          property === 'cornerRadius.tl'
            ? 0
            : property === 'cornerRadius.tr'
              ? 1
              : property === 'cornerRadius.br'
                ? 2
                : 3;
        tuple[idx] = numeric;
        designerStore.updateElement(elementId, {
          cornerRadius: tuple,
        } as unknown as Partial<Element>);
        return;
      }
      case 'stroke.width': {
        if (!boxKind) return;
        const stroke = {
          ...((el as { stroke?: { color: string; width: number } }).stroke ?? {
            color: '#000000',
            width: 0,
          }),
          width: numeric,
        };
        designerStore.updateElement(elementId, { stroke } as unknown as Partial<Element>);
        return;
      }
      case 'stroke.dash': {
        if (!boxKind) return;
        const base = (el as { stroke?: { color: string; width: number } }).stroke ?? {
          color: '#000000',
          width: 0,
        };
        const stroke = { ...base, dash: numeric > 0 ? [numeric] : [] };
        designerStore.updateElement(elementId, { stroke } as unknown as Partial<Element>);
        return;
      }
      case 'shadow.offsetX':
      case 'shadow.offsetY':
      case 'shadow.blur': {
        const field =
          property === 'shadow.offsetX'
            ? 'offsetX'
            : property === 'shadow.offsetY'
              ? 'offsetY'
              : 'blur';
        if (el.type === 'shape') {
          const base = el.shadow ?? { offsetX: 0, offsetY: 0, blur: 0, color: '#000000' };
          const shadow = { ...base, [field]: numeric };
          designerStore.updateElement(elementId, { shadow } as unknown as Partial<Element>);
        } else if (
          // D-052 — text + the time-driven kinds all carry `textShadow`.
          el.type === 'text' ||
          el.type === 'ticker' ||
          el.type === 'clock' ||
          el.type === 'sequence'
        ) {
          const base = el.textShadow ?? { offsetX: 0, offsetY: 0, blur: 0, color: '#000000' };
          const textShadow = { ...base, [field]: numeric };
          designerStore.updateElement(elementId, { textShadow } as unknown as Partial<Element>);
        }
        return;
      }
      // D-043 / B-018 — the box-shadow spread (the CSS 4th length). `shadow.spread` is the
      // shape's box-shadow spread; `boxShadow.spread` is the text box-shadow spread — BOTH
      // write `el.shadow.spread` (the text box-shadow lives on `el.shadow`, like the shape's,
      // distinct from the `el.textShadow` glyph shadow). A NEGATIVE spread (shrink) is valid —
      // no clamp. (B-018: these cases were missing, so a static Spread edit never wrote.)
      case 'shadow.spread':
      case 'boxShadow.spread': {
        const base = (
          el as {
            shadow?: {
              offsetX: number;
              offsetY: number;
              blur: number;
              color: string;
              spread?: number;
              inset?: boolean;
            };
          }
        ).shadow ?? { offsetX: 0, offsetY: 0, blur: 0, color: '#000000' };
        designerStore.updateElement(elementId, {
          shadow: { ...base, spread: numeric },
        } as unknown as Partial<Element>);
        return;
      }
      case 'filter.blur':
      case 'filter.brightness':
      case 'filter.contrast':
      case 'filter.grayscale':
      case 'filter.hueRotate':
      case 'filter.invert':
      case 'filter.opacity':
      case 'filter.saturate':
      case 'filter.sepia': {
        const key = property.slice('filter.'.length);
        const base = el.filter ?? {};
        const filter = { ...base, [key]: numeric };
        designerStore.updateElement(elementId, { filter } as unknown as Partial<Element>);
        return;
      }
      case 'font.size':
      case 'font.lineHeight':
      case 'font.letterSpacing': {
        if (el.type !== 'text') return;
        const key = property.slice('font.'.length);
        const font = { ...el.font, [key]: numeric };
        designerStore.updateElement(elementId, { font } as unknown as Partial<Element>);
        return;
      }
      case 'padding':
        if (el.type !== 'text') return;
        designerStore.updateElement(elementId, { padding: numeric } as Partial<Element>);
        return;
      case 'padding.top':
      case 'padding.right':
      case 'padding.bottom':
      case 'padding.left': {
        // D-056 — box padding is text-only again (content-driven kinds carry no box).
        if (el.type !== 'text') return;
        const key = property.slice('padding.'.length);
        const base =
          typeof el.padding === 'number'
            ? {
                top: el.padding,
                right: el.padding,
                bottom: el.padding,
                left: el.padding,
              }
            : (el.padding ?? { top: 0, right: 0, bottom: 0, left: 0 });
        const padding = { ...base, [key]: numeric };
        designerStore.updateElement(elementId, { padding } as unknown as Partial<Element>);
        return;
      }
      // D-010 colour properties (value is a hex string). B-051 — `path` fills like
      // a shape (the Path Style FillField routes solid colours through here).
      case 'fill.color': {
        if ((el.type !== 'shape' && el.type !== 'path') || typeof value !== 'string') return;
        designerStore.updateElement(elementId, {
          fill: { kind: 'solid', color: value },
        } as Partial<Element>);
        return;
      }
      case 'stroke.color': {
        if (!boxKind || typeof value !== 'string') return;
        const base = (el as { stroke?: { color: string; width: number } }).stroke ?? {
          width: 0,
          color: '#000000',
        };
        const stroke = { ...base, color: value };
        designerStore.updateElement(elementId, { stroke } as unknown as Partial<Element>);
        return;
      }
      case 'shadow.color': {
        if (typeof value !== 'string') return;
        if (el.type === 'shape') {
          const base = el.shadow ?? { offsetX: 0, offsetY: 0, blur: 0, color: '#000000' };
          designerStore.updateElement(elementId, {
            shadow: { ...base, color: value },
          } as unknown as Partial<Element>);
        } else if (
          // D-052 — text + the time-driven kinds all carry `textShadow`.
          el.type === 'text' ||
          el.type === 'ticker' ||
          el.type === 'clock' ||
          el.type === 'sequence'
        ) {
          const base = el.textShadow ?? { offsetX: 0, offsetY: 0, blur: 0, color: '#000000' };
          designerStore.updateElement(elementId, {
            textShadow: { ...base, color: value },
          } as unknown as Partial<Element>);
        }
        return;
      }
      // D-057 — the text element's BOX shadow (box-shadow) writes `el.shadow`, distinct
      // from the `shadow.*` text-shadow above.
      case 'boxShadow.offsetX':
      case 'boxShadow.offsetY':
      case 'boxShadow.blur': {
        if (el.type !== 'text') return;
        const field =
          property === 'boxShadow.offsetX'
            ? 'offsetX'
            : property === 'boxShadow.offsetY'
              ? 'offsetY'
              : 'blur';
        const base = el.shadow ?? { offsetX: 0, offsetY: 0, blur: 0, color: '#000000' };
        designerStore.updateElement(elementId, {
          shadow: { ...base, [field]: numeric },
        } as unknown as Partial<Element>);
        return;
      }
      case 'boxShadow.color': {
        if (el.type !== 'text' || typeof value !== 'string') return;
        const base = el.shadow ?? { offsetX: 0, offsetY: 0, blur: 0, color: '#000000' };
        designerStore.updateElement(elementId, {
          shadow: { ...base, color: value },
        } as unknown as Partial<Element>);
        return;
      }
      case 'text.color': {
        // D-052 — text + the time-driven kinds (the static lives in `el.color`).
        if (
          !(
            el.type === 'text' ||
            el.type === 'ticker' ||
            el.type === 'clock' ||
            el.type === 'sequence'
          ) ||
          typeof value !== 'string'
        )
          return;
        designerStore.updateElement(elementId, { color: value } as Partial<Element>);
        return;
      }
      case 'backgroundColor': {
        // D-056 — text-only again (content-driven kinds carry no box background).
        if (el.type !== 'text' || typeof value !== 'string') return;
        designerStore.updateElement(elementId, {
          backgroundColor: value,
        } as unknown as Partial<Element>);
        return;
      }
      default:
        return;
    }
  },
} as const;
