import type { Locator, Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import type { Scene } from '@cg/shared-schema';
import {
  buildVcgIndexHtml,
  cgCss,
  cgJs,
  cgJsIife,
  ExporterSingleFile,
} from '@cg/single-file-export';
import { pack } from '@cg/vcg-format';
import { E2E_PLAYOUT, expect, test } from './fixtures/runtime.js';
import { openNewLiveLayout } from './fixtures/live-layout-editor.js';

/**
 * R-049 — A LIVE PLATE IS VISIBLE IN PVW, AND SAYS WHICH SOURCE IS BEHIND IT.
 *
 * The reported defect, from the owner's live testing: in CG Control's PVW you
 * cannot tell a live plate exists at all. The rendered page paints ZERO PIXELS
 * where a Live Source is — correctly, and unchanged by this spec's subject
 * (`live-source-multibox` design.md §12.2) — so an empty region was
 * indistinguishable from a broken render, and nothing said which source was
 * bound to which plate.
 *
 * ── WHAT ONLY A REAL BROWSER CAN ANSWER, AND WHY THIS SPEC EXISTS ───────────
 *
 * The placement arithmetic is pinned in `tests/livePlateGeometry.test.ts`, over a
 * table of NON-16:9 rasters where the terms do not collapse; the two states are
 * pinned in `tests/livePlateOverlay.dom.test.ts`. Neither can answer the question
 * this spec is for: does the marker actually land ON the hole, measured against a
 * REAL laid-out page, through a REAL fit transform, with a real ResizeObserver
 * driving it? jsdom reports every box as zero, so the alignment claim is
 * unfalsifiable there — it is exactly the shape of assertion that goes green
 * while an operator looks at a marker floating in the wrong place.
 *
 * ── THE PAGE IS A STAND-IN, AND IT CARRIES THE HOLE AT THE DECLARED RECT ────
 *
 * The offline mock retains no rendered page, so PVW would show its "unavailable
 * in this browser" state and there would be no frame at all. The stand-in is a
 * TEST-ONLY override of one bridge method (the `rehearse-composite.spec.ts`
 * precedent), and it paints the holes' rects as MEASURABLE, invisible boxes at
 * exactly the coordinates the registered `TemplateInfo` declares. That is what
 * makes "the marker sits on the hole" a real comparison rather than a restatement
 * of the same numbers: the page positions its boxes by its own CSS, the overlay
 * positions its markers by the geometry chain, and the test compares the two
 * results in viewport pixels.
 */

/** `PLAYOUT-SOURCES-01` — the station's sources are the seeded Playout's inputs. */
test.use({ playoutSources: E2E_PLAYOUT });

const TWO_BOX = 'tpl-e2e-pvw-plates';

/** Where each hole sits, in the scene's own pixels. The page and the registry agree. */
const HOLES = {
  'guest-1': { x: 120, y: 140, width: 640, height: 360 },
  'guest-2': { x: 1000, y: 560, width: 480, height: 270 },
} as const;
type PlateRects = Readonly<Record<string, { x: number; y: number; width: number; height: number }>>;

const PAN_HOLES = {
  portrait: { x: 200, y: 160, width: 350, height: 540 },
  wide: { x: 720, y: 590, width: 920, height: 260 },
} as const;

/**
 * A stand-in for the served self-contained page: a full-frame `.cg-stage` with a
 * transparent, zero-painting box at each declared hole.
 *
 * The boxes paint NOTHING (this is what the real export does), but they are laid
 * out, so `getBoundingClientRect()` reports where the page believes the hole is.
 */
function pageWithHoles(holes: PlateRects = HOLES): string {
  const boxes = Object.entries(holes)
    .map(
      ([id, r]) =>
        `<div data-hole="${id}" style="position:absolute;left:${String(r.x)}px;top:${String(r.y)}px;` +
        `width:${String(r.width)}px;height:${String(r.height)}px"></div>`,
    )
    .join('');
  // D-087's BLANK-UNTIL-PLAY contract, modelled the way the real runtime models
  // it: `body.cg-pending` hides the stage, `play()` clears it, `stop()` re-adds
  // it. The stand-in carries it because one of this spec's subjects is precisely
  // how the overlay behaves ACROSS that transition — a page that painted from
  // boot could not tell the two apart.
  return `<!doctype html><html><head>
<style>html,body{width:1920px;height:1080px;margin:0;overflow:hidden;background:transparent}
.cg-stage{position:absolute;left:0;top:0;width:1920px;height:1080px}
body.cg-pending .cg-stage{visibility:hidden}
[data-painted]{position:absolute;left:40px;top:40px;width:200px;height:80px;background:#3355ff}</style>
</head><body class="cg-pending">
  <div class="cg-stage">${boxes}<div data-painted></div></div>
  <script>
    window.play=function(){document.body.classList.remove('cg-pending');};
    window.stop=function(){document.body.classList.add('cg-pending');};
    window.update=function(){};window.next=function(){};
  </script>
</body></html>`;
}

async function stubRetainedPage(page: Page, html = pageWithHoles()): Promise<void> {
  await page.evaluate((html: string) => {
    (
      window as unknown as { cg: { templates: { page: () => Promise<unknown> } } }
    ).cg.templates.page = () => Promise.resolve({ kind: 'page', html, source: 'bridge' });
  }, html);
}

/** Register a template declaring the two holes above, as an import would leave it. */
async function registerTwoBox(
  page: Page,
  holes: PlateRects = HOLES,
  cropEdges = false,
  expectedAspect?: number,
): Promise<void> {
  await page.evaluate(
    async ({ templateId, holes, cropEdges, expectedAspect }) => {
      const w = window as unknown as {
        cg: {
          templates: { import: (req: { template: unknown; html: string }) => Promise<unknown> };
        };
      };
      await w.cg.templates.import({
        template: {
          templateId,
          name: 'two-box',
          sourceFileName: 'two-box.vcg',
          templateType: 'lower-third',
          fields: [],
          liveSources: {
            resolution: { width: 1920, height: 1080 },
            // `PositionSchema`'s real shape — `offset: {x,y}`, NOT the `dx`/`dy`
            // of the query serialisation. The placeholder geometry resolves this
            // through the same `outputTranslate` the page runs, so a query-shaped
            // literal here would reach `position.offset.x` as `undefined`.
            defaultPosition: { anchor: 'center', offset: { x: 0, y: 0 } },
            sources: Object.entries(holes).map(([sourceId, rect], i) => ({
              elementId: `el-${String(i + 1)}`,
              sourceId,
              rect,
              dynamic: false,
              ...(cropEdges && { fitMode: 'cover' }),
              ...(expectedAspect !== undefined && { expectedAspect }),
            })),
          },
        },
        html: '<!doctype html><html><body>two-box</body></html>',
      });
    },
    { templateId: TWO_BOX, holes, cropEdges, expectedAspect },
  );
}

async function rehearseRow(page: Page, layer: number): Promise<void> {
  await page
    .locator(`[data-layer="${String(layer)}"]`)
    .getByRole('button', { name: 'ON PVW', exact: true })
    .click();
}

const marker = (page: Page, plateId: string) => page.locator(`[data-live-plate="${plateId}"]`);

/** The REHEARSAL's transport, not a stack row's — see the call site. */
const pvwTransport = (page: Page, verb: 'PLAY' | 'NEXT' | 'STOP') =>
  page
    .getByRole('region', { name: 'PREVIEW (PVW)' })
    .getByRole('button', { name: verb, exact: true });

async function installPlateMediaProof(page: Page) {
  const clip = await readFile(new URL('./fixtures/seek-safe-64x64.webm', import.meta.url));
  await page.route('**/__pvw-plate-clip.webm*', (route) =>
    route.fulfill({ status: 200, contentType: 'video/webm', body: clip }),
  );
  interface PreviewProof {
    opens: string[];
    closes: string[];
    liveLeases: string[];
    takes: number;
  }
  await page.evaluate(() => {
    const proof = { opens: [], closes: [], liveLeases: [], takes: 0 } as PreviewProof;
    Object.assign(window, { plateMediaProof: proof });
    const pvw = window.cg.sourcePreviews.pvw;
    window.cg.sourcePreviews.pvw = (request) => {
      proof.liveLeases.push(...request.sourceIds);
      return pvw(request);
    };
    window.cg.sourcePreviews.mediaOpen = async ({ sourceId, previewId, prepare }) => {
      if (sourceId !== 'md-m-clip-001' || (previewId === undefined && prepare !== true)) {
        throw new Error('Expected an explicit preview of the assigned clip');
      }
      const lease = previewId ?? crypto.randomUUID();
      if (previewId === undefined) proof.opens.push(lease);
      return {
        state: 'ready',
        previewId: lease,
        durationMs: 3520,
        engine: 'A',
        videoUrl: new URL('/__pvw-plate-clip.webm?lease=' + lease, location.href).href,
      };
    };
    window.cg.sourcePreviews.mediaClose = async ({ previewId }) => {
      proof.closes.push(previewId);
      return { closed: true };
    };
    const take = window.cg.stack.take;
    window.cg.stack.take = (request) => {
      proof.takes++;
      return take(request);
    };
  });
  return () =>
    page.evaluate(() => (window as unknown as { plateMediaProof: PreviewProof }).plateMediaProof);
}

async function enableLiveLayoutAuthoring(page: Page): Promise<void> {
  await page.addInitScript(() => {
    let held: typeof window.cg | undefined;
    Object.defineProperty(window, 'cg', {
      configurable: true,
      get: () => held,
      set: (bridge: typeof window.cg) => {
        const capabilities = bridge.auth.capabilities;
        bridge.auth.capabilities = () => {
          const current = capabilities();
          return current === null ? null : { ...current, controlLiveLayouts: true };
        };
        held = bridge;
      },
    });
  });
  await page.reload();
}

test('New multi-plate layout separates NDI pictures from explicit plate video playback', async ({
  app,
}) => {
  const { page } = app;
  await page.setViewportSize({ width: 1600, height: 1000 });
  await enableLiveLayoutAuthoring(page);
  const readProof = await installPlateMediaProof(page);
  await page.evaluate(() => {
    const image = document.createElement('canvas');
    image.width = 320;
    image.height = 180;
    const context = image.getContext('2d')!;
    context.fillStyle = '#cc154e';
    context.fillRect(0, 0, image.width, image.height);
    const jpeg = image.toDataURL('image/jpeg').split(',')[1]!;
    const picture = Uint8Array.from(atob(jpeg), (byte) => byte.charCodeAt(0));
    window.cg.sources.mediaThumbnail = async ({ id }) =>
      id === 'md-m-clip-001'
        ? { ok: true, dataUrl: 'data:image/jpeg;base64,' + jpeg }
        : { ok: false };
    window.cg.sourcePreviews.ndiTargets = async ({ sourceIds }) => ({
      targets: sourceIds.map((sourceId) =>
        sourceId === 'in-studio-1'
          ? { sourceId, kind: 'ndi', senderName: 'STUDIO-PC (Cam 1)', engine: 'A' }
          : { sourceId, kind: 'other' },
      ),
    });
    window.cg.sourcePreviews.openNdiStream = async (sender, onPacket) => {
      if (sender !== 'STUDIO-PC (Cam 1)') throw new Error('Unexpected NDI sender');
      const send = () => onPacket({ kind: 'picture', bytes: picture });
      send();
      const timer = window.setInterval(send, 150);
      return () => window.clearInterval(timer);
    };
  });
  await openNewLiveLayout(page);
  const editor = page.getByRole('dialog', { name: 'New multi-plate layout', exact: true });
  await editor.getByRole('button', { name: 'Add plate', exact: true }).click();
  await editor.getByRole('button', { name: 'Add plate', exact: true }).click();
  await editor.getByRole('button', { name: 'Add preset', exact: true }).click();
  const plateTab = editor.getByRole('tab', { name: 'Plate', exact: true });
  await plateTab.click();
  for (const plate of [1, 2]) {
    await editor.getByRole('button', { name: `Edit plate ${plate}`, exact: true }).click();
    await app.chooseSource(editor.getByRole('combobox', { name: 'Plate input' }), {
      media: 'Clip 001',
      search: 'Clip 001',
    });
  }
  const first = editor.locator('[data-layout-preview-shot][data-frame-number="1"]');
  const second = editor.locator('[data-layout-preview-shot][data-frame-number="2"]');
  const firstPlay = first.getByRole('button', { name: 'Play preview in Plate 1' });
  const secondPlay = second.getByRole('button', { name: 'Play preview in Plate 2' });
  const firstReset = first.getByRole('button', { name: 'Reset preview in Plate 1' });
  await expect(firstPlay).toBeEnabled();
  await expect(secondPlay).toBeEnabled();
  await expect(first.locator('.cg-live-layout-shot-picture img')).toHaveJSProperty(
    'naturalWidth',
    320,
  );
  await expect(second.locator('.cg-live-layout-shot-picture img')).toHaveJSProperty(
    'naturalWidth',
    320,
  );
  await expect(editor.locator('.cg-live-layout-shot-transport video')).toHaveCount(0);
  await expect(firstReset).toHaveCount(0);
  expect((await readProof()).opens).toHaveLength(0);
  await firstPlay.click();
  const player = first.locator('video');
  await expect(first.locator('.cg-live-layout-shot-picture canvas')).toBeVisible();
  await expect(player).toHaveJSProperty('muted', true);
  await expect
    .poll(() => player.evaluate((video: HTMLVideoElement) => video.currentTime))
    .toBeGreaterThan(0);
  await expect(second.locator('video')).toHaveCount(0);
  await first.getByRole('button', { name: 'Pause preview in Plate 1' }).click();
  await expect(player).toHaveJSProperty('paused', true);
  await firstReset.click();
  await expect(player).toHaveJSProperty('currentTime', 0);
  await expect(player).toHaveJSProperty('paused', true);
  await expect(secondPlay).toBeEnabled();
  expect((await readProof()).opens).toHaveLength(1);
  expect((await readProof()).liveLeases).not.toContain('md-m-clip-001');

  await editor.getByRole('button', { name: 'Edit plate 1', exact: true }).click();
  await app.chooseSource(editor.getByRole('combobox', { name: 'Plate input' }), {
    input: 'Studio 1',
  });
  const inputPicture = first.locator('.cg-live-layout-shot-picture canvas');
  const ndiPixels = () =>
    inputPicture.evaluate((canvas: HTMLCanvasElement) => {
      const pixel = canvas.getContext('2d')!.getImageData(0, 0, 1, 1).data;
      return canvas.width === 320 && pixel[0]! > 190 && pixel[1]! < 35 && pixel[2]! > 55;
    });
  await expect(first.locator('video')).toHaveCount(0);
  await expect(firstPlay).toHaveCount(0);
  await expect(inputPicture).toBeVisible();
  await expect.poll(ndiPixels).toBe(true);
  await expect.poll(async () => (await readProof()).closes.length).toBeGreaterThan(0);

  const arrange = editor.getByRole('region', { name: 'Arrange', exact: true });
  const resetArrange = arrange.getByRole('button', { name: 'Reset to defaults', exact: true });
  await expect(resetArrange).toBeDisabled();
  const presetMargin = arrange
    .getByRole('group', { name: 'Preset margins (px)' })
    .getByLabel('Left', { exact: true });
  const focusMargin = arrange
    .getByRole('group', { name: 'Focus margins (px)' })
    .getByLabel('Top', { exact: true });
  const gap = arrange.getByLabel('Horizontal gap', { exact: true });
  const setNumber = async (field: typeof gap, value: string) => {
    await field.fill(value);
    await field.press('Tab');
  };
  const initialMargin = await presetMargin.inputValue();
  const initialGap = await gap.inputValue();
  const fit = arrange.getByRole('combobox', { name: 'Preset input fit' });
  const aspect = arrange.getByRole('combobox', { name: 'Preset plate aspect ratio' });
  const arrangement = arrange.getByRole('group', { name: 'Arrangement', exact: true });
  await fit.selectOption('cover');
  await aspect.selectOption('custom');
  await setNumber(arrange.getByLabel('Custom width ÷ height'), '1.3');
  await setNumber(presetMargin, '144');
  await setNumber(focusMargin, '72');
  await setNumber(gap, '100');
  const fill = arrange.getByRole('checkbox', { name: 'Fill available area' });
  await fill.check();
  const reverse = arrange.getByRole('button', { name: 'Reverse order' });
  await reverse.click();
  await arrangement.getByRole('button', { name: 'Custom', exact: true }).click();
  const placement = arrange.getByRole('group', { name: 'Plate position and size (px)' });
  await setNumber(placement.getByLabel('Width', { exact: true }), '480');
  await expect(placement.getByLabel('Width', { exact: true })).toHaveValue('480');
  await resetArrange.click();
  await expect(resetArrange).toBeDisabled();
  await expect(arrangement.getByRole('button', { name: 'Side by side' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(placement).toHaveCount(0);
  await expect(presetMargin).toHaveValue(initialMargin);
  await expect(focusMargin).toHaveValue('0');
  await expect(gap).toHaveValue(initialGap);
  await expect(fill).not.toBeChecked();
  await expect(reverse).toHaveAttribute('aria-pressed', 'false');
  await expect(fit).toHaveValue('');
  await expect(aspect).toHaveValue('');

  await secondPlay.click();
  await expect(second.locator('.cg-live-layout-shot-picture canvas')).toBeVisible();
  await expect
    .poll(() => second.locator('video').evaluate((video: HTMLVideoElement) => video.currentTime))
    .toBeGreaterThan(0);
  expect(await ndiPixels()).toBe(true);
  await expect(first.locator('video')).toHaveCount(0);
  expect((await readProof()).opens).toHaveLength(2);
  expect((await readProof()).takes).toBe(0);
});

test('linked media preview controls stay independently clickable over a fully overlapping mask', async ({
  app,
}) => {
  const { page } = app;
  await page.setViewportSize({ width: 1440, height: 980 });
  await enableLiveLayoutAuthoring(page);
  const readProof = await installPlateMediaProof(page);
  await openNewLiveLayout(page);
  const editor = page.getByRole('dialog', { name: 'New multi-plate layout', exact: true });
  for (const number of [1, 2, 3]) {
    await editor.getByRole('button', { name: 'Add plate', exact: true }).click();
    await expect(
      editor.getByRole('button', { name: `Edit plate ${number}`, exact: true }),
    ).toBeVisible();
  }
  await editor.getByRole('button', { name: 'Add preset', exact: true }).click();
  await editor.getByRole('tab', { name: 'Plate', exact: true }).click();
  for (const plate of [1, 2]) {
    await editor.getByRole('button', { name: `Edit plate ${plate}`, exact: true }).click();
    await app.chooseSource(editor.getByRole('combobox', { name: 'Plate input' }), {
      media: 'Clip 001',
      search: 'Clip 001',
    });
  }
  await editor
    .getByRole('combobox', { name: 'Overlay on', exact: true })
    .selectOption({ label: 'Plate 1' });
  const position = editor.getByRole('group', { name: 'Overlay position (%)', exact: true });
  for (const [label, value] of [
    ['X', '0'],
    ['Y', '0'],
    ['Width', '100'],
    ['Height', '100'],
  ] as const) {
    const field = position.getByLabel(label, { exact: true });
    await field.fill(value);
    await field.press('Tab');
  }
  await editor.getByText('Advanced plate controls', { exact: true }).click();
  await editor.getByRole('button', { name: 'Add mask window', exact: true }).click();

  const stage = editor.locator('[data-layout-preview]');
  const base = stage.locator('[data-frame-number="1"]');
  const overlay = stage.locator('[data-frame-number="2"]');
  await expect.poll(() => overlay.boundingBox()).toEqual(await base.boundingBox());
  const firstPlay = editor.getByRole('button', { name: 'Play preview in Plate 1', exact: true });
  const secondPlay = editor.getByRole('button', { name: 'Play preview in Plate 2', exact: true });
  await firstPlay.click();
  const firstGroup = editor.getByRole('group', { name: 'Plate 1', exact: true });
  const secondGroup = editor.getByRole('group', { name: 'Plate 2', exact: true });
  const firstPlayer = firstGroup.locator('video');
  const secondPlayer = secondGroup.locator('video');
  await expect(firstPlayer).toHaveJSProperty('paused', false);
  await expect(secondPlayer).toHaveCount(0);
  await editor.getByRole('button', { name: 'Pause preview in Plate 1', exact: true }).click();
  await expect(firstPlayer).toHaveJSProperty('paused', true);
  await expect(secondPlay).toBeEnabled();
  await editor.getByRole('button', { name: 'Focus plate 1', exact: true }).click();
  await expect(stage).toHaveAttribute(
    'data-focused-frame',
    (await base.getAttribute('data-layout-preview-shot')) ?? '',
  );

  await page.setViewportSize({ width: 900, height: 980 });
  await page.evaluate(() => document.documentElement.setAttribute('dir', 'rtl'));
  await secondPlay.click();
  await expect(secondPlayer).toHaveJSProperty('paused', false);
  await expect(firstPlayer).toHaveJSProperty('paused', true);
  await editor.getByRole('button', { name: 'Pause preview in Plate 2', exact: true }).click();
  await expect(secondPlayer).toHaveJSProperty('paused', true);
  expect((await readProof()).opens).toHaveLength(2);
  expect((await readProof()).takes).toBe(0);
});

test('PVW plays bound clips independently only when their own frame is started', async ({
  app,
}) => {
  const { page } = app;
  await page.setViewportSize({ width: 1600, height: 900 });
  await registerTwoBox(page);
  await stubRetainedPage(page, pageWithHoles().replaceAll('data-hole=', 'data-cg-live-source='));
  const layer = await app.loadTemplate(TWO_BOX);
  await app.selectLayerRow(layer);
  const media = { media: 'Clip 001', search: 'Clip 001' };
  await app.setTemplateDefault('guest-1', media);
  await app.setTemplateDefault('guest-2', media);

  const readProof = await installPlateMediaProof(page);
  await rehearseRow(page, layer);
  await pvwTransport(page, 'PLAY').click();
  const mediaPlate = page.locator('[data-live-plate="guest-1"]');
  await expect(mediaPlate).toHaveAttribute('aria-label', 'Media preview · Clip 001');
  await expect(mediaPlate.locator('[data-live-plate-audio]')).toHaveCount(0);
  const transports = page.locator('[data-pvw-media-transport]');
  await expect(transports).toHaveCount(2);
  const first = transports.nth(0);
  const second = transports.nth(1);
  const firstPlay = first.getByRole('button', { name: /^Play preview in / });
  const secondPlay = second.getByRole('button', { name: /^Play preview in / });
  await expect(firstPlay).toBeEnabled();
  await expect(secondPlay).toBeEnabled();
  const firstReset = first.getByRole('button', { name: /^Reset preview in / });
  await expect(firstReset).toHaveCount(0);
  await expect(transports.locator('video')).toHaveCount(0);
  expect((await readProof()).opens).toHaveLength(0);

  await firstPlay.click();
  const firstPause = first.getByRole('button', { name: /^Pause preview in / });
  const firstPlayer = first.locator('video');
  const stage = page.frameLocator('iframe[data-rehearsal-frame]');
  const firstCanvas = stage.locator(
    '[data-cg-live-source="guest-1"] [data-cg-pvw-picture-part] canvas',
  );
  const secondCanvas = stage.locator(
    '[data-cg-live-source="guest-2"] [data-cg-pvw-picture-part] canvas',
  );
  await expect(firstCanvas).toBeVisible();
  await expect(secondCanvas).toHaveCount(0);
  await expect(firstPlayer).toHaveJSProperty('muted', true);
  await expect(mediaPlate.locator('[data-live-plate-audio]')).toHaveCount(0);
  await expect(first.getByRole('button', { name: /^Listen to preview in / })).toHaveCount(0);
  const firstFrame = await firstCanvas.evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL());
  await expect
    .poll(() => firstCanvas.evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL()))
    .not.toBe(firstFrame);
  await firstPause.click();
  await expect(firstPlayer).toHaveJSProperty('paused', true);
  const pausedAt = await firstPlayer.evaluate((video: HTMLVideoElement) => video.currentTime);
  expect(pausedAt).toBeGreaterThan(0);
  await expect(firstCanvas).toBeVisible();
  expect((await readProof()).opens).toHaveLength(1);

  await secondPlay.click();
  await expect(secondCanvas).toBeVisible();
  await expect(firstPlayer).toHaveJSProperty('currentTime', pausedAt);
  await expect(firstPlayer).toHaveJSProperty('paused', true);
  expect((await readProof()).opens).toHaveLength(2);
  await firstPlay.click();
  await expect
    .poll(() => firstPlayer.evaluate((video: HTMLVideoElement) => video.currentTime))
    .toBeGreaterThan(pausedAt);
  expect((await readProof()).opens).toHaveLength(2);

  const secondPlayer = second.locator('video');
  await second.getByRole('button', { name: /^Pause preview in / }).click();
  const secondTime = await secondPlayer.evaluate((video: HTMLVideoElement) => video.currentTime);
  await firstReset.click();
  await expect(firstPlayer).toHaveJSProperty('paused', true);
  await expect(firstPlayer).toHaveJSProperty('currentTime', 0);
  await expect(firstCanvas).toBeVisible();
  await expect(secondPlayer).toHaveJSProperty('currentTime', secondTime);

  await pvwTransport(page, 'STOP').click();
  await expect(transports).toHaveCount(0);
  await expect
    .poll(async () => (await readProof()).closes.sort())
    .toEqual((await readProof()).opens.sort());
  await pvwTransport(page, 'PLAY').click();
  await expect(transports).toHaveCount(2);
  await expect(transports.locator('video')).toHaveCount(0);
  expect((await readProof()).opens).toHaveLength(2);
  expect((await readProof()).takes).toBe(0);
  expect((await readProof()).liveLeases).not.toContain('md-m-clip-001');
});

/*
 * 🔴 `MONITORS-01` — THE STRIP IS FOLDED AWAY WHEN THE CONSOLE BOOTS, and this file's
 * subject lives inside it, so it is opened first.
 *
 * The default moved from SHOWN to HIDDEN because neither box was confidence monitoring:
 * PGM was then an empty placeholder for `C-016` (since built as the Playout's return, still off by default), and PVW is a LOCAL browser
 * render of the rehearsing rows (`R-022` — nothing is ever sent to CasparCG). None of
 * that changes what this file proves, so the state each test was written against is
 * established rather than its assertions being rewritten.
 *
 * `app.showMonitors()` asserts the strip is actually up before returning — see the
 * fixture. Boot state itself is proved in `shell-chrome.spec.ts` §B4.
 */
test.beforeEach(async ({ app }) => {
  await app.showMonitors();
});

test('D-178 — Pan stays in Preview and requires a visible Crop edges plate', async ({ app }) => {
  const { page } = app;
  const programme = page.getByRole('button', { name: 'Pan live input', exact: true });
  await expect(programme).toHaveCount(0);
  const preview = page.getByRole('button', { name: 'Crop input in Preview', exact: true });
  await expect(preview).toHaveCount(0);
  await expect(page.locator('[data-pan-practice-picture]')).toHaveCount(0);

  await registerTwoBox(page);
  await stubRetainedPage(page);
  const layer = await app.loadTemplate(TWO_BOX);
  await rehearseRow(page, layer);
  await pvwTransport(page, 'PLAY').click();
  await expect(marker(page, 'guest-1')).toBeVisible();
  await expect(preview).toHaveCount(0);
  await expect(page.locator('[data-pan-practice-picture]')).toHaveCount(0);
});

test('D-178 — practice keeps the full source and each plate aspect across both crop axes', async ({
  app,
}) => {
  const page = app.page;
  await page.setViewportSize({ width: 1600, height: 900 });
  await registerTwoBox(page, PAN_HOLES, true);
  await stubRetainedPage(page, pageWithHoles(PAN_HOLES));
  const layer = await app.loadTemplate(TWO_BOX);
  await rehearseRow(page, layer);
  const preview = page.getByRole('button', { name: 'Crop input in Preview', exact: true });
  await expect(preview).toBeDisabled();
  await pvwTransport(page, 'PLAY').click();
  await expect(preview).toBeEnabled();
  await preview.click();
  await expect(preview).toHaveAttribute('aria-pressed', 'true');
  await expect(preview).toHaveClass(/\bis-on\b/);
  const airCount = page.locator('[data-monitor-air-count]');
  const initialAirCount = await airCount.innerText();

  for (const [plateId, axis, label] of [
    ['portrait', 'horizontal', 'Plate 1'],
    ['wide', 'vertical', 'Plate 2'],
  ] as const) {
    const practice = page.getByRole('button', {
      name: `Pan practice image in ${label}`,
      exact: true,
    });
    const picture = practice.locator('[data-pan-practice-picture]');
    const crop = practice.locator('[data-pan-practice-crop]');
    await expect(crop).toHaveCSS('border-top-width', '3px');
    await expect(practice).toHaveAttribute('data-pan-practice-axis', axis);
    const [plate, full, window] = await Promise.all([
      marker(page, plateId).boundingBox(),
      picture.boundingBox(),
      crop.boundingBox(),
    ]);
    if (plate === null || full === null || window === null)
      throw new Error('Missing practice geometry');
    expect(await practice.boundingBox()).toEqual(plate);
    expect(full.width / full.height).toBeCloseTo(16 / 9, 2);
    expect(window.width / window.height).toBeCloseTo(plate.width / plate.height, 2);

    const x = window.x + window.width / 2;
    const y = window.y + window.height / 2;
    const shiftX = axis === 'horizontal' ? (full.width - window.width) / 4 : full.width / 4;
    const shiftY = axis === 'vertical' ? (full.height - window.height) / 4 : full.height / 4;
    const activeKey = axis === 'horizontal' ? 'x' : 'y';
    const activeSide = axis === 'horizontal' ? 'left' : 'top';
    const fixedSide = axis === 'horizontal' ? 'top' : 'left';
    const readCrop = () =>
      crop.evaluate(({ style }) => ({
        left: style.left,
        top: style.top,
        width: style.width,
        height: style.height,
      }));
    const initialCrop = await readCrop();
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + shiftX, y + shiftY);
    await expect
      .poll(async () => (await crop.boundingBox())?.[activeKey])
      .toBeGreaterThan(window[activeKey] + 1);
    await page.mouse.up();
    expect(await readCrop()).toMatchObject({
      [fixedSide]: initialCrop[fixedSide],
      width: initialCrop.width,
      height: initialCrop.height,
    });
    expect(await picture.boundingBox()).toEqual(full);

    const center = practice
      .locator('..')
      .getByRole('button', { name: 'Center preview crop', exact: true });
    const centerBox = await center.boundingBox();
    expect(centerBox?.height).toBeGreaterThanOrEqual(23.9);
    expect(centerBox?.width).toBeGreaterThanOrEqual(28);
    await center.click();
    await expect.poll(async () => (await readCrop())[activeSide]).toBe(initialCrop[activeSide]);
  }
  await expect(airCount).toHaveText(initialAirCount);
  await preview.click();
  await expect(preview).toHaveAttribute('aria-pressed', 'false');
  await expect(preview).not.toHaveClass(/\bis-on\b/);
  await expect(page.locator('[data-pan-practice-picture]')).toHaveCount(0);
  await preview.click();
  await pvwTransport(page, 'STOP').click();
  await expect(preview).toBeDisabled();
  await expect(page.locator('[data-pan-practice-picture]')).toHaveCount(0);
  await pvwTransport(page, 'PLAY').click();
  await expect(preview).toBeEnabled();
  await expect(preview).toHaveAttribute('aria-pressed', 'false');
});

test('D-178 — practice crop Draft and Update survive OFF PVW and ON PVW', async ({ app }) => {
  const { page } = app;
  await registerTwoBox(page, PAN_HOLES, true);
  await stubRetainedPage(page, pageWithHoles(PAN_HOLES));
  const layer = await app.loadTemplate(TWO_BOX);
  await app.selectLayerRow(layer);
  const pan = page.getByRole('button', { name: 'Crop input in Preview', exact: true });
  const plate = page.getByRole('button', { name: 'Pan practice image in Plate 1', exact: true });
  const crop = plate.locator('[data-pan-practice-crop]');
  const readLeft = () => crop.evaluate((element) => element.style.left);
  const enter = async () => {
    await rehearseRow(page, layer);
    await pvwTransport(page, 'PLAY').click();
    await pan.click();
    await expect(plate).toBeVisible();
  };
  const leave = () =>
    page
      .locator(`[data-layer="${String(layer)}"]`)
      .getByRole('button', { name: 'OFF PVW', exact: true })
      .click();
  await enter();
  const centered = await readLeft();
  await plate.press('ArrowRight');
  await expect.poll(readLeft).not.toBe(centered);
  const moved = await readLeft();
  await expect(page.locator('[data-pan-crop-state="practice-draft"]')).toHaveCount(1);
  await leave();
  await expect(pan).toHaveCount(0);
  await enter();
  await expect.poll(readLeft).toBe(moved);
  await app.inspector.getByRole('button', { name: 'Apply staged edits', exact: true }).click();
  await expect(page.locator('[data-pan-crop-state="practice-saved"]')).toHaveCount(1);
  await leave();
  await enter();
  await expect.poll(readLeft).toBe(moved);
  await expect(page.locator('[data-pan-crop-state="practice-saved"]')).toHaveCount(1);
});

test('D-178 — corner resize preserves a matching-aspect plate and is saved through Update', async ({
  app,
}) => {
  const { page } = app;
  await page.setViewportSize({ width: 1600, height: 900 });
  await registerTwoBox(page, HOLES, true);
  await stubRetainedPage(page);
  const layer = await app.loadTemplate(TWO_BOX);
  await app.selectLayerRow(layer);
  await app.setTemplateDefault('guest-1', 'Studio 1');
  await page.evaluate(() => {
    const token = 'd'.repeat(64);
    let saved: { x: number; y: number; zoom?: number | undefined } = { x: 0.5, y: 0.5 };
    window.cg.stack.previewPlateCrop = async ({ edits }) => {
      if (edits?.[0]?.token === token) {
        saved = edits[0].focus;
        Object.assign(window, { resizedCropSaved: saved });
      }
      return {
        ok: true,
        targets: [
          {
            plateId: 'guest-1',
            token,
            sourceAspect: 16 / 9,
            resizable: true,
            focus: saved,
            staged: saved.zoom !== undefined,
          },
        ],
        ...(edits !== undefined && { applied: [token] }),
      };
    };
  });
  const row = page.locator(`[data-layer="${String(layer)}"]`);
  const pan = page.getByRole('button', { name: 'Crop input in Preview', exact: true });
  const handle = page.getByRole('button', { name: 'Pan crop guide in Plate 1', exact: true });
  const crop = handle.locator('[data-pan-practice-crop]');
  const corner = page.getByRole('button', {
    name: 'Resize bottom right crop corner in Plate 1',
    exact: true,
  });
  const enter = async (): Promise<void> => {
    await rehearseRow(page, layer);
    await pvwTransport(page, 'PLAY').click();
    await pan.click();
    await expect(corner).toBeVisible();
  };
  await enter();
  const original = await crop.boundingBox();
  const grip = await corner.boundingBox();
  if (original === null || grip === null) throw new Error('Missing crop and corner geometry');
  await expect(handle).not.toHaveAttribute('data-pan-practice-axis');
  const x = grip.x + grip.width / 2;
  const y = grip.y + grip.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - original.width / 4, y - original.height / 4);
  await page.mouse.up();
  const resized = await crop.boundingBox();
  if (resized === null) throw new Error('Missing resized crop');
  expect(resized.width / original.width).toBeCloseTo(0.75, 1);
  expect(resized.width / resized.height).toBeCloseTo(16 / 9, 2);
  expect(resized.x).toBeCloseTo(original.x, 1);
  expect(resized.y).toBeCloseTo(original.y, 1);
  await expect(handle).toHaveAttribute('data-pan-practice-axis', 'both');
  await expect(handle.locator('..')).toHaveAttribute('data-pan-crop-state', 'draft');

  await handle.locator('..').getByRole('button', { name: 'Center preview crop' }).click();
  const centered = await crop.boundingBox();
  expect(centered?.width).toBeCloseTo(resized.width, 1);
  expect(centered?.x).toBeGreaterThan(resized.x);
  await row.getByRole('button', { name: 'OFF PVW', exact: true }).click();
  await app.inspector.getByRole('button', { name: 'Apply staged edits', exact: true }).click();
  const saved = await page.evaluate(
    () =>
      (window as typeof window & { resizedCropSaved?: { x: number; y: number; zoom?: number } })
        .resizedCropSaved,
  );
  expect(saved).toMatchObject({ x: 0.5, y: 0.5 });
  expect(saved?.zoom).toBeCloseTo(4 / 3, 1);
  await enter();
  await expect(handle.locator('..')).toHaveAttribute('data-pan-crop-state', 'saved');
  expect((await crop.boundingBox())?.width).toBeCloseTo(resized.width, 1);
  await expect(row.getByRole('button', { name: 'OFF PVW', exact: true })).toBeVisible();
});

test('D-178 / B-426 — measured JPEG crop uses the assigned aspect and cancels only stale gestures', async ({
  app,
}) => {
  const { page } = app;
  await page.setViewportSize({ width: 1600, height: 900 });
  await registerTwoBox(page, PAN_HOLES, true, 4 / 3);
  await stubRetainedPage(page, pageWithHoles(PAN_HOLES));
  const layer = await app.loadTemplate(TWO_BOX);
  await app.selectLayerRow(layer);
  await app.setTemplateDefault('portrait', 'Studio 1');
  await page.evaluate(() => {
    function sourceImage(color: string): string {
      const canvas = document.createElement('canvas');
      canvas.width = 160;
      canvas.height = 160;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, 160, 160);
      ctx.fillStyle = color;
      ctx.fillRect(0, 35, 160, 90);
      return canvas.toDataURL('image/jpeg').split(',')[1]!;
    }
    const state = {
      sourceId: '',
      index: 0,
      sourceAspect: 16 / 9,
      measured: true,
      revision: 'a'.repeat(64),
      jpegs: [sourceImage('#C04028'), sourceImage('#00FF00')],
    };
    Object.assign(window, { measuredPan: state });
    Object.assign(window.cg, {
      sourcePreviews: {
        pvw: async ({ sourceIds }: { sourceIds: string[] }) => {
          state.sourceId = sourceIds[0] ?? state.sourceId;
          return {
            frames: sourceIds.map((sourceId) => ({
              sourceId,
              signal: 'present',
              jpegBase64: state.jpegs[state.index],
              width: 160,
              height: 160,
              ...(state.measured && {
                geometry: {
                  sourceAspect: state.sourceAspect,
                  revision: state.revision,
                  activeRect: { x: 0, y: 35 / 160, width: 1, height: 90 / 160 },
                },
              }),
            })),
          };
        },
      },
    });
    window.cg.stack.previewPlateCrop = async () => ({
      ok: true,
      targets: [
        {
          plateId: 'portrait',
          sourceId: state.sourceId,
          token: 'b'.repeat(64),
          sourceAspect: 16 / 9,
          resizable: true,
          focus: { x: 0.5, y: 0.5 },
        },
      ],
    });
  });
  await rehearseRow(page, layer);
  await pvwTransport(page, 'PLAY').click();
  await page.waitForFunction(() =>
    Boolean((window as unknown as { measuredPan: { sourceId: string } }).measuredPan.sourceId),
  );
  await page.getByRole('button', { name: 'Crop input in Preview', exact: true }).click();
  const handle = page.getByRole('button', { name: 'Pan source picture in Plate 1', exact: true });
  const draft = handle.locator('..');
  const picture = handle.locator('[data-pan-practice-picture]');
  const input = picture.locator('.cg-pan-draft__source');
  await expect(picture).toBeVisible();
  await expect(input).toHaveCSS('background-size', '350px 350px');
  await expect(input).toHaveCSS('background-position', '0px -76.5625px');
  const crop = handle.locator('[data-pan-practice-crop]');
  const [plateBox, pictureBox, cropBox] = await Promise.all([
    handle.boundingBox(),
    picture.boundingBox(),
    crop.boundingBox(),
  ]);
  if (plateBox === null || pictureBox === null || cropBox === null)
    throw new Error('The plate, source or crop is missing');
  await test.step('B-433 — Pan crop stays clear over the picture and resize handle', async () => {
    const y = Math.floor(cropBox.y - plateBox.y + cropBox.height / 2);
    const selectedX = Math.floor(cropBox.x - plateBox.x + cropBox.width / 2);
    const outsideX = Math.floor((cropBox.x + pictureBox.x) / 2 - plateBox.x);
    const marginY = Math.ceil(pictureBox.y + pictureBox.height - plateBox.y) + 6;
    const label = await draft.getByRole('status').boundingBox();
    if (label === null) throw new Error('The Pan label is missing');
    expect(plateBox.y + marginY).toBeLessThan(label.y);
    const samplePicture = async () => {
      const screenshot = await handle.screenshot({ scale: 'css', animations: 'disabled' });
      return page.evaluate(
        async ({ png, y, selectedX, outsideX, marginY }) => {
          const image = new Image();
          image.src = `data:image/png;base64,${png}`;
          await image.decode();
          const canvas = document.createElement('canvas');
          canvas.width = image.width;
          canvas.height = image.height;
          const ctx = canvas.getContext('2d')!;
          ctx.drawImage(image, 0, 0);
          const rgb = (x: number, sampleY: number) =>
            Array.from(ctx.getImageData(x, sampleY, 1, 1).data.slice(0, 3));
          return {
            selected: rgb(selectedX, y),
            excluded: rgb(outsideX, y),
            margin: Array.from({ length: 24 }, (_, i) => rgb(12 + i, marginY)),
          };
        },
        { png: screenshot.toString('base64'), y, selectedX, outsideX, marginY },
      );
    };
    expect(await handle.evaluate((node) => node.matches(':hover'))).toBe(false);
    const baseline = await samplePicture();
    const selectedRed = baseline.selected[0]!;
    expect(selectedRed).toBeGreaterThan(175);
    expect(selectedRed).toBeLessThan(205);
    expect(baseline.excluded).toEqual(baseline.selected);
    const checkerRed = baseline.margin.map(([red]) => red!);
    expect(Math.max(...checkerRed) - Math.min(...checkerRed)).toBeGreaterThan(25);

    async function checkPress(button: Locator): Promise<void> {
      const box = await button.boundingBox();
      await page.mouse.down();
      try {
        expect(await button.evaluate((node) => node.matches(':active'))).toBe(true);
        expect(await samplePicture(), 'while pressing without moving').toEqual(baseline);
        expect(await button.boundingBox()).toEqual(box);
      } finally {
        await page.mouse.up();
      }
    }

    for (const [name, x] of [
      ['inside the crop', selectedX],
      ['outside the crop', outsideX],
    ] as const) {
      await page.mouse.move(plateBox.x + x, plateBox.y + y);
      expect(await handle.evaluate((node) => node.matches(':hover')), name).toBe(true);
      expect(await samplePicture(), name).toEqual(baseline);
    }
    await checkPress(handle);
    const corner = draft.getByRole('button', {
      name: 'Resize top left crop corner in Plate 1',
      exact: true,
    });
    await corner.hover();
    expect(await corner.evaluate((node) => node.matches(':hover'))).toBe(true);
    expect(await handle.evaluate((node) => node.matches(':hover'))).toBe(false);
    expect(await samplePicture(), 'over the resize handle').toEqual(baseline);
    await checkPress(corner);
    await expect(draft).toHaveAttribute('data-pan-crop-state', 'ready');
    const original = await input.evaluate((el) => {
      el.dataset['probe'] = 'same-gesture';
      return (el as HTMLElement).style.backgroundImage;
    });
    await page.evaluate(() => {
      (window as unknown as { measuredPan: { index: number } }).measuredPan.index = 1;
    });
    await expect
      .poll(() => input.evaluate((el) => (el as HTMLElement).style.backgroundImage))
      .not.toBe(original);
    await expect(input).toHaveAttribute('data-probe', 'same-gesture');
    await expect.poll(async () => (await samplePicture()).selected[1]).toBeGreaterThan(230);
    const refreshed = await samplePicture();
    expect(refreshed.excluded).toEqual(refreshed.selected);
    expect(refreshed.margin).toEqual(baseline.margin);

    for (const button of [handle, corner]) {
      const box = await button.boundingBox();
      if (box === null) throw new Error('The Pan control is missing');
      const x = box.x + box.width / 2;
      const y = box.y + box.height / 2;
      await page.mouse.move(x, y);
      await page.mouse.down();
      try {
        await page.mouse.move(x + 7, y + 4);
        await expect(draft).toHaveAttribute('data-pan-adjusting', '');
        const adjusting = await samplePicture();
        expect(adjusting.excluded[1]).toBeLessThan(130);
        expect(adjusting.excluded[1]).toBeGreaterThan(60);
        expect(adjusting.margin).toEqual(refreshed.margin);
        expect(adjusting.selected).toEqual(refreshed.selected);
        await page.mouse.move(x, y);
      } finally {
        await page.mouse.up();
      }
      await expect(draft).not.toHaveAttribute('data-pan-adjusting');
      expect(await samplePicture()).toEqual(refreshed);
    }
  });

  const rect = await picture.boundingBox();
  if (rect === null) throw new Error('The source picture is missing');
  await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2);
  await page.mouse.down();
  await page.mouse.move(rect.x + rect.width * 0.75, rect.y + rect.height / 2);
  await page.evaluate(() => {
    (window as unknown as { measuredPan: { revision: string } }).measuredPan.revision = 'c'.repeat(
      64,
    );
  });
  await expect(picture).toHaveAttribute('data-pan-source-revision', 'c'.repeat(64));
  await page.mouse.up();
  await expect(page.locator('[data-pan-crop-state="draft"]')).toHaveCount(0);
  await handle.press('ArrowRight');
  await expect(page.locator('[data-pan-crop-state="draft"]')).toHaveCount(1);

  await handle.blur();
  await page.mouse.move(0, 0);
  await page.evaluate(() => {
    (window as unknown as { measuredPan: { sourceAspect: number } }).measuredPan.sourceAspect =
      4 / 3;
  });
  await expect(handle).toHaveAttribute('title', /available preview picture/);
  await expect(input).toHaveCSS('background-image', /url\("data:image\/jpeg;base64,/);
  await page.evaluate(() => {
    (window as unknown as { measuredPan: { measured: boolean } }).measuredPan.measured = false;
  });
  await expect(picture).not.toHaveAttribute('data-pan-source-revision');
  await expect(input).toHaveCSS('background-image', /url\("data:image\/jpeg;base64,/);
  await expect(input).toHaveCSS('background-position', '0px 0px');
  await expect(page.locator('[data-pan-crop-state="draft"]')).toHaveCount(1);
});

test('B-424 — PVW keeps the authored fallback when on-air fallback is off', async ({ app }) => {
  const date = '2026-11-09T00:00:00.000Z';
  const scene: Scene = {
    schemaVersion: 1,
    id: 'pvw-authored-fallback',
    name: 'Authored plate fallback',
    templateType: 'lower-third',
    resolution: { width: 1920, height: 1080 },
    frameRate: 50,
    editorBackdrop: 'transparent',
    frameRange: { in: 0, out: 50 },
    safeAreas: { title: 10, action: 5 },
    layers: [
      {
        id: 'plates',
        name: 'Plates',
        visible: true,
        locked: false,
        blendMode: 'normal',
        children: Object.entries(HOLES).map(([routeKey, rect], index) => ({
          id: `el-${routeKey}`,
          name: routeKey,
          type: 'video-placeholder',
          routeKey,
          visible: true,
          locked: false,
          opacity: 1,
          zIndex: index,
          transform: {
            position: { x: rect.x, y: rect.y },
            size: { w: rect.width, h: rect.height },
            anchor: { x: 0, y: 0 },
            scale: { x: 1, y: 1 },
            rotation: 0,
          },
          ...(index === 0
            ? {
                fallbackKind: 'color',
                fallbackColor: '#21405F',
                fitMode: 'cover',
                showFallback: false,
              }
            : { fallbackKind: 'bars' }),
        })),
      },
    ],
    fields: [],
    bindings: [],
    fonts: [],
    metadata: { createdAt: date, updatedAt: date },
  };
  const vcg = await pack({
    scene,
    manifestExtras: {
      id: scene.id,
      name: scene.name,
      fontDeps: [],
      assetIndex: [],
      authoring: { designerVersion: '1.0.0', createdAt: date, exportedAt: date },
      compatibility: { minRuntimeVersion: '0.0.0', minCasparCGVersion: '2.3.0' },
    },
    indexHtml: buildVcgIndexHtml(scene, [], [], false),
    cgJs,
    cgCss,
  });
  const page = app.page;
  const layer = await app.importVcg('plate-fallback.vcg', vcg, 59);
  const { html } = await new ExporterSingleFile({
    cgJsIife,
    cgCss,
    fontsCss: '',
    assets: { get: () => Promise.resolve(null), bytes: () => Promise.resolve(null) },
  }).produce(scene);
  const solidFallback = '[data-cg-live-fallback="el-guest-1"]';
  const barsFallback = '[data-cg-live-fallback="el-guest-2"]';
  const air = await page.context().newPage();
  try {
    await air.setContent(html);
    await air.waitForFunction(
      () => typeof (window as unknown as { play?: unknown }).play === 'function',
    );
    await air.evaluate(() => (window as unknown as { play: () => void }).play());
    await expect(air.locator(barsFallback)).toBeVisible();
    await expect(air.locator(solidFallback)).toBeHidden();
  } finally {
    await air.close();
  }
  await stubRetainedPage(page, html);
  await rehearseRow(page, layer);
  await pvwTransport(page, 'PLAY').click();

  const frame = page.frameLocator('iframe[data-rehearsal-frame]');
  const solid = frame.locator(solidFallback);
  await expect(solid).toBeVisible();
  await expect(solid).toHaveCSS('background-color', 'rgb(33, 64, 95)');
  await expect(frame.locator(barsFallback)).toHaveCSS('background-image', /linear-gradient/);
  for (const id of Object.keys(HOLES)) {
    await expect(marker(page, id)).toHaveCSS('background-image', 'none');
    await expect(marker(page, id)).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  }
  const cropLabel = marker(page, 'guest-1').getByText('Crop edges', { exact: true });
  await expect(cropLabel).toBeVisible();
  await expect(cropLabel).toHaveCSS('color', 'rgb(132, 235, 233)');
  await expect(marker(page, 'guest-2').getByText('Crop edges', { exact: true })).toHaveCount(0);

  const coverPlate = await marker(page, 'guest-1').boundingBox();
  await page.getByRole('button', { name: 'Crop input in Preview', exact: true }).click();
  const coverPractice = page.getByRole('button', { name: 'Pan practice image in Plate 1' });
  await expect(coverPractice).toBeVisible();
  expect(await coverPractice.boundingBox()).toEqual(coverPlate);
  await expect(page.getByRole('button', { name: 'Pan practice image in Plate 2' })).toHaveCount(0);
});

test('PVW marks every live plate, and the marker lands ON the hole', async ({ app }) => {
  const page = app.page;
  await page.setViewportSize({ width: 1600, height: 900 });

  await registerTwoBox(page);
  await stubRetainedPage(page);
  const layer = await app.loadTemplate(TWO_BOX);
  await rehearseRow(page, layer);
  await pvwTransport(page, 'PLAY').click();

  // THE DEFECT: nothing at all used to be visible here.
  await expect(page.locator('[data-live-plate]')).toHaveCount(2);

  // ── ALIGNMENT, measured in VIEWPORT pixels on both sides ─────────────────
  //
  // The page's own laid-out box for each hole, versus the overlay's marker for
  // the same plate. Two independent routes to one answer: the page applies its
  // CSS inside a raster-sized iframe that is then fit-scaled; the overlay applies
  // the scene-px → raster-px chain inside a box carrying the SAME fit transform.
  // If a second scale factor were ever derived beside the stage's own, this is
  // what would catch it.
  for (const plateId of Object.keys(HOLES)) {
    const hole = await page
      .frameLocator('iframe[data-rehearsal-frame]')
      .locator(`[data-hole="${plateId}"]`)
      .boundingBox();
    const box = await marker(page, plateId).boundingBox();
    expect(hole).not.toBeNull();
    expect(box).not.toBeNull();
    if (hole === null || box === null) throw new Error('unreachable');
    // Sub-pixel tolerance only: these are the same transform applied twice, so
    // anything beyond rounding is a real divergence. A loose tolerance here would
    // pass through exactly the drift the test exists to find.
    expect(Math.abs(box.x - hole.x)).toBeLessThan(1.5);
    expect(Math.abs(box.y - hole.y)).toBeLessThan(1.5);
    expect(Math.abs(box.width - hole.width)).toBeLessThan(1.5);
    expect(Math.abs(box.height - hole.height)).toBeLessThan(1.5);
  }

  // ── AND IT SURVIVES A RESIZE, which is when a second scale would show ────
  await page.setViewportSize({ width: 1100, height: 780 });
  await expect
    .poll(async () => {
      const hole = await page
        .frameLocator('iframe[data-rehearsal-frame]')
        .locator('[data-hole="guest-1"]')
        .boundingBox();
      const box = await marker(page, 'guest-1').boundingBox();
      if (hole === null || box === null) return 99;
      return Math.max(Math.abs(box.x - hole.x), Math.abs(box.y - hole.y));
    })
    .toBeLessThan(1.5);
});

test('PVW composites distinct source snapshots under authored shapes and inside a plate mask', async ({
  app,
}) => {
  const page = app.page;
  await page.setViewportSize({ width: 1600, height: 900 });
  const date = '2026-11-10T00:00:00.000Z';
  const transform = (x: number, y: number, w: number, h: number) => ({
    position: { x, y },
    size: { w, h },
    anchor: { x: 0, y: 0 },
    scale: { x: 1, y: 1 },
    rotation: 0,
  });
  const base = { visible: true, locked: false, opacity: 1 };
  const scene: Scene = {
    schemaVersion: 1,
    id: 'pvw-source-pictures',
    name: 'Source pictures',
    templateType: 'lower-third',
    resolution: { width: 1920, height: 1080 },
    frameRate: 50,
    editorBackdrop: 'transparent',
    frameRange: { in: 0, out: 50 },
    safeAreas: { title: 10, action: 5 },
    layers: [
      {
        id: 'plates',
        name: 'Plates',
        visible: true,
        locked: false,
        blendMode: 'normal',
        children: [
          ...Object.entries(HOLES).map(([routeKey, rect], zIndex) => ({
            ...base,
            id: routeKey,
            name: routeKey,
            type: 'video-placeholder' as const,
            routeKey,
            zIndex,
            transform: transform(rect.x, rect.y, rect.width, rect.height),
            fallbackKind: 'color' as const,
            fallbackColor: '#FF0044',
            ...(zIndex === 0 && {
              liveMask: { mode: 'inside' as const, rects: [{ x: 0, y: 0, width: 0.5, height: 1 }] },
            }),
          })),
          {
            ...base,
            id: 'foreground',
            name: 'Foreground shape',
            type: 'shape',
            shape: 'rect',
            zIndex: 2,
            transform: transform(190, 190, 90, 60),
            fill: { kind: 'solid', color: '#FFFF00' },
          },
        ],
      },
    ],
    fields: [],
    bindings: [],
    fonts: [],
    metadata: { createdAt: date, updatedAt: date },
  };
  const vcg = await pack({
    scene,
    manifestExtras: {
      id: scene.id,
      name: scene.name,
      fontDeps: [],
      assetIndex: [],
      authoring: { designerVersion: '1.0.0', createdAt: date, exportedAt: date },
      compatibility: { minRuntimeVersion: '0.0.0', minCasparCGVersion: '2.3.0' },
    },
    indexHtml: buildVcgIndexHtml(scene, [], [], false),
    cgJs,
    cgCss,
  });
  const layer = await app.importVcg('source-pictures.vcg', vcg, 59);
  const { html } = await new ExporterSingleFile({
    cgJsIife,
    cgCss,
    fontsCss: '',
    assets: { get: () => Promise.resolve(null), bytes: () => Promise.resolve(null) },
  }).produce(scene);
  await stubRetainedPage(page, html);
  await app.selectLayerRow(layer);
  await app.setTemplateDefault('guest-1', 'Studio 1');
  await app.setTemplateDefault('guest-2', 'Studio 2');
  await page.evaluate(() => {
    const jpeg = (color: string): string => {
      const canvas = document.createElement('canvas');
      canvas.width = 160;
      canvas.height = 90;
      const context = canvas.getContext('2d')!;
      context.fillStyle = color;
      context.fillRect(0, 0, canvas.width, canvas.height);
      return canvas.toDataURL('image/jpeg').split(',')[1]!;
    };
    const green = jpeg('#00FF00');
    const blue = jpeg('#0000FF');
    const state = {
      lost: false,
      requests: [] as { channel: number; viewId: string; sourceIds: string[] }[],
    };
    Object.assign(window, { pvwSourceTest: state });
    Object.assign(window.cg, {
      sourcePreviews: {
        pvw: async (request: (typeof state.requests)[number]) => {
          state.requests.push(request);
          return {
            frames: request.sourceIds.map((sourceId) => {
              const studioOne = sourceId.endsWith('studio-1');
              if (studioOne && state.lost) return { sourceId, signal: 'absent' };
              return {
                sourceId,
                signal: 'present',
                jpegBase64: studioOne ? green : blue,
                width: 160,
                height: 90,
              };
            }),
          };
        },
      },
    });
  });
  await rehearseRow(page, layer);
  await pvwTransport(page, 'PLAY').click();
  const frame = page.frameLocator('iframe[data-rehearsal-frame]');
  const plate = (id: string) => frame.locator(`[data-cg-live-source="${id}"]`);
  const sourcePicture = (id: string) => plate(id).locator('[data-cg-pvw-picture-part] img');
  await expect(sourcePicture('guest-1')).toHaveJSProperty('naturalWidth', 160);
  await expect(sourcePicture('guest-2')).toHaveJSProperty('naturalWidth', 160);
  const maskedLabel = marker(page, 'guest-1').locator('[data-live-plate-label]');
  await expect(maskedLabel).toBeVisible();
  const a = await plate('guest-1').boundingBox();
  const b = await plate('guest-2').boundingBox();
  const label = await maskedLabel.boundingBox();
  if (a === null || b === null || label === null)
    throw new Error('Live plates or label are missing');
  // The identifier sits in the visible half of the mask. Sample the source below it.
  const greenY = a.y + a.height * 0.88;
  expect(greenY).toBeGreaterThan(label.y + label.height);
  const colors = await page.evaluate(
    async ({ screenshot, points }) => {
      const image = new Image();
      image.src = `data:image/png;base64,${screenshot}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(image, 0, 0);
      return points.map(([x, y]) => Array.from(ctx.getImageData(x!, y!, 1, 1).data));
    },
    {
      screenshot: (await page.screenshot({ scale: 'css' })).toString('base64'),
      points: [
        [a.x + a.width * 0.1, greenY],
        [a.x + a.width * 0.18, a.y + a.height * 0.2],
        [a.x + a.width * 0.7, a.y + a.height * 0.65],
        [b.x + b.width * 0.1, b.y + b.height * 0.65],
      ],
    },
  );
  expect(colors[0]?.[1]).toBeGreaterThan(240);
  expect(colors[0]?.[0]).toBeLessThan(20);
  expect(colors[1]?.slice(0, 3)).toEqual([255, 255, 0]);
  expect(colors[2]?.[1]).toBeLessThan(160);
  expect(colors[3]?.[2]).toBeGreaterThan(240);
  expect(colors[3]?.[1]).toBeLessThan(20);
  await page.evaluate(() => {
    (window as unknown as { pvwSourceTest: { lost: boolean } }).pvwSourceTest.lost = true;
  });
  await expect(sourcePicture('guest-1')).toHaveCount(0);
  await expect(marker(page, 'guest-1').getByText('No signal')).toBeVisible();
  await expect(sourcePicture('guest-2')).toHaveJSProperty('naturalWidth', 160);
  await app.setTemplateDefault('guest-1', 'Studio 2');
  await expect(plate('guest-1').locator('[data-cg-pvw-picture-part]')).toHaveAttribute(
    'data-source-id',
    /studio-2$/,
  );
  await expect(sourcePicture('guest-1')).toHaveJSProperty('naturalWidth', 160);
  // Both plates keep their own picture node while sharing the one fetched Studio 2 snapshot.
  await expect(sourcePicture('guest-2')).toHaveJSProperty('naturalWidth', 160);
  await expect(sourcePicture('guest-1')).toHaveAttribute(
    'src',
    (await sourcePicture('guest-2').getAttribute('src')) ?? '',
  );
  await pvwTransport(page, 'STOP').click();
  await expect
    .poll(() =>
      page.evaluate(() => {
        const { requests } = (
          window as unknown as {
            pvwSourceTest: {
              requests: { channel: number; viewId: string; sourceIds: string[] }[];
            };
          }
        ).pvwSourceTest;
        return (
          requests[0]?.sourceIds.length === 2 &&
          requests.at(-1)?.sourceIds.length === 0 &&
          requests.some((r) => r.sourceIds.length === 1 && r.sourceIds[0]?.endsWith('studio-2')) &&
          requests.every(
            (r) => r.channel === requests[0]?.channel && r.viewId === requests[0]?.viewId,
          )
        );
      }),
    )
    .toBe(true);
});

test('the two plate states are told apart WITHOUT reading the label', async ({ app }) => {
  const page = app.page;
  await page.setViewportSize({ width: 1600, height: 900 });

  await registerTwoBox(page);
  await stubRetainedPage(page);
  const layer = await app.loadTemplate(TWO_BOX);
  await rehearseRow(page, layer);
  await pvwTransport(page, 'PLAY').click();

  // With nothing bound, BOTH plates are the unassigned state — and they say so.
  await expect(page.locator('[data-live-plate-state="unassigned"]')).toHaveCount(2);
  await expect(marker(page, 'guest-1')).toContainText('no source assigned');
  /*
    Every marker declares itself, in both states: an operator must never be able to believe
    PVW is showing the real picture.

    🔴 SUPERSEDED IN FORM BY `CONSOLE-LOOK-06` DELTA D6, not in substance. This used to read
    `toContainText('PLACEHOLDER')` on the marker itself. These two plates render 97 px and
    73 px wide against a label that is a fixed 156.8 px, so the words were being CLIPPED to a
    fragment — and the owner's ruling names the fallback: they move to the stamp's own line,
    permanent and still on canvas. So the claim is asserted where it now holds, and the
    marker keeps the half that always fits: its accessible name.
  */
  await expect(page.locator('[data-live-source-note]')).toHaveText('LIVE SOURCES NOT RENDERED');
  await expect(marker(page, 'guest-1')).toHaveAttribute('aria-label', /preview placeholder/i);

  // BIND one plate to a Playout input through the Inspector. (`PLAYOUT-SOURCES-01` — the inputs
  // are the seeded Playout's; nothing in the console defines one any more.)
  await app.selectLayerRow(layer);

  /*
    🔴 **UNASSIGNED IS UNASSIGNED, AND PVW SAYS SO.** A take of this plate would be REFUSED
    (`live-source-unassigned`); showing it as bound would tell the operator the take will work
    at the exact moment it will not — the failure PVW is their last chance to catch.

    ⚠ **THE `STAGED` HALF OF THIS CASE IS GONE, and that is a behaviour change rather than a
    weaker test.** It used to assert that an edit STAGED in the Inspector did not show here,
    because the assignment only landed on the row's UPDATE. `SOURCE-DEFAULTS-20` gave the
    defaults their own dialog with its own commit, so there is no staged-but-unwritten state
    left to assert — the dialog's `Save` IS the assignment, and its `Cancel` writes nothing
    (asserted in `live-source-sources.spec.ts`). What survives is the claim that matters to
    this surface: unassigned reads as unassigned, assigned names its source.
  */
  await expect(marker(page, 'guest-1')).toContainText('no source assigned');
  await expect(marker(page, 'guest-1')).toHaveAttribute('data-live-plate-state', 'unassigned');

  await app.setTemplateDefault('guest-1', 'Studio 1');

  // Assigned: the plate flips state and names the Playout input's NAME — the join
  // no exported page can make, because it carries a plate identifier and nothing
  // else.
  await expect(marker(page, 'guest-1')).toHaveAttribute('data-live-plate-state', 'assigned');
  await expect(marker(page, 'guest-1')).toContainText('Studio 1');
  await expect(marker(page, 'guest-2')).toHaveAttribute('data-live-plate-state', 'unassigned');

  // ── THE ACROSS-THE-ROOM DIFFERENCE, asserted on COMPUTED STYLE ───────────
  // The requirement is that the states are separable before a word is read, so
  // the assertion is about what is painted, not about what is written. A test
  // that only compared the text would pass against two identical-looking boxes.
  const borders = await Promise.all(
    ['guest-1', 'guest-2'].map((id) =>
      marker(page, id).evaluate((el) => getComputedStyle(el).borderTopColor),
    ),
  );
  expect(borders[0]).not.toBe(borders[1]);
});

/** R-106 — the template and its Runtime-owned marker share one local lifecycle. */
test('the marker is hidden before Play, survives Next, and hides with Stop', async ({ app }) => {
  const page = app.page;
  await page.setViewportSize({ width: 1600, height: 900 });

  await registerTwoBox(page);
  await stubRetainedPage(page);
  const layer = await app.loadTemplate(TWO_BOX);
  await rehearseRow(page, layer);

  const stage = page.frameLocator('iframe[data-rehearsal-frame]').locator('.cg-stage');
  const painted = page.frameLocator('iframe[data-rehearsal-frame]').locator('[data-painted]');

  // ── BEFORE PLAY ──────────────────────────────────────────────────────────
  await expect(painted).toBeHidden();
  await expect(marker(page, 'guest-1')).toHaveCount(0);

  // ── DURING PLAY ──────────────────────────────────────────────────────────
  // Scoped to the PVW REGION: every stack row carries a PLAY of its own, and
  // those drive AIR. The transport under test is the rehearsal's, which runs the
  // lifecycle locally and sends nothing to CasparCG.
  await pvwTransport(page, 'PLAY').click();
  await expect(painted).toBeVisible();
  await expect(marker(page, 'guest-1')).toBeVisible();
  await expect(marker(page, 'guest-1')).toContainText('no source assigned');
  await expect(marker(page, 'guest-1')).toHaveAttribute('data-live-plate-state', 'unassigned');

  // NEXT advances the page but is not a visibility transition.
  await pvwTransport(page, 'NEXT').click();
  await expect(painted).toBeVisible();
  await expect(marker(page, 'guest-1')).toBeVisible();

  // ── AFTER STOP ───────────────────────────────────────────────────────────
  await pvwTransport(page, 'STOP').click();
  await expect(painted).toBeHidden();
  await expect(marker(page, 'guest-1')).toHaveCount(0);
  // The stage element itself is never removed by any of this — the frame is the
  // page's, and nothing here reaches into it.
  await expect(stage).toHaveCount(1);
});

/**
 * 🔴 `CONSOLE-LOOK-06` DELTA D6 — `R-022`'s TWO CAVEATS ARE TWO PERMANENT MARKS ON CANVAS.
 *
 * The owner's ruling after `CONSOLE-LOOK-06`'s report, which had recorded `R-022` as PARTLY
 * MET with both caveats riding a `title`: "a hover is not where they live. Put each caveat at
 * the thing it describes, permanently."
 *
 *   1. The local stage's accessible description names the limits of the preview.
 *   2. The region's own chip identifies the live-source placeholder,
 *      which has been on canvas since `add-multibox-audio`: `LIVE SOURCE · PLACEHOLDER`,
 *      uppercase, tracked, muted, unmistakably chrome. The stamp cannot say this one, because
 *      the stamp describes the whole picture and this is about one region inside it.
 *
 * What D6 ADDED is the accessible half: the long sentence on the region, so the visible label
 * is the short form and the accessible name is the long one — both, not either.
 *
 * ⭐ The reason a hover was refused is `R-028`'s: a hover serves the moment the console IS
 * helping, and deciding whether to trust the PVW picture is exactly the moment it is not.
 */
test('D6 — each live-source region states the caveat permanently, on canvas AND in its accessible name', async ({
  app,
}) => {
  const page = app.page;
  await page.setViewportSize({ width: 1600, height: 900 });
  await registerTwoBox(page);
  await stubRetainedPage(page);
  const layer = await app.loadTemplate(TWO_BOX);
  await rehearseRow(page, layer);
  await pvwTransport(page, 'PLAY').click();

  const regions = page.locator('[data-live-plate]');
  await expect(regions.first()).toBeVisible();
  const count = await regions.count();
  expect(count).toBeGreaterThan(0);

  /*
    🔴 THE ACCESSIBLE HALF IS UNCONDITIONAL — every region, at every size, carries the full
    sentence. This is the half D6 added, and it is the half that must never degrade.
  */
  for (let i = 0; i < count; i += 1) {
    const label = (await regions.nth(i).getAttribute('aria-label')) ?? '';
    expect(label, 'the region says it is a placeholder').toMatch(/preview placeholder/i);
    expect(label, 'the region directs the operator to the live output').toMatch(
      /server output for live video/i,
    );
  }

  /*
    🔴 AND THE VISIBLE HALF IS ALWAYS SOMEWHERE ON CANVAS — on the region when it fits, on the
    stamp when it does not, and NEVER on a hover. That is the whole invariant, so it is what
    is asserted, per region, rather than "the label is present" (which the two-box seed would
    fail honestly) or "the label is absent" (which would pass on a broken large region).

    Measured on this seed at 1600 × 900: its two plates render 97.2 px and 72.9 px wide
    against a label that is a fixed 156.8 px, so BOTH degrade here and the stamp says so.
  */
  const note = page.locator('[data-live-source-note]');
  let degraded = 0;
  for (let i = 0; i < count; i += 1) {
    const region = regions.nth(i);
    const box = await region.boundingBox();
    expect(box).not.toBeNull();
    const caveat = region.locator('[data-live-plate-caveat]');
    if ((await caveat.count()) === 1) {
      // It fits: the words are on the region, inside its own box, so a reader can tell WHICH
      // rect is a placeholder when there are several.
      await expect(caveat).toContainText('LIVE SOURCE · PLACEHOLDER');
      const c = await caveat.boundingBox();
      expect(c).not.toBeNull();
      expect(
        c!.width,
        'a rendered caveat that does not fit is a clipped caveat',
      ).toBeLessThanOrEqual(box!.width + 1);
    } else {
      degraded += 1;
    }
  }

  if (degraded > 0) {
    // The ONE allowed fallback: the stamp's own line. Permanent, on canvas, never a title.
    await expect(note).toHaveText('LIVE SOURCES NOT RENDERED');
  } else {
    await expect(note).toHaveCount(0);
  }
  // …and it is never a hover in either branch: there is no disclosure control to press.
  await expect(page.getByRole('button', { name: /rehearsal does not prove/i })).toHaveCount(0);

  await expect(page.getByText('ILLUSTRATIVE COMPOSITE · LOCAL', { exact: false })).toHaveCount(0);
});
