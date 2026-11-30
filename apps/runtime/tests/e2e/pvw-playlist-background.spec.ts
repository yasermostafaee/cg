import type { Locator, Page } from '@playwright/test';
import type { FloatingPanelPlacements } from '../../src/shared/floating-panels.js';
import type { FloatingPanelWindowDoor } from '../../src/shared/floating-panel-window.js';
import type { BridgeLinkStatus, RuntimeBridge } from '../../src/shared/runtime-bridge.js';
import {
  armMockRuntime,
  buildValidVcg,
  expect,
  test,
  type RuntimeApp,
  waitForPanelPage,
} from './fixtures/runtime.js';

const SHOW_PLAYLIST = 'Show Playlist behind preview';
const SHOW_CHECKER = 'Show transparency checkerboard';
const graphicColour = [224, 56, 144];

type TestEngine = 'A' | 'B';
interface PictureProbe {
  owner: TestEngine;
  frameEngine: TestEngine;
  physicalChannel: number;
  unmatchedBackup?: boolean;
  black: boolean;
  onAirCalls: string[];
  reads: { channel: number; sourceIds: string[] }[];
  holdNextRead?: boolean;
  releaseRead?: () => void;
  setLink: (status: BridgeLinkStatus) => void;
}

declare global {
  interface Window {
    pvwPictureProbe: PictureProbe;
  }
}

async function installCleanPicture(page: Page, floating = false): Promise<void> {
  await page.addInitScript((enableFloating) => {
    let status: BridgeLinkStatus = 'live';
    const listeners = new Set<(next: BridgeLinkStatus) => void>();
    const probe: PictureProbe = {
      owner: 'A',
      frameEngine: 'A',
      physicalChannel: 1,
      black: false,
      onAirCalls: [],
      reads: [],
      setLink: (next) => {
        status = next;
        for (const listener of listeners) listener(next);
      },
    };
    window.pvwPictureProbe = probe;
    function jpeg(colour: string): string {
      const canvas = document.createElement('canvas');
      canvas.width = 64;
      canvas.height = 36;
      const context = canvas.getContext('2d')!;
      context.fillStyle = colour;
      context.fillRect(0, 0, canvas.width, canvas.height);
      return canvas.toDataURL('image/jpeg', 1).split(',')[1]!;
    }
    const colours = {
      A: jpeg('#00ff00'),
      B: jpeg('#0000ff'),
      black: jpeg('#000000'),
      other: jpeg('#ff0000'),
    };
    Object.defineProperty(window, 'cg', {
      configurable: true,
      set(bridge: RuntimeBridge) {
        if (enableFloating) {
          let placements: FloatingPanelPlacements = {};
          const door: FloatingPanelWindowDoor = {
            async arrange({ panel, placement }) {
              if (placement) placements[panel] = placement;
              else delete placements[panel];
            },
            async placement(panel) {
              return placements[panel] ?? null;
            },
            async dispose() {
              placements = {};
            },
          };
          Object.defineProperty(bridge, 'floatingPanels', { configurable: true, value: door });
        }
        bridge.link.status = () => status;
        bridge.link.onStatusChanged = (listener) => {
          listeners.add(listener);
          return () => {
            listeners.delete(listener);
          };
        };
        bridge.pgmReturn.topology = async (channel) => ({
          channel,
          active: probe.owner,
          members: [
            {
              engine: 'A',
              sourcePreviewEngine: 'A',
              physicalChannel: channel,
              resourceKey: 'main-' + channel,
              name: 'Main',
            },
            {
              engine: 'B',
              ...(!probe.unmatchedBackup && { sourcePreviewEngine: 'B' as const }),
              physicalChannel: 7,
              resourceKey: 'reserve-7',
              name: 'Reserve',
            },
          ],
        });
        bridge.channelSettings.get = async () => ({
          settings: [
            { channel: 1, raster: { width: 1920, height: 1080 } },
            { channel: 2, raster: { width: 1440, height: 1080 } },
          ],
          observed: [],
        });
        const catalog = bridge.sources.config;
        bridge.sources.config = async () => ({
          ...(await catalog()),
          sources: [2, 1].map((channel) => ({
            id: 'in-clean-' + String(channel),
            name: 'Output ' + String(channel),
            origin: 'input',
            producer: { kind: 'route', channel, layer: 5 },
            channels: [1, 2],
            playlistOf: channel,
            playlistStationChannel: channel,
          })),
        });
        bridge.sourcePreviews.thumbnails = async ({ channel, sourceIds }) => {
          probe.reads.push({ channel, sourceIds });
          if (probe.holdNextRead) {
            probe.holdNextRead = false;
            await new Promise<void>((resolve) => {
              probe.releaseRead = resolve;
            });
            delete probe.releaseRead;
          }
          return {
            frames: sourceIds.map((sourceId) => ({
              sourceId,
              engine: probe.frameEngine,
              playlistPhysicalChannel: channel === 2 ? 2 : probe.physicalChannel,
              width: 64,
              height: 36,
              signal: 'unknown',
              jpegBase64:
                sourceId !== 'in-clean-1'
                  ? colours.other
                  : probe.black
                    ? colours.black
                    : colours[probe.frameEngine],
            })),
          };
        };
        function recordAccess<T extends object>(family: T, verbs: readonly (keyof T & string)[]) {
          for (const verb of verbs) {
            const method = family[verb];
            if (typeof method !== 'function') throw new Error('Missing fixture door: ' + verb);
            Object.defineProperty(family, verb, {
              configurable: true,
              value: new Proxy(method, {
                apply(target, receiver, args) {
                  probe.onAirCalls.push(verb);
                  return Reflect.apply(target, receiver, args);
                },
              }),
            });
          }
        }
        recordAccess(bridge.stack, [
          'take',
          'update',
          'next',
          'stop',
          'out',
          'setActiveLook',
          'setPlateVolume',
        ]);
        recordAccess(bridge.layers, ['clear']);
        recordAccess(bridge.playlistGain, ['set', 'mixerAction']);
        recordAccess(bridge.livePreview, ['start']);
        recordAccess(bridge.pgmReturn, ['feedUrl', 'audioUrl']);
        Object.defineProperty(window, 'cg', { configurable: true, writable: true, value: bridge });
      },
    });
  }, floating);
}

/** The left half of this retained template is opaque and the right half is transparent. */
async function rehearseTestGraphic(app: RuntimeApp): Promise<void> {
  const layer = await app.importVcg(
    'background-proof.vcg',
    await buildValidVcg('background-proof'),
  );
  await app.page.evaluate((colour) => {
    const html = `<!doctype html><html><body style="margin:0;background:transparent">
      <div class="cg-stage" style="width:1920px;height:1080px">
        <div data-overlay-patch style="background:rgb(${colour.join(',')});width:50%;height:100%"></div>
      </div><script>
        for (const verb of ['play', 'next', 'stop']) {
          window[verb] = () => document.body.dataset.localTransport = verb;
        }
      </script></body></html>`;
    window.cg.templates.page = () => Promise.resolve({ kind: 'page', html, source: 'bridge' });
  }, graphicColour);
  await app.layerRow(layer).getByRole('button', { name: 'ON PVW', exact: true }).click();
  await expect(
    app.page.frameLocator('iframe[data-rehearsal-frame]').locator('[data-overlay-patch]'),
  ).toBeVisible();
}

/** Sample the browser's final composite, including the sandboxed template iframe. */
async function pictureSamples(page: Page, raster: Locator): Promise<number[][]> {
  const png = await raster.screenshot();
  return page.evaluate(async (data) => {
    const image = new Image();
    image.src = 'data:image/png;base64,' + data;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext('2d')!;
    context.drawImage(image, 0, 0);
    return [0.25, 0.75].map((x) =>
      Array.from(
        context
          .getImageData(Math.floor(x * canvas.width), Math.floor(canvas.height / 2), 1, 1)
          .data.slice(0, 3),
      ),
    );
  }, png.toString('base64'));
}

test('PVW composites the clean owner picture beneath the local graphic and recovers after disconnect', async ({
  app,
}) => {
  const { page } = app;
  await installCleanPicture(page);
  await app.goto();
  await page.getByRole('button', { name: 'Show PVW monitor', exact: true }).click();
  const show = page.getByRole('button', { name: SHOW_PLAYLIST, exact: true });
  const checker = page.getByRole('button', { name: SHOW_CHECKER, exact: true });
  const raster = page.locator('[data-rehearsal-checker]');
  const image = page.locator('[data-pvw-playlist-background]');
  const unavailable = page.getByRole('status').filter({ hasText: 'Playlist picture unavailable' });
  await expect(show).toHaveAttribute('aria-pressed', 'false');
  await expect(image).toHaveCount(0);
  expect(await page.evaluate(() => window.pvwPictureProbe.reads)).toEqual([]);
  await show.click();
  await expect(image).toBeVisible();
  const emptySamples = await pictureSamples(page, raster);
  expect(emptySamples[0]![1]).toBeGreaterThan(245);
  await checker.click();
  await expect(image).toHaveCount(0);
  await rehearseTestGraphic(app);
  const [ink, checkerPixel] = await pictureSamples(page, raster);
  expect(ink).toEqual(graphicColour);
  await show.click();
  await expect(image).toBeVisible();
  async function expectPicture(expected: number[]) {
    await expect
      .poll(async () => {
        const [ink, bg] = await pictureSamples(page, raster);
        return (
          ink!.every((value, i) => value === graphicColour[i]) &&
          bg!.every((value, i) => Math.abs(value - expected[i]!) <= 3)
        );
      })
      .toBe(true);
  }
  await expectPicture([0, 255, 0]);
  const previewControls = page.locator('[data-pvw-controls]');
  const template = page.frameLocator('iframe[data-rehearsal-frame]').locator('body');
  for (const verb of ['PLAY', 'NEXT', 'STOP']) {
    await previewControls.getByRole('button', { name: verb, exact: true }).click();
    await expect(template).toHaveAttribute('data-local-transport', verb.toLowerCase());
  }
  const fullscreen = page.getByRole('button', { name: /^Show PREVIEW.*fullscreen$/i });
  await fullscreen.click();
  await expectPicture([0, 255, 0]);
  await page.getByRole('button', { name: /^Exit fullscreen PREVIEW/i }).click();
  await page.evaluate(() => {
    window.pvwPictureProbe.owner = 'B';
    window.pvwPictureProbe.setLink('disconnected');
  });
  await expect(unavailable).toBeVisible();
  await expect(image).toHaveCount(0);
  expect(await pictureSamples(page, raster)).toEqual([ink, checkerPixel]);
  const readsWhenDisconnected = await page.evaluate(() => window.pvwPictureProbe.reads.length);
  await page.evaluate(() => window.pvwPictureProbe.setLink('live'));
  // The old A image is still returned while B, on physical channel 7, is becoming ready.
  await expect
    .poll(() => page.evaluate(() => window.pvwPictureProbe.reads.length))
    .toBeGreaterThan(readsWhenDisconnected);
  await expect(image).toHaveCount(0);
  await page.evaluate(() => {
    window.pvwPictureProbe.frameEngine = 'B';
  });
  const previousReads = await page.evaluate(() => window.pvwPictureProbe.reads.length);
  await expect
    .poll(() => page.evaluate(() => window.pvwPictureProbe.reads.length))
    .toBeGreaterThan(previousReads);
  await expect(image).toHaveCount(0);
  await page.evaluate(() => {
    window.pvwPictureProbe.physicalChannel = 7;
  });
  await expectPicture([0, 0, 255]);
  await expect(unavailable).toHaveCount(0);
  await page.evaluate(() => {
    window.pvwPictureProbe.black = true;
  });
  await expectPicture([0, 0, 0]);
  await expect(image).toBeVisible();
  await checker.click();
  await expect(image).toHaveCount(0);
  expect(await pictureSamples(page, raster)).toEqual([ink, checkerPixel]);
  const commands = await page.evaluate(() => ({
    reads: window.pvwPictureProbe.reads,
    writes: window.pvwPictureProbe.onAirCalls,
  }));
  expect(commands.writes).toEqual([]);
  expect(
    commands.reads.every(
      ({ channel, sourceIds }) =>
        channel === 1 && sourceIds.length === 1 && sourceIds[0] === 'in-clean-1',
    ),
  ).toBe(true);
});

test('a same-channel B label without a verified preview endpoint leaves the checkerboard', async ({
  app,
}) => {
  const { page } = app;
  await installCleanPicture(page);
  await app.goto();
  await page.clock.install();
  await page.evaluate(() => {
    Object.assign(window.pvwPictureProbe, {
      owner: 'B',
      frameEngine: 'B',
      physicalChannel: 7,
      unmatchedBackup: true,
    });
    window.pvwPictureProbe.setLink('live');
  });
  await page.getByRole('button', { name: 'Show PVW monitor', exact: true }).click();
  await page.getByRole('button', { name: SHOW_PLAYLIST, exact: true }).click();
  const raster = page.locator('[data-rehearsal-checker]');
  const image = page.locator('[data-pvw-playlist-picture]');
  await expect(
    page.getByRole('status').filter({ hasText: 'Playlist picture unavailable' }),
  ).toBeVisible();
  await page.clock.runFor(2_500);
  await expect(image).toHaveCount(0);
  expect(await page.evaluate(() => window.pvwPictureProbe.reads)).toEqual([]);
  const checker = await pictureSamples(page, raster);
  await page.evaluate(() => {
    window.pvwPictureProbe.unmatchedBackup = false;
    window.pvwPictureProbe.setLink('live');
  });
  await expect(image).toHaveAttribute('data-engine', 'B');
  expect(await pictureSamples(page, raster)).not.toEqual(checker);
});

test('switching channels retires a delayed image and fits the new clean picture to its safe-area raster', async ({
  app,
}) => {
  const { page } = app;
  await installCleanPicture(page);
  await app.goto();
  await page.setViewportSize({ width: 912, height: 650 });
  const declared = await page.evaluate(async () => {
    const [first] = await window.cg.fixedLayers.banks();
    return (
      first &&
      (await window.cg.fixedLayers.setBanks({ banks: [first, { ...first, channel: 2 }] })).ok
    );
  });
  expect(declared).toBe(true);
  await page.getByRole('button', { name: 'Show PVW monitor', exact: true }).click();
  const show = page.getByRole('button', { name: SHOW_PLAYLIST, exact: true });
  await expect(show).toBeInViewport();
  await show.click();
  const guideToggle = page.getByRole('button', { name: 'Safe areas in Preview', exact: true });
  await guideToggle.click();
  const raster = page.locator('[data-rehearsal-checker]');
  const guides = page.locator('[data-safe-area-guides]');
  const image = page.locator('[data-pvw-playlist-picture]');
  await expect(image).toHaveAttribute('data-source-id', 'in-clean-1');
  await expect(guides).toHaveAttribute('viewBox', '0 0 1920 1080');
  await page.evaluate(() => {
    window.pvwPictureProbe.holdNextRead = true;
  });
  await expect
    .poll(() => page.evaluate(() => Boolean(window.pvwPictureProbe.releaseRead)))
    .toBe(true);
  // The current image expires even if the next request has still not returned.
  await expect(image).toHaveCount(0);
  await page.getByRole('tab', { name: 'CHANNEL 2', exact: true }).click();
  await expect(guides).toHaveAttribute('viewBox', '0 0 1440 1080');
  await expect(image).toHaveCount(0);
  await page.evaluate(() => window.pvwPictureProbe.releaseRead?.());
  await expect(image).toHaveAttribute('data-source-id', 'in-clean-2');
  const [left, right] = await pictureSamples(page, raster);
  for (const pixel of [left!, right!]) {
    expect(pixel[0]).toBeGreaterThan(245);
    expect(pixel[1]).toBeLessThan(5);
  }
  const box = await raster.boundingBox();
  expect(box!.width / box!.height).toBeCloseTo(4 / 3, 2);
  const guideBounds = (await guides.boundingBox())!;
  for (const edge of ['x', 'y', 'width', 'height'] as const) {
    expect(Math.abs(guideBounds[edge] - box![edge])).toBeLessThan(2);
  }
  expect(await page.evaluate(() => window.pvwPictureProbe.onAirCalls)).toEqual([]);
});

test('the same silent picture follows its floated, maximized and returned preview', async ({
  page,
}) => {
  await armMockRuntime(page);
  await installCleanPicture(page, true);
  await page.goto('/');
  const pvw = await waitForPanelPage(page, 'pvw');
  await page.getByRole('button', { name: 'Show PVW monitor', exact: true }).click();
  await pvw.getByRole('button', { name: SHOW_PLAYLIST, exact: true }).click();
  const raster = pvw.locator('[data-rehearsal-checker]');
  const image = pvw.locator('[data-pvw-playlist-picture]');
  await expect(image).toBeVisible();
  const element = await image.elementHandle();
  for (const action of [
    /^Float /,
    /^Maximize floating /,
    /^Restore floating /,
    /^Exit floating /,
  ]) {
    await pvw.getByRole('button', { name: action }).click();
    await expect(image).toBeVisible();
    expect(await image.evaluate((img, retained) => img === retained, element)).toBe(true);
    const [left, right] = await pictureSamples(pvw, raster);
    expect(left![1]).toBeGreaterThan(245);
    expect(right![1]).toBeGreaterThan(245);
  }
  await pvw.getByRole('button', { name: SHOW_CHECKER, exact: true }).click();
  await expect(image).toHaveCount(0);
  expect(await page.evaluate(() => window.pvwPictureProbe.onAirCalls)).toEqual([]);
});

for (const [locale, playlistTitle, checkerTitle, openPreview, unavailable] of [
  [
    'fa',
    'نمایش تصویر لیست پخش پشت پیش‌نمایش',
    'نمایش پس‌زمینهٔ شطرنجی',
    'نمایش مانیتور PVW',
    'تصویر لیست پخش در دسترس نیست',
  ],
  [
    'ar',
    'عرض قائمة التشغيل خلف المعاينة',
    'عرض خلفية الشفافية المربّعة',
    'إظهار شاشة PVW',
    'صورة قائمة التشغيل غير متاحة',
  ],
] as const) {
  test(`PVW background offers both actions in ${locale} and remembers the operator's choice`, async ({
    app,
  }) => {
    const { page } = app;
    await app.showMonitors();
    await app.openStationSetupAt('General');
    const setup = page.getByRole('dialog');
    await setup.getByLabel('Interface language').selectOption(locale);
    await setup.locator('.cg-modal-footer button').last().click();
    const show = page.getByRole('button', { name: playlistTitle, exact: true });
    const restore = page.getByRole('button', { name: checkerTitle, exact: true });
    await expect(show).toHaveAttribute('aria-pressed', 'false');
    await expect(show).toBeInViewport();
    await show.hover();
    await expect(page.getByRole('tooltip')).toHaveText(playlistTitle);
    await show.click();
    await expect(restore).toHaveAttribute('aria-pressed', 'true');
    const status = page.getByRole('status').filter({ hasText: unavailable });
    await expect(status).toBeVisible();
    await page.mouse.move(0, 0);
    await restore.hover();
    await expect(page.getByRole('tooltip')).toHaveText(checkerTitle);
    await page.reload();
    await page.getByRole('button', { name: openPreview, exact: true }).click();
    await expect(restore).toBeVisible();
    await restore.click();
    await expect(show).toHaveAttribute('aria-pressed', 'false');
    await expect(status).toHaveCount(0);
    await expect(page.locator('[data-pvw-playlist-background]')).toHaveCount(0);
  });
}
