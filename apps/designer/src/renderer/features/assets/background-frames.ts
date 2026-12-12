import { latinDigits } from '@cg/text-shaping';
import { writeZip } from '@cg/vcg-format';
import { keyBackground, type BackgroundKey } from './background-key.js';
import { MAX_NORMALIZATION_FRAME_PIXELS } from './image-sequence.js';

const IMAGE_EXTENSION = /\.(?:png|jpe?g|webp)$/iu;
const naturalOrder = new Intl.Collator('en', { numeric: true });

// The ZIP writer holds the encoded files and the finished archive in memory.
// Bound that work using actual PNG sizes, independent of the source compression.
const MAX_ARCHIVE_PNG_BYTES = 512 * 1024 * 1024;

export function backgroundFrames(files: readonly File[]): File[] {
  return files
    .filter((file) => IMAGE_EXTENSION.test(file.name))
    .map((file) => ({ file, sortName: latinDigits(file.name) }))
    .sort(
      (a, b) =>
        naturalOrder.compare(a.sortName, b.sortName) ||
        a.file.name.localeCompare(b.file.name, 'en'),
    )
    .map(({ file }) => file);
}

/**
 * Decode to the browser's displayed orientation. Read-only previews can use a
 * smaller surface; the exported frames use the unscaled raster.
 */
export async function readBackgroundFrame(file: File, maxSide?: number): Promise<ImageData> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error('Could not read image “' + file.name + '”.');
  }

  const canvas = document.createElement('canvas');
  try {
    if (bitmap.width * bitmap.height > MAX_NORMALIZATION_FRAME_PIXELS) {
      throw new Error('“' + file.name + '” exceeds the 8K UHD pixel limit.');
    }

    const largestSide = Math.max(bitmap.width, bitmap.height);
    const scale = maxSide === undefined || largestSide <= maxSide ? 1 : maxSide / largestSide;
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (context === null) throw new Error('Image processing is unavailable in this browser.');

    // Sample actual source colours from the reduced preview instead of blending
    // neighbouring colours before the author can pick them.
    context.imageSmoothingEnabled = false;
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return context.getImageData(0, 0, canvas.width, canvas.height);
  } finally {
    bitmap.close();
    canvas.width = 0;
    canvas.height = 0;
  }
}

/** Fully prepare an archive in memory before the UI offers a download. */
export async function exportBackgroundFrames(
  files: readonly File[],
  config: BackgroundKey,
  onProgress: (completed: number) => void,
  signal: AbortSignal,
): Promise<Blob> {
  if (files.length === 0) throw new Error('Choose at least one PNG, JPEG or WebP image.');
  signal.throwIfAborted();

  const names = new Map<string, string>();
  const entries = files.map((file) => {
    if (!IMAGE_EXTENSION.test(file.name) || /[\\/]/u.test(file.name) || file.name.includes('\0')) {
      throw new Error('Unsupported file name “' + file.name + '”.');
    }
    const name = file.name.replace(IMAGE_EXTENSION, '.png');
    const key = name.normalize('NFC').toLowerCase();
    const previous = names.get(key);
    if (previous !== undefined) {
      throw new Error('“' + previous + '” and “' + file.name + '” both export as “' + name + '”.');
    }
    names.set(key, file.name);
    return { file, name };
  });

  const pngFiles = new Map<string, Uint8Array>();
  let pngBytes = 0;
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  if (context === null) throw new Error('PNG export is unavailable in this browser.');

  try {
    for (const { file, name } of entries) {
      signal.throwIfAborted();
      const frame = await readBackgroundFrame(file);
      signal.throwIfAborted();
      keyBackground(frame.data, frame.width, frame.height, config);
      canvas.width = frame.width;
      canvas.height = frame.height;
      context.putImageData(frame, 0, 0);

      const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
      signal.throwIfAborted();
      if (png === null) throw new Error('Could not export image “' + file.name + '”.');
      pngBytes += png.size;
      if (pngBytes > MAX_ARCHIVE_PNG_BYTES) {
        throw new Error('The PNGs exceed 512 MB. Export fewer images in each batch.');
      }

      const bytes = await png.arrayBuffer();
      signal.throwIfAborted();
      pngFiles.set(name, new Uint8Array(bytes));
      onProgress(pngFiles.size);
    }
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }

  const archive = await writeZip(pngFiles);
  signal.throwIfAborted();
  const { buffer, byteOffset, byteLength } = archive;
  const blobBytes =
    buffer instanceof ArrayBuffer
      ? new Uint8Array(buffer, byteOffset, byteLength)
      : archive.slice();
  return new Blob([blobBytes], { type: 'application/zip' });
}
