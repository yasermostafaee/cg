import type { Locator, Page } from '@playwright/test';
import { execFile } from 'node:child_process';
import { mkdir, readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { promisify } from 'node:util';
import { FRAME_A, FRAME_B } from '../../../../tools/caspar-bridge/tests/support/fake-pgm-feed.js';
import { CONTROL_LIVE_LAYOUT_DEFAULT_EFFECTS } from '@cg/shared-schema';
import { openNewLiveLayout } from './fixtures/live-layout-editor.js';
import { E2E_PLAYOUT, expect, test } from './fixtures/runtime.js';

/**
 * 🔴 `PLAYOUT-SOURCES-01` §2.A / §4 — **THE SOURCE PICKER, IN A REAL ENGINE.**
 *
 * `sourcePicker.dom.test.ts` pins the picker's rules in jsdom: what is listed, what is disabled and
 * why, the keyboard, a choice returned once. It cannot answer what this file is for, because jsdom
 * has no layout (golden rule 12c) and its virtualised list therefore scrolls nothing:
 *
 *   1. a large source library shows larger pictures inside the viewport, and its keyboard
 *      interaction stays in the top dialog until it closes;
 *   2. the Media list, scrolled for real, PAGES through the whole library — every item once, never
 *      audio — while the Playout does the searching (Persian normalisation included);
 *   3. inputs and media NEVER MEET, and no address reaches the page;
 *   4. the owner's take: one plate on an input, one on a media item — it plays, and Plate inputs
 *      name both with their own icons.
 *
 * Against the offline MockRuntime seeded with the fake Playout's list (`E2E_PLAYOUT`), whose
 * catalogue the bridge's own builder makes. Windows runs are NON-authoritative (golden rule 12a).
 */

test.use({ playoutSources: E2E_PLAYOUT });

test('closed media bindings request no pictures and the modal still shows their decoded poster', async ({
  app,
}, testInfo) => {
  const page = app.page;
  await page.evaluate(
    (dataUrl) => {
      const capabilities = window.cg.auth.capabilities();
      if (capabilities === null) throw new Error('Expected station capabilities');
      window.cg.auth.capabilities = () => ({ ...capabilities, sourcePresence: true });
      window.cg.link.status = () => 'live';
      window.cg.pgmReturn.topology = async (channel) => ({
        channel,
        active: 'A',
        members: [
          { engine: 'A', name: 'A', physicalChannel: channel, resourceKey: 'fixture-a' },
          { engine: 'B', name: 'B', physicalChannel: channel, resourceKey: 'fixture-b' },
        ],
      });
      window.cg.sources.presence = async ({ sourceIds }) => ({
        engines: ['A', 'B'],
        sources: Object.fromEntries(sourceIds.map((id) => [id, { A: 'present', B: 'present' }])),
      });
      const state = { reads: [] as string[], streams: 0, receivers: 0 };
      Object.assign(window, { compactMediaProof: state });
      window.cg.sources.mediaThumbnail = async ({ id }) => {
        state.reads.push(id);
        return { ok: true, dataUrl, engine: 'B' };
      };
      window.cg.sourcePreviews.mediaOpen = async () => {
        state.streams++;
        return { state: 'unsupported' };
      };
      const start = window.cg.livePreview.start;
      window.cg.livePreview.start = (request) => {
        state.receivers++;
        return start(request);
      };
    },
    `data:image/jpeg;base64,${FRAME_A.toString('base64')}`,
  );
  const defaults = await openDefaults(app);
  const field = defaults.locator('[data-defaults-select="l-1"]');
  await app.chooseSource(field, { media: 'Clip 001', search: 'Clip 001' });
  const checkField = async (binding: Locator): Promise<void> => {
    await expect(binding).toContainText('Clip 001');
    await expect(binding.locator('img, video, [data-source-audio-meter]')).toHaveCount(0);
    await expect(binding.locator('[data-source-presence-state="present"]')).toHaveCount(2);
  };
  await checkField(field);
  await defaults.locator('[data-defaults-save]').click();
  const inherited = app.inspector.locator('[data-look-binding="two:l-1"]');
  await expect(inherited).toContainText('Default');
  await checkField(inherited);
  await page.screenshot({ path: testInfo.outputPath('collapsed-media-binding.png') });
  const readProof = () =>
    page.evaluate(
      () =>
        (
          window as unknown as {
            compactMediaProof: { reads: string[]; streams: number; receivers: number };
          }
        ).compactMediaProof,
    );
  const before = (await readProof()).reads.filter((id) => id === 'md-m-clip-001').length;
  for (let i = 0; i < 2; i++) {
    await inherited.click();
    await expect(picker(page).locator('[data-picker-tab="media"]')).toBeVisible();
    const choice = picker(page).locator('[data-picker-choice=""]');
    await expect(choice.locator('img')).toBeVisible();
    await expect(choice.locator('[data-source-preview-provider]')).toHaveAttribute(
      'data-source-presence-server',
      'B',
    );
    await picker(page).getByRole('button', { name: 'Cancel', exact: true }).click();
    await checkField(inherited);
    await expect(inherited.locator('[data-source-preview-provider]')).toHaveAttribute(
      'data-source-presence-server',
      'B',
    );
    await expect(inherited.locator('[data-source-preview-provider]')).toHaveAttribute(
      'title',
      'Server B: available. Last picture from server B. Active PGM server: A',
    );
    await expect(inherited).toHaveAccessibleDescription(
      'Server A: available. Server B: available. Last picture from server B. Active PGM server: A',
    );
  }
  const proof = await readProof();
  expect(proof.reads.filter((id) => id === 'md-m-clip-001')).toHaveLength(before + 1);
  expect(proof.streams).toBe(0);
  expect(proof.receivers).toBe(0);
});

test('source availability and decoded poster providers follow A/B changes without reopening', async ({
  app,
}) => {
  const page = app.page;
  const defaults = await openDefaults(app);
  await page.evaluate(
    (dataUrl) => {
      const caps = window.cg.auth.capabilities();
      if (caps === null) throw new Error('Expected station capabilities');
      window.cg.auth.capabilities = () => ({ ...caps, sourcePresence: true });
      window.cg.link.status = () => 'live';
      const state = { active: 'A' as 'A' | 'B', reads: [] as string[] };
      Object.assign(window, { posterRouteTest: state });
      window.cg.pgmReturn.topology = async (channel) => ({
        active: state.active,
        channel,
        members: [
          { engine: 'A', name: 'A', physicalChannel: channel, resourceKey: 'fixture-a' },
          { engine: 'B', name: 'B', physicalChannel: channel, resourceKey: 'fixture-b' },
        ],
      });
      window.cg.sources.presence = async ({ sourceIds }) => ({
        engines: ['A', 'B'],
        sources: Object.fromEntries(
          sourceIds.map((id) => [
            id,
            {
              A: 'present',
              B: state.active === 'B' && id === 'md-m-clip-001' ? 'present' : 'missing',
            },
          ]),
        ),
      });
      window.cg.sources.mediaThumbnail = async ({ id }) => {
        const engine = id === 'md-m-clip-001' ? state.active : 'A';
        state.reads.push(`${id}:${engine}`);
        return { ok: true, dataUrl, engine };
      };
    },
    `data:image/jpeg;base64,${FRAME_A.toString('base64')}`,
  );
  await app.chooseSource(defaults.locator('[data-defaults-select="l-1"]'), {
    media: 'Clip 001',
    search: 'Clip 001',
  });
  await defaults.locator('[data-defaults-save]').click();
  const inherited = app.inspector.locator('[data-look-binding="two:l-1"]');
  const provider = (surface: Locator, server: 'A' | 'B'): Promise<void> =>
    expect(surface.locator('[data-source-preview-provider]')).toHaveAttribute(
      'data-source-presence-server',
      server,
    );
  const changeRole = (active: 'A' | 'B') =>
    page.evaluate((engine) => {
      (window as unknown as { posterRouteTest: { active: 'A' | 'B' } }).posterRouteTest.active =
        engine;
    }, active);

  const backupBadge = inherited.locator('[data-source-presence-server="B"]');
  await expect(backupBadge).toHaveAttribute('data-source-presence-state', 'missing');
  await inherited.click();
  const dialog = picker(page);
  await expect(dialog).toBeVisible();
  const fallback = dialog.locator('[data-picker-media="md-m-clip-002"]');
  const firstMedia = dialog.locator('[data-picker-media="md-m-clip-001"]');
  const defaultBar = dialog.locator('[data-picker-choice=""]');
  await provider(defaultBar, 'A');
  await provider(firstMedia, 'A');

  await changeRole('B');
  await provider(firstMedia, 'B');
  await expect(firstMedia.locator('[data-source-presence-server="B"]')).toHaveAttribute(
    'data-source-presence-state',
    'present',
  );
  await provider(defaultBar, 'B');
  await provider(fallback, 'A');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(backupBadge).toHaveAttribute('data-source-presence-state', 'present');
  await provider(inherited, 'B');

  await changeRole('A');
  await expect(backupBadge).toHaveAttribute('data-source-presence-state', 'missing');
  await expect(inherited.locator('[data-source-preview-provider]')).toHaveCount(0);
});

test('a received B picture emphasizes its existing B badge while A remains unavailable', async ({
  app,
}) => {
  const page = app.page;
  const defaults = await openDefaults(app);
  await page.evaluate((jpegBase64) => {
    const capabilities = window.cg.auth.capabilities();
    if (capabilities === null) throw new Error('Expected station capabilities');
    window.cg.auth.capabilities = () => ({ ...capabilities, sourcePresence: true });
    window.cg.link.status = () => 'live';
    window.cg.sources.presence = async ({ sourceIds }) => ({
      engines: ['A', 'B'],
      sources: Object.fromEntries(sourceIds.map((id) => [id, { A: 'missing', B: 'present' }])),
    });
    window.cg.sourcePreviews.thumbnails = async ({ sourceIds }) => ({
      frames: sourceIds.map((sourceId) => ({
        sourceId,
        engine: 'B',
        signal: 'present',
        jpegBase64,
        width: 64,
        height: 64,
      })),
    });
  }, FRAME_B.toString('base64'));
  await defaults.locator('[data-defaults-select="l-1"]').click();
  const row = picker(page).locator('.cg-vlist-action-row', {
    has: page.locator('[data-picker-input="in-studio-1"]'),
  });
  await expect(row.locator('img')).toBeVisible();
  const a = row.locator('[data-source-presence-server="A"]');
  const b = row.locator('[data-source-presence-server="B"]');
  await expect(a).toHaveAttribute('data-source-presence-state', 'missing');
  await expect(a).not.toHaveAttribute('data-source-preview-provider', '');
  await expect(a).toHaveCSS('border-top-color', 'rgba(0, 0, 0, 0)');
  await expect(b).toHaveAttribute('data-source-preview-provider', '');
  await expect(b).toHaveAttribute('title', 'Server B: available. Preview from server B');
  expect(await b.evaluate((element) => getComputedStyle(element).borderTopColor)).toBe(
    await b.evaluate((element) => getComputedStyle(element).color),
  );
  expect(
    await row.locator('img').evaluate((image) => (image as HTMLImageElement).naturalWidth),
  ).toBe(64);
  await row.locator('[data-picker-input="in-studio-1"]').click();
  await picker(page).getByRole('button', { name: 'Select', exact: true }).click();
  await defaults.locator('[data-defaults-save]').click();
  const inherited = app.inspector.locator('[data-look-binding="two:l-1"]');
  await expect(inherited.locator('img, video')).toHaveCount(0);
  await expect(inherited.locator('[data-source-audio-meter]')).toBeVisible();
  await expect(inherited.locator('[data-source-presence-server="A"]')).toHaveAttribute(
    'data-source-presence-state',
    'missing',
  );
  await expect(inherited.locator('[data-source-presence-server="B"]')).toHaveAttribute(
    'data-source-presence-state',
    'present',
  );
  await inherited.click();
  const reopened = picker(page).locator('.cg-vlist-action-row', {
    has: page.locator('[data-picker-input="in-studio-1"]'),
  });
  await expect(reopened.locator('[data-source-presence-server="B"]')).toHaveAttribute(
    'data-source-preview-provider',
    '',
  );
  await expect(reopened.locator('[data-source-preview-provider]')).toHaveCount(1);
  await picker(page).getByRole('button', { name: 'Cancel', exact: true }).click();
  const lastProvider = inherited.locator('[data-source-preview-provider]');
  await expect(lastProvider).toHaveCount(1);
  await expect(lastProvider).toHaveAttribute('data-source-presence-server', 'B');
  await expect(lastProvider).toHaveAttribute('title', /Last picture from server B/);
  await expect(inherited.locator('img, video')).toHaveCount(0);
});

test('only the decoded picture provider is outlined through an identical-image A/B handoff', async ({
  app,
}) => {
  const page = app.page;
  const defaults = await openDefaults(app);
  await page.evaluate(() => {
    const capabilities = window.cg.auth.capabilities();
    if (capabilities === null) throw new Error('Expected station capabilities');
    window.cg.auth.capabilities = () => ({ ...capabilities, sourcePresence: true });
    window.cg.link.status = () => 'live';
    window.cg.sources.presence = async ({ sourceIds }) => ({
      engines: ['A', 'B'],
      sources: Object.fromEntries(
        sourceIds.map((id) => [
          id,
          id === 'in-studio-2' ? { A: 'unknown', B: 'unknown' } : { A: 'present', B: 'present' },
        ]),
      ),
    });
    window.cg.sourcePreviews.thumbnails = async () => ({ frames: [] });
  });
  await defaults.locator('[data-defaults-select="l-1"]').click();
  const row = picker(page).locator('.cg-vlist-action-row', {
    has: page.locator('[data-picker-input="in-studio-1"]'),
  });
  const a = row.locator('[data-source-presence-server="A"]');
  const b = row.locator('[data-source-presence-server="B"]');
  for (const badge of [a, b]) {
    await expect(badge).toHaveAttribute('data-source-presence-state', 'present');
    await expect(badge).not.toHaveAttribute('data-source-preview-provider', '');
    await expect(badge).toHaveCSS('border-top-color', 'rgba(0, 0, 0, 0)');
  }
  const unknown = picker(page)
    .locator('.cg-vlist-action-row', {
      has: page.locator('[data-picker-input="in-studio-2"]'),
    })
    .locator('[data-source-presence-server]');
  await expect(unknown).toHaveCount(2);
  for (const badge of await unknown.all()) {
    await expect(badge).toHaveAttribute('data-source-presence-state', 'unknown');
    await expect(badge).toHaveCSS('border-top-color', 'rgba(0, 0, 0, 0)');
  }
  const initial = await a.evaluate((element) => {
    const style = getComputedStyle(element);
    const { width, height } = element.getBoundingClientRect();
    return { color: style.color, width, height };
  });
  for (const engine of ['A', 'B', 'A'] as const) {
    await page.evaluate(
      ({ engine, jpegBase64 }) => {
        window.cg.sourcePreviews.thumbnails = async ({ sourceIds }) => ({
          frames: sourceIds.map((sourceId) => ({
            sourceId,
            engine,
            signal: 'present',
            jpegBase64,
            width: 64,
            height: 64,
          })),
        });
      },
      { engine, jpegBase64: FRAME_B.toString('base64') },
    );
    const provider = engine === 'A' ? a : b;
    const other = engine === 'A' ? b : a;
    await expect(provider).toHaveAttribute('data-source-preview-provider', '');
    await expect(other).not.toHaveAttribute('data-source-preview-provider', '');
    await expect(provider).toHaveCSS('border-top-color', initial.color);
    await expect(other).toHaveCSS('border-top-color', 'rgba(0, 0, 0, 0)');
    for (const badge of [a, b]) {
      await expect(badge).toHaveCSS('color', initial.color);
      expect(
        await badge.evaluate((element) => {
          const { width, height } = element.getBoundingClientRect();
          return { width, height };
        }),
      ).toEqual({ width: initial.width, height: initial.height });
    }
    expect(
      await row.locator('img').evaluate((image) => (image as HTMLImageElement).naturalWidth),
    ).toBe(64);
  }
  await page.evaluate(() => {
    window.cg.sourcePreviews.thumbnails = async ({ sourceIds }) => ({
      frames: sourceIds.map((sourceId) => ({ sourceId, signal: 'absent' })),
    });
  });
  for (const badge of [a, b]) {
    await expect(badge).not.toHaveAttribute('data-source-preview-provider', '');
    await expect(badge).toHaveCSS('border-top-color', 'rgba(0, 0, 0, 0)');
    await expect(badge).toHaveCSS('color', initial.color);
  }
  await picker(page).getByRole('button', { name: 'Cancel', exact: true }).click();
});

const TPL = 'tpl-e2e-picker';

/** Two plates, one look placing both — the shape Plate inputs exists for. */
async function registerTemplate(page: Page, authored = false): Promise<void> {
  await page.evaluate(
    async ({ templateId, effects }) => {
      const w = window as unknown as {
        cg: {
          templates: { import: (req: { template: unknown; html: string }) => Promise<unknown> };
        };
      };
      const left = { x: 0, y: 0, width: 960, height: 540 };
      const right = { x: 960, y: 0, width: 960, height: 540 };
      await w.cg.templates.import({
        template: {
          templateId,
          name: 'picker',
          sourceFileName: 'picker.vcg',
          templateType: 'lower-third',
          fields: [],
          ...(effects === undefined
            ? {}
            : {
                controlLiveLayout: {
                  id: templateId,
                  name: 'Picker fixture',
                  resolution: { width: 1920, height: 1080 },
                  frameRate: 25,
                  frames: [{ id: 'l-1', sourceId: 'in-studio-2' }, { id: 'l-2' }],
                  presets: [
                    {
                      id: 'two',
                      name: '2-box',
                      frameIds: ['l-1', 'l-2'],
                      arrangement: 'side-by-side',
                      horizontalGap: 0,
                      verticalGap: 0,
                      reverse: false,
                      hiddenTitles: [],
                      hiddenFocusTitles: [],
                    },
                  ],
                  defaultPresetId: 'two',
                  background: { kind: 'none' },
                  effects,
                },
              }),
          liveSources: {
            resolution: { width: 1920, height: 1080 },
            defaultPosition: { anchor: 'center', offset: { x: 0, y: 0 } },
            sources: [
              { elementId: 'el-1', sourceId: 'l-1', rect: left, dynamic: false },
              { elementId: 'el-2', sourceId: 'l-2', rect: right, dynamic: false },
            ],
            looks: [
              {
                id: 'two',
                name: '2-box',
                entered: { mode: 'cut' },
                rects: { 'l-1': left, 'l-2': right },
              },
            ],
            defaultLookId: 'two',
          },
        },
        html: '<!doctype html><html><body>picker</body></html>',
      });
    },
    { templateId: TPL, effects: authored ? CONTROL_LIVE_LAYOUT_DEFAULT_EFFECTS : undefined },
  );
}

/** Load the template onto a row, select it, and open its source defaults. */
async function openDefaults(
  app: {
    page: Page;
    inspector: Locator;
    loadTemplate: (id: string) => Promise<number>;
    selectLayerRow: (layer: number) => Promise<void>;
  },
  authored = false,
): Promise<Locator> {
  await registerTemplate(app.page, authored);
  const row = await app.loadTemplate(TPL);
  await app.selectLayerRow(row);
  await app.inspector.locator('[data-open-template-defaults]').click();
  const dialog = app.page.getByRole('dialog', { name: 'Source defaults' });
  await expect(dialog).toBeVisible();
  return dialog;
}

const picker = (page: Page): Locator => page.getByRole('dialog', { name: 'Choose a source' });

test('centers the source picker header and anchors both lists’ A/B indicators beside pictures', async ({
  app,
}) => {
  const { page } = app;
  await page.setViewportSize({ width: 1400, height: 960 });
  const englishDefaults = await openDefaults(app);
  await page.evaluate(() => {
    const capabilities = window.cg.auth.capabilities();
    if (capabilities === null) throw new Error('Expected station capabilities');
    window.cg.auth.capabilities = () => ({ ...capabilities, sourcePresence: true });
    window.cg.link.status = () => 'live';
    window.cg.sources.presence = async ({ sourceIds }) => ({
      engines: ['A', 'B'],
      sources: Object.fromEntries(
        sourceIds.map((sourceId) => [sourceId, { A: 'present', B: 'missing' }]),
      ),
    });
  });

  async function checkPictures(rows: Locator, thumbnail: string, rtl: boolean): Promise<void> {
    const positions: number[] = [];
    for (const row of [rows.nth(0), rows.nth(1), rows.nth(2)]) {
      await expect(row.locator('[data-source-presence-server="A"]')).toBeVisible();
      const geometry = await row.evaluate((element, selector) => {
        const rect = (query: string): DOMRect => {
          const node = element.querySelector(query);
          if (node === null) throw new Error('Missing row component ' + query);
          return node.getBoundingClientRect();
        };
        const picture = rect(selector);
        const badges = rect('[data-source-presence]');
        return {
          pictureLeft: picture.left,
          pictureRight: picture.right,
          badgeLeft: badges.left,
          badgeRight: badges.right,
          verticalOffset: Math.abs((picture.top + picture.bottom - badges.top - badges.bottom) / 2),
          a: rect('[data-source-presence-server="A"]').left,
          b: rect('[data-source-presence-server="B"]').left,
        };
      }, thumbnail);
      const gap = rtl
        ? geometry.badgeLeft - geometry.pictureRight
        : geometry.pictureLeft - geometry.badgeRight;
      expect(gap).toBeGreaterThanOrEqual(0);
      expect(gap).toBeLessThanOrEqual(12);
      expect(geometry.verticalOffset).toBeLessThan(1);
      expect(geometry.a).toBeLessThan(geometry.b);
      positions.push(geometry.badgeLeft);
    }
    expect(Math.max(...positions) - Math.min(...positions)).toBeLessThan(1);
  }

  async function checkPicker(defaults: Locator, locale: 'en' | 'fa' | 'ar'): Promise<void> {
    const rtl = locale !== 'en';
    const copy = {
      en: {
        title: 'Choose a source',
        list: 'Switch to list view',
        media: /^Media/,
        cancel: 'Cancel',
      },
      fa: { title: 'انتخاب منبع', list: 'تغییر به نمای فهرست', media: /^رسانه/, cancel: 'انصراف' },
      ar: {
        title: 'اختر مصدرًا',
        list: 'التبديل إلى عرض القائمة',
        media: /^الوسائط/,
        cancel: 'إلغاء',
      },
    }[locale];
    await defaults.locator('[data-defaults-select="l-2"]').click();
    const dialog = page.getByRole('dialog', {
      name: copy.title,
      exact: true,
    });
    await expect(dialog).toBeVisible();
    const offsets = await dialog.evaluate((element) => {
      const box = element.getBoundingClientRect();
      const midpoint = (box.left + box.right) / 2;
      return ['[data-modal-head] h2', '[data-modal-subtitle]'].map((query) => {
        const node = element.querySelector(query);
        if (node === null) throw new Error('Missing picker heading ' + query);
        const range = document.createRange();
        range.selectNodeContents(node);
        const text = range.getBoundingClientRect();
        return Math.abs((text.left + text.right) / 2 - midpoint);
      });
    });
    for (const offset of offsets) expect(offset).toBeLessThan(1);
    const inputs = dialog.locator('[data-picker-tab="inputs"]');
    await inputs.getByRole('button', { name: copy.list, exact: true }).click();
    await checkPictures(inputs.locator('.cg-vlist-action-row'), '[data-input-thumbnail]', rtl);

    await dialog.getByRole('tab', { name: copy.media }).click();
    const media = dialog.locator('[data-picker-tab="media"]');
    const search = media.locator('[data-picker-search]');
    await expect(search).toHaveValue('');
    await expect(search).toHaveCSS('direction', rtl ? 'rtl' : 'ltr');
    const tile = media.locator('[data-picker-media]').first();
    const tilePresence = tile.locator('[data-source-presence]');
    await expect(tilePresence).toBeVisible();
    const captionOffset = await tilePresence.evaluate((badges, rightToLeft) => {
      const caption = badges.parentElement?.getBoundingClientRect();
      if (caption === undefined) throw new Error('Missing media tile caption');
      const indicator = badges.getBoundingClientRect();
      return rightToLeft ? indicator.left - caption.left : caption.right - indicator.right;
    }, rtl);
    expect(Math.abs(captionOffset)).toBeLessThan(1);
    await media.getByRole('button', { name: copy.list, exact: true }).click();
    await checkPictures(media.locator('[data-picker-media]'), '.cg-media-thumbnail', rtl);
    await dialog.getByRole('button', { name: copy.cancel, exact: true }).click();
  }

  async function checkTrailingPresence(field: Locator, rtl: boolean): Promise<void> {
    const indicators = field.locator('[data-source-presence]');
    await expect(indicators).toBeVisible();
    const geometry = await field.evaluate((element) => {
      const rect = (selector: string): DOMRect => {
        const child = element.querySelector(selector);
        if (child === null) throw new Error('Missing source field part ' + selector);
        return child.getBoundingClientRect();
      };
      const indicators = rect('[data-source-presence]');
      const chevron = rect(':scope > svg');
      const sourceName = rect('[data-choice-name], .cg-source-label__name');
      return {
        startGap: indicators.left - chevron.right,
        endGap: chevron.left - indicators.right,
        toNameLeft: sourceName.left - indicators.right,
        toNameRight: indicators.left - sourceName.right,
        a: rect('[data-source-presence-server="A"]').left,
        b: rect('[data-source-presence-server="B"]').left,
      };
    });
    expect(rtl ? geometry.startGap : geometry.endGap).toBeGreaterThanOrEqual(0);
    expect(rtl ? geometry.startGap : geometry.endGap).toBeLessThanOrEqual(12);
    expect(rtl ? geometry.toNameLeft : geometry.toNameRight).toBeGreaterThan(20);
    expect(geometry.a).toBeLessThan(geometry.b);
  }

  async function checkPresetInputFaces(rtl: boolean): Promise<void> {
    for (const [plate, name] of [
      ['l-1', 'Clip 001'],
      ['l-2', 'Studio 1'],
    ] as const) {
      const field = page.locator(`[data-look-binding="two:${plate}"]`);
      await expect(field.locator('[data-source-label="choice"]')).toContainText(name);
      await checkTrailingPresence(field, rtl);
    }
  }

  await checkPicker(englishDefaults, 'en');
  await app.chooseSource(englishDefaults.locator('[data-defaults-select="l-1"]'), {
    media: 'Clip 001',
    search: 'Clip 001',
  });
  await app.chooseSource(englishDefaults.locator('[data-defaults-select="l-2"]'), {
    input: 'Studio 1',
  });
  await checkTrailingPresence(englishDefaults.locator('[data-defaults-select="l-1"]'), false);
  await checkTrailingPresence(englishDefaults.locator('[data-defaults-select="l-2"]'), false);
  await englishDefaults.locator('[data-defaults-save]').click();
  await checkPresetInputFaces(false);
  await page.getByRole('button', { name: 'Open Station setup', exact: true }).click();
  const settings = page.getByRole('dialog');
  await settings.getByRole('tab', { name: 'General', exact: true }).click();
  await settings.locator('#cg-interface-language').selectOption('fa');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await settings.getByRole('button', { name: 'بستن', exact: true }).last().click();
  await page.locator('[data-open-template-defaults]').click();
  const persianDefaults = page.getByRole('dialog', { name: /^منابع پیشفرض/ });
  await checkPicker(persianDefaults, 'fa');
  await checkTrailingPresence(persianDefaults.locator('[data-defaults-select="l-1"]'), true);
  await checkTrailingPresence(persianDefaults.locator('[data-defaults-select="l-2"]'), true);
  await persianDefaults.getByRole('button', { name: 'بستن', exact: true }).click();
  await checkPresetInputFaces(true);
  await page.getByRole('button', { name: 'باز کردن تنظیمات ایستگاه', exact: true }).click();
  await settings.getByRole('tab', { name: 'عمومی', exact: true }).click();
  await settings.locator('#cg-interface-language').selectOption('ar');
  await settings.getByRole('button', { name: 'إغلاق', exact: true }).last().click();
  await page.locator('[data-open-template-defaults]').click();
  const arabicDefaults = page.getByRole('dialog', { name: /^المصادر الافتراضية/ });
  await checkPicker(arabicDefaults, 'ar');
  await checkTrailingPresence(arabicDefaults.locator('[data-defaults-select="l-1"]'), true);
});

for (const copy of [
  {
    locale: 'fa',
    picker: 'انتخاب منبع',
    defaults: /^منابع پیشفرض/,
    settings: 'باز کردن تنظیمات ایستگاه',
    liveSources: 'منابع زنده',
    sources: 'ورودی‌های Playout',
    close: 'بستن',
    cancel: 'انصراف',
    picture: 'تصویر ورودی.',
    unknown: 'جایگزین تصویر. وضعیت سیگنال ورودی مشخص نیست.',
    noSignal: 'در حال حاضر سیگنال ورودی دریافت نمی‌شود.',
    instruction: 'برای بررسی این ورودی، آن را انتخاب کنید.',
    waiting: 'در انتظار سیگنال NDI',
    inherited: 'استفاده از ورودی چیدمان',
    catalog: /سرور فهرست ورودی‌ها/,
  },
  {
    locale: 'ar',
    picker: 'اختر مصدرًا',
    defaults: /^المصادر الافتراضية/,
    settings: 'فتح إعداد المحطة',
    liveSources: 'المصادر الحية',
    sources: 'مداخل Playout',
    close: 'إغلاق',
    cancel: 'إلغاء',
    picture: 'صورة المدخل.',
    unknown: 'صورة بديلة. حالة إشارة المدخل غير معروفة.',
    noSignal: 'لا توجد إشارة من المدخل حاليًا.',
    instruction: 'اختر هذا المدخل لفحصه.',
    waiting: 'بانتظار إشارة NDI',
    inherited: 'استخدام مدخل التخطيط',
    catalog: /خادم قائمة المداخل/,
  },
] as const) {
  test(
    'localizes input picture tooltips and connecting states in the picker and Station setup (' +
      copy.locale +
      ')',
    async ({ app }) => {
      const { page } = app;
      await page.setViewportSize({ width: 1440, height: 1000 });
      const defaults = await openDefaults(app, true);
      await defaults.getByRole('button', { name: 'Close', exact: true }).click();
      await app.openStationSetupAt('General');
      await page.locator('#cg-interface-language').selectOption(copy.locale);
      await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
      await page
        .getByRole('dialog')
        .getByRole('button', { name: copy.close, exact: true })
        .last()
        .click();
      await page.evaluate((jpegBase64) => {
        const previews = window.cg.sourcePreviews;
        previews.thumbnails = async ({ sourceIds }) => ({
          frames: sourceIds.map((sourceId) =>
            sourceId === 'in-studio-1'
              ? { sourceId, signal: 'present', jpegBase64, width: 64, height: 64 }
              : { sourceId, signal: sourceId === 'in-studio-2' ? 'absent' : 'unknown' },
          ),
        });
        previews.ndiTargets = async ({ sourceIds }) => ({
          targets: sourceIds.map((sourceId) =>
            sourceId === 'in-studio-3'
              ? { sourceId, kind: 'ndi', senderName: 'Test (Connecting)', engine: 'A' }
              : { sourceId, kind: 'other' },
          ),
        });
        previews.openNdiStream = async () => () => undefined;
      }, FRAME_A.toString('base64'));

      const expectTooltip = async (tile: Locator, description: string): Promise<void> => {
        await tile.hover();
        const checkable = (await tile.getAttribute('data-input-thumbnail')) === 'checkable';
        const expected = checkable ? description + ' ' + copy.instruction : description;
        await expect
          .poll(async () =>
            (await page.getByRole('tooltip').allTextContents()).map((text) =>
              text.replace(/[\u2068\u2069]/g, ''),
            ),
          )
          .toEqual([expected]);
      };

      await page.locator('[data-open-template-defaults]').click();
      const localizedDefaults = page.getByRole('dialog', { name: copy.defaults });
      await expect(localizedDefaults.locator('[data-inputs-server]')).toHaveText(copy.catalog);
      const inherited = localizedDefaults.locator('[data-defaults-select="l-1"]');
      await expect(inherited).toContainText(copy.inherited);
      await expect(inherited).toHaveAttribute('data-field-value', new RegExp(copy.inherited));
      await inherited.click();
      const panel = page.getByRole('dialog', { name: copy.picker, exact: true });
      await expect(panel.locator('[data-picker-tab="inputs"]')).toHaveAttribute(
        'data-input-view',
        'grid',
      );
      const gridTile = (id: string): Locator =>
        panel
          .locator('.cg-vlist-action-row', {
            has: page.locator('[data-picker-input="' + id + '"]'),
          })
          .locator('[data-input-thumbnail]');
      await expect(gridTile('in-studio-3')).toContainText(copy.waiting);
      await expect(gridTile('in-studio-1').locator('img')).toBeVisible();
      await expectTooltip(gridTile('in-studio-1'), copy.picture);
      await expectTooltip(gridTile('in-studio-2'), copy.noSignal);
      await expectTooltip(gridTile('in-multicast'), copy.unknown);
      await panel.getByRole('button', { name: copy.cancel, exact: true }).click();
      await localizedDefaults.getByRole('button', { name: copy.close, exact: true }).click();

      await page.getByRole('button', { name: copy.settings, exact: true }).click();
      await page
        .getByRole('dialog')
        .getByRole('tab', { name: copy.liveSources, exact: true })
        .click();
      const sources = page.getByRole('region', { name: copy.sources, exact: true });
      const settingTile = (name: string): Locator =>
        sources
          .locator('[data-source-input]', {
            has: page.locator('.cg-resource__name', { hasText: name }),
          })
          .locator('[data-input-thumbnail]');
      await expect(settingTile('Studio 3')).toContainText(copy.waiting);
      await expect(settingTile('Studio 1').locator('img')).toBeVisible();
      await expectTooltip(settingTile('Studio 1'), copy.picture);
      await expectTooltip(settingTile('Studio 2'), copy.noSignal);
      await expectTooltip(settingTile('Multicast'), copy.unknown);
    },
  );
}

test.describe('live layout plate source badges', () => {
  const input = 'Studio camera with a long name assigned by the station operator';
  const media = 'Live layout library clip with a long name assigned by the station operator';
  test.use({
    playoutSources: {
      inputs: {
        inputs: [{ id: 'studio', name: input, producer: { kind: 'ndi', source: 'Fixture (Cam)' } }],
      },
      media: [
        {
          id: 'plate-clip',
          name: media,
          clip: 'D:/Media Library/clips/plate-clip.mp4',
          type: 'video',
          durationMs: 12_000,
        },
      ],
    },
  });

  test('shows compact A/B badges for long input and media names with an accessible description', async ({
    app,
  }) => {
    const { page } = app;
    await page.setViewportSize({ width: 1440, height: 980 });
    await page.addInitScript(() => {
      let installed: typeof window.cg | undefined;
      Object.defineProperty(window, 'cg', {
        configurable: true,
        get: () => installed,
        set: (bridge: typeof window.cg) => {
          const capabilities = bridge.auth.capabilities;
          bridge.auth.capabilities = () => {
            const current = capabilities();
            return current === null ? null : { ...current, controlLiveLayouts: true };
          };
          installed = bridge;
        },
      });
    });
    await page.reload();
    await page.evaluate(() => {
      const capabilities = window.cg.auth.capabilities();
      if (capabilities === null) throw new Error('Expected station capabilities');
      window.cg.auth.capabilities = () => ({ ...capabilities, sourcePresence: true });
      window.cg.link.status = () => 'live';
      window.cg.sources.presence = async ({ sourceIds }) => ({
        engines: ['A', 'B'],
        sources: Object.fromEntries(
          sourceIds.map((id) => [
            id,
            id === 'in-studio' ? { A: 'present', B: 'missing' } : { A: 'missing', B: 'present' },
          ]),
        ),
      });
    });

    await openNewLiveLayout(page);
    const editor = page.getByRole('dialog', { name: 'New multi-plate layout', exact: true });
    const add = editor.getByRole('button', { name: 'Add plate', exact: true });
    const field = editor.getByRole('combobox', { name: 'Plate input', exact: true });
    await add.click();
    await app.chooseSource(field, { input });
    await add.click();
    await app.chooseSource(field, { media, search: 'Live layout library clip' });

    for (const [kind, index] of [
      ['input', 1],
      ['media', 2],
    ] as const) {
      const row = editor.getByRole('button', { name: 'Edit plate ' + index, exact: true });
      const label = row.locator('[data-source-label="' + kind + '"]');
      const badges = label.locator('[data-source-presence]');
      const status = kind === 'input' ? ['present', 'missing'] : ['missing', 'present'];
      const description =
        kind === 'input'
          ? /Server A: available\. Server B: unavailable/
          : /Server A: unavailable\. Server B: available/;
      await expect(badges).toBeVisible();
      await expect(badges.locator('[data-source-presence-server]')).toHaveText(['A', 'B']);
      await expect(badges.locator('[data-source-presence-server="A"]')).toHaveAttribute(
        'data-source-presence-state',
        status[0]!,
      );
      await expect(badges.locator('[data-source-presence-server="B"]')).toHaveAttribute(
        'data-source-presence-state',
        status[1]!,
      );
      await expect(badges.locator('[data-source-preview-provider]')).toHaveCount(0);
      await expect(row).toHaveAccessibleDescription(description);
      const detail = row.locator('.cg-live-layout-frame-label > [hidden]');
      await expect(detail).toHaveText(description);
      await expect(detail).toBeHidden();
      expect(
        await label.evaluate((element) => {
          const bounds = element.getBoundingClientRect();
          const name = element.querySelector('.cg-source-label__name');
          if (name === null || name.scrollWidth <= name.clientWidth) return false;
          return [...element.querySelectorAll('[data-source-presence-server]')].every((badge) => {
            const box = badge.getBoundingClientRect();
            return box.left >= bounds.left && box.right <= bounds.right;
          });
        }),
      ).toBe(true);
    }
  });
});

test('the input picker draws consecutive direct NDI frames and meters local PCM', async ({
  app,
}) => {
  const { page } = app;
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const defaults = await openDefaults(app);
  const sourceId = 'in-studio-1';
  await page.evaluate(
    ({ sourceId, jpgA, jpgB }) => {
      const previews = window.cg.sourcePreviews;
      const localReads: string[] = [];
      const oldReads: string[] = [];
      let stopCount = 0;
      let completeRefresh: (() => void) | undefined;
      const picture = (base64: string): Uint8Array =>
        Uint8Array.from(atob(base64), (byte) => byte.charCodeAt(0));
      let refresh: Promise<void> | undefined;
      let refreshingStudio = false;
      previews.ndiTargets = async ({ sourceIds }) => {
        if (refresh !== undefined && sourceIds.includes(sourceId)) {
          refreshingStudio = true;
          await refresh;
        }
        return {
          targets: sourceIds.map((id) =>
            id === sourceId
              ? { sourceId: id, kind: 'ndi', senderName: 'Test (Studio)', engine: 'A' }
              : { sourceId: id, kind: 'other' },
          ),
        };
      };
      previews.openNdiStream = async (sender, onPacket) => {
        localReads.push(sender);
        const pcm = new Int16Array(3840).fill(16384);
        onPacket({ kind: 'picture', bytes: picture(jpgA) });
        const cursor = setInterval(() => {
          onPacket({ kind: 'picture', bytes: picture(jpgB) });
          onPacket({ kind: 'audio', bytes: new Uint8Array(pcm.buffer) });
        }, 100);
        return () => {
          stopCount++;
          clearInterval(cursor);
        };
      };
      const thumbnails = previews.thumbnails;
      previews.thumbnails = (request) => {
        if (request.sourceIds.includes(sourceId)) oldReads.push('thumbnails');
        return thumbnails(request);
      };
      const levels = previews.audioLevels;
      previews.audioLevels = async (request) => {
        if (request.sourceIds.includes(sourceId)) oldReads.push('audioLevels');
        return levels?.(request) ?? { readings: [] };
      };
      Object.assign(window, {
        ndiE2e: {
          state: () => ({ localReads, oldReads, stopCount, refreshingStudio }),
          async refreshCatalog() {
            refreshingStudio = false;
            refresh = new Promise((resolve) => {
              completeRefresh = resolve;
            });
            const { layerRange } = await window.cg.sources.config();
            return window.cg.sources.setConfig(layerRange === undefined ? {} : { layerRange });
          },
          completeRefresh() {
            completeRefresh?.();
            refresh = undefined;
          },
        },
      });
    },
    { sourceId, jpgA: FRAME_A.toString('base64'), jpgB: FRAME_B.toString('base64') },
  );

  await defaults.locator('[data-defaults-select="l-1"]').click();
  const panel = picker(page);
  const studio = panel.getByRole('region', { name: 'Direct NDI preview · Studio 1' });
  const canvas = studio.locator('canvas');
  await expect(canvas).toBeVisible();
  await expect(studio).toContainText('Direct NDI');
  const tile = studio.locator('..');
  await expect(tile.getByRole('img', { name: 'Studio 1 · Audio peak -6 dBFS' })).toBeVisible();
  const selectStudio = studio.getByRole('button', { name: 'Select input · Studio 1' });
  const cancel = panel.getByRole('button', { name: 'Cancel', exact: true });
  const expectPictureOnHover = async (): Promise<void> => {
    await cancel.hover();
    // The fixture changes from FRAME_A to a repeated FRAME_B once its receiver starts.
    // Wait for that stable input before comparing the actual compositor output.
    const steadyPixel = await page.evaluate(async (base64) => {
      const bytes = Uint8Array.from(atob(base64), (byte) => byte.charCodeAt(0));
      const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/jpeg' }));
      const reference = new OffscreenCanvas(bitmap.width, bitmap.height);
      const context = reference.getContext('2d');
      if (context === null) throw new Error('The reference canvas is unavailable.');
      context.drawImage(bitmap, 0, 0);
      bitmap.close();
      return [...context.getImageData(reference.width / 2, reference.height / 2, 1, 1).data];
    }, FRAME_B.toString('base64'));
    await expect
      .poll(() =>
        canvas.evaluate((part: HTMLCanvasElement) => [
          ...(part.getContext('2d')?.getImageData(part.width / 2, part.height / 2, 1, 1).data ??
            []),
        ]),
      )
      .toEqual(steadyPixel);
    const pictureBounds = await canvas.boundingBox();
    if (pictureBounds === null) throw new Error('The direct NDI canvas is missing.');
    // The compositor can hide a live canvas without changing its DOM visibility.
    // Compare the painted centre, away from the selection border and Listen button.
    const clip = {
      x: Math.floor(pictureBounds.x + pictureBounds.width / 2),
      y: Math.floor(pictureBounds.y + pictureBounds.height / 2),
      width: 1,
      height: 1,
    };
    const before = await page.screenshot({ clip });
    await selectStudio.hover();
    expect(await selectStudio.evaluate((button) => button.matches(':hover'))).toBe(true);
    await expect(selectStudio).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await expect.poll(() => page.screenshot({ clip })).toEqual(before);
  };
  await expectPictureOnHover();
  await studio.getByRole('button', { name: 'Listen to Studio 1' }).click();
  await expect(studio.getByRole('button', { name: 'Listen to Studio 1' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  interface PageProbe {
    ndiE2e: {
      state: () => {
        localReads: string[];
        oldReads: string[];
        stopCount: number;
        refreshingStudio: boolean;
      };
      refreshCatalog: () => Promise<{ ok: boolean }>;
      completeRefresh: () => void;
    };
  }
  const state = () => page.evaluate(() => (window as unknown as PageProbe).ndiE2e.state());
  for (let read = 0; read < 3; read++) {
    expect(
      await page.evaluate(() => (window as unknown as PageProbe).ndiE2e.refreshCatalog()),
    ).toMatchObject({
      ok: true,
    });
    await expect.poll(async () => (await state()).refreshingStudio).toBe(true);
    await expect(studio.locator('canvas')).toBeVisible();
    await expect(studio).not.toContainText('Waiting for NDI');
    await expect(studio.getByRole('button', { name: 'Listen to Studio 1' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await page.evaluate(() => (window as unknown as PageProbe).ndiE2e.completeRefresh());
  }
  expect(await state()).toMatchObject({
    localReads: ['Test (Studio)'],
    oldReads: [],
    stopCount: 0,
  });
  await panel.getByRole('button', { name: 'Switch to list view' }).click();
  await expect(canvas).toBeVisible();
  await expect(tile.getByRole('img', { name: 'Studio 1 · Audio peak -6 dBFS' })).toBeVisible();
  const listState = await state();
  await expectPictureOnHover();
  expect(await state()).toMatchObject({
    localReads: listState.localReads,
    stopCount: listState.stopCount,
  });

  await cancel.click();
  await expect(studio).toHaveCount(0);
  await expect
    .poll(async () => {
      const { localReads, stopCount } = await state();
      return localReads.length - stopCount;
    })
    .toBe(0);
});

test('reopening an inherited media source shows its selection without changing the binding or auditioning', async ({
  app,
}) => {
  const page = app.page;
  const defaults = await openDefaults(app);
  await app.chooseSource(defaults.locator('[data-defaults-select="l-1"]'), {
    media: 'Clip 090',
    search: 'Clip 090',
  });
  await defaults.locator('[data-defaults-save]').click();
  await expect(defaults).toHaveCount(0);
  const field = app.inspector.locator('[data-look-binding="two:l-1"]');
  await expect(field).toHaveAttribute('data-picker-value', '');
  await expect(field).toContainText('Clip 090');
  await page.evaluate(() => {
    const state = { starts: 0 };
    Object.assign(window, { pickerReopenTest: state });
    const start = window.cg.livePreview.start;
    window.cg.livePreview.start = (request) => {
      state.starts++;
      return start(request);
    };
  });
  for (const view of ['grid', 'list']) {
    await field.click();
    const panel = picker(page);
    await expect(panel.locator('[data-picker-tab="media"]')).toBeVisible();
    if (view === 'list')
      await panel.getByRole('button', { name: 'Switch to list view', exact: true }).click();
    const selected = panel
      .locator('[data-picker-media="md-m-clip-090"][aria-selected="true"]')
      .first();
    await expect(selected).toBeVisible();
    const box = await selected.boundingBox();
    const viewport = await panel.locator('[data-picker-list]').boundingBox();
    if (box === null || viewport === null)
      throw new Error('The inherited source must have a visible selection');
    expect(box.y).toBeGreaterThanOrEqual(viewport.y - 1);
    expect(box.y + box.height).toBeLessThanOrEqual(viewport.y + viewport.height + 1);
    await expect(panel.locator('[data-picker-choice=""]')).toHaveAttribute('aria-pressed', 'true');
    await expect(panel.getByRole('button', { name: 'Select', exact: true })).toBeDisabled();
    await expect(panel.locator('.cg-source-media-preview')).toHaveCount(0);
    await panel.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(field).toHaveAttribute('data-picker-value', '');
  }
  expect(
    await page.evaluate(
      () => (window as unknown as { pickerReopenTest: { starts: number } }).pickerReopenTest.starts,
    ),
  ).toBe(0);
});

test('only NDI cards show NDI waiting while a stalled route falls back to its preview', async ({
  app,
}) => {
  const page = app.page;
  await page.setViewportSize({ width: 1366, height: 1000 });
  const defaults = await openDefaults(app);
  await page.evaluate(() => {
    window.cg.sourcePreviews.openNdiStream = async () => () => undefined;
    // Simulate an old or busy Bridge that never answers the optional NDI lookup.
    window.cg.sourcePreviews.ndiTargets = () => new Promise(() => undefined);
    window.cg.sourcePreviews.thumbnails = async ({ sourceIds }) => ({
      frames: sourceIds.map((sourceId) => ({ sourceId, signal: 'absent' })),
    });
  });
  await defaults.locator('[data-defaults-select="l-1"]').click();
  const panel = picker(page);
  const ndi = panel.locator('.cg-vlist-action-row').filter({
    has: page.locator('[data-picker-input="in-studio-1"]'),
  });
  const route = panel.locator('.cg-vlist-action-row').filter({
    has: page.locator('[data-picker-input="in-input-3"]'),
  });
  await expect(ndi).toContainText('Waiting for NDI');
  await route.scrollIntoViewIfNeeded();
  await expect(route).toContainText('Checking source…');
  await expect(route).toContainText('No signal');
  await expect(route).not.toContainText('Waiting for NDI');
});

test('the large source picker shows larger pictures and restores the parent dialog focus', async ({
  app,
}, testInfo) => {
  const page = app.page;
  await page.setViewportSize({ width: 1280, height: 900 });
  const dialog = await openDefaults(app);
  const field = dialog.locator('[data-defaults-select="l-1"]');

  await field.click();
  const panel = picker(page);
  const inputs = panel.locator('[data-picker-tab="inputs"]');
  const gridView = inputs.getByRole('button', { name: 'Switch to grid view', exact: true });
  const listView = inputs.getByRole('button', { name: 'Switch to list view', exact: true });
  const viewToggle = inputs
    .getByRole('group', { name: 'Input view', exact: true })
    .getByRole('button');
  await expect(panel).toBeVisible();
  await expect(field).toHaveAttribute('aria-expanded', 'true');
  await expect(dialog).toBeVisible();
  await expect(panel).toHaveAttribute('aria-modal', 'true');
  const panelBox = await panel.boundingBox();
  if (panelBox === null) throw new Error('the picker must have a box');
  expect(panelBox.width).toBeGreaterThanOrEqual(800);
  expect(panelBox.height).toBeGreaterThanOrEqual(500);
  expect(panelBox.x).toBeGreaterThanOrEqual(0);
  expect(panelBox.y).toBeGreaterThanOrEqual(0);
  expect(panelBox.x + panelBox.width).toBeLessThanOrEqual(1280);
  expect(panelBox.y + panelBox.height).toBeLessThanOrEqual(900);

  // The tabs carry their counts: the Playout's seven inputs, and its 124 video items (never audio).
  await expect(panel.getByRole('tab', { name: 'Inputs 7' })).toBeVisible();
  await expect(panel.getByRole('tab', { name: 'Media 124' })).toBeVisible();
  await expect(inputs).toHaveAttribute('data-input-view', 'grid');
  await expect(viewToggle).toHaveCount(1);
  await expect(viewToggle).toHaveText('Grid');
  await expect(listView).toBeVisible();

  const cards = inputs.locator('.cg-vlist-action-row');
  const card = cards.first();
  const thumbnail = await card.locator('[data-input-thumbnail]').boundingBox();
  if (thumbnail === null) throw new Error('the first input must have a visible picture slot');
  expect(thumbnail.width).toBeGreaterThanOrEqual(112);
  expect(thumbnail.width / thumbnail.height).toBeCloseTo(16 / 9, 1);
  const title = await card.locator('.cg-picker-row__name').boundingBox();
  if (title === null) throw new Error('the first input must have a visible title');
  expect(title.y).toBeGreaterThanOrEqual(thumbnail.y + thumbnail.height);
  const meter = await card.locator('[data-source-audio-meter]').boundingBox();
  if (meter === null) throw new Error('the first input must have a visible meter');
  expect(Math.abs(meter.x - (thumbnail.x + thumbnail.width))).toBeLessThanOrEqual(2);
  expect(meter.y).toBeCloseTo(thumbnail.y, 0);
  expect(meter.height).toBeCloseTo(thumbnail.height, 0);

  const position = (index: number) =>
    cards.nth(index).evaluate((element) => {
      const { x, y } = element.getBoundingClientRect();
      return { x, y };
    });
  const [first, second, third, fourth] = await Promise.all([
    position(0),
    position(1),
    position(2),
    position(3),
  ]);
  expect(second.x).toBeGreaterThan(first.x);
  expect(third.x).toBeGreaterThan(second.x);
  expect(second.y).toBeCloseTo(first.y, 0);
  expect(third.y).toBeCloseTo(first.y, 0);
  expect(fourth.x).toBeCloseTo(first.x, 0);
  expect(fourth.y).toBeGreaterThan(first.y);

  const focus = () =>
    panel.evaluate((element) => ({
      inside: element.contains(document.activeElement),
      accessibleName: document.activeElement?.getAttribute('aria-label'),
      text: document.activeElement?.textContent,
    }));
  const initialFocus = await focus();
  expect(initialFocus.inside).toBe(true);
  await page.keyboard.press('Tab');
  const nextFocus = await focus();
  expect(nextFocus.inside).toBe(true);
  expect(nextFocus).not.toEqual(initialFocus);

  await listView.click();
  await expect(inputs).toHaveAttribute('data-input-view', 'list');
  await expect(viewToggle).toHaveText('List');
  await expect(gridView).toBeVisible();
  const [listFirst, listSecond] = await Promise.all([position(0), position(1)]);
  expect(listSecond.x).toBeCloseTo(listFirst.x, 0);
  expect(listSecond.y).toBeGreaterThan(listFirst.y);
  const list = inputs.locator('[data-picker-list]');
  const footer = panel.locator('.cg-modal-footer');
  const availableHeight = async () => {
    const listBox = await list.boundingBox();
    const footerBox = await footer.boundingBox();
    if (listBox === null || footerBox === null) throw new Error('Picker view has no bounds');
    return footerBox.y - (listBox.y + listBox.height);
  };
  await expect.poll(availableHeight).toBeLessThanOrEqual(2);
  await expect.poll(availableHeight).toBeGreaterThanOrEqual(-2);
  expect(await list.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true);
  await list.evaluate((element) => (element.scrollTop = element.scrollHeight));
  await expect.poll(availableHeight).toBeLessThanOrEqual(2);
  await page.screenshot({ path: testInfo.outputPath('inputs-list-fills-dialog.png') });
  await gridView.click();
  await expect(inputs).toHaveAttribute('data-input-view', 'grid');

  const gallery = inputs.locator('[data-picker-list]');
  await gallery.focus();
  await gallery.press('Home');
  await gallery.press('ArrowRight');
  await expect(gallery).toHaveAttribute('aria-activedescendant', /-opt-1$/);
  await gallery.press('ArrowDown');
  await expect(gallery).toHaveAttribute('aria-activedescendant', /-opt-4$/);

  const dialogWidth = await panel.evaluate((node: HTMLElement) => node.style.width);
  const resizeDialog = (width: string) =>
    panel.evaluate((node: HTMLElement, size) => (node.style.width = size), width);
  await resizeDialog('820px');
  await expect.poll(async () => (await position(2)).x).toBeCloseTo((await position(0)).x, 0);
  await expect.poll(async () => (await position(2)).y).toBeGreaterThan((await position(0)).y);
  await resizeDialog('540px');
  await expect.poll(async () => (await position(1)).x).toBeCloseTo((await position(0)).x, 0);
  await expect.poll(async () => (await position(1)).y).toBeGreaterThan((await position(0)).y);
  await gallery.evaluate((node) => {
    node.scrollTop = 60;
  });
  const beforeHover = await gallery.evaluate((node) => ({
    top: node.scrollTop,
    active: node.getAttribute('aria-activedescendant'),
  }));
  const viewBox = (await gallery.boundingBox())!;
  for (const y of [viewBox.y + viewBox.height - 8, viewBox.y + 8]) {
    await page.mouse.move(viewBox.x + viewBox.width / 2, y);
    await page.waitForTimeout(80);
    expect(await gallery.evaluate((node) => node.scrollTop)).toBe(beforeHover.top);
    await expect(gallery).toHaveAttribute('aria-activedescendant', beforeHover.active ?? '');
  }
  await panel.getByRole('button', { name: 'Cancel', exact: true }).hover();
  const unselectedBorders = await cards.evaluateAll((elements) =>
    elements
      .filter((node) => node.querySelector('[aria-selected="true"]') === null)
      .map((node) => getComputedStyle(node).borderColor),
  );
  expect(new Set(unselectedBorders).size).toBe(1);
  await resizeDialog(dialogWidth);

  // 🔴 Escape closes the PICKER — the dialog under it survives, and focus is back on the field.
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
  await expect(dialog).toBeVisible();
  await expect(field).toBeFocused();
  await dialog.getByRole('button', { name: 'Cancel' }).click();
});

test('Inputs: the Playout’s inputs by name, in its order; a route is an ordinary input now; no address anywhere', async ({
  app,
}) => {
  const page = app.page;
  const dialog = await openDefaults(app);
  const field = dialog.locator('[data-defaults-select="l-1"]');
  await field.click();
  const panel = picker(page);

  await expect(panel.locator('[data-picker-input] .cg-picker-row__name')).toHaveText([
    'Studio 1',
    'Studio 2',
    'Studio 3',
    'دوربین خبر',
    'Multicast',
    'ورودی ۳',
    'ورودی ۴',
  ]);
  // Each row is the icon and the NAME only — no kind word, no address.
  await expect(panel.locator('[data-picker-input="in-studio-1"]')).toHaveText('Studio 1');

  // `ROUTE-PLATES-01` §1.G — the gate is gone: a route is enabled, by its name alone, with no tag
  // (a template's defaults name no channel, so rule 1 is asked where a row takes it)…
  const route = panel.locator('[data-picker-input="in-input-3"]');
  await expect(route).toBeEnabled();
  await expect(route).toHaveText('ورودی ۳');
  await expect(route.locator('.cg-source-tag')).toHaveCount(0);
  // …and control: a camera is enabled, the same way.
  await expect(panel.locator('[data-picker-input="in-studio-1"]')).toBeEnabled();
  await expect(field).toHaveAttribute('data-picker-value', '');

  // 🔴 §1.E — no stream URL, no credentials, no NDI name, no path: anywhere on the page.
  const html = await page.content();
  for (const address of ['secret', 'rtsp://', 'udp://', 'STUDIO-PC', 'Media Library']) {
    expect(html, `the page shows ${address}`).not.toContain(address);
  }
  // Control: the names are there.
  expect(html).toContain('دوربین خبر');
  await page.keyboard.press('Escape');
});

test('Media: searched on the Playout’s side, Persian included; the list pages through every item once, and never audio', async ({
  app,
}) => {
  const page = app.page;
  await page.setViewportSize({ width: 1280, height: 900 });
  const dialog = await openDefaults(app);
  await dialog.locator('[data-defaults-select="l-1"]').click();
  const panel = picker(page);
  await panel.getByRole('tab', { name: /^Media/ }).click();
  const search = panel.locator('[data-picker-search]');
  // The search field takes focus when the tab opens.
  await expect(search).toBeFocused();
  await expect(panel.locator('[data-vlist-heading="Recent"]')).toHaveCount(0);
  await expect(panel.locator('[data-vlist-heading="All media"]')).toHaveCount(0);
  await expect(panel).not.toContainText('Media Library');
  const sort = panel.getByRole('button', { name: 'Sort media', exact: true });
  await expect(sort).toHaveCount(1);
  await expect(sort).toHaveText('Name');
  await sort.click();
  const order = page.getByRole('menu', { name: 'Media order', exact: true });
  await expect(order.getByRole('menuitemradio', { name: 'Name', exact: true })).toHaveAttribute(
    'aria-checked',
    'true',
  );
  await order.getByRole('menuitemradio', { name: 'Recent', exact: true }).click();
  await expect(sort).toHaveText('Recent');
  await expect(order).toHaveCount(0);
  await sort.click();
  await expect(order.getByRole('menuitemradio', { name: 'Recent', exact: true })).toHaveAttribute(
    'aria-checked',
    'true',
  );
  await expect(order.getByRole('menuitemradio', { name: 'Recent', exact: true })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(order.getByRole('menuitemradio', { name: 'Name', exact: true })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(sort).toHaveText('Name');
  await expect(order).toHaveCount(0);
  await expect(sort).toBeFocused();
  const names = panel.locator('[data-picker-media] .cg-picker-row__name');

  // The contract's normalisation — Arabic ي/ك as Persian, Persian digits as Latin.
  await search.fill('كليپ');
  await expect(names).toHaveText(['کلیپ معرفی']);
  await search.fill('خبر 1405');
  await expect(names).toHaveText(['خبر ۱۴۰۵']);
  // Control: a term that matches nothing says so, naming what was asked.
  await search.fill('zzzz');
  await expect(panel.locator('[data-picker-empty="media"]')).toHaveText('No media matches “zzzz”.');

  /*
    🔴 PAGING, SCROLLED FOR REAL. Pages of 50, the next fetched as the list nears its end; the list
    is virtualised, so it is walked half a viewport at a time and every row it draws is recorded
    by its INDEX. The whole library must arrive — 124 items, each at exactly one index — and the
    one audio item never.
  */
  await search.fill('');
  const list = panel.locator('[data-picker-tab="media"] [role="grid"]');
  await expect(list.locator('[data-picker-media]').first()).toBeVisible();
  const byIndex = new Map<number, string>();
  let idleAtEnd = 0;
  for (let step = 0; step < 400 && idleAtEnd < 3; step++) {
    const read = await list.evaluate((el) => {
      const rows = [...el.querySelectorAll('[data-vlist-index][data-picker-media]')].map(
        (n) =>
          [
            Number(n.getAttribute('data-vlist-index')),
            n.getAttribute('data-picker-media') ?? '',
          ] as const,
      );
      const atEnd = el.scrollTop + el.clientHeight >= el.scrollHeight - 1;
      el.scrollTop += Math.max(Math.floor(el.clientHeight / 2), 1);
      return { rows, atEnd };
    });
    const before = byIndex.size;
    for (const [index, id] of read.rows) byIndex.set(index, id);
    idleAtEnd = read.atEnd && byIndex.size === before ? idleAtEnd + 1 : 0;
    await page.waitForTimeout(40);
  }
  const ids = [...byIndex.values()];
  expect(ids.length, 'every item in the library arrived').toBe(124);
  expect(new Set(ids).size, 'no item arrived twice').toBe(ids.length);
  expect(ids, 'audio is never offered').not.toContain('md-m-bed');
  await page.keyboard.press('Escape');
});

test('🔴 separation: the media `Studio 1` is a media row only, and the input `Studio 1` an input only', async ({
  app,
}) => {
  const page = app.page;
  const dialog = await openDefaults(app);
  await dialog.locator('[data-defaults-select="l-1"]').click();
  const panel = picker(page);

  // Media, searching `Studio`: the media item, with the media icon — and no input.
  await panel.getByRole('tab', { name: /^Media/ }).click();
  await panel.locator('[data-picker-search]').fill('Studio');
  const media = panel.locator('[data-picker-media="md-m-studio1"]');
  await expect(media).toContainText('Studio 1');
  await expect(media.locator('.lucide-film')).toHaveCount(1);
  await expect(panel.locator('[data-picker-input]')).toHaveCount(0);

  // Control: Inputs lists the INPUT `Studio 1`, with the input icon — and no media row at all.
  await panel.getByRole('tab', { name: /^Inputs/ }).click();
  const input = panel.locator('[data-picker-input="in-studio-1"]');
  await expect(input).toHaveText('Studio 1');
  await expect(input.locator('.lucide-cable')).toHaveCount(1);
  await expect(panel.locator('[data-picker-media]')).toHaveCount(0);
  await page.keyboard.press('Escape');
});

test('Media: visible posters decode separately, and a clip without a poster can still be selected', async ({
  app,
}) => {
  const page = app.page;
  const dialog = await openDefaults(app);
  await page.evaluate(() => {
    const state = { reads: [] as string[], inputChecks: 0 };
    Object.assign(window, { mediaPosterTest: state });
    const canvas = document.createElement('canvas');
    canvas.width = 16;
    canvas.height = 9;
    const ctx = canvas.getContext('2d');
    if (ctx === null) throw new Error('Canvas 2D is unavailable');
    ctx.fillStyle = '#f00000';
    ctx.fillRect(0, 0, 16, 9);
    const red = canvas.toDataURL('image/jpeg');
    ctx.fillStyle = '#0000f0';
    ctx.fillRect(0, 0, 16, 9);
    const blue = canvas.toDataURL('image/jpeg');
    window.cg.sources.mediaThumbnail = ({ id }) => {
      state.reads.push(id);
      if (id === 'md-m-clip-001') return Promise.resolve({ ok: true, dataUrl: red });
      if (id === 'md-m-clip-002') return Promise.resolve({ ok: true, dataUrl: blue });
      return Promise.resolve({ ok: false });
    };
    const start = window.cg.livePreview.start;
    window.cg.livePreview.start = (request) => {
      state.inputChecks += 1;
      return start(request);
    };
  });
  const readState = () =>
    page.evaluate(
      () =>
        (window as unknown as { mediaPosterTest: { reads: string[]; inputChecks: number } })
          .mediaPosterTest,
    );

  const field = dialog.locator('[data-defaults-select="l-1"]');
  await field.click();
  const panel = picker(page);
  expect(await readState()).toEqual({ reads: [], inputChecks: 0 });
  await panel.getByRole('tab', { name: /^Media/ }).click();
  await expect(panel.locator('[data-media-view]')).toHaveAttribute('data-media-view', 'grid');
  const tile = (id: string) =>
    panel
      .locator('.cg-vlist-action-row', { has: page.locator(`[data-picker-media="${id}"]`) })
      .locator('[data-media-thumbnail]');
  const red = tile('md-m-clip-001').locator('img');
  const blue = tile('md-m-clip-002').locator('img');
  const missing = tile('md-m-clip-003');
  const sample = (image: Locator) =>
    image.evaluate(async (element: HTMLImageElement) => {
      await element.decode();
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 1;
      const ctx = canvas.getContext('2d');
      if (ctx === null) throw new Error('Canvas 2D is unavailable');
      ctx.drawImage(element, 0, 0, 1, 1);
      return [...ctx.getImageData(0, 0, 1, 1).data];
    });
  await expect(red).toBeVisible();
  await expect(blue).toBeVisible();
  const [redPixel, bluePixel] = await Promise.all([sample(red), sample(blue)]);
  expect(redPixel[0]).toBeGreaterThan(220);
  expect(redPixel[2]).toBeLessThan(15);
  expect(bluePixel[0]).toBeLessThan(15);
  expect(bluePixel[2]).toBeGreaterThan(220);
  await missing.scrollIntoViewIfNeeded();
  await expect(missing).toHaveText('No poster');
  await expect(missing.locator('img')).toHaveCount(0);
  await expect.poll(async () => (await readState()).reads).toContain('md-m-clip-003');
  expect((await readState()).reads).not.toContain('md-m-clip-009');
  await expect(field).toHaveAttribute('data-picker-value', '');
  await panel.locator('[data-picker-media="md-m-clip-003"]').click();
  await expect(panel).toBeVisible();
  await expect(field).toHaveAttribute('data-picker-value', '');
  await panel.getByRole('button', { name: 'Select', exact: true }).click();
  await expect(panel).toHaveCount(0);
  await expect(field).toHaveAttribute('data-picker-value', 'md-m-clip-003');
  expect((await readState()).inputChecks).toBe(0);
});

test('the grid Play button stays under the pointer while pressed', async ({ app }) => {
  const { page } = app;
  const defaults = await openDefaults(app);
  const field = defaults.locator('[data-defaults-select="l-1"]');
  for (const reducedMotion of ['no-preference', 'reduce'] as const) {
    await page.emulateMedia({ reducedMotion });
    await field.click();
    const panel = picker(page);
    await panel.getByRole('tab', { name: /^Media/ }).click();
    await panel.getByRole('textbox', { name: 'Search media' }).fill('Studio');
    const play = panel.getByRole('button', { name: 'Preview · Studio 1', exact: true });
    await expect(play).toBeVisible();
    const resting = await play.boundingBox();
    if (resting === null) throw new Error('Missing grid Play button');
    const x = resting.x + resting.width / 2;
    const y = resting.y + resting.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    try {
      const pressed = await play.evaluate(async (button) => {
        await Promise.allSettled(button.getAnimations().map((animation) => animation.finished));
        const { x, y } = button.getBoundingClientRect();
        return { x, y };
      });
      expect(Math.abs(pressed.x - resting.x), reducedMotion).toBeLessThanOrEqual(1);
      expect(Math.abs(pressed.y - resting.y), reducedMotion).toBeLessThanOrEqual(2);
    } finally {
      await page.mouse.up();
    }
    await expect(panel.getByRole('button', { name: 'Pause preview' })).toBeVisible();
    await panel.getByRole('button', { name: 'Cancel', exact: true }).click();
  }
});

test('Media: play, pause, drag to seek and stop a preview without choosing the clip', async ({
  app,
}) => {
  const page = app.page;
  const dialog = await openDefaults(app);
  const field = dialog.locator('[data-defaults-select="l-1"]');
  const jpegBase64 = FRAME_A.toString('base64');
  await page.evaluate((jpegBase64) => {
    const positions: number[] = [];
    Object.assign(window, { sourcePreviewPositions: positions });
    window.cg.sourcePreviews.thumbnails = ({ mediaPosition }) => {
      if (mediaPosition === undefined) return Promise.resolve({ frames: [] });
      const { sourceId, atMs } = mediaPosition;
      positions.push(atMs);
      return Promise.resolve({
        frames: [],
        mediaFrame: {
          sourceId,
          signal: 'present',
          jpegBase64,
          width: 64,
          height: 36,
          previewPositionMs: atMs,
        },
      });
    };
  }, jpegBase64);
  const positions = () =>
    page.evaluate(
      () => (window as unknown as { sourcePreviewPositions: number[] }).sourcePreviewPositions,
    );

  await field.click();
  const panel = picker(page);
  await panel.getByRole('tab', { name: /^Media/ }).click();
  await expect(panel.locator('[data-media-view]')).toHaveAttribute('data-media-view', 'grid');
  await panel.getByRole('button', { name: 'Switch to list view', exact: true }).click();
  const search = panel.getByRole('textbox', { name: 'Search media' });
  const sort = panel.getByRole('button', { name: 'Sort media', exact: true });
  const view = panel.getByRole('button', { name: 'Switch to grid view', exact: true });
  await expect(search).toHaveCSS('min-height', '32px');
  await expect(sort).toHaveCSS('height', '32px');
  await expect(view).toHaveCSS('height', '32px');
  await search.focus();
  await search.press('Tab');
  await expect(sort).toBeFocused();
  await expect(sort).toHaveCSS('outline-style', 'solid');
  await search.fill('Studio');
  await panel.getByRole('button', { name: 'Preview · Studio 1' }).click();
  const play = panel.getByRole('button', { name: 'Play preview' });
  const pause = panel.getByRole('button', { name: 'Pause preview' });
  const stop = panel.getByRole('button', { name: 'Stop preview' });
  const seek = panel.getByRole('slider', { name: 'Preview position' });
  // The row's explicit Preview action starts playback; selection alone remains silent.
  await expect(pause).toBeFocused();
  await expect.poll(async () => (await positions()).some((position) => position > 0)).toBe(true);
  await search.press('End');
  await search.press('Space');
  await expect(search).toHaveValue('Studio ');
  await expect(pause).toBeEnabled();
  await pause.press('Space');
  await expect(play).toBeEnabled();
  const playingPosition = Number(await seek.inputValue());
  expect(playingPosition).toBeGreaterThan(0);

  const seekBox = await seek.boundingBox();
  if (seekBox === null) throw new Error('the video preview must have a seek bar');
  const y = seekBox.y + seekBox.height / 2;
  await page.mouse.move(seekBox.x + seekBox.width / 4, y);
  await page.mouse.down();
  await page.mouse.move(seekBox.x + (seekBox.width * 3) / 4, y, { steps: 6 });
  await page.mouse.up();
  const max = Number(await seek.getAttribute('max'));
  await expect.poll(async () => (await positions()).at(-1)).toBeGreaterThan(max / 2);
  await stop.click();
  await expect(seek).toHaveValue('0');
  await expect(field).toHaveAttribute('data-picker-value', '');

  await panel
    .getByRole('group', { name: 'Media view' })
    .getByRole('button', { name: 'Switch to grid view' })
    .click();
  await expect(panel.locator('[data-media-view]')).toHaveAttribute('data-media-view', 'grid');
  await expect(panel.locator('.cg-picker-player')).toHaveCount(0);
  const tile = panel.locator('.cg-vlist-action-row', {
    has: page.locator('[data-picker-media]').filter({ hasText: 'Studio 1' }),
  });
  await tile.getByRole('button', { name: 'Preview · Studio 1' }).click();
  const inline = tile.getByRole('region', { name: 'Media preview' });
  await expect(inline.getByRole('button', { name: 'Pause preview' })).toBeVisible();
  await expect(inline.locator('img')).toBeVisible();
  await inline.getByRole('button', { name: 'Pause preview' }).press('Space');
  const inlineSeek = inline.getByRole('slider', { name: 'Preview position' });
  await inlineSeek.press('End');
  await expect(inlineSeek).toHaveCSS('--preview-played', '100%');
  const inlineTime = inline.locator('.cg-source-media-preview__time');
  await expect(inlineTime).toBeVisible();
  await expect(inlineTime).toHaveText(/^0:4[12]\s*\/\s*0:42$/);
  await expect(inline.getByRole('button', { name: 'Play preview' })).toBeEnabled();
  await expect(panel.getByRole('button', { name: 'Select', exact: true })).toBeDisabled();
  const choice = tile.locator('[data-picker-media]');
  await choice.click();
  await expect(choice).toHaveAttribute('aria-selected', 'true');
  await expect(panel.getByRole('button', { name: 'Select', exact: true })).toBeEnabled();
  await expect(field).toHaveAttribute('data-picker-value', '');

  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
  await expect(field).toBeFocused();
  await expect(field).toHaveAttribute('data-picker-value', '');
});

interface SourceMeterProbe {
  batches: { channel: number; ids: string[]; maxChannels: number | undefined }[];
  checked: string[];
  hold: boolean;
  wide: boolean;
  release?: () => void;
}

test.describe('source audio meters', () => {
  test.use({
    playoutSources: {
      ...E2E_PLAYOUT,
      media: [
        {
          id: 'm-meter-silent',
          name: 'Meter fixture still',
          clip: 'D:/Media Library/silent.png',
          type: 'still',
        },
        {
          id: 'm-meter-sound',
          name: 'Meter fixture sound clip',
          clip: 'D:/Media Library/sound.mov',
          type: 'video',
        },
        ...(E2E_PLAYOUT.media ?? []),
      ],
    },
  });

  test('picker and Setup show current input levels independently of Check input', async ({
    app,
  }) => {
    const page = app.page;
    await page.setViewportSize({ width: 1280, height: 900 });
    const dialog = await openDefaults(app);
    await page.evaluate(() => {
      const capabilities = window.cg.auth.capabilities();
      if (capabilities === null) throw new Error('Expected station capabilities');
      window.cg.auth.capabilities = () => ({ ...capabilities, sourcePresence: true });
      window.cg.link.status = () => 'live';
      window.cg.sources.presence = ({ sourceIds }) =>
        Promise.resolve({
          engines: ['A', 'B'],
          sources: Object.fromEntries(
            sourceIds.map((id) => [
              id,
              id === 'in-studio-1'
                ? { A: 'present', B: 'missing' }
                : id === 'in-input-4'
                  ? { A: 'missing', B: 'present' }
                  : id === 'md-m-meter-sound'
                    ? { A: 'present', B: 'present' }
                    : {},
            ]),
          ),
        });
      const state: SourceMeterProbe = { batches: [], checked: [], hold: false, wide: false };
      Object.assign(window, { sourceMeterTest: state });
      window.cg.sourcePreviews.audioLevels = ({ channel, sourceIds, maxChannels }) => {
        state.batches.push({ channel, ids: sourceIds, maxChannels });
        if (state.hold) {
          return new Promise((resolve) => {
            state.release = () => resolve({ readings: [] });
          });
        }
        const dbFs = [-21, -17, -39, -48, -9, -57];
        if (state.wide) dbFs.push(...Array.from({ length: 26 }, () => -30));
        return Promise.resolve({
          readings: sourceIds.map((sourceId) =>
            sourceId === 'in-studio-1'
              ? {
                  sourceId,
                  state: 'measured',
                  dbFs,
                  validForMs: 300,
                }
              : {
                  sourceId,
                  state:
                    sourceId === 'in-studio-2'
                      ? 'no-audio'
                      : sourceId === 'in-studio-3'
                        ? 'has-audio'
                        : 'unknown',
                },
          ),
        });
      };
      const startCheck = window.cg.livePreview.start;
      window.cg.livePreview.start = (request) => {
        state.checked.push(request.sourceId);
        return startCheck(request);
      };
    });
    const readState = () =>
      page.evaluate(() => {
        const { batches, checked, release } = (
          window as unknown as { sourceMeterTest: SourceMeterProbe }
        ).sourceMeterTest;
        return { batches, checked, pending: release !== undefined };
      });
    const field = dialog.locator('[data-defaults-select="l-1"]');
    await field.click();
    const panel = picker(page);
    const controls = '[data-source-audio-meter]';
    const inputRow = (id: string) =>
      panel.locator('.cg-vlist-action-row', { has: page.locator(`[data-picker-input="${id}"]`) });
    const meter = (id: string) => inputRow(id).locator(controls);
    const peak = meter('in-studio-1');
    const rails = peak.locator('[data-input-meter-channel]');
    const expectAttached = async (locator: typeof peak): Promise<void> => {
      const geometry = await locator.evaluate((element) => {
        const meterBox = element.getBoundingClientRect();
        const picture = element.previousElementSibling?.getBoundingClientRect();
        if (picture === undefined) throw new Error('An input meter must have its own picture');
        return {
          gap: meterBox.left - picture.right,
          dy: meterBox.top - picture.top,
          heightDifference: meterBox.height - picture.height,
        };
      });
      expect(Math.abs(geometry.gap)).toBeLessThan(0.5);
      expect(Math.abs(geometry.dy)).toBeLessThan(0.5);
      expect(Math.abs(geometry.heightDifference)).toBeLessThan(0.5);
    };
    await expect(peak).toHaveAccessibleName('Studio 1 · Audio peak -9 dBFS');
    await expect(panel.locator('[data-picker-input="in-studio-1"]')).toHaveAccessibleName(
      'Studio 1',
    );
    const presence = (row: Locator, server: 'A' | 'B') =>
      row.locator('[data-source-presence-server="' + server + '"]');
    await expect(presence(inputRow('in-studio-1'), 'A')).toHaveAttribute(
      'data-source-presence-state',
      'present',
    );
    await expect(presence(inputRow('in-studio-1'), 'B')).toHaveAttribute(
      'title',
      'Server B: unavailable',
    );
    await expect(presence(inputRow('in-studio-2'), 'B')).toHaveAttribute(
      'data-source-presence-state',
      'unknown',
    );
    await expect(panel.locator('[data-picker-input="in-studio-1"]')).toHaveAccessibleDescription(
      'Server A: available. Server B: unavailable',
    );
    await expect(rails).toHaveCount(6);
    const mappedClips = [
      /^inset\(35%/,
      /^inset\(28\.33/,
      /^inset\(65%/,
      /^inset\(80%/,
      /^inset\(15%/,
      /^inset\(95%/,
    ];
    for (const [index, expected] of mappedClips.entries()) {
      await expect(rails.nth(index)).toHaveAttribute('data-input-meter-channel', String(index + 1));
      await expect(rails.nth(index).locator('.cg-input-meter__level')).toHaveCSS(
        'clip-path',
        expected,
      );
    }
    const columns = await rails.evaluateAll((nodes) =>
      nodes.map((node) => {
        const box = node.getBoundingClientRect();
        return { x: box.x, width: box.width };
      }),
    );
    for (const [index, column] of columns.entries()) {
      if (index === 0) continue;
      const previous = columns[index - 1]!;
      expect(column.width).toBeCloseTo(previous.width, 1);
      expect(column.x).toBeCloseTo(previous.x + previous.width + 1, 1);
    }
    await expect(peak).toHaveCSS('column-gap', '1px');
    await expectAttached(peak);
    const bounds = await peak.boundingBox();
    if (bounds === null) throw new Error('Visible source meter has no size');
    expect(bounds.width).toBeLessThanOrEqual(32);
    expect(bounds.height).toBeGreaterThan(24);
    await test.info().attach('source-meter-size', {
      body: `${String(bounds.width)} × ${String(bounds.height)} px`,
      contentType: 'text/plain',
    });
    await expect(meter('in-studio-2')).toHaveAttribute('title', 'No audio stream');
    await expect(meter('in-studio-2')).toHaveCSS('border-top-style', 'dashed');
    await expect(meter('in-studio-2').locator('[data-input-meter-channel]')).toHaveCount(2);
    await expect(meter('in-input-4')).toHaveAttribute('title', 'Audio level unavailable');
    await expect(panel.locator('[data-picker-input="in-input-4"]')).toContainText('Unavailable');
    const initial = await readState();
    expect(
      initial.batches.every(({ channel, maxChannels }) => channel === 1 && maxChannels === 32),
    ).toBe(true);
    // A source unavailable on A can still supply a read-only preview/meter from B.
    expect(initial.batches.flatMap(({ ids }) => ids)).toContain('in-input-4');
    await expect(presence(inputRow('in-input-4'), 'B')).toHaveAttribute(
      'data-source-presence-state',
      'present',
    );
    await expect(field).toHaveAttribute('data-picker-value', '');
    expect(initial.checked).toEqual([]);

    await page.evaluate(() => {
      (window as unknown as { sourceMeterTest: SourceMeterProbe }).sourceMeterTest.hold = true;
    });
    await expect.poll(async () => (await readState()).pending).toBe(true);
    await expect(peak).toHaveAttribute('title', 'Audio level unavailable');
    await expect(rails).toHaveCount(6);
    for (const rail of await rails.all()) {
      await expect(rail.locator('.cg-input-meter__level')).toHaveCSS(
        'clip-path',
        'inset(100% 0px 0px)',
      );
    }
    await page.evaluate(() => {
      const state = (window as unknown as { sourceMeterTest: SourceMeterProbe }).sourceMeterTest;
      state.hold = false;
      state.release?.();
      delete state.release;
    });
    await expect(peak).toHaveAttribute('title', 'Audio peak -9 dBFS');

    // Stereo and multi-channel meters share a reserved area at the right of the List view.
    await panel.getByRole('button', { name: 'Switch to list view' }).click();
    const peakRow = inputRow('in-studio-1');
    const silentPickerMeter = meter('in-studio-2');
    const silentPickerRow = inputRow('in-studio-2');
    const pictureBox = (row: Locator) => row.locator('[data-input-thumbnail]').boundingBox();
    const expectPictureEdgesAligned = async (left: Locator, right: Locator) => {
      const [a, b] = await Promise.all([pictureBox(left), pictureBox(right)]);
      expect(a).not.toBeNull();
      expect(b).not.toBeNull();
      expect(a!.x).toBeCloseTo(b!.x, 1);
      expect(a!.x + a!.width).toBeCloseTo(b!.x + b!.width, 1);
    };
    await expectPictureEdgesAligned(peakRow, silentPickerRow);
    await expectAttached(peak);
    await expectAttached(silentPickerMeter);

    const normal = await silentPickerRow.evaluate((row) => getComputedStyle(row).backgroundColor);
    await silentPickerRow.locator('[data-picker-input]').hover();
    const highlighted = await silentPickerRow.evaluate(
      (row) => getComputedStyle(row).backgroundColor,
    );
    expect(highlighted).not.toBe(normal);
    await peakRow.locator('[data-input-thumbnail]').hover();
    await expect(peakRow).toHaveCSS('background-color', highlighted);
    await expect(silentPickerRow).toHaveCSS('background-color', normal);
    await expect(field).toHaveAttribute('data-picker-value', '');
    expect((await readState()).checked).toEqual([]);

    const source = panel.locator('[data-picker-input="in-studio-1"]');
    await source.click();
    await expect(source).toHaveAttribute('aria-selected', 'true');
    await expect(field).toHaveAttribute('data-picker-value', '');
    await panel.getByRole('button', { name: 'Select', exact: true }).click();
    await expect(presence(field, 'B')).toHaveAttribute('title', 'Server B: unavailable');
    const fieldMeter = field.locator(controls);
    await expect(fieldMeter).toHaveAttribute('data-input-meter-orientation', 'vertical');
    await expect(fieldMeter.locator('[data-input-meter-channel]')).toHaveCount(6);
    // The closed field places a compact meter beside the source name; only list/grid rows have a picture.
    const expectCompactMeter = async (): Promise<void> => {
      await expect(field.locator('[data-input-thumbnail], img, video')).toHaveCount(0);
      const [name, bars, badge] = await Promise.all([
        field.locator('.cg-source-label__name').boundingBox(),
        fieldMeter.boundingBox(),
        field.locator('[data-source-presence-server="A"]').boundingBox(),
      ]);
      if (!name || !bars || !badge) throw new Error('Missing name, compact meter or server badge');
      expect(bars.x).toBeGreaterThanOrEqual(name.x + name.width - 0.5);
      expect(bars.x - (name.x + name.width)).toBeLessThan(8);
      expect(bars.x + bars.width).toBeLessThanOrEqual(badge.x + 0.5);
      expect(bars.height).toBeGreaterThan(0);
    };
    await expectCompactMeter();
    await page.evaluate(() => {
      (window as unknown as { sourceMeterTest: SourceMeterProbe }).sourceMeterTest.wide = true;
    });
    const comboRails = fieldMeter.locator('[data-input-meter-channel]');
    await expect(comboRails).toHaveCount(32);
    await expect(comboRails.last()).toHaveAttribute('data-input-meter-channel', '32');
    await expect(comboRails.last().locator('.cg-input-meter__level')).toHaveCSS(
      'clip-path',
      'inset(50% 0px 0px)',
    );
    await expectCompactMeter();
    const comboBounds = (await fieldMeter.boundingBox())!;
    expect(comboBounds.width).toBeLessThanOrEqual(80);
    const fieldBounds = (await field.boundingBox())!;
    expect(comboBounds.x + comboBounds.width).toBeLessThan(fieldBounds.x + fieldBounds.width);
    await field.click();
    await panel.getByRole('tab', { name: /^Media/ }).click();
    await panel.getByRole('textbox', { name: 'Search media' }).fill('Meter fixture');
    const still = panel.locator('[data-picker-media="md-m-meter-silent"]');
    const clip = panel.locator('[data-picker-media="md-m-meter-sound"]');
    await expect(still).toBeVisible();
    await expect(clip).toBeVisible();
    await expect(presence(clip, 'B')).toHaveAttribute('title', 'Server B: available');
    await expect(still.locator(controls)).toHaveCount(0);
    await expect(clip.locator(controls)).toHaveCount(0);
    await clip.click();
    await expect(clip).toHaveAttribute('aria-selected', 'true');
    await expect(field).toHaveAttribute('data-picker-value', 'in-studio-1');
    await panel.getByRole('button', { name: 'Select', exact: true }).click();
    await expect(field).toHaveAttribute('data-picker-value', 'md-m-meter-sound');
    await expect(fieldMeter).toHaveCount(0);
    expect((await readState()).batches.flatMap(({ ids }) => ids)).not.toContain(
      'md-m-meter-silent',
    );
    expect((await readState()).batches.flatMap(({ ids }) => ids)).not.toContain('md-m-meter-sound');
    expect((await readState()).checked).toEqual([]);

    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await app.openStationSetupAt('Live sources');
    const sources = page.getByRole('region', { name: 'Inputs from the Playout' });
    const setupMeter = sources.getByRole('img', { name: 'Studio 1 · Audio peak -9 dBFS' });
    await expect(setupMeter).toBeVisible();
    await expect(setupMeter.locator('[data-input-meter-channel]')).toHaveCount(32);
    await expect(
      sources.getByRole('img', { name: 'Server A: available. Server B: unavailable' }),
    ).toBeVisible();
    await expectAttached(setupMeter);
    const silent = sources.getByRole('img', { name: 'Studio 2 · No audio stream' });
    const withoutLevel = sources.getByRole('img', {
      name: 'Studio 3 · Audio stream present, level unavailable',
    });
    await expect(silent).toBeVisible();
    const neutralBorder = await silent.evaluate((el) => getComputedStyle(el).borderTopColor);
    await expect(withoutLevel).toHaveCSS('border-top-color', neutralBorder);
    await page.getByRole('button', { name: 'Switch to list view' }).click();
    const setupRow = (meterName: string) =>
      sources.locator('[data-source-input]', { has: page.getByRole('img', { name: meterName }) });
    await expectPictureEdgesAligned(
      setupRow('Studio 1 · Audio peak -9 dBFS'),
      setupRow('Studio 2 · No audio stream'),
    );
    await expectAttached(setupMeter);
    await expectAttached(silent);
    expect((await readState()).checked).toEqual([]);
  });
});

test.describe('live source thumbnails', () => {
  test.use({
    playoutSources: {
      ...E2E_PLAYOUT,
      inputs: {
        ...E2E_PLAYOUT.inputs,
        inputs: [
          ...E2E_PLAYOUT.inputs.inputs,
          {
            id: 'fixture-playlist',
            name: 'Clean Playlist',
            casparHost: '127.0.0.1',
            producer: { kind: 'route', channel: 1, layer: 7 },
            available: true,
            playlistOf: { casparHost: '127.0.0.1', casparChannel: 1 },
            compatibleChannels: [{ casparHost: '127.0.0.1', casparChannel: 1 }],
          },
          ...Array.from({ length: 6 }, (_, index) => ({
            id: `extra-${index + 1}`,
            name: `Extra ${index + 1}`,
            producer: { kind: 'ndi', source: `Extra ${index + 1}` },
          })),
        ],
      },
    },
  });

  test('only visible rows request pictures and filtering or closing drops thumbnail demand', async ({
    app,
  }) => {
    const page = app.page;
    const dialog = await openDefaults(app);
    const liveJpeg = FRAME_A.toString('base64');
    const playlistJpeg = FRAME_B.toString('base64');
    await page.evaluate(
      ({ liveJpeg, playlistJpeg }) => {
        const batches: { channel: number; ids: string[]; time: number }[] = [];
        const state = { batches, checks: 0 };
        const firstPicture = new Promise<void>((resolve) => {
          Object.assign(window, { allowFirstInputPicture: resolve });
        });
        Object.assign(window, { sourcePreviewTest: state });
        window.cg.sourcePreviews = {
          pvw: () => Promise.resolve({ frames: [] }),
          thumbnails: async ({ channel, sourceIds }) => {
            batches.push({ channel, ids: sourceIds, time: performance.now() });
            await firstPicture;
            return {
              frames: sourceIds.map((sourceId) => ({
                sourceId,
                signal:
                  sourceId === 'in-studio-2'
                    ? 'absent'
                    : sourceId === 'in-fixture-playlist'
                      ? 'unknown'
                      : 'present',
                jpegBase64: sourceId === 'in-fixture-playlist' ? playlistJpeg : liveJpeg,
                width: 64,
                height: 36,
              })),
            };
          },
        };
        const start = window.cg.livePreview.start;
        window.cg.livePreview.start = (request) => {
          state.checks++;
          return start(request);
        };
      },
      { liveJpeg, playlistJpeg },
    );
    await page.clock.install();
    const readState = () =>
      page.evaluate(
        () =>
          (
            window as unknown as {
              sourcePreviewTest: {
                batches: { channel: number; ids: string[]; time: number }[];
                checks: number;
              };
            }
          ).sourcePreviewTest,
      );
    expect(await readState()).toEqual({ batches: [], checks: 0 });
    const field = dialog.locator('[data-defaults-select="l-1"]');
    await field.click();
    const panel = picker(page);
    const tile = (id: string) =>
      panel
        .locator('.cg-vlist-action-row', { has: page.locator(`[data-picker-input="${id}"]`) })
        .locator('[data-input-thumbnail]');
    const live = tile('in-studio-1').locator('img');
    const playlist = tile('in-fixture-playlist').locator('img');
    await expect(tile('in-studio-1')).toHaveText('Loading preview…');
    await expect(tile('in-fixture-playlist')).toHaveText('Loading preview…');
    await page.evaluate(() => {
      (window as unknown as { allowFirstInputPicture: () => void }).allowFirstInputPicture();
    });
    await expect(live).toHaveAttribute('src', `data:image/jpeg;base64,${liveJpeg}`);
    await expect(playlist).toHaveAttribute('src', `data:image/jpeg;base64,${playlistJpeg}`);
    await expect(
      tile('in-fixture-playlist').locator('..').locator('[data-input-meter-channel]'),
    ).toHaveCount(2);
    expect(
      await live.evaluate(async (image: HTMLImageElement) => {
        await image.decode();
        return image.naturalWidth;
      }),
    ).toBe(64);
    await expect(tile('in-studio-2')).toHaveText('No signal');
    await expect(tile('in-studio-2').locator('img')).toHaveCount(0);
    const { batches: initial } = await readState();
    expect(initial[0]?.channel).toBe(1);
    expect(initial[0]?.ids).toEqual(expect.arrayContaining(['in-studio-1', 'in-fixture-playlist']));
    expect(initial.flatMap((batch) => batch.ids)).not.toContain('in-extra-6');

    await panel.getByRole('textbox', { name: 'Filter inputs' }).fill('Extra 6');
    await expect(tile('in-extra-6').locator('img')).toBeVisible();
    const { batches, checks } = await readState();
    expect(batches.at(-1)?.ids).toEqual(['in-extra-6']);
    expect(batches.every((batch) => batch.ids.length <= 8)).toBe(true);
    expect(
      batches.every(
        (batch, index) => index === 0 || batch.time - (batches[index - 1]?.time ?? 0) >= 999,
      ),
    ).toBe(true);
    expect(checks).toBe(0);
    await expect(field).toHaveAttribute('data-picker-value', '');

    await page.keyboard.press('Escape');
    await expect(panel).toHaveCount(0);
    const closed = await readState();
    await page.clock.runFor(1_100);
    expect(await readState()).toEqual(closed);
  });
});

test('🔴 the owner’s take: a plate on an input and a plate on a media item — it plays, and Plate inputs name both', async ({
  app,
}) => {
  const page = app.page;
  await registerTemplate(page);
  const row = await app.loadTemplate(TPL);
  await app.selectLayerRow(row);

  const looks = app.inspector.locator('[aria-label="Plate inputs"]');
  await app.chooseSource(looks.locator('[data-look-binding="two:l-1"]'), { input: 'Studio 1' });
  await app.chooseSource(looks.locator('[data-look-binding="two:l-2"]'), {
    media: 'خبر ۱۴۰۵',
    search: 'خبر',
  });
  await app.applyEdits();

  await app.layerRow(row).getByRole('button', { name: 'PLAY' }).click();
  await expect(app.layerRow(row).getByText('ON AIR')).toBeVisible({ timeout: 3000 });

  // Each field names its source by NAME, with its own icon — the input's cable, the clip's film
  // and length — and never an id or an address.
  const first = looks.locator('[data-look-binding="two:l-1"] [data-source-label="input"]');
  await expect(first.locator('.cg-source-label__name')).toHaveText('Studio 1');
  await expect(first.locator('.lucide-cable')).toHaveCount(1);
  const second = looks.locator('[data-look-binding="two:l-2"] [data-source-label="media"]');
  await expect(second.locator('.cg-source-label__name')).toHaveText('خبر ۱۴۰۵');
  await expect(second.locator('.lucide-film')).toHaveCount(1);
  await expect(second.locator('.cg-source-label__meta')).toHaveText('17:39');
  await expect(looks).not.toContainText('md-m-khabar');
});

test('Media file preview decodes the original network Range stream on one Play', async ({
  app,
}, testInfo) => {
  const ffmpeg = process.env.CG_E2E_FFMPEG;
  const expectedDuration = ffmpeg ? '0:10' : '0:04';
  const fixture = ffmpeg
    ? testInfo.outputPath('network-original.mkv')
    : new URL('./fixtures/seek-safe-64x64.webm', import.meta.url);
  if (ffmpeg && typeof fixture === 'string') {
    // Keep the portable WebM fixture for CI. A native Edge smoke can generate the same
    // H.264/AAC Matroska container that Playout conservatively classifies for proxy.
    await mkdir(testInfo.outputDir, { recursive: true });
    await promisify(execFile)(ffmpeg, [
      '-hide_banner',
      '-loglevel',
      'error',
      '-y',
      '-f',
      'lavfi',
      '-i',
      'testsrc2=size=64x64:rate=10:duration=10',
      '-f',
      'lavfi',
      '-i',
      'sine=frequency=440:sample_rate=48000:duration=10',
      '-c:v',
      'libx264',
      '-preset',
      'ultrafast',
      '-g',
      '10',
      '-c:a',
      'aac',
      fixture,
    ]);
  }
  const clip = await readFile(fixture);
  const ranges: string[] = [];
  let posterReads = 0;
  const server = createServer((request, response) => {
    const pathname = new URL(request.url ?? '/', 'http://preview.test').pathname;
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('Access-Control-Allow-Origin', '*');
    if (pathname === '/poster') {
      posterReads++;
      response.setHeader('Content-Type', 'image/jpeg');
      response.end(FRAME_A);
      return;
    }
    response.setHeader('Content-Type', ffmpeg ? 'video/x-matroska' : 'video/webm');
    response.setHeader('Accept-Ranges', 'bytes');
    const range = request.headers.range;
    if (range !== undefined) {
      ranges.push(range);
      const match = /^bytes=(\d+)-(\d*)$/.exec(range);
      const start = Number(match?.[1]);
      const end = match?.[2] ? Math.min(Number(match[2]), clip.length - 1) : clip.length - 1;
      if (match === null || start > end || start >= clip.length) {
        response.writeHead(416, { 'Content-Range': `bytes */${String(clip.length)}` });
        response.end();
        return;
      }
      response.writeHead(206, {
        'Content-Range': `bytes ${String(start)}-${String(end)}/${String(clip.length)}`,
        'Content-Length': end - start + 1,
      });
      response.end(clip.subarray(start, end + 1));
      return;
    }
    response.setHeader('Content-Length', clip.length);
    response.end(clip);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (address === null || typeof address === 'string')
    throw new Error('preview server has no port');
  const origin = `http://127.0.0.1:${String(address.port)}`;
  const page = app.page;
  try {
    await page.getByRole('button', { name: 'Enter app fullscreen', exact: true }).click();
    const appFullscreen = () =>
      page.evaluate(() => document.fullscreenElement === document.documentElement);
    await expect.poll(appFullscreen).toBe(true);
    const defaults = await openDefaults(app);
    const field = defaults.locator('[data-defaults-select="l-1"]');
    await page.evaluate((origin) => {
      let resumeFirstOpen = (): void => undefined;
      const firstOpen = new Promise<void>((resolve) => {
        resumeFirstOpen = resolve;
      });
      const state = {
        sessions: [] as string[],
        closes: [] as string[],
        commands: 0,
        proxyFallbacks: 0,
        violations: [] as string[],
        engine: 'B' as 'A' | 'B',
        sessionEngines: {} as Record<string, 'A' | 'B'>,
        resumeFirstOpen,
      };
      Object.assign(window, { filePreviewTest: state });
      document.addEventListener('securitypolicyviolation', (event) => {
        state.violations.push(event.violatedDirective);
      });
      window.cg.sourcePreviews.mediaOpen = async ({ previewId, tryNetworkOriginal }) => {
        if (tryNetworkOriginal !== true) state.proxyFallbacks++;
        if (previewId !== undefined && state.sessionEngines[previewId] !== state.engine)
          return { state: 'unavailable', recovery: 'target-changed' };
        const id = previewId ?? crypto.randomUUID();
        if (previewId === undefined) {
          state.sessions.push(id);
          state.sessionEngines[id] = state.engine;
          if (state.sessions.length === 1) await firstOpen;
        }
        return {
          state: 'ready',
          previewId: id,
          playbackMode: tryNetworkOriginal === true ? 'network-original' : 'proxy',
          videoUrl: `${origin}/video?ticket=${id}`,
          posterUrl: `${origin}/poster?ticket=${id}`,
          durationMs: 10_000,
          engine: state.engine,
          host: '192.0.2.43',
        };
      };
      window.cg.sourcePreviews.mediaClose = async ({ previewId }) => {
        state.closes.push(previewId);
        return { closed: true };
      };
      const take = window.cg.stack.take;
      window.cg.stack.take = (request) => {
        state.commands++;
        return take(request);
      };
      const update = window.cg.stack.update;
      window.cg.stack.update = (request) => {
        state.commands++;
        return update(request);
      };
    }, origin);
    const state = () =>
      page.evaluate(
        () =>
          (
            window as unknown as {
              filePreviewTest: {
                sessions: string[];
                closes: string[];
                commands: number;
                proxyFallbacks: number;
                violations: string[];
              };
            }
          ).filePreviewTest,
      );
    await page.clock.install();
    await field.click();
    const panel = picker(page);
    await panel.getByRole('tab', { name: /^Media/ }).click();
    await panel.getByRole('textbox', { name: 'Search media' }).fill('Studio');
    const play = panel.getByRole('button', { name: 'Preview · Studio 1' });
    expect((await play.boundingBox())?.width).toBeGreaterThanOrEqual(40);
    await play.click();
    const preview = panel.locator('[data-media-file-preview]');
    const video = preview.locator('video');
    const poster = preview.locator('img');
    const seek = preview.getByRole('slider', { name: 'Preview position' });
    const time = preview.locator('.cg-source-media-preview__time');
    const transport = preview.locator('.cg-source-media-preview__transport');
    await expect(time).toBeVisible();
    await expect(time).toHaveText(/^0:00\s*\/\s*0:42$/);
    await expect(seek).toHaveClass(/\bcg-source-media-preview__seek\b/);
    await expect(seek).toHaveCSS('--preview-played', '0%');
    await expect(seek).toHaveCSS('--preview-played-ink', '#ff514d');
    await expect(seek).toHaveCSS('--preview-track-height', '3px');
    const buttons = await transport.getByRole('button').evaluateAll((elements) =>
      elements.map((element) => {
        const { width, height } = element.getBoundingClientRect();
        return { width, height };
      }),
    );
    expect(buttons).toHaveLength(4);
    for (const { width, height } of buttons) {
      expect(width).toBeGreaterThanOrEqual(32);
      expect(height).toBeGreaterThanOrEqual(32);
      expect(width).toBeCloseTo(buttons[0]!.width);
      expect(height).toBeCloseTo(buttons[0]!.height);
    }
    await expect(preview.getByRole('status')).toHaveText('Loading preview…');
    await expect(preview.getByRole('status')).toBeVisible();
    await expect.poll(() => state().then((value) => value.sessions.length)).toBe(1);
    await page.evaluate(() => {
      (
        window as unknown as { filePreviewTest: { resumeFirstOpen(): void } }
      ).filePreviewTest.resumeFirstOpen();
    });
    await expect(video).toBeVisible();
    await expect
      .poll(() => video.evaluate((element) => (element as HTMLVideoElement).currentTime))
      .toBeGreaterThan(0);
    expect(await video.evaluate((element) => (element as HTMLVideoElement).videoWidth)).toBe(64);
    expect(await video.evaluate((element) => (element as HTMLVideoElement).muted)).toBe(true);
    await expect(preview.getByTitle('Server B · Original file over network')).toBeVisible();
    await expect
      .poll(() => poster.evaluate((element) => (element as HTMLImageElement).naturalWidth))
      .toBe(64);
    expect(ranges.length).toBeGreaterThan(0);
    expect(
      (await state()).violations.filter((directive) => /media-src|default-src/.test(directive)),
    ).toEqual([]);
    const player = await video.elementHandle();
    const beforeFullscreen = await state();
    const beforeFullscreenTime = await video.evaluate(
      (element) => (element as HTMLVideoElement).currentTime,
    );
    await transport.getByRole('button', { name: 'Fullscreen preview', exact: true }).click();
    await expect(preview.locator('video')).toBeVisible();
    await expect(time).toBeVisible();
    await expect(time).toHaveText(new RegExp(`^0:\\d{2}\\s*/\\s*${expectedDuration}$`));
    await expect
      .poll(() => preview.evaluate((element) => document.fullscreenElement === element))
      .toBe(true);
    expect(
      await video.evaluate((element) => {
        const picture = element.parentElement!.getBoundingClientRect();
        const media = element.getBoundingClientRect();
        return (
          Math.abs(picture.width - media.width) <= 2 &&
          Math.abs(picture.height - media.height) <= 2 &&
          getComputedStyle(element).objectFit === 'contain'
        );
      }),
    ).toBe(true);
    await expect
      .poll(() => video.evaluate((element) => (element as HTMLVideoElement).currentTime))
      .toBeGreaterThan(beforeFullscreenTime);
    const closeFullscreen = preview.getByRole('button', { name: 'Close fullscreen preview' });
    await expect(closeFullscreen).toBeFocused();
    const corner = await closeFullscreen.evaluate((button) => {
      const frame = button.closest('section')!.getBoundingClientRect();
      const control = button.getBoundingClientRect();
      return { top: control.top - frame.top, right: frame.right - control.right };
    });
    expect(corner.top).toBeGreaterThanOrEqual(0);
    expect(corner.top).toBeLessThanOrEqual(32);
    expect(corner.right).toBeGreaterThanOrEqual(0);
    expect(corner.right).toBeLessThanOrEqual(32);
    await closeFullscreen.click();
    await expect.poll(appFullscreen).toBe(true);
    const enterFullscreen = transport.getByRole('button', {
      name: 'Fullscreen preview',
      exact: true,
    });
    await expect(enterFullscreen).toBeFocused();
    await expect(panel).toBeVisible();
    expect(await video.evaluate((element, original) => element === original, player)).toBe(true);
    expect((await state()).sessions).toEqual(beforeFullscreen.sessions);
    expect((await state()).closes).toEqual(beforeFullscreen.closes);
    await enterFullscreen.click();
    await expect(closeFullscreen).toBeFocused();
    await page.keyboard.press('Space');
    await expect(video).toHaveJSProperty('paused', true);
    await expect(closeFullscreen).toBeFocused();
    await page.keyboard.press('Space');
    await expect(video).toHaveJSProperty('paused', false);
    await page.keyboard.press('Escape');
    await expect.poll(appFullscreen).toBe(true);
    await expect(panel).toBeVisible();
    await expect(enterFullscreen).toBeFocused();
    await page.keyboard.press('Space');
    await expect(video).toHaveJSProperty('paused', true);
    const pausedAt = await video.evaluate((element) => (element as HTMLVideoElement).currentTime);
    await page.waitForTimeout(150);
    expect(
      await video.evaluate((element) => (element as HTMLVideoElement).currentTime),
    ).toBeCloseTo(pausedAt, 1);
    await preview.getByRole('button', { name: 'Listen to preview' }).click();
    expect(await video.evaluate((element) => (element as HTMLVideoElement).muted)).toBe(false);
    const volume = preview.getByRole('slider', { name: 'Preview volume' });
    await volume.press('Home');
    await expect(video).toHaveJSProperty('volume', 0);
    await volume.press('ArrowRight');
    await expect(volume).toHaveAttribute('aria-valuetext', '1%');
    await expect(video).toHaveJSProperty('volume', 0.01);
    const bounds = await seek.boundingBox();
    if (bounds === null) throw new Error('the file preview must expose a seek bar');
    expect(bounds.height).toBeGreaterThanOrEqual(20);
    const y = bounds.y + bounds.height / 2;
    await page.mouse.move(bounds.x + bounds.width / 4, y);
    await page.mouse.down();
    await page.mouse.move(bounds.x + bounds.width * 0.75, y, { steps: 6 });
    await page.mouse.up();
    const duration = await video.evaluate((element) => (element as HTMLVideoElement).duration);
    await expect
      .poll(() => video.evaluate((element) => (element as HTMLVideoElement).currentTime))
      .toBeGreaterThan(duration / 2);
    const seekSeconds = ffmpeg ? '[6-8]' : '[2-4]';
    await expect(time).toHaveText(new RegExp(`^0:0${seekSeconds}\\s*/\\s*${expectedDuration}$`));
    await expect
      .poll(() =>
        seek.evaluate((element) =>
          Number.parseFloat(getComputedStyle(element).getPropertyValue('--preview-played')),
        ),
      )
      .toBeGreaterThan(50);
    const readsBeforeStop = posterReads;
    await preview.getByRole('button', { name: 'Stop preview' }).click();
    await expect(seek).toHaveValue('0');
    await expect(seek).toHaveCSS('--preview-played', '0%');
    await expect(time).toHaveText(`0:00 / ${expectedDuration}`);
    await expect(poster).toBeVisible();
    expect(posterReads).toBe(readsBeforeStop);
    expect((await state()).closes).toHaveLength(1);
    await preview.getByRole('button', { name: 'Play preview' }).click();
    await expect.poll(() => state().then((value) => value.sessions.length)).toBe(2);
    await expect(video).toBeVisible();
    await video.evaluate((element) => {
      (element as HTMLVideoElement).currentTime = 2.5;
    });
    await expect
      .poll(() => video.evaluate((element) => (element as HTMLVideoElement).currentTime))
      .toBeGreaterThanOrEqual(2.5);
    for (const engine of ['A', 'B'] as const) {
      const before = await state();
      const position = await video.evaluate((element) => (element as HTMLVideoElement).currentTime);
      await page.evaluate((engine) => {
        const state = (window as unknown as { filePreviewTest: { engine: 'A' | 'B' } })
          .filePreviewTest;
        state.engine = engine;
      }, engine);
      await page.clock.fastForward(15_000);
      await expect
        .poll(() => state().then((value) => value.sessions.length))
        .toBe(before.sessions.length + 1);
      await expect(video).toBeVisible();
      await expect(video).toHaveJSProperty('paused', false);
      await expect(video).toHaveJSProperty('muted', false);
      await expect(video).toHaveJSProperty('volume', 0.01);
      await expect(video).toHaveJSProperty('videoWidth', 64);
      await expect
        .poll(() => video.evaluate((element) => (element as HTMLVideoElement).currentTime))
        .toBeGreaterThanOrEqual(position);
      expect((await state()).closes).toContain(before.sessions.at(-1));
    }
    await expect(field).toHaveAttribute('data-picker-value', '');
    await panel.getByRole('button', { name: 'Cancel', exact: true }).click();
    const final = await state();
    expect(final.closes).toEqual(final.sessions);
    expect(final.commands).toBe(0);
    expect(final.proxyFallbacks).toBe(0);
    await expect(field).toHaveAttribute('data-picker-value', '');
    await defaults.getByRole('button', { name: 'Cancel', exact: true }).click();
    await page.getByRole('button', { name: 'Exit app fullscreen', exact: true }).click();
    await expect.poll(() => page.evaluate(() => document.fullscreenElement === null)).toBe(true);
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
  }
});

test('one Play action per clip survives delayed proxy preparation in the same grid or list dialog', async ({
  app,
}) => {
  const clip = await readFile(new URL('./fixtures/seek-safe-64x64.webm', import.meta.url));
  const server = createServer((request, response) => {
    response.setHeader('Access-Control-Allow-Origin', '*');
    response.setHeader('Cache-Control', 'no-store');
    if (request.url?.startsWith('/poster')) {
      response.setHeader('Content-Type', 'image/jpeg');
      response.end(FRAME_A);
      return;
    }
    response.setHeader('Content-Type', 'video/webm');
    response.setHeader('Accept-Ranges', 'bytes');
    const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.range ?? '');
    const start = Number(range?.[1] ?? 0);
    const end = range?.[2] ? Math.min(Number(range[2]), clip.length - 1) : clip.length - 1;
    if (start > end || start >= clip.length) {
      response.writeHead(416, { 'Content-Range': `bytes */${clip.length}` });
      response.end();
      return;
    }
    response.writeHead(range === null ? 200 : 206, {
      ...(range === null ? {} : { 'Content-Range': `bytes ${start}-${end}/${clip.length}` }),
      'Content-Length': end - start + 1,
    });
    response.end(clip.subarray(start, end + 1));
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (address === null || typeof address === 'string') throw new Error('Missing preview server');
  const origin = `http://127.0.0.1:${address.port}`;
  try {
    const defaults = await openDefaults(app);
    const field = defaults.locator('[data-defaults-select="l-1"]');
    const page = app.page;
    await page.evaluate((origin) => {
      const state = {
        opens: 0,
        closes: 0,
        writes: 0,
        requests: [] as { sourceId: string; prepare: boolean }[],
      };
      Object.assign(window, { singlePlayProof: state });
      const requestsByLease = new Map<string, number>();
      window.cg.sourcePreviews.mediaOpen = async ({ sourceId, previewId, prepare }) => {
        state.requests.push({ sourceId, prepare: prepare === true });
        await new Promise((resolve) => setTimeout(resolve, 250));
        const lease = previewId ?? crypto.randomUUID();
        if (previewId === undefined) state.opens++;
        const prepares = (requestsByLease.get(lease) ?? 0) + (prepare === true ? 1 : 0);
        requestsByLease.set(lease, prepares);
        const common = {
          previewId: lease,
          durationMs: 10_000,
          posterUrl: `${origin}/poster`,
          engine: 'B' as const,
        };
        const waitsForCapacity = sourceId === 'md-m-clip-002' || sourceId === 'md-m-clip-007';
        if (prepare !== true || prepares <= (waitsForCapacity ? 2 : 1)) {
          return {
            ...common,
            state: 'preparing',
            ...(waitsForCapacity && prepare === true
              ? { message: 'The media proxy queue is busy. Waiting for capacity.' }
              : {}),
          };
        }
        return {
          ...common,
          state: 'ready',
          videoUrl: `${origin}/video?source=${sourceId}&lease=${lease}`,
        };
      };
      window.cg.sourcePreviews.mediaClose = async () => {
        state.closes++;
        return { closed: true };
      };
      const take = window.cg.stack.take;
      window.cg.stack.take = (request) => {
        state.writes++;
        return take(request);
      };
      const update = window.cg.stack.update;
      window.cg.stack.update = (request) => {
        state.writes++;
        return update(request);
      };
    }, origin);
    for (const view of ['grid', 'list'] as const) {
      await field.click();
      const panel = picker(page);
      await panel.getByRole('tab', { name: /^Media/ }).click();
      if (view === 'list')
        await panel.getByRole('button', { name: 'Switch to list view', exact: true }).click();
      await panel.getByRole('textbox', { name: 'Search media' }).fill('Clip 00');
      const playRow = (name: string) =>
        panel.getByRole('button', { name: `Preview · ${name}`, exact: true });
      const rowPlay = playRow('Clip 001');
      await rowPlay.click();
      const preview = panel.locator('[data-media-file-preview]');
      await expect(
        preview.getByRole('button', { name: 'Pause preview', exact: true }),
      ).toBeVisible();
      await expect(preview.getByRole('status')).toHaveText('Preparing preview…');
      const video = preview.locator('video');
      await expect(video).toBeVisible();
      await expect
        .poll(() => video.evaluate((element) => (element as HTMLVideoElement).currentTime))
        .toBeGreaterThan(0);
      await expect(video).toHaveJSProperty('videoWidth', 64);
      await preview.getByRole('button', { name: 'Pause preview', exact: true }).click();
      await video.evaluate((element) => {
        (element as HTMLVideoElement).currentTime = 2.5;
      });
      await preview.getByRole('button', { name: 'Listen to preview', exact: true }).click();
      await expect(video).toHaveJSProperty('muted', false);
      if (view === 'list') await rowPlay.click();
      else await preview.getByRole('button', { name: 'Play preview', exact: true }).click();
      await expect(video).toHaveJSProperty('paused', false);
      await expect
        .poll(() => video.evaluate((element) => (element as HTMLVideoElement).currentTime))
        .toBeGreaterThanOrEqual(2.5);
      await expect(video).toHaveJSProperty('muted', false);

      const nextClip = view === 'grid' ? '007' : '002';
      const nextPlay = playRow(`Clip ${nextClip}`);
      if (view === 'grid') {
        // Click the visible Play button of a partially clipped card without Playwright
        // automatically scrolling the card into view before pointerdown.
        const point = await nextPlay.evaluate((button) => {
          const row = button.closest<HTMLElement>('[data-vlist-action-index]');
          const viewport = button.closest<HTMLElement>('[data-picker-list]');
          if (row === null || viewport === null) throw new Error('Missing media viewport');
          viewport.scrollTop +=
            row.getBoundingClientRect().bottom - viewport.getBoundingClientRect().bottom - 30;
          const bounds = button.getBoundingClientRect();
          const x = bounds.x + bounds.width / 2;
          const y = bounds.y + bounds.height / 2;
          return {
            x,
            y,
            hitsButton: button.contains(document.elementFromPoint(x, y)),
            clipped: row.getBoundingClientRect().bottom > viewport.getBoundingClientRect().bottom,
          };
        });
        expect(point).toMatchObject({ hitsButton: true, clipped: true });
        await page.mouse.click(point.x, point.y);
      } else {
        await nextPlay.click();
      }
      await expect(preview.getByRole('status')).toHaveText(
        'The media proxy queue is busy. Waiting for capacity.',
      );
      await expect(preview.locator('img')).toBeVisible();
      await expect(video).toHaveAttribute('src', new RegExp(`source=md-m-clip-${nextClip}`));
      await expect(video).toHaveJSProperty('videoWidth', 64);
      await expect
        .poll(() => video.evaluate((element) => (element as HTMLVideoElement).currentTime))
        .toBeGreaterThan(0);

      if (view === 'list') {
        await panel.locator('[data-picker-media="md-m-clip-003"]').getByText('Clip 003').click();
        const reads = () =>
          page.evaluate(() => {
            const { singlePlayProof } = window as unknown as {
              singlePlayProof: { requests: { sourceId: string; prepare: boolean }[] };
            };
            return singlePlayProof.requests
              .filter((request) => request.sourceId === 'md-m-clip-003')
              .map((request) => request.prepare);
          });
        await expect.poll(reads).toContain(false);
        expect(await reads()).not.toContain(true);
        await playRow('Clip 003').click();
        await expect(video).toHaveAttribute('src', /source=md-m-clip-003/);
        await expect(video).toHaveJSProperty('videoWidth', 64);
        await expect
          .poll(() => video.evaluate((element) => (element as HTMLVideoElement).currentTime))
          .toBeGreaterThan(0);
      }

      await preview.getByRole('button', { name: 'Stop preview', exact: true }).click();
      await expect(
        preview.getByRole('slider', { name: 'Preview position', exact: true }),
      ).toHaveValue('0');
      await expect(field).toHaveAttribute('data-picker-value', '');
      await panel.getByRole('button', { name: 'Cancel', exact: true }).click();
    }
    // Changing tabs while the initial proxy response is pending cancels that audition.
    await page.evaluate((origin) => {
      const state = (window as unknown as { singlePlayProof: { opens: number } }).singlePlayProof;
      window.cg.sourcePreviews.mediaOpen = () =>
        new Promise((resolve) => {
          state.opens++;
          Object.assign(window, {
            releaseLatePreview: () =>
              resolve({
                state: 'ready',
                previewId: '10000000-0000-4000-8000-000000000099',
                videoUrl: `${origin}/video?late`,
                posterUrl: `${origin}/poster`,
                durationMs: 10_000,
                engine: 'B',
              }),
          });
        });
    }, origin);
    await field.click();
    const panel = picker(page);
    await panel.getByRole('tab', { name: /^Media/ }).click();
    await panel.getByRole('textbox', { name: 'Search media' }).fill('Studio');
    await panel.getByRole('button', { name: 'Preview · Studio 1', exact: true }).click();
    await expect(panel.locator('[data-media-file-preview]')).toContainText('Loading preview…');
    await panel.getByRole('tab', { name: /^Inputs/ }).click();
    await page.evaluate(() =>
      (window as unknown as { releaseLatePreview: () => void }).releaseLatePreview(),
    );
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            (window as unknown as { singlePlayProof: { closes: number } }).singlePlayProof.closes,
        ),
      )
      .toBe(6);
    await panel.getByRole('tab', { name: /^Media/ }).click();
    await expect(panel.locator('[data-media-file-preview]')).toHaveCount(0);
    await panel.getByRole('button', { name: 'Cancel', exact: true }).click();
    expect(
      await page.evaluate(() => {
        const { opens, closes, writes } = (
          window as unknown as {
            singlePlayProof: { opens: number; closes: number; writes: number };
          }
        ).singlePlayProof;
        return { opens, closes, writes };
      }),
    ).toEqual({ opens: 6, closes: 6, writes: 0 });
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
  }
});
