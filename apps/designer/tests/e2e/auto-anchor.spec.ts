import type { Locator } from '@playwright/test';
import { expect, test } from './fixtures/designer.js';

test.use({ viewport: { width: 1228, height: 901 } });

const long = 'با عرض سلام و خسته نباشید خدمت همه عزیزان و تمامی افراد حاضر در جلسه';
const short = 'با عرض سلام';

async function paintedBox(text: Locator) {
  await text.evaluate(async (node) => {
    await node.ownerDocument.fonts.ready;
  });
  const box = await text.boundingBox();
  if (!box) throw new Error('Text is missing from the rendered frame');
  return box;
}

for (const [anchor, fraction] of [
  ['right', 1],
  ['center', 0.5],
  ['left', 0],
] as const) {
  test(`D-227 — Auto keeps the ${anchor} point through Persian edits and Preview updates`, async ({
    app,
    page,
  }) => {
    const pinnedX = (box: { x: number; width: number }) => box.x + fraction * box.width;
    await app.newProject('Auto text anchor', 'fhd');
    await app.addTextElement({ x: 40, y: 140 });
    const text = app.firstCanvasElement;
    const keep = app.inspector.getByRole('combobox', { name: 'Keep fixed' });
    const auto = app.inspector.getByRole('button', { name: 'Auto', exact: true });
    const size = app.inspector.getByLabel('Font size', { exact: true });
    await size.fill('32');
    await size.press('Enter');
    await expect(keep).toHaveCount(0);
    await auto.click();
    await expect(keep).toHaveValue('left');
    await app.selectTool('Select');

    async function edit(value: string) {
      await app.deselect();
      const box = await paintedBox(text);
      // Double-click the painted end of the line, even outside the original Fixed box.
      await page.mouse.dblclick(box.x + box.width - 6, box.y + box.height / 2);
      const editor = page.locator('[contenteditable="true"]');
      await expect(editor).toBeFocused();
      await editor.fill(value);
      await editor.press('Enter');
      await expect(text).toHaveText(value);
      return paintedBox(text);
    }

    const before = await edit(long);
    if (anchor === 'left') await keep.selectOption('right');
    await keep.selectOption(anchor);
    await expect(keep).toHaveValue(anchor);
    const wide = await paintedBox(text);
    expect(Math.abs(wide.x - before.x)).toBeLessThan(1);
    const narrow = await edit(short);
    expect(narrow.width).toBeLessThan(wide.width / 2);
    expect(Math.abs(pinnedX(narrow) - pinnedX(wide))).toBeLessThan(1);

    // Re-select the shortened line at its new position before binding the variable.
    await app.deselect();
    await expect(app.gizmoFrame).toHaveCount(0);
    await page.mouse.click(narrow.x + narrow.width / 2, narrow.y + narrow.height / 2);
    await expect(app.gizmoFrame).toBeVisible();
    await expect(keep).toHaveValue(anchor);
    await app.setDataKey('headline');
    await app.openPreviewModal();
    await app.play();
    const live = app.previewFrame.locator('[data-cg-element-id]');
    await expect(live).toHaveText(short);
    const initial = await paintedBox(live);
    await app.setPreviewField('headline', long);
    await app.updateAllPreviewFields();
    await expect(live).toHaveText(long);
    const updated = await paintedBox(live);
    expect(updated.width).toBeGreaterThan(initial.width * 2);
    expect(Math.abs(pinnedX(updated) - pinnedX(initial))).toBeLessThan(1);
  });
}
