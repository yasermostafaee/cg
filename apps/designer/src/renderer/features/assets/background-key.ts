export interface BackgroundKey {
  color: readonly [red: number, green: number, blue: number];
  tolerance: number;
  softness: number;
  connectedToEdges: boolean;
}

/** Apply a solid-color key in place, preserving RGB and multiplying the original alpha. */
export function keyBackground(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  settings: BackgroundKey,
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

  const [red, green, blue] = settings.color;
  const tolerance = Math.max(0, Math.min(255, Math.floor(settings.tolerance) || 0));
  const softness = Math.max(0, Math.min(tolerance, Math.floor(settings.softness) || 0));
  const fullyKeyed = tolerance - softness;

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

  if (!settings.connectedToEdges) {
    for (let offset = 0; offset < pixels.length; offset += 4) {
      pixels[offset + 3] = (pixels[offset + 3] ?? 0) * keyOpacity(offset);
    }
    return;
  }

  // Flood along four-neighbour connections from the frame perimeter. Fully transparent pixels
  // also let the flood pass, regardless of RGB, so transparent padding does not trap the key.
  const visited = new Uint8Array(count);
  const queue = new Uint32Array(count);
  let end = 0;

  function visit(index: number): void {
    if (visited[index] !== 0) return;
    visited[index] = 1;
    const offset = index * 4;
    const sourceAlpha = pixels[offset + 3] ?? 0;
    const opacity = sourceAlpha === 0 ? 0 : keyOpacity(offset);
    if (opacity === 1) return;
    pixels[offset + 3] = sourceAlpha * opacity;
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
