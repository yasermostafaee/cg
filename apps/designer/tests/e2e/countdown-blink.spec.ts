import type { Locator } from '@playwright/test';
import { expect, test } from './fixtures/designer.js';

async function setPeriod(element: Locator, ms: number): Promise<void> {
  const period = element.getByRole('spinbutton', { name: 'blink period' });
  await period.fill(String(ms));
  await period.press('Enter');
  await expect(period).toHaveValue(String(ms));
}

async function alternateColor(element: Locator, property: string, value: string): Promise<void> {
  await element.getByRole('combobox', { name: 'blink effect' }).selectOption('color');
  await expect(element.getByRole('combobox', { name: 'blink color property' })).toHaveValue(
    property,
  );
  const hex = element.getByRole('textbox', { name: 'alternate color hex value' });
  await hex.fill(value);
  await hex.press('Enter');
}

test('D-222 — Steps groups an element’s changes and rehearses both blink effects', async ({
  app,
}) => {
  test.setTimeout(90_000);
  const { page } = app;
  const { clock } = page;
  // The fresh starter writes its own deadlines at creation. Keep that opening
  // second fixed while editing, without pausing the Studio's animation frames.
  const openedAt = Date.parse('2026-12-09T12:00:00Z');
  await clock.install({ time: openedAt });
  await clock.setFixedTime(openedAt);
  await page.getByTestId('starter-card').filter({ hasText: 'اذان مغرب مراکز استان‌ها' }).click();
  await app.expectStudio();
  await app.openComposition('کارت شهر');
  const existing = new Set(await app.timelineRowIds());
  await app.addRectangle({ x: 120, y: 120 });
  const shapeId = (await app.timelineRowIds()).find((id) => !existing.has(id));
  if (shapeId === undefined) throw new Error('The city card needs a shape to blink');

  await app.openComposition('نوار اذان مغرب');
  await page.locator('.cg-tl-row[data-element-id="maghrib-cities"]').click();
  await app.inspector.getByRole('button', { name: 'Edit scheduled countdown steps' }).click();
  const steps = page.getByRole('dialog', { name: 'Steps of محرک رسیدن اذان', exact: true });
  const table = steps.getByTestId('step-changes');
  const elementRows = table.locator('tbody > tr');
  await expect(elementRows).toHaveCount(3);
  const timeRow = table.locator('[data-step-element="maghrib-city-time"]');
  await expect(timeRow.getByRole('combobox', { name: 'element', exact: true })).toHaveCount(1);
  await expect(timeRow.locator('[data-change]')).toHaveCount(2);
  const nameRow = table.locator('[data-step-element="maghrib-city-name"]');
  for (const row of [nameRow, timeRow]) {
    await expect(row.getByRole('combobox', { name: 'blink effect' })).toHaveValue('color');
    await expect(row.getByRole('combobox', { name: 'blink color property' })).toHaveValue(
      'textColor',
    );
    await expect(row.getByRole('textbox', { name: 'alternate color hex value' })).toHaveValue(
      'FFBE43',
    );
    await expect(row.getByRole('spinbutton', { name: 'blink duration' })).toHaveValue('3');
    await expect(row.getByRole('spinbutton', { name: 'blink period' })).toHaveValue('1000');
  }
  await setPeriod(timeRow, 800);
  await alternateColor(timeRow, 'textColor', 'F24A75');
  await nameRow.getByRole('combobox', { name: 'blink effect' }).selectOption('visibility');
  await expect(nameRow.getByRole('combobox', { name: 'blink effect' })).toHaveValue('visibility');
  await setPeriod(nameRow, 600);

  await steps.getByTestId('steps-add-change').click();
  await elementRows
    .last()
    .getByRole('combobox', { name: 'element', exact: true })
    .selectOption(shapeId);
  const shapeRow = table.locator(`[data-step-element="${shapeId}"]`);
  await shapeRow.getByRole('combobox', { name: 'property', exact: true }).selectOption('blink');
  await shapeRow.getByRole('combobox', { name: 'value', exact: true }).selectOption('timed');
  await setPeriod(shapeRow, 800);
  await alternateColor(shapeRow, 'fill', '1AB7AD');
  await expect(elementRows).toHaveCount(4);
  await steps.getByRole('button', { name: 'Done' }).click();

  await app.openComposition('اذان مغرب مراکز استان‌ها');
  await app.openPreviewModal();
  await clock.pauseAt(openedAt);
  await clock.setSystemTime(openedAt);
  await app.play();
  const first = app.previewFrame.locator('[data-cg-repeater-row]:visible').first();
  const artwork = first.locator('[data-cg-element-id="maghrib-city-artwork"]');
  const name = first.locator('[data-cg-element-id="maghrib-city-name"]');
  const time = first.locator('[data-cg-element-id="maghrib-city-time"]');
  const shape = first.locator(`[data-cg-element-id="${shapeId}"]`);
  await expect(artwork).toBeVisible();
  await clock.fastForward(59_900);
  await expect(artwork).not.toHaveAttribute('data-cg-step-asset-id', /.+/);
  await clock.runFor(200);
  await expect(artwork).toHaveAttribute('data-cg-step-asset-id', /.+/);
  await expect(time).toHaveCSS('color', 'rgb(255, 243, 209)');
  const ordinaryFill = await shape.evaluate((element) => getComputedStyle(element).backgroundColor);
  await clock.runFor(440);
  await expect(time).toHaveCSS('color', 'rgb(242, 74, 117)');
  await expect(shape).toHaveCSS('background-color', 'rgb(26, 183, 173)');

  const visibility = await name.evaluate((element) => {
    const wrapper = element.closest('[data-cg-step-wrap]');
    const blink = wrapper?.getAnimations().find((animation) => animation instanceof CSSAnimation);
    if (blink === undefined || wrapper === null) throw new Error('No visibility blink');
    blink.pause();
    blink.currentTime = 100;
    const first = getComputedStyle(wrapper).visibility;
    blink.currentTime = 400;
    return {
      period: blink.effect?.getTiming().duration,
      first,
      second: getComputedStyle(wrapper).visibility,
    };
  });
  expect(visibility).toEqual({ period: 600, first: 'visible', second: 'hidden' });
  await clock.fastForward(2800);
  await expect(time).toHaveCSS('color', 'rgb(255, 243, 209)');
  await expect(shape).toHaveCSS('background-color', ordinaryFill);
});
