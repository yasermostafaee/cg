import { describe, expect, it } from 'vitest';
import type { ElementChange } from '../src/element-changes.js';
import { PlayoutSchema } from '../src/scene.js';
import {
  AudioElementSchema,
  ClockElementSchema,
  CompositionElementSchema,
  RepeaterElementSchema,
  UpcomingProgramsElementSchema,
  type Element,
} from '../src/elements.js';
import {
  CG_RUNTIME_VERSION,
  requiredRuntimeVersionForScene,
  compareSemver,
  parseSemver,
  runtimeShortfall,
  runtimeShortfallMessage,
} from '../src/runtime-version.js';

/**
 * 🔴 **`B-196` — the comparison that turns an unreadable zod failure into a sentence.**
 *
 * What is pinned here is not the arithmetic (that is three integers) but the two DECISIONS the
 * arithmetic serves: which direction is guarded, and what an unreadable value means.
 */

describe('parseSemver', () => {
  it('reads three dot-separated integers and nothing else', () => {
    expect(parseSemver('1.2.3')).toEqual({ major: 1, minor: 2, patch: 3 });
    expect(parseSemver(' 1.2.3 ')).toEqual({ major: 1, minor: 2, patch: 3 });
    expect(parseSemver('10.0.0')).toEqual({ major: 10, minor: 0, patch: 0 });
  });

  it('answers null for anything it cannot read, rather than guessing a zero', () => {
    // A guessed 0 would compare BELOW everything and silently pass every package — the exact
    // shape of the `'0.0.0'` this item is about.
    for (const bad of ['', '1', '1.2', '1.2.3.4', 'v1.2.3', '1.2.x', '1.2.3-rc1', 'latest']) {
      expect(parseSemver(bad), bad).toBeNull();
    }
  });
});

describe('compareSemver — major, then minor, then patch', () => {
  it('orders on each field in turn', () => {
    const v = (s: string) => parseSemver(s) as NonNullable<ReturnType<typeof parseSemver>>;
    expect(compareSemver(v('1.0.0'), v('2.0.0'))).toBe(-1);
    expect(compareSemver(v('2.0.0'), v('1.9.9'))).toBe(1);
    expect(compareSemver(v('1.2.0'), v('1.3.0'))).toBe(-1);
    expect(compareSemver(v('1.2.4'), v('1.2.3'))).toBe(1);
    expect(compareSemver(v('1.2.3'), v('1.2.3'))).toBe(0);
  });

  it('does not compare lexically — 10 is above 9', () => {
    const v = (s: string) => parseSemver(s) as NonNullable<ReturnType<typeof parseSemver>>;
    expect(compareSemver(v('0.10.0'), v('0.9.0'))).toBe(1);
  });
});

describe('runtimeShortfall — ONE direction is guarded', () => {
  it('🔴 refuses a package that needs MORE than this build has', () => {
    expect(runtimeShortfall('2.0.0', '1.0.0')).toEqual({ required: '2.0.0', available: '1.0.0' });
    expect(runtimeShortfall('1.0.1', '1.0.0')).toEqual({ required: '1.0.1', available: '1.0.0' });
  });

  it('🔴 does NOT refuse an older package — that direction needs no guard', () => {
    /*
      The Runtime app rebuilds the served HTML from the scene at import with its OWN runtime
      (`templateDelivery.ts`), so an old package is not old CODE, and `P-031`'s
      compatibility-floor policy covers the rest. Guarding it would refuse every package
      exported before this field meant anything.
    */
    expect(runtimeShortfall('0.0.0', '1.0.0')).toBeNull();
    expect(runtimeShortfall('1.0.0', '1.0.0')).toBeNull();
    expect(runtimeShortfall('1.0.0', '2.3.4')).toBeNull();
  });

  it('every package written before this field meant anything still imports', () => {
    // The literal the exporter wrote for the whole life of the format.
    expect(runtimeShortfall('0.0.0')).toBeNull();
  });

  it('🔴 FAILS OPEN on a value it cannot read, and that is deliberate', () => {
    // A malformed manifest is `verify`'s job. Refusing here would put two authorities on one
    // fact and turn a formatting slip into a station that imports nothing.
    expect(runtimeShortfall('not a version', '1.0.0')).toBeNull();
    expect(runtimeShortfall('2.0.0', 'not a version')).toBeNull();
  });

  it('defaults `available` to the build constant, so no caller passes it by hand', () => {
    // Two call sites passing two different "current versions" is the drift this avoids.
    expect(runtimeShortfall(CG_RUNTIME_VERSION)).toBeNull();
  });
});

describe('runtimeShortfallMessage', () => {
  it('names the package, BOTH versions and the action', () => {
    const message = runtimeShortfallMessage('lower third', {
      required: '2.0.0',
      available: '1.0.0',
    });
    expect(message).toContain('lower third');
    expect(message).toContain('2.0.0');
    expect(message).toContain('1.0.0');
    expect(message).toContain('needs template runtime');
    expect(message).toContain('CG Control on this station provides');
    // The operator has two ways out and the message must not leave them guessing which.
    expect(message).toContain('Update this station');
    expect(message).toContain('re-export');
  });
});

describe('authored output reference runtime floor', () => {
  it('rejects older runtimes only when the native reference differs from legacy Full HD', () => {
    const required = requiredRuntimeVersionForScene({
      layers: [],
      outputReference: { width: 1280, height: 720 },
    });
    expect(required).toBe('1.2.12');
    expect(runtimeShortfall(required, '1.2.11')).toEqual({
      required: '1.2.12',
      available: '1.2.11',
    });
    expect(runtimeShortfall(required, CG_RUNTIME_VERSION)).toBeNull();
    expect(requiredRuntimeVersionForScene({ layers: [] })).toBe('1.1.0');
    expect(
      requiredRuntimeVersionForScene({
        layers: [],
        outputReference: { width: 1920, height: 1080 },
      }),
    ).toBe('1.1.0');
  });
});

describe('Loop Cycle direction', () => {
  it('raises the runtime floor only for enabled Ping-pong', () => {
    const scene = { layers: [], lifecycle: { outPoint: 40 } };
    const legacy = { mode: 'loop-cycle', repeat: 2 } as const;
    expect(PlayoutSchema.parse(legacy)).toEqual(legacy);
    const pingPong = PlayoutSchema.parse({ ...legacy, loopDirection: 'ping-pong' });
    expect(pingPong).toEqual({ ...legacy, loopDirection: 'ping-pong' });
    expect(requiredRuntimeVersionForScene({ ...scene, playout: pingPong })).toBe('1.3.6');
    expect(requiredRuntimeVersionForScene({ ...scene, playout: legacy })).toBe('1.1.0');
    expect(
      requiredRuntimeVersionForScene({
        ...scene,
        playout: { ...pingPong, mode: 'manual' },
      }),
    ).toBe('1.1.0');
  });
});

describe('CG_RUNTIME_VERSION', () => {
  const versionFor = (element: Element) =>
    requiredRuntimeVersionForScene({
      layers: [
        {
          id: 'layer',
          name: 'Layer',
          visible: true,
          locked: false,
          blendMode: 'normal',
          children: [element],
        },
      ],
    });

  it('requires a scheduler-aware runtime for a scheduled Repeater', () => {
    const repeater = RepeaterElementSchema.parse({
      id: 'cities',
      name: 'Cities',
      type: 'repeater',
      compositionId: 'city',
      opacity: 1,
      visible: true,
      locked: false,
      zIndex: 0,
      transform: {
        position: { x: 0, y: 0 },
        size: { w: 900, h: 200 },
        scale: { x: 1, y: 1 },
        rotation: 0,
        anchor: { x: 0, y: 0 },
      },
    });
    expect(versionFor(repeater)).toBe('1.1.0');
    const scheduled = RepeaterElementSchema.parse({
      ...repeater,
      schedule: { targetFieldId: 'target' },
    });
    expect(scheduled.schedule).toEqual({
      targetFieldId: 'target',
      visibleCount: 10,
      lingerMs: 60_000,
    });
    expect(versionFor(scheduled)).toBe('1.3.1');
    expect(versionFor({ ...repeater, itemExit: 'fade-left' })).toBe('1.1.0');
    expect(versionFor({ ...scheduled, itemExit: 'fade-left' })).toBe('1.3.4');
    expect(versionFor({ ...scheduled, itemExit: 'none' })).toBe('1.3.1');
    expect(runtimeShortfall(versionFor(scheduled), '1.3.0')).toEqual({
      required: '1.3.1',
      available: '1.3.0',
    });
    const calendar = {
      firstDate: '2027-02-08',
      dayCount: 30,
      utcOffsetMinutes: 210,
      timesFieldId: 'minutes',
      displayFieldId: 'time',
    };
    const calendarRepeater = RepeaterElementSchema.parse({
      ...scheduled,
      schedule: { ...scheduled.schedule, calendar },
    });
    expect(calendarRepeater.schedule?.calendar).toEqual(calendar);
    expect(versionFor(calendarRepeater)).toBe('1.3.2');
    expect(runtimeShortfall(versionFor(calendarRepeater), '1.3.1')).toEqual({
      required: '1.3.2',
      available: '1.3.1',
    });
    const editableCalendar = RepeaterElementSchema.parse({
      ...scheduled,
      schedule: { ...scheduled.schedule, calendar: { ...calendar, rowKeyFieldId: 'city' } },
    });
    expect(versionFor(editableCalendar)).toBe('1.3.3');
    expect(runtimeShortfall(versionFor(editableCalendar), '1.3.2')).toEqual({
      required: '1.3.3',
      available: '1.3.2',
    });
    expect(runtimeShortfall(versionFor(editableCalendar))).toBeNull();
    const explicitCalendar = RepeaterElementSchema.parse({
      ...scheduled,
      schedule: { ...scheduled.schedule, calendar: { ...calendar, explicitDeadlines: true } },
    });
    expect(runtimeShortfall(versionFor(explicitCalendar), '1.3.6')).toEqual({
      required: '1.3.7',
      available: '1.3.6',
    });
    expect(runtimeShortfall(versionFor(explicitCalendar))).toBeNull();
    expect(
      RepeaterElementSchema.safeParse({
        ...scheduled,
        schedule: { ...scheduled.schedule, calendar: { ...calendar, firstDate: '2027-02-30' } },
      }).success,
    ).toBe(false);
  });

  it('requires 1.2.13 for the native Upcoming Programs element', () => {
    const graphic = UpcomingProgramsElementSchema.parse({
      id: 'upcoming',
      name: 'Upcoming Programs',
      type: 'upcomingPrograms',
      transform: {
        position: { x: 0, y: 0 },
        size: { w: 900, h: 200 },
        scale: { x: 1, y: 1 },
        rotation: 0,
        anchor: { x: 0, y: 0 },
      },
      opacity: 1,
      visible: true,
      locked: false,
      zIndex: 0,
    });
    const required = versionFor(graphic);
    expect(required).toBe('1.2.13');
    expect(runtimeShortfall(required, '1.2.12')).toEqual({
      required: '1.2.13',
      available: '1.2.12',
    });
    expect(runtimeShortfall(required, CG_RUNTIME_VERSION)).toBeNull();
  });

  it('requires the newer renderer only for authored clock and Follow-video behavior', () => {
    const clock = ClockElementSchema.parse({
      id: 'clock',
      name: 'Clock',
      type: 'clock',
      transform: {
        position: { x: 0, y: 0 },
        size: { w: 120, h: 30 },
        scale: { x: 1, y: 1 },
        rotation: 0,
        anchor: { x: 0.5, y: 0.5 },
      },
      opacity: 1,
      visible: true,
      locked: false,
      zIndex: 0,
      font: {
        family: 'Vazirmatn',
        weight: 400,
        style: 'normal',
        size: 24,
        lineHeight: 1,
        letterSpacing: 0,
      },
      color: '#FFFFFF',
      mode: 'countup',
    });
    expect(versionFor(clock)).toBe('1.1.0');
    const withBlink = (
      value: boolean,
      durationMs?: number,
      options?: Pick<Extract<ElementChange, { property: 'blink' }>, 'periodMs' | 'color'>,
    ): Element =>
      ClockElementSchema.parse({
        ...clock,
        mode: 'countdown',
        target: { kind: 'duration', ms: 10_000 },
        steps: {
          steps: [
            {
              name: 'At zero',
              atMs: 0,
              changes: [{ elementId: 'clock', property: 'blink', value, durationMs, ...options }],
            },
          ],
        },
      });
    expect(versionFor(withBlink(true, 3000))).toBe('1.3.4');
    expect(versionFor(withBlink(false, 3000))).toBe('1.1.0');
    expect(versionFor(withBlink(true))).toBe('1.1.0');
    expect(versionFor(withBlink(true, undefined, { periodMs: 650 }))).toBe('1.3.5');
    const color = { property: 'textColor', value: '#FBBE55' } as const;
    expect(versionFor(withBlink(true, 3000, { color }))).toBe('1.3.5');
    expect(versionFor(withBlink(false, 3000, { color, periodMs: 650 }))).toBe('1.1.0');
    expect(versionFor({ ...clock, countupStartSeconds: 7 })).toBe('1.2.0');
    expect(versionFor({ ...clock, separatorOffsetYPx: 6 })).toBe('1.2.0');
    const raised = ClockElementSchema.parse({ ...clock, textOffsetY: -8 });
    expect(raised.textOffsetY).toBe(-8);
    expect(versionFor(raised)).toBe('1.2.6');
    expect(versionFor({ ...raised, textOffsetY: 0 })).toBe('1.1.0');
    expect(runtimeShortfall(versionFor(raised), '1.2.5')).toEqual({
      required: '1.2.6',
      available: '1.2.5',
    });
    expect(requiredRuntimeVersionForScene({ layers: [] })).toBe('1.1.0');
  });

  it('requires runtime 1.2.1 for audio with a nonzero normalisation gain', () => {
    const sound = AudioElementSchema.parse({
      id: 'sound',
      name: 'Sound',
      type: 'audio',
      transform: {
        position: { x: 0, y: 0 },
        size: { w: 0, h: 0 },
        scale: { x: 1, y: 1 },
        rotation: 0,
        anchor: { x: 0.5, y: 0.5 },
      },
      opacity: 1,
      visible: true,
      locked: false,
      zIndex: 0,
      assetId: 'source',
      durationMs: 500,
    });
    expect(versionFor(sound)).toBe('1.1.0');
    expect(versionFor({ ...sound, normalisationGainDb: 0 })).toBe('1.1.0');
    const normalised = AudioElementSchema.parse({ ...sound, normalisationGainDb: 12 });
    expect(normalised.normalisationGainDb).toBe(12);
    expect(versionFor(normalised)).toBe('1.2.1');
    expect(runtimeShortfall(versionFor(normalised), '1.2.0')).toEqual({
      required: '1.2.1',
      available: '1.2.0',
    });
    expect(runtimeShortfall(versionFor(normalised))).toBeNull();
  });

  it('is a readable semver', () => {
    expect(parseSemver(CG_RUNTIME_VERSION)).not.toBeNull();
  });

  it('requires runtime 1.2.3 for authored live plate overlap', () => {
    expect(requiredRuntimeVersionForScene({ layers: [] })).toBe('1.1.0');
    const minVersion = requiredRuntimeVersionForScene({ layers: [] }, true);
    expect(minVersion).toBe('1.2.3');
    expect(runtimeShortfall(minVersion, '1.2.1')).toEqual({
      required: '1.2.3',
      available: '1.2.1',
    });
    expect(runtimeShortfall(minVersion)).toBeNull();
  });

  it('requires 1.2.5 only for instances with hidden text ids', () => {
    const instance = CompositionElementSchema.parse({
      id: 'frame-instance',
      name: 'Frame',
      type: 'composition',
      compositionId: 'frame',
      transform: {
        position: { x: 0, y: 0 },
        size: { w: 1920, h: 1080 },
        scale: { x: 1, y: 1 },
        rotation: 0,
        anchor: { x: 0, y: 0 },
      },
      visible: true,
      locked: false,
      opacity: 1,
      zIndex: 0,
    });
    expect(versionFor(instance)).toBe('1.1.0');
    expect(versionFor({ ...instance, hiddenTextIds: [] })).toBe('1.1.0');
    const authored = versionFor({ ...instance, hiddenTextIds: ['caption'] });
    expect(authored).toBe('1.2.5');
    expect(runtimeShortfall(authored, '1.2.4')).toEqual({ required: '1.2.5', available: '1.2.4' });
    expect(runtimeShortfall(authored)).toBeNull();
  });

  it('🔴 is NOT the 0.0.0 this item exists to remove', () => {
    // A floor of zero parses, compares below everything, and could never refuse anything —
    // a gate that advertises itself and cannot fire.
    expect(CG_RUNTIME_VERSION).not.toBe('0.0.0');
  });
});
