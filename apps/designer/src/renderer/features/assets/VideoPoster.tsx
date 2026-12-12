import { useEffect, useRef, type CSSProperties } from 'react';
import { attachRobustVideoPoster, type VideoPosterOutcome } from '../../../shared/video-poster.js';

// Inspect alpha on a tiny copy. Failure to read pixels is not a decode failure.
function transparentPoster(video: HTMLVideoElement): boolean {
  try {
    const sample = document.createElement('canvas');
    sample.width = sample.height = 64;
    const ctx = sample.getContext('2d');
    if (ctx === null) return false;
    ctx.drawImage(video, 0, 0, 64, 64);
    const pixels = ctx.getImageData(0, 0, 64, 64).data;
    for (let i = 3; i < pixels.length; i += 4) {
      if (pixels[i] !== 0) return false;
    }
    return true;
  } catch {
    return false;
  }
}

async function showPoster(
  video: HTMLVideoElement,
  url: string,
  atMs: number | undefined,
  preferVisibleFrame: boolean,
  signal: AbortSignal,
): Promise<VideoPosterOutcome> {
  let outcome = await attachRobustVideoPoster(video, url, atMs, signal);
  // Only free-standing asset thumbnails can choose another representative frame.
  // Inspector and Canvas must always honour their authored time.
  if (preferVisibleFrame && Number.isFinite(video.duration) && video.duration > 0) {
    for (const fraction of [0.75, 0.25]) {
      if (signal.aborted || !outcome.ok || !transparentPoster(video)) break;
      outcome = await attachRobustVideoPoster(video, url, video.duration * 1000 * fraction, signal);
    }
  }
  return outcome;
}

/**
 * D-128 Phase 3 — a STORED video's poster frame, rendered as a PAUSED `<video>`
 * seeked to a mid-clip time (frame 0 is frequently transparent — decision (a)).
 * Real pixels with alpha, no PNG capture. Shared by the assets-panel thumbnail
 * and the Inspector; the canvas frame runs the SAME routine in preview.ts. Pass
 * `atMs` = `phases.introEnd ?? durationMs/2` (a bare thumbnail with no element
 * just omits it and the routine falls back to the loaded clip's midpoint).
 *
 * The poster is produced by `attachRobustVideoPoster` (src/shared) — a plain
 * cold seek is a TERMINAL decode error on WebM clips whose alpha side-stream
 * keyframes misalign with the main stream's (the D-128 canvas-blank field bug);
 * the shared routine recovers via sequential decode, so a thumbnail can only be
 * blank when the clip cannot decode at all — and then it says so.
 */
export function VideoPoster(props: {
  url: string;
  atMs?: number | undefined;
  preferVisibleFrame?: boolean;
  className?: string | undefined;
  style?: CSSProperties | undefined;
  ariaLabel?: string | undefined;
  draggable?: boolean | undefined;
}): JSX.Element {
  const ref = useRef<HTMLVideoElement>(null);
  const { url, atMs, preferVisibleFrame = false } = props;
  useEffect(() => {
    const v = ref.current;
    if (v === null) return;
    const controller = new AbortController();
    void showPoster(v, url, atMs, preferVisibleFrame, controller.signal).then((outcome) => {
      // Honest surfacing: a thumbnail that cannot produce its frame is a real
      // decode failure, never a silently blank tile.
      if (!outcome.ok && outcome.error !== 'superseded' && outcome.error !== 'aborted') {
        console.error(
          '[video-poster] stored clip failed to produce its poster frame:',
          outcome.error ?? 'unknown media error',
          url,
        );
      }
    });
    return () => controller.abort();
  }, [url, atMs, preferVisibleFrame]);
  return (
    <video
      ref={ref}
      className={props.className}
      style={props.style}
      muted
      playsInline
      aria-label={props.ariaLabel}
      draggable={props.draggable}
    />
  );
}
