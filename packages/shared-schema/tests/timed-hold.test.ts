import { describe, expect, it } from 'vitest';
import { PlayoutSchema, requiredRuntimeVersionForScene, timedHoldPlan } from '../src/index.js';

describe('D-226 · timed Hold origin', () => {
  it('uses the active behaviour when no explicit origin is stored', () => {
    const auto = PlayoutSchema.parse({ mode: 'auto-out', holdMs: 6000 });
    expect(auto.holdTimerStart).toBeUndefined();
    expect(timedHoldPlan(auto, 100, 25)).toEqual({ passes: 1, waitMs: 6000 });
    const loop = { ...auto, holdBehavior: 'loop' as const };
    expect(timedHoldPlan(loop, 100, 25)).toEqual({ passes: 2, waitMs: 0 });
    expect(timedHoldPlan({ ...loop, holdTimerStart: 'outro-start' }, 100, 25)).toEqual({
      passes: 3,
      waitMs: 0,
    });
    expect(timedHoldPlan({ ...auto, holdTimerStart: 'hold-start' }, 100, 25)).toEqual({
      passes: 1,
      waitMs: 2000,
    });
    expect(timedHoldPlan(loop, 0, 25)).toEqual({ passes: 1, waitMs: 6000 });
  });

  it('uses no extra pass at an exact boundary even at fractional frame rates', () => {
    const fps = 30000 / 1001;
    const holdMs = (3 * 17 * 1000) / fps;
    expect(timedHoldPlan({ holdBehavior: 'loop', holdMs }, 17, fps).passes).toBe(3);
    expect(timedHoldPlan({ holdBehavior: 'loop', holdMs: holdMs + 1 }, 17, fps).passes).toBe(4);
  });

  it('requires compatible playback only for a timer origin or timed looping', () => {
    const clip = { layers: [], lifecycle: { contentStart: 25, outPoint: 75 } };
    const playout = PlayoutSchema.parse({ mode: 'auto-out', holdTimerStart: 'hold-start' });
    expect(playout.holdTimerStart).toBe('hold-start');
    expect(PlayoutSchema.safeParse({ ...playout, holdTimerStart: 'play' }).success).toBe(false);
    expect(requiredRuntimeVersionForScene({ ...clip, playout })).toBe('1.3.9');
    expect(
      requiredRuntimeVersionForScene({
        ...clip,
        playout: { mode: 'loop-cycle', holdBehavior: 'loop' },
      }),
    ).toBe('1.3.9');
    expect(requiredRuntimeVersionForScene({ ...clip, playout: { mode: 'auto-out' } })).toBe(
      '1.1.0',
    );
    expect(
      requiredRuntimeVersionForScene({ ...clip, playout: { ...playout, mode: 'manual' } }),
    ).toBe('1.1.0');
  });
});
