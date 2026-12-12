import { describe, expect, it } from 'vitest';
import type { Scene } from '@cg/shared-schema';
import { MemoryKv, MemoryWorkspace } from '@cg/storage';
import { ProjectStore } from '../src/platform/ProjectStore.js';
import {
  canvasDisplayFrame,
  canvasDisplayLimitMs,
  previewElapsedLimitMs,
} from '../src/renderer/features/fields/preview-elapsed.js';

describe('D-226 — timed Hold preview and canvas share the authored clock', () => {
  const project = new ProjectStore(new MemoryWorkspace(), new MemoryKv());
  const scene: Scene = {
    ...project.newScene('Timed preview', 'lower-third').scene,
    frameRate: 50,
    frameRange: { in: 0, out: 100 },
    activeRange: { in: 10, out: 60 },
    lifecycle: { contentStart: 20, outPoint: 40 },
    layers: [],
    playout: { mode: 'auto-out', holdSource: 'timed', holdBehavior: 'loop', holdMs: 600 },
  };

  it('counts from Outro start by default, completing the third Middle pass', () => {
    expect(canvasDisplayFrame(scene, 0, 1000)).toBe(20);
    expect(canvasDisplayFrame(scene, 0, 1200)).toBe(30);
    expect(canvasDisplayFrame(scene, 0, 1380)).toBe(39);
    expect(canvasDisplayFrame(scene, 0, 1400)).toBe(40);
    expect(canvasDisplayFrame(scene, 0, 1420)).toBe(41);
    expect(canvasDisplayLimitMs(scene)).toBe(1800);
    expect(previewElapsedLimitMs(scene)).toBe(1800);
    expect(previewElapsedLimitMs(scene, { holdMs: 400 })).toBe(1400);
  });

  it('finishes the second Middle pass when counting from Hold start', () => {
    const early = {
      ...scene,
      playout: { ...scene.playout!, holdTimerStart: 'hold-start' as const },
    };
    expect(canvasDisplayFrame(early, 0, 800)).toBe(30);
    expect(canvasDisplayFrame(early, 0, 980)).toBe(39);
    expect(canvasDisplayFrame(early, 0, 1000)).toBe(40);
    expect(canvasDisplayFrame(early, 0, 1020)).toBe(41);
    expect(canvasDisplayLimitMs(early)).toBe(1400);
    expect(previewElapsedLimitMs(early)).toBe(1400);
    expect(previewElapsedLimitMs(early, { holdMs: 400 })).toBe(1000);
  });

  it('adds the initial traversal when counting Loop middle from Outro start', () => {
    const later = {
      ...scene,
      playout: { ...scene.playout!, holdTimerStart: 'outro-start' as const },
    };
    expect(canvasDisplayFrame(later, 0, 1000)).toBe(20);
    expect(previewElapsedLimitMs(later)).toBe(1800);
  });
});
