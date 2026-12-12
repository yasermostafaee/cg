import { expect, test } from './fixtures/designer.js';

test('Designer ignores backdrop clicks and keeps the selected images and prepared crop', async ({
  app,
  page,
}) => {
  await app.newProject('Keep unsaved crops');
  await page.getByRole('button', { name: 'Project assets' }).click();
  await page.getByRole('button', { name: 'Add asset' }).dispatchEvent('pointerdown');
  await page.getByRole('menuitem', { name: 'Image sequence…', exact: true }).click();
  const sequence = page.getByRole('dialog', { name: 'Image sequence', exact: true });
  const png = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 120;
    canvas.height = 80;
    return canvas.toDataURL('image/png').split(',')[1] ?? '';
  });
  const chooser = page.waitForEvent('filechooser');
  await sequence.getByRole('button', { name: 'Choose images…' }).click();
  await (
    await chooser
  ).setFiles({
    name: 'frame_01.png',
    mimeType: 'image/png',
    buffer: Buffer.from(png, 'base64'),
  });
  const edit = sequence.getByRole('button', { name: 'Crop or remove backgrounds…' });
  await edit.click();
  const editor = page.getByRole('dialog', { name: 'Crop or remove backgrounds', exact: true });
  await editor.getByRole('checkbox', { name: 'Crop', exact: true }).check();
  const width = editor.getByLabel('Crop W', { exact: true });
  await width.fill('72');
  await editor.getByRole('button', { name: 'Prepare PNGs' }).click();
  const prepared = editor.getByRole('button', { name: 'Download PNG ZIP' });
  await expect(prepared).toBeVisible();

  // Hit the actual dimmed surface around the top dialog, including pointerdown and click.
  await editor.locator('..').click({ position: { x: 5, y: 5 } });
  await expect(editor).toBeVisible();
  await expect(width).toHaveValue('72');
  await expect(prepared).toBeVisible();

  await editor.getByTitle('Close', { exact: true }).click();
  await expect(editor).toHaveCount(0);
  await sequence.locator('..').click({ position: { x: 5, y: 5 } });
  await expect(sequence.getByText('1 file selected', { exact: true })).toBeVisible();

  await edit.click();
  await expect(editor).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(editor).toHaveCount(0);
  await sequence.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(sequence).toHaveCount(0);
});
