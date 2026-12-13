import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from './fixtures/runtime.js';

/**
 * 🔴 `CLIENT-TEST-RELEASE-01` B1 — **CG CONTROL NAMES ITS RELEASE IN ONE LINE**, in the built console
 * the installer ships: Station setup's rail, under the station. The version is read from this app's
 * `package.json`, the file the build stamp reads; the geometry is measured here because jsdom has
 * none (golden rule 12).
 */

const here = path.dirname(fileURLToPath(import.meta.url));
const VERSION = (
  JSON.parse(readFileSync(path.resolve(here, '../../package.json'), 'utf8')) as { version: string }
).version;
const { releases } = JSON.parse(
  readFileSync(path.resolve(here, '../../../../docs/release/release-history.json'), 'utf8'),
) as { releases: { version: string; candidateVersion?: string }[] };
const candidate = releases.some(({ candidateVersion }) => candidateVersion === VERSION);
const numbered = new Set([VERSION, ...releases.map((r) => r.version).filter((v) => v !== 'next')])
  .size;
const pageCount = Math.ceil(numbered / 15);

test('P-077 — version history opens inside Station setup and returns to the station', async ({
  app,
}) => {
  const page = app.page;
  await page.getByRole('button', { name: 'Open Station setup', exact: true }).click();
  const settings = page.getByRole('dialog', { name: 'Station setup' });
  await settings.getByRole('button', { name: 'Version history', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Version history' });
  const history = dialog.frameLocator('iframe[title="Version history"]');
  await expect(history.locator('html')).toHaveAttribute('lang', 'en');
  await expect(history.getByRole('heading', { name: 'Versions and release notes' })).toBeVisible();
  for (const [prefix, label] of [
    ['en-', 'Internal build'],
    ['', 'نسخهٔ آزمایشی'],
    ['ar-', 'نسخة تجريبية'],
  ] as const) {
    const first = history.locator(`[id="${prefix}version-${VERSION}"]`);
    await expect(first).toHaveAttribute('open', '');
    if (candidate) {
      await expect(first.locator(':scope > summary')).toContainText(label);
      await expect(first.locator('.planned')).toHaveCount(0);
    } else {
      await expect(first.locator(':scope > summary')).not.toContainText(label);
      await expect(first.locator('[data-status]')).toHaveAttribute(
        'data-status',
        /^(prepared|published)$/u,
      );
    }
  }
  await expect(history.locator('[id="en-version-1.3.0"] [data-status]')).toHaveText('Published');
  await history.getByRole('button', { name: 'فارسی', exact: true }).click();
  const heading = history.getByRole('heading', { name: 'نسخه‌ها و تغییرات', exact: true });
  await expect(heading).toBeVisible();
  const persianPages = history.getByRole('navigation', { name: 'صفحه‌بندی نسخه‌ها' });
  await expect(persianPages).toBeVisible();
  await expect(persianPages.getByRole('button')).toHaveCount(2);
  await expect(persianPages.getByRole('button').nth(0)).toBeDisabled();
  await expect(persianPages.getByRole('button').nth(1)).toBeEnabled();
  await expect(
    history.locator('[id="version-next"], [id="en-version-next"], [id="ar-version-next"]'),
  ).toHaveCount(0);
  await expect(history.locator('.download-grid, .download')).toHaveCount(0);
  await expect(
    history.getByRole('heading', { name: 'دانلودهای این نسخه', exact: true }),
  ).toHaveCount(0);
  await expect(history.locator('[id="version-1.1.0"] [data-status]')).toHaveAttribute(
    'data-status',
    'published',
  );
  await expect(history.locator('[id="version-1.1.0"] [data-status]')).toHaveText('منتشرشده');
  const delivered = history.locator('[id="version-1.2.13"]');
  await delivered.locator(':scope > summary').click();
  await expect(delivered.locator('[data-status]')).toHaveText('منتشرشده');
  await expect(delivered.locator('time')).toHaveCount(0);
  const styleTopic = delivered.locator('.change-topic').filter({ hasText: 'ظاهر و چیدمان رابط' });
  const styleSummary = styleTopic.locator(':scope > summary');
  const styleNotes = styleTopic.locator('li');
  const styleCount = await styleNotes.count();
  expect(styleCount).toBeGreaterThan(1);
  await expect(styleSummary).toContainText(new Intl.NumberFormat('fa').format(styleCount));
  await expect(styleNotes.first()).toBeHidden();
  await styleSummary.press('Enter');
  await expect(styleTopic).toHaveAttribute('open', '');
  await expect(styleNotes.first()).toBeVisible();
  await expect(delivered.locator('.change-topic[open]')).toHaveCount(1);
  await styleSummary.press('Space');
  await expect(styleNotes.first()).toBeHidden();
  const viewport = page.viewportSize();
  const frame = await dialog.boundingBox();
  if (viewport === null || frame === null) throw new Error('Version history frame is missing');
  expect(frame.width).toBeGreaterThanOrEqual(viewport.width - 40);
  expect(frame.height).toBeGreaterThanOrEqual(viewport.height - 40);
  expect(
    await heading.evaluate((element) => Number.parseFloat(getComputedStyle(element).fontSize)),
  ).toBeLessThan(32);
  await history.getByRole('button', { name: 'English' }).click();
  await expect(history.locator('html')).toHaveAttribute('lang', 'en');
  const englishPages = history.getByRole('navigation', { name: 'Release history pages' });
  await expect(englishPages).toBeVisible();
  await expect(englishPages.getByRole('button')).toHaveCount(2);
  await expect(englishPages.getByRole('button').nth(0)).toBeDisabled();
  await expect(englishPages.getByRole('button').nth(1)).toBeEnabled();
  await expect(history.locator('[id="en-version-1.1.0"] [data-status]')).toHaveAttribute(
    'data-status',
    'published',
  );
  await expect(history.locator('[id="en-version-1.1.0"] [data-status]')).toHaveText('Published');
  await expect(history.getByRole('heading', { name: 'Bug fixes' })).toBeVisible();
  await expect(
    history.getByRole('heading', { name: 'Downloads for this version', exact: true }),
  ).toHaveCount(0);
  const arabic = history.getByRole('button', { name: 'العربية', exact: true });
  await arabic.click();
  await expect(arabic).toHaveAttribute('aria-pressed', 'true');
  await expect(history.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(history.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(history.getByRole('heading', { name: 'سجل الإصدارات والتغييرات' })).toBeVisible();
  await expect(history.locator('#history-fa')).toBeHidden();
  await expect(history.locator('#history-en')).toBeHidden();
  const arabicPanel = history.locator('#history-ar');
  await arabicPanel.locator('[id="ar-version-1.2.13"] > summary').click();
  const arabicStyle = arabicPanel
    .locator('[id="ar-version-1.2.13"] .change-topic')
    .filter({ hasText: 'مظهر الواجهة وتخطيطها' });
  const arabicStyleSummary = arabicStyle.locator(':scope > summary');
  await expect(arabicStyleSummary).toContainText(new Intl.NumberFormat('ar').format(styleCount));
  await expect(arabicStyle.locator('li').first()).toBeHidden();
  await arabicStyleSummary.click();
  await expect(arabicStyle.locator('li').first()).toBeVisible();
  const arabicPages = arabicPanel.getByRole('navigation', { name: 'صفحات سجل الإصدارات' });
  const arabicPrevious = arabicPages.getByRole('button', { name: 'الصفحة السابقة' });
  const arabicNext = arabicPages.getByRole('button', { name: 'الصفحة التالية' });
  const visibleArabicVersions = arabicPanel.locator('.release:visible');
  await expect(visibleArabicVersions).toHaveCount(15);
  await expect(arabicPrevious).toBeDisabled();
  await expect(
    arabicPanel.locator('[id="ar-version-1.2.12"] [data-status="published"]'),
  ).toHaveText('منشور');
  await expect(arabicPanel.locator('[id="ar-version-1.2.12"]')).toContainText('c770cab9');
  await arabicNext.click();
  await expect(visibleArabicVersions).toHaveCount(Math.min(15, numbered - 15));
  await expect(arabicPrevious).toBeEnabled();
  if (pageCount === 2) await expect(arabicNext).toBeDisabled();
  const arabicPageLabel = await arabicPanel.evaluate((_, pages) => {
    const number = new Intl.NumberFormat('ar');
    return 'الصفحة ' + number.format(2) + ' من ' + number.format(pages);
  }, pageCount);
  await expect(arabicPages.locator('[data-page-status]')).toHaveText(arabicPageLabel);
  await arabicPrevious.click();
  await expect(visibleArabicVersions).toHaveCount(15);
  const close = dialog.getByRole('button', { name: 'Close', exact: true });
  await expect(close).toHaveCount(2);
  await close.last().click();
  await expect(settings.getByTestId('app-version')).toHaveText(`Version ${VERSION}`);
  await settings.getByRole('button', { name: 'Version history', exact: true }).click();
  await expect(history.locator('html')).toHaveAttribute('lang', 'en');
});

for (const { language, stationName, historyName, heading } of [
  {
    language: 'fa',
    stationName: 'تنظیمات ایستگاه',
    historyName: 'تاریخچهٔ نسخه‌ها',
    heading: 'نسخه‌ها و تغییرات',
  },
  {
    language: 'ar',
    stationName: 'إعداد المحطة',
    historyName: 'محفوظات الإصدارات',
    heading: 'سجل الإصدارات والتغييرات',
  },
]) {
  test(`P-077 — version history starts in the configured ${language} interface language`, async ({
    app,
  }) => {
    const { page } = app;
    await page.getByRole('button', { name: 'Open Station setup', exact: true }).click();
    const settings = page.getByRole('dialog', { name: 'Station setup' });
    await settings.getByRole('tab', { name: 'General', exact: true }).click();
    await settings.getByLabel('Interface language').selectOption(language);
    const localizedSettings = page.getByRole('dialog', { name: stationName, exact: true });
    await expect(localizedSettings.locator('#cg-feedback-language')).toHaveValue('en');
    await localizedSettings.getByRole('button', { name: historyName, exact: true }).click();

    const dialog = page.getByRole('dialog', { name: historyName, exact: true });
    const history = dialog.frameLocator('iframe');
    await expect(history.locator('html')).toHaveAttribute('lang', language);
    await expect(history.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(history.getByRole('heading', { name: heading, exact: true })).toBeVisible();
  });
}

test('B1 — Station setup reads "Version <release>" at the foot of its rail, inside the dialog', async ({
  app,
}) => {
  const page = app.page;
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.getByRole('button', { name: 'Open Station setup', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Station setup' });
  await expect(dialog).toBeVisible();

  const line = dialog.getByTestId('app-version');
  await expect(line).toHaveText(`Version ${VERSION}`);
  await expect(line).toBeVisible();
  await expect(line).toHaveAttribute('title', new RegExp(`^${VERSION.replaceAll('.', '\\.')} · `));

  const build = dialog.getByTestId('app-build');
  const buildId = (await line.getAttribute('title'))?.split(' · ')[1];
  if (buildId === 'nogit') {
    await expect(build).toHaveCount(0);
  } else {
    expect(buildId).toMatch(/^[a-f0-9]{8,}$/);
    await expect(build).toHaveText(`Build ${buildId}`);
    await expect(build).toBeVisible();
    const fontSize = (element: Element) => Number.parseFloat(getComputedStyle(element).fontSize);
    expect(await build.evaluate(fontSize)).toBeLessThan(await line.evaluate(fontSize));
  }

  // In the rail, below the station card, and wholly inside the dialog's frame.
  const [lineBox, cardBox, railBox, dialogBox] = await Promise.all([
    line.boundingBox(),
    dialog.locator('[data-rail-station]').boundingBox(),
    dialog.locator('[data-setup-rail]').boundingBox(),
    dialog.boundingBox(),
  ]);
  if (lineBox === null || cardBox === null || railBox === null || dialogBox === null) {
    throw new Error('the line, the station card, the rail and the dialog all render');
  }
  expect(lineBox.height).toBeGreaterThan(0);
  expect(lineBox.y).toBeGreaterThanOrEqual(cardBox.y + cardBox.height);
  expect(lineBox.x).toBeGreaterThanOrEqual(railBox.x);
  expect(lineBox.x + lineBox.width).toBeLessThanOrEqual(railBox.x + railBox.width);
  expect(lineBox.y + lineBox.height).toBeLessThanOrEqual(dialogBox.y + dialogBox.height);
});

test('release history pages fifteen versions at a time in the generated page', async ({ app }) => {
  const history = readFileSync(path.resolve(here, '../../../../docs/release/index.html'), 'utf8');
  const fixture = `<script>
    (() => {
    const panel = document.getElementById('history-fa');
    const releases = panel.querySelectorAll('.release');
    const first = releases[0];
    for (let index = releases.length; index < 32; index++) {
      const copy = first.cloneNode(true);
      copy.id = 'fixture-version-' + index;
      copy.removeAttribute('open');
      first.parentElement.insertBefore(copy, first.nextSibling);
    }
    })();
  </script>`;
  const markup = history.replace('<script>', fixture + '<script>');
  expect(markup).not.toBe(history);
  await app.page.setContent(markup);
  const panel = app.page.locator('#history-fa');
  const pagination = panel.getByRole('navigation', { name: 'صفحه‌بندی نسخه‌ها' });
  const previous = pagination.locator('[data-page-previous]');
  const next = pagination.locator('[data-page-next]');
  const visible = panel.locator('.release:visible');
  await expect(visible).toHaveCount(15);
  await expect(previous).toBeDisabled();
  await expect(next).toBeEnabled();
  await next.click();
  await expect(visible).toHaveCount(15);
  await expect(previous).toBeEnabled();
  await expect(next).toBeEnabled();
  await next.click();
  await expect(visible).toHaveCount(2);
  await expect(next).toBeDisabled();
  await previous.click();
  await expect(visible).toHaveCount(15);
});
