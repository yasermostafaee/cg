import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import type { Locator } from '@playwright/test';
import { persianDigits } from '@cg/text-shaping';
import { unpack } from '@cg/vcg-format';
import { expect, test, type DesignerApp } from './fixtures/designer.js';

const cityOrder = ['تبریز', 'ارومیه', 'اردبیل', 'اصفهان', 'کرج', 'ایلام', 'بوشهر', 'تهران'];

async function artworkSample(artwork: Locator) {
  return artwork.evaluate(async (node) => {
    const image = node as HTMLImageElement;
    await image.decode();
    const width = image.naturalWidth;
    const height = image.naturalHeight;
    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext('2d');
    if (context === null) throw new Error('Cannot inspect the tile silhouette');
    context.drawImage(image, 0, 0);
    const { data } = context.getImageData(0, 0, width, height);
    const alpha = new Uint8Array(width * height);
    let transparent = 0;
    for (let i = 0; i < alpha.length; i++) {
      alpha[i] = data[i * 4 + 3] ?? 0;
      if (alpha[i] === 0) transparent++;
    }
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', alpha));
    const imageResponse = await fetch(image.currentSrc);
    const imageDigest = new Uint8Array(
      await crypto.subtle.digest('SHA-256', await imageResponse.arrayBuffer()),
    );
    return {
      width,
      height,
      transparent,
      silhouette: Array.from(digest),
      sha256: Array.from(imageDigest, (byte) => byte.toString(16).padStart(2, '0')).join(''),
    };
  });
}

async function expectPairColour(names: Locator, times: Locator, alternate: boolean): Promise<void> {
  const amber = 'rgb(255, 190, 67)';
  for (const index of [0, 1]) {
    await expect(names.nth(index)).toBeVisible();
    await expect(times.nth(index)).toBeVisible();
    await expect(names.nth(index)).toHaveCSS('color', alternate ? amber : 'rgb(255, 247, 232)');
    await expect(times.nth(index)).toHaveCSS('color', alternate ? amber : 'rgb(255, 243, 209)');
  }
}

test('D-221 — Home opens a live demo and Preview highlights and replaces two cities together', async ({
  app,
}) => {
  test.setTimeout(120_000);
  const clock = app.page.clock;
  await clock.install({ time: new Date('2026-12-09T12:00:00Z') });
  const starter = app.page
    .getByTestId('starter-card')
    .filter({ hasText: 'اذان مغرب مراکز استان‌ها' });
  await expect(starter).toBeVisible();
  await starter.click();
  await app.expectStudio();

  const [download] = await Promise.all([
    app.page.waitForEvent('download'),
    app.page.getByRole('button', { name: 'Export .vcg', exact: true }).click(),
  ]);
  const { manifest, scene } = await unpack(await readFile(await download.path()));
  expect(manifest.compatibility.minRuntimeVersion).toBe('1.3.7');
  expect(scene.editorBackdrop).toBe('transparent');
  expect(scene.compositions?.every((comp) => comp.editorBackdrop === 'transparent')).toBe(true);
  const dusk = manifest.assetIndex.find((asset) => asset.filename === 'کاشی نیلی.png');
  const sunset = manifest.assetIndex.find((asset) => asset.filename === 'کاشی سبز.png');
  const cardBase = manifest.assetIndex.find(
    (asset) => asset.filename === 'iran-maghrib-card-base.png',
  );
  const cardActive = manifest.assetIndex.find(
    (asset) => asset.filename === 'iran-maghrib-card-active.png',
  );
  expect(dusk).toMatchObject({ kind: 'image', mime: 'image/png' });
  expect(sunset).toMatchObject({ kind: 'image', mime: 'image/png' });
  expect(cardBase).toMatchObject({ kind: 'image', mime: 'image/png' });
  expect(cardActive).toMatchObject({ kind: 'image', mime: 'image/png' });
  const repeater = [...scene.layers, ...(scene.compositions ?? []).flatMap((comp) => comp.layers)]
    .flatMap((layer) => layer.children)
    .find((element) => element.type === 'repeater');
  expect(repeater?.id).toBe('maghrib-cities');
  expect(repeater).toMatchObject({ itemExit: 'fade-left', itemExitTransitionMs: 500 });
  expect(repeater?.schedule).toMatchObject({
    visibleCount: 6,
    lingerMs: 30_000,
    calendar: {
      firstDate: '2027-02-08',
      dayCount: 30,
      utcOffsetMinutes: 210,
      rowKeyFieldId: 'city',
      explicitDeadlines: true,
    },
  });
  expect(repeater?.items).toHaveLength(31);
  const openingMinute = Math.floor(Date.parse(scene.metadata.createdAt) / 60_000) * 60_000;
  const iranOpening = openingMinute + 210 * 60_000;
  const deadlines = Array.from({ length: 31 }, (_, index) =>
    new Date(iranOpening + Math.max(1, index) * 60_000).toISOString().slice(0, 19),
  );
  expect(repeater?.items.map((item) => item['targetTime'])).toEqual(deadlines);
  const firstDeadline = repeater?.items[0]?.['targetTime'];
  if (typeof firstDeadline !== 'string') throw new Error('Missing first city deadline');
  const arrival = Date.parse(firstDeadline + '+03:30');
  expect(arrival).toBe(openingMinute + 60_000);
  expect(repeater?.items.find((item) => item['city'] === 'تهران')?.['maghribMinutes']).toHaveLength(
    30,
  );

  await app.openPreviewModal();
  await clock.pauseAt((await app.page.evaluate(() => Date.now())) + 1_000);
  await app.play();
  await clock.runFor(2_100);
  const rows = app.previewFrame.locator('[data-cg-repeater-row]:visible');
  const times = rows.locator('[data-cg-element-id="maghrib-city-time"]');
  const names = rows.locator('[data-cg-element-id="maghrib-city-name"]');
  const cards = rows.locator('img[data-cg-element-id="maghrib-city-artwork"]');
  const firstCard = cards.first();
  const localTimes = deadlines.map((deadline) => persianDigits(deadline.slice(11, 16)));
  const masthead = app.previewElement('maghrib-title-artwork');
  await expect(rows).toHaveCount(6);
  await expect(names).toHaveText(cityOrder.slice(0, 6));
  await expect(times).toHaveText(Array.from({ length: 6 }, () => /^[۰-۹]{2}:[۰-۹]{2}$/));
  await expect(times).toHaveText(localTimes.slice(0, 6));
  await expect(rows.locator('[data-cg-clock-time]:visible')).toHaveCount(0);
  await expect(app.previewElement('maghrib-season')).toHaveText('ماه مبارک رمضان');
  await expect(app.previewElement('maghrib-repeater-backdrop')).toBeVisible();
  await expect(app.previewFrame.locator('.cg-stage').first()).toHaveCSS(
    'background-color',
    'rgba(0, 0, 0, 0)',
  );
  const originalPair = (await rows.elementHandles()).slice(0, 2);
  expect(originalPair).toHaveLength(2);
  const mastheadArt = await artworkSample(masthead);
  expect(mastheadArt.sha256).toBe(dusk?.sha256);
  expect(mastheadArt.transparent).toBeGreaterThan(0);
  expect(mastheadArt.transparent).toBeLessThan(mastheadArt.width * mastheadArt.height);
  const before = await artworkSample(firstCard);
  expect(before.sha256).toBe(cardBase?.sha256);
  expect(before.transparent).toBeGreaterThan(0);
  expect(before.transparent).toBeLessThan(before.width * before.height);

  async function advanceTo(msAfterArrival: number): Promise<void> {
    const now = await app.page.evaluate(() => Date.now());
    await clock.fastForward(arrival + msAfterArrival - now);
  }
  await advanceTo(-100);
  for (const index of [0, 1]) {
    expect((await artworkSample(cards.nth(index))).sha256).toBe(cardBase?.sha256);
  }
  await clock.runFor(450);
  await expect(names).toHaveText(cityOrder.slice(0, 6));
  await expect(times).toHaveText(localTimes.slice(0, 6));
  for (const index of [0, 1]) {
    const active = await artworkSample(cards.nth(index));
    expect(active.sha256).toBe(cardActive?.sha256);
    expect(active.sha256).not.toBe(before.sha256);
    expect(active.silhouette).toEqual(before.silhouette);
  }
  expect((await artworkSample(cards.nth(2))).sha256).toBe(cardBase?.sha256);
  expect((await artworkSample(masthead)).sha256).toBe(mastheadArt.sha256);

  await expectPairColour(names, times, false);
  for (const cycle of [0, 1, 2]) {
    await advanceTo(cycle * 1000 + 750);
    await expectPairColour(names, times, true);
    await advanceTo(cycle * 1000 + 1250);
    await expectPairColour(names, times, false);
  }
  await advanceTo(3750);
  await expectPairColour(names, times, false);
  await advanceTo(29_900);
  await expectPairColour(names, times, false);
  await expect(names).toHaveText(cityOrder.slice(0, 6));
  const motions = rows.locator('[data-cg-repeater-motion]');
  for (const index of [0, 1]) await expect(motions.nth(index)).toHaveCSS('opacity', '1');
  await clock.runFor(300);
  await expect(names).toHaveText(cityOrder.slice(0, 6));
  for (const index of [0, 1]) {
    const opacity = await motions.nth(index).evaluate((el) => Number(getComputedStyle(el).opacity));
    expect(opacity).toBeGreaterThan(0);
    expect(opacity).toBeLessThan(1);
  }
  await clock.runFor(350);
  await expect(rows).toHaveCount(6);
  await expect(names).toHaveText(cityOrder.slice(2, 8));
  await expect(times).toHaveText(localTimes.slice(2, 8));
  for (const removed of originalPair) {
    await expect.poll(() => removed.evaluate((row) => row.isConnected)).toBe(false);
  }

  await app.previewDialog.getByRole('button', { name: 'طرح سربرگ رمضان', exact: true }).click();
  const pictures = app.page.getByRole('dialog', {
    name: 'Choose picture for طرح سربرگ رمضان',
    exact: true,
  });
  await expect(pictures.getByRole('button', { name: 'کاشی نیلی', exact: true })).toBeVisible();
  await pictures.getByRole('button', { name: 'کاشی سبز', exact: true }).click();
  await app.previewDialog.getByRole('button', { name: 'Update all', exact: true }).click();
  await expect.poll(async () => (await artworkSample(masthead)).sha256).toBe(sunset?.sha256);
});

async function playWithPausedClock(app: DesignerApp) {
  await app.play();
  // Play crosses the iframe asynchronously. Start the 64 ms sample only once the
  // repeater has started, so the second city's 45 ms entrance stagger is included.
  await expect(
    app.previewFrame.locator('body:not(.cg-pending) [data-cg-repeater-motion]'),
  ).toHaveCount(6);
  await app.page.clock.runFor(64);
}

async function playAfterDeadline(app: DesignerApp, elapsedMs: number) {
  const { page } = app;
  const { clock } = page;
  const openedAt = Date.parse('2026-12-09T14:12:48.750Z');
  const deadline = Date.parse('2026-12-09T14:13:00Z');
  await clock.install({ time: openedAt });
  await clock.setFixedTime(openedAt);
  await page.getByTestId('starter-card').filter({ hasText: 'اذان مغرب مراکز استان‌ها' }).click();
  await app.expectStudio();
  await app.openPreviewModal();
  await expect(app.previewDialog.getByRole('button', { name: /Play|Resume/ })).toBeEnabled();
  // Keep the loaded preview idle through the deadline. Play must read the current wall clock.
  await clock.pauseAt(openedAt);
  await clock.setSystemTime(deadline + elapsedMs);
  await playWithPausedClock(app);
  const rows = app.previewFrame.locator('[data-cg-repeater-row]:visible');
  await expect(rows).toHaveCount(6);
  return {
    deadline,
    names: rows.locator('[data-cg-element-id="maghrib-city-name"]'),
    times: rows.locator('[data-cg-element-id="maghrib-city-time"]'),
    cards: rows.locator('img[data-cg-element-id="maghrib-city-artwork"]'),
    motions: rows.locator('[data-cg-repeater-motion]'),
  };
}

test('D-221 — Play one second after arrival keeps just the two remaining blink cycles', async ({
  app,
  page,
}) => {
  const { deadline, names, times, cards } = await playAfterDeadline(app, 1_000);
  await expect(names).toHaveText(cityOrder.slice(0, 6));
  for (const index of [0, 1]) {
    await expect(cards.nth(index)).toHaveAttribute('data-cg-step-asset-id', /.+/);
  }
  for (const elapsed of [1750, 2250, 2750, 3750]) {
    await page.clock.fastForward(deadline + elapsed - (await page.evaluate(() => Date.now())));
    await expectPairColour(names, times, elapsed === 1750 || elapsed === 2750);
  }
});

test('D-221 — Play during retention starts both cities green and uses only the time left', async ({
  app,
  page,
}) => {
  const { deadline, names, times, cards, motions } = await playAfterDeadline(app, 10_000);
  await expect(names).toHaveText(cityOrder.slice(0, 6));
  const artwork = new URL(
    '../../public/starters/assets/iran-maghrib-card-active.png',
    import.meta.url,
  );
  const activeHash = createHash('sha256')
    .update(await readFile(artwork))
    .digest('hex');
  for (const index of [0, 1]) {
    await expect(times.nth(index)).toHaveText('۱۷:۴۳');
    await expect(cards.nth(index)).toHaveAttribute('data-cg-step-asset-id', /.+/);
    expect((await artworkSample(cards.nth(index))).sha256).toBe(activeHash);
  }
  await expect(cards.nth(2)).not.toHaveAttribute('data-cg-step-asset-id', /.+/);
  await expectPairColour(names, times, false);
  expect(await page.evaluate(() => Date.now())).toBe(deadline + 10_064);

  // At these instants a blink restarted by Play would be in its amber phase.
  for (const elapsed of [10_750, 11_750, 12_750]) {
    await page.clock.fastForward(deadline + elapsed - (await page.evaluate(() => Date.now())));
    await expectPairColour(names, times, false);
  }
  await page.clock.fastForward(deadline + 29_900 - (await page.evaluate(() => Date.now())));
  await expect(names).toHaveText(cityOrder.slice(0, 6));
  for (const index of [0, 1]) await expect(motions.nth(index)).toHaveCSS('opacity', '1');
  await page.clock.runFor(300);
  await expect(names).toHaveText(cityOrder.slice(0, 6));
  for (const index of [0, 1]) {
    const opacity = await motions.nth(index).evaluate((el) => Number(getComputedStyle(el).opacity));
    expect(opacity).toBeGreaterThan(0);
    expect(opacity).toBeLessThan(1);
  }
  await page.clock.runFor(350);
  await expect(names).toHaveText(cityOrder.slice(2, 8));
  await expect(times.first()).toHaveText('۱۷:۴۴');

  await app.stop();
  await page.clock.runFor(3500);
  await expect(app.previewFrame.locator('body')).toHaveClass(/cg-pending/);
  await playWithPausedClock(app);
  await expect(names).toHaveText(cityOrder.slice(2, 8));
  await expect(times.first()).toHaveText('۱۷:۴۴');
  await expect(cards.first()).not.toHaveAttribute('data-cg-step-asset-id', /.+/);
});

test('D-221 — Play after retention omits both expired cities on the first frame', async ({
  app,
}) => {
  const { names, times, cards } = await playAfterDeadline(app, 30_000);
  await expect(names).toHaveText(cityOrder.slice(2, 8));
  await expect(times.first()).toHaveText('۱۷:۴۴');
  await expect(cards.first()).not.toHaveAttribute('data-cg-step-asset-id', /.+/);
});
