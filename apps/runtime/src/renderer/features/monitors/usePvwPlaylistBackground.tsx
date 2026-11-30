import { useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import {
  isPlayoutRoute,
  sourcePreviewable,
  sourceSeatable,
  sourceShowableOn,
  type SourcePreviewFrame,
} from '@cg/shared-ipc';
import { activeProgrammeMember, useProgramTopology } from '../../hooks/useProgramTopology.js';
import { subscribeInputThumbnail } from '../sources/inputThumbnailDemand.js';
import { currentSourceCatalog, subscribeSources } from '../sources/sourceStore.js';

// Two missed reads at the shared one-batch-per-second cadence expire the displayed picture.
const FRESH_FOR_MS = 2_500;

interface Route {
  channel: number;
  sourceId: string;
  engine: NonNullable<SourcePreviewFrame['engine']>;
  physicalChannel: number;
  revision: string;
}

export function usePvwPlaylistBackground(
  channel: number | undefined,
  enabled: boolean,
): {
  picture: ReactNode;
  unavailable: boolean;
} {
  const member = activeProgrammeMember(useProgramTopology(enabled ? (channel ?? null) : null));
  const catalog = useSyncExternalStore(subscribeSources, currentSourceCatalog);
  const engine = member?.sourcePreviewEngine;
  const physicalChannel = member?.physicalChannel;
  const [source, duplicate] =
    channel === undefined
      ? []
      : catalog.sources.filter(
          (entry) =>
            entry.playlistStationChannel === channel &&
            entry.playlistOf !== undefined &&
            isPlayoutRoute(entry) &&
            !entry.departed &&
            sourcePreviewable(entry) &&
            sourceShowableOn(entry, channel),
        );
  const sourceId =
    !duplicate &&
    source &&
    (engine !== 'A' || (sourceSeatable(source) && source.playlistOf === physicalChannel))
      ? source.id
      : undefined;
  const revision = JSON.stringify([
    member?.resourceKey,
    catalog.inputsServer,
    catalog.inputsEpoch,
    source?.producer,
  ]);
  const route = useMemo(
    (): Route | undefined =>
      sourceId !== undefined &&
      channel !== undefined &&
      physicalChannel != null &&
      engine !== undefined
        ? { channel, sourceId, engine, physicalChannel, revision }
        : undefined,
    [channel, engine, physicalChannel, sourceId, revision],
  );
  const [picture, setPicture] = useState<{ route: Route; url: string }>();

  useEffect(() => {
    if (route === undefined) return;
    let active = true;
    let sample = 0;
    let requestedAt = -Infinity;
    let expiry: ReturnType<typeof setTimeout>;
    const clear = (): void => {
      clearTimeout(expiry);
      setPicture(undefined);
    };
    const stop = subscribeInputThumbnail({
      channel: route.channel,
      sourceId: route.sourceId,
      requestStarted: (at) => {
        requestedAt = at;
      },
      publish: (frame) => {
        // A throttled or incomplete batch has no observation; the existing deadline still applies.
        if (frame === undefined) return;
        const serial = ++sample;
        const expiresAt = requestedAt + FRESH_FOR_MS;
        if (
          frame.engine !== route.engine ||
          frame.playlistPhysicalChannel !== route.physicalChannel ||
          frame.signal === 'absent' ||
          !frame.jpegBase64 ||
          expiresAt <= performance.now()
        ) {
          clear();
          return;
        }
        // Clean Playlist snapshots can have unknown decoder signal. The Bridge has already
        // checked the source scope, freshness and size. Confirm that these pixels decode too.
        const image = new Image();
        image.onload = () => {
          if (!active || serial !== sample) return;
          const remaining = expiresAt - performance.now();
          if (remaining <= 0) {
            clear();
            return;
          }
          clearTimeout(expiry);
          setPicture({ route, url: image.src });
          expiry = setTimeout(clear, remaining);
        };
        image.onerror = () => {
          if (active && serial === sample) clear();
        };
        image.src = `data:image/jpeg;base64,${frame.jpegBase64}`;
      },
    });
    return () => {
      active = false;
      stop();
      clearTimeout(expiry);
    };
  }, [route]);

  const current = enabled && picture?.route === route ? picture : undefined;
  return {
    picture: current ? (
      <img
        alt=""
        aria-hidden="true"
        draggable={false}
        src={current.url}
        data-pvw-playlist-picture=""
        data-source-id={current.route.sourceId}
        data-engine={current.route.engine}
        style={{
          display: 'block',
          width: '100%',
          height: '100%',
          objectFit: 'fill',
          pointerEvents: 'none',
        }}
      />
    ) : null,
    unavailable: enabled && !current,
  };
}
