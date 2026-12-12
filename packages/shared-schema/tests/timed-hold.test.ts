import { describe, expect, it } from 'vitest';
import { PlayoutSchema, requiredRuntimeVersionForScene, timedHoldPlan } from '../src/index.js';

describe('D-226 · timed Hold origin', () => {
  it('uses Outro start for both behaviours when no explicit origin is stored', () => {
    const auto = PlayoutSchema.parse({ mode: 'auto-out', holdMs: 6000 });
    expect(auto.holdTimerStart).toBeUndefined();
    expect(timedHoldPlan(auto, 100, 25)).toEqual({ passes: 1, waitMs: 6000 });
    const loop = { ...auto, holdBehavior: 'loop' as const };
    expect(timedHoldPlan(loop, 100, 25)).toEqual({ passes: 3, waitMs: 0 });
    expect(timedHoldPlan({ ...loop, holdTimerStart: 'hold-start' }, 100, 25)).toEqual({
      passes: 2,
      waitMs: 0,
    });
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
    const loop = { holdBehavior: 'loop', holdMs } as const;
    const early = { ...loop, holdTimerStart: 'hold-start' } as const;
    expect(timedHoldPlan(early, 17, fps).passes).toBe(3);
    expect(timedHoldPlan({ ...early, holdMs: holdMs + 1 }, 17, fps).passes).toBe(4);
    expect(timedHoldPlan(loop, 17, fps).passes).toBe(4);
    expect(timedHoldPlan({ ...loop, holdMs: holdMs + 1 }, 17, fps).passes).toBe(5);
  });

  it('requires compatible playback only for a timer origin or timed looping', () => {
    const clip = { layers: [], lifecycle: { contentStart: 25, outPoint: 75 } };
    const playout = PlayoutSchema.parse({ mode: 'auto-out', holdTimerStart: 'hold-start' });
    expect(playout.holdTimerStart).toBe('hold-start');
    expect(PlayoutSchema.safeParse({ ...playout, holdTimerStart: 'play' }).success).toBe(false);
    expect(requiredRuntimeVersionForScene({ ...clip, playout })).toBe('1.3.9');
    for (const mode of ['auto-out', 'loop-cycle'] as const) {
      const loop = { mode, holdBehavior: 'loop' } as const;
      expect(requiredRuntimeVersionForScene({ ...clip, playout: loop })).toBe('1.3.11');
      expect(requiredRuntimeVersionForScene({ layers: [], playout: loop })).toBe('1.3.11');
      for (const holdTimerStart of ['hold-start', 'outro-start'] as const) {
        expect(
          requiredRuntimeVersionForScene({ ...clip, playout: { ...loop, holdTimerStart } }),
        ).toBe('1.3.9');
      }
    }
    expect(requiredRuntimeVersionForScene({ ...clip, playout: { mode: 'auto-out' } })).toBe(
      '1.1.0',
    );
    expect(
      requiredRuntimeVersionForScene({ ...clip, playout: { ...playout, mode: 'manual' } }),
    ).toBe('1.1.0');
  });
});
