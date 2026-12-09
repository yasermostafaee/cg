import { statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  imageFolderSequenceScene,
  iranMaghribRamadanScene,
  iranPremierLeagueScene,
  iranWeatherForecastScene,
  iribNewsScene,
  STARTER_TEMPLATES,
} from '@cg/starter-templates';
import { rewriteStarterAssetRefs } from '../src/platform/starter-asset-refs.js';

describe('starter asset reference rewrite', () => {
  it.each(['project', 'shared'] as const)(
    'B-417: resolves the bundled ticker separator without rewriting a %s reference incorrectly',
    (source) => {
      const scene = structuredClone(iribNewsScene);
      const ticker = scene.compositions
        ?.flatMap((comp) => comp.layers)
        .flatMap((layer) => layer.children)
        .find((element) => element.id === 'ir-crawl');
      if (ticker?.type !== 'ticker' || typeof ticker.separator !== 'object')
        throw new Error('Missing clock ticker separator');
      const bundledId = ticker.separator.assetId;
      ticker.separator.source = source;
      rewriteStarterAssetRefs(scene, new Map([[bundledId, 'local-separator']]), new Map());
      expect(ticker.separator.assetId).toBe(source === 'project' ? 'local-separator' : bundledId);
    },
  );

  it('remaps image rules and repeated image values as well as authored defaults', () => {
    const weather = structuredClone(iranWeatherForecastScene);
    rewriteStarterAssetRefs(weather, new Map([['weather-rain', 'imported-rain']]), new Map());
    const rule = weather.compositions
      ?.flatMap((comp) => comp.layers)
      .flatMap((layer) => layer.children)
      .flatMap((element) => element.valueRules?.rules ?? [])
      .find(
        (candidate) =>
          candidate.condition.comparator === '=' && candidate.condition.value === 'بارانی',
      );
    expect(rule?.effect).toMatchObject({ property: 'image', value: { assetId: 'imported-rain' } });
    const league = structuredClone(iranPremierLeagueScene);
    rewriteStarterAssetRefs(
      league,
      new Map([['league-zwlji1u1', 'imported-team-logo']]),
      new Map(),
    );
    const repeater = league.compositions
      ?.flatMap((comp) => comp.layers)
      .flatMap((layer) => layer.children)
      .find((element) => element.type === 'repeater');
    expect(repeater?.type === 'repeater' ? repeater.items[0] : undefined).toMatchObject({
      logo: { assetId: 'imported-team-logo' },
    });
    expect(league.fields.find((field) => field.id === 'teams')).toMatchObject({
      default: expect.arrayContaining([
        expect.objectContaining({ logo: { assetId: 'imported-team-logo' } }),
      ]),
    });
  });

  it('resolves both starter tile variants when a new project mints its own asset ids', () => {
    const scene = structuredClone(iranMaghribRamadanScene);
    const elements = scene.compositions
      ?.flatMap((comp) => comp.layers)
      .flatMap((layer) => layer.children);
    const artwork = elements?.find((element) => element.id === 'maghrib-city-artwork');
    const clock = elements?.find((element) => element.id === 'maghrib-trigger');
    if (artwork?.type !== 'image' || clock?.type !== 'clock' || clock.steps === undefined)
      throw new Error('Missing Maghrib tile artwork or its countdown');
    clock.steps.before = {
      name: 'Before',
      changes: [
        {
          elementId: artwork.id,
          property: 'image',
          value: { assetId: artwork.assetId, source: 'project' },
        },
      ],
    };
    rewriteStarterAssetRefs(
      scene,
      new Map([
        ['iran-maghrib-card-base', 'project-card-base'],
        ['iran-maghrib-card-active', 'project-card-active'],
      ]),
      new Map(),
    );
    expect(artwork.assetId).toBe('project-card-base');
    expect(clock.steps.before.changes).toContainEqual({
      elementId: artwork.id,
      property: 'image',
      value: { assetId: 'project-card-base', source: 'project' },
    });
    expect(clock.steps.steps[0]?.changes).toContainEqual({
      elementId: artwork.id,
      property: 'image',
      value: { assetId: 'project-card-active', source: 'project' },
    });
  });

  it('ships one compact smooth WebM excerpt for every gallery card', () => {
    for (const starter of STARTER_TEMPLATES) {
      expect(starter.motionPreview, `${starter.id} declares a motion preview`).toMatch(
        /^\/starters\/motion\/.+\.webm$/,
      );
      const relative = starter.motionPreview?.slice(1);
      if (relative === undefined) continue;
      const size = statSync(join(process.cwd(), 'public', relative)).size;
      expect(size, `${starter.id} motion preview is not empty`).toBeGreaterThan(5_000);
      expect(size, `${starter.id} smooth motion preview stays lightweight`).toBeLessThan(180_000);
    }
  });

  it('rewrites a starter sequence picture list and its bundled font', () => {
    const scene = structuredClone(imageFolderSequenceScene);
    rewriteStarterAssetRefs(
      scene,
      new Map([
        ['gallery-slide-1', 'project-image-1'],
        ['gallery-slide-2', 'project-image-2'],
        ['gallery-slide-3', 'project-image-3'],
        ['gallery-slide-4', 'project-image-4'],
        ['gallery-slide-5', 'project-image-5'],
      ]),
      new Map([['asset-image-folder-sequence-vazir', 'asset-project-font']]),
    );

    const sequence = scene.compositions
      ?.flatMap((composition) => composition.layers)
      .flatMap((layer) => layer.children)
      .find((element) => element.type === 'sequence');
    expect(sequence?.type).toBe('sequence');
    if (sequence?.type !== 'sequence') return;
    expect(
      sequence.items.map((item) => (item.kind === 'image' ? item.assetId : undefined)),
    ).toEqual([
      'project-image-1',
      'project-image-2',
      'project-image-3',
      'project-image-4',
      'project-image-5',
    ]);
    expect(sequence.font.family).toBe('asset-project-font');
    expect(scene.fonts[0]?.family).toBe('asset-project-font');
  });
});
