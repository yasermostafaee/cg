import type { Locator, Page } from '@playwright/test';
import { expect, test } from './fixtures/designer.js';

/** Read the painted tile, including CSS fit. drawImage(video) alone would see cropped-off pixels. */
async function hasBothMarks(page: Page, poster: Locator): Promise<boolean> {
  const shot = await poster.screenshot();
  return page.evaluate(async (png) => {
    const bytes = Uint8Array.from(atob(png), (s) => s.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
    const canvas = document.createElement('canvas');
    const { width, height } = bitmap;
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d')!;
    context.drawImage(bitmap, 0, 0);
    bitmap.close();
    const pixels = context.getImageData(0, 0, width, height).data;
    let left = false;
    let right = false;
    for (let i = 0; i < pixels.length; i += 4) {
      const col = (i / 4) % width;
      if (col < width / 4 && pixels[i]! > 190 && pixels[i + 1]! < 90) left = true;
      if (col > (3 * width) / 4 && pixels[i + 1]! > 190 && pixels[i]! < 90) right = true;
    }
    return left && right;
  }, shot.toString('base64'));
}

for (const blankMiddle of [false, true]) {
  test(
    'B-481 — Project Assets shows the complete poster in both views · ' +
      (blankMiddle ? 'transparent middle' : 'visible middle'),
    async ({ app, page }) => {
      await app.newProject('Wide transparent video');
      await page.getByRole('button', { name: 'Project assets' }).click();
      // A transparent opening followed by two marks well outside the centre square.
      const frames = await page.evaluate((blank) => {
        const canvas = document.createElement('canvas');
        canvas.width = 192;
        canvas.height = 64;
        const ctx = canvas.getContext('2d')!;
        const clear = canvas.toDataURL();
        ctx.fillStyle = '#ff0000';
        ctx.fillRect(0, 0, 40, 64);
        ctx.fillStyle = '#00ff00';
        ctx.fillRect(152, 0, 40, 64);
        const marked = canvas.toDataURL();
        return blank
          ? [clear, marked, marked, clear, clear, clear, marked, marked]
          : [clear, clear, marked, marked, marked, marked, marked, clear];
      }, blankMiddle);
      await page.getByRole('button', { name: 'Add asset' }).dispatchEvent('pointerdown');
      await page.getByRole('menuitem', { name: 'Image sequence…', exact: true }).click();
      const picker = page.getByRole('dialog', { name: 'Image sequence', exact: true });
      const chooser = page.waitForEvent('filechooser');
      await picker.getByRole('button', { name: 'Choose images…' }).click();
      await (
        await chooser
      ).setFiles(
        frames.map((frame, i) => ({
          name: `wide_0${String(i)}.png`,
          mimeType: 'image/png',
          buffer: Buffer.from(frame.slice(frame.indexOf(',') + 1), 'base64'),
        })),
      );
      await picker.getByRole('button', { name: 'Import as video…' }).click();
      const convert = page.getByRole('dialog', { name: 'Import image sequence' });
      await convert.getByRole('button', { name: 'Convert & import' }).click();
      await convert.getByRole('button', { name: 'Place element' }).click({ timeout: 25_000 });
      await expect(convert).not.toBeAttached();
      const tile = page.locator('[data-role="assets-grid"] video');
      if (!blankMiddle)
        await expect.poll(() => hasBothMarks(page, app.inspector.locator('video'))).toBe(true);
      for (const next of ['list', 'grid']) {
        await expect(tile).toBeVisible();
        await expect.poll(() => hasBothMarks(page, tile)).toBe(true);
        await page.getByRole('button', { name: `Switch to ${next} view` }).click();
      }
    },
  );
}
