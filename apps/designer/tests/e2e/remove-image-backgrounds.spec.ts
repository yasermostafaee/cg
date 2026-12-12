import { readFile } from 'node:fs/promises';
import type { Locator, Page } from '@playwright/test';
import { readZipEntry } from '@cg/vcg-format';
import { expect, test } from './fixtures/designer.js';

async function openSequenceImport(page: Page): Promise<Locator> {
  await page.getByRole('button', { name: 'Project assets' }).click();
  await page.getByRole('button', { name: 'Add asset' }).dispatchEvent('pointerdown');
  await page.getByRole('menuitem', { name: 'Image sequence…', exact: true }).click();
  return page.getByRole('dialog', { name: 'Image sequence', exact: true });
}

async function openBackgroundTool(page: Page, selection: Locator): Promise<Locator> {
  await selection.getByRole('button', { name: 'Remove backgrounds…', exact: true }).click();
  return page.getByRole('dialog', { name: 'Remove image backgrounds' });
}

async function fixture(
  page: Page,
  name: string,
  width: number,
  height: number,
  mimeType: 'image/png' | 'image/jpeg' = 'image/png',
) {
  const data = await page.evaluate(
    ({ width, height, mimeType }) => {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (ctx === null) throw new Error('No 2D context');
      ctx.fillStyle = '#00FF00';
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = '#FF0000';
      ctx.fillRect(2, 2, width - 4, height - 4);
      ctx.fillStyle = '#00FF00';
      ctx.fillRect(3, 3, 1, 1);
      const pixel = ctx.createImageData(1, 1);
      pixel.data.set([0, 0, 255, 128]);
      ctx.putImageData(pixel, 4, 4);
      return canvas.toDataURL(mimeType).split(',')[1] ?? '';
    },
    { width, height, mimeType },
  );
  return { name, mimeType, buffer: Buffer.from(data, 'base64') };
}

async function chooseImages(
  page: Page,
  dialog: Locator,
  files: Awaited<ReturnType<typeof fixture>>[],
): Promise<void> {
  const chooser = page.waitForEvent('filechooser');
  await dialog.getByRole('button', { name: 'Choose images…' }).click();
  await (await chooser).setFiles(files);
}

async function alpha(canvas: Locator, x: number, y: number): Promise<number | undefined> {
  return canvas.evaluate(
    (element: HTMLCanvasElement, { x, y }) =>
      element.getContext('2d')?.getImageData(x, y, 1, 1).data[3],
    { x, y },
  );
}

async function pngPixels(page: Page, pngBytes: Uint8Array) {
  return page.evaluate(
    async (data) => {
      const bitmap = await createImageBitmap(
        new Blob([Uint8Array.from(data)], { type: 'image/png' }),
      );
      try {
        const { width, height } = bitmap;
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx === null) throw new Error('No 2D context');
        ctx.drawImage(bitmap, 0, 0);
        return {
          width,
          height,
          backdrop: ctx.getImageData(0, 0, 1, 1).data[3],
          subject: [...ctx.getImageData(2, 2, 1, 1).data],
          enclosed: ctx.getImageData(3, 3, 1, 1).data[3],
          sourceAlpha: ctx.getImageData(4, 4, 1, 1).data[3],
        };
      } finally {
        bitmap.close();
      }
    },
    [...pngBytes],
  );
}

test.describe('D-224 — remove a shared image background', () => {
  test('samples the backdrop, protects an enclosed color, and downloads full-size PNGs with original names', async ({
    app,
    page,
  }) => {
    await app.newProject('Transparent images');
    const first = await fixture(page, 'frame_2.png', 9, 7);
    const second = await fixture(page, 'frame_۱۰.png', 701, 423);
    const selection = await openSequenceImport(page);
    await expect(selection.getByText('PNG, JPEG, WebP', { exact: true })).toBeVisible();
    await chooseImages(page, selection, [second, first]);
    const dialog = await openBackgroundTool(page, selection);

    const frame = dialog.getByRole('combobox', { name: 'Preview frame' });
    await expect(frame.getByRole('option')).toHaveText([first.name, second.name]);
    await expect(frame).toHaveValue('0');
    const original = dialog
      .getByRole('button', { name: 'Sample colour from original' })
      .locator('canvas');
    const processed = dialog.getByRole('img', { name: 'Transparent preview' });
    const removeFrom = dialog.getByRole('combobox', { name: 'Remove from' });
    await expect(removeFrom).toHaveValue('edges');
    await expect.poll(() => alpha(processed, 0, 0)).toBe(255);

    await original.click({ position: { x: 1, y: 1 } });
    await expect(dialog.getByText('#00FF00', { exact: true })).toBeVisible();
    await expect.poll(() => alpha(processed, 0, 0)).toBe(0);
    await expect.poll(() => alpha(original, 0, 0)).toBe(255);
    await expect.poll(() => alpha(processed, 3, 3)).toBe(255);
    await removeFrom.selectOption('all');
    await expect.poll(() => alpha(processed, 3, 3)).toBe(0);
    await removeFrom.selectOption('edges');
    await expect.poll(() => alpha(processed, 3, 3)).toBe(255);

    await frame.selectOption('1');
    await expect(processed).toHaveAttribute('width', '640');
    await dialog.getByRole('button', { name: 'Prepare PNG ZIP' }).click();
    const saveZip = dialog.getByRole('button', { name: 'Download PNG ZIP' });
    await expect(saveZip).toBeEnabled();

    await page.evaluate(() => {
      let pickerOpened = false;
      Object.defineProperty(window, 'showSaveFilePicker', {
        configurable: true,
        value: async ({ suggestedName }: { suggestedName: string }) => {
          if (!pickerOpened) {
            pickerOpened = true;
            document.documentElement.dataset.zipPickerCancelled = 'true';
            throw new DOMException('The picker was closed.', 'AbortError');
          }
          const directory = await navigator.storage.getDirectory();
          return directory.getFileHandle(suggestedName, { create: true });
        },
      });
    });
    await saveZip.click();
    await expect(page.locator('html')).toHaveAttribute('data-zip-picker-cancelled', 'true');
    await expect(saveZip).toBeEnabled();
    await expect(dialog.getByText('Save cancelled. The PNG ZIP is still ready.')).toBeVisible();
    await expect(dialog.getByText('Saved transparent-images.zip.', { exact: true })).toHaveCount(0);
    await saveZip.click();
    await expect(dialog.getByText('Saved transparent-images.zip.', { exact: true })).toBeVisible();
    const savedBytes = await page.evaluate(async () => {
      const directory = await navigator.storage.getDirectory();
      const handle = await directory.getFileHandle('transparent-images.zip');
      return [...new Uint8Array(await (await handle.getFile()).arrayBuffer())];
    });

    await page.evaluate(() => {
      Object.defineProperty(window, 'showSaveFilePicker', {
        configurable: true,
        value: undefined,
      });
    });
    const [download] = await Promise.all([page.waitForEvent('download'), saveZip.click()]);
    expect(download.suggestedFilename()).toBe('transparent-images.zip');
    await expect(dialog.getByText(/^Download requested/u)).toBeVisible();
    const bytes = new Uint8Array(await readFile(await download.path()));
    expect(bytes).toEqual(Uint8Array.from(savedBytes));
    const png1 = await readZipEntry(bytes, first.name);
    const png2 = await readZipEntry(bytes, second.name);
    if (png1 === undefined || png2 === undefined)
      throw new Error('The ZIP is missing numbered PNGs.');
    const contents = {
      backdrop: 0,
      subject: [255, 0, 0, 255],
      enclosed: 255,
      sourceAlpha: 128,
    };
    expect(await pngPixels(page, png1)).toEqual({ width: 9, height: 7, ...contents });
    expect(await pngPixels(page, png2)).toEqual({ width: 701, height: 423, ...contents });
  });

  test('cancels without a ZIP and refuses two frames with the same output name', async ({
    app,
    page,
  }) => {
    await app.newProject('Cancel transparent export');
    const png = await fixture(page, 'frame_02.png', 9, 7);
    const jpg = await fixture(page, 'frame_02.jpg', 9, 7, 'image/jpeg');
    const selection = await openSequenceImport(page);
    await chooseImages(page, selection, [png]);
    const dialog = await openBackgroundTool(page, selection);
    const prepare = dialog.getByRole('button', { name: 'Prepare PNG ZIP' });
    const download = dialog.getByRole('button', { name: 'Download PNG ZIP' });
    await expect(prepare).toBeEnabled();

    // Let the real PNG encoder finish on demand so the export cannot complete
    // before Playwright has exercised the modal's cancellation action.
    await page.evaluate(() => {
      const encode = HTMLCanvasElement.prototype.toBlob;
      HTMLCanvasElement.prototype.toBlob = function (callback, type, quality) {
        HTMLCanvasElement.prototype.toBlob = encode;
        window.addEventListener(
          'resume-png-encode',
          () => encode.call(this, callback, type, quality),
          {
            once: true,
          },
        );
        document.documentElement.dataset.awaitingPng = 'true';
      };
    });
    await prepare.click();
    await expect(page.locator('html')).toHaveAttribute('data-awaiting-png', 'true');
    await expect(dialog.getByRole('progressbar', { name: 'PNG conversion' })).toBeVisible();
    await dialog.getByRole('button', { name: 'Cancel conversion' }).click();
    await page.evaluate(() => window.dispatchEvent(new Event('resume-png-encode')));
    await expect(prepare).toBeEnabled();
    await expect(download).toHaveCount(0);

    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(selection).toBeVisible();
    await chooseImages(page, selection, [png, jpg]);
    await openBackgroundTool(page, selection);
    await expect(prepare).toBeEnabled();
    await prepare.click();
    await expect(dialog.getByText(/frame_02\.jpg.*both export as.*frame_02\.png/)).toBeVisible();
    await expect(download).toHaveCount(0);
  });
});
