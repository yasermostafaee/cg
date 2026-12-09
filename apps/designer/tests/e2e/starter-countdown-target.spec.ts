import { expect, test, type DesignerApp } from './fixtures/designer.js';

async function setAzanTarget(app: DesignerApp, target: Date): Promise<void> {
  const time = app.previewDialog.getByRole('textbox', { name: 'زمان اذان time', exact: true });
  const parts = [target.getHours(), target.getMinutes(), target.getSeconds()].map((value) =>
    String(value).padStart(2, '0'),
  );
  await time.focus();
  await time.press('Control+a');
  await time.pressSequentially(parts.join(''));
  await time.press('Tab');
  await expect(time).toHaveValue(parts.join(':'));
  await app.updateAllPreviewFields();
}

test('Azan aligns its labels and five colored digit states directly on the artwork', async ({
  app,
}) => {
  await app.page.getByTestId('starter-card').filter({ hasText: 'شمارش معکوس اذان' }).click();
  await app.expectStudio();
  await app.openPreviewModal();
  const forceStep = app.previewDialog.getByTestId('preview-step-force');
  await expect(forceStep.locator('option')).toHaveText([
    'Step: live',
    'بیش از یک ساعت',
    'شصت دقیقه تا اذان · ≤ 60 min',
    'سی دقیقه تا اذان · ≤ 30 min',
    'ده دقیقه تا اذان · ≤ 10 min',
    'پنج دقیقه تا اذان · ≤ 5 min',
    'یک دقیقه تا اذان · ≤ 1 min',
    'اذان مغرب · At zero',
  ]);
  await app.play();
  const artwork = app.previewElement('countdown-bg');
  await expect(artwork).toBeVisible();
  await expect(artwork).toHaveJSProperty('tagName', 'IMG');
  await expect
    .poll(() => artwork.evaluate((node) => (node as HTMLImageElement).naturalWidth))
    .toBeGreaterThan(0);
  await expect(app.previewElement('countdown-badge-time')).toHaveCount(0);
  const timer = app.previewElement('countdown-clock');
  const title = app.previewElement('countdown-title');
  const timerLabel = app.previewElement('countdown-normal');
  const titleLabel = app.previewElement('countdown-badge-label');
  await Promise.all(
    [timer, timerLabel, title, titleLabel].map((element) => expect(element).toBeVisible()),
  );
  const [timerBox, timerLabelBox, titleBox, titleLabelBox] = await Promise.all(
    [timer, timerLabel, title, titleLabel].map((element) => element.boundingBox()),
  );
  if (!timerBox || !timerLabelBox || !titleBox || !titleLabelBox)
    throw new Error('Expected the countdown and title with both gold labels');
  const centers = [timerBox, timerLabelBox, titleBox, titleLabelBox].map(
    (box) => box.y + box.height / 2,
  );
  expect(Math.max(...centers) - Math.min(...centers)).toBeLessThan(1);
  await expect(timer).toHaveCSS('font-size', '34px');
  await expect(title).toHaveCSS('font-size', '30px');
  await expect(timerLabel).toHaveCSS('font-size', '21px');
  await expect(titleLabel).toHaveCSS('font-size', '21px');
  await timer.evaluate(async (element) => {
    await element.ownerDocument.fonts.ready;
  });
  const [digits, remaining, headline, prayer] = await Promise.all(
    [timer, timerLabel, title, titleLabel].map((element) =>
      element.evaluate((node) => {
        const document = node.ownerDocument;
        const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
        const range = document.createRange();
        const rectangles: DOMRect[] = [];
        while (walker.nextNode()) {
          if (!walker.currentNode.textContent?.trim()) continue;
          range.selectNodeContents(walker.currentNode);
          rectangles.push(...range.getClientRects());
        }
        if (rectangles.length === 0) throw new Error('Expected rendered text');
        return {
          left: Math.min(...rectangles.map(({ left }) => left)),
          right: Math.max(...rectangles.map(({ right }) => right)),
        };
      }),
    ),
  );
  if (!digits || !remaining || !headline || !prayer)
    throw new Error('Expected the four rendered text bounds');
  expect(remaining.left).toBeGreaterThan(digits.right);
  expect(headline.left).toBeGreaterThan(remaining.right);
  expect(headline.left - remaining.right).toBeGreaterThan(remaining.left - digits.right);
  expect(prayer.left).toBeGreaterThan(headline.right);
  await expect(app.previewElement('countdown-copy-panel')).toHaveCount(0);
  await expect(app.previewElement('countdown-clock-bg')).toHaveCount(0);
  await expect(timer).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  const colors = [
    'rgb(141, 231, 222)',
    'rgb(174, 208, 255)',
    'rgb(255, 231, 173)',
    'rgb(255, 189, 128)',
    'rgb(255, 171, 172)',
  ];
  for (const [index, color] of colors.entries()) {
    await forceStep.selectOption(`countdown-clock|${index}`);
    await expect(timer).toHaveCSS('color', color);
  }
});

test('Azan lower-third uses the shared date picker, replaces zero with its message and stays until Stop', async ({
  app,
}, testInfo) => {
  await app.goto();
  await app.page.getByTestId('starter-card').filter({ hasText: 'شمارش معکوس اذان' }).click();
  await app.expectStudio();
  await app.openPreviewModal();

  const form = app.previewDialog.getByRole('group', { name: 'زمان اذان', exact: true });
  await expect(form.getByRole('textbox', { name: 'زمان اذان date', exact: true })).toBeVisible();
  await expect(form.getByRole('textbox', { name: 'زمان اذان time', exact: true })).toBeVisible();
  await expect(app.previewDialog.getByRole('alert')).toHaveCount(0);
  const before = await form
    .getByRole('textbox', { name: 'زمان اذان time', exact: true })
    .inputValue();
  await form.getByRole('combobox', { name: 'Calendar', exact: true }).selectOption('gregorian');
  await expect(form.getByRole('textbox', { name: 'زمان اذان time', exact: true })).toHaveValue(
    before,
  );
  await form.getByRole('button', { name: 'Pick a date', exact: true }).click();
  await expect(app.page.getByRole('dialog', { name: 'Pick a date', exact: true })).toBeVisible();
  await app.page.keyboard.press('Escape');

  // The parent exposes the nested countdown through its ordinary bound date/time
  // field, not a root-only duration override. Use that operator path verbatim.
  await setAzanTarget(app, new Date(Date.now() + 8_000));
  await app.play();
  await expect(app.previewElement('countdown-clock')).toBeVisible();
  const message = app.previewElement('countdown-zero');
  const status = app.previewElement('countdown-zero-status');
  const artwork = app.previewElement('countdown-bg');
  await artwork.evaluate((node) => (node as HTMLImageElement).decode());
  const beforeArtwork = await artwork.getAttribute('src');
  const messageOpacity = () =>
    message.evaluate((node) => getComputedStyle(node.closest('[data-cg-step-wrap]')!).opacity);
  const statusWrap = status.locator('xpath=ancestor::*[@data-cg-step-wrap][1]');
  await expect.poll(messageOpacity).toBe('0');
  await expect(statusWrap).toHaveCSS('opacity', '0');
  await expect(app.previewElement('countdown-clock')).not.toHaveText('۰۰:۰۰:۰۰');
  const instance = app.previewElement('countdown-steps-onair-instance');
  await expect(instance).toHaveCSS('opacity', '1');
  const stageNode = app.previewFrame.locator('.cg-stage').first();
  await expect(stageNode).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  const stage = await stageNode.boundingBox();
  const lowerThird = await instance.boundingBox();
  expect(stage).not.toBeNull();
  expect(lowerThird).not.toBeNull();
  expect(lowerThird!.y).toBeGreaterThan(stage!.y + stage!.height * 0.65);
  expect(lowerThird!.height).toBeLessThan(stage!.height * 0.25);
  expect(lowerThird!.x).toBeGreaterThanOrEqual(stage!.x);
  expect(lowerThird!.x + lowerThird!.width).toBeLessThanOrEqual(stage!.x + stage!.width);
  await expect(app.previewElement('countdown-precision-bg')).toHaveCount(0);

  await expect(message).toHaveText('اذان مغرب به افق تهران');
  await expect.poll(messageOpacity, { timeout: 10_000 }).toBe('1');
  await expect(status).toHaveText('هم‌اکنون');
  await expect(statusWrap).toHaveCSS('opacity', '1');
  await expect(status).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  expect(await artwork.getAttribute('src')).not.toBe(beforeArtwork);
  await artwork.evaluate((node) => (node as HTMLImageElement).decode());
  await expect
    .poll(() =>
      app
        .previewElement('countdown-clock')
        .evaluate((node) => getComputedStyle(node.closest('[data-cg-step-wrap]')!).opacity),
    )
    .toBe('0');
  await app.previewDialog
    .locator('iframe')
    .screenshot({ path: testInfo.outputPath('azan-zero-hold.png') });
  const handle = await app.previewDialog.locator('iframe').elementHandle();
  const frame = await handle?.contentFrame();
  if (frame === null || frame === undefined) throw new Error('No preview frame');
  const stays = await frame.evaluate(async () => {
    const message = document.querySelector<HTMLElement>('[data-cg-element-id="countdown-zero"]');
    if (message === null) throw new Error('No Azan message');
    const until = performance.now() + 1_300;
    while (performance.now() < until) {
      if (
        document.body.classList.contains('cg-pending') ||
        message.getBoundingClientRect().height === 0 ||
        getComputedStyle(message).visibility === 'hidden' ||
        getComputedStyle(message.closest('[data-cg-step-wrap]')!).opacity !== '1'
      )
        return false;
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    }
    return true;
  });
  expect(stays).toBe(true);

  await app.stop();
  const exit = await frame.evaluate(async () => {
    const plate = document.querySelector<HTMLElement>(
      '[data-cg-element-id="countdown-steps-onair-instance"]',
    );
    if (plate === null) throw new Error('No Azan instance');
    let faded = false;
    const until = performance.now() + 5_000;
    while (performance.now() < until) {
      const alpha = Number(getComputedStyle(plate).opacity);
      if (alpha > 0 && alpha < 0.99) faded = true;
      if (document.body.classList.contains('cg-pending')) return { faded, settled: true };
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    }
    return { faded, settled: false };
  });
  expect(exit).toEqual({ faded: true, settled: true });

  // Replaying a genuinely expired absolute deadline must not invent more time.
  await app.play();
  await expect.poll(messageOpacity).toBe('1');
});

test('D-205: the authored exit delay holds the Azan announcement and then runs Outro', async ({
  app,
}) => {
  await app.page.getByTestId('starter-card').filter({ hasText: 'شمارش معکوس اذان' }).click();
  await app.expectStudio();
  await app.setPlayoutTiming('auto-out');
  const holdSource = app.inspector.getByRole('combobox', { name: 'Hold source' });
  await holdSource.selectOption('content-driven');
  const driver = app.inspector.getByRole('checkbox', { name: /drives the hold/ });
  const delay = app.inspector.getByRole('spinbutton', { name: 'Exit delay in milliseconds' });
  await expect(driver).not.toBeChecked();
  await expect(delay).toHaveCount(0);
  await driver.check();
  await app.setInspectorNumber('Exit delay in milliseconds', 2_400);
  await driver.uncheck();
  await expect(delay).toHaveCount(0);
  await driver.check();
  await expect(delay).toHaveValue('2400');

  await app.openPreviewModal();
  await setAzanTarget(app, new Date(Date.now() + 5_000));
  await app.play();
  const message = app.previewElement('countdown-zero');
  const announcement = message.locator('xpath=ancestor::*[@data-cg-step-wrap][1]');
  await expect(announcement).toHaveCSS('opacity', '0');
  await expect(announcement).toHaveCSS('opacity', '1', { timeout: 9_000 });
  const visibleDuringDelay = await announcement.evaluate(async (node) => {
    const until = performance.now() + 700;
    while (performance.now() < until) {
      if (document.body.classList.contains('cg-pending') || getComputedStyle(node).opacity !== '1')
        return false;
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    }
    return true;
  });
  expect(visibleDuringDelay).toBe(true);
  await expect(app.previewFrame.locator('body.cg-pending')).toHaveCount(1, { timeout: 6_000 });
});
