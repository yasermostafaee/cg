import { describe, expect, it } from 'vitest';
import { autoTextAnchorFraction, TextElementSchema, type TextElement } from '../src/elements.js';
import { requiredRuntimeVersionForScene, runtimeShortfall } from '../src/runtime-version.js';

const text = TextElementSchema.parse({
  id: 'strap',
  name: 'Strap',
  type: 'text',
  text: 'با عرض سلام',
  font: {
    family: 'Vazirmatn',
    weight: 700,
    style: 'normal',
    size: 32,
    lineHeight: 1.2,
    letterSpacing: 0,
  },
  color: '#ffffff',
  align: 'start',
  direction: 'auto',
  fitMode: 'autosize',
  overflow: 'clip',
  transform: {
    position: { x: 900, y: 80 },
    size: { w: 200, h: 40 },
    scale: { x: 1, y: 1 },
    rotation: 0,
    anchor: { x: 0.5, y: 0.5 },
  },
  opacity: 1,
  visible: true,
  locked: false,
  zIndex: 0,
});

function floor(element: TextElement): string {
  return requiredRuntimeVersionForScene({
    layers: [
      {
        id: 'layer',
        name: 'Main',
        visible: true,
        locked: false,
        blendMode: 'normal',
        children: [element],
      },
    ],
  });
}

describe('D-227 · Auto text anchor', () => {
  it('keeps old projects free of the new key and follows their direction', () => {
    expect(text).not.toHaveProperty('autoSizeAnchor');
    expect(autoTextAnchorFraction(text)).toBe(0);
    expect(autoTextAnchorFraction({ direction: 'ltr' })).toBe(0);
    expect(autoTextAnchorFraction({ direction: 'rtl' })).toBe(1);
    expect(floor(text)).toBe('1.1.0');
  });

  for (const [autoSizeAnchor, fraction] of [
    ['left', 0],
    ['center', 0.5],
    ['right', 1],
  ] as const) {
    it(`round-trips an explicit ${autoSizeAnchor} pin independently of direction`, () => {
      const parsed = TextElementSchema.parse({ ...text, autoSizeAnchor });
      expect(parsed.autoSizeAnchor).toBe(autoSizeAnchor);
      for (const direction of ['ltr', 'rtl', 'auto'] as const) {
        expect(autoTextAnchorFraction({ ...parsed, direction })).toBe(fraction);
      }
      expect(floor(parsed)).toBe('1.3.12');
      expect(runtimeShortfall(floor(parsed), '1.3.11')).not.toBeNull();
      expect(runtimeShortfall(floor(parsed))).toBeNull();
      expect(floor({ ...parsed, fitMode: 'fixed' })).toBe('1.1.0');
      expect(floor({ ...parsed, fitMode: 'shrink-to-fit' })).toBe('1.1.0');
    });
  }

  it('refuses unknown pins', () => {
    expect(TextElementSchema.safeParse({ ...text, autoSizeAnchor: 'diagonal' }).success).toBe(
      false,
    );
  });
});
