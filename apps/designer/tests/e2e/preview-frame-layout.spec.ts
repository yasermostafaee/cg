import { test, expect } from './fixtures/designer.js';

for (const [width, height, total] of [
  [1366, 850, 1307],
  [1024, 768, 100000],
] as const) {
  test(`B-478 — Preview fits ${total} frames on one line at ${width}px`, async ({ app }) => {
    await app.page.setViewportSize({ width, height });
    await app.newProject('Long timeline');
    await app.setSceneDuration(total);
    await app.openPreviewModal();
    const dialog = app.previewDialog;
    const counter = dialog.getByLabel('Preview frame').locator('strong');
    const elapsed = dialog.getByLabel('Elapsed preview time').locator('strong');
    await expect(counter).toHaveText(`${'0'.repeat(String(total).length)} / ${total}`);
    for (const value of [counter, elapsed]) {
      await expect(value).toBeInViewport({ ratio: 1 });
      const bounds = await value.evaluate((element) => {
        const range = document.createRange();
        range.selectNodeContents(element);
        const text = range.getBoundingClientRect();
        const box = element.getBoundingClientRect();
        return {
          lines: new Set(Array.from(range.getClientRects(), (rect) => rect.top)).size,
          fits:
            Math.floor(text.left) >= Math.floor(box.left) &&
            Math.ceil(text.right) <= Math.ceil(box.right),
        };
      });
      expect(bounds).toEqual({ lines: 1, fits: true });
    }
    const frameBox = await counter.boundingBox();
    const elapsedBox = await elapsed.boundingBox();
    expect(
      frameBox!.x + frameBox!.width <= elapsedBox!.x ||
        frameBox!.y + frameBox!.height <= elapsedBox!.y,
    ).toBe(true);
  });
}
