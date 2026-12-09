import type { Locator } from '@playwright/test';
import type { ElementChangeProperty } from '@cg/shared-schema';
import { buildStructuredRowsXlsx } from '@cg/vcg-format';
import { DesignerApp, expect, test } from './fixtures/designer.js';

// A violet 2×2 PNG. Its dimensions also distinguish it from the placed fixture.
const zeroPicture =
  'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAEElEQVR4nGMIVLoCRAwQCgAhxgUdRA5sKwAAAABJRU5ErkJggg==';

async function addedLayer(app: DesignerApp, place: () => Promise<void>): Promise<string> {
  const existing = new Set(await app.timelineRowIds());
  await place();
  const added = (await app.timelineRowIds()).find((id) => !existing.has(id));
  if (added === undefined) throw new Error('The placed element needs a timeline layer');
  return added;
}

async function addChange(
  steps: Locator,
  elementId: string,
  property: ElementChangeProperty,
): Promise<Locator> {
  const elementRow = steps.locator(`[data-step-element="${elementId}"]`);
  if ((await elementRow.count()) > 0) {
    await elementRow.getByRole('button', { name: /^Add property to / }).click();
    const change = elementRow.locator('[data-change]').last();
    await change.getByRole('combobox', { name: 'property', exact: true }).selectOption(property);
    return change;
  }
  await steps.getByTestId('steps-add-change').click();
  const key = await steps
    .locator('[data-testid="step-changes"] [data-change]')
    .last()
    .getAttribute('data-change');
  if (key === null) throw new Error('The added change needs a row key');
  const change = steps.locator(`[data-change="${key}"]`);
  await change
    .locator('xpath=ancestor::tr[1]')
    .getByRole('combobox', { name: 'element', exact: true })
    .selectOption(elementId);
  await change.getByRole('combobox', { name: 'property', exact: true }).selectOption(property);
  return change;
}

async function expectPicture(picture: Locator, expected: Buffer): Promise<void> {
  await expect
    .poll(async () => {
      const bytes = await picture.evaluate(async (element) => {
        if (!(element instanceof HTMLImageElement) || element.currentSrc === '') return [];
        const response = await fetch(element.currentSrc);
        return Array.from(new Uint8Array(await response.arrayBuffer()));
      });
      return Buffer.from(bytes);
    })
    .toEqual(expected);
}

test('B-475 — a Repeater row keeps its zero-step picture and respects authored visibility', async ({
  app,
}) => {
  test.setTimeout(90_000);
  const { page } = app;
  const { clock } = page;
  await clock.install();
  await app.newProject('RepeaterCountdownPicture');
  await app.newComposition('City');
  await app.openComposition('City');

  const backgroundId = await addedLayer(app, () => app.addRectangle({ x: 90, y: 120 }));
  await app.toggleElementVisibility(backgroundId);
  const markerId = await addedLayer(app, () => app.addRectangle({ x: 280, y: 120 }));
  await app.toggleElementVisibility(markerId);
  await app.addTextElement({ x: 100, y: 60 });
  await app.setDataKey('city');
  const pictureId = await addedLayer(app, () =>
    app.placeProjectImage('original.png', { x: 200, y: 180 }),
  );
  await app.inspector.getByRole('combobox', { name: 'fit', exact: true }).selectOption('fit-width');

  // Import the replacement as a project asset used only by the countdown Step.
  await page.getByRole('button', { name: 'Add asset', exact: true }).click();
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('menuitem', { name: 'Image…', exact: true }).click();
  await (
    await chooser
  ).setFiles({
    name: 'zero.png',
    mimeType: 'image/png',
    buffer: Buffer.from(zeroPicture, 'base64'),
  });
  await expect(
    page
      .locator('aside[aria-label="Project assets"] [draggable="true"]')
      .filter({ hasText: 'zero' }),
  ).toBeVisible();

  await app.addClock({ x: 350, y: 60 });
  await app.inspector
    .getByRole('combobox', { name: 'mode', exact: true })
    .selectOption('countdown');
  await app.inspector
    .getByRole('combobox', { name: 'target', exact: true })
    .selectOption('datetime');
  await app.inspector.getByTestId('steps-edit').click();
  const steps = page.getByRole('dialog', { name: /^Steps of / });
  const showBackground = await addChange(steps, backgroundId, 'visible');
  await showBackground.getByRole('combobox', { name: 'value', exact: true }).selectOption('show');
  const yellow = await addChange(steps, backgroundId, 'fill');
  const hex = yellow.getByRole('textbox', { name: 'value hex value', exact: true });
  await hex.fill('F5C879');
  await hex.press('Enter');

  await steps.getByTestId('steps-add-zero').click();
  await addChange(steps, backgroundId, 'opacity');
  const showMarker = await addChange(steps, markerId, 'visible');
  await showMarker.getByRole('combobox', { name: 'value', exact: true }).selectOption('show');
  const pictureChange = await addChange(steps, pictureId, 'image');
  await pictureChange.getByRole('button', { name: 'value', exact: true }).click();
  const picker = page.getByRole('dialog', { name: 'Choose picture for value', exact: true });
  await picker.getByRole('button', { name: 'zero (project)', exact: true }).click();
  await steps.getByRole('button', { name: 'Done', exact: true }).click();

  await app.addOutPoint();
  await app.openComposition('comp1');
  await app.addOutPoint();
  await app.addRepeater();
  await app.inspector
    .getByRole('combobox', { name: 'schedule by', exact: true })
    .selectOption('targetTime');

  const firstAt = (await page.evaluate(() => Date.now())) + 180_000;
  const bytes = await buildStructuredRowsXlsx({
    fields: [
      { id: 'city', label: 'city', type: 'text', default: '', required: false },
      { id: 'targetTime', label: 'Target time', type: 'text', default: '', required: false },
    ],
    rows: [
      { id: 'first', city: 'City AA', targetTime: new Date(firstAt).toISOString() },
      { id: 'second', city: 'City AB', targetTime: new Date(firstAt + 120_000).toISOString() },
    ],
  });
  await page.evaluate((workbook) => {
    window.cg.textSources.pickStructuredRows = async () => ({
      bridgePath: 'picture-cities.xlsx',
      sourcePath: 'picture-cities.xlsx',
      name: 'picture-cities.xlsx',
      content: Uint8Array.from(workbook),
    });
  }, Array.from(bytes));

  await app.inspector.getByRole('button', { name: 'Rows and data file…', exact: true }).click();
  const rowsDialog = page.getByRole('dialog', { name: 'Repeater data · Repeater', exact: true });
  await rowsDialog
    .getByRole('button', { name: 'Connect existing Excel file…', exact: true })
    .click();
  await expect(rowsDialog.getByText('File connected: picture-cities.xlsx')).toBeVisible();
  await rowsDialog.getByRole('button', { name: 'Apply rows', exact: true }).click();

  await app.openPreviewModal();
  await app.play();
  const rows = app.previewFrame.locator('[data-cg-repeater-row]:visible');
  await expect(rows).toHaveCount(2);
  const first = rows.filter({ hasText: 'City AA' });
  const second = rows.filter({ hasText: 'City AB' });
  const background = first.locator(`[data-cg-element-id="${backgroundId}"]`);
  const backgroundWrapper = background.locator('..');
  const markerWrapper = first.locator(`[data-cg-element-id="${markerId}"]`).locator('..');
  const firstPicture = first.locator(`[data-cg-element-id="${pictureId}"] img`);
  const secondPicture = second.locator(`[data-cg-element-id="${pictureId}"] img`);
  const baseBytes = DesignerApp.PNG_1X1;
  const zeroBytes = Buffer.from(zeroPicture, 'base64');
  await expect(backgroundWrapper).toHaveCSS('opacity', '1');
  await expect(background).toHaveCSS('background-color', 'rgb(245, 200, 121)');
  await expect(markerWrapper).toHaveCSS('opacity', '0');
  await expectPicture(firstPicture, baseBytes);
  await expectPicture(secondPicture, baseBytes);

  await clock.fastForward(firstAt + 1_000 - (await page.evaluate(() => Date.now())));
  await expect(backgroundWrapper).toHaveCSS('opacity', '0');
  await expect(markerWrapper).toHaveCSS('opacity', '1');
  await expectPicture(firstPicture, zeroBytes);
  await expectPicture(secondPicture, baseBytes);

  // The other row's clock keeps ticking, waking Preview's asset observer.
  await clock.runFor(1_200);
  await expectPicture(firstPicture, zeroBytes);
  await expect(firstPicture).toHaveJSProperty('naturalWidth', 2);
  await expectPicture(secondPicture, baseBytes);
});
