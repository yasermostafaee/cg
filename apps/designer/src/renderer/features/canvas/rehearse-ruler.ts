import { activeRangeOf, playoutOf, type Scene } from '@cg/shared-schema';

/**
 * The runtime can report both ends of a visually constant interval in one
 * task. A later trim, a ticker, or another changing element elsewhere does
 * not guarantee continuous reports for THIS interval. Follow the latest
 * report at project speed, without seeking, delaying or driving the media.
 */
export class RehearseRuler {
  private readonly range;
  private readonly playout;
  private readonly outro;
  private readonly middle;
  private readonly fps;
  private position: number;
  private target: number;
  private previous: number;
  private reversing = false;

  constructor(scene: Scene, frame: number, now: number) {
    this.range = activeRangeOf(scene);
    this.playout = playoutOf(scene);
    this.outro = scene.lifecycle?.outPoint ?? this.range.out;
    this.middle = scene.lifecycle?.contentStart;
    this.fps = scene.frameRate;
    this.position = this.target = frame;
    this.previous = now;
  }

  report(frame: number): void {
    if (frame < this.target) {
      // Only authored seams can run backwards. In particular a media exit
      // followed by a native background exit can report Out → end twice.
      if (
        this.playout.mode === 'loop-cycle' &&
        this.playout.loopDirection === 'ping-pong' &&
        (this.reversing ||
          (this.target === this.range.out &&
            (frame !== this.outro || frame === this.range.out - 1)))
      ) {
        this.reversing = true;
      } else if (
        (this.playout.mode === 'loop-cycle' && frame === this.range.in) ||
        // Automatic Hold can start at the last entrance keyframe. At high
        // fps the first painted frame after the wrap may be past the seam.
        (this.playout.holdBehavior === 'loop' &&
          frame >= (this.middle ?? this.range.in) &&
          this.target <= this.outro)
      ) {
        // Coalesce a collapsed Middle that wraps before the next paint.
        if (this.position > frame) this.position = frame;
      } else return;
    } else if (frame > this.target) {
      this.reversing = false;
    }
    // Consecutive reports are already clocked by the runtime. Never charge
    // another display tick for each one (postMessage can deliver a batch).
    if (Math.abs(frame - this.target) === 1 && this.position === this.target) this.position = frame;
    this.target = frame;
  }

  stop(frame: number, now: number): void {
    // Operator Stop explicitly cues the exit, even part way through a pass.
    this.position = this.target = Math.max(frame, this.outro);
    this.previous = now;
    this.reversing = false;
  }

  sample(now: number, running: boolean): number {
    const step = running ? (Math.max(0, now - this.previous) * this.fps) / 1000 : 0;
    this.previous = Math.max(this.previous, now);
    if (this.target > this.position) this.position = Math.min(this.target, this.position + step);
    else this.position = Math.max(this.target, this.position - step);
    return Math.round(this.position);
  }
}
