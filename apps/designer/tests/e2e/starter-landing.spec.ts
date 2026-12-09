import { test, expect } from './fixtures/designer.js';

/**
 * D-119 + D-179 — the starter catalog is the audited Persian starter set,
 * in the owner-defined landing order, none carries
 * the "New" badge (owner decision), and picking one loads its scene into the
 * Studio (the designer-shell "Operator picks a starter" scenario).
 */

const EXPECTED_LABELS = [
  'لوگو شبکه',
  'عنوان معرفی',
  'زیرنویس حرکت افقی',
  'زیرنویس با ساعت',
  'زیرنویس حرکت عمودی',
  'نمایش تلاوت قرآن',
  'چهارقاب',
  'شمارش معکوس اذان',
  'اذان مغرب مراکز استان‌ها',
  'آب‌وهوای مراکز استان‌ها',
  'پیش‌بینی چندروزهٔ هوا',
  'آب‌وهوای شهرها — کارت‌های تصویری',
  'جدول لیگ برتر ایران',
];

test.describe('D-119 + D-179 — starter landing catalog', () => {
  test('shows the audited Persian starters in order, with posters and no New badge', async ({
    app,
  }) => {
    await app.goto();
    const cards = app.page.getByTestId('starter-card');
    await expect(cards).toHaveCount(EXPECTED_LABELS.length);
    for (const [i, label] of EXPECTED_LABELS.entries()) {
      await expect(cards.nth(i)).toContainText(label);
      // Every card ships a real poster render (no PREVIEW fallback text).
      await expect(cards.nth(i).locator('img')).toBeVisible();
      await expect(cards.nth(i).locator('video')).toHaveAttribute('preload', 'none');
    }
    await expect(app.page.getByText('New', { exact: true })).toHaveCount(0);
  });

  test('plays a short silent preview on hover and resets it when the pointer leaves', async ({
    app,
  }, testInfo) => {
    await app.goto();
    const card = app.page.getByTestId('starter-card').first();
    const video = card.getByTestId('starter-motion-preview');
    await card.hover();
    await expect
      .poll(() => video.evaluate((node) => !(node as HTMLVideoElement).paused))
      .toBe(true);
    await expect(video).toHaveCSS('opacity', '1');
    const playback = await video.evaluate((node) => {
      const media = node as HTMLVideoElement;
      return { duration: media.duration, rate: media.playbackRate, muted: media.muted };
    });
    expect(playback.duration).toBeGreaterThanOrEqual(5);
    expect(playback.duration).toBeLessThan(9);
    expect(playback.rate).toBe(1);
    expect(playback.muted).toBe(true);
    await expect
      .poll(() => video.evaluate((node) => (node as HTMLVideoElement).currentTime))
      .toBeGreaterThan(1.5);
    const quality = await video.evaluate((node) => {
      const stats = (node as HTMLVideoElement).getVideoPlaybackQuality();
      return {
        decoded: stats.totalVideoFrames,
        dropped: stats.droppedVideoFrames,
        error: (node as HTMLVideoElement).error?.message ?? null,
      };
    });
    expect(quality.decoded).toBeGreaterThan(30);
    expect(quality.error).toBeNull();
    await testInfo.attach('hover-playback-quality', {
      body: JSON.stringify(quality),
      contentType: 'application/json',
    });

    await app.page.getByRole('button', { name: 'New project' }).hover();
    await expect
      .poll(() =>
        video.evaluate(
          (node) =>
            (node as HTMLVideoElement).paused && (node as HTMLVideoElement).currentTime === 0,
        ),
      )
      .toBe(true);
  });

  test('the gallery can opt into hover playback while system motion is reduced', async ({
    app,
  }) => {
    await app.page.emulateMedia({ reducedMotion: 'no-preference' });
    await app.goto();
    const control = app.page.getByRole('button', { name: 'Hover previews', exact: true });
    const card = app.page.getByTestId('starter-card').first();
    const video = card.getByTestId('starter-motion-preview');
    const currentTime = () => video.evaluate((node) => (node as HTMLVideoElement).currentTime);

    await card.hover();
    await expect.poll(currentTime).toBeGreaterThan(0.5);
    await app.page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(control).toHaveAttribute('aria-pressed', 'false');
    await expect(app.page.getByText('System motion is reduced')).toBeVisible();
    await card.hover();
    await expect(video).toHaveCSS('opacity', '0');
    await expect.poll(currentTime).toBe(0);

    await control.click();
    await expect(control).toHaveAttribute('aria-pressed', 'true');
    await card.hover();
    await expect.poll(currentTime).toBeGreaterThan(0.5);
    await expect(video).toHaveCSS('opacity', '1');

    await app.goto();
    await expect(control).toHaveAttribute('aria-pressed', 'true');
    await card.hover();
    await expect.poll(currentTime).toBeGreaterThan(0.5);
    await control.click();
    await expect(control).toHaveAttribute('aria-pressed', 'false');
    await card.hover();
    await expect(video).toHaveCSS('opacity', '0');
    expect(await currentTime()).toBe(0);
  });

  test('every smooth gallery clip decodes real frames without a browser media error', async ({
    app,
  }, testInfo) => {
    test.setTimeout(60_000);
    const cards = app.page.getByTestId('starter-card');
    const samples: { label: string; decoded: number; dropped: number }[] = [];
    for (let index = 0; index < EXPECTED_LABELS.length; index += 1) {
      const card = cards.nth(index);
      const video = card.getByTestId('starter-motion-preview');
      await card.hover();
      await expect
        .poll(() => video.evaluate((node) => (node as HTMLVideoElement).currentTime))
        .toBeGreaterThan(1.5);
      const sample = await video.evaluate((node) => {
        const media = node as HTMLVideoElement;
        const quality = media.getVideoPlaybackQuality();
        return {
          decoded: quality.totalVideoFrames,
          dropped: quality.droppedVideoFrames,
          error: media.error?.message ?? null,
        };
      });
      expect(sample.error, EXPECTED_LABELS[index]).toBeNull();
      expect(sample.decoded, EXPECTED_LABELS[index]).toBeGreaterThan(30);
      samples.push({
        label: EXPECTED_LABELS[index]!,
        decoded: sample.decoded,
        dropped: sample.dropped,
      });
    }
    await testInfo.attach('all-gallery-playback-quality', {
      body: JSON.stringify(samples),
      contentType: 'application/json',
    });
  });

  /**
   * `DESIGNER-FIX-0905` — the one thing the five starters differ in, playout behaviour, is a
   * comparable BADGE on each card, derived from the scene; prose descriptions stay off Landing.
   */
  test('every card carries a playout badge, and the badges differ where the templates do', async ({
    app,
  }) => {
    await app.goto();
    const badges = app.page.getByTestId('starter-playout');
    await expect(badges).toHaveCount(EXPECTED_LABELS.length);
    await expect(badges.nth(0)).toContainText('holds until stopped, then exits');
    await expect(badges.nth(0)).toContainText(/loops every ~10 s/);
    await expect(badges.nth(1)).toHaveText('auto-out after 6 s');
    await expect(badges.nth(4)).toHaveText('content-driven hold');
    await expect(app.page.getByText(/Two-deck IRIB-style strap|Persian news strap/)).toHaveCount(0);
  });

  test('the landing carries the APASAI brand and website link', async ({ app }) => {
    await app.goto();
    await expect(app.page).toHaveTitle('APASAI CG DESIGNER');
    const brand = app.page.getByTestId('apasai-brand');
    await expect(brand).toBeVisible();
    await expect(brand).toContainText('APASAI');
    await expect(brand).toHaveAttribute('href', 'https://apasai.com/');
    await expect(brand).toHaveAttribute('target', '_blank');
    // CONTROL — the landing rendered (its New project door), and an opened project has its toolbar.
    await expect(app.page.getByRole('button', { name: 'New project' })).toBeVisible();
    await app.page.getByTestId('starter-card').first().click();
    await app.expectStudio();
    await expect(app.page.getByTestId('project-name')).toBeVisible();
    await expect(app.page.getByTestId('apasai-brand')).toHaveCount(0);
  });

  test('picking the composite starter loads it into the Studio', async ({ app }) => {
    await app.goto();
    await app.page.getByTestId('starter-card').first().click();
    await app.expectStudio();
  });

  test('B-417: the clock ticker exports with its project-local separator icon', async ({ app }) => {
    await app.page.getByTestId('starter-card').filter({ hasText: 'زیرنویس با ساعت' }).click();
    await app.expectStudio();
    const id = await app.page.evaluate(async () => {
      const assets = await window.cg.assets.list();
      return assets.find((asset) => asset.filename === 'irib-news-separator.svg')?.assetId;
    });
    expect(id).toBeTruthy();
    const { html } = await app.exportHtml();
    expect(html).toContain(`"assetId":"${id}"`);
  });

  test('B-418: the picture chooser fits both starter images inside their thumbnail frames', async ({
    app,
  }) => {
    await app.page.getByTestId('starter-card').filter({ hasText: 'زیرنویس با ساعت' }).click();
    await app.expectStudio();
    await app.openComposition('میان‌برنامه (روی آنتن)');
    await app.selectElementById('ir-crawl');
    await app.inspector.getByRole('button', { name: 'image', exact: true }).click();
    const dialog = app.page.getByRole('dialog', { name: 'Choose picture for image' });
    const images = dialog.locator('button img');
    await expect(images).toHaveCount(2);
    await expect
      .poll(() =>
        images.evaluateAll((nodes) =>
          nodes.every((node) => {
            const img = node as HTMLImageElement;
            const frame = img.parentElement?.getBoundingClientRect();
            const box = img.getBoundingClientRect();
            return (
              frame !== undefined &&
              img.naturalWidth > 0 &&
              getComputedStyle(img).objectFit === 'contain' &&
              box.left >= frame.left - 1 &&
              box.top >= frame.top - 1 &&
              box.right <= frame.right + 1 &&
              box.bottom <= frame.bottom + 1
            );
          }),
        ),
      )
      .toBe(true);
  });

  /**
   * D-119 polish — a bound field's base text is its real Persian default, not a
   * raw `{{token}}`. The operator opening a starter sees broadcast copy on the
   * canvas; the same string is the on-air fallback when no value is sent.
   */
  test('a loaded starter shows real Persian copy on the canvas, never a raw {{token}}', async ({
    app,
  }) => {
    await app.goto();
    // The owner's simplified logo keeps the bound wordmark, without its former sub-tag/separator.
    await app.page.getByTestId('starter-card').first().click();
    await app.expectStudio();

    await expect(app.canvasFrame.locator('[data-cg-element-id="lb-word"]')).toHaveText('شبکه جدید');
    await expect(app.canvasFrame.locator('[data-cg-element-id="lb-tag"]')).toHaveCount(0);
    await expect(app.canvasFrame.locator('[data-cg-element-id="lb-sep"]')).toHaveCount(0);
    await expect(app.canvasFrame.locator('[data-cg-element-id="lb-mark"]')).toHaveCount(1);
    await expect(app.canvasFrame.locator('body')).not.toContainText('{{');
  });
});
