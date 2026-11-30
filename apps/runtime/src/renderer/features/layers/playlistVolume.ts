import { PLAYLIST_GAIN_MAX_DB, PLAYLIST_GAIN_MIN_DB } from '@cg/shared-ipc';

export const PLAYLIST_FADER_MAX = 4_000;
const UNITY_POSITION = 3_000;
export const PLAYLIST_VOLUME_MIN = playlistVolumeOf(PLAYLIST_GAIN_MIN_DB);
export const PLAYLIST_VOLUME_MAX = playlistVolumeOf(PLAYLIST_GAIN_MAX_DB);

export function playlistVolumeOf(gainDb: number): number {
  return 100 * 10 ** (gainDb / 20);
}

export function playlistGainOf(volume: number): number {
  if (volume <= 0) throw new RangeError('A muted output has no finite gain.');
  return Math.min(
    PLAYLIST_GAIN_MAX_DB,
    Math.max(PLAYLIST_GAIN_MIN_DB, 20 * Math.log10(volume / 100)),
  );
}

export function playlistFaderPosition(volume: number): number {
  if (volume === 0) return 0;
  if (volume <= 100) {
    return Math.round(
      1 + ((volume - PLAYLIST_VOLUME_MIN) / (100 - PLAYLIST_VOLUME_MIN)) * (UNITY_POSITION - 1),
    );
  }
  return Math.round(
    UNITY_POSITION +
      ((volume - 100) / (PLAYLIST_VOLUME_MAX - 100)) * (PLAYLIST_FADER_MAX - UNITY_POSITION),
  );
}

export function playlistFaderVolume(position: number): number {
  if (position === 0) return 0;
  if (position <= UNITY_POSITION) {
    return (
      PLAYLIST_VOLUME_MIN + ((position - 1) / (UNITY_POSITION - 1)) * (100 - PLAYLIST_VOLUME_MIN)
    );
  }
  return (
    100 +
    ((position - UNITY_POSITION) / (PLAYLIST_FADER_MAX - UNITY_POSITION)) *
      (PLAYLIST_VOLUME_MAX - 100)
  );
}

export function playlistVolumeNumber(volume: number): number {
  return Number(volume.toFixed(volume < 1 ? 2 : 1));
}
