import { backgroundCropBounds, type BackgroundCrop } from './background-key.js';
import { clampCrop, type CropRect } from './video-convert-args.js';

export const CROP_RATIOS = [
  ['1:1', 1],
  ['16:9', 16 / 9],
  ['9:16', 9 / 16],
  ['4:3', 4 / 3],
  ['3:4', 3 / 4],
] as const;
export type ImageCrop = BackgroundCrop & {
  lock?: { label: string; ratio: number };
};
export type CropDragMode = 'move' | 'nw' | 'ne' | 'sw' | 'se';

export function normalizedCrop(rect: CropRect, width: number, height: number): BackgroundCrop {
  return {
    left: rect.x / width,
    top: rect.y / height,
    width: rect.width / width,
    height: rect.height / height,
  };
}

// Keep the requested dimension where possible. If either edge hits the
// source, constrain the pair together, then round once to whole pixels.
function sizeAtRatio(width: number, ratio: number, maxW: number, maxH: number) {
  const w = Math.min(maxW, maxH * ratio, Math.max(1, width));
  return {
    width: Math.max(1, Math.round(w)),
    height: Math.max(1, Math.round(w / ratio)),
  };
}

/** Fit inside the relative selection on each frame (including mixed aspect ratios).
 * Never re-shrink a crop whose only difference comes from whole-pixel rounding. */
export function imageCropBounds(
  width: number,
  height: number,
  crop: ImageCrop | null,
): BackgroundCrop {
  const rect = backgroundCropBounds(width, height, crop);
  const ratio = crop?.lock?.ratio;
  if (ratio === undefined || Math.abs(rect.width - rect.height * ratio) <= Math.max(1, ratio) / 2)
    return rect;
  const size = sizeAtRatio(rect.width, ratio, rect.width, rect.height);
  return {
    left: rect.left + Math.round((rect.width - size.width) / 2),
    top: rect.top + Math.round((rect.height - size.height) / 2),
    ...size,
  };
}

export function changeCropRatio(
  crop: ImageCrop,
  label: string,
  width: number,
  height: number,
): ImageCrop {
  const current = imageCropBounds(width, height, crop);
  const plain = normalizedCrop(
    {
      x: current.left,
      y: current.top,
      width: current.width,
      height: current.height,
    },
    width,
    height,
  );
  if (label === 'Free') return plain;
  const ratio =
    label === 'Original'
      ? width / height
      : (CROP_RATIOS.find(([name]) => name === label)?.[1] ?? current.width / current.height);
  const lock = { label, ratio };
  const fit = imageCropBounds(width, height, { ...plain, lock });
  return {
    ...normalizedCrop(
      { x: fit.left, y: fit.top, width: fit.width, height: fit.height },
      width,
      height,
    ),
    lock,
  };
}

export function editCrop(
  rect: CropRect,
  next: Partial<CropRect>,
  sourceW: number,
  sourceH: number,
  ratio?: number,
): CropRect {
  let proposed = { ...rect, ...next };
  if (ratio !== undefined && (next.width === undefined) !== (next.height === undefined)) {
    const wanted = next.width ?? proposed.height * ratio;
    proposed = { ...proposed, ...sizeAtRatio(wanted, ratio, sourceW, sourceH) };
  }
  return clampCrop(proposed, sourceW, sourceH);
}

export function moveCrop(
  rect: CropRect,
  mode: CropDragMode,
  dx: number,
  dy: number,
  sourceWidth: number,
  sourceHeight: number,
  ratio?: number,
): CropRect {
  if (mode === 'move') return { ...rect, x: rect.x + dx, y: rect.y + dy };
  const west = mode === 'nw' || mode === 'sw';
  const north = mode === 'nw' || mode === 'ne';
  const anchorX = west ? rect.x + rect.width : rect.x;
  const anchorY = north ? rect.y + rect.height : rect.y;
  const maxW = west ? anchorX : sourceWidth - anchorX;
  const maxH = north ? anchorY : sourceHeight - anchorY;
  const w = Math.min(maxW, Math.max(1, rect.width + (west ? -dx : dx)));
  const h = Math.min(maxH, Math.max(1, rect.height + (north ? -dy : dy)));
  // Project the pointer onto the allowed diagonal. Either axis can drive a drag.
  const size =
    ratio === undefined
      ? { width: Math.round(w), height: Math.round(h) }
      : sizeAtRatio(((w * ratio + h) * ratio) / (ratio * ratio + 1), ratio, maxW, maxH);
  return {
    x: west ? anchorX - size.width : anchorX,
    y: north ? anchorY - size.height : anchorY,
    ...size,
  };
}
