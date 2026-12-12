import type { Playout } from '@cg/shared-schema';
import { describe, expect, it } from 'vitest';
import { PlayoutController } from '../src/playout-controller.js';

// One tick per frame. Due timers run before rAF, including at a loop seam.
function play(overrides: Partial<Playout> = {}, preview = true) {
  let ms = 0;
  let id = 0;
  const ticks = new Map<number, (ts: number) => void>();
  const timers = new Map<unknown, { due: number; cb: () => void }>();
  const events: [string, number][] = [];
  const frames: number[] = [];
  const controller = new PlayoutController({
    frameRate: 25,
    active: { in: 0, out: 50 },
    lifecycle: { contentStart: 10, outPoint: 40 },
    holdEntryFrame: 10,
    playout: {
      mode: 'auto-out',
      holdSource: 'timed',
      holdBehavior: 'loop',
      holdMs: 600,
      ...overrides,
    },
    hasAnimation: false,
    holdLoopEnabled: true, // A checked time-driven participant, even without Preview.
    holdFrameDependent: false,
    applyFrame: () => undefined,
    observeFrame: preview ? (frame) => frames.push(frame) : undefined,
    duringOutro: () => ({ applyFrame: () => undefined, whenComplete: () => null }),
    waitForContent: () => null,
    emptyContentUsesTimedHold: () => true,
    onContentStart: () => events.push(['content', ms]),
    onExitStart: () => events.push(['exit', ms]),
    onSettle: () => events.push(['settle', ms]),
    clock: {
      now: () => ms,
      raf: (cb) => {
        ticks.set(++id, cb);
        return id;
      },
      cancel: (key) => ticks.delete(key),
      setTimeout: (cb, delay) => {
        timers.set(++id, { due: ms + delay, cb });
        return id;
      },
      clearTimeout: (key) => timers.delete(key),
    },
  });
  controller.play();
  function until(target: number) {
    while (ms < target) {
      ms += 40;
      for (const [key, timer] of timers) {
        if (timer.due <= ms && timers.delete(key)) timer.cb();
      }
      for (const [key, tick] of [...ticks]) {
        if (ticks.delete(key)) tick(ms);
      }
    }
    return frames.at(-1);
  }
  return { controller, events, frames, until };
}

describe('B-485 timed Middle at 25 fps', () => {
  it('counts from Outro start by default and finishes the current pass before exiting', () => {
    const { until, events } = play();
    expect(until(1_000)).toBe(25);
    expect(until(2_200)).toBe(25);
    expect(until(2_760)).toBe(39);
    expect(events).toEqual([['content', 400]]);
    expect(until(2_800)).toBe(40);
    expect(until(2_840)).toBe(41);
    expect(until(3_200)).toBe(50);
    expect(events).toEqual([
      ['content', 400],
      ['exit', 2_800],
      ['settle', 3_200],
    ]);
  });

  it('passes the 600 ms expiry at frame 25 and continues straight into Outro', () => {
    const { until, events, frames } = play({ holdTimerStart: 'hold-start' });
    expect(until(1_000)).toBe(25);
    expect(until(1_520)).toBe(38);
    expect(events).toEqual([['content', 400]]);
    expect(until(1_600)).toBe(40);
    expect(until(1_640)).toBe(41);
    expect(until(2_000)).toBe(50);
    expect(frames).toEqual([...frames].sort((a, b) => a - b));
    expect(events).toEqual([
      ['content', 400],
      ['exit', 1_600],
      ['settle', 2_000],
    ]);
  });

  it.each([
    [0, 1_600],
    [1_200, 1_600],
    [1_800, 2_800],
    [2_400, 2_800],
  ])('on air, %i ms exits at %i ms without an extra pass', (holdMs, exit) => {
    const { until, events } = play({ holdTimerStart: 'hold-start', holdMs }, false);
    until(exit + 400);
    expect(events).toEqual([
      ['content', 400],
      ['exit', exit],
      ['settle', exit + 400],
    ]);
  });

  it('on air, a missing origin counts a whole Middle before the timed passes', () => {
    const { until, events } = play({ holdMs: 1_800 }, false);
    until(4_400);
    expect(events).toEqual([
      ['content', 400],
      ['exit', 4_000],
      ['settle', 4_400],
    ]);
  });

  it('uses the same pass boundary for the empty-content timed fallback', () => {
    const { until, events } = play({
      holdSource: 'content-driven',
      holdTimerStart: 'hold-start',
      holdMs: 1_800,
    });
    expect(until(2_200)).toBe(25);
    until(2_800);
    expect(events).toEqual([
      ['content', 400],
      ['exit', 2_800],
    ]);
  });

  it('Freeze reaches frame 40 before waiting 600 ms', () => {
    const { until, events } = play({ holdBehavior: 'freeze' });
    expect(until(1_000)).toBe(25);
    expect(until(1_600)).toBe(40);
    expect(until(2_160)).toBe(40);
    until(2_200);
    expect(events).toEqual([
      ['content', 400],
      ['exit', 2_200],
    ]);
  });

  it('honours an explicit timer origin for either behaviour', () => {
    const loop = play({ holdTimerStart: 'outro-start' });
    expect(loop.until(2_200)).toBe(25);
    loop.until(2_800);
    expect(loop.events).toEqual([
      ['content', 400],
      ['exit', 2_800],
    ]);
    const freeze = play({ holdBehavior: 'freeze', holdTimerStart: 'hold-start', holdMs: 1_800 });
    expect(freeze.until(2_160)).toBe(40);
    freeze.until(2_200);
    expect(freeze.events).toEqual([
      ['content', 400],
      ['exit', 2_200],
    ]);
  });

  it('pauses and resumes the remainder of an expired pass', () => {
    const { controller, until, events } = play({ holdTimerStart: 'hold-start', holdMs: 1_800 });
    expect(until(2_400)).toBe(30);
    controller.pause();
    expect(until(2_800)).toBe(30);
    controller.resume();
    expect(until(3_120)).toBe(38);
    until(3_600);
    expect(events).toEqual([
      ['content', 400],
      ['exit', 3_200],
      ['settle', 3_600],
    ]);
  });

  it('lets Stop interrupt the pending pass without a second exit', () => {
    const { controller, until, events } = play({ holdTimerStart: 'hold-start', holdMs: 1_800 });
    until(2_400);
    controller.stop();
    until(3_600);
    expect(events).toEqual([
      ['content', 400],
      ['exit', 2_400],
      ['settle', 2_800],
    ]);
  });
});
