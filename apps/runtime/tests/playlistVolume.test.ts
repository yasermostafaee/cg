import { describe, expect, it } from 'vitest';
import {
  PLAYLIST_FADER_MAX,
  PLAYLIST_VOLUME_MAX,
  PLAYLIST_VOLUME_MIN,
  playlistFaderPosition,
  playlistFaderVolume,
  playlistGainOf,
  playlistVolumeNumber,
  playlistVolumeOf,
} from '../src/renderer/features/layers/playlistVolume.js';

describe('Playlist percentage fader', () => {
  it('positions unity at three quarters and preserves the available boost', () => {
    expect(playlistVolumeOf(0)).toBe(100);
    expect(playlistFaderPosition(100)).toBe(PLAYLIST_FADER_MAX * 0.75);
    expect(playlistFaderVolume(3_000)).toBe(100);
    expect(playlistFaderPosition(PLAYLIST_VOLUME_MAX)).toBe(PLAYLIST_FADER_MAX);
    expect(playlistVolumeNumber(playlistFaderVolume(PLAYLIST_FADER_MAX))).toBe(398.1);
    expect(playlistGainOf(playlistFaderVolume(PLAYLIST_FADER_MAX))).toBeCloseTo(12);
  });

  it('separates real mute from the lowest supported positive level', () => {
    expect(playlistFaderPosition(0)).toBe(0);
    expect(playlistFaderVolume(0)).toBe(0);
    expect(() => playlistGainOf(0)).toThrow(RangeError);
    expect(playlistFaderPosition(PLAYLIST_VOLUME_MIN)).toBe(1);
    expect(playlistFaderVolume(1)).toBeCloseTo(0.1);
    expect(playlistGainOf(playlistFaderVolume(1))).toBeCloseTo(-60);
  });

  it.each([
    [-13.5, 21.1],
    [-55, 0.18],
    [6, 199.5],
  ])('shows the original gain %s as %s percent', (gain, percentage) => {
    const level = playlistVolumeOf(gain);
    expect(playlistVolumeNumber(level)).toBe(percentage);
    expect(playlistGainOf(level)).toBeCloseTo(gain);
  });
});
