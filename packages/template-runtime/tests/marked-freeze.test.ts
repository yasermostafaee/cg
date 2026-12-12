/** @vitest-environment jsdom */
import { SceneSchema } from '@cg/shared-schema';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRuntime } from '../src/runtime.js';

function still(mode: 'manual' | 'auto-out', marked = true, observe = true) {
  const savedAt = '2026-12-12T00:00:00.000Z';
  // No animation, media or lifespan boundary that could force a frame sweep on its own.
  const scene = SceneSchema.parse({
    schemaVersion: 1,
    id: 'marked-freeze',
    name: 'Still banner',
    templateType: 'custom',
    editorBackdrop: 'transparent',
    resolution: { width: 1920, height: 1080 },
    frameRange: { in: 0, out: 50 },
    frameRate: 25,
    lifecycle: marked ? { contentStart: 19, outPoint: 41 } : { outPoint: 41 },
    playout:
      mode === 'manual'
        ? { mode, holdBehavior: 'freeze' }
        : { mode, holdBehavior: 'freeze', holdSource: 'timed', holdMs: 3000 },
    safeAreas: { title: 10, action: 5 },
    layers: [
      {
        id: 'banner',
        name: 'Banner',
        visible: true,
        locked: false,
        blendMode: 'normal',
        children: [
          {
            id: 'bar',
            name: 'Rectangle',
            type: 'shape',
            shape: 'rect',
            fill: { kind: 'solid', color: '#33879D' },
            visible: true,
            locked: false,
            zIndex: 0,
            opacity: 1,
            transform: {
              position: { x: 150, y: 630 },
              size: { w: 940, h: 120 },
              scale: { x: 1, y: 1 },
              rotation: 0,
              anchor: { x: 0.5, y: 0.5 },
            },
          },
        ],
      },
    ],
    fields: [],
    bindings: [],
    fonts: [],
    metadata: { createdAt: savedAt, updatedAt: savedAt },
  });
  const frames: number[] = [];
  const runtime = createRuntime(scene, {
    mode: 'output',
    skipFontLoad: true,
    installGlobals: false,
    // Tick on exact 25 fps boundaries with the same virtual clock as the hold timer.
    clock: {
      now: () => performance.now(),
      raf: (callback) => window.setTimeout(() => callback(performance.now()), 40),
      cancel: (handle) => window.clearTimeout(handle),
    },
    ...(observe ? { onRootFrame: (frame: number) => frames.push(frame) } : {}),
  });
  return { runtime, frames };
}

function expectVisible() {
  expect(document.body.classList.contains('cg-pending')).toBe(false);
  const bar = document.querySelector<HTMLElement>('[data-cg-element-id="bar"]');
  expect(bar).not.toBeNull();
  expect(bar?.style.display).not.toBe('none');
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['performance', 'setTimeout', 'clearTimeout'] });
});

afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
  document.body.className = '';
});

describe('B-490 — Freeze with a marked still', () => {
  it.each(['manual', 'auto-out'] as const)(
    '%s plays the middle and all nine outro frames',
    async (mode) => {
      const { runtime, frames } = still(mode);
      await runtime.play({});
      await vi.advanceTimersByTimeAsync(760);
      expect(frames.at(-1)).toBe(19);
      await vi.advanceTimersByTimeAsync(880);
      expect(frames.slice(-23)).toEqual(Array.from({ length: 23 }, (_, i) => i + 19));
      expectVisible();

      // Auto-out counts three seconds from frame 41. Manual still waits a second beyond that.
      await vi.advanceTimersByTimeAsync(mode === 'manual' ? 4000 : 3000);
      expect(frames.at(-1)).toBe(41);
      expectVisible();
      if (mode === 'manual') await runtime.stop();

      await vi.advanceTimersByTimeAsync(320);
      expect(frames.slice(-8)).toEqual([42, 43, 44, 45, 46, 47, 48, 49]);
      expectVisible();
      await vi.advanceTimersByTimeAsync(40);
      expect(frames.at(-1)).toBe(50);
      expect(document.body.classList.contains('cg-pending')).toBe(true);
      runtime.remove();
    },
  );

  it.each([true, false])(
    'keeps output visible without a frame observer (Hold marker %s)',
    async (marked) => {
      const { runtime } = still('auto-out', marked, false);
      await runtime.play({});
      await vi.advanceTimersByTimeAsync(4960);
      expectVisible();
      await vi.advanceTimersByTimeAsync(40);
      expect(document.body.classList.contains('cg-pending')).toBe(true);
      runtime.remove();
    },
  );

  it('still collapses a manual still without a Hold start marker', async () => {
    const { runtime, frames } = still('manual', false);
    await runtime.play({});
    expect(frames.at(-1)).toBe(41);
    expectVisible();
    await runtime.stop();
    expect(frames.at(-1)).toBe(50);
    expect(document.body.classList.contains('cg-pending')).toBe(true);
    runtime.remove();
  });
});
