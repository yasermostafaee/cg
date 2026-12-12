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
  await selection.getByRole('button', { name: 'Crop or remove backgrounds…', exact: true }).click();
  return page.getByRole('dialog', { name: 'Crop or remove backgrounds', exact: true });
}

async function enableSampling(dialog: Locator, trigger = 'Add colour'): Promise<Locator> {
  await dialog.getByRole('button', { name: trigger, exact: true }).click();
  const picker = dialog.page().getByRole('dialog', { name: 'Colour picker', exact: true });
  const eyedropper = picker.getByRole('button', { name: 'Eyedropper', exact: true });
  await expect(eyedropper).toHaveAttribute('aria-pressed', 'false');
  if (trigger === 'Add colour') {
    await expect(picker.getByRole('textbox', { name: 'Hex colour value' })).toHaveValue('');
  }
  await eyedropper.click();
  await expect(eyedropper).toHaveAttribute('aria-pressed', 'true');
  return dialog.getByRole('button', { name: 'Original image', exact: true }).locator('canvas');
}

async function enterColour(page: Page, dialog: Locator, hex: string, name = 'Add colour') {
  await dialog.getByRole('button', { name, exact: true }).click();
  const field = page.getByRole('textbox', { name: 'Hex colour value' });
  await field.fill(hex);
  await field.press('Enter');
  await page.keyboard.press('Escape');
}

async function fixture(
  page: Page,
  name: string,
  width: number,
  height: number,
  mimeType: 'image/png' | 'image/jpeg' = 'image/png',
  backdrop = '#00FF00',
) {
  const data = await page.evaluate(
    ({ width, height, mimeType, backdrop }) => {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (ctx === null) throw new Error('No 2D context');
      ctx.fillStyle = backdrop;
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = '#FF0000';
      ctx.fillRect(2, 2, width - 4, height - 4);
      ctx.fillStyle = backdrop;
      ctx.fillRect(3, 3, 1, 1);
      const pixel = ctx.createImageData(1, 1);
      pixel.data.set([0, 0, 255, 128]);
      ctx.putImageData(pixel, 4, 4);
      return canvas.toDataURL(mimeType).split(',')[1] ?? '';
    },
    { width, height, mimeType, backdrop },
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
          origin: [...ctx.getImageData(0, 0, 1, 1).data],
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

async function thumbnailPixels(thumbnail: Locator) {
  return thumbnail.evaluate(async (image: HTMLImageElement) => {
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (ctx === null) throw new Error('No 2D context');
    ctx.drawImage(image, 0, 0);
    return {
      width: canvas.width,
      height: canvas.height,
      origin: [...ctx.getImageData(0, 0, 1, 1).data],
    };
  });
}

async function preparePng(page: Page, dialog: Locator) {
  await page.evaluate(() => {
    Object.defineProperty(window, 'showSaveFilePicker', { configurable: true, value: undefined });
  });
  await dialog.getByRole('button', { name: 'Prepare PNGs' }).click();
}

async function prepareAndReadPng(page: Page, dialog: Locator, filename: string) {
  await preparePng(page, dialog);
  return pngPixels(page, await downloadPreparedPng(page, dialog, filename));
}

async function downloadPreparedPng(page: Page, dialog: Locator, filename: string) {
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    dialog.getByRole('button', { name: 'Download PNG ZIP' }).click(),
  ]);
  const png = await readZipEntry(new Uint8Array(await readFile(await download.path())), filename);
  if (png === undefined) throw new Error('Missing prepared PNG: ' + filename);
  return png;
}

test.describe('D-224 — remove a shared image background', () => {
  test('fits presets inside the crop and locks a custom ratio for fields and corner drags', async ({
    app,
    page,
  }) => {
    await app.newProject('Crop ratio');
    const selection = await openSequenceImport(page);
    await chooseImages(page, selection, [await fixture(page, 'crop.png', 240, 160)]);
    const dialog = await openBackgroundTool(page, selection);
    const crop = dialog.getByRole('checkbox', { name: 'Crop', exact: true });
    const ratio = dialog.getByRole('combobox', { name: 'Aspect ratio', exact: true });
    const keep = dialog.getByRole('checkbox', { name: 'Keep', exact: true });
    const reset = dialog.getByRole('button', { name: 'Reset crop', exact: true });
    const x = dialog.getByLabel('Crop X', { exact: true });
    const y = dialog.getByLabel('Crop Y', { exact: true });
    const w = dialog.getByLabel('Crop W', { exact: true });
    const h = dialog.getByLabel('Crop H', { exact: true });
    const result = dialog.getByRole('img', { name: 'Transparent preview' });
    async function expectCrop(left: number, top: number, width: number, height: number) {
      await expect(x).toHaveValue(String(left));
      await expect(y).toHaveValue(String(top));
      await expect(w).toHaveValue(String(width));
      await expect(h).toHaveValue(String(height));
      await expect(result).toHaveAttribute('width', String(width));
      await expect(result).toHaveAttribute('height', String(height));
    }
    async function expectFullFrame() {
      await expect(keep).not.toBeChecked();
      await expect(ratio.locator('option:checked')).toHaveText('Free');
      await expectCrop(0, 0, 240, 160);
    }
    await crop.check();
    await expectFullFrame();
    await expect(ratio.getByRole('option')).toHaveText([
      'Free',
      'Original',
      '1:1',
      '16:9',
      '9:16',
      '4:3',
      '3:4',
    ]);
    for (const [label, left, top, width, height] of [
      ['1:1', 40, 0, 160, 160],
      ['9:16', 75, 0, 90, 160],
      ['3:4', 60, 0, 120, 160],
    ] as const) {
      await ratio.selectOption({ label });
      await expect(keep).toBeChecked();
      await expectCrop(left, top, width, height);
      await reset.click();
      await expectFullFrame();
    }
    await w.fill('160');
    await h.fill('120');
    await x.fill('24');
    await y.fill('16');
    await ratio.selectOption({ label: '16:9' });
    await expect(keep).toBeChecked();
    await expectCrop(24, 31, 160, 90);
    await ratio.selectOption({ label: '4:3' });
    await expectCrop(44, 31, 120, 90);
    await ratio.selectOption({ label: 'Original' });
    await expect(keep).toBeChecked();
    await expectCrop(44, 36, 120, 80);

    await ratio.selectOption({ label: 'Free' });
    await expect(keep).not.toBeChecked();
    await w.fill('160');
    await expectCrop(44, 36, 160, 80);
    await keep.check();
    await expect(ratio.locator('option:checked')).toHaveText('Custom');
    await expectCrop(44, 36, 160, 80);
    await w.fill('120');
    await expect(h).toHaveValue('60');
    await h.fill('70');
    await expect(w).toHaveValue('140');
    await x.fill('20');
    await y.fill('30');
    await expectCrop(20, 30, 140, 70);

    // Drag off the diagonal. The lower right corner stays at (160, 100).
    const corner = await dialog.getByTestId('image-crop-handle-nw').boundingBox();
    if (!corner) throw new Error('Missing upper left crop handle');
    const startX = corner.x + corner.width / 2;
    const startY = corner.y + corner.height / 2;
    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(startX + 40, startY + 8, { steps: 6 });
    await page.mouse.up();
    const width = Number(await w.inputValue());
    const height = Number(await h.inputValue());
    expect(width).toBeLessThan(140);
    expect(height).toBeLessThan(70);
    expect(Math.abs(width - height * 2)).toBeLessThanOrEqual(1);
    await expectCrop(160 - width, 100 - height, width, height);
    await keep.uncheck();
    await expect(ratio.locator('option:checked')).toHaveText('Free');
    await h.fill('30');
    await expect(w).toHaveValue(String(width));
    await keep.check();
    await crop.uncheck();
    await expect(result).toHaveAttribute('width', '240');
    await expect(result).toHaveAttribute('height', '160');
    await crop.check();
    await expectFullFrame();
  });

  test('keeps the crop pixel ratio across frame shapes and leaves the colour area independent', async ({
    app,
    page,
  }) => {
    await app.newProject('Locked square batch');
    const first = await fixture(page, 'detail-01.png', 240, 160);
    const second = await fixture(page, 'detail-02.png', 480, 160);
    const selection = await openSequenceImport(page);
    await chooseImages(page, selection, [first, second]);
    const dialog = await openBackgroundTool(page, selection);
    const result = dialog.getByRole('img', { name: 'Transparent preview' });
    const ratio = dialog.getByRole('combobox', { name: 'Aspect ratio', exact: true });
    const keep = dialog.getByRole('checkbox', { name: 'Keep', exact: true });
    await dialog.getByRole('checkbox', { name: 'Crop', exact: true }).check();
    await ratio.selectOption({ label: '1:1' });
    await dialog.getByLabel('Crop W', { exact: true }).fill('80');
    await dialog.getByLabel('Crop X', { exact: true }).fill('40');
    await dialog.getByLabel('Crop Y', { exact: true }).fill('32');
    await enterColour(page, dialog, 'FF0000');
    await dialog.getByRole('button', { name: 'Limit to area' }).click();
    const original = dialog.getByTestId('original-preview-frame').locator('canvas');
    const box = await original.boundingBox();
    if (!box) throw new Error('Missing area drawing surface');
    await page.mouse.move(box.x + 55, box.y + 30);
    await page.mouse.down();
    await page.mouse.move(box.x + 95, box.y + 65, { steps: 6 });
    await page.mouse.up();
    async function expectArea(scaleX: number) {
      await expect(dialog.getByLabel('Area X', { exact: true })).toHaveValue(String(55 * scaleX));
      await expect(dialog.getByLabel('Area Y', { exact: true })).toHaveValue('30');
      await expect(dialog.getByLabel('Area W', { exact: true })).toHaveValue(String(40 * scaleX));
      await expect(dialog.getByLabel('Area H', { exact: true })).toHaveValue('35');
      await dialog.getByRole('button', { name: 'Done editing area' }).click();
    }
    async function expectSquare(left: number) {
      await expect(keep).toBeChecked();
      await expect(ratio.locator('option:checked')).toHaveText('1:1');
      await expect(dialog.getByLabel('Crop X', { exact: true })).toHaveValue(String(left));
      await expect(dialog.getByLabel('Crop Y', { exact: true })).toHaveValue('32');
      await expect(dialog.getByLabel('Crop W', { exact: true })).toHaveValue('80');
      await expect(dialog.getByLabel('Crop H', { exact: true })).toHaveValue('80');
      await expect(result).toHaveAttribute('width', '80');
      await expect(result).toHaveAttribute('height', '80');
    }
    await expectArea(1);
    await expectSquare(40);
    await expect.poll(() => alpha(result, 0, 0)).toBe(255);
    await expect.poll(() => alpha(result, 20, 0)).toBe(0);
    await dialog.getByRole('button', { name: 'Next frame', exact: true }).click();
    // A twice-as-wide frame maps the centre to x = 160. Only the colour area doubles in width.
    await expectSquare(120);
    await expect.poll(() => alpha(result, 0, 0)).toBe(0);
    await expect.poll(() => alpha(result, 75, 0)).toBe(255);
    await dialog.getByRole('button', { name: 'Edit area' }).click();
    await expectArea(2);
    await expectSquare(120);
    await preparePng(page, dialog);
    const firstPng = await downloadPreparedPng(page, dialog, first.name);
    const secondPng = await downloadPreparedPng(page, dialog, second.name);
    expect(await pngPixels(page, firstPng)).toMatchObject({
      width: 80,
      height: 80,
      origin: [255, 0, 0, 255],
    });
    expect(await pngPixels(page, secondPng)).toMatchObject({
      width: 80,
      height: 80,
      origin: [0, 0, 0, 0],
    });
    await dialog.getByRole('button', { name: 'First frame', exact: true }).click();
    await expectSquare(40);
    await expect(dialog.getByRole('button', { name: 'Import images' })).toBeEnabled();
  });

  test('zooms and scrolls the cropped result independently while keeping the prepared PNG', async ({
    app,
    page,
  }) => {
    await app.newProject('Independent result zoom');
    const file = await fixture(page, 'detail.png', 1280, 720);
    const selection = await openSequenceImport(page);
    await chooseImages(page, selection, [file]);
    const dialog = await openBackgroundTool(page, selection);
    const sourceFrame = dialog.getByTestId('original-preview-frame');
    const resultFrame = dialog.getByTestId('result-preview-frame');
    const original = sourceFrame.locator('canvas');
    const result = resultFrame.getByRole('img', { name: 'Transparent preview' });
    const sourceZoom = dialog
      .locator('figure:has([data-testid="original-preview-frame"]) figcaption')
      .getByRole('group', { name: 'Original zoom', exact: true });
    const resultZoom = dialog
      .locator('figure:has([data-testid="result-preview-frame"]) figcaption')
      .getByRole('group', { name: 'Result zoom', exact: true });
    const zoomIn = resultZoom.getByRole('button', { name: 'Zoom result in', exact: true });
    const zoomOut = resultZoom.getByRole('button', { name: 'Zoom result out', exact: true });
    const geometry = () =>
      Promise.all([sourceFrame, resultFrame, sourceZoom, resultZoom].map((el) => el.boundingBox()));
    await expect(zoomIn.locator('svg')).toBeVisible();
    await expect(zoomOut.locator('svg')).toBeVisible();
    await expect(zoomOut).toBeDisabled();
    await expect(resultZoom.getByText('Fit', { exact: true })).toBeVisible();
    await expect(result).toHaveAttribute('width', '640');
    const initial = await geometry();
    for (const [frame, controls] of [
      [sourceFrame, sourceZoom],
      [resultFrame, resultZoom],
    ] as const) {
      const image = await frame.boundingBox();
      const zoom = await controls.boundingBox();
      if (!image || !zoom) throw new Error('Missing preview or its zoom controls');
      expect(zoom.y + zoom.height).toBeLessThanOrEqual(image.y);
      expect(zoom.x + zoom.width / 2).toBeGreaterThan(image.x);
      expect(zoom.x + zoom.width / 2).toBeLessThan(image.x + image.width);
    }
    const fit = await original.boundingBox();
    if (!fit) throw new Error('The original image is missing');
    await zoomIn.click();
    await expect(resultZoom.getByText('2×', { exact: true })).toBeVisible();
    await expect(result).toHaveAttribute('width', '1280');
    await expect(sourceZoom.getByText('Fit', { exact: true })).toBeVisible();
    await expect(original).toHaveAttribute('width', '640');
    expect(await original.boundingBox()).toEqual(fit);
    expect(await geometry()).toEqual(initial);
    await zoomOut.click();
    await expect(result).toHaveAttribute('width', '640');
    await enterColour(page, dialog, 'FF0000');
    const tolerance = dialog.getByLabel('Tolerance', { exact: true });
    await tolerance.fill('35');
    await dialog.getByRole('button', { name: 'Limit to area' }).click();
    const source = await original.boundingBox();
    if (!source) throw new Error('Missing source for colour area');
    await page.mouse.move(source.x + source.width * 0.3, source.y + source.height * 0.3);
    await page.mouse.down();
    await page.mouse.move(source.x + source.width * 0.7, source.y + source.height * 0.7, {
      steps: 6,
    });
    await page.mouse.up();
    await dialog.getByRole('button', { name: 'Done editing area' }).click();
    await dialog.getByRole('checkbox', { name: 'Crop', exact: true }).check();
    const crop = { W: '960', H: '540', X: '2', Y: '2' };
    for (const [axis, value] of Object.entries(crop)) {
      await dialog.getByLabel('Crop ' + axis, { exact: true }).fill(value);
    }
    await expect(result).toHaveAttribute('width', '480');
    await preparePng(page, dialog);
    const png = await downloadPreparedPng(page, dialog, file.name);
    expect(await pngPixels(page, png)).toMatchObject({
      width: 960,
      height: 540,
      origin: [255, 0, 0, 255],
      subject: [0, 0, 255, 128],
    });

    async function scrollImage(frame: Locator, canvas: Locator) {
      const start = await canvas.boundingBox();
      if (!start) throw new Error('Missing scrollable image');
      await frame.hover();
      await page.mouse.wheel(100, 60);
      await expect.poll(async () => (await canvas.boundingBox())?.x).toBeLessThan(start.x);
      await expect.poll(async () => (await canvas.boundingBox())?.y).toBeLessThan(start.y);
    }
    await sourceZoom.getByRole('button', { name: 'Zoom in', exact: true }).click();
    await expect(original).toHaveAttribute('width', '1280');
    await expect(resultZoom.getByText('Fit', { exact: true })).toBeVisible();
    await scrollImage(sourceFrame, original);
    const sourcePosition = await original.boundingBox();
    const area = dialog.getByTestId('colour-area-outline');
    await expect(area).toBeVisible();
    const areaPosition = await area.boundingBox();
    const cropped = await geometry();
    const fittedResult = await result.boundingBox();
    if (!fittedResult) throw new Error('Missing cropped result');
    for (const level of [2, 4]) {
      await zoomIn.click();
      await expect(resultZoom.getByText(String(level) + '×', { exact: true })).toBeVisible();
      await expect(result).toHaveAttribute('width', '960');
      await expect(result).toHaveAttribute('height', '540');
      await expect.poll(() => alpha(result, 638, 358)).toBe(0);
      await expect.poll(() => alpha(result, 2, 2)).toBe(128);
      await expect
        .poll(async () => (await result.boundingBox())?.width)
        .toBeGreaterThan(fittedResult.width * (level - 1));
      expect(await geometry()).toEqual(cropped);
    }
    await expect(zoomIn).toBeDisabled();
    await scrollImage(resultFrame, result);
    await expect(sourceZoom.getByText('2×', { exact: true })).toBeVisible();
    expect(await original.boundingBox()).toEqual(sourcePosition);
    expect(await area.boundingBox()).toEqual(areaPosition);
    await expect(dialog.getByRole('button', { name: 'Colour 1 #FF0000' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(tolerance).toHaveValue('35');
    for (const [axis, value] of Object.entries(crop)) {
      await expect(dialog.getByLabel('Crop ' + axis, { exact: true })).toHaveValue(value);
    }
    await expect(dialog.getByRole('button', { name: 'Import images' })).toBeEnabled();
    expect(await downloadPreparedPng(page, dialog, file.name)).toEqual(png);
    await zoomOut.click();
    await expect(resultZoom.getByText('2×', { exact: true })).toBeVisible();
    await zoomOut.click();
    await expect(resultZoom.getByText('Fit', { exact: true })).toBeVisible();
    await expect(zoomOut).toBeDisabled();
    expect(await geometry()).toEqual(cropped);
    expect(await original.boundingBox()).toEqual(sourcePosition);
  });

  test('fits rounded 16:9 crops edge to edge without resizing the PNG or stretching a square', async ({
    app,
    page,
  }) => {
    await page.setViewportSize({ width: 1166, height: 901 });
    await app.newProject('Crop fit');
    const selection = await openSequenceImport(page);
    const file = await fixture(page, 'fit-01.png', 1920, 1080);
    await chooseImages(page, selection, [file]);
    const dialog = await openBackgroundTool(page, selection);
    await enterColour(page, dialog, 'FF0000', 'Preview background colour');
    await dialog.getByRole('checkbox', { name: 'Crop', exact: true }).check();
    const ratio = dialog.getByLabel('Aspect ratio', { exact: true });
    await ratio.selectOption({ label: '16:9' });
    await dialog.getByLabel('Crop W', { exact: true }).fill('837');
    await dialog.getByLabel('Crop X', { exact: true }).fill('558');
    await dialog.getByLabel('Crop Y', { exact: true }).fill('268');
    await expect(dialog.getByLabel('Crop H', { exact: true })).toHaveValue('471');
    const frame = dialog.getByTestId('result-preview-frame');
    const edges = (el: Locator) =>
      el.evaluate((node) => {
        const { left, top, right, bottom } = node.getBoundingClientRect();
        return [left, top, right, bottom].map((v) => Math.round(v * devicePixelRatio));
      });
    await expect.poll(() => edges(frame.locator('canvas'))).toEqual(await edges(frame));
    await preparePng(page, dialog);
    const png = await downloadPreparedPng(page, dialog, file.name);
    expect(await pngPixels(page, png)).toMatchObject({ width: 837, height: 471 });
    await ratio.selectOption({ label: '1:1' });
    const box = await frame.locator('canvas').boundingBox();
    if (!box) throw new Error('Missing square preview');
    expect(box.width).toBe(box.height);
    expect(await edges(frame.locator('canvas'))).not.toEqual(await edges(frame));
  });

  test('keeps opaque scrollbars on both zoomed images, including over a red preview', async ({
    app,
    page,
  }) => {
    await app.newProject('Preview scrollbars');
    const selection = await openSequenceImport(page);
    await chooseImages(page, selection, [await fixture(page, 'red-01.png', 1280, 720)]);
    const dialog = await openBackgroundTool(page, selection);
    await dialog.getByRole('button', { name: 'Zoom in', exact: true }).click();
    await dialog.getByRole('button', { name: 'Zoom result in', exact: true }).click();
    const tracks = async () =>
      Promise.all(
        ['original', 'result'].map(async (name) => {
          const scroller = dialog.getByTestId(name + '-preview-frame').locator(':scope > div');
          await expect
            .poll(() =>
              scroller.evaluate(
                (el) => el.scrollWidth > el.clientWidth && el.scrollHeight > el.clientHeight,
              ),
            )
            .toBe(true);
          return scroller.evaluate((el) => getComputedStyle(el).scrollbarColor);
        }),
      );
    const initial = await tracks();
    expect(initial[0]).toMatch(/^rgb\([^)]+\) rgb\([^)]+\)$/u);
    expect(initial[1]).toBe(initial[0]);
    await enterColour(page, dialog, 'FF0000', 'Preview background colour');
    await expect(dialog.getByTestId('result-preview-frame')).toHaveCSS(
      'background-color',
      'rgb(255, 0, 0)',
    );
    expect(await tracks()).toEqual(initial);
  });

  test('changes the preview background alone, including after preparing PNGs', async ({
    app,
    page,
  }) => {
    await app.newProject('Preview background');
    const first = await fixture(page, 'green-01.png', 64, 64);
    const second = await fixture(page, 'green-02.png', 128, 128);
    const selection = await openSequenceImport(page);
    await chooseImages(page, selection, [first, second]);
    const dialog = await openBackgroundTool(page, selection);
    const result = dialog.getByTestId('result-preview-frame');
    const source = dialog.getByTestId('original-preview-frame');
    const processed = dialog.getByRole('img', { name: 'Transparent preview' });
    const checker = dialog.getByRole('button', { name: 'Checkerboard', exact: true });
    await expect(checker).toHaveAttribute('aria-pressed', 'true');
    const pattern = await result.evaluate((el) => getComputedStyle(el).backgroundImage);
    expect(pattern).toContain('gradient');
    await enterColour(page, dialog, '00FF00');
    await enterColour(page, dialog, '2D4567', 'Preview background colour');
    await expect(checker).toHaveAttribute('aria-pressed', 'false');
    await expect(result).toHaveCSS('background-color', 'rgb(45, 69, 103)');
    await expect(result).toHaveCSS('background-image', 'none');
    await expect(source).toHaveCSS('background-image', pattern);
    await dialog.getByRole('checkbox', { name: 'Crop', exact: true }).check();
    await dialog.getByLabel('Crop W', { exact: true }).fill('32');
    await dialog.getByRole('button', { name: 'Next frame', exact: true }).click();
    await expect(processed).toHaveAttribute('width', '64');
    await expect(processed).toHaveAttribute('height', '128');
    await expect(result).toHaveCSS('background-color', 'rgb(45, 69, 103)');
    await expect.poll(() => alpha(source.locator('canvas'), 0, 0)).toBe(255);
    await expect.poll(() => alpha(processed, 0, 0)).toBe(0);
    expect(await prepareAndReadPng(page, dialog, second.name)).toEqual({
      width: 64,
      height: 128,
      backdrop: 0,
      origin: [0, 0, 0, 0],
      subject: [255, 0, 0, 255],
      enclosed: 0,
      sourceAlpha: 128,
    });
    await enterColour(page, dialog, '112233', 'Preview background colour');
    await expect(result).toHaveCSS('background-color', 'rgb(17, 34, 51)');
    await expect(dialog.getByRole('button', { name: 'Download PNG ZIP' })).toBeEnabled();
    await checker.click();
    await expect(checker).toHaveAttribute('aria-pressed', 'true');
    await expect(result).toHaveCSS('background-image', pattern);
    await expect(dialog.getByRole('button', { name: 'Import images' })).toBeEnabled();
    await expect(dialog.getByRole('button', { name: 'Colour 1 #00FF00' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect.poll(() => alpha(processed, 0, 0)).toBe(0);
  });

  test('applies custom removal to one swatch, then rejoins the current shared settings', async ({
    app,
    page,
  }) => {
    await app.newProject('Independent colour settings');
    const file = await fixture(page, 'palette.png', 100, 80);
    const selection = await openSequenceImport(page);
    await chooseImages(page, selection, [file]);
    const dialog = await openBackgroundTool(page, selection);
    const processed = dialog.getByRole('img', { name: 'Transparent preview' });
    const green = dialog.getByRole('button', { name: 'Colour 1 #00FF00', exact: true });
    const red = dialog.getByRole('button', { name: 'Colour 2 #FF0000', exact: true });
    const custom = dialog.getByRole('checkbox', { name: 'Custom settings' });
    const tolerance = dialog.getByLabel('Tolerance', { exact: true });
    const softness = dialog.getByLabel('Edge softness', { exact: true });
    const scope = dialog.getByRole('combobox', { name: 'Remove from' });
    await enterColour(page, dialog, '00FF00');
    await expect(green).toHaveAttribute('aria-pressed', 'true');
    const original = await enableSampling(dialog);
    await original.click({ position: { x: 40, y: 30 } });
    await page.keyboard.press('Escape');
    await expect(red).toHaveAttribute('aria-pressed', 'true');
    await expect(green).toHaveAttribute('aria-pressed', 'false');
    await expect(custom).not.toBeChecked();
    await tolerance.fill('30');
    await softness.fill('9');
    await scope.selectOption('edges');
    // Neither the red centre nor its green island reaches the image perimeter.
    await expect.poll(() => alpha(processed, 0, 0)).toBe(0);
    await expect.poll(() => alpha(processed, 2, 2)).toBe(255);
    await expect.poll(() => alpha(processed, 3, 3)).toBe(255);

    await custom.check();
    await expect(tolerance).toHaveValue('30');
    await expect(softness).toHaveValue('9');
    await expect(scope).toHaveValue('edges');
    await tolerance.fill('40');
    await softness.fill('16');
    await scope.selectOption('all');
    // Removing red must not open a path through it for the green key.
    await expect.poll(() => alpha(processed, 2, 2)).toBe(0);
    await expect.poll(() => alpha(processed, 3, 3)).toBe(255);
    expect(await prepareAndReadPng(page, dialog, file.name)).toMatchObject({
      backdrop: 0,
      subject: [0, 0, 0, 0],
      enclosed: 255,
      sourceAlpha: 128,
    });

    await green.click();
    await expect(custom).not.toBeChecked();
    await expect(tolerance).toHaveValue('30');
    await expect(softness).toHaveValue('9');
    await expect(scope).toHaveValue('edges');
    await tolerance.fill('25');
    await softness.fill('6');
    await red.click();
    await expect(custom).toBeChecked();
    await expect(tolerance).toHaveValue('40');
    await expect(softness).toHaveValue('16');
    await expect(scope).toHaveValue('all');
    await custom.uncheck();
    await expect(tolerance).toHaveValue('25');
    await expect(softness).toHaveValue('6');
    await expect(scope).toHaveValue('edges');
    await expect.poll(() => alpha(processed, 2, 2)).toBe(255);

    await scope.selectOption('all');
    await green.click();
    await enterColour(page, dialog, '0000FF', 'Background colour');
    const blue = dialog.getByRole('button', { name: 'Colour 1 #0000FF', exact: true });
    await expect(blue).toHaveAttribute('aria-pressed', 'true');
    await expect(green).toHaveCount(0);
    await expect(red).toBeVisible();
    await expect.poll(() => alpha(processed, 0, 0)).toBe(255);
    await expect.poll(() => alpha(processed, 4, 4)).toBe(0);
    await dialog.getByRole('button', { name: 'Clear background colour' }).click();
    await expect(blue).toHaveCount(0);
    await expect.poll(() => alpha(processed, 4, 4)).toBe(128);
    await expect.poll(() => alpha(processed, 2, 2)).toBe(0);
  });

  test('applies the strongest overlapping feather once to the original alpha in preview and PNG', async ({
    app,
    page,
  }) => {
    await app.newProject('Overlapping keys');
    const file = await fixture(page, 'overlap.png', 100, 80);
    const selection = await openSequenceImport(page);
    await chooseImages(page, selection, [file]);
    const dialog = await openBackgroundTool(page, selection);
    const processed = dialog.getByRole('img', { name: 'Transparent preview' });
    await dialog.getByLabel('Tolerance', { exact: true }).fill('7');
    await dialog.getByLabel('Edge softness', { exact: true }).fill('7');
    // The source blue pixel has alpha 128. The two distances leave 3/8 and 5/8 of that alpha.
    await enterColour(page, dialog, '0000FC');
    await expect.poll(() => alpha(processed, 4, 4)).toBe(48);
    const original = await enableSampling(dialog);
    await original.click({ position: { x: 20, y: 20 } });
    const swatches = dialog.getByRole('group', { name: 'Selected colours' }).getByRole('button');
    await expect(swatches).toHaveCount(2);
    await expect(swatches.last()).toHaveAccessibleName('Colour 2 #FF0000');
    await expect.poll(() => alpha(processed, 2, 2)).toBe(0);
    const hex = page.getByRole('textbox', { name: 'Hex colour value' });
    await hex.fill('0000FA');
    await hex.press('Enter');
    await expect(swatches).toHaveCount(2);
    await expect(swatches.last()).toHaveAccessibleName('Colour 2 #0000FA');
    await expect.poll(() => alpha(processed, 2, 2)).toBe(255);
    await page.keyboard.press('Escape');
    await expect(dialog.getByRole('button', { name: 'Colour 2 #0000FA' })).toBeVisible();
    await expect.poll(() => alpha(processed, 4, 4)).toBe(48);
    expect(await prepareAndReadPng(page, dialog, file.name)).toMatchObject({ sourceAlpha: 48 });
  });

  test('limits two identical samples to separate movable areas across a cropped sequence', async ({
    app,
    page,
  }) => {
    await app.newProject('Two red areas');
    const first = await fixture(page, 'red-01.png', 160, 90, 'image/png', '#FF0000');
    const second = await fixture(page, 'red-02.png', 320, 180, 'image/png', '#FF0000');
    const selection = await openSequenceImport(page);
    await chooseImages(page, selection, [first, second]);
    const dialog = await openBackgroundTool(page, selection);
    const processed = dialog.getByRole('img', { name: 'Transparent preview' });
    const original = await enableSampling(dialog);
    await original.click({ position: { x: 40, y: 40 } });
    await page.keyboard.press('Escape');
    await enableSampling(dialog);
    await original.click({ position: { x: 100, y: 40 } });
    await page.keyboard.press('Escape');
    const left = dialog.getByRole('button', { name: 'Colour 1 #FF0000', exact: true });
    const right = dialog.getByRole('button', { name: 'Colour 2 #FF0000', exact: true });
    await expect(right).toHaveAttribute('aria-pressed', 'true');
    await dialog.getByRole('combobox', { name: 'Remove from' }).selectOption('edges');
    const limit = dialog.getByRole('button', { name: 'Limit to area', exact: true });
    const done = dialog.getByRole('button', { name: 'Done editing area', exact: true });
    const edit = dialog.getByRole('button', { name: 'Edit area', exact: true });
    const rect = dialog.getByTestId('colour-area-rect');
    async function drag(from: Locator, dx: number, dy: number, x?: number, y?: number) {
      await original.scrollIntoViewIfNeeded();
      const box = await from.boundingBox();
      if (box === null) throw new Error('Missing area control');
      const startX = box.x + (x ?? box.width / 2);
      const startY = box.y + (y ?? box.height / 2);
      await page.mouse.move(startX, startY);
      await page.mouse.down();
      await page.mouse.move(startX + dx, startY + dy, { steps: 6 });
      await page.mouse.up();
    }

    // Each red area connects to the perimeter through red pixels outside the rectangle.
    for (const [swatch, start] of [
      [left, 24],
      [right, 88],
    ] as const) {
      await swatch.click();
      await limit.click();
      await drag(original, 32, 48, start, 20);
      await expect(rect).toBeVisible();
      await expect(dialog.getByLabel('Area W', { exact: true })).toHaveValue('32');
      await expect(dialog.getByLabel('Area H', { exact: true })).toHaveValue('48');
      await done.click();
      await expect(edit).toBeVisible();
    }
    await expect.poll(() => alpha(processed, 0, 0)).toBe(255);
    await expect.poll(() => alpha(processed, 40, 40)).toBe(0);
    await expect.poll(() => alpha(processed, 80, 40)).toBe(255);
    await expect.poll(() => alpha(processed, 100, 40)).toBe(0);
    await expect.poll(() => alpha(processed, 128, 40)).toBe(255);

    // Both samples initially have the same red. Editing the first must keep its own area.
    const swatches = dialog.getByRole('group', { name: 'Selected colours' }).getByRole('button');
    const custom = dialog.getByRole('checkbox', { name: 'Custom settings' });
    const tolerance = dialog.getByLabel('Tolerance', { exact: true });
    const softness = dialog.getByLabel('Edge softness', { exact: true });
    const scope = dialog.getByRole('combobox', { name: 'Remove from' });
    await left.click();
    await custom.check();
    await tolerance.fill('32');
    await softness.fill('6');
    await scope.selectOption('all');
    async function expectLeftSettings() {
      await expect(swatches).toHaveCount(2);
      await expect(swatches.first()).toHaveAttribute('aria-pressed', 'true');
      await expect(right).toHaveAttribute('aria-pressed', 'false');
      await expect(custom).toBeChecked();
      await expect(tolerance).toHaveValue('32');
      await expect(softness).toHaveValue('6');
      await expect(scope).toHaveValue('all');
      await edit.click();
      await expect(dialog.getByLabel('Area X', { exact: true })).toHaveValue('24');
      await expect(dialog.getByLabel('Area Y', { exact: true })).toHaveValue('20');
      await expect(dialog.getByLabel('Area W', { exact: true })).toHaveValue('32');
      await expect(dialog.getByLabel('Area H', { exact: true })).toHaveValue('48');
      await done.click();
    }

    await enableSampling(dialog, 'Background colour');
    await original.click({ position: { x: 4.5, y: 4.5 } });
    await page.keyboard.press('Escape');
    await expect(swatches.first()).toHaveAccessibleName('Colour 1 #0000FF');
    await expectLeftSettings();
    await expect.poll(() => alpha(processed, 4, 4)).toBe(128);
    await expect.poll(() => alpha(processed, 40, 40)).toBe(255);
    await expect.poll(() => alpha(processed, 100, 40)).toBe(0);
    await enterColour(page, dialog, 'FF0000', 'Background colour');
    await expect(left).toHaveAttribute('aria-pressed', 'true');
    await expectLeftSettings();
    await expect.poll(() => alpha(processed, 40, 40)).toBe(0);
    await expect.poll(() => alpha(processed, 80, 40)).toBe(255);
    await expect.poll(() => alpha(processed, 100, 40)).toBe(0);
    await right.click();
    await expect(custom).not.toBeChecked();
    await expect(scope).toHaveValue('edges');
    await dialog.getByRole('checkbox', { name: 'Crop', exact: true }).check();
    await dialog.getByLabel('Crop W', { exact: true }).fill('116');
    await dialog.getByLabel('Crop H', { exact: true }).fill('30');
    await dialog.getByLabel('Crop X', { exact: true }).fill('32');
    await dialog.getByLabel('Crop Y', { exact: true }).fill('40');
    await edit.click();
    await drag(dialog.getByTestId('colour-area-handle-se'), 16, 8);
    await expect.poll(() => alpha(processed, 96, 0)).toBe(0);
    await drag(rect, -16, 0);
    await done.click();
    await expect(dialog.getByLabel('Crop X', { exact: true })).toHaveValue('32');
    await expect(dialog.getByLabel('Crop Y', { exact: true })).toHaveValue('40');
    async function checkAreas(scale: number) {
      await expect(processed).toHaveAttribute('width', String(116 * scale));
      await expect(processed).toHaveAttribute('height', String(30 * scale));
      // Source x coordinates 32, 64, 80 and 128, adjusted for the crop.
      await expect.poll(() => alpha(processed, 0, 0)).toBe(0);
      await expect.poll(() => alpha(processed, 32 * scale, 0)).toBe(255);
      await expect.poll(() => alpha(processed, 48 * scale, 0)).toBe(0);
      await expect.poll(() => alpha(processed, 96 * scale, 0)).toBe(255);
    }
    await checkAreas(1);
    await custom.check();
    await custom.uncheck();
    await checkAreas(1);
    await dialog.getByRole('button', { name: 'Next frame', exact: true }).click();
    await checkAreas(2);
    expect(await prepareAndReadPng(page, dialog, second.name)).toMatchObject({
      width: 232,
      height: 60,
      backdrop: 0,
    });

    // Deselecting stops area editing, leaving both removal keys and the batch intact.
    const outline = dialog.getByTestId('colour-area-outline');
    const zip = dialog.getByRole('button', { name: 'Download PNG ZIP' });
    await left.click();
    await expect(left).toHaveAttribute('aria-pressed', 'true');
    await expect(outline).toBeVisible();
    await edit.click();
    await expect(rect).toBeVisible();
    await left.click();
    await expect(left).toHaveAttribute('aria-pressed', 'false');
    await expect(right).toHaveAttribute('aria-pressed', 'false');
    await expect(swatches).toHaveCount(2);
    await expect(dialog.getByText('None', { exact: true })).toBeVisible();
    await expect(custom).toBeDisabled();
    await expect(rect).toHaveCount(0);
    await expect(outline).toHaveCount(0);
    await expect(done).toHaveCount(0);
    await expect(limit).toBeDisabled();
    await checkAreas(2);
    await expect(zip).toBeEnabled();
    await expect(dialog.getByRole('button', { name: 'Import images' })).toBeEnabled();
    await left.click();
    await expect(left).toHaveAttribute('aria-pressed', 'true');
    await expect(outline).toBeVisible();
    await expect(edit).toBeVisible();
    await expect(custom).toBeChecked();
    await expect(tolerance).toHaveValue('32');
    await expect(softness).toHaveValue('6');
    await expect(scope).toHaveValue('all');
    await checkAreas(2);
    await expect(zip).toBeEnabled();
    await right.click();
    await dialog.getByRole('button', { name: 'Entire image', exact: true }).click();
    await expect.poll(() => alpha(processed, 64, 0)).toBe(0);
    await dialog.getByRole('button', { name: 'Clear background colour' }).click();
    await expect(left).toHaveAttribute('aria-pressed', 'true');
    await expect(edit).toBeVisible();
    await expect.poll(() => alpha(processed, 0, 0)).toBe(0);
    await expect.poll(() => alpha(processed, 64, 0)).toBe(255);
    await expect.poll(() => alpha(processed, 96, 0)).toBe(255);
  });

  test('reviews adjacent frames in natural order without wrapping or losing prepared edits', async ({
    app,
    page,
  }) => {
    await app.newProject('Preview navigation');
    const first = await fixture(page, 'frame_1.png', 64, 64);
    const second = await fixture(page, 'frame_2.png', 96, 96, 'image/png', '#FFFFFF');
    const last = await fixture(page, 'frame_10.png', 128, 128);
    const selection = await openSequenceImport(page);
    await chooseImages(page, selection, [first]);
    const dialog = await openBackgroundTool(page, selection);
    const start = dialog.getByRole('button', { name: 'First frame', exact: true });
    const previous = dialog.getByRole('button', { name: 'Previous frame', exact: true });
    const next = dialog.getByRole('button', { name: 'Next frame', exact: true });
    await expect(dialog.getByText('1 / 1', { exact: true })).toBeVisible();
    for (const [button, title] of [
      [start, 'First frame'],
      [previous, 'Previous frame'],
      [next, 'Next frame'],
    ] as const) {
      await expect(button).toBeDisabled();
      await expect(button.locator('svg')).toBeVisible();
      await expect(button).toHaveAttribute('title', title);
    }

    await page.keyboard.press('Escape');
    await expect(selection).toBeVisible();
    await chooseImages(page, selection, [last, second, first]);
    await openBackgroundTool(page, selection);
    const frame = dialog.getByRole('combobox', { name: 'Preview frame' });
    await expect(frame.getByRole('option')).toHaveText([first.name, second.name, last.name]);
    const original = await enableSampling(dialog);
    const processed = dialog.getByRole('img', { name: 'Transparent preview' });
    await original.click({ position: { x: 1, y: 1 } });
    await page.keyboard.press('Escape');
    await dialog.getByRole('checkbox', { name: 'Crop', exact: true }).check();
    const cropW = dialog.getByLabel('Crop W', { exact: true });
    await cropW.fill('32');
    const zoom = dialog.getByRole('group', { name: 'Original zoom', exact: true });
    await zoom.getByRole('button', { name: 'Zoom in', exact: true }).click();
    await dialog.getByRole('button', { name: 'Prepare PNGs' }).click();

    async function checkFrame(position: number, width: number, backdropAlpha: number) {
      await expect(frame).toHaveValue(String(position - 1));
      await expect(dialog.getByText(String(position) + ' / 3', { exact: true })).toBeVisible();
      await expect(original).toHaveAttribute('width', String(width));
      await expect(processed).toHaveAttribute('width', String(width / 2));
      await expect.poll(() => alpha(processed, 0, 0)).toBe(backdropAlpha);
      await expect(cropW).toHaveValue(String(width / 2));
      await expect(zoom.getByText('2×', { exact: true })).toBeVisible();
      await expect(dialog.getByText('#00FF00', { exact: true })).toBeVisible();
      await expect(dialog.getByRole('button', { name: 'Download PNG ZIP' })).toBeEnabled();
    }

    await checkFrame(1, 64, 0);
    await expect(start).toBeDisabled();
    await expect(previous).toBeDisabled();
    await next.click();
    await checkFrame(2, 96, 255);
    await next.click();
    await checkFrame(3, 128, 0);
    await expect(next).toBeDisabled();
    await previous.click();
    await checkFrame(2, 96, 255);
    await frame.selectOption({ label: last.name });
    await checkFrame(3, 128, 0);
    await start.click();
    await checkFrame(1, 64, 0);
  });

  test('None preserves white and source alpha before sampling and after clearing a cropped colour', async ({
    app,
    page,
  }) => {
    await app.newProject('No colour selected');
    const file = await fixture(page, 'white.png', 9, 7, 'image/png', '#FFFFFF');
    const selection = await openSequenceImport(page);
    await chooseImages(page, selection, [file]);
    const dialog = await openBackgroundTool(page, selection);
    const none = dialog.getByText('None', { exact: true });
    const processed = dialog.getByRole('img', { name: 'Transparent preview' });
    await expect(dialog.getByRole('checkbox', { name: 'Remove matching colour' })).toBeChecked();
    await expect(none).toBeVisible();
    await expect.poll(() => alpha(processed, 0, 0)).toBe(255);
    await expect.poll(() => alpha(processed, 4, 4)).toBe(128);
    const source = {
      width: 9,
      height: 7,
      backdrop: 255,
      origin: [255, 255, 255, 255],
      subject: [255, 0, 0, 255],
      enclosed: 255,
      sourceAlpha: 128,
    };
    expect(await prepareAndReadPng(page, dialog, file.name)).toEqual(source);

    const add = dialog.getByRole('button', { name: 'Add colour', exact: true });
    const swatches = dialog.getByRole('group', { name: 'Selected colours' }).getByRole('button');
    const picker = page.getByRole('dialog', { name: 'Colour picker', exact: true });
    const hex = picker.getByRole('textbox', { name: 'Hex colour value' });
    const original = dialog.getByRole('button', { name: 'Original image' }).locator('canvas');
    const zip = dialog.getByRole('button', { name: 'Download PNG ZIP' });
    async function cancelAddition(count: number, expectedAlpha: number) {
      await add.click();
      await expect(hex).toHaveValue('');
      await expect(picker.getByRole('button', { name: 'Eyedropper' })).toHaveAttribute(
        'aria-pressed',
        'false',
      );
      await original.click({ position: { x: 2.5, y: 2.5 } });
      await expect(picker).toBeVisible();
      await expect(hex).toHaveValue('');
      await expect(swatches).toHaveCount(count);
      await expect.poll(() => alpha(processed, 0, 0)).toBe(expectedAlpha);
      await expect.poll(() => alpha(processed, 2, 2)).toBe(255);
      await page.keyboard.press('Escape');
      await expect(picker).toHaveCount(0);
      await expect(swatches).toHaveCount(count);
      await expect(zip).toBeEnabled();
    }
    await cancelAddition(0, 255);
    await expect(none).toBeVisible();
    await add.click();
    await expect(hex).toHaveValue('');
    await hex.fill('FFFFFF');
    await hex.press('Enter');
    await expect(swatches).toHaveCount(1);
    await expect(swatches.first()).toHaveAccessibleName('Colour 1 #FFFFFF');
    await page.keyboard.press('Escape');
    await expect(dialog.getByText('#FFFFFF', { exact: true })).toBeVisible();
    await expect.poll(() => alpha(processed, 0, 0)).toBe(0);
    await expect(zip).toHaveCount(0);
    await dialog.getByRole('button', { name: 'Prepare PNGs' }).click();
    await cancelAddition(1, 0);
    await expect(swatches.first()).toHaveAccessibleName('Colour 1 #FFFFFF');
    await expect(swatches.first()).toHaveAttribute('aria-pressed', 'true');
    await expect(dialog.getByText('#FFFFFF', { exact: true })).toBeVisible();
    await dialog.getByRole('checkbox', { name: 'Crop', exact: true }).check();
    await dialog.getByLabel('Crop W', { exact: true }).fill('6');
    await expect(processed).toHaveAttribute('width', '6');
    await dialog.getByRole('button', { name: 'Clear background colour' }).click();
    await expect(none).toBeVisible();
    await expect.poll(() => alpha(processed, 0, 0)).toBe(255);
    await expect(dialog.getByLabel('Crop W', { exact: true })).toHaveValue('6');
    expect(await prepareAndReadPng(page, dialog, file.name)).toEqual({ ...source, width: 6 });
  });

  test('explains an enclosed sample and keeps original edge connectivity even at a crop corner', async ({
    app,
    page,
  }) => {
    await app.newProject('Enclosed sample');
    const file = await fixture(page, 'edges.png', 9, 7);
    const selection = await openSequenceImport(page);
    await chooseImages(page, selection, [file]);
    const dialog = await openBackgroundTool(page, selection);
    const removeFrom = dialog.getByRole('combobox', { name: 'Remove from' });
    const processed = dialog.getByRole('img', { name: 'Transparent preview' });
    await expect(
      dialog.getByText('Matching colours anywhere in the image, including enclosed areas.'),
    ).toBeVisible();
    await removeFrom.selectOption('edges');
    await expect(
      dialog.getByText('Only matching areas connected to the original image edges.'),
    ).toBeVisible();
    const original = await enableSampling(dialog);
    await original.click({ position: { x: 3.5, y: 3.5 } });
    const protectedSample = dialog.getByText('This sample is enclosed and will stay visible.');
    await expect(protectedSample).toBeVisible();
    await expect.poll(() => alpha(processed, 0, 0)).toBe(0);
    await expect.poll(() => alpha(processed, 3, 3)).toBe(255);
    const picker = page.getByRole('dialog', { name: 'Colour picker', exact: true });
    const eyedropper = picker.getByRole('button', { name: 'Eyedropper', exact: true });
    await eyedropper.click();
    await expect(eyedropper).toHaveAttribute('aria-pressed', 'false');
    await original.click({ position: { x: 2.5, y: 2.5 } });
    await expect(dialog.getByRole('button', { name: 'Colour 1 #00FF00' })).toBeVisible();
    await expect(protectedSample).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(picker).toHaveCount(0);
    await dialog.getByRole('button', { name: 'Use all matching pixels' }).click();
    await expect(removeFrom).toHaveValue('all');
    await expect(protectedSample).toHaveCount(0);
    await expect.poll(() => alpha(processed, 3, 3)).toBe(0);

    await removeFrom.selectOption('edges');
    await dialog.getByRole('checkbox', { name: 'Crop', exact: true }).check();
    await dialog.getByLabel('Crop W', { exact: true }).fill('6');
    await dialog.getByLabel('Crop H', { exact: true }).fill('4');
    await dialog.getByLabel('Crop X', { exact: true }).fill('3');
    await dialog.getByLabel('Crop Y', { exact: true }).fill('3');
    // The enclosed pixel becomes the top left of the crop. Only the original border is keyed.
    await expect.poll(() => alpha(processed, 0, 0)).toBe(255);
    await expect.poll(() => alpha(processed, 2, 2)).toBe(0);
    expect(await prepareAndReadPng(page, dialog, file.name)).toMatchObject({
      width: 6,
      height: 4,
      origin: [0, 255, 0, 255],
      subject: [0, 0, 0, 0],
    });
  });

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
    const original = await enableSampling(dialog);
    const processed = dialog.getByRole('img', { name: 'Transparent preview' });
    const removeFrom = dialog.getByRole('combobox', { name: 'Remove from' });
    await expect(removeFrom).toHaveValue('all');
    await expect.poll(() => alpha(processed, 0, 0)).toBe(255);

    const sampleBox = await original.boundingBox();
    if (sampleBox === null) throw new Error('The original image is not visible.');
    await original.click({
      position: { x: (sampleBox.width * 3.5) / 9, y: (sampleBox.height * 3.5) / 7 },
    });
    await expect(dialog.getByText('#00FF00', { exact: true })).toBeVisible();
    await expect.poll(() => alpha(processed, 0, 0)).toBe(0);
    await expect.poll(() => alpha(original, 0, 0)).toBe(255);
    await expect.poll(() => alpha(processed, 3, 3)).toBe(0);
    await expect.poll(() => alpha(processed, 2, 2)).toBe(255);
    await page.keyboard.press('Escape');
    await removeFrom.selectOption('edges');
    await expect.poll(() => alpha(processed, 3, 3)).toBe(255);

    await frame.selectOption('1');
    await expect(processed).toHaveAttribute('width', '640');
    const zoom = dialog.getByRole('group', { name: 'Original zoom', exact: true });
    await zoom.getByRole('button', { name: 'Zoom in', exact: true }).click();
    await expect(zoom.getByText('2×', { exact: true })).toBeVisible();
    await expect(original).toHaveAttribute('width', '701');
    await zoom.getByRole('button', { name: 'Zoom out', exact: true }).click();
    await expect(zoom.getByText('Fit', { exact: true })).toBeVisible();
    await expect(original).toHaveAttribute('width', '640');
    await dialog.getByRole('button', { name: 'Prepare PNGs' }).click();
    await expect(dialog.getByText('PNGs ready.', { exact: true })).toBeVisible();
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
      origin: [0, 0, 0, 0],
      subject: [255, 0, 0, 255],
      enclosed: 255,
      sourceAlpha: 128,
    };
    expect(await pngPixels(page, png1)).toEqual({ width: 9, height: 7, ...contents });
    expect(await pngPixels(page, png2)).toEqual({ width: 701, height: 423, ...contents });
  });

  test("imports the cropped PNGs as project images at each frame's scale without keying", async ({
    app,
    page,
  }) => {
    await app.newProject('Cropped images');
    const first = await fixture(page, 'frame-01.png', 100, 80);
    const second = await fixture(page, 'frame-02.png', 200, 160);
    const selection = await openSequenceImport(page);
    await chooseImages(page, selection, [first, second]);
    const dialog = await openBackgroundTool(page, selection);
    await dialog.getByRole('checkbox', { name: 'Remove matching colour' }).uncheck();
    await dialog.getByRole('checkbox', { name: 'Crop', exact: true }).check();
    await dialog.getByLabel('Crop W', { exact: true }).fill('50');
    await dialog.getByLabel('Crop H', { exact: true }).fill('40');
    await dialog.getByLabel('Crop X', { exact: true }).fill('25');
    await dialog.getByLabel('Crop Y', { exact: true }).fill('20');
    const processed = dialog.getByRole('img', { name: 'Cropped preview' });
    await expect(processed).toHaveAttribute('width', '50');
    await expect(processed).toHaveAttribute('height', '40');

    await dialog.getByRole('combobox', { name: 'Preview frame' }).selectOption('1');
    await expect(processed).toHaveAttribute('width', '100');
    await expect(processed).toHaveAttribute('height', '80');
    await dialog.getByRole('button', { name: 'Prepare PNGs' }).click();
    await expect(dialog.getByText('PNGs ready.', { exact: true })).toBeVisible();
    await dialog.getByRole('button', { name: 'Import images', exact: true }).click();
    const assets = page.getByRole('complementary', { name: 'Project assets' });
    const importedFirst = assets.getByRole('img', { name: first.name, exact: true });
    const importedSecond = assets.getByRole('img', { name: second.name, exact: true });
    await expect(importedFirst).toBeAttached();
    await expect(importedSecond).toBeAttached();
    expect(await thumbnailPixels(importedFirst)).toEqual({
      width: 50,
      height: 40,
      origin: [255, 0, 0, 255],
    });
    expect(await thumbnailPixels(importedSecond)).toEqual({
      width: 100,
      height: 80,
      origin: [255, 0, 0, 255],
    });
  });

  test('uses the processed numbered PNGs as the selected video sequence', async ({ app, page }) => {
    await app.newProject('Processed sequence into video');
    const first = await fixture(page, 'frame-01.png', 64, 64);
    const second = await fixture(page, 'frame-02.png', 64, 64);
    const selection = await openSequenceImport(page);
    await chooseImages(page, selection, [second, first]);
    const fps = selection.getByRole('spinbutton', { name: 'Frame rate' });
    await fps.fill('12');
    const dialog = await openBackgroundTool(page, selection);
    const original = await enableSampling(dialog);
    await original.click({ position: { x: 1, y: 1 } });
    await expect(dialog.getByText('#00FF00', { exact: true })).toBeVisible();

    await dialog.getByRole('button', { name: 'Prepare PNGs' }).click();
    await expect(dialog.getByText('PNGs ready.', { exact: true })).toBeVisible();
    await dialog.getByRole('button', { name: 'Use for video…', exact: true }).click();
    await expect(dialog).toHaveCount(0);
    await expect(selection).toBeVisible();
    await expect(fps).toHaveValue('12');
    await expect(selection.getByTestId('sequence-summary')).toContainText(first.name);
    await expect(selection.getByTestId('sequence-summary')).toContainText(second.name);
    await expect(
      selection.getByRole('button', { name: 'Import as video…', exact: true }),
    ).toBeEnabled();
    const expected = { width: 64, height: 64, origin: [0, 0, 0, 0] };
    expect(
      await thumbnailPixels(selection.getByRole('img', { name: 'First frame', exact: true })),
    ).toEqual(expected);
    expect(
      await thumbnailPixels(selection.getByRole('img', { name: 'Last frame', exact: true })),
    ).toEqual(expected);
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
    const prepare = dialog.getByRole('button', { name: 'Prepare PNGs' });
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
