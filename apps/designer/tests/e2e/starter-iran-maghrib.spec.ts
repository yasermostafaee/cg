import { readFile } from 'node:fs/promises';
import type { Locator } from '@playwright/test';
import { persianDigits } from '@cg/text-shaping';
import { unpack } from '@cg/vcg-format';
import { expect, test } from './fixtures/designer.js';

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
  const opened = Math.floor(Date.parse(scene.metadata.createdAt) / 1000) * 1000;
  const iranOpening = opened + 210 * 60_000;
  const deadlines = Array.from({ length: 31 }, (_, index) =>
    new Date(iranOpening + Math.max(1, index) * 60_000).toISOString().slice(0, 19),
  );
  expect(repeater?.items.map((item) => item['targetTime'])).toEqual(deadlines);
  const firstDeadline = repeater?.items[0]?.['targetTime'];
  if (typeof firstDeadline !== 'string') throw new Error('Missing first city deadline');
  const arrival = Date.parse(firstDeadline + '+03:30');
  expect(arrival).toBe(opened + 60_000);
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
  const cityOrder = ['تبریز', 'ارومیه', 'اردبیل', 'اصفهان', 'کرج', 'ایلام', 'بوشهر', 'تهران'];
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

  async function expectPairColour(alternate: boolean): Promise<void> {
    const amber = 'rgb(255, 190, 67)';
    for (const index of [0, 1]) {
      await expect(names.nth(index)).toBeVisible();
      await expect(times.nth(index)).toBeVisible();
      await expect(names.nth(index)).toHaveCSS('color', alternate ? amber : 'rgb(255, 247, 232)');
      await expect(times.nth(index)).toHaveCSS('color', alternate ? amber : 'rgb(255, 243, 209)');
    }
  }
  await expectPairColour(false);
  for (const cycle of [0, 1, 2]) {
    await advanceTo(cycle * 1000 + 750);
    await expectPairColour(true);
    await advanceTo(cycle * 1000 + 1250);
    await expectPairColour(false);
  }
  await advanceTo(3750);
  await expectPairColour(false);
  await advanceTo(29_900);
  await expectPairColour(false);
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
