import { expect, test } from './fixtures/designer.js';

test('native Print from Designer paginates the open guide through its last section', async ({
  app,
}) => {
  const { page } = app;
  await page.getByRole('button', { name: 'User guide', exact: true }).click();
  const guide = page.frameLocator('iframe[aria-label="CG Designer user guide"]');
  await guide.locator('#reading h2').evaluate(() => {
    window.location.hash = 'en-weather-graphic';
  });
  const chapter = guide.locator('#en-weather-graphic');
  await expect(chapter.locator('h3').last()).toHaveText('Check the result');
  const pictures = chapter.locator('figure img');
  await expect(pictures).toHaveCount(2);
  await pictures.evaluateAll(async (images) => {
    await Promise.all(images.map((image) => (image as HTMLImageElement).decode()));
  });

  // The browser prints its top-level document even when the operator is reading a modal.
  const pdf = (await page.pdf({ format: 'A4', outline: true, tagged: true })).toString('latin1');
  expect(pdf.match(/\/Type \/Page\b/g)?.length ?? 0).toBeGreaterThan(1);
  expect(pdf).toContain('/Title (Check the result)');
  expect(pdf.match(/\/Subtype \/Image\b/g)?.length ?? 0).toBeGreaterThanOrEqual(2);
  await expect(chapter).toBeVisible();
});

test('right-click in the Designer guide offers only Print and prints the open chapter', async ({
  app,
}) => {
  const { page } = app;
  await page.getByRole('button', { name: 'User guide', exact: true }).click();
  const guide = page.frameLocator('iframe[aria-label="CG Designer user guide"]');
  const heading = guide.locator('#reading h2');
  const title = await heading.innerText();
  await page.evaluate(() => {
    window.print = () => {
      const printed = document.querySelector('#cg-guide-paper .print-chapter h2');
      document.body.dataset.printedTitle = printed?.textContent ?? '';
    };
  });
  await heading.evaluate((element) => {
    window.addEventListener(
      'contextmenu',
      (event) => {
        setTimeout(() => {
          element.setAttribute(
            'data-native-menu-suppressed',
            String(event.isTrusted && event.defaultPrevented),
          );
        });
      },
      { capture: true, once: true },
    );
  });
  await heading.click({ button: 'right' });
  const menu = guide.getByRole('menu');
  const print = menu.getByRole('menuitem', { name: 'Print', exact: true });
  await expect(heading).toHaveAttribute('data-native-menu-suppressed', 'true');
  await expect(menu.getByRole('menuitem')).toHaveCount(1);
  await expect(print).toBeVisible();
  await print.press('Escape');
  await expect(menu).toBeHidden();
  await expect(page.locator('body')).not.toHaveAttribute('data-printed-title');
  const close = page
    .getByRole('dialog', { name: 'User guide' })
    .getByRole('button', { name: 'Close', exact: true })
    .last();
  await close.click({ button: 'right' });
  await print.click();
  await expect(page.locator('body')).toHaveAttribute('data-printed-title', title);
  await expect(page.locator('#cg-guide-paper .print-chapter')).toHaveCount(1);
  await expect(menu).toBeHidden();
});

test('the offline Persian guide keeps its Print item inside a narrow viewport', async ({
  page,
}) => {
  await page.setViewportSize({ width: 395, height: 560 });
  const guide = new URL('../../dist/user-guide/designer/index.html', import.meta.url);
  guide.hash = 'fa-weather-graphic';
  await page.goto(guide.href);
  const heading = page.locator('#reading h2');
  const title = await heading.innerText();
  await page.evaluate(() => {
    window.print = () => {
      const printed = document.querySelector('#guide-print-document .print-chapter h2');
      document.body.dataset.printedTitle = printed?.textContent ?? '';
    };
  });
  const menu = page.getByRole('menu');
  // At the lower edge the menu needs to open upward. Both physical corners are reachable in RTL.
  const viewport = await page
    .locator('html')
    .evaluate((el) => ({ width: el.clientWidth, height: el.clientHeight }));
  for (const x of [3, viewport.width - 3]) {
    await page.mouse.click(x, viewport.height - 3, { button: 'right' });
    const item = menu.getByRole('menuitem', { name: 'چاپ', exact: true });
    await expect(item).toBeVisible();
    await expect(menu.getByRole('menuitem')).toHaveCount(1);
    await expect(menu).toHaveCSS('direction', 'rtl');
    const fits = await menu.evaluate((el) => {
      const box = el.getBoundingClientRect();
      return box.top >= 0 && box.left >= 0 && box.right <= innerWidth && box.bottom <= innerHeight;
    });
    expect(fits).toBe(true);
    if (x === 3) {
      await heading.click();
    } else {
      await item.click();
    }
    await expect(menu).toBeHidden();
  }
  await expect(page.locator('body')).toHaveAttribute('data-printed-title', title);
  await expect(page.locator('#guide-print-document .print-chapter')).toHaveCount(1);
});

test('the offline library prints the selected language from its context menu', async ({ page }) => {
  const library = new URL('../../../../docs/user-guide/index.html', import.meta.url);
  await page.goto(library.href);
  await page.evaluate(() => {
    window.print = () => {
      document.body.dataset.printedTitle =
        document.querySelector('main:not([hidden]) h1')?.textContent ?? '';
    };
  });
  await page.getByRole('button', { name: 'العربية', exact: true }).click();
  const heading = page.locator('main[data-locale="ar"] h1');
  await heading.click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'طباعة', exact: true }).click();
  await expect(page.locator('body')).toHaveAttribute(
    'data-printed-title',
    await heading.innerText(),
  );
});
