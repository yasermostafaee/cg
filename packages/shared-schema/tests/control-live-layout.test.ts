import { describe, expect, it } from 'vitest';
import {
  CONTROL_LIVE_LAYOUT_DEFAULT_EFFECTS,
  CONTROL_LIVE_LAYOUT_FOCUS_ALIAS_MAX_LENGTH,
  ControlLiveLayoutSchema,
  calculateLiveSourceAutoLayout,
  controlLiveLayoutAttachments,
  controlLiveLayoutBorderHidden,
  controlLiveLayoutDecorationOpacity,
  controlLiveLayoutFocusLookId,
  controlLiveLayoutFocusRect,
  controlLiveLayoutFocusVisibleFrameIds,
  controlLiveLayoutFrameAttachments,
  controlLiveLayoutIsFrameInPreset,
  controlLiveLayoutLegacyOverlayFocus,
  controlLiveLayoutMovePresetFrame,
  controlLiveLayoutPaintFrames,
  controlLiveLayoutPlateAspect,
  controlLiveLayoutPlateCropFocus,
  controlLiveLayoutPlateFit,
  controlLiveLayoutPresetFrameIds,
  controlLiveLayoutPresetVisibleFrameIds,
  controlLiveLayoutRects,
  controlLiveLayoutSoloTarget,
  controlLiveLayoutWithOverlays,
  type ControlLiveLayout,
  type ControlLiveLayoutArrangement,
  type ControlLiveLayoutFrameAttachment,
  type ControlLiveLayoutPreset,
} from '../src/index.js';

const resolution = { width: 1920, height: 1080 };
const preset: ControlLiveLayoutPreset = {
  id: 'preset-a',
  name: 'Panel',
  frameIds: ['host', 'guest-c', 'guest-a', 'guest-b'],
  arrangement: 'side-by-side',
  horizontalGap: 12,
  verticalGap: 20,
  reverse: false,
  hiddenTitles: [],
  hiddenFocusTitles: [],
};

describe('authored live layout frame order', () => {
  it('accepts six plates and refuses a seventh frame and preset member', () => {
    const layout = (count: number): ControlLiveLayout => {
      const frames = Array.from({ length: count }, (_, index) => ({
        id: `plate-${index + 1}`,
        title: '',
      }));
      return {
        id: 'studio-layout',
        name: 'Studio layout',
        resolution,
        frameRate: 25,
        frames,
        presets: [{ ...preset, arrangement: 'grid-top', frameIds: frames.map(({ id }) => id) }],
        defaultPresetId: preset.id,
        background: { kind: 'none' },
        effects: CONTROL_LIVE_LAYOUT_DEFAULT_EFFECTS,
      };
    };
    expect(ControlLiveLayoutSchema.safeParse(layout(6)).success).toBe(true);
    const tooMany = ControlLiveLayoutSchema.safeParse(layout(7));
    if (tooMany.success) throw new Error('The seventh frame was accepted');
    expect(tooMany.error.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ code: 'too_big', path: ['frames'], maximum: 6 }),
        expect.objectContaining({ code: 'too_big', path: ['presets', 0, 'frameIds'], maximum: 6 }),
      ]),
    );
  });

  it.each([
    {
      reverse: false,
      seat: 0,
      before: ['host', 'guest-c', 'guest-a', 'guest-b'],
      visibleAfter: ['guest-a', 'guest-c', 'host', 'guest-b'],
      storedAfter: ['guest-a', 'guest-c', 'host', 'guest-b'],
    },
    {
      reverse: true,
      seat: 2,
      before: ['guest-b', 'guest-a', 'guest-c', 'host'],
      visibleAfter: ['guest-b', 'guest-c', 'guest-a', 'host'],
      storedAfter: ['host', 'guest-a', 'guest-c', 'guest-b'],
    },
  ])(
    'swaps only the specified seats with Reverse $reverse',
    ({ reverse, seat, before, visibleAfter, storedAfter }) => {
      const current = { ...preset, reverse };
      expect(controlLiveLayoutPresetFrameIds(current)).toEqual(before);
      const frameIds = controlLiveLayoutMovePresetFrame(current, 'guest-a', seat);
      expect(frameIds).toEqual(storedAfter);
      expect(current.frameIds).toEqual(['host', 'guest-c', 'guest-a', 'guest-b']);
      if (frameIds === undefined) throw new Error('The requested seat was unavailable');
      const next = { ...current, frameIds };
      expect(controlLiveLayoutPresetFrameIds(next)).toEqual(visibleAfter);
      const rects = controlLiveLayoutRects({ resolution }, next);
      const renderedOrder = Object.entries(rects)
        .sort(([, a], [, b]) => a.x - b.x)
        .map(([id]) => id);
      expect(renderedOrder).toEqual(visibleAfter);
    },
  );

  it('rejects a frame outside the preset and an unavailable or fractional seat', () => {
    expect(controlLiveLayoutMovePresetFrame(preset, 'unseated', 0)).toBeUndefined();
    for (const seat of [-1, 0.5, 4]) {
      expect(controlLiveLayoutMovePresetFrame(preset, 'host', seat)).toBeUndefined();
    }
  });
});

describe('live layout preset and plate shape', () => {
  const mixed = {
    ...preset,
    plateAspectRatio: 4 / 3,
    plateFitMode: 'cover' as const,
    plateOverrides: {
      'guest-c': { aspectRatio: 9 / 16, fitMode: 'contain' as const },
      'guest-a': { aspectRatio: 16 / 9 },
    },
  };

  it('uses the preset defaults and the selected plate overrides independently', () => {
    const host = { id: 'host', fitMode: 'contain' as const };
    const guest = { id: 'guest-c', fitMode: 'cover' as const };
    expect(controlLiveLayoutPlateAspect(mixed, host.id, resolution)).toBe(4 / 3);
    expect(controlLiveLayoutPlateAspect(mixed, guest.id, resolution)).toBe(9 / 16);
    expect(controlLiveLayoutPlateFit(mixed, host)).toBe('cover');
    expect(controlLiveLayoutPlateFit(mixed, guest)).toBe('contain');
    expect(controlLiveLayoutPlateFit(preset, guest)).toBe('cover');
    expect(controlLiveLayoutPlateFit(preset, { id: 'host' })).toBe('contain');
  });

  it('keeps preset and Focus borders independent and resolves authored crop from the most specific scope', () => {
    const authored: ControlLiveLayoutPreset = {
      ...mixed,
      frameIds: ['host'],
      hiddenBorders: ['host'],
      hiddenFocusBorders: ['guest-c'],
      plateCropFocus: { x: 0.1, y: 0.9, zoom: 2 },
      plateOverrides: { host: { cropFocus: { x: 0.85, y: 0.25 } } },
    };
    expect(controlLiveLayoutBorderHidden(authored, 'host', false)).toBe(true);
    expect(controlLiveLayoutBorderHidden(authored, 'host', true)).toBe(false);
    expect(controlLiveLayoutBorderHidden(authored, 'guest-c', false)).toBe(false);
    expect(controlLiveLayoutBorderHidden(authored, 'guest-c', true)).toBe(true);
    expect(controlLiveLayoutBorderHidden(preset, 'host', false)).toBe(false);
    expect(controlLiveLayoutPlateCropFocus(preset, 'host')).toBeUndefined();
    expect(controlLiveLayoutPlateCropFocus(authored, 'host')).toEqual({ x: 0.85, y: 0.25 });
    expect(controlLiveLayoutPlateCropFocus(authored, 'guest-c')).toEqual(authored.plateCropFocus);
  });

  it('centres a solo portrait plate and keeps a legacy solo plate full frame', () => {
    const solo = { ...preset, frameIds: ['guest-c'] };
    expect(controlLiveLayoutRects({ resolution }, solo)['guest-c']).toEqual({
      x: 0,
      y: 0,
      ...resolution,
    });
    const portrait = { ...mixed, frameIds: solo.frameIds };
    expect(controlLiveLayoutRects({ resolution }, portrait)['guest-c']).toEqual({
      x: 656.25,
      y: 0,
      width: 607.5,
      height: 1080,
    });
  });

  it.each([
    ['side-by-side', 4],
    ['top-and-bottom', 2],
    ['grid-top', 3],
    ['grid-bottom', 3],
    ['grid-top', 4],
    ['host-and-guests', 4],
  ] satisfies [ControlLiveLayoutArrangement, number][])(
    'preserves individual aspect ratios within the canvas for %s with %s plates',
    (arrangement, count) => {
      const candidate = { ...mixed, arrangement, frameIds: mixed.frameIds.slice(0, count) };
      const rects = Object.entries(controlLiveLayoutRects({ resolution }, candidate));
      expect(rects).toHaveLength(count);
      for (const [index, [id, rect]] of rects.entries()) {
        expect(rect.width / rect.height).toBeCloseTo(
          controlLiveLayoutPlateAspect(candidate, id, resolution),
          8,
        );
        expect(rect.x).toBeGreaterThanOrEqual(0);
        expect(rect.y).toBeGreaterThanOrEqual(0);
        expect(rect.x + rect.width).toBeLessThanOrEqual(resolution.width);
        expect(rect.y + rect.height).toBeLessThanOrEqual(resolution.height);
        for (const [, other] of rects.slice(index + 1)) {
          const horizontal =
            Math.max(rect.x, other.x) - Math.min(rect.x + rect.width, other.x + other.width);
          const vertical =
            Math.max(rect.y, other.y) - Math.min(rect.y + rect.height, other.y + other.height);
          expect(
            horizontal >= mixed.horizontalGap - 1e-8 || vertical >= mixed.verticalGap - 1e-8,
          ).toBe(true);
        }
      }
    },
  );

  it('keeps the requested fuller row for narrow plates and rejects an impossible gap', () => {
    const narrow = { ...preset, plateAspectRatio: 9 / 16, frameIds: preset.frameIds.slice(0, 3) };
    const rows = (arrangement: ControlLiveLayoutArrangement) =>
      Object.values(controlLiveLayoutRects({ resolution }, { ...narrow, arrangement })).map(
        ({ y }) => y,
      );
    const [topFirst, topSecond, topThird] = rows('grid-top');
    const [bottomFirst, bottomSecond, bottomThird] = rows('grid-bottom');
    if (topFirst === undefined || bottomFirst === undefined)
      throw new Error('Both grid modes must place their first plate');
    expect(topFirst).toBe(topSecond);
    expect(topThird).toBeGreaterThan(topFirst);
    expect(bottomSecond).toBe(bottomThird);
    expect(bottomSecond).toBeGreaterThan(bottomFirst);
    expect(
      controlLiveLayoutRects({ resolution }, { ...mixed, horizontalGap: resolution.width }),
    ).toEqual({});
  });

  it('round-trips settings and rejects invalid aspects and overrides for excluded plates', () => {
    const create = (candidate: ControlLiveLayoutPreset) => ({
      id: 'mixed-layout',
      name: 'Panel',
      resolution,
      frameRate: 25,
      frames: preset.frameIds.map((id) => ({ id, title: id })),
      presets: [candidate],
      defaultPresetId: candidate.id,
      background: { kind: 'none' },
      effects: CONTROL_LIVE_LAYOUT_DEFAULT_EFFECTS,
    });
    expect(ControlLiveLayoutSchema.parse(create(mixed)).presets).toEqual([mixed]);
    for (const plateAspectRatio of [0, 1 / 5, 5, Infinity]) {
      expect(
        ControlLiveLayoutSchema.safeParse(create({ ...mixed, plateAspectRatio })).success,
      ).toBe(false);
    }
    expect(
      ControlLiveLayoutSchema.safeParse(create({ ...mixed, frameIds: ['host'] })).success,
    ).toBe(false);
  });
});

describe('live layout margins and custom placement', () => {
  const zero = { top: 0, right: 0, bottom: 0, left: 0 };
  const flushOptions = { margins: zero, horizontalGap: 0, verticalGap: 0 };
  const flush = { ...preset, ...flushOptions };

  it('tiles a 16:9 output with four exactly touching 16:9 plates in both layout paths', () => {
    const expected = [
      { x: 0, y: 0, width: 960, height: 540 },
      { x: 960, y: 0, width: 960, height: 540 },
      { x: 0, y: 540, width: 960, height: 540 },
      { x: 960, y: 540, width: 960, height: 540 },
    ];
    expect(
      Object.values(controlLiveLayoutRects({ resolution }, { ...flush, arrangement: 'grid-top' })),
    ).toEqual(expected);
    const geometry = flush.frameIds.map((id) => ({ id, aspect: 16 / 9 }));
    expect(
      calculateLiveSourceAutoLayout(geometry, resolution, 'more-top', flushOptions).map(
        ({ id: _id, ...rect }) => rect,
      ),
    ).toEqual(expected);
  });

  it.each([
    ['side-by-side', 2],
    ['top-and-bottom', 2],
    ['grid-top', 3],
    ['grid-bottom', 3],
    ['host-and-guests', 4],
    ['grid-top', 4],
  ] satisfies [ControlLiveLayoutArrangement, number][])(
    'fills all four margins for %s with %s plates when aspect is free',
    (arrangement, count) => {
      const margins = { top: 11, right: 29, bottom: 37, left: 47 };
      const rects = Object.values(
        controlLiveLayoutRects(
          { resolution },
          {
            ...flush,
            arrangement,
            margins,
            fill: true,
            frameIds: flush.frameIds.slice(0, count),
          },
        ),
      );
      expect(rects).toHaveLength(count);
      expect(Math.min(...rects.map(({ x }) => x))).toBeCloseTo(47);
      expect(Math.min(...rects.map(({ y }) => y))).toBeCloseTo(11);
      expect(Math.max(...rects.map(({ x, width }) => x + width))).toBeCloseTo(1891);
      expect(Math.max(...rects.map(({ y, height }) => y + height))).toBeCloseTo(1043);
      expect(rects.reduce((area, { width, height }) => area + width * height, 0)).toBeCloseTo(
        1844 * 1032,
      );
    },
  );

  it('applies independent margins to a single preset and its Focus look', () => {
    const focusMargins = { ...zero, top: 27, left: 101 };
    const single = {
      ...flush,
      frameIds: ['host'],
      fill: true,
      margins: { ...zero, bottom: 50, right: 100 },
      focusMargins,
    };
    expect(controlLiveLayoutRects({ resolution }, single)['host']).toEqual({
      x: 0,
      y: 0,
      width: 1820,
      height: 1030,
    });
    expect(controlLiveLayoutFocusRect({ resolution }, single)).toEqual({
      x: 101,
      y: 27,
      width: 1819,
      height: 1053,
    });
    expect(controlLiveLayoutFocusRect({ resolution }, flush)).toEqual({
      x: 0,
      y: 0,
      ...resolution,
    });
    expect(
      controlLiveLayoutFocusRect({ resolution }, { focusMargins: { ...zero, top: 1080 } }),
    ).toBeUndefined();
  });

  it('retains independently sized overlapping custom plates and validates their records', () => {
    const custom: ControlLiveLayoutPreset = {
      ...flush,
      arrangement: 'custom',
      customRects: {
        host: { x: 0.125, y: 0.25, width: 0.625, height: 0.5 },
        'guest-c': { x: 0.5, y: 0.5, width: 0.5, height: 0.5 },
      },
    };
    const layout = {
      id: 'custom-layout',
      name: 'Custom layout',
      resolution,
      frameRate: 25,
      frames: preset.frameIds.map((id) => ({ id, title: id })),
      presets: [custom],
      defaultPresetId: custom.id,
      background: { kind: 'none' },
      effects: CONTROL_LIVE_LAYOUT_DEFAULT_EFFECTS,
    };
    const read = ControlLiveLayoutSchema.parse(layout);
    expect(read.presets).toEqual([custom]);
    expect(controlLiveLayoutRects(read, custom)).toMatchObject({
      host: { x: 240, y: 270, width: 1200, height: 540 },
      'guest-c': { x: 960, y: 540, width: 960, height: 540 },
    });
    expect(
      ControlLiveLayoutSchema.safeParse({
        ...layout,
        presets: [
          {
            ...custom,
            customRects: { removed: custom.customRects?.['host'] },
          },
        ],
      }).success,
    ).toBe(false);
  });
});

describe('authored plate overlays', () => {
  const rect = { x: 0.5, y: 0, width: 0.5, height: 0.25 };
  const overlay = {
    id: 'upper',
    title: 'Upper camera',
    sourceId: 'upper-camera',
    overlay: { frameId: 'host', rect },
    liveMask: { mode: 'inside' as const, rects: [{ ...rect, x: 0 }] },
  };
  const panel: ControlLiveLayoutPreset = {
    ...preset,
    frameIds: ['host', 'guest-a'],
    arrangement: 'custom',
    customRects: { host: { x: 0.125, y: 0.25, width: 0.5, height: 0.5 } },
  };
  const hostOnly = {
    ...preset,
    id: 'host-only',
    frameIds: ['host'],
  };
  const guestOnly = {
    ...preset,
    id: 'guest-only',
    frameIds: ['guest-a'],
  };
  const layout: ControlLiveLayout = {
    id: 'layout-overlays',
    name: 'Overlay layout',
    resolution,
    frameRate: 25,
    frames: [
      overlay,
      { id: 'host', title: 'Presenter', sourceId: 'host-camera' },
      { id: 'guest-a', title: 'Guest' },
      { id: 'upper-2', title: 'Second upper camera', overlay: { frameId: 'host', rect } },
    ],
    presets: [panel, hostOnly, guestOnly],
    defaultPresetId: panel.id,
    background: { kind: 'none' },
    effects: CONTROL_LIVE_LAYOUT_DEFAULT_EFFECTS,
  };

  it('identifies only previously generated overlay Focus looks as legacy', () => {
    expect(
      controlLiveLayoutLegacyOverlayFocus(
        layout,
        controlLiveLayoutFocusLookId(panel.id, overlay.id),
      ),
    ).toEqual({ presetId: panel.id, frameId: overlay.id });
    expect(
      controlLiveLayoutLegacyOverlayFocus(layout, controlLiveLayoutFocusLookId(panel.id, 'host')),
    ).toBeUndefined();
    expect(controlLiveLayoutLegacyOverlayFocus(layout, panel.id)).toBeUndefined();
    expect(
      controlLiveLayoutLegacyOverlayFocus(
        layout,
        controlLiveLayoutFocusLookId('deleted-preset', overlay.id),
      ),
    ).toBeUndefined();
    expect(
      controlLiveLayoutLegacyOverlayFocus(
        undefined,
        controlLiveLayoutFocusLookId(panel.id, overlay.id),
      ),
    ).toBeUndefined();
  });

  it('retains the independent source and mask and scales the same overlay placement across presets', () => {
    const saved = ControlLiveLayoutSchema.parse(JSON.parse(JSON.stringify(layout)));
    expect(saved.frames[0]).toEqual(overlay);
    const render = (candidate: ControlLiveLayoutPreset) => {
      const baseRects = controlLiveLayoutRects(saved, candidate);
      const rects = controlLiveLayoutWithOverlays(saved, baseRects);
      expect(Object.keys(baseRects)).toEqual(candidate.frameIds);
      return rects;
    };
    expect(render(panel)['upper']).toEqual({ x: 720, y: 270, width: 480, height: 135 });
    expect(render(hostOnly)['upper']).toEqual({ x: 960, y: 0, width: 960, height: 270 });
    expect(render(guestOnly)).toEqual({ 'guest-a': { x: 0, y: 0, ...resolution } });
    expect(controlLiveLayoutIsFrameInPreset(overlay, hostOnly)).toBe(true);
    expect(controlLiveLayoutIsFrameInPreset(overlay, guestOnly)).toBe(false);
    expect(controlLiveLayoutPresetVisibleFrameIds(saved, { ...panel, reverse: true })).toEqual([
      'guest-a',
      'host',
      'upper',
      'upper-2',
    ]);
    expect(controlLiveLayoutPaintFrames(saved).map(({ id }) => id)).toEqual([
      'host',
      'upper',
      'upper-2',
      'guest-a',
    ]);
  });

  it('keeps the explicit Focus target and preserves its attached paint order', () => {
    expect(controlLiveLayoutSoloTarget(layout, hostOnly.id)).toBeUndefined();
    expect(controlLiveLayoutSoloTarget(layout, guestOnly.id)).toEqual({
      presetId: guestOnly.id,
      frameId: 'guest-a',
    });
    for (const frameId of ['host', 'upper'])
      expect(
        controlLiveLayoutSoloTarget(layout, controlLiveLayoutFocusLookId(hostOnly.id, frameId)),
      ).toEqual({ presetId: hostOnly.id, frameId });
    expect(controlLiveLayoutFocusVisibleFrameIds(layout, 'host')).toEqual([
      'host',
      'upper',
      'upper-2',
    ]);
    expect(controlLiveLayoutFocusVisibleFrameIds(layout, 'guest-a')).toEqual(['guest-a']);
    expect(controlLiveLayoutFocusVisibleFrameIds(layout, 'upper')).toEqual(['upper']);
  });

  it('uses normal preset decoration visibility for both plates of a linked pair', () => {
    const narrowed = {
      ...hostOnly,
      hiddenTitles: ['upper'],
      hiddenBorders: ['upper'],
      hiddenFocusTitles: ['host', 'upper-2'],
      hiddenFocusBorders: ['upper-2'],
    };
    const saved = ControlLiveLayoutSchema.parse({
      ...layout,
      presets: [panel, narrowed, guestOnly],
    });
    expect(
      controlLiveLayoutDecorationOpacity(saved, panel.id, narrowed.id, ['host', 'upper']),
    ).toEqual([
      {
        plateId: 'upper',
        border: { fromOpacity: 1, toOpacity: 0 },
        title: { fromOpacity: 1, toOpacity: 0 },
      },
    ]);
    expect(
      controlLiveLayoutDecorationOpacity(
        saved,
        narrowed.id,
        controlLiveLayoutFocusLookId(narrowed.id, 'host'),
        ['host', 'upper', 'upper-2'],
      ),
    ).toEqual([
      { plateId: 'host', title: { fromOpacity: 1, toOpacity: 0 } },
      {
        plateId: 'upper',
        border: { fromOpacity: 0, toOpacity: 1 },
        title: { fromOpacity: 0, toOpacity: 1 },
      },
      {
        plateId: 'upper-2',
        border: { fromOpacity: 1, toOpacity: 0 },
        title: { fromOpacity: 1, toOpacity: 0 },
      },
    ]);
  });

  it('keeps preset-specific fit and graphics whenever the overlay inherits membership', () => {
    const settings = {
      plateOverrides: { upper: { fitMode: 'contain' } },
      frameAttachments: [
        { id: 'art', frameId: 'upper', sourceId: '0'.repeat(64), name: 'Art', rect },
      ],
    };
    expect(
      ControlLiveLayoutSchema.safeParse({
        ...layout,
        presets: [panel, { ...hostOnly, ...settings }, guestOnly],
      }).success,
    ).toBe(true);
    const result = ControlLiveLayoutSchema.safeParse({
      ...layout,
      presets: [panel, hostOnly, { ...guestOnly, ...settings }],
    });
    if (result.success) throw new Error('Preset accepted styling for an absent overlay');
    expect(result.error.issues.map(({ path }) => path)).toEqual([
      ['presets', 2, 'plateOverrides'],
      ['presets', 2, 'frameAttachments'],
    ]);
  });

  it.each(['upper', 'removed-frame', 'upper-2'])(
    'refuses overlay links to %s instead of a base plate',
    (frameId) => {
      const result = ControlLiveLayoutSchema.safeParse({
        ...layout,
        frames: [{ ...overlay, overlay: { frameId, rect } }, ...layout.frames.slice(1)],
      });
      if (result.success) throw new Error('Invalid overlay was accepted');
      expect(result.error.issues).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ path: ['frames', 0, 'overlay', 'frameId'] }),
        ]),
      );
    },
  );

  it('refuses overlay placement outside its base and explicit preset membership', () => {
    expect(
      ControlLiveLayoutSchema.safeParse({
        ...layout,
        frames: [
          { ...overlay, overlay: { frameId: 'host', rect: { ...rect, width: 0.51 } } },
          ...layout.frames.slice(1),
        ],
      }).success,
    ).toBe(false);
    expect(
      ControlLiveLayoutSchema.safeParse({
        ...layout,
        presets: [{ ...panel, frameIds: [...panel.frameIds, 'upper'] }],
      }).success,
    ).toBe(false);
  });
});

describe('authored frame graphics', () => {
  const rect = { x: 0.1, y: 0.2, width: 0.5, height: 0.4 };
  const attachment = (id: string, frameId: string): ControlLiveLayoutFrameAttachment => ({
    id,
    frameId,
    name: id,
    sourceId: '0'.repeat(64),
    rect,
  });
  const logo = attachment('logo', 'host');
  const guestBug = attachment('guest-bug', 'guest-a');
  const legacy = attachment('legacy-caption', 'host');
  const pane = { ...preset, frameAttachments: [legacy] };
  const solo = { ...preset, id: 'solo-a', frameIds: ['host'] };
  const layout = {
    id: 'test-layout',
    name: 'Panel',
    resolution,
    frameRate: 25,
    frames: preset.frameIds.map((id) => ({ id, title: id })),
    presets: [pane, solo],
    defaultPresetId: pane.id,
    background: { kind: 'none' },
    frameAttachments: [logo, guestBug],
    effects: CONTROL_LIVE_LAYOUT_DEFAULT_EFFECTS,
  };

  it('persists a Playout replica media catalogue id on a frame', () => {
    const sourceId = 'md-replica-43564423a0707662019d6630a6ced3a60e0260707a31081dee4d5f76bf6eecf8';
    const withSourceId = (id: string) => ({
      ...layout,
      frames: layout.frames.map((frame) => ({ ...frame, sourceId: id })),
    });
    expect(ControlLiveLayoutSchema.parse(withSourceId(sourceId)).frames[0]?.sourceId).toBe(
      sourceId,
    );
    expect(ControlLiveLayoutSchema.safeParse(withSourceId('in-' + 'a'.repeat(70))).success).toBe(
      false,
    );
  });

  it('fades the retained title and border independently for both Focus and a named solo preset', () => {
    const saved = ControlLiveLayoutSchema.parse({
      ...layout,
      presets: [
        { ...pane, hiddenBorders: ['host'], hiddenFocusTitles: ['host'] },
        { ...solo, hiddenTitles: ['host'] },
      ],
    });
    for (const single of [controlLiveLayoutFocusLookId(pane.id, 'host'), solo.id]) {
      for (const forward of [true, false]) {
        expect(
          controlLiveLayoutDecorationOpacity(
            saved,
            forward ? pane.id : single,
            forward ? single : pane.id,
            ['host', 'guest-a'],
            0.25,
            0.625,
          ),
        ).toEqual([
          {
            plateId: 'host',
            title: forward
              ? { fromOpacity: 0.75, toOpacity: 0.375 }
              : { fromOpacity: 0.25, toOpacity: 0.625 },
            border: forward
              ? { fromOpacity: 0.25, toOpacity: 0.625 }
              : { fromOpacity: 0.75, toOpacity: 0.375 },
          },
        ]);
      }
    }
  });

  it('returns shared and preset-local graphics in the order the player uses', () => {
    const saved = ControlLiveLayoutSchema.parse(layout);
    expect(controlLiveLayoutAttachments(saved)).toEqual([logo, guestBug, legacy]);
    expect(controlLiveLayoutFrameAttachments(saved, pane, 'host')).toEqual([logo, legacy]);
    expect(controlLiveLayoutFrameAttachments(saved, solo, 'host')).toEqual([logo]);
    expect(controlLiveLayoutFrameAttachments(saved, undefined, 'guest-a')).toEqual([guestBug]);
  });

  it('validates that a shared attachment has a unique id and belongs to a frame in the layout', () => {
    const parsed = ControlLiveLayoutSchema.safeParse({
      ...layout,
      frameAttachments: [logo, { ...logo, frameId: 'missing' }],
    });
    if (parsed.success) throw new Error('Invalid frame attachments were accepted');
    expect(parsed.error.issues).toMatchObject([
      { path: ['frameAttachments'], message: 'Frame attachments must have distinct ids.' },
      {
        path: ['frameAttachments'],
        message: 'Frame attachments must belong to a frame in this layout.',
      },
    ]);
  });
});

describe('authored Focus aliases', () => {
  const layout = {
    id: 'layout-a',
    name: 'Studio panel',
    resolution,
    frameRate: 25,
    frames: [
      { id: 'host', title: 'Presenter', focusAlias: '  مجری  ' },
      { id: 'guest-c', title: 'Guest C' },
      { id: 'guest-a', title: 'Guest A', focusAlias: '   ' },
      { id: 'guest-b', title: 'Guest B' },
    ],
    presets: [preset],
    defaultPresetId: preset.id,
    background: { kind: 'color' as const, color: '#000000' },
    effects: CONTROL_LIVE_LAYOUT_DEFAULT_EFFECTS,
  };

  it('trims a short label, keeps blank valid, and retains absent aliases in older layouts', () => {
    const parsed = ControlLiveLayoutSchema.parse(layout);
    const reopened = ControlLiveLayoutSchema.parse(JSON.parse(JSON.stringify(parsed)));
    expect(reopened).toEqual(parsed);
    expect(reopened.frames.map((frame) => frame.focusAlias)).toEqual([
      'مجری',
      undefined,
      '',
      undefined,
    ]);
    expect(reopened.frames[1]).not.toHaveProperty('focusAlias');
  });

  it('bounds the saved button caption length after trimming', () => {
    const alias = 'x'.repeat(CONTROL_LIVE_LAYOUT_FOCUS_ALIAS_MAX_LENGTH);
    const withAlias = (focusAlias: string) => ({
      ...layout,
      frames: layout.frames.map((frame) =>
        frame.id === 'host' ? { ...frame, focusAlias } : frame,
      ),
    });
    expect(ControlLiveLayoutSchema.safeParse(withAlias(` ${alias} `)).success).toBe(true);
    expect(ControlLiveLayoutSchema.safeParse(withAlias(alias + 'x')).success).toBe(false);
  });
});
