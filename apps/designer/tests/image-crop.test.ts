import { describe, expect, it } from 'vitest';
import {
  changeCropRatio,
  editCrop,
  imageCropBounds,
  moveCrop,
  normalizedCrop,
} from '../src/renderer/features/assets/image-crop.js';

const rect = { x: 40, y: 30, width: 120, height: 60 };

describe('image sequence crop', () => {
  it.each([
    ['nw', 20, 10, 60, 40],
    ['ne', -20, 10, 40, 40],
    ['sw', 20, -10, 60, 30],
    ['se', -20, -10, 40, 30],
  ] as const)('keeps the opposite anchor while resizing %s', (corner, dx, dy, x, y) => {
    expect(moveCrop(rect, corner, dx, dy, 200, 120, 2)).toEqual({ x, y, width: 100, height: 50 });
  });

  it('constrains both dimensions at the first limit and leaves free edits independent', () => {
    expect(editCrop(rect, { height: 120 }, 200, 120, 2)).toEqual({
      x: 0,
      y: 20,
      width: 200,
      height: 100,
    });
    expect(editCrop(rect, { width: 42 }, 200, 120)).toEqual({ ...rect, width: 42 });
    expect(moveCrop(rect, 'nw', -200, -200, 200, 120, 2)).toEqual({
      x: 0,
      y: 10,
      width: 160,
      height: 80,
    });
    expect(moveCrop(rect, 'se', -200, -200, 200, 120, 2)).toEqual({
      x: 40,
      y: 30,
      width: 1,
      height: 1,
    });
  });

  it('locks the actual pixel ratio on a differently shaped frame and unlocks without a jump', () => {
    const locked = changeCropRatio(normalizedCrop(rect, 200, 120), 'Custom', 200, 120);
    const crop = { left: 20, top: 45, width: 60, height: 30 };
    expect(imageCropBounds(100, 120, locked)).toEqual(crop);
    const free = changeCropRatio(locked, 'Free', 100, 120);
    expect(free.lock).toBeUndefined();
    expect(imageCropBounds(100, 120, free)).toEqual(crop);
  });
});
