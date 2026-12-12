import type { Page } from '@playwright/test';
import { expect, test } from './fixtures/designer.js';

const SIZE = 64;

const formats = [
  { mimeType: 'image/jpeg', extensions: ['jpeg', 'jpg'], secondAlpha: 255 },
  { mimeType: 'image/webp', extensions: ['webp', 'webp'], secondAlpha: 128 },
] as const;

async function browserFrame(
  page: Page,
  mimeType: string,
  name: string,
  blue: boolean,
  alpha: number,
) {
  const data = await page.evaluate(
    ({ mimeType, blue, alpha, size }) => {
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const context = canvas.getContext('2d');
      if (context === null) throw new Error('No 2D context');
      context.globalAlpha = alpha / 255;
      context.fillStyle = blue ? '#2020E0' : '#E02020';
      context.fillRect(0, 0, size, size);
      const uri = canvas.toDataURL(mimeType, 1);
      const prefix = 'data:' + mimeType + ';base64,';
      if (!uri.startsWith(prefix)) throw new Error('Browser cannot encode the requested fixture');
      return uri.slice(prefix.length);
    },
    { mimeType, blue, alpha, size: SIZE },
  );
  return { name, mimeType, buffer: Buffer.from(data, 'base64') };
}

for (const { mimeType, extensions, secondAlpha } of formats) {
  test(
    'D-164 — ' + mimeType + ' numbered frames import and render in sequence order',
    async ({ app, page }) => {
      const first = await browserFrame(page, mimeType, 'frame_01.' + extensions[0], false, 255);
      const last = await browserFrame(
        page,
        mimeType,
        'frame_02.' + extensions[1],
        true,
        secondAlpha,
      );
      await app.newProject('Numbered pictures into video');
      await app.setSceneDuration(120);
      await page.getByRole('button', { name: 'Project assets' }).click();
      await page.getByRole('button', { name: 'Add asset' }).dispatchEvent('pointerdown');
      await page.getByRole('menuitem', { name: 'Image sequence…', exact: true }).click();

      const sequence = page.getByRole('dialog', { name: 'Image sequence', exact: true });
      const chooser = page.waitForEvent('filechooser');
      await sequence.getByRole('button', { name: 'Choose images…' }).click();
      await (await chooser).setFiles([last, first]);
      await expect(sequence.getByTestId('sequence-summary')).toContainText('64×64');
      await expect(sequence.getByTestId('sequence-summary')).toContainText(first.name);
      await expect(sequence.getByTestId('sequence-summary')).toContainText(last.name);
      await expect(
        sequence.getByRole('img', { name: 'First frame', exact: true }),
      ).toHaveJSProperty('naturalWidth', SIZE);
      await expect(sequence.getByRole('img', { name: 'Last frame', exact: true })).toHaveJSProperty(
        'naturalWidth',
        SIZE,
      );
      await sequence.getByRole('spinbutton', { name: 'Frame rate' }).fill('2');
      await sequence.getByRole('button', { name: 'Import as video…', exact: true }).click();

      const convert = page.getByRole('dialog', { name: 'Import image sequence', exact: true });
      await expect(convert.getByTestId('video-probe-meta')).toContainText('64×64');
      await convert.getByRole('button', { name: 'Convert & import' }).click();
      await convert.getByRole('button', { name: 'Place element' }).click({ timeout: 30_000 });
      await expect(convert).not.toBeAttached();
      const provenance = await page.evaluate(
        async () =>
          (await window.cg.assets.list()).find((asset) => asset.kind === 'video')?.provenance
            ?.sequence,
      );
      expect(provenance).toEqual({
        firstFile: first.name,
        lastFile: last.name,
        frameCount: 2,
        fps: 2,
      });

      const video = app.canvasFrame.locator('video[data-cg-element-id]');
      const readPixel = () =>
        video.evaluate((media: HTMLVideoElement) => {
          if (media.readyState < 2 || media.seeking) return null;
          const canvas = document.createElement('canvas');
          const size = [media.videoWidth, media.videoHeight];
          canvas.width = media.videoWidth;
          canvas.height = media.videoHeight;
          const context = canvas.getContext('2d');
          if (context === null) return null;
          context.drawImage(media, 0, 0);
          const [r = 0, g = 0, b = 0, alpha = 0] = context.getImageData(32, 32, 1, 1).data;
          const color =
            r > 160 && g < 64 && b < 64 ? 'red' : b > 160 && r < 64 && g < 64 ? 'blue' : '';
          const opacity = alpha > 245 ? 'opaque' : alpha >= 116 && alpha <= 140 ? 'half' : 'other';
          return { color, opacity, size };
        });

      await app.scrubToFrame(12);
      await expect.poll(readPixel).toEqual({ color: 'red', opacity: 'opaque', size: [SIZE, SIZE] });
      await app.scrubToFrame(37);
      await expect.poll(readPixel).toEqual({
        color: 'blue',
        opacity: secondAlpha === 255 ? 'opaque' : 'half',
        size: [SIZE, SIZE],
      });
    },
  );
}
