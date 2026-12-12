import { describe, expect, it } from 'vitest';
import {
  keyBackground,
  type BackgroundKey,
  type BackgroundPalette,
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

describe('background palette', () => {
  const white = { color: KEY.color, region: null };
  const red = { color: [200, 30, 50], region: null } as const;
  const shared = { connectedToEdges: false, tolerance: 0, softness: 0 };

  function solidFrame(length: number, pixel: readonly number[]): Uint8ClampedArray {
    return Uint8ClampedArray.from(Array.from({ length }, () => pixel).flat());
  }

  it('keeps an empty selection intact, then removes all selected colors together', () => {
    const source = [...SOLID_RED, 100, 0, 0, 50, ...SOLID_WHITE, ...TRANSPARENT_BLACK];
    const pixels = Uint8ClampedArray.from(source);
    keyBackground(pixels, 4, 1, { ...shared, colors: [] });
    expect(Array.from(pixels)).toEqual(source);
    keyBackground(pixels, 4, 1, { ...shared, colors: [white, red] });
    expect(Array.from(pixels)).toEqual([
      200, 30, 50, 0, 100, 0, 0, 50, 250, 250, 250, 0, 0, 0, 0, 0,
    ]);
  });

  it('uses the strongest feathered match once regardless of duplicate samples or order', () => {
    const nearWhite = { color: [242, 250, 250], region: null } as const;
    for (const colors of [
      [white, nearWhite, white],
      [nearWhite, white, nearWhite],
    ]) {
      const pixels = Uint8ClampedArray.from([247, 250, 250, 192, 242, 250, 250, 100]);
      keyBackground(pixels, 2, 1, { colors, tolerance: 7, softness: 7, connectedToEdges: false });
      expect(alphas(pixels)).toEqual([72, 0]);
    }
  });

  it('scales separate rectangles for repeated samples to each source size', () => {
    const palette: BackgroundPalette = {
      ...shared,
      colors: [
        { ...white, region: { left: 0, top: 0, width: 0.25, height: 0.5 } },
        { ...white, region: { left: 0.75, top: 0.5, width: 0.25, height: 0.5 } },
      ],
    };
    const small = solidFrame(8, SOLID_WHITE);
    keyBackground(small, 4, 2, palette);
    expect(alphas(small)).toEqual([0, 255, 255, 255, 255, 255, 255, 0]);
    const large = solidFrame(32, SOLID_WHITE);
    keyBackground(large, 8, 4, palette);
    const top = [0, 0, 255, 255, 255, 255, 255, 255];
    const bottom = [255, 255, 255, 255, 255, 255, 0, 0];
    expect(alphas(large)).toEqual([...top, ...top, ...bottom, ...bottom]);
  });

  it('traces an edge connection outside the area but writes only inside it', () => {
    const pixels = solidFrame(9, SOLID_WHITE);
    const region = { left: 1 / 3, top: 1 / 3, width: 1 / 3, height: 1 / 3 };
    keyBackground(pixels, 3, 3, {
      ...shared,
      connectedToEdges: true,
      colors: [{ ...white, region }],
    });
    expect(alphas(pixels)).toEqual([255, 255, 255, 255, 0, 255, 255, 255, 255]);
  });

  it('does not open a path through a previously removed color or a rectangle boundary', () => {
    const region = { left: 1 / 3, top: 1 / 3, width: 1 / 3, height: 1 / 3 };
    const center = { ...white, region };
    for (const colors of [
      [red, center],
      [center, red],
    ]) {
      const pixels = solidFrame(9, SOLID_RED);
      pixels.set(SOLID_WHITE, 4 * 4);
      keyBackground(pixels, 3, 3, { ...shared, colors, connectedToEdges: true });
      expect(alphas(pixels)).toEqual([0, 0, 0, 0, 255, 0, 0, 0, 0]);
    }
  });

  it('overrides tolerance, softness and scope only for the chosen color', () => {
    const source = solidFrame(9, SOLID_RED);
    source.set([198, 30, 50, 192], 0);
    source.set([248, 250, 250, 192], 4 * 4);
    const settings = { connectedToEdges: false, tolerance: 3, softness: 3 };
    const pixels = source.slice();
    keyBackground(pixels, 3, 3, {
      ...shared,
      connectedToEdges: true,
      colors: [red, { ...white, settings }],
    });
    expect(alphas(pixels)).toEqual([192, 0, 0, 0, 96, 0, 0, 0, 0]);
    keyBackground(source, 3, 3, { ...shared, connectedToEdges: true, colors: [red, white] });
    expect(alphas(source)).toEqual([192, 0, 0, 0, 192, 0, 0, 0, 0]);
  });
});
