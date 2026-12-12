import { beforeEach, describe, expect, it } from 'vitest';
import {
  ClockElementSchema,
  sequenceItemInstanceId,
  type Composition,
  type Element,
  type Playout,
  type Scene,
} from '@cg/shared-schema';
import { createRuntime } from '../src/runtime.js';
import { buildScene, clampRowCount } from '../src/scene-builder.js';
import { repeaterDriverFor } from '../src/repeater-driver.js';
import { compileStepCss } from '../src/step-css.js';

/**
 * D-030 — repeater: stamped rows are REAL nested scopes (D-025/D-026 by
 * reuse); values live mid-hold, count stamped per fresh play (model B).
 */

function makeClock(startMs = 0) {
  let ms = startMs;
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
    elapseWithoutFrames: (delta: number) => {
      ms += delta;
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
    /** Leak checks: nothing scheduled after a full teardown. */
    pendingRafs: () => rafs.size,
    pendingTimers: () => timers.length,
  };
}

async function run(
  clock: ReturnType<typeof makeClock>,
  totalMs: number,
  step = 100,
): Promise<void> {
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
  size: { w: 400, h: 300 },
  scale: { x: 1, y: 1 },
  rotation: 0,
  anchor: { x: 0, y: 0 },
};
const baseElProps = {
  transform: baseTransform,
  opacity: 1,
  visible: true,
  locked: false,
  zIndex: 0,
};

/** A shape whose opacity ramps 0→1 across frames [0, 40] (value = f/40). */
function animShape(id: string): Element {
  return {
    ...baseElProps,
    id,
    name: id,
    type: 'shape',
    shape: 'rect',
    fill: { kind: 'solid', color: '#FF0000' },
    animation: {
      tracks: {
        opacity: {
          keyframes: [
            { frame: 0, value: 0, easing: 'linear' },
            { frame: 40, value: 1, easing: 'linear' },
          ],
        },
      },
    },
  } as unknown as Element;
}

/** The row child: a bound text + an animated shape, out-point at 10. */
function rowComp(opts?: { playout?: Playout; extra?: Element[]; outPoint?: number }): Composition {
  return {
    id: 'rowc',
    name: 'Row',
    resolution: { width: 200, height: 50 },
    frameRange: { in: 0, out: 40 },
    lifecycle: { outPoint: opts?.outPoint ?? 10 },
    ...(opts?.playout !== undefined ? { playout: opts.playout } : {}),
    editorBackdrop: 'transparent',
    layers: [
      {
        id: 'rl',
        name: 'main',
        visible: true,
        locked: false,
        blendMode: 'normal',
        children: [
          {
            ...baseElProps,
            id: 'tn',
            name: 'row-name',
            type: 'text',
            text: 'default',
            font: {
              family: 'Vazirmatn',
              weight: 400,
              style: 'normal',
              size: 24,
              lineHeight: 1.2,
              letterSpacing: 0,
            },
            color: '#FFFFFF',
            align: 'start',
            direction: 'rtl',
            fitMode: 'autosize',
            overflow: 'ellipsis',
          } as unknown as Element,
          animShape('ax'),
          ...(opts?.extra ?? []),
        ],
      },
    ],
    fields: [
      { id: 'name', label: 'Name', required: false, type: 'text', default: 'default' },
      { id: 'score', label: 'Score', required: false, type: 'number', default: 0, min: 0 },
    ],
    bindings: [{ fieldId: 'name', target: { kind: 'text', elementId: 'tn' } }],
  } as unknown as Composition;
}

function repeaterEl(overrides: Record<string, unknown> = {}): Element {
  return {
    ...baseElProps,
    id: 'rep',
    name: 'Repeater',
    type: 'repeater',
    compositionId: 'rowc',
    direction: 'column',
    flow: 'rtl',
    gap: 10,
    items: [
      { id: 'r1', text: undefined, name: 'اول' },
      { id: 'r2', name: 'دوم' },
      { id: 'r3', name: 'سوم' },
    ],
    ...overrides,
  } as unknown as Element;
}

function repeaterScene(opts?: {
  element?: Record<string, unknown>;
  comp?: Composition;
  playout?: Playout;
  fields?: Scene['fields'];
  bindings?: Scene['bindings'];
}): Scene {
  return {
    schemaVersion: 1,
    id: 'scene-rep',
    name: 'leaderboard',
    templateType: 'custom',
    resolution: { width: 800, height: 600 },
    frameRate: 50,
    safeAreas: { title: 10, action: 5 },
    frameRange: { in: 0, out: 40 },
    editorBackdrop: 'transparent',
    ...(opts?.playout !== undefined ? { playout: opts.playout } : {}),
    layers: [
      {
        id: 'pl',
        name: 'main',
        visible: true,
        locked: false,
        blendMode: 'normal',
        children: [repeaterEl(opts?.element ?? {})],
      },
    ],
    fields: opts?.fields ?? [],
    bindings: opts?.bindings ?? [],
    fonts: [],
    compositions: [opts?.comp ?? rowComp()],
    metadata: { createdAt: '2026-06-11T00:00:00.000Z', updatedAt: '2026-06-11T00:00:00.000Z' },
  } as unknown as Scene;
}

const BOUND = {
  fields: [
    {
      id: 'rows',
      label: 'Rows',
      required: false,
      type: 'list' as const,
      default: [
        { id: 'r1', name: 'اول' },
        { id: 'r2', name: 'دوم' },
        { id: 'r3', name: 'سوم' },
      ],
    },
  ],
  bindings: [{ fieldId: 'rows', target: { kind: 'repeater-items' as const, elementId: 'rep' } }],
};

const SCHEDULE = { targetFieldId: 'target', visibleCount: 10, lingerMs: 60_000 };

function scheduledChild(hidden = false): Composition {
  const comp = rowComp({
    extra: [
      ClockElementSchema.parse({
        ...baseElProps,
        ...(hidden ? { visible: false, drivesHold: false } : {}),
        id: 'clk',
        name: 'clock',
        type: 'clock',
        font: {
          family: 'Vazirmatn',
          weight: 600,
          style: 'normal',
          size: 24,
          lineHeight: 1.2,
          letterSpacing: 0,
        },
        color: '#FFFFFF',
        align: 'center',
        mode: 'countdown',
        format: 'mm:ss',
        digits: 'latin',
        target: { kind: 'duration', ms: 1_000_000 },
        afterZero: 'hold',
        steps: {
          before: { name: 'Before', changes: [] },
          steps: [
            {
              name: 'At zero',
              atMs: 0,
              changes: [{ elementId: 'ax', property: 'fill', value: '#d50000' }],
            },
          ],
        },
      }),
    ],
  });
  comp.fields = [
    ...(comp.fields ?? []),
    { id: 'target', label: 'Target time', required: false, type: 'text', default: '' },
  ];
  comp.bindings = [
    ...(comp.bindings ?? []),
    { fieldId: 'target', target: { kind: 'clock-target', elementId: 'clk' } },
  ];
  return comp;
}

function scheduledCity(id: number, time: number) {
  return { id: String(id), target: new Date(time).toISOString(), name: `City ${String(id)}` };
}

function repeaterCalendarScene(editable = false, explicit = false): Scene {
  const child = scheduledChild(true);
  const [layer] = child.layers;
  const label = layer?.children.find((element) => element.type === 'text');
  if (layer === undefined || label === undefined) throw new Error('Missing row label');
  layer.children.push({ ...label, id: 'time-label', text: 'unset' });
  child.fields?.push({ id: 'time', label: 'Time', required: false, type: 'text', default: '' });
  child.bindings?.push({ fieldId: 'time', target: { kind: 'text', elementId: 'time-label' } });
  const items = [
    { id: 'city-a', name: 'Arak', minutes: [null, 1_070] },
    { id: 'city-b', name: 'Yazd', minutes: [1_020, 1_025] },
    { id: 'city-c', name: 'Tehran', minutes: [1_023, 1_030] },
    { id: 'city-d', name: 'Qom', minutes: [1_022, -1] },
  ];
  return repeaterScene({
    ...(editable
      ? {
          fields: [{ id: 'rows', label: 'Rows', required: false, type: 'list', default: items }],
          bindings: BOUND.bindings,
        }
      : {}),
    comp: child,
    element: {
      schedule: {
        targetFieldId: 'target',
        visibleCount: 2,
        lingerMs: 30_000,
        calendar: {
          firstDate: '2027-02-08',
          dayCount: 2,
          utcOffsetMinutes: 210,
          timesFieldId: 'minutes',
          displayFieldId: 'time',
          ...(editable ? { rowKeyFieldId: 'name' } : {}),
          ...(explicit ? { explicitDeadlines: true } : {}),
        },
      },
      items,
    },
    playout: { mode: 'manual' },
  });
}

function scheduledTimes(): string[] {
  return cells().map(
    (cell) => cell.querySelector('[data-cg-element-id="time-label"]')?.textContent ?? '',
  );
}

function countdownStep(row: HTMLElement | undefined): string | null | undefined {
  return row?.querySelector('[data-cg-step-root]')?.getAttribute('data-cg-cd0');
}

function host(): HTMLElement {
  const el = document.querySelector<HTMLElement>('[data-cg-element-id="rep"]');
  if (el === null) throw new Error('repeater host not rendered');
  return el;
}

function cells(): HTMLElement[] {
  return [...host().querySelectorAll<HTMLElement>('[data-cg-repeater-row]')];
}

function visibleCells(): HTMLElement[] {
  return cells().filter((c) => c.style.display !== 'none');
}

function motions(): HTMLElement[] {
  return cells().map(
    (cell) => cell.querySelector<HTMLElement>('[data-cg-repeater-motion]') ?? cell,
  );
}

function rowTexts(): string[] {
  return visibleCells().map(
    (c) => c.querySelector<HTMLElement>('[data-cg-element-id="tn"]')?.textContent ?? '',
  );
}

beforeEach(() => {
  document.body.innerHTML = '';
  document.body.className = '';
});

describe('repeater — stamping and layout (D-030)', () => {
  it('buildScene stamps the authored row COUNT statically (no runtime needed)', () => {
    const built = buildScene(repeaterScene());
    const h = built.elementMap.get('rep');
    expect(h?.querySelectorAll('[data-cg-repeater-row]')).toHaveLength(3);
    // Registered for the runtime, but NOT in the namespace tree.
    expect(built.scopeTree.repeaters).toHaveLength(1);
    expect(built.scopeTree.children).toHaveLength(0);
  });

  it('the runtime applies authored row VALUES on the canvas (no play needed)', () => {
    createRuntime(repeaterScene(), { skipFontLoad: true, clock: makeClock() });
    expect(rowTexts()).toEqual(['اول', 'دوم', 'سوم']);
  });

  it('column cells fill the width (aspect preserved) and stack with gap', () => {
    createRuntime(repeaterScene(), { skipFontLoad: true, clock: makeClock() });
    // Box 400 wide; child 200×50 ⇒ scale 2 ⇒ cell 400×100; gap 10.
    const cs = cells();
    expect(cs[0]?.style.width).toBe('400px');
    expect(cs[0]?.style.height).toBe('100px');
    expect(cs[0]?.style.top).toBe('0px');
    expect(cs[1]?.style.top).toBe('110px');
    expect(cs[2]?.style.top).toBe('220px');
    expect(cs[0]?.querySelector<HTMLElement>('.cg-comp-inner')?.style.transform).toBe(
      'scale(2, 2)',
    );
  });

  it("row cells fill the height and lay along the row axis ordered by flow ('rtl' default)", () => {
    createRuntime(repeaterScene({ element: { direction: 'row' } }), {
      skipFontLoad: true,
      clock: makeClock(),
    });
    // Box 400×300; child 200×50 ⇒ scale 6 ⇒ cell 1200×300 — clipped; rtl
    // lays row 1 at the RIGHT edge: left = 400 − 1200 − i*(1200+10).
    const cs = cells();
    expect(cs[0]?.style.height).toBe('300px');
    expect(cs[0]?.style.left).toBe('-800px');
    expect(cs[1]?.style.left).toBe('-2010px');
  });

  it("flow 'ltr' is the mirror (row 1 at the left edge)", () => {
    createRuntime(repeaterScene({ element: { direction: 'row', flow: 'ltr' } }), {
      skipFontLoad: true,
      clock: makeClock(),
    });
    const cs = cells();
    expect(cs[0]?.style.left).toBe('0px');
    expect(cs[1]?.style.left).toBe('1210px');
  });

  it('a zero-resolution child scales 1 (the buildComposition guard)', () => {
    const comp = { ...rowComp(), resolution: { width: 0, height: 0 } } as Composition;
    createRuntime(repeaterScene({ comp }), { skipFontLoad: true, clock: makeClock() });
    expect(cells()[0]?.querySelector<HTMLElement>('.cg-comp-inner')?.style.transform).toBe(
      'scale(1, 1)',
    );
  });

  it('a cyclic/forced reference renders the empty clipped box', () => {
    // The child contains a repeater referencing ITSELF — the row-level
    // visited guard stops the recursion at the nested level.
    const cyclic = rowComp({
      extra: [repeaterEl({ id: 'rep-inner', compositionId: 'rowc', items: [{ id: 'x' }] })],
    });
    createRuntime(repeaterScene({ comp: cyclic }), { skipFontLoad: true, clock: makeClock() });
    const inner = host().querySelector<HTMLElement>('[data-cg-element-id="rep-inner"]');
    expect(inner).not.toBeNull();
    expect(inner?.querySelectorAll('[data-cg-repeater-row]')).toHaveLength(0);
  });

  it('play() stamps from the CURRENT effective items — a retained pre-play update() counts', async () => {
    const clock = makeClock();
    const runtime = createRuntime(repeaterScene({ ...BOUND, playout: { mode: 'manual' } }), {
      skipFontLoad: true,
      clock,
    });
    await runtime.update({
      rows: Array.from({ length: 8 }, (_, i) => ({ id: `n${String(i)}`, name: `R${String(i)}` })),
    });
    await runtime.play({});
    expect(visibleCells()).toHaveLength(8);
    expect(rowTexts()[0]).toBe('R0');
    expect(rowTexts()[7]).toBe('R7');
  });

  it('maxItems clamps the stamped count', async () => {
    const clock = makeClock();
    const runtime = createRuntime(
      repeaterScene({ ...BOUND, element: { maxItems: 2 }, playout: { mode: 'manual' } }),
      { skipFontLoad: true, clock },
    );
    await runtime.play({});
    expect(visibleCells()).toHaveLength(2);
  });
});

/**
 * 🔴 `B-106` — the row limit at EVERY stamp, not only `play()`. Every row is built by one builder
 * and every caller clamps; these pin the paths no test covered (the canvas, a longer bound list
 * before play, the build-time stamp), and the hand-edited values on which the build stamp and the
 * driver used to disagree — an exported page never re-parses its scene.
 */
describe('B-106 — the row limit at every stamp', () => {
  const eight = Array.from({ length: 8 }, (_, i) => ({
    id: `n${String(i)}`,
    name: `R${String(i)}`,
  }));

  it('the CANVAS (constructed, never played) shows at most maxItems rows', () => {
    createRuntime(repeaterScene({ element: { maxItems: 2 }, playout: { mode: 'manual' } }), {
      skipFontLoad: true,
      clock: makeClock(),
    });
    expect(cells()).toHaveLength(2);
  });

  it('a longer BOUND list sent before play is clamped — on the canvas and at the take', async () => {
    const runtime = createRuntime(
      repeaterScene({ ...BOUND, element: { maxItems: 3 }, playout: { mode: 'manual' } }),
      { skipFontLoad: true, clock: makeClock() },
    );
    await runtime.update({ rows: eight });
    expect(cells()).toHaveLength(3);
    await runtime.play({});
    expect(visibleCells()).toHaveLength(3);
    expect(rowTexts()).toEqual(['R0', 'R1', 'R2']);
  });

  it('a longer list mid-hold adds NO row — the count is stamped per play', async () => {
    const runtime = createRuntime(
      repeaterScene({ ...BOUND, element: { maxItems: 3 }, playout: { mode: 'manual' } }),
      { skipFontLoad: true, clock: makeClock() },
    );
    await runtime.play({});
    await runtime.update({ rows: eight });
    expect(cells()).toHaveLength(3);
  });

  it('the BUILD-TIME stamp clamps through the same reading', () => {
    expect(clampRowCount({ maxItems: 2 }, 5)).toBe(2);
    expect(clampRowCount({}, 5)).toBe(5);
  });

  it.each([
    // [hand-edited value, rows shown of 3] — no limit unless it is a number of at least 1
    [0, 3],
    [-1, 3],
    [Number.NaN, 3],
    [null, 3],
    [2.5, 2],
  ])(
    '🔴 a hand-edited maxItems of %s shows %s rows, at build AND after the driver',
    (max, rows) => {
      expect(clampRowCount({ maxItems: max as number }, 3)).toBe(rows);
      createRuntime(repeaterScene({ element: { maxItems: max }, playout: { mode: 'manual' } }), {
        skipFontLoad: true,
        clock: makeClock(),
      });
      expect(cells()).toHaveLength(rows);
    },
  );
});

describe('repeater — live values mid-hold (model B)', () => {
  it('values apply positionally and a reorder is live', async () => {
    const clock = makeClock();
    const runtime = createRuntime(repeaterScene({ ...BOUND, playout: { mode: 'manual' } }), {
      skipFontLoad: true,
      clock,
    });
    await runtime.play({});
    await run(clock, 500);
    expect(rowTexts()).toEqual(['اول', 'دوم', 'سوم']);
    await runtime.update({
      rows: [
        { id: 'r3', name: 'سوم' },
        { id: 'r1', name: 'اول' },
        { id: 'r2', name: 'دوم' },
      ],
    });
    expect(rowTexts()).toEqual(['سوم', 'اول', 'دوم']); // positional — live
  });

  it('shrink hides surplus rows; regrowth within the stamped count re-shows; growth defers', async () => {
    const clock = makeClock();
    const runtime = createRuntime(repeaterScene({ ...BOUND, playout: { mode: 'manual' } }), {
      skipFontLoad: true,
      clock,
    });
    await runtime.play({});
    expect(visibleCells()).toHaveLength(3);
    await runtime.update({ rows: [{ id: 'r1', name: 'تنها' }] });
    expect(visibleCells()).toHaveLength(1); // hidden, not destroyed
    expect(cells()).toHaveLength(3); // scopes persist
    await runtime.update({
      rows: [
        { id: 'r1', name: 'یک' },
        { id: 'r2', name: 'دو' },
      ],
    });
    expect(visibleCells()).toHaveLength(2); // regrowth re-shows
    expect(rowTexts()).toEqual(['یک', 'دو']);
    await runtime.update({
      rows: Array.from({ length: 5 }, (_, i) => ({ id: `g${String(i)}`, name: `G${String(i)}` })),
    });
    expect(visibleCells()).toHaveLength(3); // longer DEFERS mid-hold…
    await runtime.stop();
    await runtime.play({});
    expect(visibleCells()).toHaveLength(5); // …and stamps at the next fresh play
  });
});

describe('scheduled repeater', () => {
  it('keeps an active Step picture through row data updates and restores the latest base', async () => {
    const child = scheduledChild();
    const elements = child.layers[0]?.children;
    const timer = elements?.find((element) => element.type === 'clock');
    const zero = timer?.steps?.steps[0];
    if (elements === undefined || zero === undefined || timer?.steps === undefined)
      throw new Error('Missing scheduled child fixture');
    elements.push({
      ...baseElProps,
      id: 'bg',
      name: 'Background picture',
      type: 'image',
      assetId: 'original',
      source: 'project',
      fit: 'fit-width',
      preserveAspect: true,
    });
    zero.changes.push({
      elementId: 'bg',
      property: 'image',
      value: { assetId: 'reached', source: 'project' },
    });
    timer.steps.steps.push({ name: 'After zero', atMs: -5_000, changes: [] });
    child.fields?.push({
      id: 'picture',
      label: 'Picture',
      type: 'image',
      required: false,
      accept: ['png'],
    });
    child.bindings?.push({ fieldId: 'picture', target: { kind: 'image', elementId: 'bg' } });

    const clock = makeClock();
    const assetUrls = { original: 'assets/original.png', reached: 'assets/reached.png' };
    const runtime = createRuntime(
      repeaterScene({
        ...BOUND,
        comp: child,
        element: { schedule: SCHEDULE },
        playout: { mode: 'manual' },
      }),
      { skipFontLoad: true, clock, assetUrls },
    );
    const first = scheduledCity(1, 2_000);
    const second = { ...scheduledCity(2, 20_000), picture: { assetId: 'original' } };
    await runtime.play({ rows: [{ ...first, picture: { assetId: 'original' } }, second] });
    await run(clock, 1_000);
    const [firstRow, secondRow] = cells();
    const firstImage = firstRow?.querySelector('[data-cg-element-id="bg"] img');
    const secondImage = secondRow?.querySelector('[data-cg-element-id="bg"] img');
    expect(firstImage?.getAttribute('src')).toBe(assetUrls.original);
    clock.advance(1_000);
    expect(countdownStep(firstRow)).toBe('0');
    expect(firstImage?.getAttribute('src')).toBe(assetUrls.reached);

    const upload = 'data:image/png;base64,base-image';
    await runtime.update({ rows: [{ ...first, picture: { assetId: upload } }, second] });
    expect(cells()[0]).toBe(firstRow);
    expect(firstImage?.getAttribute('src')).toBe(assetUrls.reached);
    expect(secondImage?.getAttribute('src')).toBe(assetUrls.original);

    clock.advance(5_000);
    expect(firstImage?.getAttribute('src')).toBe(upload);
    runtime.remove();
  });

  it('paints the independent zero step and refills a ten-city window from all thirty rows', async () => {
    const clock = makeClock();
    const scene = repeaterScene({
      ...BOUND,
      comp: scheduledChild(),
      element: { schedule: SCHEDULE },
      playout: { mode: 'manual' },
    });
    const runtime = createRuntime(scene, { skipFontLoad: true, clock });
    const cities = Array.from({ length: 30 }, (_, i) => scheduledCity(i + 1, 100_000 + i * 10_000));
    cities[0] = scheduledCity(1, 2_000);
    cities.reverse();
    await runtime.update({
      rows: [{ id: 'bad', target: '12:00' }, scheduledCity(99, -61_000), ...cities],
    });
    await runtime.play({});
    await run(clock, 1_000);
    expect(rowTexts()).toEqual(Array.from({ length: 10 }, (_, i) => `City ${String(i + 1)}`));
    const [city1, city2] = cells();
    expect(countdownStep(city1)).toBe('b');
    expect(countdownStep(city2)).toBe('b');
    clock.advance(1_000);
    expect(countdownStep(city1)).toBe('0');
    expect(countdownStep(city2)).toBe('b');
    const slot = city1?.querySelector<HTMLElement>('[data-cg-element-id="ax"]')?.dataset[
      'cgStepEl'
    ];
    expect(slot).toBeDefined();
    expect(compileStepCss(scene).css).toContain(`--cgs-${String(slot)}-fill:#d50000`);

    clock.advance(59_999);
    expect(rowTexts()[0]).toBe('City 1');
    expect(countdownStep(city1)).toBe('0');
    clock.advance(1);
    expect(rowTexts()).toEqual(Array.from({ length: 10 }, (_, i) => `City ${String(i + 2)}`));
    expect(cells()[0]).toBe(city2);
    expect(city2?.style.top).toBe('0px');
    expect(city1?.isConnected).toBe(false);
    clock.advance(138_000); // City 11 entered live at 62s and reaches its own target at 200s.
    expect(countdownStep(cells().find((row) => row.textContent?.includes('City 11')))).toBe('0');
    runtime.remove();
    expect(clock.pendingTimers()).toBe(0);
  });

  it('freezes membership during pause, catches up on resume and leaves no running timer after stop', async () => {
    const clock = makeClock();
    const runtime = createRuntime(
      repeaterScene({
        ...BOUND,
        comp: scheduledChild(),
        element: { schedule: { ...SCHEDULE, visibleCount: 2 } },
        playout: { mode: 'manual' },
      }),
      { skipFontLoad: true, clock },
    );
    await runtime.play({ rows: [scheduledCity(1, 2_000)] });
    await run(clock, 1_000);
    const city1 = cells()[0];
    await runtime.update({
      rows: [scheduledCity(1, 2_000), scheduledCity(2, 70_000), scheduledCity(3, 70_000)],
    });
    expect(rowTexts()).toEqual(['City 1', 'City 2']);
    expect(cells()[0]).toBe(city1);
    runtime.pause();
    clock.advance(61_000);
    expect(rowTexts()).toEqual(['City 1', 'City 2']);
    runtime.resume();
    expect(rowTexts()).toEqual(['City 2', 'City 3']);
    await runtime.stop();
    await run(clock, 1_000);
    expect(clock.pendingTimers()).toBe(0);
    clock.advance(70_000);
    expect(rowTexts()).toEqual(['City 2', 'City 3']);
    runtime.remove();
  });

  it('reserves each overlapping exit slot until its own effect finishes', async () => {
    const clock = makeClock();
    const runtime = createRuntime(
      repeaterScene({
        ...BOUND,
        comp: scheduledChild(),
        element: {
          schedule: { ...SCHEDULE, visibleCount: 2, lingerMs: 30_000 },
          itemExit: 'fade-left',
          itemTransitionMs: 900,
          itemExitTransitionMs: 400,
        },
        playout: { mode: 'manual' },
      }),
      { skipFontLoad: true, clock },
    );
    await runtime.play({
      rows: [
        scheduledCity(1, 2000),
        scheduledCity(2, 2100),
        scheduledCity(3, 80_000),
        scheduledCity(4, 90_000),
      ],
    });
    await run(clock, 1000);
    const [city1, city2] = cells();
    const secondSlot = city2?.style.top;
    clock.advance(31_000); // City 1 reaches the retention boundary.
    expect(rowTexts()).toEqual(['City 1', 'City 2']);
    expect(motions()[0]?.style.opacity).toBe('1');
    clock.advance(100); // City 2 begins its overlapping exit.
    const city1Opacity = Number(motions()[0]?.style.opacity);
    expect(city1Opacity).toBeGreaterThan(0);
    expect(city1Opacity).toBeLessThan(1);
    expect(motions()[0]?.style.transform).toMatch(/^translate\(-/u);
    expect(motions()[1]?.style.opacity).toBe('1');

    clock.advance(300);
    expect(city1?.isConnected).toBe(false);
    expect(rowTexts()).toEqual(['City 3', 'City 2']);
    expect(cells()[1]).toBe(city2);
    expect(city2?.style.top).toBe(secondSlot);
    expect(Number(motions()[1]?.style.opacity)).toBeLessThan(1);
    clock.advance(100);
    expect(city2?.isConnected).toBe(false);
    expect(rowTexts()).toEqual(['City 3', 'City 4']);
    runtime.remove();
    expect(clock.pendingTimers()).toBe(0);
    expect(clock.pendingRafs()).toBe(0);
  });

  it('slides simultaneous expiries together and refills in workbook order', async () => {
    const clock = makeClock();
    const runtime = createRuntime(
      repeaterScene({
        ...BOUND,
        comp: scheduledChild(),
        element: {
          schedule: { ...SCHEDULE, visibleCount: 2, lingerMs: 30_000 },
          itemExit: 'right',
          itemExitTransitionMs: 400,
          itemStaggerMs: 1000,
          itemExitOrder: 'reverse',
        },
        playout: { mode: 'manual' },
      }),
      { skipFontLoad: true, clock },
    );
    await runtime.play({
      rows: [
        scheduledCity(1, 2000),
        scheduledCity(2, 2000),
        scheduledCity(4, 80_000),
        scheduledCity(3, 80_000),
      ],
    });
    await run(clock, 1000);
    clock.advance(31_000);
    clock.advance(200);
    expect(rowTexts()).toEqual(['City 1', 'City 2']);
    const [first, second] = motions();
    expect(first?.style.opacity).toBe('1');
    expect(first?.style.transform).toMatch(/^translate\([1-9]/u);
    expect(second?.style.transform).toBe(first?.style.transform);
    clock.advance(200);
    expect(rowTexts()).toEqual(['City 4', 'City 3']);
    runtime.remove();
    expect(clock.pendingTimers()).toBe(0);
  });

  it('stops during a local expiry without seating a replacement and restarts without stale alarms', async () => {
    const clock = makeClock();
    const runtime = createRuntime(
      repeaterScene({
        ...BOUND,
        comp: scheduledChild(),
        element: {
          schedule: { ...SCHEDULE, visibleCount: 1, lingerMs: 30_000 },
          itemExit: 'fade',
          itemExitTransitionMs: 400,
        },
        playout: { mode: 'manual' },
      }),
      { skipFontLoad: true, clock },
    );
    await runtime.play({ rows: [scheduledCity(1, 2000), scheduledCity(2, 80_000)] });
    await run(clock, 1000);
    const [city1] = cells();
    clock.advance(31_000);
    clock.advance(100);
    expect(Number(motions()[0]?.style.opacity)).toBeLessThan(1);
    const stopping = runtime.stop();
    await run(clock, 1500);
    await stopping;
    expect(city1?.isConnected).toBe(false);
    expect(rowTexts()).not.toContain('City 2');
    expect(clock.pendingTimers()).toBe(0);
    expect(clock.pendingRafs()).toBe(0);

    await runtime.play({ rows: [scheduledCity(3, 80_000)] });
    await run(clock, 1000);
    expect(rowTexts()).toEqual(['City 3']);
    runtime.remove();
    expect(clock.pendingTimers()).toBe(0);
  });

  it('keeps the fading row still while paused and catches up to its absolute deadline on resume', async () => {
    const clock = makeClock();
    const runtime = createRuntime(
      repeaterScene({
        ...BOUND,
        comp: scheduledChild(),
        element: {
          schedule: { ...SCHEDULE, visibleCount: 1, lingerMs: 30_000 },
          itemExit: 'fade',
          itemExitTransitionMs: 400,
        },
        playout: { mode: 'manual' },
      }),
      { skipFontLoad: true, clock },
    );
    await runtime.play({ rows: [scheduledCity(1, 2000), scheduledCity(2, 80_000)] });
    await run(clock, 1000);
    const [city1] = cells();
    clock.advance(31_000);
    clock.advance(100);
    runtime.pause();
    const opacity = motions()[0]?.style.opacity;
    expect(Number(opacity)).toBeGreaterThan(0);
    expect(Number(opacity)).toBeLessThan(1);
    clock.advance(300);
    expect(rowTexts()).toEqual(['City 1']);
    expect(motions()[0]?.style.opacity).toBe(opacity);

    runtime.resume();
    expect(city1?.isConnected).toBe(false);
    expect(rowTexts()).toEqual(['City 2']);
    runtime.remove();
    expect(clock.pendingTimers()).toBe(0);
  });
});

describe('calendar repeater', () => {
  const firstDay = Date.parse('2027-02-08T00:00:00+03:30');
  const oneDay = 86_400_000;

  it.each(['author', 'output'] as const)(
    'uses the local hour for the label, arrival, and expiry of the same two rows in %s',
    async (mode) => {
      const clock = makeClock(Date.parse('2027-02-08T16:59:58+03:30'));
      const scene = repeaterCalendarScene(true, true);
      const child = scene.compositions?.[0]?.layers[0]?.children.find((el) => el.type === 'clock');
      if (child === undefined) throw new Error('Missing clock');
      child.target = { kind: 'datetime', iso: '2027-02-08T17:42:59+03:30' };
      child.targetPrecision = 'hour';
      const runtime = createRuntime(scene, { skipFontLoad: true, mode, clock });
      const rows = [
        { id: 'file-1', name: 'Yazd', target: '2027-02-08T17:42:59' },
        { id: 'file-2', name: 'Qom', target: '2027-02-08T14:12:59Z' },
        { id: 'file-3', name: 'Tehran', target: '2027-02-08T18:42:59+03:30' },
      ];
      await runtime.play({ rows });
      expect(rowTexts()).toEqual(['Yazd', 'Qom']);
      expect(scheduledTimes()).toEqual(['17:00', '17:00']);
      await run(clock, 1999);
      expect(cells().map(countdownStep)).toEqual(['b', 'b']);
      clock.advance(1);
      expect(cells().map(countdownStep)).toEqual(['0', '0']);
      clock.advance(29_999);
      expect(rowTexts()).toEqual(['Yazd', 'Qom']);
      clock.advance(1);
      expect(rowTexts()).toEqual(['Tehran']);
      expect(scheduledTimes()).toEqual(['18:00']);
      expect(rows[0]?.target).toBe('2027-02-08T17:42:59');
      runtime.remove();
      expect(clock.pendingTimers()).toBe(0);
    },
  );

  it('schedules only entered deadlines in output and wakes at their local midnight', async () => {
    const clock = makeClock(firstDay - 1000);
    const runtime = createRuntime(repeaterCalendarScene(true, true), {
      skipFontLoad: true,
      mode: 'output',
      clock,
    });
    await runtime.play({
      rows: [
        { id: 'file-1', name: 'Yazd', target: '2027-02-08T17:00:00', time: '21:00' },
        { id: 'file-2', name: 'Qom' },
        { id: 'file-3', name: 'Tehran', target: '2027-02-09T14:00:00Z' },
      ],
    });
    expect(rowTexts()).toEqual([]);
    clock.advance(1000);
    expect(rowTexts()).toEqual(['Yazd']);
    expect(scheduledTimes()).toEqual(['17:00']);
    clock.advance(oneDay - 1);
    expect(rowTexts()).toEqual([]);
    clock.advance(1);
    expect(rowTexts()).toEqual(['Tehran']);
    expect(scheduledTimes()).toEqual(['17:30']);
    runtime.remove();
    expect(clock.pendingTimers()).toBe(0);
  });

  it('rehearses the entered sample deadline without inventing a deadline for a blank row', async () => {
    const clock = makeClock(Date.parse('2026-12-09T14:00:00Z'));
    const runtime = createRuntime(repeaterCalendarScene(true, true), {
      skipFontLoad: true,
      mode: 'author',
      clock,
    });
    await runtime.play({
      rows: [
        { id: 'file-1', name: 'Yazd', target: '2027-02-08T17:00:00' },
        { id: 'file-2', name: 'Qom' },
      ],
    });
    expect(rowTexts()).toEqual(['Yazd']);
    expect(scheduledTimes()).toEqual(['17:00']);
    await run(clock, 9999);
    const [city] = cells();
    expect(countdownStep(city)).toBe('b');
    clock.advance(1);
    expect(countdownStep(city)).toBe('0');
    clock.advance(30_000);
    expect(rowTexts()).toEqual([]);
    runtime.remove();
    expect(clock.pendingTimers()).toBe(0);
  });

  it('keeps an entered deadline visible through local midnight for its full retention', async () => {
    const midnight = firstDay + oneDay;
    const clock = makeClock(midnight - 11_000);
    const runtime = createRuntime(repeaterCalendarScene(true, true), {
      skipFontLoad: true,
      mode: 'output',
      clock,
    });
    await runtime.play({
      rows: [
        { id: 'file-1', name: 'Yazd', target: '2027-02-08T23:59:50' },
        { id: 'file-2', name: 'Qom', target: '2027-02-09T17:00:00' },
      ],
    });
    expect(rowTexts()).toEqual(['Yazd']);
    clock.advance(11_000);
    expect(rowTexts()).toEqual(['Yazd', 'Qom']);
    clock.advance(19_999);
    expect(rowTexts()).toEqual(['Yazd', 'Qom']);
    clock.advance(1);
    expect(rowTexts()).toEqual(['Qom']);
    runtime.remove();
    expect(clock.pendingTimers()).toBe(0);
  });

  it('holds a reached city for 30 seconds before running its authored exit', async () => {
    const deadline = Date.parse('2027-02-08T17:00:00+03:30');
    const clock = makeClock(deadline - 2000);
    const scene = repeaterCalendarScene();
    const repeater = scene.layers[0]?.children.find((element) => element.type === 'repeater');
    if (repeater?.type !== 'repeater') throw new Error('Missing calendar Repeater fixture');
    repeater.itemExit = 'fade';
    repeater.itemExitTransitionMs = 250;
    const runtime = createRuntime(scene, { skipFontLoad: true, clock });
    await runtime.play({});
    await run(clock, 1000);
    const [yazd, qom] = cells();
    clock.advance(30_999);
    expect(rowTexts()).toEqual(['Yazd', 'Qom']);
    expect(motions()[0]?.style.opacity).toBe('');
    clock.advance(1);
    expect(motions()[0]?.style.opacity).toBe('1');
    clock.advance(125);
    expect(Number(motions()[0]?.style.opacity)).toBeCloseTo(0.5);
    expect(rowTexts()).toEqual(['Yazd', 'Qom']);
    clock.advance(125);
    expect(yazd?.isConnected).toBe(false);
    expect(cells()[0]).toBe(qom);
    expect(rowTexts()).toEqual(['Qom', 'Tehran']);
    runtime.remove();
    expect(clock.pendingTimers()).toBe(0);
  });

  it('uses the local date, highlights a due row for 30 seconds and refills with the next city', async () => {
    const firstDeadline = Date.parse('2027-02-08T17:00:00+03:30');
    const clock = makeClock(firstDeadline - 2_000);
    const runtime = createRuntime(repeaterCalendarScene(), { skipFontLoad: true, clock });
    await runtime.play({});
    await run(clock, 1_000);
    const [yazd, qom] = cells();
    expect(rowTexts()).toEqual(['Yazd', 'Qom']);
    expect(scheduledTimes()).toEqual(['17:00', '17:02']);
    expect(yazd?.querySelector<HTMLElement>('[data-cg-element-id="clk"]')?.style.display).toBe(
      'none',
    );
    expect(countdownStep(yazd)).toBe('b');

    clock.advance(1_000);
    expect(countdownStep(yazd)).toBe('0');
    expect(countdownStep(qom)).toBe('b');
    expect(scheduledTimes()).toEqual(['17:00', '17:02']);
    clock.advance(29_999);
    expect(cells()[0]).toBe(yazd);
    clock.advance(1);
    expect(cells()[0]).toBe(qom);
    expect(rowTexts()).toEqual(['Qom', 'Tehran']);
    expect(scheduledTimes()).toEqual(['17:02', '17:03']);
    runtime.remove();
    expect(clock.pendingTimers()).toBe(0);
  });

  it('wakes on the first supported local midnight, rolls over and stays empty after the table', async () => {
    const clock = makeClock(firstDay - 1_000);
    const runtime = createRuntime(repeaterCalendarScene(), { skipFontLoad: true, clock });
    await runtime.play({});
    clock.advance(999);
    expect(cells()).toHaveLength(0);
    clock.advance(1);
    expect(scheduledTimes()).toEqual(['17:00', '17:02']);

    clock.advance(oneDay - 1);
    expect(cells()).toHaveLength(0);
    clock.advance(1);
    expect(rowTexts()).toEqual(['Yazd', 'Tehran']);
    expect(scheduledTimes()).toEqual(['17:05', '17:10']);
    clock.advance(oneDay);
    expect(cells()).toHaveLength(0);
    expect(clock.pendingTimers()).toBe(0);
    runtime.remove();
  });

  it('uses a reordered workbook deadline on one date and preserves tomorrow’s timetable', async () => {
    const override = Date.parse('2027-02-08T16:50:00+03:30');
    const clock = makeClock(override - 2_000);
    const runtime = createRuntime(repeaterCalendarScene(true), { skipFontLoad: true, clock });
    await runtime.play({});
    await run(clock, 1_000);

    await runtime.update({
      rows: [
        { id: 'file-1', name: 'Tehran' },
        { id: 'file-2', name: 'YAZD', target: '2027-02-08T16:50:00', time: '21:00' },
        { id: 'file-3', name: 'Qom' },
        { id: 'file-4', name: 'Arak' },
      ],
    });
    const [yazd, qom] = cells();
    expect(rowTexts()).toEqual(['YAZD', 'Qom']);
    expect(scheduledTimes()).toEqual(['16:50', '17:02']);
    expect(countdownStep(yazd)).toBe('b');
    clock.advance(1_000);
    expect(countdownStep(yazd)).toBe('0');
    expect(countdownStep(qom)).toBe('b');
    clock.advance(29_999);
    expect(cells()[0]).toBe(yazd);
    clock.advance(1);
    expect(rowTexts()).toEqual(['Qom', 'Tehran']);
    expect(scheduledTimes()).toEqual(['17:02', '17:03']);

    clock.advance(firstDay + oneDay - clock.now());
    expect(rowTexts()).toEqual(['YAZD', 'Tehran']);
    expect(scheduledTimes()).toEqual(['17:05', '17:10']);
    runtime.remove();
    expect(clock.pendingTimers()).toBe(0);
  });

  it.each(['output', 'author'] as const)(
    'uses the actual next local day for an out-of-season attached deadline in %s mode',
    async (mode) => {
      const midnight = Date.parse('2027-03-10T00:00:00+03:30');
      const deadline = Date.parse('2027-03-09T23:31:00+01:00');
      const clock = makeClock(midnight - 10_000);
      const runtime = createRuntime(repeaterCalendarScene(true), {
        skipFontLoad: true,
        mode,
        clock,
      });
      await runtime.play({
        rows: [
          { id: 'file-1', name: 'Special city', target: '2027-03-09T23:31:00+01:00' },
          { id: 'file-2', name: 'Yazd' },
        ],
      });
      expect(cells()).toHaveLength(0);

      clock.advance(10_000);
      const [city] = cells();
      expect(rowTexts()).toEqual(['Special city']);
      expect(scheduledTimes()).toEqual(['02:01']);
      expect(countdownStep(city)).toBe('b');
      clock.advance(deadline - midnight);
      expect(countdownStep(city)).toBe('0');
      clock.advance(30_000);
      expect(cells()).toHaveLength(0);
      expect(clock.pendingTimers()).toBe(0);
      runtime.remove();
    },
  );

  it('rehearses the calendar outside its season after reloading populated sample deadlines', async () => {
    const clock = makeClock(Date.parse('2026-12-09T14:00:00Z'));
    const runtime = createRuntime(repeaterCalendarScene(true), {
      skipFontLoad: true,
      mode: 'author',
      clock,
    });
    await runtime.play({
      rows: [
        { id: 'file-1', name: 'Yazd', target: '2027-02-08T17:00:00' },
        { id: 'file-2', name: 'Qom', target: '2027-02-08T13:32:00Z' },
        { id: 'file-3', name: 'Tehran', target: '2027-02-08T17:03:00+03:30' },
      ],
    });
    expect(rowTexts()).toEqual(['Yazd', 'Qom']);
    expect(scheduledTimes()).toEqual(['17:00', '17:02']);
    await run(clock, 9_999);
    const [yazd] = cells();
    expect(countdownStep(yazd)).toBe('b');
    clock.advance(1);
    expect(countdownStep(yazd)).toBe('0');
    clock.advance(30_000);
    expect(rowTexts()).toEqual(['Qom', 'Tehran']);
    runtime.remove();
    expect(clock.pendingTimers()).toBe(0);
  });

  it('keeps a deadline with changed seconds on its real date', async () => {
    const beforeSeason = Date.parse('2026-12-09T14:00:00Z');
    const clock = makeClock(beforeSeason);
    const runtime = createRuntime(repeaterCalendarScene(true), {
      skipFontLoad: true,
      mode: 'author',
      clock,
    });
    await runtime.play({
      rows: [
        { id: 'file-1', name: 'Yazd', target: '2027-02-08T17:00:01' },
        { id: 'file-2', name: 'Qom', target: '2027-02-08T17:02:00' },
      ],
    });
    expect(cells()).toHaveLength(0);
    clock.advance(firstDay - beforeSeason);
    const [yazd] = cells();
    expect(scheduledTimes()).toEqual(['17:00', '17:02']);
    clock.advance(17 * 60 * 60_000);
    expect(countdownStep(yazd)).toBe('b');
    clock.advance(1_000);
    expect(countdownStep(yazd)).toBe('0');
    runtime.remove();
  });

  it('rebases the out-of-season Designer sample at each Play and keeps the published times', async () => {
    const clock = makeClock(Date.parse('2026-12-09T14:00:00Z'));
    const runtime = createRuntime(repeaterCalendarScene(), {
      skipFontLoad: true,
      mode: 'author',
      clock,
    });
    expect(scheduledTimes()).toEqual(['17:00', '17:02']);
    clock.elapseWithoutFrames(60_000);
    await runtime.play({});
    await run(clock, 9_999);
    const [yazd] = cells();
    expect(countdownStep(yazd)).toBe('b');

    clock.advance(1);
    expect(countdownStep(yazd)).toBe('0');
    expect(scheduledTimes()).toEqual(['17:00', '17:02']);
    clock.advance(29_999);
    expect(cells()[0]).toBe(yazd);
    clock.advance(1);
    expect(rowTexts()).toEqual(['Qom', 'Tehran']);
    runtime.remove();
    expect(clock.pendingTimers()).toBe(0);
  });
});

describe('D-197 — ordered row entrances', () => {
  const entrance = {
    itemEntrance: 'fade-right',
    itemTransitionMs: 400,
    itemStaggerMs: 100,
  };

  it('keeps every authored row visible at rest until Play', () => {
    createRuntime(repeaterScene({ element: entrance }), {
      skipFontLoad: true,
      clock: makeClock(),
    });
    expect(cells().every((cell) => cell.style.overflow === 'hidden')).toBe(true);
    expect(motions().every((motion) => motion.dataset['cgRepeaterMotion'] === '')).toBe(true);
    expect(motions().map((motion) => motion.style.opacity)).toEqual(['', '', '']);
    expect(motions().map((motion) => motion.style.visibility)).toEqual(['', '', '']);
  });

  it('starts row zero immediately and offsets later rows by the authored item delay', async () => {
    const clock = makeClock();
    const runtime = createRuntime(
      repeaterScene({ element: entrance, playout: { mode: 'manual' } }),
      { skipFontLoad: true, clock },
    );
    await runtime.play({});
    let visual = motions();
    expect(visual[0]?.style.visibility).toBe('visible');
    expect(Number(visual[0]?.style.opacity)).toBe(0);
    expect(visual[1]?.style.visibility).toBe('hidden');
    expect(visual[2]?.style.visibility).toBe('hidden');

    await run(clock, 200, 100);
    visual = motions();
    const opacity = visual.map((motion) => Number(motion.style.opacity));
    expect(opacity[0]).toBeGreaterThan(opacity[1] ?? 1);
    expect(opacity[1]).toBeGreaterThan(opacity[2] ?? 1);

    await run(clock, 500, 100);
    expect(motions().map((motion) => motion.style.opacity)).toEqual(['', '', '']);
    expect(motions().map((motion) => motion.style.transform)).toEqual(['', '', '']);
  });

  it('freezes on pause, adopts the current pose on regrowth, and restores on stop', async () => {
    const clock = makeClock();
    const runtime = createRuntime(
      repeaterScene({ ...BOUND, element: entrance, playout: { mode: 'manual' } }),
      { skipFontLoad: true, clock },
    );
    await runtime.play({});
    await run(clock, 150, 50);
    const beforePause = motions().map((motion) => motion.style.opacity);
    runtime.pause();
    await run(clock, 1000, 100);
    expect(motions().map((motion) => motion.style.opacity)).toEqual(beforePause);

    await runtime.update({ rows: [{ id: 'r1', name: 'تنها' }] });
    expect(visibleCells()).toHaveLength(1);
    await runtime.update({
      rows: [
        { id: 'r1', name: 'یک' },
        { id: 'r2', name: 'دو' },
      ],
    });
    expect(visibleCells()).toHaveLength(2);
    expect(Number(motions()[1]?.style.opacity)).toBeGreaterThan(0);

    runtime.resume();
    await run(clock, 100, 50);
    expect(motions()[0]?.style.opacity).not.toBe(beforePause[0]);
    await runtime.stop();
    expect(motions().map((motion) => motion.style.opacity)).toEqual(['', '', '']);
    expect(motions().map((motion) => motion.style.visibility)).toEqual(['', '', '']);
    runtime.remove();
    clock.advance(1000);
    expect(clock.pendingRafs()).toBe(0);
  });

  it('does not add a wrapper or schedule an entrance for the compatible none default', async () => {
    const clock = makeClock();
    const runtime = createRuntime(repeaterScene({ playout: { mode: 'manual' } }), {
      skipFontLoad: true,
      clock,
    });
    await runtime.play({});
    expect(host().querySelector('[data-cg-repeater-motion]')).toBeNull();
    expect(motions().map((motion) => motion.style.opacity)).toEqual(['', '', '']);
  });
});

describe('repeater — rows are real scopes (lifecycle by reuse)', () => {
  it('settles a completed exit when paused before the final animation frame arrives', async () => {
    const clock = makeClock();
    const runtime = createRuntime(
      repeaterScene({
        element: { itemExit: 'fade', itemTransitionMs: 400, itemStaggerMs: 100 },
        playout: { mode: 'manual' },
      }),
      { skipFontLoad: true, clock },
    );
    await runtime.play({});
    await run(clock, 1000);
    let settled = false;
    const closing = runtime.stop().then(() => {
      settled = true;
    });
    for (let i = 0; i < 8; i += 1) await Promise.resolve();
    clock.elapseWithoutFrames(650);
    runtime.pause();
    runtime.resume();
    await run(clock, 1000);
    expect(settled).toBe(true);
    await closing;
    runtime.remove();
    expect(clock.pendingTimers()).toBe(0);
  });

  it('moves the alternating row fill with its row instead of leaving empty stripes behind', async () => {
    const clock = makeClock();
    const runtime = createRuntime(
      repeaterScene({
        element: {
          itemEntrance: 'fade',
          itemExit: 'fade',
          itemStaggerMs: 200,
          alternatingRowFill: '#FFFFFF20',
        },
        playout: { mode: 'manual' },
      }),
      { skipFontLoad: true, clock },
    );
    await runtime.play({});
    expect(cells()[1]?.style.backgroundColor).toBe('');
    expect(motions()[1]?.style.backgroundColor).not.toBe('');
    expect(motions()[1]?.style.visibility).toBe('hidden');
    await run(clock, 1000);
    const closing = runtime.stop();
    await run(clock, 700);
    expect(motions()[1]?.style.visibility).toBe('hidden');
    expect(cells()[1]?.style.backgroundColor).toBe('');
    await run(clock, 1000);
    await closing;
    runtime.remove();
  });

  it('clips an alternating row fill to the child row plate corner radius', async () => {
    const rowPlate: Element = {
      ...baseElProps,
      id: 'row-plate',
      name: 'rounded row plate',
      type: 'shape',
      shape: 'rounded-rect',
      transform: {
        ...baseTransform,
        size: { w: 200, h: 50 },
      },
      fill: { kind: 'solid', color: '#00000000' },
      cornerRadius: [8, 4, 2, 0],
    } as unknown as Element;
    const runtime = createRuntime(
      repeaterScene({
        comp: rowComp({ extra: [rowPlate] }),
        element: {
          itemEntrance: 'fade',
          alternatingRowFill: '#FFFFFF20',
        },
        playout: { mode: 'manual' },
      }),
      { skipFontLoad: true, clock: makeClock() },
    );
    await runtime.play({});
    expect(cells()[0]?.style.borderRadius).toBe('');
    expect(cells()[1]?.style.borderRadius).toBe('16px 8px 4px 0px');
    expect(motions()[1]?.style.backgroundColor).not.toBe('');
    runtime.remove();
  });

  it.each(['forward', 'reverse'] as const)(
    'exits %s from an interrupted entrance without revealing rows that never entered',
    async (itemExitOrder) => {
      const clock = makeClock();
      const runtime = createRuntime(
        repeaterScene({
          element: {
            itemEntrance: 'fade-right',
            itemExit: 'fade-left',
            itemExitOrder,
            itemTransitionMs: 400,
            itemStaggerMs: 200,
          },
          playout: { mode: 'manual' },
        }),
        { skipFontLoad: true, clock },
      );
      await runtime.play({});
      await run(clock, 100, 50);
      const first = motions()[0];
      const initialOpacity = Number(first?.style.opacity);
      const initialTransform = first?.style.transform;
      expect(initialOpacity).toBeGreaterThan(0);
      expect(initialOpacity).toBeLessThan(1);
      const closing = runtime.stop();
      for (let i = 0; i < 6; i += 1) await Promise.resolve();
      expect(first?.style.transform).toBe(initialTransform);
      expect(Number(first?.style.opacity)).toBeCloseTo(initialOpacity);
      await run(clock, 200, 50);
      expect(Number(first?.style.opacity)).toBeLessThan(initialOpacity);
      expect(
        motions()
          .slice(1)
          .every((node) => node.style.visibility === 'hidden'),
      ).toBe(true);
      await run(clock, 1000);
      await closing;
      await runtime.play({});
      await run(clock, 1000);
      expect(motions().every((node) => node.style.visibility !== 'hidden')).toBe(true);
      runtime.remove();
      expect(clock.pendingRafs()).toBe(0);
      expect(clock.pendingTimers()).toBe(0);
    },
  );

  it.each(
    (['left', 'right', 'top', 'bottom'] as const).flatMap((itemEntrance) =>
      (['forward', 'reverse'] as const).map((itemExitOrder) => ({ itemEntrance, itemExitOrder })),
    ),
  )(
    'does not reveal a fully clipped $itemEntrance row on immediate $itemExitOrder Stop',
    async ({ itemEntrance, itemExitOrder }) => {
      const clock = makeClock();
      const runtime = createRuntime(
        {
          ...repeaterScene({
            element: {
              itemEntrance,
              itemExit: 'fade',
              itemExitOrder,
              itemTransitionMs: 400,
              itemStaggerMs: 200,
            },
            playout: { mode: 'manual' },
          }),
        },
        { skipFontLoad: true, clock },
      );
      await runtime.play({});
      // A pure slide starts with opacity 1, but its entire box is still outside the clipped cell.
      expect(Number(motions()[0]?.style.opacity)).toBe(1);
      const driver = repeaterDriverFor(host());
      if (driver === undefined) throw new Error('Repeater driver missing');
      // Exercise the element-outro seam without letting an immediate parent settle hide a flash.
      const closing = driver.playOutro();
      for (let i = 0; i < 8; i += 1) await Promise.resolve();
      await run(clock, 200, 50);
      expect(motions().every((node) => node.style.visibility === 'hidden')).toBe(true);
      await run(clock, 1000);
      await closing;
      runtime.remove();
      expect(clock.pendingTimers()).toBe(0);
      expect(clock.pendingRafs()).toBe(0);
    },
  );

  it('awaits last-to-first row exits before the background closes, preserving pause and replay', async () => {
    const clock = makeClock();
    const runtime = createRuntime(
      repeaterScene({
        element: { itemExit: 'fade-left', itemTransitionMs: 400, itemStaggerMs: 100 },
        playout: { mode: 'manual' },
      }),
      { skipFontLoad: true, clock },
    );
    await runtime.play({});
    await run(clock, 1000);
    let settled = false;
    const stopping = runtime.stop().then(() => {
      settled = true;
    });
    await run(clock, 150, 50);
    expect(settled).toBe(false);
    expect(Number(motions()[0]?.style.opacity)).toBe(1);
    expect(Number(motions()[2]?.style.opacity)).toBeLessThan(1);
    expect(Number(motions()[1]?.style.opacity)).toBeGreaterThan(
      Number(motions()[2]?.style.opacity),
    );
    const pose = motions().map((node) => node.style.opacity);
    runtime.pause();
    await run(clock, 1000);
    expect(motions().map((node) => node.style.opacity)).toEqual(pose);
    runtime.resume();
    await run(clock, 500);
    await stopping;
    expect(settled).toBe(true);
    await runtime.play({});
    expect(motions().every((node) => node.style.visibility !== 'hidden')).toBe(true);
    runtime.remove();
    expect(clock.pendingRafs()).toBe(0);
    expect(clock.pendingTimers()).toBe(0);
  });

  it('settles an in-flight row exit when removed', async () => {
    const clock = makeClock();
    const runtime = createRuntime(
      repeaterScene({
        element: { itemExit: 'fade', itemTransitionMs: 400, itemStaggerMs: 100 },
        playout: { mode: 'manual' },
      }),
      { skipFontLoad: true, clock },
    );
    await runtime.play({});
    const stopping = runtime.stop();
    await run(clock, 100);
    runtime.remove();
    await stopping;
    expect(clock.pendingRafs()).toBe(0);
    expect(clock.pendingTimers()).toBe(0);
  });

  it('skips hidden surplus rows in the reverse exit and keeps regrowth hidden until replay', async () => {
    const clock = makeClock();
    const rows = Array.from({ length: 18 }, (_, index) => ({
      id: `r${index}`,
      name: `Row ${index}`,
    }));
    const runtime = createRuntime(
      repeaterScene({
        ...BOUND,
        element: { itemExit: 'fade', itemTransitionMs: 400, itemStaggerMs: 70 },
        playout: { mode: 'manual' },
      }),
      { skipFontLoad: true, clock },
    );
    await runtime.play({ rows });
    await run(clock, 1000);
    await runtime.update({ rows: rows.slice(0, 3) });
    let settled = false;
    const closing = runtime.stop().then(() => {
      settled = true;
    });
    await run(clock, 50, 10);
    expect(Number(motions()[2]?.style.opacity)).toBeLessThan(1);
    expect(Number(motions()[0]?.style.opacity)).toBe(1);
    await runtime.update({ rows });
    expect(
      motions()
        .slice(3)
        .every((node) => node.style.visibility === 'hidden'),
    ).toBe(true);
    await run(clock, 600, 50);
    expect(settled).toBe(true);
    await closing;
    await runtime.play({ rows });
    expect(visibleCells()).toHaveLength(18);
    expect(motions().every((node) => node.style.visibility !== 'hidden')).toBe(true);
    runtime.remove();
  });

  it('uses a separate exit duration in playback and scrubbing while preserving entrance duration', async () => {
    const clock = makeClock();
    const scene = repeaterScene({
      element: {
        itemEntrance: 'fade',
        itemExit: 'fade',
        itemTransitionMs: 800,
        itemExitTransitionMs: 200,
        itemStaggerMs: 100,
      },
      playout: { mode: 'manual' },
    });
    scene.lifecycle = { outPoint: 50 };
    const runtime = createRuntime(scene, { skipFontLoad: true, clock });
    runtime.tick(20);
    expect(Number(motions()[0]?.style.opacity)).toBeCloseTo(0.5, 1);
    runtime.tick(55);
    expect(Number(motions()[2]?.style.opacity)).toBeCloseTo(0.5, 1);
    expect(Number(motions()[0]?.style.opacity || '1')).toBe(1);
    expect(motions()[0]?.style.visibility).not.toBe('hidden');
    await runtime.play({});
    await run(clock, 1200);
    const closing = runtime.stop();
    await run(clock, 250, 10);
    expect(motions()[2]?.style.visibility).toBe('hidden');
    expect(Number(motions()[0]?.style.opacity)).toBeGreaterThan(0);
    await run(clock, 300, 10);
    await closing;
    runtime.remove();
  });

  it('samples row entrance and exit when the author scrubs', () => {
    const scene = repeaterScene({
      element: {
        itemEntrance: 'fade',
        itemExit: 'fade',
        itemTransitionMs: 400,
        itemStaggerMs: 100,
      },
    });
    scene.lifecycle = { outPoint: 50 };
    const runtime = createRuntime(scene, { skipFontLoad: true, clock: makeClock() });
    runtime.tick(10);
    expect(Number(motions()[0]?.style.opacity)).toBeCloseTo(0.5, 1);
    expect(Number(motions()[2]?.style.opacity)).toBe(0);
    runtime.tick(60);
    expect(Number(motions()[0]?.style.opacity)).toBe(1);
    expect(Number(motions()[2]?.style.opacity)).toBeCloseTo(0.5, 1);
    runtime.remove();
  });

  it('honors an explicitly forward exit without changing top-to-bottom entrance order', async () => {
    const clock = makeClock();
    const scene = repeaterScene({
      element: {
        itemEntrance: 'fade-top',
        itemExit: 'fade-top',
        itemExitOrder: 'forward',
        itemTransitionMs: 400,
        itemStaggerMs: 100,
      },
      playout: { mode: 'manual' },
    });
    scene.lifecycle = { outPoint: 50 };
    const runtime = createRuntime(scene, { skipFontLoad: true, clock });
    runtime.tick(10);
    expect(Number(motions()[0]?.style.opacity)).toBeCloseTo(0.5, 1);
    expect(Number(motions()[2]?.style.opacity)).toBe(0);
    runtime.tick(60);
    expect(Number(motions()[0]?.style.opacity)).toBeCloseTo(0.5, 1);
    expect(Number(motions()[2]?.style.opacity)).toBe(1);
    await runtime.play({});
    await run(clock, 1000);
    const closing = runtime.stop();
    await run(clock, 150, 50);
    expect(Number(motions()[0]?.style.opacity)).toBeLessThan(Number(motions()[1]?.style.opacity));
    expect(Number(motions()[2]?.style.opacity)).toBe(1);
    await run(clock, 1000);
    await closing;
    runtime.remove();
  });

  it('generates Persian row numbers independent of stale field values and paints alternate rows', async () => {
    const comp = rowComp();
    const rank = comp.layers[0]?.children[0];
    if (rank?.type !== 'text') throw new Error('Missing text fixture');
    rank.rowNumber = true;
    rank.digits = 'persian';
    const runtime = createRuntime(
      repeaterScene({
        ...BOUND,
        comp,
        element: { alternatingRowFill: '#FFFFFF20' },
        playout: { mode: 'manual' },
      }),
      { skipFontLoad: true, clock: makeClock() },
    );
    await runtime.play({});
    expect(rowTexts()).toEqual(['۱', '۲', '۳']);
    await runtime.update({
      rows: [
        { id: 'r3', name: '99' },
        { id: 'r1', name: '20' },
      ],
    });
    expect(rowTexts()).toEqual(['۱', '۲']);
    expect(cells()[0]?.style.backgroundColor).toBe('');
    expect(cells()[1]?.style.backgroundColor).not.toBe('');
    runtime.remove();
  });

  it('rows hold at the child out-point and play their own outro on stop()', async () => {
    const clock = makeClock();
    const runtime = createRuntime(repeaterScene({ playout: { mode: 'manual' } }), {
      skipFontLoad: true,
      clock,
    });
    await runtime.play({});
    await run(clock, 2000);
    // The child holds at outPoint 10/40 ⇒ the animated shape's opacity 0.25.
    const ax = visibleCells()[0]?.querySelector<HTMLElement>('[data-cg-element-id="ax"]');
    expect(Number.parseFloat(ax?.style.opacity ?? 'NaN')).toBeCloseTo(0.25);
    await runtime.stop();
    await run(clock, 2000); // each row plays its OWN outro [10 → 40] ⇒ 1.0
    expect(Number.parseFloat(ax?.style.opacity ?? 'NaN')).toBeCloseTo(1);
  });

  it('pause()/resume() cascade into row scopes', async () => {
    const clock = makeClock();
    const runtime = createRuntime(repeaterScene({ playout: { mode: 'manual' } }), {
      skipFontLoad: true,
      clock,
    });
    await runtime.play({});
    await run(clock, 100); // mid row intro
    const ax = visibleCells()[0]?.querySelector<HTMLElement>('[data-cg-element-id="ax"]');
    const mid = Number.parseFloat(ax?.style.opacity ?? 'NaN');
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(0.25);
    runtime.pause();
    await run(clock, 5000);
    expect(Number.parseFloat(ax?.style.opacity ?? 'NaN')).toBeCloseTo(mid);
    runtime.resume();
    await run(clock, 2000);
    expect(Number.parseFloat(ax?.style.opacity ?? 'NaN')).toBeCloseTo(0.25);
  });

  it("a row's countdown drives that ROW's content-driven hold (parent untouched)", async () => {
    const clock = makeClock();
    const countdownChild = rowComp({
      playout: { mode: 'auto-out', holdSource: 'content-driven' },
      extra: [
        {
          ...baseElProps,
          id: 'clk',
          name: 'clock',
          type: 'clock',
          font: {
            family: 'Vazirmatn',
            weight: 600,
            style: 'normal',
            size: 24,
            lineHeight: 1.2,
            letterSpacing: 0,
          },
          color: '#FFFFFF',
          align: 'center',
          mode: 'countdown',
          format: 'mm:ss',
          digits: 'latin',
          target: { kind: 'duration', ms: 1000 },
        } as unknown as Element,
      ],
    });
    const runtime = createRuntime(
      repeaterScene({ comp: countdownChild, playout: { mode: 'manual' } }),
      { skipFontLoad: true, clock },
    );
    await runtime.play({});
    // Each ROW's countdown ends ITS scope's hold ≈1s after the row's intro
    // (10 frames @50fps = 200ms): the row plays its own outro and settles
    // (opacity ramps to 1.0) while the parent (manual) keeps holding.
    await run(clock, 3000);
    const ax = visibleCells()[0]?.querySelector<HTMLElement>('[data-cg-element-id="ax"]');
    expect(Number.parseFloat(ax?.style.opacity ?? 'NaN')).toBeCloseTo(1); // row settled itself
    expect(document.body.classList.contains('cg-pending')).toBe(false); // parent still on air
    await runtime.stop();
  });

  it('tick(frame) scrubs row animations like authored instances', () => {
    const clock = makeClock();
    const runtime = createRuntime(repeaterScene(), { skipFontLoad: true, clock });
    runtime.tick(20); // 20/40 ⇒ opacity 0.5
    const ax = visibleCells()[0]?.querySelector<HTMLElement>('[data-cg-element-id="ax"]');
    expect(Number.parseFloat(ax?.style.opacity ?? 'NaN')).toBeCloseTo(0.5);
    runtime.tick(0);
    expect(Number.parseFloat(ax?.style.opacity ?? 'NaN')).toBeCloseTo(0);
  });

  it('remove() tears everything down — no orphan rAF or timers', async () => {
    const clock = makeClock();
    const runtime = createRuntime(repeaterScene({ playout: { mode: 'manual' } }), {
      skipFontLoad: true,
      clock,
    });
    await runtime.play({});
    await run(clock, 500);
    runtime.remove();
    clock.advance(1000); // drain anything already queued
    expect(clock.pendingRafs()).toBe(0);
    expect(clock.pendingTimers()).toBe(0);
    expect(document.querySelector('[data-cg-element-id="rep"]')).toBeNull();
  });
});

describe('repeater held inside a Sequence composition page', () => {
  function nested(exit: boolean, scheduled = false): Scene {
    const scene = repeaterScene({
      ...(scheduled ? { ...BOUND, comp: scheduledChild() } : {}),
      element: {
        itemEntrance: 'fade',
        itemExit: exit ? 'fade-left' : 'none',
        itemTransitionMs: 400,
        itemStaggerMs: 100,
        ...(scheduled ? { schedule: { ...SCHEDULE, visibleCount: 1 } } : {}),
      },
      playout: { mode: 'manual' },
    });
    const page = { ...scene, id: 'page', name: 'Page' } as unknown as Composition;
    scene.compositions = [...(scene.compositions ?? []), page];
    scene.fields = [];
    scene.bindings = [];
    scene.layers = [
      {
        id: 'sequence-layer',
        name: 'Sequence',
        visible: true,
        locked: false,
        blendMode: 'normal',
        children: [
          {
            ...baseElProps,
            id: 'pages',
            name: 'Pages',
            type: 'sequence',
            direction: 'rtl',
            font: {
              family: 'Vazirmatn',
              weight: 400,
              style: 'normal',
              size: 24,
              lineHeight: 1.2,
              letterSpacing: 0,
            },
            color: '#ffffff',
            align: 'start',
            items: [{ id: 'p1', kind: 'composition', compositionId: 'page' }],
            advance: 'manual',
            repeat: 'infinite',
            defaultDwellMs: 1000,
            transitionIn: 'none',
            transitionOut: 'fade',
            transitionTiming: 'simultaneous',
            transitionMs: 200,
          } as unknown as Element,
        ],
      },
    ];
    return scene;
  }

  it('runs the scheduled row clocks on a held page using the page’s namespaced live data', async () => {
    const clock = makeClock();
    const runtime = createRuntime(nested(false, true), { skipFontLoad: true, clock });
    const page = sequenceItemInstanceId('pages', 'p1');
    await runtime.play({
      [page]: { rows: [scheduledCity(2, 120_000), scheduledCity(1, 2_000)] },
    });
    await run(clock, 1_000);
    expect(rowTexts()).toEqual(['City 1']);
    const first = cells()[0];
    await runtime.update({
      [page]: { rows: [scheduledCity(1, 2_000), scheduledCity(3, 130_000)] },
    });
    clock.advance(1_000);
    expect(cells()[0]).toBe(first);
    expect(countdownStep(first)).toBe('0');
    clock.advance(60_000);
    expect(rowTexts()).toEqual(['City 3']);
    clock.advance(68_000);
    expect(countdownStep(cells()[0])).toBe('0');
    runtime.remove();
    expect(clock.pendingTimers()).toBe(0);
  });

  it('starts row entrance, awaits row exit before page exit, and preserves pause/replay', async () => {
    const clock = makeClock();
    const runtime = createRuntime(nested(true), { skipFontLoad: true, clock });
    await runtime.play({});
    await run(clock, 150, 50);
    expect(Number(motions()[0]?.style.opacity)).toBeGreaterThan(0);
    expect(Number(motions()[0]?.style.opacity)).toBeLessThan(1);
    await run(clock, 1000);
    expect(
      document.querySelector('[data-cg-element-id="pages"]')?.getAttribute('data-cg-outro'),
    ).toBe('sequence');
    let settled = false;
    const closing = runtime.stop().then(() => {
      settled = true;
    });
    await run(clock, 150, 50);
    expect(settled).toBe(false);
    expect(Number(motions()[2]?.style.opacity)).toBeLessThan(Number(motions()[1]?.style.opacity));
    expect(Number(motions()[0]?.style.opacity)).toBe(1);
    const pose = motions().map((node) => node.style.opacity);
    runtime.pause();
    await run(clock, 1000);
    expect(motions().map((node) => node.style.opacity)).toEqual(pose);
    runtime.resume();
    await run(clock, 1000, 50);
    await closing;
    await runtime.play({});
    await run(clock, 1000);
    expect(motions().every((node) => node.style.visibility !== 'hidden')).toBe(true);
    const closingAgain = runtime.stop();
    await run(clock, 100);
    runtime.remove();
    await closingAgain;
    expect(clock.pendingRafs()).toBe(0);
    expect(clock.pendingTimers()).toBe(0);
  });

  it('keeps legacy sequences without row exits outside the explicit outro registry', () => {
    const runtime = createRuntime(nested(false), { skipFontLoad: true, clock: makeClock() });
    expect(
      document.querySelector('[data-cg-element-id="pages"]')?.hasAttribute('data-cg-outro'),
    ).toBe(false);
    runtime.remove();
  });
});
