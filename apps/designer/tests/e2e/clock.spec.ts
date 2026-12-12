import type { Locator } from '@playwright/test';
import { test, expect } from './fixtures/designer.js';

/**
 * D-027 — the clock element scenarios driven through the real UI. Per-second
 * formatting / mode math lives in @cg/template-runtime unit tests; this guards
 * the integrated path: tool → canvas static render (Persian digits) → wall
 * ticking in the preview → countdown as a content source ending a
 * content-driven hold on its own.
 */

const PERSIAN_TIME = /[۰-۹]{2}:[۰-۹]{2}:[۰-۹]{2}/;

async function expectStyledHyphens(time: Locator): Promise<void> {
  const separators = time.locator('[data-cg-clock-separator]');
  await expect(separators).toHaveText(['-', '-']);
  for (const separator of [separators.first(), separators.last()]) {
    await expect(separator).toHaveCSS('margin-left', '5px');
    await expect(separator).toHaveCSS('margin-right', '5px');
    await expect(separator).toHaveCSS('top', '8px');
  }
}

test.describe('Clock element (D-027)', () => {
  test('author a wall clock → canvas shows Persian-digit time → it ticks in the preview', async ({
    app,
  }) => {
    await app.newProject('Clock');
    await app.addClock();

    // The inspector shows the clock config + the time-driven note.
    await expect(app.inspector.getByRole('combobox', { name: 'mode' })).toHaveValue('wall');
    await expect(app.inspector.getByText('Time-driven', { exact: false })).toBeVisible();

    // The authoring canvas renders the current time with Persian digits
    // (default wall / HH:mm:ss / persian / Vazirmatn).
    const canvasFrame = app.page.frameLocator('iframe[title="cgpreview"]');
    await expect(canvasFrame.locator('[data-cg-clock-time]')).toHaveText(PERSIAN_TIME);

    // In the preview, the wall clock ticks once per second from play.
    await app.openPreviewModal();
    const time = app.previewFrame.locator('[data-cg-clock-time]');
    await expect(time).toHaveText(PERSIAN_TIME);
    await app.play();
    const before = (await time.textContent()) ?? '';
    await expect(time).not.toHaveText(before, { timeout: 3000 }); // ticked within ~1.5s
    await expect(time).toHaveText(PERSIAN_TIME); // still a well-formed Persian time
    await app.stop();
  });

  test('a 2s countdown COMPLETES a content-driven hold — the stage exits on its own at 00:00', async ({
    app,
  }) => {
    await app.newProject('ClockCount');
    await app.addClock();
    await app.setClockCountdown(2);

    // The playout inspector offers the content-driven hold source BECAUSE the
    // composition contains a countdown clock (copy generalized beyond ticker).
    await app.setPlayoutTiming('auto-out');
    await app.setHoldSource('content-driven');

    await app.openPreviewModal();
    await app.play();
    // Intro → content-driven hold (the count runs) → zero → outro → settled
    // hidden, with NO stop() sent.
    await expect(app.previewFrame.locator('body')).toHaveClass(/cg-pending/, {
      timeout: 20_000,
    });
  });

  test('a wall clock renders an authored fixed UTC offset (D-134)', async ({ app }) => {
    await app.newProject('ClockOffset');
    await app.addClock();

    const clockTime = app.page
      .frameLocator('iframe[title="cgpreview"]')
      .locator('[data-cg-clock-time]');
    const source = app.inspector.getByRole('combobox', { name: 'time source' });
    await expect(source.locator('option')).toHaveText(['local', 'custom offset']);
    await source.selectOption('custom offset');

    const offset = app.inspector.getByRole('textbox', { name: 'UTC offset' });
    await expect(offset).toHaveValue('+00:00');

    // It is a real fixed mask: letters never enter it, and an impossible complete value is
    // refused without replacing the last valid offset.
    await offset.fill('letters');
    await expect(offset).toHaveValue('+00:00');
    await offset.fill('+14:01');
    await expect(offset).toHaveValue('+00:00');

    await offset.focus();
    await offset.press(process.platform === 'darwin' ? 'Meta+A' : 'Control+A');
    await offset.pressSequentially('-0330');
    await expect(offset).toHaveValue('-03:30');

    await offset.fill('+14:00');
    const plusHour = ((await clockTime.textContent()) ?? '').slice(0, 2);

    await offset.fill('-14:00');
    await expect(offset).toHaveValue('-14:00');
    // +14 and -14 differ by four wall-clock hours modulo a day, so this remains deterministic
    // regardless of when or in which zone the E2E host runs.
    await expect
      .poll(async () => ((await clockTime.textContent()) ?? '').slice(0, 2))
      .not.toBe(plusHour);
    await expect(clockTime).toHaveText(PERSIAN_TIME);

    const { html } = await app.exportHtml();
    expect(html).toContain('"utcOffsetMinutes":-840');
  });

  test('a blinking colon renders its own (blinking) colon span in the preview (D-103)', async ({
    app,
  }) => {
    await app.newProject('ClockBlink');
    await app.addClock();

    // Enable the blink in the inspector; the rate control then appears.
    await app.inspector.getByRole('combobox', { name: 'blink colon' }).selectOption('on');
    await expect(app.inspector.getByLabel('blink rate', { exact: true })).toBeVisible();

    // The authoring canvas is static (no blink); on Play the preview's driver renders the
    // colon(s) as their own span(s) and pulses their opacity (the per-period toggle is the
    // clock-driver unit tests' job — here we assert the integrated blink render reaches the
    // preview).
    await app.openPreviewModal();
    await app.play();
    await expect(app.previewFrame.locator('[data-cg-clock-colon]').first()).toBeAttached();
    await app.stop();
  });

  test('authors a 90-minute count display and moves the separators independently', async ({
    app,
  }) => {
    await app.newProject('Clock Format');
    await app.addClock();
    await app.setClockCountdown(5400);
    const canvas = app.page.frameLocator('iframe[title="cgpreview"]');
    const time = canvas.locator('[data-cg-clock-time]');
    const display = app.inspector.getByRole('combobox', { name: 'countdown display' });

    await display.selectOption('total minutes');
    await expect(time).toHaveText('۹۰');
    await display.selectOption('hours and minutes');
    await expect(time).toHaveText('۰۱:۳۰');

    const spacing = app.inspector.getByLabel('separator spacing', { exact: true });
    await spacing.fill('5');
    await spacing.press('Enter');
    const offset = app.inspector.getByLabel('separator vertical offset', { exact: true });
    await offset.fill('8');
    await offset.press('Enter');
    const colon = canvas.locator('[data-cg-clock-colon]');
    await expect(colon).toHaveCSS('margin-left', '5px');
    await expect(colon).toHaveCSS('top', '8px');

    const delimiter = app.inspector.getByRole('combobox', { name: 'delimiter' });
    await delimiter.selectOption('.');
    await expect(time).toHaveText('۰۱.۳۰');
    await display.selectOption('minutes and seconds');
    await expect(time).toHaveText('۹۰.۰۰');
    await delimiter.selectOption('/');
    await expect(time).toHaveText('۹۰/۰۰');
    await display.selectOption('hours minutes seconds');
    await expect(time).toHaveText('۰۱/۳۰/۰۰');
    await display.selectOption('custom');
    const format = app.inspector.getByRole('textbox', { name: 'format', exact: true });
    await expect(format).toHaveValue('HH/mm/ss');
    await format.fill('HH-mm-ss');
    await format.press('Enter');
    await expect(time).toHaveText('۰۱-۳۰-۰۰');
    await expectStyledHyphens(time);

    const { html } = await app.exportHtml();
    expect(html).toContain('"format":"HH-mm-ss"');
    expect(html).toContain('"separatorOffsetYPx":8');
    expect(html).toContain('"separatorSpacingPx":5');

    const exported = await app.page.context().newPage();
    await exported.setContent(html);
    const exportedTime = exported.locator('[data-cg-clock-time]');
    await expect(exportedTime).toHaveText('۰۱-۳۰-۰۰');
    await expectStyledHyphens(exportedTime);
    await exported.close();

    await app.openPreviewModal();
    const previewTime = app.previewFrame.locator('[data-cg-clock-time]');
    await expect(previewTime).toHaveText('۰۱-۳۰-۰۰');
    await app.play();
    await expect(previewTime).not.toHaveText('۰۱-۳۰-۰۰', { timeout: 3000 });
    await expectStyledHyphens(previewTime);
    await app.stop();
  });

  test('offers mode-specific presets and keeps a custom format when reopened', async ({ app }) => {
    await app.newProject('Clock presets');
    await app.addClock();
    const preset = app.inspector.getByRole('combobox', { name: 'format preset', exact: true });
    const delimiter = app.inspector.getByRole('combobox', { name: 'delimiter', exact: true });
    await preset.selectOption({ label: 'hh:mm:ss a' });
    await delimiter.selectOption('-');
    await preset.selectOption('custom');
    const format = app.inspector.getByRole('textbox', { name: 'format', exact: true });
    await expect(format).toHaveValue('hh-mm-ss a');
    await format.fill('h.mm A');
    await format.press('Enter');
    const mode = app.inspector.getByRole('combobox', { name: 'mode', exact: true });
    await mode.selectOption('countup');
    await expect(format).toHaveValue('h.mm A');
    await preset.selectOption('total seconds');
    await expect(delimiter).toHaveCount(0);
    await preset.selectOption('hours and minutes');
    await delimiter.selectOption(' ');
    await preset.selectOption('custom');
    await expect(format).toHaveValue('HH mm');
  });

  test('the exported single-file HTML carries the clock with an unchanged GDD', async ({ app }) => {
    await app.newProject('ClockExport');
    await app.addClock();
    const { html } = await app.exportHtml();
    expect(html).toContain('"type":"clock"');
    // The clock adds no dynamic fields — the GDD declares no properties for it.
    const gdd = /<script name="graphics-data-definition"[^>]*>([\s\S]*?)<\/script>/.exec(html);
    expect(gdd).not.toBeNull();
    expect(gdd?.[1] ?? '').not.toContain('clock');
  });
});
