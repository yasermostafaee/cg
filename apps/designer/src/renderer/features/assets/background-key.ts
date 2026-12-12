export interface BackgroundKey {
  color: readonly [red: number, green: number, blue: number];
  tolerance: number;
  softness: number;
  connectedToEdges: boolean;
}

export type BackgroundPalette = Omit<BackgroundKey, 'color'> & {
  colors: readonly {
    color: BackgroundKey['color'];
    region: BackgroundCrop | null;
    settings?: Omit<BackgroundKey, 'color'>;
  }[];
};

/** Crops and per-color areas both use fractions of the original source frame. */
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

/** Apply the strongest eligible key to each pixel once, preserving its original RGB. */
export function keyBackground(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  settings: BackgroundKey | BackgroundPalette,
): void {
  const count = width * height;
  if (
    !Number.isSafeInteger(width) ||
    !Number.isSafeInteger(height) ||
    width < 1 ||
    height < 1 ||
    count * 4 !== pixels.length
  ) {
    throw new RangeError('The frame dimensions do not match its RGBA pixels.');
  }

  const colors: BackgroundPalette['colors'] =
    'colors' in settings ? settings.colors : [{ color: settings.color, region: null }];
  // Every entry reads the source alpha. Otherwise overlapping keys compound their
  // feathering and transparent pixels created by one flood open paths for another.
  const originalAlpha = colors.length > 1 ? new Uint8Array(count) : null;
  if (originalAlpha !== null) {
    for (let i = 0; i < count; i++) originalAlpha[i] = pixels[i * 4 + 3] ?? 0;
  }
  let flood: { visited: Uint8Array; queue: Uint32Array } | undefined;

  for (const entry of colors) {
    const [red, green, blue] = entry.color;
    const options = entry.settings ?? settings;
    const tolerance = Math.max(0, Math.min(255, Math.floor(options.tolerance) || 0));
    const softness = Math.max(0, Math.min(tolerance, Math.floor(options.softness) || 0));
    const fullyKeyed = tolerance - softness;
    const area = backgroundCropBounds(width, height, entry.region);
    const right = area.left + area.width;
    const bottom = area.top + area.height;

    function keyOpacity(offset: number): number {
      // The largest sRGB channel difference defines a distance of 0–255.
      const distance = Math.max(
        Math.abs((pixels[offset] ?? 0) - red),
        Math.abs((pixels[offset + 1] ?? 0) - green),
        Math.abs((pixels[offset + 2] ?? 0) - blue),
      );
      if (distance > tolerance) return 1;
      if (distance <= fullyKeyed) return 0;
      // Feather inside the chosen range, with original opacity at the next integer distance.
      return (distance - fullyKeyed) / (softness + 1);
    }

    function applyOpacity(index: number, opacity: number): void {
      const alphaIndex = index * 4 + 3;
      const current = pixels[alphaIndex] ?? 0;
      pixels[alphaIndex] = Math.min(current, (originalAlpha?.[index] ?? current) * opacity);
    }

    if (!options.connectedToEdges) {
      for (let y = area.top; y < bottom; y++) {
        const end = y * width + right;
        for (let i = y * width + area.left; i < end; i++) {
          const opacity = keyOpacity(i * 4);
          if (opacity < 1) applyOpacity(i, opacity);
        }
      }
      continue;
    }

    // Flood along four-neighbour connections from the frame perimeter. Fully transparent pixels
    // also let the flood pass, regardless of RGB, so transparent padding does not trap the key.
    if (flood === undefined) {
      flood = { visited: new Uint8Array(count), queue: new Uint32Array(count) };
    } else {
      flood.visited.fill(0);
    }
    const { visited, queue } = flood;
    let end = 0;

    function visit(index: number): void {
      if (visited[index] !== 0) return;
      visited[index] = 1;
      const offset = index * 4;
      const sourceAlpha = originalAlpha?.[index] ?? pixels[offset + 3] ?? 0;
      const opacity = sourceAlpha === 0 ? 0 : keyOpacity(offset);
      if (opacity === 1) return;
      // Restrict writes to the area. Reachability still uses the entire source.
      const x = index % width;
      if (index >= area.top * width && index < bottom * width && x >= area.left && x < right) {
        applyOpacity(index, opacity);
      }
      queue[end++] = index;
    }

    const bottomRow = count - width;
    for (let column = 0; column < width; column++) {
      visit(column);
      visit(bottomRow + column);
    }
    for (let row = width; row < bottomRow; row += width) {
      visit(row);
      visit(row + width - 1);
    }

    for (let start = 0; start < end; start++) {
      const index = queue[start] ?? 0;
      const column = index % width;
      if (column > 0) visit(index - 1);
      if (column < width - 1) visit(index + 1);
      if (index >= width) visit(index - width);
      if (index < bottomRow) visit(index + width);
    }
  }
}
