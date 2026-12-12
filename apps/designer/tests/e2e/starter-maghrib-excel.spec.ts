import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import type { Download } from '@playwright/test';
import { latinDigits } from '@cg/text-shaping';
import { readZipEntry, structuredRowsXlsxToCsv } from '@cg/vcg-format';
import { expect, test, type DesignerApp } from './fixtures/designer.js';

const SAMPLE_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

test.use({ timezoneId: 'UTC' });

async function selectMaghribRepeater(app: DesignerApp, fixedTime?: Date): Promise<void> {
  const { page } = app;
  if (fixedTime === undefined) {
    await page.clock.install({ time: new Date('2027-02-08T14:00:00Z') });
  } else {
    await page.clock.setFixedTime(fixedTime);
  }
  await page.getByTestId('starter-card').filter({ hasText: 'اذان مغرب مراکز استان‌ها' }).click();
  await app.expectStudio();
  await app.openComposition('نوار اذان مغرب');
  await page.locator('.cg-tl-row[data-element-id="maghrib-cities"]').click();
}

async function expectSampleWorkbook(
  workbook: Uint8Array,
  date: string,
  tehranTime: string,
): Promise<void> {
  const sample = await structuredRowsXlsxToCsv(workbook);
  const [header, ...cities] = sample.trimEnd().split('\r\n');
  expect(header).toBe('\uFEFFشهر,موعد اذان');
  expect(cities).toHaveLength(31);
  expect(cities.every((row) => row.includes(`,${date}T`) && /T\d{2}:\d{2}:00$/u.test(row))).toBe(
    true,
  );
  expect(cities).toContain(`تهران,${date}T${tehranTime}:00`);
  const decoder = new TextDecoder();
  const sheet = decoder.decode(await readZipEntry(workbook, 'xl/worksheets/sheet1.xml'));
  expect([
    ...sheet.matchAll(
      /<c\b(?=[^>]*\br="B\d+")(?=[^>]*\bs="\d+")[^>]*><v>\d+(?:\.\d+)?<\/v><\/c>/gu,
    ),
  ]).toHaveLength(31);
  const styles = decoder.decode(await readZipEntry(workbook, 'xl/styles.xml'));
  expect(styles).toContain('yyyy-mm-dd hh:mm:ss');
}

async function downloadWorkbook(download: Download): Promise<Buffer> {
  expect(download.suggestedFilename()).toMatch(/\.xlsx$/u);
  return readFile(await download.path());
}

test('D-221 — moving a demo keeps the shared next minute and overnight dates in Excel', async ({
  app,
}) => {
  const { page } = app;
  await selectMaghribRepeater(app, new Date('2026-12-12T20:26:37.999Z'));
  await app.inspector.getByRole('button', { name: 'Rows and data file…', exact: true }).click();
  const rowsDialog = page.getByRole('dialog', { name: /^Repeater data · / });
  const flow = rowsDialog.getByRole('region', { name: 'Schedule data flow' });
  const date = flow.locator('[data-timetable-date]');
  const moveDemo = flow.getByRole('button', { name: 'Move demo to date', exact: true });
  const firstHour = rowsDialog.getByRole('group', { name: /item 1 ساعت اذان$/ });
  const lastHour = rowsDialog.getByRole('group', { name: /item 31 ساعت اذان$/ });
  await expect(rowsDialog.getByText(/^From deadline · \d{4}-\d{2}-\d{2} · Demo$/u)).toHaveCount(31);
  await expect(date).toHaveAttribute('data-timetable-date', '2026-12-12');
  await expect(firstHour).toContainText('From deadline · 2026-12-12 · Demo');
  await expect(firstHour).toContainText('۲۳:۵۷');
  const firstTime = rowsDialog.getByRole('textbox', { name: /item 1 موعد اذان time$/ });
  await expect.poll(async () => latinDigits(await firstTime.inputValue())).toBe('23:57:00');
  await expect(lastHour).toContainText('From deadline · 2026-12-13 · Demo');
  await expect(lastHour).toContainText('۰۰:۲۶');
  await date.click();
  const picker = page.getByRole('dialog', { name: 'Timetable date', exact: true });
  await picker.getByRole('combobox', { name: 'Calendar', exact: true }).selectOption('gregorian');
  await picker.locator('[data-datetime-day="15"]').click();
  await expect(date).toHaveAttribute('data-timetable-date', '2026-12-15');
  await expect(moveDemo).toBeEnabled();
  await expect(flow.getByRole('button', { name: 'Update timetable deadlines' })).toBeDisabled();
  await expect(flow.getByRole('button', { name: 'Fill blank deadlines' })).toBeDisabled();

  async function expectDemoWorkbook(day: string): Promise<void> {
    const pending = page.waitForEvent('download');
    await rowsDialog
      .getByRole('button', { name: 'Save and connect Excel file…', exact: true })
      .click();
    const csv = await structuredRowsXlsxToCsv(await downloadWorkbook(await pending));
    const [header, ...cities] = csv.trimEnd().split('\r\n');
    expect(header).toBe('\uFEFFشهر,موعد اذان');
    expect(cities).toHaveLength(31);
    expect(cities.slice(0, 2)).toEqual([`تبریز,${day}T23:57:00`, `ارومیه,${day}T23:57:00`]);
    // The exported values are Tehran wall times in an offset-free Excel column.
    const localStart = Date.parse(`${day}T23:56:00Z`);
    expect(cities.map((row) => row.split(',')[1])).toEqual(
      Array.from({ length: 31 }, (_, index) =>
        new Date(localStart + Math.max(1, index) * 60_000).toISOString().slice(0, 19),
      ),
    );
  }

  await expectDemoWorkbook('2026-12-12');
  await moveDemo.click();
  await expect(firstHour).toContainText('From deadline · 2026-12-15 · Demo');
  await expect.poll(async () => latinDigits(await firstTime.inputValue())).toBe('23:57:00');
  await expect(lastHour).toContainText('From deadline · 2026-12-16 · Demo');
  await expectDemoWorkbook('2026-12-15');
});

test('B-476 — one Excel date and time supplies both the city deadline and the displayed hour', async ({
  app,
}) => {
  test.setTimeout(90_000);
  const { page } = app;
  await selectMaghribRepeater(app);
  const schedule = app.inspector.getByRole('combobox', { name: 'schedule by' });
  const display = app.inspector.getByRole('combobox', { name: 'Display time in' });
  await expect(schedule).toHaveValue('targetTime');
  await expect(schedule.locator('option:checked')).toHaveText('موعد اذان');
  await expect(display).toHaveValue('maghrib');
  await expect(display.locator('option:checked')).toHaveText('ساعت اذان');
  const itemExit = app.inspector.getByRole('combobox', { name: 'item exit', exact: true });
  await expect(itemExit).toHaveValue('fade-left');
  for (const effect of ['none', 'fade', 'left', 'right']) {
    await expect(itemExit.locator('option[value="' + effect + '"]')).toHaveCount(1);
  }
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
    steps.getByRole('button', { name: 'رسیدن وقت اذان مغرب At zero · 4 changes', exact: true }),
  ).toBeVisible();
  const durations = steps.getByRole('spinbutton', { name: 'blink duration' });
  await expect(durations).toHaveCount(2);
  await expect(durations.nth(0)).toHaveValue('3');
  await expect(durations.nth(1)).toHaveValue('3');
  for (const id of ['maghrib-city-name', 'maghrib-city-time']) {
    const row = steps.locator(`[data-step-element="${id}"]`);
    await expect(row.getByRole('spinbutton', { name: 'blink period' })).toHaveValue('1000');
    await expect(row.getByRole('combobox', { name: 'blink effect' })).toHaveValue('color');
    await expect(row.getByRole('combobox', { name: 'blink color property' })).toHaveValue(
      'textColor',
    );
    await expect(row.getByRole('textbox', { name: 'alternate color hex value' })).toHaveValue(
      'FFBE43',
    );
  }
  await page.keyboard.press('Escape');
  await expect(steps).toBeHidden();

  const workbook = fileURLToPath(
    new URL('./fixtures/maghrib-excel-date-time.xlsx', import.meta.url),
  );
  await app.inspector.getByRole('button', { name: 'Rows and data file…', exact: true }).click();
  const rowsDialog = page.getByRole('dialog', { name: /^Repeater data · / });
  const dataFlow = rowsDialog.getByRole('region', { name: 'Schedule data flow' });
  await expect(dataFlow).toContainText('موعد اذان');
  await expect(dataFlow).toContainText('ساعت اذان');
  await expect(dataFlow).toContainText('UTC+03:30');
  const date = dataFlow.locator('[data-timetable-date]');
  const chooseDate = dataFlow.getByRole('button', { name: 'Choose date…', exact: true });
  const picker = page.getByRole('dialog', { name: 'Timetable date', exact: true });
  const calendar = picker.getByRole('combobox', { name: 'Calendar', exact: true });
  const grid = picker.getByTestId('datetime-grid');
  const ninth = grid.locator('[data-datetime-day="9"]');
  const firstHour = rowsDialog.getByRole('group', { name: /item 1 ساعت اذان$/ });
  const updatePublished = rowsDialog.getByRole('button', { name: 'Update timetable deadlines' });
  const fillBlank = rowsDialog.getByRole('button', { name: 'Fill blank deadlines' });
  const moveDemo = rowsDialog.getByRole('button', { name: 'Move demo to date', exact: true });
  async function expectNoDate(): Promise<void> {
    await expect(chooseDate).toBeVisible();
    await expect(date).toHaveAttribute('data-timetable-date', '');
    await expect(updatePublished).toBeDisabled();
    await expect(fillBlank).toBeDisabled();
  }

  await expect(date).toHaveAttribute('data-timetable-date', '2027-02-08');
  await expect(firstHour).toContainText('From deadline · 2027-02-08 · Demo');
  await expect(updatePublished).toBeEnabled();
  await dataFlow.getByRole('button', { name: 'Clear date', exact: true }).click();
  await expectNoDate();
  await expect(moveDemo).toBeDisabled();
  await expect(firstHour).toContainText('From deadline · 2027-02-08 · Demo');
  await page.keyboard.press('Escape');
  await expect(rowsDialog).toBeHidden();
  await app.inspector.getByRole('button', { name: 'Rows and data file…', exact: true }).click();
  await expect(date).toHaveAttribute('data-timetable-date', '2027-02-08');
  await updatePublished.click();
  await expect(firstHour).toContainText('From deadline · 2027-02-08 · Timetable');
  await expect(firstHour).toContainText('۱۸:۱۵');
  await rowsDialog.getByRole('button', { name: 'Apply rows', exact: true }).click();
  await app.inspector.getByRole('button', { name: 'Rows and data file…', exact: true }).click();
  await expectNoDate();
  await chooseDate.click();
  await expect(calendar).toHaveValue('solar-hijri');
  await expect(calendar.locator('option')).toHaveText(['Jalali', 'Gregorian', 'Lunar Hijri']);
  await expect(grid).toHaveAttribute('data-datetime-grid', 'solar-hijri');
  await expect(grid.locator('[data-datetime-day][aria-pressed="true"]')).toHaveCount(0);
  await calendar.selectOption('lunar-hijri');
  await expect(grid).toHaveAttribute('data-datetime-grid', 'lunar-hijri');
  await page.keyboard.press('Escape');
  await expect(picker).toBeHidden();
  await expectNoDate();

  // Both ends of the 30-day timetable are reachable through the shared month grid.
  await chooseDate.click();
  await calendar.selectOption('gregorian');
  await expect(grid).toContainText('February 2027');
  await expect(grid.locator('[data-datetime-day]')).toHaveCount(28);
  await grid.getByRole('button', { name: 'Next month' }).click();
  await expect(grid).toContainText('March 2027');
  await ninth.click();
  await expect(picker).toBeHidden();
  await expect(date).toHaveAttribute('data-timetable-date', '2027-03-09');
  await expect(date).toContainText('2027/03/09');
  await expect(updatePublished).toBeEnabled();
  await expect(firstHour).toContainText('From deadline · 2027-02-08 · Timetable');
  await date.click();
  await expect(ninth).toHaveAttribute('aria-pressed', 'true');
  await grid.getByRole('button', { name: 'Previous month' }).click();
  await expect(grid).toContainText('February 2027');
  await page.keyboard.press('Escape');
  await expect(picker).toBeHidden();
  await expect(date).toHaveAttribute('data-timetable-date', '2027-03-09');
  await page.keyboard.press('Escape');
  await expect(rowsDialog).toBeHidden();
  await app.inspector.getByRole('button', { name: 'Rows and data file…', exact: true }).click();
  await expectNoDate();
  await chooseDate.click();
  await calendar.selectOption('gregorian');
  await ninth.click();
  await expect(picker).toBeHidden();
  await expect(date).toHaveAttribute('data-timetable-date', '2027-02-09');
  await expect(date).toContainText('2027/02/09');
  await expect(firstHour).toContainText('From deadline · 2027-02-08 · Timetable');
  await expect(updatePublished).toBeEnabled();
  await updatePublished.click();
  await expect(firstHour).toContainText('From deadline · 2027-02-09 · Timetable');
  const download = page.waitForEvent('download');
  await rowsDialog
    .getByRole('button', { name: 'Save and connect Excel file…', exact: true })
    .click();
  await expectSampleWorkbook(await downloadWorkbook(await download), '2027-02-09', '17:59');
  await expect(
    rowsDialog.getByText(/Download started.*Connect existing Excel file/u),
  ).toBeVisible();
  await expect(rowsDialog.getByText('Not connected', { exact: true })).toBeVisible();
  const fileChooser = page.waitForEvent('filechooser');
  await rowsDialog
    .getByRole('button', { name: 'Connect existing Excel file…', exact: true })
    .click();
  await (await fileChooser).setFiles(workbook);
  await expect(
    rowsDialog.getByText('Connected · maghrib-excel-date-time.xlsx', { exact: true }),
  ).toBeVisible();
  await expect(rowsDialog.getByRole('textbox', { name: /item 1 ساعت اذان$/ })).toHaveCount(0);
  const importedTime = rowsDialog.getByRole('textbox', { name: /item 1 موعد اذان time$/ });
  await expect.poll(async () => latinDigits(await importedTime.inputValue())).toBe('17:32:20');
  await expect(date).toHaveAttribute('data-timetable-date', '2027-02-09');
  await date.click();
  await expect(grid).toContainText('February 2027');
  await expect(ninth).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(picker).toBeHidden();
  await expect(firstHour).toContainText('۱۷:۳۲');
  await expect(firstHour).toContainText('From deadline · 2027-02-08');
  const secondHour = rowsDialog.getByRole('group', { name: /item 2 ساعت اذان$/ });
  await expect(secondHour).toContainText('No deadline');
  await expect(updatePublished).toBeDisabled();
  await importedTime.press('Control+a');
  await importedTime.pressSequentially('173320');
  await importedTime.press('Tab');
  await expect.poll(async () => latinDigits(await importedTime.inputValue())).toBe('17:33:20');
  await expect(firstHour).toContainText('۱۷:۳۳');
  await dataFlow.getByRole('button', { name: 'Clear date', exact: true }).click();
  await expectNoDate();
  await expect(firstHour).toContainText('۱۷:۳۳');
  await expect(secondHour).toContainText('No deadline');
  await chooseDate.click();
  await calendar.selectOption('gregorian');
  await grid.locator('[data-datetime-day="8"]').click();
  await expect(picker).toBeHidden();
  await expect(date).toHaveAttribute('data-timetable-date', '2027-02-08');
  await expect(date).toContainText('2027/02/08');
  await expect(secondHour).toContainText('No deadline');
  await expect(fillBlank).toBeEnabled();
  await fillBlank.click();
  await expect(secondHour).toContainText('۱۷:۵۸');
  await expect(secondHour).toContainText('From deadline · 2027-02-08 · Timetable');
  await expect(firstHour).toContainText('۱۷:۳۳');
  await rowsDialog.getByRole('button', { name: 'Apply rows', exact: true }).click();
  await app.openComposition('اذان مغرب مراکز استان‌ها');
  await app.openPreviewModal();
  await app.play();

  const rows = app.previewFrame.locator('[data-cg-repeater-row]:visible');
  const tabriz = rows.filter({ hasText: 'تبریز' });
  const tehran = rows.filter({ hasText: 'تهران' });
  await expect(tabriz.locator('[data-cg-element-id="maghrib-city-time"]')).toHaveText('۱۷:۳۳');
  await expect(tehran.locator('[data-cg-element-id="maghrib-city-time"]')).toHaveText('۱۷:۵۸');
  const artwork = tabriz.locator('[data-cg-element-id="maghrib-city-artwork"]');
  await expect(artwork).not.toHaveAttribute('data-cg-step-asset-id', /.+/);
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 100);
  await page.clock.fastForward(
    Date.parse('2027-02-08T14:03:20Z') - 100 - (await page.evaluate(() => Date.now())),
  );
  await expect(artwork).not.toHaveAttribute('data-cg-step-asset-id', /.+/);
  await page.clock.runFor(150);
  await expect(artwork).toHaveAttribute('data-cg-step-asset-id', /.+/);
  await expect(tabriz.locator('[data-cg-element-id="maghrib-city-time"]')).toHaveText('۱۷:۳۳');
  await page.clock.fastForward(30_000);
  await expect(tabriz).toHaveCount(1);
  const opacity = await tabriz
    .locator('[data-cg-repeater-motion]')
    .evaluate((node) => Number(getComputedStyle(node).opacity));
  expect(opacity).toBeGreaterThan(0);
  expect(opacity).toBeLessThan(1);
  await page.clock.runFor(200);
  await expect(tabriz).toHaveCount(1);
  const midway = await tabriz
    .locator('[data-cg-repeater-motion]')
    .evaluate((node) => Number(getComputedStyle(node).opacity));
  expect(midway).toBeGreaterThan(0);
  expect(midway).toBeLessThan(opacity);
  await page.clock.runFor(300);
  await expect(tabriz).toHaveCount(0);
  await expect(tehran).toHaveCount(1);
});

test('a refused browser workbook write downloads a valid sample and connects only after selection', async ({
  app,
}) => {
  const { page } = app;
  await selectMaghribRepeater(app);
  let writeAttempts = 0;
  await page.exposeFunction('recordDeniedExcelWrite', () => {
    writeAttempts++;
  });
  await page.evaluate(() => {
    const host = window as unknown as { recordDeniedExcelWrite: () => Promise<void> };
    Object.defineProperty(window, 'showSaveFilePicker', {
      configurable: true,
      value: async () => ({
        name: 'locked.xlsx',
        createWritable: async () => {
          await host.recordDeniedExcelWrite();
          throw new DOMException(
            'An attempt was made to modify an object where modifications are not allowed.',
            'NoModificationAllowedError',
          );
        },
      }),
    });
  });
  await app.inspector.getByRole('button', { name: 'Rows and data file…', exact: true }).click();
  const rowsDialog = page.getByRole('dialog', { name: /^Repeater data · / });
  await rowsDialog.getByRole('button', { name: 'Update timetable deadlines' }).click();
  const pending = page.waitForEvent('download');
  await rowsDialog
    .getByRole('button', { name: 'Save and connect Excel file…', exact: true })
    .click();
  const download = await pending;
  const workbook = await downloadWorkbook(download);
  expect(writeAttempts).toBe(1);
  await expectSampleWorkbook(workbook, '2027-02-08', '17:58');
  await expect(
    rowsDialog.getByText(/Download started.*Connect existing Excel file/u),
  ).toBeVisible();
  await expect(rowsDialog.getByText('Not connected', { exact: true })).toBeVisible();
  const reload = rowsDialog.getByRole('button', { name: 'Reload connected file', exact: true });
  await expect(reload).toHaveCount(0);

  const name = download.suggestedFilename();
  const fileChooser = page.waitForEvent('filechooser');
  await rowsDialog
    .getByRole('button', { name: 'Connect existing Excel file…', exact: true })
    .click();
  await (await fileChooser).setFiles({ name, mimeType: SAMPLE_MIME, buffer: workbook });
  await expect(rowsDialog.getByText(`Connected · ${name}`, { exact: true })).toBeVisible();
  await reload.click();
  await expect(
    rowsDialog.getByText(`31 rows reloaded from ${name}.`, { exact: true }),
  ).toBeVisible();
});

test('a writable browser file is connected and reloads the newly saved workbook', async ({
  app,
}) => {
  const { page } = app;
  await selectMaghribRepeater(app);
  const name = 'maghrib-writable.xlsx';
  await page.evaluate((filename) => {
    Object.defineProperty(window, 'showSaveFilePicker', {
      configurable: true,
      value: async () => {
        const directory = await navigator.storage.getDirectory();
        return directory.getFileHandle(filename, { create: true });
      },
    });
  }, name);
  await app.inspector.getByRole('button', { name: 'Rows and data file…', exact: true }).click();
  const rowsDialog = page.getByRole('dialog', { name: /^Repeater data · / });
  await rowsDialog.getByRole('button', { name: 'Update timetable deadlines' }).click();
  await rowsDialog
    .getByRole('button', { name: 'Save and connect Excel file…', exact: true })
    .click();
  await expect(rowsDialog.getByText(`Connected · ${name}`, { exact: true })).toBeVisible();
  const workbook = await page.evaluate(async (filename) => {
    const root = await navigator.storage.getDirectory();
    const file = await (await root.getFileHandle(filename)).getFile();
    return Array.from(new Uint8Array(await file.arrayBuffer()));
  }, name);
  await expectSampleWorkbook(Uint8Array.from(workbook), '2027-02-08', '17:58');
  await rowsDialog.getByRole('button', { name: 'Reload connected file', exact: true }).click();
  await expect(
    rowsDialog.getByText(`31 rows reloaded from ${name}.`, { exact: true }),
  ).toBeVisible();
});
