import { readFile } from 'node:fs/promises';
import { unpack } from '@cg/vcg-format';
import { expect, test } from './fixtures/designer.js';

test('D-221 — Home opens the Ramadan timetable and Preview highlights and replaces a city', async ({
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
  expect(manifest.compatibility.minRuntimeVersion).toBe('1.3.2');
  const repeater = [...scene.layers, ...(scene.compositions ?? []).flatMap((comp) => comp.layers)]
    .flatMap((layer) => layer.children)
    .find((element) => element.type === 'repeater');
  expect(repeater?.id).toBe('maghrib-cities');
  expect(repeater?.schedule).toMatchObject({
    visibleCount: 6,
    lingerMs: 30_000,
    calendar: { firstDate: '2027-02-08', dayCount: 30, utcOffsetMinutes: 210 },
  });
  expect(repeater?.items).toHaveLength(31);
  expect(repeater?.items.find((item) => item['city'] === 'تهران')?.['maghribMinutes']).toHaveLength(
    30,
  );

  await app.openPreviewModal();
  await clock.pauseAt((await app.page.evaluate(() => Date.now())) + 1_000);
  await app.play();
  await clock.runFor(2_100);
  const rows = app.previewFrame.locator('[data-cg-repeater-row]:visible');
  const times = rows.locator('[data-cg-element-id="maghrib-city-time"]');
  const firstName = rows.first().locator('[data-cg-element-id="maghrib-city-name"]');
  const firstCard = rows.first().locator('[data-cg-element-id="maghrib-city-panel"]');
  await expect(rows).toHaveCount(6);
  await expect(times).toHaveText(Array.from({ length: 6 }, () => /^[۰-۹]{2}:[۰-۹]{2}$/));
  await expect(rows.locator('[data-cg-clock-time]:visible')).toHaveCount(0);
  const city = await firstName.textContent();
  const time = await times.first().textContent();
  const firstRow = await rows.first().elementHandle();
  if (firstRow === null) throw new Error('The preview needs a visible city card');
  expect(city).toBeTruthy();
  await expect(firstCard).not.toHaveCSS('background-color', 'rgb(9, 99, 94)');

  await clock.fastForward(9_000);
  await clock.runFor(350);
  await expect(firstName).toHaveText(city ?? '');
  await expect(times.first()).toHaveText(time ?? '');
  await expect(firstCard).toHaveCSS('background-color', 'rgb(9, 99, 94)');

  await clock.fastForward(30_000);
  await expect(rows).toHaveCount(6);
  await expect.poll(() => firstRow.evaluate((row) => row.isConnected)).toBe(false);
});
