import { describe, expect, it } from 'vitest';
import {
  CompositionElementSchema,
  compositionKeyframeFrame,
  requiredRuntimeVersionForScene,
  runtimeShortfall,
  type CompositionElement,
} from '../src/index.js';

const instance = CompositionElementSchema.parse({
  id: 'reveal-instance',
  name: 'Reveal',
  type: 'composition',
  compositionId: 'text-reveal',
  transform: {
    position: { x: 0, y: 0 },
    size: { w: 1920, h: 1080 },
    scale: { x: 1, y: 1 },
    rotation: 0,
    anchor: { x: 0, y: 0 },
  },
  lifespan: { in: 19, out: 47 },
  visible: true,
  locked: false,
  opacity: 1,
  zIndex: 0,
});
const linked = CompositionElementSchema.parse({ ...instance, keyframesFromLayerStart: true });
const child = { frameRange: { in: 0, out: 60 } };

function versionFor(element: CompositionElement): string {
  return requiredRuntimeVersionForScene({
    layers: [
      {
        id: 'layer',
        name: 'Layer',
        visible: true,
        locked: false,
        blendMode: 'normal',
        children: [element],
      },
    ],
  });
}

describe('D-032 internal composition keyframes from layer start', () => {
  it('keeps the original frame for legacy and disabled instances', () => {
    expect(instance.keyframesFromLayerStart).toBeUndefined();
    const disabled = { ...instance, keyframesFromLayerStart: false };
    for (const layer of [instance, disabled]) {
      expect(compositionKeyframeFrame(layer, 29, child)).toBe(29);
      expect(versionFor(layer)).toBe('1.1.0');
    }
    const invalid = { ...instance, keyframesFromLayerStart: 'yes' };
    expect(CompositionElementSchema.safeParse(invalid).success).toBe(false);
  });

  it('restarts on a move or left trim and preserves timing on a right trim', () => {
    const at = (frame: number) => compositionKeyframeFrame(linked, frame, child);
    expect([18, 19, 29, 47].map(at)).toEqual([0, 0, 10, 28]);
    const moved = { ...linked, lifespan: { in: 24, out: 52 } };
    const leftTrim = { ...linked, lifespan: { in: 22, out: 47 } };
    const rightTrim = { ...linked, lifespan: { in: 19, out: 42 } };
    expect(compositionKeyframeFrame(moved, 34, child)).toBe(10);
    expect(compositionKeyframeFrame(leftTrim, 32, child)).toBe(10);
    expect(compositionKeyframeFrame(rightTrim, 29, child)).toBe(10);
    expect(compositionKeyframeFrame(instance, 29, child)).toBe(29);
  });

  it('pins the authored child exit to the parent Outro even after moving the layer', () => {
    const marked = { ...child, lifecycle: { outPoint: 12 } };
    for (const start of [0, 19, 23]) {
      const layer = { ...linked, lifespan: start ? { in: start, out: 50 } : undefined };
      const at = (frame: number) => compositionKeyframeFrame(layer, frame, marked, 40);
      expect([start, start + 5, 39, 40, 45, 50].map(at)).toEqual([0, 5, 12, 12, 17, 22]);
      expect(versionFor(layer)).toBe('1.3.10');
    }
    expect(compositionKeyframeFrame(linked, 41, marked, 36)).toBe(17);
    expect(compositionKeyframeFrame(linked, 41, marked)).toBe(22);
    expect(compositionKeyframeFrame(linked, 41, child, 40)).toBe(22);
  });

  it('uses the child active range, clamping after its final keyframe sample', () => {
    const trimmed = { ...child, activeRange: { in: 5, out: 23 } };
    expect(compositionKeyframeFrame(linked, 19, trimmed)).toBe(5);
    expect(compositionKeyframeFrame(linked, 29, trimmed)).toBe(15);
    expect(compositionKeyframeFrame(linked, 47, trimmed)).toBe(23);
  });

  it('requires a capable runtime for an enabled instance with a layer start', () => {
    const required = versionFor(linked);
    expect(required).toBe('1.3.10');
    expect(runtimeShortfall(required, '1.3.9')).toEqual({ required, available: '1.3.9' });
    expect(runtimeShortfall(required)).toBeNull();
  });
});
