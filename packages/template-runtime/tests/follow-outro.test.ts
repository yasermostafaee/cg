import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import type * as LottieBridge from '@cg/lottie-bridge';
import type { Element, Scene } from '@cg/shared-schema';

/**
 * Session V — the owner's defect: a FOLLOW-source video plays its intro, freezes at the
 * derived Outro-start boundary, and past the composition's out point NEVER plays its outro — on the canvas and
 * in the preview alike — while the SAME scene with manual phase marks plays intro AND
 * outro correctly.
 *
 * The fixtures carry legacy phase values deliberately: under composition-owned Follow every
 * one is ignored, so any code path that still reads them is caught.
 *
 * Owner's recipe: out point WITH ROOM AFTER IT (out at 72 of 150 @ 50 fps ⇒ the OUT
 * segment is 1.56 s), content start 25 (entrance 0.5 s), 5 s clip.
 * The resulting window is intro [0 → 500], middle [500 → 3440], outro [3440 → 5000].
 */

const { handles } = vi.hoisted(() => ({
  handles: [] as { frames: number[]; destroyed: boolean; el: HTMLElement }[],
}));

vi.mock('@cg/lottie-bridge', async (importOriginal) => ({
  ...(await importOriginal<typeof LottieBridge>()),
  createLottiePlayer: (container: HTMLElement) => {
    const h = {
      element: container,
      el: container,
      frames: [] as number[],
      destroyed: false,
      play: () => undefined,
      pause: () => undefined,
      stop: () => undefined,
      destroy() {
        h.destroyed = true;
      },
      goToFrame(f: number) {
        h.frames.push(f);
      },
      get isAlive() {
        return !h.destroyed;
      },
    };
    handles.push(h);
    return h;
  },
}));

const { createRuntime } = await import('../src/runtime.js');

function makeClock() {
  let ms = 0;
  const rafs = new Map<number, (ts: number) => void>();
  const timers: { id: number; due: number; cb: () => void }[] = [];
  let nextId = 1;
  return {
    now: () => ms,
    raf: (cb: (ts: number) => void) => {
      const id = nextId++;
      rafs.set(id, cb);
      return id;
    },
    cancel: (h: number) => {
      rafs.delete(h);
    },
    setTimeout: (cb: () => void, delay: number) => {
      const id = nextId++;
      timers.push({ id, due: ms + delay, cb });
      return id;
    },
    clearTimeout: (h: unknown) => {
      const i = timers.findIndex((t) => t.id === h);
      if (i >= 0) timers.splice(i, 1);
    },
    advance: (delta: number) => {
      ms += delta;
      const due = timers.filter((t) => t.due <= ms).sort((a, b) => a.due - b.due);
      for (const t of due) {
        const i = timers.indexOf(t);
        if (i >= 0) timers.splice(i, 1);
        t.cb();
      }
      const round = [...rafs.entries()];
      for (const [id] of round) rafs.delete(id);
      for (const [, cb] of round) cb(ms);
    },
  };
}

async function run(clock: ReturnType<typeof makeClock>, totalMs: number, step = 20): Promise<void> {
  let left = totalMs;
  while (left > 0) {
    const d = Math.min(step, left);
    clock.advance(d);
    left -= d;
    for (let i = 0; i < 6; i += 1) await Promise.resolve();
  }
}

const baseTransform = {
  position: { x: 0, y: 0 },
  size: { w: 400, h: 200 },
  scale: { x: 1, y: 1 },
  rotation: 0,
  anchor: { x: 0, y: 0 },
};

const DURATION_MS = 5000;

/** The product's own attach seeds: stored decoys under follow are `outroStart: durationMs`. */
function followVideo(id: string, o: { holdAt?: number; storedOutroStart?: number } = {}): Element {
  return {
    id,
    name: id,
    type: 'video',
    transform: baseTransform,
    opacity: 1,
    visible: true,
    locked: false,
    zIndex: 0,
    assetId: `asset-${id}`,
    durationMs: DURATION_MS,
    // Most tests in this file isolate OUT timing, so freeze the derived middle. Looping the same
    // range is pinned in follow-composition.test.ts.
    holdBehavior: 'freeze',
    phases: {
      introEnd: 2500,
      outroStart: o.storedOutroStart ?? DURATION_MS,
      source: 'composition',
      ...(o.holdAt !== undefined ? { holdAt: o.holdAt } : {}),
    },
  } as unknown as Element;
}

/** The manual-phase CONTROL on the same clip — the configuration the owner proved works. */
function manualVideo(id: string): Element {
  return {
    id,
    name: id,
    type: 'video',
    transform: baseTransform,
    opacity: 1,
    visible: true,
    locked: false,
    zIndex: 0,
    assetId: `asset-${id}`,
    durationMs: DURATION_MS,
    holdBehavior: 'freeze',
    phases: { introEnd: 3000, outroStart: 3000, source: 'manual' },
  } as unknown as Element;
}

function bgShape(id: string): Element {
  return {
    id,
    name: id,
    type: 'shape',
    shape: 'rect',
    fill: { kind: 'solid', color: '#123456' },
    transform: baseTransform,
    opacity: 0,
    visible: true,
    locked: false,
    zIndex: 0,
    animation: {
      tracks: {
        opacity: {
          keyframes: [
            { frame: 0, value: 0, easing: 'linear' },
            { frame: 50, value: 1, easing: 'linear' },
          ],
        },
      },
    },
  } as unknown as Element;
}

function ownerText(): Element {
  return {
    ...bgShape('plain-text'),
    type: 'text',
    text: 'Sample',
    font: { family: 'sans-serif', size: 48, weight: 400 },
    animation: {
      tracks: {
        opacity: {
          keyframes: [
            { frame: 261, value: 0, easing: 'linear' },
            { frame: 302, value: 1, easing: 'linear' },
            { frame: 510, value: 1, easing: 'linear' },
            { frame: 539, value: 0, easing: 'linear' },
          ],
        },
      },
    },
  } as unknown as Element;
}

describe('B-431 — plain text and a Follow video share the authored Outro', () => {
  it('waits for a nested Follow video after its parent Outro finishes', async () => {
    const clock = makeClock();
    const child = scene([followVideo('nested-background')], { id: 'nested' });
    const instance = {
      ...bgShape('instance'),
      type: 'composition',
      compositionId: child.id,
      opacity: 1,
    } as Element;
    const runtime = createRuntime(
      scene([instance], {
        frameRange: { in: 0, out: 130 },
        activeRange: { in: 0, out: 130 },
        lifecycle: { outPoint: 100 },
        compositions: [child],
      }),
      { skipFontLoad: true, installGlobals: false, clock },
    );
    const time = [...spyVideoTimes(clock).values()][0]!;
    await runtime.play({});
    await run(clock, 2_200);
    const stopping = runtime.stop();
    await run(clock, 900);
    expect(time()).toBeCloseTo(4.34, 2);
    expect(onAir()).toBe(true);
    await run(clock, 800);
    await stopping;
    expect(time()).toBeCloseTo(5, 2);
    expect(onAir()).toBe(false);
    runtime.remove();
  });

  it('parks an undilated timeline scrub at the same delayed boundary', () => {
    const runtime = createRuntime(
      scene(
        [
          {
            ...followVideo('background'),
            durationMs: 14320,
            phases: { source: 'composition', outroDelayFrames: 30 },
          } as Element,
        ],
        {
          frameRange: { in: 0, out: 716 },
          activeRange: { in: 0, out: 716 },
          lifecycle: { outPoint: 510, contentStart: 261 },
        },
      ),
      { skipFontLoad: true, installGlobals: false },
    );
    const time = spyVideoTimes({ now: () => 0 }).get('background')!;
    runtime.tick(510);
    expect(time()).toBeCloseTo(10.8, 3);
    runtime.tick(539);
    expect(time()).toBeCloseTo(10.8, 3);
    runtime.tick(541);
    expect(time()).toBeCloseTo(10.82, 3);
    runtime.tick(716);
    expect(time()).toBeCloseTo(14.32, 3);
    runtime.remove();
  });

  it('D-228 — a 607 ms delay waits through frame 540 and enters on the same frame as scrub', async () => {
    const video = followVideo('background');
    if (video.type !== 'video') throw new Error('Expected video fixture');
    video.durationMs = 14_320;
    video.phases = { source: 'composition', outroDelayMs: 607 };
    const clock = makeClock();
    const runtime = createRuntime(
      scene([ownerText(), video], {
        frameRange: { in: 0, out: 716 },
        activeRange: { in: 0, out: 716 },
        lifecycle: { outPoint: 510, contentStart: 261 },
      }),
      { skipFontLoad: true, installGlobals: false, clock },
    );
    const time = spyVideoTimes(clock).get('background')!;
    runtime.tick(540);
    expect(time()).toBeCloseTo(10.807, 4);
    runtime.tick(541);
    expect(time()).toBeCloseTo(10.82, 4);
    await runtime.play({});
    await run(clock, 10_400);
    const stopping = runtime.stop();
    await run(clock, 600);
    expect(time()).toBeCloseTo(10.807, 4);
    await run(clock, 20);
    expect(time()).toBeCloseTo(10.82, 4);
    await run(clock, 3_540);
    await stopping;
    expect(time()).toBeCloseTo(14.32, 4);
    expect(onAir()).toBe(false);
    runtime.remove();
  });

  it.each([0, 30])('honors the 510–539 fade with a %i-frame video delay', async (delay) => {
    const video = {
      ...followVideo('background'),
      durationMs: 14320,
      phases: { source: 'composition', ...(delay > 0 && { outroDelayFrames: delay }) },
    } as Element;
    const clock = makeClock();
    const frames: number[] = [];
    // Extend the active end by the delay to preserve the original 206-frame video tail.
    const activeRange = { in: 0, out: 716 + delay };
    const runtime = createRuntime(
      scene([ownerText(), video], {
        frameRange: activeRange,
        activeRange,
        lifecycle: { outPoint: 510, contentStart: 261 },
      }),
      {
        skipFontLoad: true,
        installGlobals: false,
        clock,
        onRootFrame: (frame) => frames.push(frame),
      },
    );
    const time = spyVideoTimes(clock).get('background')!;
    const text = document.querySelector<HTMLElement>('[data-cg-element-id="plain-text"]')!;
    await runtime.play({});
    await run(clock, 10_400);
    expect(Number(text.style.opacity)).toBe(1);
    expect(time()).toBeCloseTo(10.2, 2);

    const stopping = runtime.stop();
    await run(clock, 300);
    expect(Number(text.style.opacity)).toBeCloseTo(14 / 29, 2);
    expect(time()).toBeCloseTo(delay > 0 ? 10.2 : 10.5, 1);
    expect(frames.at(-1)).toBe(525);
    expect(onAir()).toBe(true);
    if (delay > 0) {
      await run(clock, 299);
      expect(frames.at(-1)).toBe(539);
      expect(Number(text.style.opacity)).toBe(0);
      expect(time()).toBeCloseTo(10.2, 2);
      runtime.pause();
      await run(clock, 500);
      expect(time()).toBeCloseTo(10.2, 2);
      runtime.resume();
      await run(clock, 100);
      expect(time()).toBeGreaterThan(10.2);
    }
    await run(clock, 4_600);
    await stopping;
    expect(time()).toBeCloseTo(14.32, 2);
    expect(frames.at(-1)).toBe(activeRange.out);
    expect(onAir()).toBe(false);
    runtime.remove();
  });
});

/** Owner's composition: out at 72 of 150 @ 50 fps — the OUT segment is 1.56 s of room. */
function scene(children: Element[], over: Record<string, unknown> = {}): Scene {
  return {
    schemaVersion: 1,
    id: 's-follow-outro',
    name: 'follow-outro',
    templateType: 'custom',
    resolution: { width: 400, height: 200 },
    frameRate: 50,
    safeAreas: { title: 10, action: 5 },
    frameRange: { in: 0, out: 150 },
    activeRange: { in: 0, out: 150 },
    lifecycle: { outPoint: 72, contentStart: 25 },
    editorBackdrop: 'transparent',
    layers: [
      { id: 'pl', name: 'main', visible: true, locked: false, blendMode: 'normal', children },
    ],
    fields: [],
    bindings: [],
    fonts: [],
    metadata: { createdAt: '2026-08-13T00:00:00.000Z', updatedAt: '2026-08-13T00:00:00.000Z' },
    ...over,
  } as unknown as Scene;
}

const onAir = (): boolean => !document.body.classList.contains('cg-pending');
const tickerMeasure = (node: HTMLElement): number => (node.textContent?.length ?? 0) * 10;

/**
 * A LINEAR-playback media model against the injected clock (the same shape as
 * video-driver.test.ts's mockVideo, applied at the DOM node): unlike the plain
 * backing store the short-phase lifecycle tests use, this one ADVANCES while
 * playing — the owner's windows here are seconds long, and a non-advancing head
 * would trip the signed drift policy into re-basing the clock forever (an intro
 * longer than the resume grace would never complete, in ANY configuration).
 */
function spyVideoTimes(clock: { now: () => number }): Map<string, () => number> {
  const getters = new Map<string, () => number>();
  document.querySelectorAll<HTMLVideoElement>('video[data-cg-element-id]').forEach((v) => {
    let pos = 0;
    let playing = false;
    let anchor = 0;
    const at = (): number => (playing ? pos + (clock.now() - anchor) / 1000 : pos);
    Object.defineProperty(v, 'currentTime', {
      get: at,
      set: (x: number) => {
        pos = x;
        anchor = clock.now();
      },
      configurable: true,
    });
    Object.defineProperty(v, 'play', {
      value: () => {
        pos = at();
        anchor = clock.now();
        playing = true;
        return Promise.resolve();
      },
      configurable: true,
    });
    Object.defineProperty(v, 'pause', {
      value: () => {
        pos = at();
        playing = false;
      },
      configurable: true,
    });
    getters.set(v.dataset['cgElementId']!, at);
  });
  return getters;
}

beforeEach(() => {
  document.body.innerHTML = '';
  document.body.className = '';
  handles.length = 0;
});
afterEach(() => {
  document.body.innerHTML = '';
  document.body.className = '';
});

describe('session V — a FOLLOW video plays its OUTRO on exit (the preview path)', () => {
  it('legacy holdAt set: out() still plays the composition-derived ENDING [3440 → 5000]', async () => {
    const clock = makeClock();
    const r = createRuntime(scene([bgShape('bg'), followVideo('v', { holdAt: 3000 })]), {
      skipFontLoad: true,
      installGlobals: false,
      clock,
      tickerMeasure,
    });
    const times = spyVideoTimes(clock);
    await r.play({});
    await run(clock, 900);
    expect(times.get('v')!()).toBeCloseTo(3.44, 2);

    const outP = r.out();
    await run(clock, 400); // mid-outro (outro span is 1560 ms)
    // The background exit must be WAITING on the video's element outro.
    expect(onAir()).toBe(true);

    await run(clock, 1400); // outro completes
    await outP;
    await run(clock, 2000); // the background OUT segment [72 → 150] is 1.56 s
    // Session Y re-pin (deliberate): the outro is END-anchored [5000 − 1560 → 5000] — the
    // clip's own ending, landing on its LAST moment at removal; never the static middle.
    expect(times.get('v')!()).toBeCloseTo(5.0, 2);
    expect(onAir()).toBe(false);
    r.remove();
  });

  it('holdAt absent derives the same ending', async () => {
    const clock = makeClock();
    const r = createRuntime(scene([bgShape('bg'), followVideo('v')]), {
      skipFontLoad: true,
      installGlobals: false,
      clock,
      tickerMeasure,
    });
    const times = spyVideoTimes(clock);
    await r.play({});
    await run(clock, 900);
    expect(times.get('v')!()).toBeCloseTo(3.44, 2);

    const outP = r.out();
    await run(clock, 1800); // the end-anchored outro [3440 → 5000] completes
    await outP;
    await run(clock, 2200);
    expect(times.get('v')!()).toBeCloseTo(5.0, 2);
    r.remove();
  });

  it('CONTROL — the manual-phase configuration of the same clip plays its outro', async () => {
    const clock = makeClock();
    const r = createRuntime(scene([bgShape('bg'), manualVideo('v')]), {
      skipFontLoad: true,
      installGlobals: false,
      clock,
      tickerMeasure,
    });
    const times = spyVideoTimes(clock);
    await r.play({});
    await run(clock, 3400); // intro [0 → 3000], freeze at 3.0
    expect(times.get('v')!()).toBeCloseTo(3.0, 2);

    const outP = r.out();
    await run(clock, 2400); // outro [3000 → 5000] completes
    await outP;
    await run(clock, 1000);
    expect(times.get('v')!()).toBeCloseTo(5.0, 2);
    r.remove();
  });
});

describe('session V — a FOLLOW video maps the OUTRO window under the playhead (the canvas path)', () => {
  it('holdAt set: ticks past the out point map the clip’s ENDING [3440 → 5000] (session Y re-pin)', () => {
    const r = createRuntime(scene([followVideo('v', { holdAt: 3000 })]), {
      skipFontLoad: true,
      installGlobals: false,
    });
    const times = spyVideoTimes({ now: () => 0 });
    r.tick(72); // the out point — the seam jumps to the ending's first frame (deliberate)
    expect(times.get('v')!()).toBeCloseTo(3.44, 2);
    r.tick(80); // 160 ms into the OUT
    expect(times.get('v')!()).toBeCloseTo(3.6, 2);
    r.tick(150); // the active end — the clip's LAST moment
    expect(times.get('v')!()).toBeCloseTo(5.0, 2);
    r.remove();
  });

  it('holdAt absent: the same ending — END-anchored, independent of H (session Y)', () => {
    const r = createRuntime(scene([followVideo('v')]), {
      skipFontLoad: true,
      installGlobals: false,
    });
    const times = spyVideoTimes({ now: () => 0 });
    r.tick(80);
    expect(times.get('v')!()).toBeCloseTo(3.6, 2); // 3440 + 160
    r.remove();
  });
});

/** The Lottie mirror: a 1 s clip at fr 100; composition entrance 0.5 s ⇒ frame 50. */
const lottieAssets = { a: { ip: 0, op: 100, fr: 100, w: 400, h: 200, layers: [] } };
function followLottie(id: string): Element {
  return {
    id,
    name: id,
    type: 'lottie',
    transform: baseTransform,
    opacity: 1,
    visible: true,
    locked: false,
    zIndex: 0,
    assetId: 'a',
    speed: 1,
    loopMode: 'none',
    holdBehavior: 'freeze',
    // The product's attach decoys (outroStart = op) + an authored holdAt, both clip frames.
    phases: { introEnd: 50, outroStart: 100, source: 'composition', holdAt: 60 },
  } as unknown as Element;
}

describe('session V — the LOTTIE mirror: the same wiring plays the follow outro on exit', () => {
  it('out() drives the clip frames from the hold frame through the derived outro window', async () => {
    const clock = makeClock();
    const r = createRuntime(scene([bgShape('bg'), followLottie('lot')]), {
      skipFontLoad: true,
      installGlobals: false,
      clock,
      tickerMeasure,
      lottieAssets,
    });
    await r.play({});
    await run(clock, 900);
    const held = handles[0]!.frames.at(-1);
    expect(held).toBe(0); // D-186: the whole-clip Outro starts at 0, and Freeze uses that boundary

    const outP = r.out();
    // Session Y: outSpan 1.56 s ≥ the 1 s clip ⇒ the WHOLE clip is the outro [0 → 100]
    // (the wholeClipOutro clamp) — the ending plays in full over the clip's own 1 s.
    await run(clock, 1200);
    await outP;
    await run(clock, 2000);
    expect(handles[0]!.frames.at(-1)).toBe(100); // the clip's LAST frame, not frozen at 60
    expect(onAir()).toBe(false);
    r.remove();
  });
});

describe('session V — the FOUND SEAM, pinned: outPoint at the active end ⇒ NO OUT segment ⇒ no outro', () => {
  // The owner's scene shape, reconstructed by instrumentation: "out at 72 of 150" where the
  // 150 is the RULER (frameRange) and the ACTIVE range ends at 72 — reachable by ordinary
  // authoring (shrink-then-regrow pins active.out; the out-marker drag clamps at it). The
  // derived outSpan is 0, so the follow window has NO outro: outroEndMs === holdMs. This is
  // the STANDING RULE (the OUT on air plays [outPoint → active.out]; zero room, zero outro),
  // pinned here so it can never silently change shape — the operator-facing fix is the
  // `noOutSegment` clamp flag + Inspector hint, and the store now re-clamps so the range
  // cannot STRAND (store-scene-active-region.test.ts). If the outro should instead follow
  // the ROOM AFTER the out point on the ruler, that is a RULE change — the owner's call.
  const sceneC = (children: Element[]): Scene =>
    scene(children, {
      activeRange: { in: 0, out: 72 },
      lifecycle: { outPoint: 72, contentStart: 25 },
    });

  it('canvas: manual ticks keep walking the source when the composition has no Outro', () => {
    const r = createRuntime(sceneC([followVideo('v', { holdAt: 3000 })]), {
      skipFontLoad: true,
      installGlobals: false,
    });
    const times = spyVideoTimes({ now: () => 0 });
    r.tick(72);
    expect(times.get('v')!()).toBeCloseTo(1.44, 2);
    r.tick(100); // no composition-owned Outro: static authoring keeps walking the source once
    expect(times.get('v')!()).toBeCloseTo(2.0, 2);
    r.tick(150);
    expect(times.get('v')!()).toBeCloseTo(3.0, 2);
    r.remove();
  });

  it('preview: the exit completes WITHOUT a video outro — held look through the fade, never a wedge', async () => {
    const clock = makeClock();
    const r = createRuntime(sceneC([bgShape('bg'), followVideo('v', { holdAt: 3000 })]), {
      skipFontLoad: true,
      installGlobals: false,
      clock,
      tickerMeasure,
    });
    const times = spyVideoTimes(clock);
    await r.play({});
    await run(clock, 900);
    expect(times.get('v')!()).toBeCloseTo(5.0, 2);

    const outP = r.out();
    await run(clock, 1000); // content fade (400 ms) + the ZERO-length background OUT
    await outP;
    await run(clock, 500);
    expect(times.get('v')!()).toBeCloseTo(5.0, 2); // no outro was played — by rule, not by loss
    expect(onAir()).toBe(false); // and the exit is clean: nothing waited on a phantom outro
    r.remove();
  });

  it('lottie: the same zero-OUT-segment rule through the same window', () => {
    const r = createRuntime(sceneC([followLottie('lot')]), {
      skipFontLoad: true,
      installGlobals: false,
      lottieAssets,
    });
    r.tick(100); // past the out point on the ruler
    expect(handles[0]!.frames.at(-1)).toBe(100); // Follow scrub walks once to the derived clip end
    r.remove();
  });
});

describe('session V (sharpened brief) — the outro BOUNDARY is exact, and it TRACKS the out point', () => {
  // The owner's second report read the follow outro as starting LATE — delay ≈ the comp's own
  // [active.in → outPoint] span. MEASURED at HEAD across seven variants and both preview exit
  // mechanisms: the delay does not exist — first motion is at outPoint + 1 frame everywhere,
  // and moving the out point moves first motion WITH it. These pins hold the boundary EXACT
  // (the earlier pins sat 8–10 frames past it, where a comp-intro-sized delay could hide) so
  // a wrong-anchor regression in the tick pair or the mode selection fails loudly, one frame
  // past the out point, not "eventually".
  const OWNER_SHARP = {
    activeRange: { in: 0, out: 240 },
    frameRange: { in: 0, out: 240 },
    lifecycle: { outPoint: 140, contentStart: 25 },
  };

  it('video canvas: t(outPoint) is the ENDING’s first frame, and t(outPoint + 1) has already advanced', () => {
    const r = createRuntime(scene([followVideo('v', { holdAt: 3000 })], OWNER_SHARP), {
      skipFontLoad: true,
      installGlobals: false,
    });
    const times = spyVideoTimes({ now: () => 0 });
    r.tick(139);
    expect(times.get('v')!()).toBeCloseTo(2.78, 3); // manual authoring walks the Middle once
    // Session Y: outSpan 2 s ⇒ the END-anchored outro is [3000 → 5000] — its start happens
    // to EQUAL H on this fixture, so the boundary values are unchanged; the MEANING moved
    // (the ending's first frame, not the hold's continuation).
    r.tick(140);
    expect(times.get('v')!()).toBeCloseTo(3.0, 3);
    r.tick(141); // ONE frame past: 20 ms into the OUT — this is the assertion that catches a delay
    expect(times.get('v')!()).toBeCloseTo(3.02, 3);
    r.tick(142);
    expect(times.get('v')!()).toBeCloseTo(3.04, 3);
    r.remove();
  });

  it('video canvas: moving the out point moves the boundary WITH it (no residual anchor)', () => {
    // Session Y: the boundary value is the END-anchored outro start, 5000 − outSpan·1000.
    for (const [outP, entry] of [
      [60, 1.4],
      [100, 2.2],
      [140, 3.0],
    ] as const) {
      document.body.innerHTML = '';
      const r = createRuntime(
        scene([followVideo('v', { holdAt: 3000 })], {
          ...OWNER_SHARP,
          lifecycle: { outPoint: outP, contentStart: 25 },
        }),
        { skipFontLoad: true, installGlobals: false },
      );
      const times = spyVideoTimes({ now: () => 0 });
      r.tick(outP);
      expect(times.get('v')!()).toBeCloseTo(entry, 3);
      r.tick(outP + 1);
      expect(times.get('v')!()).toBeCloseTo(entry + 0.02, 3);
      r.remove();
    }
  });

  it('lottie canvas: the same one-frame boundary through the frames adapter', () => {
    const r = createRuntime(scene([followLottie('lot')], OWNER_SHARP), {
      skipFontLoad: true,
      installGlobals: false,
      lottieAssets,
    });
    // Session Y: outSpan 2 s ≥ the 1 s clip ⇒ the whole clip is the outro [0 → 100]; the
    // boundary jumps from the held frame 60 to the ending's start.
    r.tick(140);
    expect(handles[0]!.frames.at(-1)).toBe(0);
    r.tick(141); // 20 ms = 2 clip frames at fr 100
    expect(handles[0]!.frames.at(-1)).toBe(2);
    r.remove();
  });

  it('preview AUTO-OUT (timed hold): the outro advances from its held boundary immediately', async () => {
    // The auto-exit path (PlayoutController.startOutro → beforeOutro → the ledger) had NO
    // follow coverage: comp intro [0 → 140] is 2.8 s wall, hold 400 ms, so the OUT begins at
    // 3200 ms — the clip is already held at 3 s and must advance within a tick of exit, never a
    // comp-anchored offset later.
    const clock = makeClock();
    const r = createRuntime(
      scene([bgShape('bg'), followVideo('v', { holdAt: 3000 })], {
        ...OWNER_SHARP,
        playout: { mode: 'auto-out', holdSource: 'timed', holdMs: 400 },
      }),
      { skipFontLoad: true, installGlobals: false, clock, tickerMeasure },
    );
    const times = spyVideoTimes(clock);
    await r.play({});
    let firstOutroMs = -1;
    for (let i = 0; i < 400 && firstOutroMs === -1; i++) {
      clock.advance(20);
      for (let j = 0; j < 6; j += 1) await Promise.resolve();
      const t = times.get('v')!();
      if (clock.now() > 1000 && t > 3.0005) firstOutroMs = clock.now();
    }
    expect(firstOutroMs).toBeGreaterThan(3150); // never EARLY (the hold is real)
    expect(firstOutroMs).toBeLessThanOrEqual(3280); // and never late beyond timer granularity
    r.remove();
  });
});

/** A finite 2-pass drain ticker whose crawl OUTLIVES the out point by design. */
function slowTicker(id: string, over: Record<string, unknown> = {}): Element {
  return {
    id,
    name: id,
    type: 'ticker',
    transform: baseTransform,
    opacity: 1,
    visible: true,
    locked: false,
    zIndex: 0,
    font: {
      family: 'Vazirmatn',
      weight: 500,
      style: 'normal',
      size: 36,
      lineHeight: 1.4,
      letterSpacing: 0,
    },
    color: '#FFFFFF',
    direction: 'ltr',
    speed: 50,
    gap: 10,
    repeat: 2,
    cycleBoundary: 'drain',
    items: [
      { id: 'a', text: 'aaaaaaaaaa' },
      { id: 'b', text: 'bbbbbbbbbb' },
      { id: 'c', text: 'cccccccccc' },
    ],
    ...over,
  } as unknown as Element;
}

describe('session X — the CONTENT-DRIVEN hold: the outro begins at content completion, NOT at the out point', () => {
  // The owner's file, measured (design.md §10.2): auto-out + content-driven + a repeat-2 drain
  // ticker ⇒ the video left H 4.94 s AFTER the out point's wall position — exactly the ticker's
  // remaining crawl. That is the SHIPPED lifecycle: `outPoint` is where the HOLD begins; a
  // content-driven hold lasts until the content completes, so the outro CANNOT begin at the out
  // point by construction. Pinned here so the contract is explicit, with a TIMED control
  // proving the delay is the hold source and nothing else.
  const DOC = {
    activeRange: { in: 0, out: 150 },
    frameRange: { in: 0, out: 150 },
    lifecycle: { outPoint: 75, contentStart: 25 },
    playout: { mode: 'auto-out', holdSource: 'content-driven' },
  };
  // Follow window on the 5 s clip: entrance 0.5 s; OUT span 1.5 s ⇒ Freeze holds at the
  // END-anchored Outro start, 3500 ms. The ticker's 2-pass drain crawl at
  // 50 px/s runs ~14 s ≫ the out point's 1.5 s wall position.

  async function playAndTrack(
    over: Record<string, unknown>,
    tickerOver: Record<string, unknown> = {},
  ): Promise<{ outroAdvancedMs: number; endMs: number; finalT: number }> {
    const clock = makeClock();
    document.body.innerHTML = '';
    const r = createRuntime(
      scene([bgShape('bg'), slowTicker('tk', tickerOver), followVideo('v', { holdAt: 3000 })], {
        ...DOC,
        ...over,
      }),
      { skipFontLoad: true, installGlobals: false, clock, tickerMeasure },
    );
    const times = spyVideoTimes(clock);
    await r.play({});
    let outroAdvancedMs = -1;
    for (let i = 1; i <= 3000; i++) {
      clock.advance(20);
      for (let j = 0; j < 6; j += 1) await Promise.resolve();
      if (outroAdvancedMs === -1 && clock.now() > 1000 && times.get('v')!() > 3.5005) {
        outroAdvancedMs = clock.now();
      }
      if (outroAdvancedMs !== -1 && clock.now() >= outroAdvancedMs + 2000) break;
    }
    const endMs = clock.now();
    const finalT = times.get('v')!();
    r.remove();
    return { outroAdvancedMs, endMs, finalT };
  }

  it('the video holds Outro start until the crawl drains, then continues forward', async () => {
    const { outroAdvancedMs, finalT } = await playAndTrack({});
    // The out point sits at 1.5 s wall. The outro must NOT have begun there — the hold is
    // content-driven and the crawl is still running (this is the owner's measured delay).
    expect(outroAdvancedMs).toBeGreaterThan(1500 + 5000); // content governs, not the marker
    // And once the content completes, the follow outro itself is intact — session Y:
    // the END-anchored [3500 → 5000], finishing on the clip's last moment.
    expect(finalT).toBeCloseTo(5.0, 2);
  });

  it('the ticker LIFESPAN trimmed to the out point does NOT shorten the hold — the gate is visibility-only', async () => {
    // The owner's workaround attempt: `lifespan {in: 25, out: 75}` (= contentStart → outPoint).
    // Measured on his file: the crawl runs on regardless — the lifespan gate hides frames, it
    // neither ends the crawl nor detaches it from the hold. Recorded for session W's design.
    const base = await playAndTrack({});
    const trimmed = await playAndTrack({}, { lifespan: { in: 25, out: 75 } });
    expect(trimmed.outroAdvancedMs).toBeGreaterThan(1500 + 5000); // still content-governed
    expect(Math.abs(trimmed.outroAdvancedMs - base.outroAdvancedMs)).toBeLessThanOrEqual(40);
  });

  it('CONTROL — a TIMED hold starts the outro at outPoint + holdMs: the delay IS the hold source', async () => {
    const { outroAdvancedMs, finalT } = await playAndTrack({
      playout: { mode: 'auto-out', holdSource: 'timed', holdMs: 200 },
    });
    expect(outroAdvancedMs).toBeGreaterThan(1600); // never early — the hold is real
    expect(outroAdvancedMs).toBeLessThanOrEqual(1840); // out point + holdMs + timer granularity
    expect(finalT).toBeCloseTo(5.0, 2);
  });
});

describe('session Y — THE CORRECTED RULE: a follower’s outro is the CLIP’S OWN ENDING', () => {
  // The owner's paired files (normal.cgproj / follow.cgproj), verbatim: 25 fps, comp 358 f,
  // contentStart 125, outPoint 260; the converted clip is 358 frames @ 25 fps ⇒ clip and comp
  // frames are 1:1. His clip: intro 0→125, static 125→260, authored build-off 260→358.
  // The OLD rule played clip [125 → 223] (the static middle) as "the outro" and NEVER played
  // the build-off; the corrected rule plays [260 → 358] — the clip's own ending — landing on
  // the last frame exactly as the composition removes the element. The stored seed phases
  // ({introEnd: durationMs/2, outroStart: durationMs} — what attach used to write) are the
  // SEED SIGNATURE, not authored intent, and derive as if absent.
  const OWNER_Y = {
    frameRate: 25,
    frameRange: { in: 0, out: 358 },
    activeRange: { in: 0, out: 358 },
    lifecycle: { outPoint: 260, contentStart: 125 },
    playout: { mode: 'manual', holdBehavior: 'loop' },
  };
  const ownerVideo = (): Element =>
    ({
      id: 'v',
      name: 'v',
      type: 'video',
      transform: baseTransform,
      opacity: 1,
      visible: true,
      locked: false,
      zIndex: 0,
      assetId: 'asset-v',
      durationMs: 14_320,
      holdBehavior: 'loop',
      phases: { introEnd: 7160, outroStart: 14_320, source: 'composition' },
    }) as unknown as Element;

  it('canvas: the OUT phase drives clip frames 260 → 358 — the build-off, ending on the last frame', () => {
    const r = createRuntime(scene([ownerVideo()], OWNER_Y), {
      skipFontLoad: true,
      installGlobals: false,
    });
    const times = spyVideoTimes({ now: () => 0 });
    // The intro half is UNCHANGED and must stay so: clip 0 → 125 over the entrance, hold at H.
    r.tick(60);
    expect(times.get('v')!()).toBeCloseTo(2.4, 3); // 60 f × 40 ms — inside the intro
    r.tick(125);
    expect(times.get('v')!()).toBeCloseTo(5.0, 3); // composition-derived middle starts here
    r.tick(200);
    expect(times.get('v')!()).toBeCloseTo(8.0, 3); // default Video behavior loops the middle
    // The corrected outro: END-anchored [14320 − 3920 → 14320] = clip frames 260 → 358.
    r.tick(260);
    expect(times.get('v')!()).toBeCloseTo(10.4, 3); // the build-off's first frame
    r.tick(261);
    expect(times.get('v')!()).toBeCloseTo(10.44, 3);
    r.tick(358);
    expect(times.get('v')!()).toBeCloseTo(14.32, 3); // the clip's LAST frame at removal
    r.remove();
  });

  it('preview: out() plays the build-off [10.4 → 14.32], not the static middle', async () => {
    const clock = makeClock();
    const r = createRuntime(scene([bgShape('bg'), ownerVideo()], OWNER_Y), {
      skipFontLoad: true,
      installGlobals: false,
      clock,
      tickerMeasure,
    });
    const times = spyVideoTimes(clock);
    await r.play({});
    await run(clock, 5600); // entrance 5 s, then 0.6 s through the looping middle
    expect(times.get('v')!()).toBeCloseTo(5.6, 2);

    const outP = r.out();
    await run(clock, 440);
    // After the 400 ms content fade, the composition and Follow video enter Outro together.
    // The video jumps from the held static look to the build-off's first frame.
    expect(times.get('v')!()).toBeGreaterThanOrEqual(10.4);
    await run(clock, 4200); // the 3.92 s build-off completes
    await outP;
    await run(clock, 4200);
    expect(times.get('v')!()).toBeCloseTo(14.32, 2); // the authored ending, fully played
    r.remove();
  });

  it('stored authored phases are ignored under composition-owned Follow', () => {
    // Deliberately non-seed values on the same clip must not change the composition mapping.
    const authored = {
      ...(ownerVideo() as unknown as Record<string, unknown>),
      phases: { introEnd: 2000, outroStart: 12_000, source: 'composition' },
    } as unknown as Element;
    const r = createRuntime(scene([authored], OWNER_Y), {
      skipFontLoad: true,
      installGlobals: false,
    });
    const times = spyVideoTimes({ now: () => 0 });
    r.tick(25);
    expect(times.get('v')!()).toBeCloseTo(1.0, 3);
    r.tick(100);
    expect(times.get('v')!()).toBeCloseTo(4.0, 3);
    r.tick(125);
    expect(times.get('v')!()).toBeCloseTo(5.0, 3);
    r.tick(200);
    expect(times.get('v')!()).toBeCloseTo(8.0, 3);
    r.tick(260);
    expect(times.get('v')!()).toBeCloseTo(10.4, 3);
    r.tick(358);
    expect(times.get('v')!()).toBeCloseTo(14.32, 3);
    r.remove();
  });
});
