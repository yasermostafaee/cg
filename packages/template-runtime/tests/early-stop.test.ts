import { describe, expect, it } from 'vitest';
import { PlayoutController } from '../src/playout-controller.js';

// At 10 fps the first pass reaches Hold at frame 20. Checked elements then loop
// 10–20 while unchecked elements run 20–30 once on their own local clock.
function rehearsal(hasCheckedElements: boolean) {
  let ms = 0;
  let nextId = 0;
  const callbacks = new Map<number, (time: number) => void>();
  const tail: number[] = [];
  const checkedOutro: number[] = [];
  const observed: number[] = [];
  const events: string[] = [];
  const controller = new PlayoutController({
    clock: {
      now: () => ms,
      raf: (callback) => {
        callbacks.set(++nextId, callback);
        return nextId;
      },
      cancel: (id) => callbacks.delete(id),
    },
    frameRate: 10,
    active: { in: 0, out: 30 },
    lifecycle: { contentStart: 10, outPoint: 20 },
    holdEntryFrame: 10,
    playout: { mode: 'manual', holdBehavior: 'loop' },
    hasAnimation: true,
    applyFrame: () => undefined,
    holdLoopEnabled: hasCheckedElements,
    holdFrameDependent: hasCheckedElements,
    holdTailEnabled: true,
    applyHoldTailFrame: (frame) => tail.push(frame),
    outroFrameDependent: hasCheckedElements,
    applyOutroFrame: (frame) => {
      if (hasCheckedElements) checkedOutro.push(frame);
    },
    observeFrame: (frame) => observed.push(frame),
    onExitStart: () => events.push('exit'),
    onSettle: () => events.push('settle'),
  });

  function advance(frames: number): void {
    ms += frames * 100;
    for (const [id, callback] of [...callbacks]) {
      if (callbacks.delete(id)) callback(ms);
    }
  }

  return { controller, advance, tail, checkedOutro, observed, events };
}

describe('B-479 · Stop during Loop middle playback', () => {
  it.each([false, true])(
    'plays the unchecked Outro when Stop precedes Hold (checked elements: %s)',
    async (checked) => {
      const { controller, advance, tail, checkedOutro, observed, events } = rehearsal(checked);
      controller.play();
      advance(10);
      advance(5);
      expect(observed.at(-1)).toBe(15);
      expect(tail).toEqual([]);

      controller.stop();
      expect(observed.at(-1)).toBe(20);
      advance(5);
      expect(observed.at(-1)).toBe(25);
      expect(tail).toEqual([20, 25]);
      expect(events).toEqual(['exit']);

      advance(5);
      // The independent tail can be an async settlement gate.
      await Promise.resolve();
      await Promise.resolve();
      expect(observed.at(-1)).toBe(30);
      expect(tail).toEqual([20, 25, 30]);
      if (checked) expect(checkedOutro).toEqual([20, 25, 30]);
      expect(events).toEqual(['exit', 'settle']);
    },
  );

  it('does not replay the unchecked Outro if it already finished in Hold', () => {
    const { controller, advance, tail, checkedOutro, events } = rehearsal(true);
    controller.play();
    advance(10);
    advance(10);
    advance(5);
    advance(5);
    expect(tail).toEqual([20, 25, 30]);
    expect(events).toEqual([]);

    controller.stop();
    advance(5);
    expect(checkedOutro).toEqual([20, 25]);
    expect(events).toEqual(['exit']);
    advance(5);
    expect(checkedOutro).toEqual([20, 25, 30]);
    expect(tail).toEqual([20, 25, 30]);
    expect(events).toEqual(['exit', 'settle']);
  });
});
