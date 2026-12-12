import { describe, expect, it } from 'vitest';
import {
  VideoElementSchema,
  VideoPhasesSchema,
  followWindowMs,
  requiredRuntimeVersionForScene,
  runtimeShortfall,
  type VideoPhases,
} from '../src/index.js';

const anchors = { activeIn: 0, contentStart: 10, outPoint: 50, activeOut: 100, fps: 50 };

function version(phases: VideoPhases): string {
  const video = VideoElementSchema.parse({
    id: 'bg',
    name: 'Background',
    assetId: 'clip',
    type: 'video',
    durationMs: 2000,
    phases,
    transform: {
      position: { x: 0, y: 0 },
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
  return requiredRuntimeVersionForScene({
    layers: [
      {
        id: 'L1',
        name: 'Main',
        visible: true,
        locked: false,
        blendMode: 'normal',
        children: [video],
      },
    ],
  });
}

describe('D-228 · Follow video Outro delays', () => {
  it('stores whole milliseconds and keeps the old frame spelling readable', () => {
    const legacy = { source: 'composition', outroDelayFrames: 30 } as const;
    expect(VideoPhasesSchema.parse(legacy)).toEqual(legacy);
    const phases = { ...legacy, outroDelayMs: 307 };
    expect(VideoPhasesSchema.parse(phases)).toEqual(phases);
    for (const outroDelayMs of [-1, 0.1]) {
      expect(VideoPhasesSchema.safeParse({ ...phases, outroDelayMs }).success).toBe(false);
    }
    const w = followWindowMs(anchors, { durationMs: 2000, ...phases });
    expect(w.outroDelayMs).toBe(307);
    expect(w.outroStartMs).toBe(1307);
    expect(w.outroDelayFrames).toBe(16);
    expect(w.outroFirstFrameOffsetMs).toBeCloseTo(13, 7);
    expect(
      followWindowMs(anchors, { durationMs: 2000, ...legacy, outroDelayMs: 0 }).outroDelayMs,
    ).toBe(0);
  });

  it('keeps exactly one frame for the tail when the authored delay is excessive', () => {
    const w = followWindowMs(anchors, { durationMs: 2000, outroDelayMs: 5000 });
    expect(w.maxOutroDelayMs).toBe(980);
    expect(w.outroDelayMs).toBe(980);
    expect(w.outroDelayFrames).toBe(49);
    expect(w.outroFirstFrameOffsetMs).toBe(0);
    expect(w.outroStartMs).toBe(1980);
  });

  it.each([25, 29.97, 30, 50, 59.94, 60])('keeps legacy frame boundaries at %d fps', (fps) => {
    const w = followWindowMs({ ...anchors, fps }, { durationMs: 2000, outroDelayFrames: 30 });
    expect(w.outroDelayMs).toBeCloseTo(30_000 / fps, 7);
    expect(w.outroDelayFrames).toBe(30);
    expect(w.outroFirstFrameOffsetMs).toBe(0);
    const authored = followWindowMs({ ...anchors, fps }, { durationMs: 2000, outroDelayMs: 307 });
    expect(authored.outroDelayMs).toBe(307);
    expect(authored.outroDelayFrames).toBe(Math.ceil((307 * fps) / 1000));
    expect(authored.outroFirstFrameOffsetMs).toBeCloseTo(
      (authored.outroDelayFrames * 1000) / fps - 307,
      7,
    );
  });

  it('raises the floor only for Follow timing older players cannot render', () => {
    const follow = { source: 'composition' } as const;
    expect(version(follow)).toBe('1.1.0');
    expect(version({ ...follow, outroDelayFrames: 30 })).toBe('1.2.0');
    expect(version({ ...follow, outroDelayMs: 0 })).toBe('1.1.0');
    expect(version({ source: 'manual', outroDelayMs: 300 })).toBe('1.1.0');
    const required = version({ ...follow, outroDelayMs: 300 });
    expect(required).toBe('1.3.13');
    expect(runtimeShortfall(required, '1.3.12')).not.toBeNull();
    expect(runtimeShortfall(required)).toBeNull();
    // An older player would incorrectly observe the stale frame delay.
    expect(version({ ...follow, outroDelayMs: 0, outroDelayFrames: 30 })).toBe('1.3.13');
  });
});
