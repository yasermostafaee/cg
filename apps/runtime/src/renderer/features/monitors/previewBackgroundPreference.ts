import { useSyncExternalStore } from 'react';

const STORAGE_KEY = 'cg.runtime.pvw-playlist-background.v1';

function readPreference(): boolean {
  try {
    return globalThis.localStorage?.getItem(STORAGE_KEY) === 'playlist';
  } catch {
    return false;
  }
}

let enabled = readPreference();
const listeners = new Set<() => void>();

function update(next: boolean): void {
  if (enabled === next) return;
  enabled = next;
  for (const listener of listeners) listener();
}

function sync(event: StorageEvent): void {
  if (event.key === STORAGE_KEY || event.key === null) update(readPreference());
}

function subscribe(listener: () => void): () => void {
  if (listeners.size === 0) window.addEventListener('storage', sync);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener('storage', sync);
  };
}

function snapshot(): boolean {
  return enabled;
}

export function usePlaylistBackgroundPreference(): boolean {
  return useSyncExternalStore(subscribe, snapshot);
}

export function setPlaylistBackgroundPreference(next: boolean): void {
  try {
    if (next) globalThis.localStorage?.setItem(STORAGE_KEY, 'playlist');
    else globalThis.localStorage?.removeItem(STORAGE_KEY);
  } catch {
    // When storage is unavailable, the switch still works for this session.
  }
  update(next);
}
