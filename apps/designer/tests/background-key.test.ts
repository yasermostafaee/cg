import { describe, expect, it } from 'vitest';
import {
  keyBackground,
  type BackgroundKey,
} from '../src/renderer/features/assets/background-key.js';

const KEY = {
  color: [250, 250, 250],
  tolerance: 2,
  softness: 10,
  connectedToEdges: true,
} satisfies BackgroundKey;

const SOLID_WHITE = [250, 250, 250, 255];
const SOLID_RED = [200, 30, 50, 255];
const TRANSPARENT_BLACK = [0, 0, 0, 0];

function alphas(pixels: Uint8ClampedArray): number[] {
  return Array.from(pixels.filter((_value, index) => index % 4 === 3));
}

describe('solid-color background removal', () => {
  it('feathers only within the tolerance and retains the source RGB and alpha cap', () => {
    const source = [
      12, 210, 80, 255, 19, 210, 82, 100, 22, 210, 80, 100, 23, 210, 80, 100, 12, 210, 80, 0,
    ];
    const pixels = Uint8ClampedArray.from(source);
    keyBackground(pixels, 5, 1, {
      color: [12, 210, 80],
      tolerance: 10,
      softness: 7,
      connectedToEdges: false,
    });

    expect(alphas(pixels)).toEqual([0, 50, 88, 100, 0]);
    expect(Array.from(pixels.filter((_value, index) => index % 4 !== 3))).toEqual(
      source.filter((_value, index) => index % 4 !== 3),
    );
  });

  it('removes isolated sampled burgundy at zero tolerance even with high softness', () => {
    const burgundy = [116, 22, 53] as const;
    const light = [252, 240, 230, 190];
    const pixels = Uint8ClampedArray.from([
      ...light,
      ...light,
      ...light,
      ...light,
      ...burgundy,
      255,
      ...light,
      ...light,
      ...light,
      ...light,
    ]);
    keyBackground(pixels, 3, 3, {
      color: burgundy,
      tolerance: 0,
      softness: 255,
      connectedToEdges: false,
    });

    expect(alphas(pixels)).toEqual([190, 190, 190, 190, 0, 190, 190, 190, 190]);
  });

  it('protects enclosed details with the background color until edge-only keying is disabled', () => {
    const enclosed = Uint8ClampedArray.from([
      ...SOLID_WHITE,
      ...SOLID_RED,
      ...SOLID_RED,
      ...SOLID_RED,
      ...SOLID_WHITE,
      ...SOLID_RED,
      ...SOLID_RED,
      ...SOLID_RED,
      ...SOLID_WHITE,
    ]);
    const everywhere = enclosed.slice();
    keyBackground(enclosed, 3, 3, KEY);
    keyBackground(everywhere, 3, 3, { ...KEY, connectedToEdges: false });

    expect(alphas(enclosed)).toEqual([0, 255, 255, 255, 255, 255, 255, 255, 0]);
    expect(alphas(everywhere)).toEqual([0, 255, 255, 255, 0, 255, 255, 255, 0]);
  });

  it('reaches inner background through feathered pixels or existing transparent padding', () => {
    const nearWhite = [243, 250, 250, 200];
    const pixels = Uint8ClampedArray.from([
      ...SOLID_RED,
      ...nearWhite,
      ...SOLID_RED,
      ...TRANSPARENT_BLACK,
      ...SOLID_RED,
      ...SOLID_RED,
      ...SOLID_WHITE,
      ...SOLID_RED,
      ...SOLID_WHITE,
      ...SOLID_RED,
      ...SOLID_RED,
      ...SOLID_RED,
      ...SOLID_RED,
      ...SOLID_RED,
      ...SOLID_RED,
    ]);
    keyBackground(pixels, 5, 3, { ...KEY, tolerance: 8, softness: 3 });

    expect(alphas(pixels)).toEqual([
      255, 100, 255, 0, 255, 255, 0, 255, 0, 255, 255, 255, 255, 255, 255,
    ]);
  });

  it('handles a single-column frame with a hard key', () => {
    const pixels = Uint8ClampedArray.from([...SOLID_WHITE, ...SOLID_RED, ...SOLID_WHITE]);
    keyBackground(pixels, 1, 3, { ...KEY, softness: 0 });

    expect(alphas(pixels)).toEqual([0, 255, 0]);
  });
});
