import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryKv, MemoryWorkspace } from '@cg/storage';
import { SceneSchema, type Scene } from '@cg/shared-schema';
import { IRAN_MAGHRIB_STARTER_ID, iranMaghribRamadanScene } from '@cg/starter-templates';
import { ProjectStore } from '../src/platform/ProjectStore.js';

function makeStore(): ProjectStore {
  return new ProjectStore(new MemoryWorkspace(), new MemoryKv());
}

describe('ProjectStore', () => {
  afterEach(() => {
    /* each test builds a fresh store over a fresh in-memory workspace */
  });

  it('creates a valid blank scene', () => {
    const { scene, path } = makeStore().newScene('My Bug', 'logo-bug');
    expect(path).toBeNull();
    expect(scene.name).toBe('My Bug');
    expect(scene.templateType).toBe('logo-bug');
    expect(scene.outputRaster).toEqual({ width: 1920, height: 1080 });
    expect(() => SceneSchema.parse(scene)).not.toThrow();
  });

  it('loads a starter as a fresh, validated clone', () => {
    const result = makeStore().loadStarter('ticker');
    expect(result).not.toBeNull();
    expect(() => SceneSchema.parse(result?.scene)).not.toThrow();
  });

  it('starts fresh Maghrib demos on the Tehran clock and never reseeds saved projects', async () => {
    function times(scene?: Scene | null) {
      const cities = scene?.compositions
        ?.flatMap((comp) => comp.layers.flatMap((layer) => layer.children))
        .find((element) => element.id === 'maghrib-cities');
      if (cities?.type !== 'repeater') throw new Error('Missing Maghrib Repeater');
      return cities.items.map((row) => row.targetTime);
    }
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(new Date('2026-12-12T20:29:37.999Z'));
      const store = makeStore();
      const demo = store.loadStarter(IRAN_MAGHRIB_STARTER_ID);
      if (!demo) throw new Error('Missing Maghrib starter');
      const original = times(demo.scene);
      expect(original).toHaveLength(31);
      expect(original.slice(0, 3)).toEqual([
        '2026-12-13T00:00:37',
        '2026-12-13T00:00:37',
        '2026-12-13T00:01:37',
      ]);
      expect(original[30]).toBe('2026-12-13T00:29:37');
      const { path } = await store.save(demo.scene, 'maghrib');
      vi.setSystemTime(new Date('2027-02-08T14:00:00Z'));
      const later = store.loadStarter(IRAN_MAGHRIB_STARTER_ID);
      expect(times(later?.scene)[0]).toBe('2027-02-08T17:31:00');
      expect(times(demo.scene)).toEqual(original);
      expect(times((await store.open(path)).scene)).toEqual(original);
      // The bundled scene carries the previous starter's published rows.
      const old = structuredClone(iranMaghribRamadanScene);
      const published = times(old);
      expect(published[0]).toBe('2027-02-08T18:15:00');
      const saved = await store.save(old, 'maghrib-before-demo');
      expect(times((await store.open(saved.path)).scene)).toEqual(published);
    } finally {
      vi.useRealTimers();
    }
  });

  it('returns null for an unknown starter', () => {
    expect(makeStore().loadStarter('does-not-exist')).toBeNull();
  });

  it('lists the starter catalog with template types', () => {
    const starters = makeStore().starters();
    expect(starters.length).toBeGreaterThan(0);
    expect(starters.every((s) => s.id && s.label && s.templateType)).toBe(true);
    expect(starters.every((s) => s.previewUrl?.endsWith('.png'))).toBe(true);
    expect(starters.every((s) => s.motionPreviewUrl?.endsWith('.webm'))).toBe(true);
  });

  it('saves and re-opens a scene round-trip', async () => {
    const store = makeStore();
    const { scene } = store.newScene('Round Trip', 'lower-third');
    const { path } = await store.save(scene, 'round-trip');
    expect(path).toBe('projects/round-trip.cg.json');

    const reopened = await store.open(path);
    expect(reopened.scene?.id).toBe(scene.id);
    expect(reopened.path).toBe(path);
  });

  it('persists a 30 fps small-canvas project and its linked duration', async () => {
    const store = makeStore();
    const { scene } = store.newScene('Thirty Small Canvas', 'custom', {
      resolution: { width: 1280, height: 720 },
      frameRate: 30,
      durationFrames: 300,
    });
    const { path } = await store.save(scene, 'thirty-small-canvas');
    const reopened = await store.open(path);

    expect(reopened.scene).toMatchObject({
      resolution: { width: 1280, height: 720 },
      frameRate: 30,
      outputRaster: { width: 1280, height: 720 },
      frameRange: { in: 0, out: 300 },
    });
    expect(reopened.scene?.compositions?.[0]).toMatchObject({
      resolution: { width: 1280, height: 720 },
      frameRange: { in: 0, out: 300 },
    });
  });

  it('stores the chosen square or custom output explicitly instead of inferring it from later comp sizes', () => {
    for (const resolution of [
      { width: 1024, height: 1024 },
      { width: 3840, height: 2160 },
    ]) {
      const { scene } = makeStore().newScene('Custom raster', 'custom', { resolution });
      expect(scene.outputRaster).toEqual(resolution);
      expect(scene.outputRaster).not.toBe(resolution);
    }
  });

  it('records recents on save, most-recent first, deduped', async () => {
    const store = makeStore();
    const a = store.newScene('A', 'ticker').scene;
    await store.save(a, 'a');
    const b = store.newScene('B', 'ticker').scene;
    await store.save(b, 'b');
    await store.save(a, 'a'); // re-save A → moves to front, no dup

    const recent = store.recent();
    expect(recent.map((r) => r.name)).toEqual(['A', 'B']);
    expect(recent[0]?.path).toBe('projects/a.cg.json');
  });

  it('emits active-changed when the active scene changes', () => {
    const store = makeStore();
    const seen: (string | null)[] = [];
    store.activeChanged.subscribe((p) => seen.push(p.scene?.name ?? null));
    store.newScene('One', 'fullscreen');
    store.loadStarter('ticker');
    expect(seen.length).toBe(2);
    expect(seen[0]).toBe('One');
  });
});
