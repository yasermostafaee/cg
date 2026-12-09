/** Fit-width and fit-height images render their picture inside a clipped element. */
export function imageNodeOf(element: HTMLElement | undefined): HTMLImageElement | null {
  if (element instanceof HTMLImageElement) return element;
  const picture = element?.firstElementChild;
  return picture instanceof HTMLImageElement && picture.hasAttribute('data-cg-asset-id')
    ? picture
    : null;
}

/** The active Step overrides the picture, leaving the row's base asset available to restore. */
export function imageAssetId(image: HTMLImageElement): string | undefined {
  return image.dataset['cgStepAssetId'] ?? image.dataset['cgAssetId'];
}

export function imageSourceUrl(
  image: HTMLImageElement,
  assetUrls: Readonly<Record<string, string>> | undefined,
): string | undefined {
  const id = imageAssetId(image);
  if (id === undefined || id === '') return undefined;
  return assetUrls?.[id] ?? (id.startsWith('data:image/') ? id : undefined);
}

export function paintImageSource(
  image: HTMLImageElement,
  assetUrls: Readonly<Record<string, string>> | undefined,
  allowBaseUrl = false,
): void {
  const id = imageAssetId(image);
  if (id === undefined) return;
  image.hidden = id === '';
  if (id === '') {
    image.removeAttribute('src');
    return;
  }
  // Some older hosts send a URL in place of a base asset id.
  const url =
    imageSourceUrl(image, assetUrls) ??
    (allowBaseUrl && image.dataset['cgStepAssetId'] === undefined ? id : undefined);
  if (url !== undefined && image.getAttribute('src') !== url) image.src = url;
}
