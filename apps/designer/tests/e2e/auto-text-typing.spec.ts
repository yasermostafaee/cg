import type { Locator } from '@playwright/test';
import { expect, test, type DesignerApp } from './fixtures/designer.js';

test.use({ viewport: { width: 1228, height: 901 } });

const short = 'با عرض سلام';
const rest = ' و خسته نباشید خدمت همه عزیزان و تمامی افراد حاضر در جلسه';

async function boxOf(node: Locator) {
  await node.evaluate(async (el) => {
    await el.ownerDocument.fonts.ready;
  });
  const box = await node.boundingBox();
  if (!box) throw new Error('Missing canvas text box');
  return { ...box, right: box.x + box.width };
}

async function startEditing(app: DesignerApp) {
  await app.selectTool('Select');
  await app.deselect();
  const box = await boxOf(app.firstCanvasElement);
  await app.page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2);
  const editor = app.page.locator('[contenteditable="true"]');
  await expect(editor).toBeFocused();
  return editor;
}

test('B-488 — the Auto editor follows each draft before commit and keeps its right edge', async ({
  app,
  page,
}) => {
  await app.newProject('Live Auto text', 'fhd');
  await app.addTextElement({ x: 440, y: 140 });
  const size = app.inspector.getByLabel('Font size', { exact: true });
  await size.fill('32');
  await size.press('Enter');
  await app.inspector.getByRole('button', { name: 'Auto', exact: true }).click();
  await app.inspector.getByRole('combobox', { name: 'Keep fixed' }).selectOption('right');

  const editor = await startEditing(app);
  await page.keyboard.type(short);
  await expect(editor).toHaveText(short);
  const narrow = await boxOf(editor);
  await page.keyboard.type(rest);
  await expect(editor).toHaveText(short + rest);
  const wide = await boxOf(editor);
  expect(wide.width).toBeGreaterThan(narrow.width * 2);
  expect(Math.abs(wide.right - narrow.right)).toBeLessThan(1);
  expect(Math.abs(wide.height - narrow.height)).toBeLessThan(1);

  // Only an explicit line break should add a line while editing.
  await editor.press('Shift+Enter');
  await page.keyboard.type('تهران');
  const multiline = await boxOf(editor);
  expect(multiline.height).toBeGreaterThan(wide.height * 1.5);
  expect(Math.abs(multiline.right - wide.right)).toBeLessThan(1);

  await editor.press('Control+a');
  await page.keyboard.type(short);
  await expect(editor).toBeFocused();
  await expect(editor).toHaveText(short);
  const contracted = await boxOf(editor);
  expect(Math.abs(contracted.width - narrow.width)).toBeLessThan(1);
  expect(Math.abs(contracted.height - narrow.height)).toBeLessThan(1);
  expect(Math.abs(contracted.right - wide.right)).toBeLessThan(1);
  await editor.press('Enter');
  await expect(editor).toHaveCount(0);
  await expect(app.firstCanvasElement).toHaveText(short);
  expect(Math.abs((await boxOf(app.firstCanvasElement)).right - contracted.right)).toBeLessThan(2);

  const draft = await startEditing(app);
  await page.keyboard.type(short + rest);
  expect((await boxOf(draft)).width).toBeGreaterThan(contracted.width * 2);
  await draft.press('Escape');
  await expect(draft).toHaveCount(0);
  await expect(app.firstCanvasElement).toHaveText(short);
});

test('B-488 — a Fixed editor retains its authored dimensions while typing', async ({
  app,
  page,
}) => {
  await app.newProject('Fixed text', 'fhd');
  await app.addTextElement({ x: 40, y: 140 });
  const editor = await startEditing(app);
  await page.keyboard.type(short);
  const before = await boxOf(editor);
  await page.keyboard.type(rest);
  await expect(editor).toHaveText(short + rest);
  const after = await boxOf(editor);
  expect(after.width).toBe(before.width);
  expect(after.height).toBe(before.height);
  await editor.press('Escape');
});
