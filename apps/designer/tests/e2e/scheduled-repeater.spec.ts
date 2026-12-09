import { readFile } from 'node:fs/promises';
import { buildStructuredRowsXlsx, unpack } from '@cg/vcg-format';
import { expect, test } from './fixtures/designer.js';

test('D-220 — an Excel schedule shows ten cities and refills when the first expires', async ({
  app,
}) => {
  test.setTimeout(90_000);
  const clock = app.page.clock;
  await clock.install();
  await app.newProject('CitySchedule');
  await app.newComposition('City');
  await app.openComposition('City');
  await app.addRectangle({ x: 90, y: 120 });
  const [backgroundId] = await app.timelineRowIds();
  if (backgroundId === undefined) throw new Error('The city needs a background layer');
  await app.addTextElement({ x: 100, y: 60 });
  await app.setDataKey('city');
  await app.addClock({ x: 350, y: 60 });
  await app.inspector
    .getByRole('combobox', { name: 'mode', exact: true })
    .selectOption('countdown');
  await app.inspector
    .getByRole('combobox', { name: 'target', exact: true })
    .selectOption('datetime');
  await app.inspector.getByTestId('steps-edit').click();
  const steps = app.page.getByRole('dialog', { name: /^Steps of / });
  await steps.getByTestId('steps-add-zero').click();
  await steps.getByTestId('steps-add-change').click();
  const change = steps.locator('[data-testid="step-changes"] [data-change]').last();
  await change
    .locator('xpath=ancestor::tr[1]')
    .getByRole('combobox', { name: 'element', exact: true })
    .selectOption(backgroundId);
  await change.getByRole('combobox', { name: 'property' }).selectOption('fill');
  const fill = change.getByRole('textbox', { name: 'value hex value', exact: true });
  await fill.fill('D50000');
  await fill.press('Enter');
  await steps.getByRole('button', { name: 'Done' }).click();
  await app.addOutPoint();
  await app.openComposition('comp1');
  await app.addOutPoint();
  await app.addRepeater();
  await app.inspector
    .getByRole('combobox', { name: 'schedule by', exact: true })
    .selectOption('targetTime');
  const sourceLimit = app.inspector.getByLabel('source item limit', { exact: true });
  await sourceLimit.fill('30');
  await sourceLimit.press('Enter');
  await expect(app.inspector.getByLabel('visible items', { exact: true })).toHaveValue('10');
  await expect(app.inspector.getByLabel('keep after zero', { exact: true })).toHaveValue('60');

  const firstAt = (await app.page.evaluate(() => Date.now())) + 180_000;
  const bytes = await buildStructuredRowsXlsx({
    fields: [
      { id: 'city', label: 'city', type: 'text', default: '', required: false },
      { id: 'targetTime', label: 'Target time', type: 'text', default: '', required: false },
    ],
    rows: Array.from({ length: 30 }, (_, index) => ({
      id: `city-${String(index + 1)}`,
      city: `City ${String.fromCharCode(65 + Math.floor(index / 26), 65 + (index % 26))}`,
      targetTime: new Date(firstAt + index * 120_000).toISOString(),
    })).reverse(),
  });
  const incompatible = await buildStructuredRowsXlsx({
    fields: [{ id: 'other', label: 'Other', type: 'text', default: '', required: false }],
    rows: [{ id: 'incompatible', other: 'Other' }],
  });
  // Supply an actual workbook through the browser's file adapter.
  await app.page.evaluate(
    ({ workbook, rejected }) => {
      let replaced = false;
      window.cg.textSources.pickStructuredRows = async () => {
        if (replaced) {
          return {
            bridgePath: 'invalid.xlsx',
            sourcePath: 'invalid.xlsx',
            name: 'invalid.xlsx',
            content: Uint8Array.from(rejected),
          };
        }
        replaced = true;
        return {
          bridgePath: 'cities.xlsx',
          sourcePath: 'cities.xlsx',
          name: 'cities.xlsx',
          content: Uint8Array.from(workbook),
        };
      };
      window.cg.textSources.reloadStructuredRows = async () => Uint8Array.from(workbook);
    },
    { workbook: Array.from(bytes), rejected: Array.from(incompatible) },
  );

  await app.inspector.getByRole('button', { name: 'Rows and data file…', exact: true }).click();
  const rowsDialog = app.page.getByRole('dialog', {
    name: 'Repeater data · Repeater',
    exact: true,
  });
  const connect = rowsDialog.getByRole('button', {
    name: 'Connect existing Excel file…',
    exact: true,
  });
  await connect.click();
  await expect(rowsDialog.getByText('File connected: cities.xlsx')).toBeVisible();
  for (const name of [
    'Connect existing Excel file…',
    'Save and connect another Excel file…',
    'Reload connected file',
    'Detach file',
  ]) {
    const action = rowsDialog.getByRole('button', { name, exact: true });
    await expect(action).toHaveText('');
    await expect(action.locator('svg')).toBeVisible();
    await action.hover();
    await expect(app.page.getByRole('tooltip')).toHaveText(name);
  }
  await expect(rowsDialog.getByRole('button', { name: 'Add item', exact: true })).toBeDisabled();
  await expect(rowsDialog.getByTitle(/Raise source item limit to add more/)).toBeVisible();
  await expect(rowsDialog.getByRole('textbox', { name: 'Repeater item 30 city' })).toHaveValue(
    'City AA',
  );
  await connect.click();
  await expect(rowsDialog.getByText(/^Could not connect the Excel file:/)).toBeVisible();
  await expect(rowsDialog.getByText('Connected · cities.xlsx', { exact: true })).toBeVisible();
  await expect(rowsDialog.getByRole('textbox', { name: 'Repeater item 30 city' })).toHaveValue(
    'City AA',
  );
  await rowsDialog.getByRole('button', { name: 'Reload connected file', exact: true }).click();
  await expect(rowsDialog.getByText('30 rows reloaded from cities.xlsx.')).toBeVisible();
  await rowsDialog.getByRole('button', { name: 'Apply rows', exact: true }).click();

  const [download] = await Promise.all([
    app.page.waitForEvent('download'),
    app.page.getByRole('button', { name: 'Export .vcg', exact: true }).click(),
  ]);
  const { manifest, scene } = await unpack(await readFile(await download.path()));
  expect(manifest.compatibility.minRuntimeVersion).toBe('1.3.1');
  const repeater = scene.layers
    .flatMap((layer) => layer.children)
    .find((element) => element.type === 'repeater');
  expect(repeater?.schedule).toEqual({
    targetFieldId: 'targetTime',
    visibleCount: 10,
    lingerMs: 60_000,
  });
  expect(repeater?.items).toHaveLength(30);

  await app.openPreviewModal();
  await app.play();
  const rows = app.previewFrame.locator('[data-cg-repeater-row]:visible');
  const firstBackground = rows.first().locator(`[data-cg-element-id="${backgroundId}"]`);
  await expect(rows).toHaveCount(10);
  await expect(rows.first()).toContainText('City AA');
  await expect(rows.last()).toContainText('City AJ');
  await expect(rows.getByText('City AK')).toHaveCount(0);
  await expect(firstBackground).not.toHaveCSS('background-color', 'rgb(213, 0, 0)');

  await clock.fastForward(firstAt + 1_000 - (await app.page.evaluate(() => Date.now())));
  await expect(rows.first()).toContainText('City AA');
  await expect(firstBackground).toHaveCSS('background-color', 'rgb(213, 0, 0)');
  await clock.fastForward(60_000);
  await expect(rows).toHaveCount(10);
  await expect(rows.first()).toContainText('City AB');
  await expect(rows.last()).toContainText('City AK');
  await expect(rows.getByText('City AA')).toHaveCount(0);
});
