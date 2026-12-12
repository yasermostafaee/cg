import { expect, test } from './fixtures/designer.js';

test('D-224 — zoom samples an original-resolution colour and the crop can be resized and moved', async ({
  app,
  page,
}) => {
  const png = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 800;
    const ctx = canvas.getContext('2d');
    if (ctx === null) throw new Error('No 2D context');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#741A3B';
    ctx.fillRect(160, 120, 5, 5);
    ctx.fillStyle = '#265573';
    ctx.fillRect(810, 510, 5, 5);
    ctx.fillStyle = '#AE6919';
    ctx.fillRect(320, 220, 24, 24);
    return canvas.toDataURL('image/png').split(',')[1] ?? '';
  });
  await app.newProject('Crop and zoom');
  await page.getByRole('button', { name: 'Project assets' }).click();
  await page.getByRole('button', { name: 'Add asset' }).dispatchEvent('pointerdown');
  await page.getByRole('menuitem', { name: 'Image sequence…', exact: true }).click();
  const selection = page.getByRole('dialog', { name: 'Image sequence', exact: true });
  const chooser = page.waitForEvent('filechooser');
  await selection.getByRole('button', { name: 'Choose images…' }).click();
  await (
    await chooser
  ).setFiles({
    name: 'frame_01.png',
    mimeType: 'image/png',
    buffer: Buffer.from(png, 'base64'),
  });
  await selection.getByRole('button', { name: 'Crop or remove backgrounds…', exact: true }).click();
  const tool = page.getByRole('dialog', { name: 'Crop or remove backgrounds', exact: true });
  const image = tool.getByRole('button', { name: 'Original image', exact: true });
  const original = image.locator('canvas');
  const picker = page.getByRole('dialog', { name: 'Colour picker', exact: true });
  const eyedropper = picker.getByRole('button', { name: 'Eyedropper', exact: true });
  const add = tool.getByRole('button', { name: 'Add colour', exact: true });
  const edit = tool.getByRole('button', { name: 'Background colour', exact: true });
  const swatches = tool.getByRole('group', { name: 'Selected colours' }).getByRole('button');
  const zoom = tool.getByRole('group', { name: 'Original zoom', exact: true });
  const zoomIn = zoom.getByRole('button', { name: 'Zoom in', exact: true });
  const zoomOut = zoom.getByRole('button', { name: 'Zoom out', exact: true });
  await expect(zoomIn.locator('svg')).toBeVisible();
  await expect(zoomOut.locator('svg')).toBeVisible();
  await expect(zoomOut).toBeDisabled();
  await expect(zoom.getByText('Fit', { exact: true })).toBeVisible();
  await expect(original).toHaveAttribute('width', '640');
  const fit = await original.boundingBox();
  if (fit === null) throw new Error('The fitted canvas is not visible');
  const sourceFrame = tool.getByTestId('original-preview-frame');
  const resultFrame = tool.getByTestId('result-preview-frame');
  async function startSampling() {
    await expect(picker).toBeVisible();
    await expect(eyedropper.locator('svg')).toBeVisible();
    await expect(eyedropper).toHaveAttribute('aria-pressed', 'false');
    await eyedropper.click();
    await expect(eyedropper).toHaveAttribute('aria-pressed', 'true');
    const preview = await sourceFrame.boundingBox();
    const popup = await picker.boundingBox();
    if (preview === null || popup === null) throw new Error('Missing sampling controls');
    expect(
      popup.x >= preview.x + preview.width ||
        popup.x + popup.width <= preview.x ||
        popup.y >= preview.y + preview.height ||
        popup.y + popup.height <= preview.y,
    ).toBe(true);
  }
  await expect(page.getByRole('button', { name: 'Eyedropper', exact: true })).toHaveCount(0);
  await page.mouse.click(fit.x + fit.width / 2, fit.y + fit.height / 2);
  await expect(tool.getByText('None', { exact: true })).toBeVisible();
  await expect(picker).toHaveCount(0);
  const frameGeometry = () =>
    Promise.all([sourceFrame, resultFrame, tool, zoomIn].map((element) => element.boundingBox()));
  const beforeZoom = await frameGeometry();
  const sourceBox = beforeZoom[0];
  if (!sourceBox) throw new Error('Original frame is not visible');
  expect(beforeZoom[1]).toMatchObject({
    y: sourceBox.y,
    width: sourceBox.width,
    height: sourceBox.height,
  });

  await zoomIn.click();
  await expect(zoom.getByText('2×', { exact: true })).toBeVisible();
  await expect(original).toHaveAttribute('width', '1200');
  expect(await frameGeometry()).toEqual(beforeZoom);
  await zoomIn.click();
  await expect(zoom.getByText('4×', { exact: true })).toBeVisible();
  await expect(zoomIn).toBeDisabled();
  await expect(original).toHaveAttribute('width', '1200');
  expect(await frameGeometry()).toEqual(beforeZoom);
  await add.click();
  await expect(picker.getByRole('textbox', { name: 'Hex colour value' })).toHaveValue('');
  await expect(swatches).toHaveCount(0);
  await startSampling();
  await expect(image).toBeEnabled();
  const enlarged = await original.boundingBox();
  if (enlarged === null) throw new Error('The enlarged canvas is not visible');
  expect(enlarged.width).toBeGreaterThan(fit.width * 3);
  const sampleX = enlarged.x + (162.5 / 1200) * enlarged.width;
  const sampleY = enlarged.y + (122.5 / 800) * enlarged.height;
  await page.mouse.click(sampleX, sampleY);
  await expect(tool.getByText('#741A3B', { exact: true })).toBeVisible();
  await expect(swatches).toHaveCount(1);
  await expect(swatches.first()).toHaveAccessibleName('Colour 1 #741A3B');
  await expect(picker.getByRole('textbox', { name: 'Hex colour value' })).toHaveValue('741A3B');

  await page.mouse.wheel(enlarged.width * 0.6, enlarged.height * 0.54);
  await expect
    .poll(async () => enlarged.x - ((await original.boundingBox())?.x ?? enlarged.x))
    .toBeGreaterThan(enlarged.width / 2);
  await expect
    .poll(async () => enlarged.y - ((await original.boundingBox())?.y ?? enlarged.y))
    .toBeGreaterThan(enlarged.height / 2);
  const scrolled = await original.boundingBox();
  if (scrolled === null) throw new Error('The enlarged canvas was lost after scrolling');
  await page.mouse.click(
    scrolled.x + (812.5 / 1200) * scrolled.width,
    scrolled.y + (512.5 / 800) * scrolled.height,
  );
  const swatch = tool.getByText('#265573', { exact: true });
  await expect(swatch).toBeVisible();
  await expect(swatches).toHaveCount(1);
  await expect(swatches.first()).toHaveAccessibleName('Colour 1 #265573');
  await expect(picker.getByRole('textbox', { name: 'Hex colour value' })).toHaveValue('265573');

  await zoomOut.click();
  await expect(picker).toHaveCount(0);
  await expect(eyedropper).toHaveCount(0);
  await expect(zoom.getByText('2×', { exact: true })).toBeVisible();
  await zoomOut.click();
  await expect(zoom.getByText('Fit', { exact: true })).toBeVisible();
  await expect(zoomOut).toBeDisabled();
  await expect(original).toHaveAttribute('width', '640');
  await tool.getByRole('checkbox', { name: 'Crop', exact: true }).check();
  const cropRect = tool.getByTestId('image-crop-rect');
  const corner = tool.getByTestId('image-crop-handle-se');
  await expect(corner).toBeVisible();
  await cropRect.click();
  await expect(swatch).toBeVisible();
  await expect(picker).toHaveCount(0);
  await edit.click();
  await expect(picker.getByRole('textbox', { name: 'Hex colour value' })).toHaveValue('265573');
  await startSampling();
  const fitted = await original.boundingBox();
  const handle = await corner.boundingBox();
  if (fitted === null || handle === null)
    throw new Error('The crop source and handle must be visible');
  // Half the handle sits just outside the image mask. Click its visible half.
  const cornerX = (handle.x + Math.min(handle.x + handle.width, fitted.x + fitted.width)) / 2;
  const cornerY = (handle.y + Math.min(handle.y + handle.height, fitted.y + fitted.height)) / 2;
  await page.mouse.click(cornerX, cornerY);
  await expect(swatch).toBeVisible();
  await page.mouse.move(cornerX, cornerY);
  await page.mouse.down();
  await page.mouse.move(cornerX - fitted.width / 4, cornerY - fitted.height / 4, { steps: 6 });
  await page.mouse.up();

  const cropX = tool.getByRole('spinbutton', { name: 'Crop X' });
  const cropY = tool.getByRole('spinbutton', { name: 'Crop Y' });
  const cropW = tool.getByRole('spinbutton', { name: 'Crop W' });
  const cropH = tool.getByRole('spinbutton', { name: 'Crop H' });
  await expect.poll(async () => Math.abs(Number(await cropW.inputValue()) - 900)).toBeLessThan(5);
  await expect.poll(async () => Math.abs(Number(await cropH.inputValue()) - 600)).toBeLessThan(5);
  await expect(swatch).toBeVisible();
  await expect(picker).toBeVisible();
  const cropFields = [cropX, cropY, cropW, cropH];
  const beforeSampling = await Promise.all(cropFields.map((field) => field.inputValue()));
  // The tinted area outside the crop still samples the original pixel.
  await page.mouse.click(fitted.x + 0.9 * fitted.width, fitted.y + 0.9 * fitted.height);
  await expect(tool.getByText('#FFFFFF', { exact: true })).toBeVisible();
  await expect(swatches).toHaveCount(1);
  await expect(swatches.first()).toHaveAccessibleName('Colour 1 #FFFFFF');
  expect(await Promise.all(cropFields.map((field) => field.inputValue()))).toEqual(beforeSampling);
  await page.mouse.click(
    fitted.x + (332 / 1200) * fitted.width,
    fitted.y + (232 / 800) * fitted.height,
  );
  const sampledInCrop = tool.getByText('#AE6919', { exact: true });
  await expect(sampledInCrop).toBeVisible();
  await expect(swatches).toHaveCount(1);
  await expect(swatches.first()).toHaveAccessibleName('Colour 1 #AE6919');
  expect(await Promise.all(cropFields.map((field) => field.inputValue()))).toEqual(beforeSampling);
  const resized = await cropRect.boundingBox();
  if (resized === null) throw new Error('The resized crop rectangle is not visible');
  const centerX = resized.x + resized.width / 2;
  const centerY = resized.y + resized.height / 2;
  await page.mouse.move(centerX, centerY);
  await page.mouse.down();
  await page.mouse.move(centerX + fitted.width / 10, centerY + fitted.height / 10, { steps: 6 });
  await page.mouse.up();

  await expect.poll(async () => Math.abs(Number(await cropX.inputValue()) - 120)).toBeLessThan(5);
  await expect.poll(async () => Math.abs(Number(await cropY.inputValue()) - 80)).toBeLessThan(5);
  await expect(sampledInCrop).toBeVisible();
  await expect(picker).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(picker).toHaveCount(0);
  await expect(eyedropper).toHaveCount(0);
  await cropRect.click();
  await expect(sampledInCrop).toBeVisible();
  await edit.click();
  await expect(eyedropper).toHaveAttribute('aria-pressed', 'false');
  await cropRect.click();
  await expect(sampledInCrop).toBeVisible();
  await expect(swatches).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(picker).toHaveCount(0);
  const reset = tool.getByRole('button', { name: 'Reset crop', exact: true });
  const resetBox = await reset.boundingBox();
  if (resetBox === null) throw new Error('Reset crop is not visible');
  for (const field of cropFields) {
    const box = await field.boundingBox();
    if (box === null) throw new Error('Crop input is not visible');
    expect(Math.abs(box.y + box.height / 2 - (resetBox.y + resetBox.height / 2))).toBeLessThan(1);
  }
  await reset.click();
  await expect(cropX).toHaveValue('0');
  await expect(cropY).toHaveValue('0');
  await expect(cropW).toHaveValue('1200');
  await expect(cropH).toHaveValue('800');
  const withCrop = await frameGeometry();
  await zoomIn.click();
  await expect(original).toHaveAttribute('width', '1200');
  expect(await frameGeometry()).toEqual(withCrop);
  await zoomOut.click();
  await expect(original).toHaveAttribute('width', '640');
  expect(await frameGeometry()).toEqual(withCrop);
});
