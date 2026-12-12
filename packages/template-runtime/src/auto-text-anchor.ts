import { autoTextAnchorFraction, type TextElement } from '@cg/shared-schema';

// D-227 — each instance can live in a different stage. A right pin needs that stage's
// width. A centre pin needs a percentage of the rendered box, computed entirely by CSS.
// Key by host so bindings and tracks can use the builder's anchor without a layout read.
const pins = new WeakMap<HTMLElement, number | 'center'>();

export function pinAutoText(host: HTMLElement, element: TextElement, stageWidth: number): void {
  const fraction = autoTextAnchorFraction(element);
  if (fraction === 1) {
    pins.set(host, stageWidth);
    host.style.left = 'auto';
    setElementX(host, element.transform.position.x);
  } else if (fraction === 0.5) {
    pins.set(host, 'center');
    setElementTransform(host, host.style.transform);
  }
}

export function setElementX(host: HTMLElement, x: number): void {
  const pin = pins.get(host);
  if (typeof pin === 'number') host.style.right = `${pin - x}px`;
  else host.style.left = `${x}px`;
}

export function setElementTransform(host: HTMLElement, transform: string): void {
  // Put the offset first so it is in stage coordinates and survives replacing a
  // scale or rotation. Individual CSS translate is newer than the Chromium 71 floor.
  host.style.transform =
    pins.get(host) === 'center' ? `translateX(-50%) ${transform}`.trim() : transform;
}
