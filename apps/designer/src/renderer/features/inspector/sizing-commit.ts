import { autoTextAnchorFraction, type Element, type TextElement } from '@cg/shared-schema';
import { locate } from '../../state/scene-doc.js';
import { renderedTransformAt } from '../../state/slices/arrangements.js';
import { designerStore } from '../../state/store.js';
import { measureElementSceneSize } from '../canvas/measure-element.js';

/**
 * D-046 — the sizing=auto guard. Switching a text element to Auto makes its box
 * content-driven, so any size keyframes (`size.w` / `size.h`) become meaningless
 * (the runtime ignores them). To never silently destroy data, the toggle warns +
 * confirms first (see `SizingAutoConfirmModal`); these helpers are the store side.
 *
 * Mirrors `fill-commit.ts` (B-014): a discrete mode change + a keyframe-track delete
 * applied as ONE undo step via `runAsSingleHistoryEntry`.
 */

/** True when the element has keyframes on its size track (mirrors `off-frame.ts` `hasGeometryAnimation`, narrowed to size). */
export function hasSizeKeyframes(el: Element): boolean {
  const tracks = el.animation?.tracks;
  if (tracks === undefined) return false;
  return tracks['size.w'] !== undefined || tracks['size.h'] !== undefined;
}

/**
 * D-227 — the stored X and each animated X use the same local box reference.
 * Translate them together without changing frame times, easing or the transform pivot.
 */
function shiftTextOrigin(
  el: TextElement,
  dx: number,
  size = el.transform.size,
): Partial<TextElement> {
  const { position } = el.transform;
  const transform = { ...el.transform, size, position: { ...position, x: position.x + dx } };
  const animation = el.animation;
  const track = animation?.tracks['position.x'];
  if (dx === 0 || !animation || !track) return { transform };
  const keyframes = track.keyframes.map((key) =>
    typeof key.value === 'number' ? { ...key, value: key.value + dx } : key,
  );
  return {
    transform,
    animation: {
      ...animation,
      tracks: { ...animation.tracks, 'position.x': { ...track, keyframes } },
    },
  };
}

export function setAutoTextAnchor(
  el: TextElement,
  autoSizeAnchor: NonNullable<TextElement['autoSizeAnchor']>,
): void {
  if (el.fitMode !== 'autosize' || el.autoSizeAnchor === autoSizeAnchor) return;
  const width = measureElementSceneSize(el.id)?.w ?? el.transform.size.w;
  const next = autoTextAnchorFraction({ direction: el.direction, autoSizeAnchor });
  const dx = (next - autoTextAnchorFraction(el)) * width;
  designerStore.runAsSingleHistoryEntry(() => {
    designerStore.updateElement(el.id, { ...shiftTextOrigin(el, dx), autoSizeAnchor });
  });
}

/**
 * Switch text element(s) to Auto, deleting their `size.w` / `size.h` keyframe tracks
 * as a SINGLE undo step (one Ctrl+Z restores both `fixed` and the keyframes). Safe for
 * one id or many. Pin the chosen point of the current Fixed box before it hugs the text.
 */
export function switchTextToAutoSize(ids: readonly string[]): void {
  const { scene, currentFrame } = designerStore.get();
  if (scene === null) return;
  designerStore.runAsSingleHistoryEntry(() => {
    for (const id of ids) {
      const found = locate(scene, id);
      const el = found?.layer.children[found.elIdx];
      if (el?.type !== 'text' || el.fitMode === 'autosize') continue;
      const dx = autoTextAnchorFraction(el) * renderedTransformAt(el, currentFrame).size.w;
      designerStore.updateElement(id, { ...shiftTextOrigin(el, dx), fitMode: 'autosize' });
      designerStore.clearKeyframeTrack(id, 'size.w');
      designerStore.clearKeyframeTrack(id, 'size.h');
    }
  });
}

/**
 * Switch a text element back to Fixed. D-046 §E — commit the CURRENT measured hug
 * size into `transform.size` ONCE at the transition so the box stays where the
 * operator sees it (no snap-back to the pre-Auto size). This is the single sanctioned
 * exception to §C's no-write-back rule — a discrete user action, one write, no loop.
 * Falls back to the existing `transform.size` when no measurement is available.
 */
export function switchTextToFixedSize(el: TextElement): void {
  if (el.fitMode !== 'autosize') return;
  const size = measureElementSceneSize(el.id) ?? el.transform.size;
  const dx = -autoTextAnchorFraction(el) * size.w;
  designerStore.runAsSingleHistoryEntry(() => {
    designerStore.updateElement(el.id, { ...shiftTextOrigin(el, dx, size), fitMode: 'fixed' });
  });
}
