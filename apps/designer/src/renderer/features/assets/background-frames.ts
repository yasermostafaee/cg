import { latinDigits } from '@cg/text-shaping';
import { writeZip } from '@cg/vcg-format';
import { keyBackground, type BackgroundKey } from './background-key.js';
import { MAX_NORMALIZATION_FRAME_PIXELS } from './image-sequence.js';

const IMAGE_EXTENSION = /\.(?:png|jpe?g|webp)$/iu;
const naturalOrder = new Intl.Collator('en', { numeric: true });

// The ZIP writer holds the encoded files and the finished archive in memory.
// Bound that work using actual PNG sizes, independent of the source compression.
const MAX_ARCHIVE_PNG_BYTES = 512 * 1024 * 1024;

/** A crop relative to the source frame, so the same selection works at every source size. */
export interface BackgroundCrop {
  left: number;
  top: number;
  width: number;
  height: number;
}

export function backgroundCropBounds(
  width: number,
  height: number,
  crop: BackgroundCrop | null,
): BackgroundCrop {
  if (crop === null) return { left: 0, top: 0, width, height };
  const left = Math.max(0, Math.min(width - 1, Math.round(crop.left * width)));
  const top = Math.max(0, Math.min(height - 1, Math.round(crop.top * height)));
  const right = Math.min(width, Math.max(left + 1, Math.round((crop.left + crop.width) * width)));
  const bottom = Math.min(height, Math.max(top + 1, Math.round((crop.top + crop.height) * height)));
  return { left, top, width: right - left, height: bottom - top };
}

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

export interface BackgroundPreview {
  frame: ImageData;
  width: number;
  height: number;
}

/**
 * Decode to the browser's displayed orientation. Retain the source dimensions
 * even when a smaller preview raster is requested.
 */
export async function readBackgroundPreview(
  file: File,
  maxSide?: number,
): Promise<BackgroundPreview> {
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
    return {
      frame: context.getImageData(0, 0, canvas.width, canvas.height),
      width: bitmap.width,
      height: bitmap.height,
    };
  } finally {
    bitmap.close();
    canvas.width = 0;
    canvas.height = 0;
  }
}

export interface PreparedBackgroundImages {
  images: readonly File[];
  archive: Blob;
}

/** Fully prepare the PNGs before offering an import or download. */
export async function exportBackgroundFrames(
  files: readonly File[],
  config: BackgroundKey | null,
  onProgress: (completed: number) => void,
  signal: AbortSignal,
  crop: BackgroundCrop | null = null,
): Promise<PreparedBackgroundImages> {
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
  const images: File[] = [];
  let pngBytes = 0;
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  if (context === null) throw new Error('PNG export is unavailable in this browser.');

  try {
    for (const { file, name } of entries) {
      signal.throwIfAborted();
      const { frame } = await readBackgroundPreview(file);
      signal.throwIfAborted();
      if (config !== null) keyBackground(frame.data, frame.width, frame.height, config);
      // Key the original perimeter first. Cropping must not turn a protected island into a border.
      const bounds = backgroundCropBounds(frame.width, frame.height, crop);
      canvas.width = bounds.width;
      canvas.height = bounds.height;
      context.putImageData(
        frame,
        -bounds.left,
        -bounds.top,
        bounds.left,
        bounds.top,
        bounds.width,
        bounds.height,
      );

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
      images.push(new File([png], name, { type: 'image/png' }));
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
  return { images, archive: new Blob([blobBytes], { type: 'application/zip' }) };
}
