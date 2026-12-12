import { test, expect } from './fixtures/designer.js';

for (const [width, total] of [
  [1116, 271],
  [1024, 100000],
] as const) {
  test(`B-484 · Canvas keeps the frame count together at ${width}px`, async ({ app }) => {
    await app.page.setViewportSize({ width, height: 901 });
    await app.newProject('Compact canvas');
    await app.setSceneDuration(total);
    const bar = app.page.getByLabel('Playback transport');
    const count = bar.getByLabel('Current frame');
    for (const rehearsal of [false, true]) {
      if (rehearsal) await bar.getByRole('button', { name: 'Rehearse preview' }).click();
      await app.scrubToFrame(Math.floor(total * 0.96));
      await expect(count).toContainText(' / ' + String(total));
      const layout = await count.evaluate((el) => {
        const parent = el.parentElement!;
        const range = document.createRange();
        range.selectNodeContents(el.querySelector('strong') ?? el);
        const rect = range.getBoundingClientRect();
        const bounds = parent.getBoundingClientRect();
        return {
          lines: new Set(Array.from(range.getClientRects(), (line) => Math.round(line.top))).size,
          fits:
            rect.width > 0 &&
            rect.right <= bounds.right &&
            parent.scrollWidth <= parent.clientWidth,
          clear: Array.from(parent.querySelectorAll('button, [role=timer]')).every((n) => {
            const b = n.getBoundingClientRect();
            return rect.left >= b.right || rect.bottom <= b.top || rect.top >= b.bottom;
          }),
        };
      });
      expect(layout).toEqual({ lines: 1, fits: true, clear: true });
    }
  });
}
