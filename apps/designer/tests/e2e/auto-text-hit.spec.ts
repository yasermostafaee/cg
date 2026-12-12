import { expect, test } from './fixtures/designer.js';

test.use({ viewport: { width: 1228, height: 901 } });

test('B-485 — Auto text picks follow the painted box after growing and shrinking', async ({
  app,
  page,
}) => {
  await page.getByRole('button', { name: 'New project' }).click();
  const project = page.getByRole('dialog', { name: 'New project' });
  await project.getByLabel('Project name').fill('Auto text selection');
  await project.getByRole('combobox', { name: 'Resolution preset' }).selectOption('fhd');
  await project.getByRole('combobox', { name: 'Frame rate' }).selectOption('25');
  await project.getByRole('button', { name: 'Create' }).click();
  await app.expectStudio();
  await app.addTextElement({ x: 40, y: 140 });
  const text = app.firstCanvasElement;
  const fixed = await text.boundingBox();
  if (!fixed) throw new Error('Missing initial text box');

  // Leave room for the entire line across different Persian font fallbacks.
  const size = app.inspector.getByLabel('Font size', { exact: true });
  await size.fill('32');
  await size.press('Enter');
  const auto = app.inspector.getByRole('button', { name: 'Auto', exact: true });
  await auto.click();
  await app.inspector.getByRole('button', { name: 'Background fill' }).click();
  const hex = page.getByRole('textbox', { name: 'Hex colour value' });
  await hex.fill('008040');
  await hex.press('Enter');
  await page.keyboard.press('Escape');
  await expect(text).toHaveCSS('background-color', 'rgb(0, 128, 64)');
  await app.selectTool('Select');

  async function edit(value: string) {
    await app.deselect();
    const box = await text.boundingBox();
    if (!box) throw new Error('Missing rendered text');
    await page.mouse.dblclick(box.x + 10, box.y + box.height / 2);
    const editor = page.locator('[contenteditable="true"]');
    await expect(editor).toBeFocused();
    await editor.fill(value);
    await editor.press('Enter');
    await expect(text).toHaveText(value);
    await app.deselect();
    await expect(app.gizmoFrame).toHaveCount(0);
  }

  await edit('با عرض سلام و خسته نباشید خدمت همه عزیزان و تمامی افراد حاضر در جلسه');
  const long = await text.boundingBox();
  if (!long) throw new Error('Missing long text');
  const x = long.x + long.width - 6;
  expect(x).toBeGreaterThan(fixed.x + fixed.width);
  await page.mouse.click(x, long.y + long.height / 2);
  await expect(app.gizmoFrame).toBeVisible();
  await expect(auto).toHaveAttribute('aria-pressed', 'true');

  // The portion of the old fixed box outside the shortened line is now empty.
  await edit('سلام');
  const short = await text.boundingBox();
  if (!short) throw new Error('Missing short text');
  const emptyX = fixed.x + fixed.width - 10;
  expect(emptyX).toBeGreaterThan(short.x + short.width);
  await page.mouse.click(emptyX, short.y + short.height / 2);
  await expect(app.gizmoFrame).toHaveCount(0);
  await expect(app.elementNameInput).toHaveCount(0);
});
