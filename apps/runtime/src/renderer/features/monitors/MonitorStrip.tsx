import { useUiText } from '../../i18n/locale.js';
import { backupChannelLineText, type PgmEngine } from '@cg/shared-ipc';
import { useShellLayoutContext } from '../../hooks/shellLayoutContext.js';
import type { MonitorVisibility } from '../../hooks/useShellLayout.js';
import { useBackupChannels } from '../../hooks/useBackupChannels.js';
import { useCanOperate } from '../../hooks/useCanOperate.js';
import { useConnections } from '../../hooks/useConnections.js';
import { useLink } from '../../hooks/useLink.js';
import { useChannelAir, useChannelBankState } from '../channels/useSelectedChannel.js';
import { useProgramReturn, useProgramReturnStatuses } from '../../hooks/useProgramReturn.js';
import { useProgramTopology } from '../../hooks/useProgramTopology.js';
import { usePgmAudio } from '../../hooks/usePgmAudio.js';
import { useStackSnapshot } from '../../hooks/useStack.js';
import { PlaylistGainControl } from '../layers/PlaylistGainControl.js';
import { airTally, onChannel } from '../stack/onAir.js';
import { MonitorPanel, type ProgrammeMonitorTarget } from './MonitorPanel.js';
import { PreviewPanel } from './PreviewPanel.js';
import { programmeServerDisplayName } from './programmeServerDisplayName.js';
import { useProgramMonitorPreferences } from './useProgramMonitorPreferences.js';
import { Button } from '../../ui/Button.js';
import { Icon } from '../../ui/Icon.js';
import {
  FloatingPanelSlot,
  FloatingPanelSurface,
  useFloatingWorkspace,
} from '../workspace/floatingWorkspace.js';
import { Columns3, Monitor, PanelBottom } from 'lucide-react';

export type MonitorCompanionMode = 'monitor' | 'layer' | 'layer-inspector';

interface Props {
  dockedMonitors: MonitorVisibility;
  companionMode: MonitorCompanionMode;
  hasSelectedLayer: boolean;
  playoutSignInUrl?: string | null | undefined;
  selectedPreviewItem?: string | null | undefined;
  canEditPreviewPosition?: boolean;
  onSelectPreviewItem?: (itemId: string) => void;
  onCompanionModeChange: (mode: MonitorCompanionMode) => void;
}

/**
 * The monitor strip: PREVIEW beside PROGRAM, in their final positions.
 *
 * Preview starts on the left. A workstation can move Programme to that side
 * without remounting either panel. The choice uses physical orientation in both
 * interface languages because monitor placement is a hardware convention.
 *
 * The shell supplies which monitors are visible in the dock, including fullscreen.
 * Floating displays remain active regardless of dock visibility.
 */
export function MonitorStrip({
  dockedMonitors: { pvw: dockPvw, pgm: dockPgm },
  companionMode,
  hasSelectedLayer,
  playoutSignInUrl,
  selectedPreviewItem,
  onCompanionModeChange,
  canEditPreviewPosition = false,
  onSelectPreviewItem,
}: Props): JSX.Element {
  const localizeUi = useUiText();
  const { focus, positions } = useShellLayoutContext();
  const workspace = useFloatingWorkspace();
  const pvwFloating = workspace?.placements.pvw !== undefined;
  const pgmFloating = workspace?.placements.pgm !== undefined;
  /*
    🔴 `CONSOLE-MATCH-03` §1 — the two facts PGM's strip states, read HERE and passed down.

    `airTally` is the ONE air count on this console (`B-213`), and the channel comes from the
    declared bank the layer table reads. Both are lifted to the strip rather than looked up
    inside `MonitorPanel` so that the panel stays a presentation component and so there is
    exactly one place the two panes' channel can come from.
  */
  // `MULTI-CHANNEL-01` — the SELECTED channel: PROGRAM is the channel on screen.
  const { viewChannel } = useChannelBankState();
  const canOperate = useCanOperate();
  const linkDown = useLink() === 'disconnected';
  // `UI-POLISH-01` G — the Playout's air facts for the channel PROGRAM shows (its head's colour).
  const air = useChannelAir(viewChannel);
  const { items } = useStackSnapshot();
  // `DESKTOP-APPS-01-D` j — PROGRAM's `N rows on air` counts this channel only.
  const onAirRows = airTally(onChannel(items, viewChannel)).onAir;
  const showPvw = dockPvw || pvwFloating;
  const showPgm = dockPgm || pgmFloating;
  /*
    🔴 `RELEASE-0113-01` / `R-104` — THIS channel's validated N → M backup line. It is also the
    identity of B's programme resource: if M or the backup host changes, the old viewer is replaced
    with a fresh ticket even though the authorized logical channel N did not change.
  */
  const backupState = useBackupChannels();
  const health = useConnections();
  const topology = useProgramTopology(showPgm ? viewChannel : null);
  const legacy = topology === null;
  const currentPrimary = legacy
    ? health?.currentPrimary === 'B'
      ? 'B'
      : 'A'
    : (topology?.active ?? null);
  const backupLine = ((): {
    text: string;
    title?: string;
    mapped: boolean;
    channel?: number;
  } | null => {
    const backup = backupState?.backup ?? null;
    if (backup === null) return null;
    const line = backup.channels.find((c) => c.channel === viewChannel);
    if (line === undefined) return null;
    return {
      text: backupChannelLineText(line, backup.backupHost),
      ...(line.reason !== undefined ? { title: line.reason } : {}),
      mapped: line.state === 'mapped',
      ...(line.state === 'mapped' && line.backupChannel !== undefined
        ? { channel: line.backupChannel }
        : {}),
    };
  })();
  const savedMonitorPreferences = useProgramMonitorPreferences(currentPrimary);
  const backupConfigured = health?.backup != null || backupState?.backup != null;
  const targets: readonly ProgrammeMonitorTarget[] = legacy
    ? [
        { engine: 'A', physicalChannel: viewChannel },
        ...(backupConfigured
          ? [{ engine: 'B' as const, physicalChannel: backupLine?.channel ?? null }]
          : []),
      ]
    : (topology?.members ?? []).map((member) => ({
        ...member,
        name: programmeServerDisplayName(member, playoutSignInUrl),
        active: member.engine === topology?.active,
      }));

  const declaredEngines = new Set(targets.map(({ engine }) => engine));
  const display =
    targets.length === 1
      ? (targets[0]?.engine ?? 'A')
      : savedMonitorPreferences.display === 'both' ||
          declaredEngines.has(savedMonitorPreferences.display)
        ? savedMonitorPreferences.display
        : (targets[0]?.engine ?? 'A');
  const audio =
    savedMonitorPreferences.audio === 'follow' || declaredEngines.has(savedMonitorPreferences.audio)
      ? savedMonitorPreferences.audio
      : 'follow';
  const monitorPreferences = {
    ...savedMonitorPreferences,
    display,
    audio,
    audioEngine: audio === 'follow' ? currentPrimary : audio,
  };
  // A declared return with no physical channel keeps its placeholder. Removed engines have no tile.
  const selectedTarget =
    targets.length === 1 || monitorPreferences.display === 'both'
      ? undefined
      : targets.find(({ engine }) => engine === monitorPreferences.display);
  const visibleTargets = selectedTarget === undefined ? targets : [selectedTarget];
  const visible = new Set(visibleTargets.map(({ engine }) => engine));
  const statuses = useProgramReturnStatuses();
  const visibleTarget = (engine: PgmEngine) =>
    showPgm && visible.has(engine) ? targets.find((target) => target.engine === engine) : undefined;
  /*
    `C-016` — the programme return, lifted here beside the air count for the same reason. A
    PROGRAM pane that is not rendered asks for NOTHING: the channel is `null` while it is folded
    away, so no picture is requested and the bridge pulls nothing from the Playout for it.
  */
  const a = visibleTarget('A');
  const b = visibleTarget('B');
  const c = visibleTarget('C');
  const d = visibleTarget('D');
  const availableChannel = (target: ProgrammeMonitorTarget | undefined): number | null =>
    target?.physicalChannel != null ? viewChannel : null;
  const returns = {
    A: useProgramReturn(availableChannel(a), 'A', statuses, a?.resourceKey),
    B: useProgramReturn(
      availableChannel(b),
      'B',
      statuses,
      b?.resourceKey,
      legacy ? backupLine?.text : undefined,
    ),
    C: useProgramReturn(availableChannel(c), 'C', statuses, c?.resourceKey),
    D: useProgramReturn(availableChannel(d), 'D', statuses, d?.resourceKey),
  };
  const audioTarget = targets.find(({ engine }) => engine === monitorPreferences.audioEngine);
  const audioChannel = showPgm ? availableChannel(audioTarget) : null;
  const usePcmMeter =
    !legacy &&
    audioChannel !== null &&
    audioTarget !== undefined &&
    visible.has(audioTarget.engine) &&
    audioTarget.meterEngine === undefined &&
    monitorPreferences.showMeter;
  const programSound = usePgmAudio(
    audioChannel,
    audioTarget?.engine,
    audioTarget?.resourceKey,
    usePcmMeter,
  );
  const effectiveCompanionMode = hasSelectedLayer ? companionMode : 'monitor';
  const companionActions =
    focus === 'pgm' || focus === 'pvw' ? (
      <div
        role="group"
        aria-label={localizeUi('Maximized monitor layout')}
        data-monitor-companion-controls=""
      >
        {(
          [
            ['monitor', Monitor, 'Monitor only'],
            ['layer', PanelBottom, 'Monitor and selected layer'],
            ['layer-inspector', Columns3, 'Monitor, selected layer and Inspector'],
          ] as const
        ).map(([mode, glyph, label]) => {
          const layersFloating = workspace?.placements.layers !== undefined;
          const inspectorFloating = workspace?.placements.inspector !== undefined;
          const unavailable =
            mode !== 'monitor' &&
            (!hasSelectedLayer || (layersFloating && (mode === 'layer' || inspectorFloating)));
          return (
            <Button
              key={mode}
              variant="ghost"
              active={effectiveCompanionMode === mode}
              aria-label={localizeUi(label)}
              aria-pressed={effectiveCompanionMode === mode}
              data-monitor-companion-mode={mode}
              disabled={unavailable}
              title={
                !hasSelectedLayer && unavailable
                  ? localizeUi('Restore the workspace and select a layer')
                  : localizeUi(label)
              }
              onClick={() => onCompanionModeChange(mode)}
            >
              <Icon icon={glyph} size={13} />
            </Button>
          );
        })}
      </div>
    ) : undefined;

  return (
    /*
      `minWidth: 0` IS LOad-BEARING, not defensive tidying.

      The rehearsal iframe is sized to the CHANNEL RASTER (1920px) on purpose —
      that is what makes the page inside compute its real on-air placement — and a
      CSS `transform: scale()` shrinks how it LOOKS without changing what it
      OCCUPIES. Without a floor of zero here the strip takes its width FROM that
      1920px child instead of from its column, and two things follow: PROGRAM is
      pushed off the right of the viewport, and `RehearsalStage` then measures its
      fit against the blown-out box and computes a scale of ~1 — so the rehearsal
      renders unscaled until some unrelated re-render happens to re-measure it
      against a settled box. One missing floor, both symptoms.
    */
    <div
      data-workspace-monitor-order={positions.monitorOrder}
      style={{
        display: 'flex',
        gap: '0.75rem',
        flex: 1,
        minHeight: 0,
        minWidth: 0,
      }}
    >
      {/*
        The copy says what each output IS, in the operator's terms, naming no
        internal item number — the visible surface is not where the roadmap gets
        tracked. The pointers live in `MonitorPanel`'s comment.

        The two panes are DIFFERENT ON PURPOSE. PREVIEW is a local browser render
        with no server involvement, so it has nothing to connect to and a "no
        signal" label would send an operator hunting for a link that is not part of
        the design. Only PROGRAM has a feed — the Playout's own return (C-016).
      */}
      {/*
        R-022 — PREVIEW is no longer a reserved empty box: it renders the
        rehearsal for EVERY row the operator has put into REHEARSE, composited. It
        gets its own component rather than props on `MonitorPanel`, because its
        behaviour (the rehearsing set, the retained pages, the channel raster, the
        operator's staged values) has nothing in common with PROGRAM's, which shows
        the Playout's return (C-016).

        The preview renders every rehearsal. The selection scopes the controls
        for a Control-authored layout when more than one layout is on Preview.
      */}
      {/* Keep the local rehearsal page while the strip or fullscreen PGM hides this pane. */}
      {workspace !== null && dockPvw && <FloatingPanelSlot panel="pvw" />}
      <FloatingPanelSurface panel="pvw">
        <PreviewPanel
          hidden={!showPvw}
          companionActions={dockPvw ? companionActions : undefined}
          canEditPosition={canEditPreviewPosition}
          onSelectItem={onSelectPreviewItem}
          selectedItemId={selectedPreviewItem}
        />
      </FloatingPanelSurface>
      {workspace !== null && dockPgm && <FloatingPanelSlot panel="pgm" />}
      <FloatingPanelSurface panel="pgm">
        {showPgm && (
          <MonitorPanel
            id="pgm"
            title={localizeUi('PROGRAM (PGM)')}
            word="PROGRAM"
            channel={viewChannel}
            onAirRows={onAirRows}
            returns={visibleTargets.map((target) => ({
              ...target,
              programReturn: returns[target.engine],
            }))}
            programSound={programSound}
            monitorPreferences={monitorPreferences}
            backupAvailable={legacy && audioTarget?.engine === 'B' && audioChannel !== null}
            backupConfigured={legacy ? backupConfigured : undefined}
            topologyTargets={legacy ? undefined : targets}
            air={air}
            backupLine={legacy ? backupLine : null}
            companionActions={dockPgm ? companionActions : undefined}
            playlistAudioAction={
              canOperate &&
              viewChannel !== null && (
                <PlaylistGainControl channel={viewChannel} linkDown={linkDown} compact />
              )
            }
          />
        )}
      </FloatingPanelSurface>
    </div>
  );
}
