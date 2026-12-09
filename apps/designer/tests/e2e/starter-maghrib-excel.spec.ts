import { readFile } from 'node:fs/promises';
import { latinDigits } from '@cg/text-shaping';
import { readZipEntry, structuredRowsXlsxToCsv } from '@cg/vcg-format';
import { expect, test } from './fixtures/designer.js';

test('B-476 — one Excel date and time supplies both the city deadline and the displayed hour', async ({
  app,
}) => {
  test.setTimeout(90_000);
  const { page } = app;
  await page.clock.install({ time: new Date('2027-02-08T14:00:00Z') });
  await page.getByTestId('starter-card').filter({ hasText: 'اذان مغرب مراکز استان‌ها' }).click();
  await app.expectStudio();
  await app.openComposition('نوار اذان مغرب');
  await page.locator('.cg-tl-row[data-element-id="maghrib-cities"]').click();
  const schedule = app.inspector.getByRole('combobox', { name: 'schedule by' });
  const display = app.inspector.getByRole('combobox', { name: 'Display time in' });
  await expect(schedule).toHaveValue('targetTime');
  await expect(schedule.locator('option:checked')).toHaveText('موعد اذان');
  await expect(display).toHaveValue('maghrib');
  await expect(display.locator('option:checked')).toHaveText('ساعت اذان');
  await app.inspector.getByRole('button', { name: 'About Calendar Repeater data flow' }).click();
  const guide = page.getByRole('dialog', { name: 'Calendar Repeater data flow' });
  await expect(guide).toContainText('ساعت اذان مغرب');
  await expect(guide).toContainText('محرک رسیدن اذان');
  await expect(guide).toContainText('رسیدن وقت اذان مغرب');
  await page.keyboard.press('Escape');
  await expect(guide).toBeHidden();
  await app.inspector.getByRole('button', { name: 'Edit scheduled countdown steps' }).click();
  const steps = page.getByRole('dialog', { name: 'Steps of محرک رسیدن اذان', exact: true });
  await expect(
    steps.getByRole('button', { name: 'رسیدن وقت اذان مغرب At zero · 2 changes', exact: true }),
  ).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(steps).toBeHidden();

  const workbook = await readFile(
    new URL('./fixtures/maghrib-excel-date-time.xlsx', import.meta.url),
  );
  let saved: Uint8Array | undefined;
  await page.exposeFunction('captureMaghribSheet', (content: number[]) => {
    saved = Uint8Array.from(content);
  });
  await page.evaluate((content) => {
    const bridge = window.cg.textSources;
    const host = window as unknown as { captureMaghribSheet: (bytes: number[]) => Promise<void> };
    bridge.saveSample = async (sample) => {
      const bytes =
        typeof sample.content === 'string'
          ? new TextEncoder().encode(sample.content)
          : sample.content;
      await host.captureMaghribSheet(Array.from(bytes));
      return 'C:\\Schedules\\maghrib-sample.xlsx';
    };
    bridge.pickStructuredRows = async () => ({
      sourcePath: 'C:\\Schedules\\maghrib.xlsx',
      bridgePath: 'maghrib.xlsx',
      name: 'maghrib.xlsx',
      content: Uint8Array.from(content),
    });
  }, Array.from(workbook));

  await app.inspector.getByRole('button', { name: 'Rows and data file…', exact: true }).click();
  const rowsDialog = page.getByRole('dialog', { name: /^Repeater data · / });
  const dataFlow = rowsDialog.getByRole('region', { name: 'Schedule data flow' });
  await expect(dataFlow).toContainText('موعد اذان');
  await expect(dataFlow).toContainText('ساعت اذان');
  await expect(dataFlow).toContainText('UTC+03:30');
  const date = rowsDialog.getByRole('combobox', { name: 'Timetable date' });
  await expect(date).toHaveValue('2027-02-08');
  await expect(date.locator('option')).toHaveCount(30);
  const firstHour = rowsDialog.getByRole('group', { name: /item 1 ساعت اذان$/ });
  await expect(firstHour).toContainText('From timetable');
  await date.selectOption('2027-02-09');
  await rowsDialog
    .getByRole('button', { name: 'Save and connect Excel file…', exact: true })
    .click();
  await expect.poll(() => saved?.length ?? 0).toBeGreaterThan(0);
  if (saved === undefined) throw new Error('The saved sample workbook was not captured');
  const sample = await structuredRowsXlsxToCsv(saved);
  const [header, ...cities] = sample.trimEnd().split('\r\n');
  expect(header).toBe('\uFEFFشهر,موعد اذان');
  expect(cities).toHaveLength(31);
  expect(cities.every((row) => /,2027-02-09T\d{2}:\d{2}:00$/u.test(row))).toBe(true);
  expect(cities).toContain('تهران,2027-02-09T17:59:00');

  const decoder = new TextDecoder();
  const sheet = decoder.decode(await readZipEntry(saved, 'xl/worksheets/sheet1.xml'));
  expect(sheet).toMatch(/<c\b(?=[^>]*\br="B2")(?=[^>]*\bs="\d+")[^>]*><v>\d+(?:\.\d+)?<\/v><\/c>/u);
  const styles = decoder.decode(await readZipEntry(saved, 'xl/styles.xml'));
  expect(styles).toContain('yyyy-mm-dd hh:mm:ss');
  await date.selectOption('2027-02-08');

  await rowsDialog
    .getByRole('button', { name: 'Connect existing Excel file…', exact: true })
    .click();
  await expect(rowsDialog.getByText('Connected · maghrib.xlsx', { exact: true })).toBeVisible();
  await expect(rowsDialog.getByRole('textbox', { name: /item 1 ساعت اذان$/ })).toHaveCount(0);
  const importedTime = rowsDialog.getByRole('textbox', { name: /item 1 موعد اذان time$/ });
  await expect.poll(async () => latinDigits(await importedTime.inputValue())).toBe('17:32:20');
  await expect(firstHour).toContainText('۱۷:۳۲');
  await expect(firstHour).toContainText('From deadline');
  await rowsDialog.getByRole('button', { name: 'Apply rows', exact: true }).click();
  await app.openComposition('اذان مغرب مراکز استان‌ها');
  await app.openPreviewModal();
  await app.play();

  const rows = app.previewFrame.locator('[data-cg-repeater-row]:visible');
  const tabriz = rows.filter({ hasText: 'تبریز' });
  const tehran = rows.filter({ hasText: 'تهران' });
  await expect(tabriz.locator('[data-cg-element-id="maghrib-city-time"]')).toHaveText('۱۷:۳۲');
  await expect(tehran.locator('[data-cg-element-id="maghrib-city-time"]')).toHaveText('۱۷:۵۸');
  const artwork = tabriz.locator('[data-cg-element-id="maghrib-city-artwork"]');
  await expect(artwork).not.toHaveAttribute('data-cg-step-asset-id', /.+/);
  await page.clock.fastForward(
    Date.parse('2027-02-08T14:02:20Z') + 50 - (await page.evaluate(() => Date.now())),
  );
  await expect(artwork).toHaveAttribute('data-cg-step-asset-id', /.+/);
  await expect(tabriz.locator('[data-cg-element-id="maghrib-city-time"]')).toHaveText('۱۷:۳۲');
  await page.clock.fastForward(30_000);
  await expect(tabriz).toHaveCount(0);
  await expect(tehran).toHaveCount(1);
});
