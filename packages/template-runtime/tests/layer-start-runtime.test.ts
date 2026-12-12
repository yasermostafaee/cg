/** @vitest-environment jsdom */
import { afterEach, describe, expect, it } from 'vitest';
import { SceneSchema, type Scene } from '@cg/shared-schema';
import { createRuntime } from '../src/runtime.js';
import { buildThumbnailScene } from '../src/thumbnail-scene.js';

function frameClock() {
  let now = 0;
  let next = 0;
  const pending = new Map<number, (ms: number) => void>();
  return {
    now: () => now,
    raf(callback: (ms: number) => void) {
      pending.set(++next, callback);
      return next;
    },
    cancel: (id: number) => pending.delete(id),
    advance(ms: number) {
      now += ms;
      const round = [...pending.values()];
      pending.clear();
      for (const callback of round) callback(now);
    },
  };
}

function base(id: string) {
  return {
    id,
    name: id,
    transform: {
      position: { x: 0, y: 0 },
      size: { w: 200, h: 100 },
      scale: { x: 1, y: 1 },
      rotation: 0,
      anchor: { x: 0, y: 0 },
    },
    opacity: 1,
    visible: true,
    locked: false,
    zIndex: 0,
  };
}

function instance(id: string, start = 19, compositionId = 'reveal') {
  return {
    ...base(id),
    type: 'composition',
    compositionId,
    lifespan: { in: start, out: 47 },
    keyframesFromLayerStart: true,
  };
}

function comp(id: string, children: unknown[], out: number) {
  return {
    id,
    name: id,
    resolution: { width: 200, height: 100 },
    frameRange: { in: 0, out },
    editorBackdrop: 'transparent',
    layers: [
      { id: id + '-layer', name: id, visible: true, locked: false, blendMode: 'normal', children },
    ],
  };
}

const ramp = (end: number) => ({
  keyframes: [
    { frame: 0, value: 0, easing: 'linear' },
    { frame: end, value: end * 10, easing: 'linear' },
  ],
});
const moving = {
  ...base('moving'),
  type: 'shape',
  shape: 'rect',
  fill: { kind: 'solid', color: '#008080' },
  animation: { tracks: { 'position.y': ramp(10) } },
};

function scene(
  children: unknown[],
  compositions: unknown[] = [comp('reveal', [moving], 10)],
): Scene {
  return SceneSchema.parse({
    ...comp('parent', children, 50),
    schemaVersion: 1,
    templateType: 'custom',
    frameRate: 50,
    safeAreas: { title: 10, action: 5 },
    fields: [],
    bindings: [],
    fonts: [],
    compositions,
    metadata: { createdAt: '2026-12-12T00:00:00.000Z', updatedAt: '2026-12-12T00:00:00.000Z' },
  });
}

function style(...path: string[]): CSSStyleDeclaration {
  const selector = path.map((id) => `[data-cg-element-id="${id}"]`).join(' ');
  const node = document.querySelector<HTMLElement>(selector);
  if (!node) throw new Error('Missing layer ' + selector);
  return node.style;
}

afterEach(() => {
  document.body.replaceChildren();
  document.body.className = '';
});

describe('D-032 — keyframes from layer start', () => {
  it('scrubs each instance independently, without shifting the host or source tracks', () => {
    const source = scene([
      { ...instance('first'), animation: { tracks: { 'position.x': ramp(50) } } },
      instance('later', 24),
      { ...instance('legacy'), keyframesFromLayerStart: undefined },
      { ...instance('off'), keyframesFromLayerStart: false },
    ]);
    const before = JSON.stringify(source);
    const runtime = createRuntime(source, { mode: 'author', skipFontLoad: true });
    runtime.tick(18);
    expect(style('first').display).toBe('none');
    runtime.tick(19);
    expect(style('first').display).not.toBe('none');
    expect(style('first', 'moving').top).toBe('0px');
    runtime.tick(24);
    expect(style('first').left).toBe('240px');
    expect(style('first', 'moving').top).toBe('50px');
    expect(style('later', 'moving').top).toBe('0px');
    expect(style('legacy', 'moving').top).toBe('100px');
    expect(style('off', 'moving').top).toBe('100px');
    runtime.tick(29);
    expect(style('first', 'moving').top).toBe('100px');
    expect(style('later', 'moving').top).toBe('50px');
    runtime.tick(48);
    expect(style('first').display).toBe('none');
    runtime.tick(19);
    expect(style('first', 'moving').top).toBe('0px');
    expect(JSON.stringify(source)).toBe(before);
    runtime.remove();
  });

  it.each(['author', 'output'] as const)(
    'plays 0–10 on 19–29 in %s, including pause and replay',
    async (mode) => {
      const clock = frameClock();
      const runtime = createRuntime(
        scene([
          instance('first'),
          instance('later', 24),
          { ...instance('off'), keyframesFromLayerStart: false },
        ]),
        { mode, skipFontLoad: true, clock },
      );
      await runtime.play({});
      clock.advance(380);
      expect(style('first', 'moving').top).toBe('0px');
      expect(style('off', 'moving').top).toBe('100px');
      clock.advance(100);
      expect(style('first', 'moving').top).toBe('50px');
      expect(style('later', 'moving').top).toBe('0px');
      runtime.pause();
      clock.advance(5_000);
      expect(style('first', 'moving').top).toBe('50px');
      runtime.resume();
      clock.advance(100);
      expect(style('first', 'moving').top).toBe('100px');
      expect(style('later', 'moving').top).toBe('50px');
      await runtime.stop();
      await runtime.play({});
      clock.advance(380);
      expect(style('first', 'moving').top).toBe('0px');
      runtime.remove();
      clock.advance(1_000);
      expect(document.querySelector('[data-cg-element-id="first"]')).toBeNull();
    },
  );

  it('composes nested starts, child active IN and trimmed visibility in scrub and playout', async () => {
    const source = scene(
      [instance('outer', 19, 'group')],
      [
        comp('group', [{ ...instance('inner', 3), lifespan: { in: 3, out: 25 } }], 30),
        {
          ...comp('reveal', [{ ...moving, lifespan: { in: 4, out: 7 } }], 10),
          activeRange: { in: 2, out: 8 },
        },
      ],
    );
    const clock = frameClock();
    const runtime = createRuntime(source, { skipFontLoad: true, clock });
    const check = (expectedY: number, visible: boolean) => {
      const current = style('outer', 'inner', 'moving');
      expect(current.top).toBe(`${expectedY}px`);
      expect(current.display !== 'none').toBe(visible);
    };
    runtime.tick(22);
    check(20, false);
    runtime.tick(24);
    check(40, true);
    runtime.tick(30);
    check(80, false);
    await runtime.play({});
    clock.advance(441);
    check(20, false);
    clock.advance(40);
    check(40, true);
    clock.advance(120);
    check(80, false);
    runtime.remove();
  });

  it('holds a separately authored child exit until the parent Outro in scrub and live playback', async () => {
    const clock = frameClock();
    const keys = [
      { frame: 0, value: 120, easing: 'linear' },
      { frame: 10, value: 30, easing: 'linear' },
      { frame: 15, value: 30, easing: 'linear' },
      { frame: 25, value: 100, easing: 'linear' },
    ];
    const title = { ...moving, animation: { tracks: { 'position.y': { keyframes: keys } } } };
    const source = scene(
      [{ ...instance('first'), lifespan: { in: 19, out: 50 } }, instance('early', 9)],
      [{ ...comp('reveal', [title], 25), lifecycle: { outPoint: 15 } }],
    );
    source.lifecycle = { outPoint: 40 };
    const runtime = createRuntime(source, { mode: 'output', skipFontLoad: true, clock });
    const expectBoth = (top: string) => {
      expect(style('first', 'moving').top).toBe(top);
      expect(style('early', 'moving').top).toBe(top);
    };
    runtime.tick(19);
    expect(style('first', 'moving').top).toBe('120px');
    expect(style('early', 'moving').top).toBe('30px');
    runtime.tick(38);
    expectBoth('30px');
    runtime.tick(45);
    expectBoth('65px');
    await runtime.play({});
    clock.advance(800);
    clock.advance(2000);
    expectBoth('30px');
    await runtime.stop();
    clock.advance(100);
    expectBoth('65px');
    clock.advance(100);
    expect(style('first', 'moving').top).toBe('100px');
    runtime.remove();
  });

  it('freezes at the parent out point, then continues the linked track through Stop', async () => {
    const clock = frameClock();
    const source = scene([instance('first')]);
    source.lifecycle = { outPoint: 24 };
    const runtime = createRuntime(source, { skipFontLoad: true, clock });
    await runtime.play({});
    clock.advance(481);
    clock.advance(2_000);
    expect(style('first', 'moving').top).toBe('50px');
    await runtime.stop();
    clock.advance(41);
    expect(style('first', 'moving').top).toBe('70px');
    runtime.remove();
  });

  it('uses the parent checklist for the repeating Middle and the once-only tail', async () => {
    const clock = frameClock();
    const source = scene([instance('repeat'), instance('once')]);
    source.lifecycle = { contentStart: 19, outPoint: 24 };
    source.playout = { mode: 'manual', holdBehavior: 'loop', holdLoopElementIds: ['repeat'] };
    const runtime = createRuntime(source, { skipFontLoad: true, clock });
    await runtime.play({});
    clock.advance(381);
    clock.advance(100);
    clock.advance(41);
    expect(style('repeat', 'moving').top).toBe('20px');
    expect(style('once', 'moving').top).toBe('70px');
    runtime.remove();
  });

  it('samples the VCG thumbnail at the linked frame', () => {
    const source = scene([instance('first')]);
    source.lifecycle = { contentStart: 22, outPoint: 40 };
    document.body.append(buildThumbnailScene(source, document));
    expect(style('first', 'moving').top).toBe('30px');
  });
});
