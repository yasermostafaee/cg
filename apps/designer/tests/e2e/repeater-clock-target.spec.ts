import { readFile } from 'node:fs/promises';
import type { Locator, Page } from '@playwright/test';
import type { Scene } from '@cg/shared-schema';
import { unpack } from '@cg/vcg-format';
import { DesignerApp, expect, test } from './fixtures/designer.js';

const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const latin = (value: string): string =>
  value.replace(/[۰-۹]/g, (digit) => String(PERSIAN_DIGITS.indexOf(digit)));

async function retype(page: Page, input: Locator, digits: string): Promise<void> {
  await input.focus();
  await page.keyboard.press('Control+a');
  await page.keyboard.type(digits);
}

async function addCityClock(app: DesignerApp, mode: 'datetime' | 'timeofday'): Promise<void> {
  await app.newProject('RepeaterClockTarget');
  await app.newComposition('City');
  await app.openComposition('City');
  await app.addTextElement({ x: 100, y: 60 });
  await app.setDataKey('city-name');
  await app.addClock({ x: 240, y: 160 });
  await app.inspector
    .getByRole('combobox', { name: 'mode', exact: true })
    .selectOption('countdown');
  await app.inspector.getByRole('combobox', { name: 'target', exact: true }).selectOption(mode);
}

test('B-473 — Repeater rows edit existing clock targets with the Preview pickers', async ({
  app,
}) => {
  test.setTimeout(90_000);
  await addCityClock(app, 'datetime');
  const clockTarget = app.inspector.getByRole('group', {
    name: 'Countdown target date and time',
    exact: true,
  });
  await clockTarget.getByTestId('datetime-calendar').selectOption('gregorian');
  await retype(app.page, clockTarget.getByRole('textbox', { name: / date$/ }), '20300102');
  await retype(app.page, clockTarget.getByRole('textbox', { name: / time$/ }), '030405');

  await app.openComposition('comp1');
  await app.addRepeater();
  const openRows = app.inspector.getByRole('button', { name: 'Rows and data file…', exact: true });
  const dialog = app.page.getByRole('dialog', { name: 'Repeater data · Repeater', exact: true });
  const target = dialog.getByRole('group', { name: 'Repeater item 1 Target time', exact: true });
  const date = target.getByRole('textbox', { name: / date$/ });
  const time = target.getByRole('textbox', { name: / time$/ });
  await openRows.click();
  const city = dialog.getByRole('textbox', { name: 'Repeater item 1 city-name', exact: true });
  await expect(city).toBeVisible();
  const [cityLabel, targetLabel, cityBox, dateBox, timeBox] = await Promise.all([
    city.locator('..').getByText('city-name', { exact: true }).boundingBox(),
    target.locator('..').getByText('Target time', { exact: true }).boundingBox(),
    city.boundingBox(),
    date.locator('..').boundingBox(),
    time.locator('..').boundingBox(),
  ]);
  if (!cityLabel || !targetLabel || !cityBox || !dateBox || !timeBox) {
    throw new Error('The column labels and input borders need layout boxes');
  }
  expect(Math.abs(cityLabel.y - targetLabel.y)).toBeLessThanOrEqual(1);
  expect(Math.abs(cityBox.y - dateBox.y)).toBeLessThanOrEqual(2);
  expect(Math.abs(cityBox.y - timeBox.y)).toBeLessThanOrEqual(2);
  await expect(target.getByTestId('datetime-calendar')).toHaveValue('gregorian');
  await expect.poll(async () => latin(await date.inputValue())).toBe('2030/01/02');
  await expect.poll(async () => latin(await time.inputValue())).toBe('03:04:05');

  await target.getByRole('button', { name: 'Pick a date', exact: true }).click();
  const month = app.page.getByRole('dialog', { name: 'Pick a date', exact: true });
  await expect(month.locator('[data-datetime-day="2"]')).toHaveAttribute('aria-pressed', 'true');
  await month.locator('[data-datetime-day="3"]').click();

  await target.getByRole('button', { name: 'Pick a time', exact: true }).click();
  const clock = app.page.getByRole('dialog', { name: 'Pick a time', exact: true });
  await clock.getByRole('button', { name: 'Seconds 30', exact: true }).click();
  await app.page.keyboard.press('Escape');
  await expect(clock).toHaveCount(0);
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Apply rows', exact: true }).click();

  await openRows.click();
  await expect.poll(async () => latin(await date.inputValue())).toBe('2030/01/03');
  await expect.poll(async () => latin(await time.inputValue())).toBe('03:04:30');
  await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();

  const { html } = await app.exportHtml();
  const sceneLiteral = /var scene = (\{[^\n]+\});/.exec(html);
  expect(sceneLiteral).not.toBeNull();
  const scene = JSON.parse(sceneLiteral?.[1] ?? '') as Scene;
  const repeater = scene.layers
    .flatMap((layer) => layer.children)
    .find((element) => element.type === 'repeater');
  expect(repeater?.items[0]?.['targetTime']).toMatch(/^2030-01-03T03:04:30[+-]\d{2}:\d{2}$/);
  expect(repeater?.items[1]?.['targetTime']).toMatch(/^2030-01-02T03:04:05[+-]\d{2}:\d{2}$/);

  await app.setDataKey('schedule');
  await app.openPreviewModal();
  await app.previewDialog.getByRole('button', { name: /Edit rows/ }).click();
  const previewRows = app.page.getByRole('dialog', { name: 'Rows · schedule', exact: true });
  const previewDate = previewRows.getByRole('textbox', {
    name: 'schedule item 1 Target time date',
    exact: true,
  });
  await expect.poll(async () => latin(await previewDate.inputValue())).toBe('2030/01/03');
});

test('B-473 — a time-of-day target offers the clock picker', async ({ app }) => {
  await addCityClock(app, 'timeofday');
  await app.openComposition('comp1');
  await app.addRepeater();
  const openRows = app.inspector.getByRole('button', { name: 'Rows and data file…', exact: true });
  const dialog = app.page.getByRole('dialog', { name: 'Repeater data · Repeater', exact: true });
  const target = dialog.getByRole('group', { name: 'Repeater item 1 Target time', exact: true });
  const time = target.getByRole('textbox', { name: / time$/ });

  await openRows.click();
  await expect(target.getByRole('textbox')).toHaveCount(1);
  await expect(target.getByRole('button', { name: 'Pick a time', exact: true })).toBeVisible();
  await retype(app.page, time, '123456');
  await dialog.getByRole('button', { name: 'Apply rows', exact: true }).click();

  await openRows.click();
  await expect.poll(async () => latin(await time.inputValue())).toBe('12:34:56');
});

test('B-474 — image choice and file upload fit beside the city and calendar', async ({ app }) => {
  test.setTimeout(90_000);
  await app.page.setViewportSize({ width: 1168, height: 893 });
  await addCityClock(app, 'datetime');
  await app.placeProjectImage('background.png', { x: 175, y: 120 });
  await app.setDataKey('bg');
  await app.expandDynamicData();
  await app.inspector
    .getByRole('combobox', { name: 'Operator control', exact: true })
    .selectOption('choices-and-upload');
  await app.openComposition('comp1');
  await app.addRepeater();

  const openRows = app.inspector.getByRole('button', { name: 'Rows and data file…', exact: true });
  const rows = app.page.getByRole('dialog', { name: 'Repeater data · Repeater', exact: true });
  await openRows.click();
  const date = rows.getByRole('textbox', { name: 'Repeater item 1 Target time date', exact: true });
  const city = rows.getByRole('textbox', { name: 'Repeater item 1 city-name', exact: true });
  const pick = rows.getByRole('button', { name: 'Repeater item 1 bg', exact: true });
  const upload = rows.getByRole('button', {
    name: 'Upload image for Repeater item 1 bg',
    exact: true,
  });
  await expect(pick).toBeVisible();
  await expect(upload).toBeVisible();
  const [dateBox, cityBox, pickBox, uploadBox] = await Promise.all([
    date.locator('..').boundingBox(),
    city.boundingBox(),
    pick.boundingBox(),
    upload.boundingBox(),
  ]);
  if (!dateBox || !cityBox || !pickBox || !uploadBox) {
    throw new Error('All four controls need layout boxes');
  }
  expect(Math.abs(pickBox.y - dateBox.y)).toBeLessThanOrEqual(2);
  expect(Math.abs(pickBox.y - cityBox.y)).toBeLessThanOrEqual(2);
  expect(Math.abs(pickBox.y - uploadBox.y)).toBeLessThanOrEqual(2);
  expect(pickBox.x + pickBox.width).toBeLessThan(uploadBox.x);
  await expect(rows.locator('input[type="file"]:visible')).toHaveCount(0);

  await pick.click();
  const pictures = app.page.getByRole('dialog', { name: 'Choose picture for Repeater item 1 bg' });
  await pictures.getByRole('button', { name: 'No image', exact: true }).click();
  await expect(pick.locator('img')).toHaveCount(0);
  await pick.click();
  await pictures.getByRole('button', { name: 'Image', exact: true }).click();
  await expect(pick.locator('img')).toBeVisible();

  await upload.hover();
  await expect(app.page.getByRole('tooltip')).toHaveText('Upload image');
  const chooser = app.page.waitForEvent('filechooser');
  await upload.click();
  const bytes = Buffer.concat([DesignerApp.PNG_1X1, Buffer.from('new background')]);
  await (await chooser).setFiles({ name: 'new.png', mimeType: 'image/png', buffer: bytes });
  const uploaded = `data:image/png;base64,${bytes.toString('base64')}`;
  await expect(pick.locator('img')).toHaveAttribute('src', uploaded);
  await rows.getByRole('button', { name: 'Apply rows', exact: true }).click();

  await openRows.click();
  await expect(pick.locator('img')).toHaveAttribute('src', uploaded);
});

test('D-141 — hour precision hides lower target units while Preview counts the remaining seconds', async ({
  app,
}) => {
  const { page, inspector } = app;
  const now = await page.evaluate(() => new Date(2030, 0, 2, 16, 59, 19).getTime());
  await page.clock.setFixedTime(now);
  await app.newProject('Hourly countdown');
  await app.addClock();
  await app.setClockCountdown(90);
  const precision = inspector.getByRole('combobox', { name: 'target precision', exact: true });
  await expect(precision).toHaveCount(0);
  await inspector.getByRole('combobox', { name: 'target', exact: true }).selectOption('timeofday');
  await expect(precision).toHaveValue('second');
  const target = inspector.getByRole('group', {
    name: 'Countdown target time of day',
    exact: true,
  });
  const time = target.getByRole('textbox', { name: / time$/ });
  await expect(time).toHaveAttribute('placeholder', 'HH:MM:SS');
  await retype(page, time, '174259');
  await expect.poll(async () => latin(await time.inputValue())).toBe('17:42:59');

  await precision.selectOption({ label: 'Hours' });
  await expect(time).toHaveAttribute('placeholder', 'HH');
  await expect.poll(async () => latin(await time.inputValue())).toBe('17');
  await retype(page, time, '18');
  await target.getByRole('button', { name: 'Pick a time', exact: true }).click();
  const picker = page.getByRole('dialog', { name: 'Pick a time', exact: true });
  await expect(picker.getByRole('button', { name: 'Hours 18' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(picker.getByRole('group', { name: 'Minutes' })).toHaveCount(0);
  await expect(picker.getByRole('group', { name: 'Seconds' })).toHaveCount(0);
  await picker.getByRole('button', { name: 'Hours 17' }).click();
  await page.keyboard.press('Escape');
  await expect(picker).toHaveCount(0);

  await app.openPreviewModal();
  const previewTime = app.previewDialog.getByRole('textbox', {
    name: 'Target time time',
    exact: true,
  });
  await expect(previewTime).toHaveAttribute('placeholder', 'HH');
  await expect.poll(async () => latin(await previewTime.inputValue())).toBe('17');
  await app.play();
  const remaining = app.previewFrame.locator('[data-cg-clock-time]');
  await expect.poll(async () => latin((await remaining.textContent()) ?? '')).toBe('00:00:41');
});

test('D-141 — a scheduled Repeater uses minute targets in Designer, Preview and the exported VCG', async ({
  app,
}) => {
  test.setTimeout(90_000);
  const { page, inspector } = app;
  await addCityClock(app, 'datetime');
  const target = inspector.getByRole('group', {
    name: 'Countdown target date and time',
    exact: true,
  });
  await target.getByTestId('datetime-calendar').selectOption('gregorian');
  await retype(page, target.getByRole('textbox', { name: / date$/ }), '20300102');
  const time = target.getByRole('textbox', { name: / time$/ });
  await retype(page, time, '174259');
  await inspector
    .getByRole('combobox', { name: 'target precision', exact: true })
    .selectOption({ label: 'Minutes' });
  await expect(time).toHaveAttribute('placeholder', 'HH:MM');
  await expect.poll(async () => latin(await time.inputValue())).toBe('17:42');
  await retype(page, time, '1743');
  await app.openComposition('comp1');
  await app.addRepeater();
  await inspector
    .getByRole('combobox', { name: 'schedule by', exact: true })
    .selectOption('targetTime');
  await inspector.getByRole('button', { name: 'Rows and data file…', exact: true }).click();
  const rows = page.getByRole('dialog', { name: 'Repeater data · Repeater', exact: true });
  const first = rows.getByRole('group', { name: 'Repeater item 1 Target time', exact: true });
  const rowTime = first.getByRole('textbox', { name: / time$/ });
  await expect(rowTime).toHaveAttribute('placeholder', 'HH:MM');
  await expect.poll(async () => latin(await rowTime.inputValue())).toBe('17:43');
  await first.getByRole('button', { name: 'Pick a time', exact: true }).click();
  const picker = page.getByRole('dialog', { name: 'Pick a time', exact: true });
  await expect(picker.getByRole('button', { name: 'Hours 17' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(picker.getByRole('group', { name: 'Seconds' })).toHaveCount(0);
  await picker.getByRole('button', { name: 'Minutes 45' }).click();
  await page.keyboard.press('Escape');
  await expect(picker).toHaveCount(0);
  await rows.getByRole('button', { name: 'Apply rows', exact: true }).click();

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Export .vcg', exact: true }).click(),
  ]);
  const { manifest, scene } = await unpack(await readFile(await download.path()));
  expect(manifest.compatibility.minRuntimeVersion).toBe('1.3.8');
  const repeater = scene.layers
    .flatMap((layer) => layer.children)
    .find((element) => element.type === 'repeater');
  expect(repeater?.schedule?.targetFieldId).toBe('targetTime');
  expect(repeater?.items[0]?.['targetTime']).toMatch(/^2030-01-02T17:45:00[+-]\d{2}:\d{2}$/);
  expect(repeater?.items[1]?.['targetTime']).toMatch(/^2030-01-02T17:43:00[+-]\d{2}:\d{2}$/);
  const city = scene.compositions?.find((comp) => comp.name === 'City');
  const clock = city?.layers
    .flatMap((layer) => layer.children)
    .find((element) => element.type === 'clock');
  expect(clock?.targetPrecision).toBe('minute');

  await app.setDataKey('schedule');
  await app.openPreviewModal();
  await app.previewDialog.getByRole('button', { name: /Edit rows/ }).click();
  const preview = page.getByRole('dialog', { name: 'Rows · schedule', exact: true });
  const previewTime = preview.getByRole('textbox', {
    name: 'schedule item 1 Target time time',
    exact: true,
  });
  await expect(previewTime).toHaveAttribute('placeholder', 'HH:MM');
  await expect.poll(async () => latin(await previewTime.inputValue())).toBe('17:45');
});
