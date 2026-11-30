import { useFeedbackText, useUiText } from '../../i18n/locale.js';
import { useEffect, useId, useRef, useState } from 'react';
import {
  type PlaylistGainMixerFailure,
  type PlaylistGainMixerReply,
  type PlaylistGainReply,
  type PlaylistGainState,
} from '@cg/shared-ipc';
import { ListMusic, SlidersHorizontal } from 'lucide-react';
import { useConnections } from '../../hooks/useConnections.js';
import { useLink } from '../../hooks/useLink.js';
import { Button } from '../../ui/Button.js';
import { Icon } from '../../ui/Icon.js';
import { Modal, ModalAction } from '../../ui/Modal.js';
import { Notice } from '../../ui/Notice.js';
import { RangeInput } from '../../ui/RangeInput.js';
import { BRIDGE_DOWN_REASON } from '../../ui/reachWording.js';
import {
  PLAYLIST_FADER_MAX,
  PLAYLIST_VOLUME_MAX,
  PLAYLIST_VOLUME_MIN,
  playlistFaderPosition,
  playlistFaderVolume,
  playlistGainOf,
  playlistVolumeNumber,
  playlistVolumeOf,
} from './playlistVolume.js';

const refusal: Record<PlaylistGainMixerFailure, string> = {
  unavailable: 'The connected Playout does not provide Playlist gain for this channel.',
  forbidden: 'This sign-in cannot control Playlist gain for this channel.',
  'backup-sign-in': 'Server B owns this channel and needs its own authorized operator session.',
  'owner-changed': 'The channel owner or sign-in changed. Refresh to read its current gain.',
  'invalid-request': 'The requested audio change was rejected.',
  'layout-not-on-air': 'Take a multi-plate layout on air before muting Playlist audio.',
  conflict: 'The gain changed or the edit expired. Review the current value before applying again.',
  busy: 'Playout is busy. Review the current value before applying again.',
  'peer-owner': 'The peer Engine owns this channel.',
  uncertain: 'Playout did not confirm the edit. Check the current gain before applying again.',
  'sibling-audio-unconfirmed': 'Some frame levels may already have changed. Check the mixer.',
  'automatic-mute-active': 'Automatic Playlist mute is active for this preset or focused frame.',
  'playlist-unconfirmed': 'The Playlist audio change could not be confirmed.',
  'mixer-unavailable': 'This Bridge does not support the linked Playlist mixer.',
  'plate-raise-unconfirmed': 'The selected frame level could not be confirmed.',
};

export function playlistMixerRefusal(
  result: Extract<PlaylistGainMixerReply, { ok: false }>,
): string {
  if (result.siblingsSilenced === true) {
    if (result.reason === 'invalid-request') {
      return 'The other frames were silenced. The requested audio change was rejected.';
    }
    if (result.reason === 'playlist-unconfirmed') {
      return 'The other frames were silenced. Playlist audio could not be confirmed.';
    }
    if (result.reason === 'plate-raise-unconfirmed') {
      return 'Playlist audio and the other frames were silenced. The selected frame level could not be confirmed.';
    }
  }
  return refusal[result.reason];
}

export const PLAYLIST_FRAME_SOLO_TITLE =
  'Solo this frame and silence the original Playlist output and all other frames in this layout';

const application: Record<PlaylistGainState['application'], string> = {
  applied: 'Applied',
  ramping: 'Ramping',
  pending: 'Saved · waiting for Playout',
};
const usage: Record<PlaylistGainState['usage'], string> = {
  used: 'Used in a live frame · copy muted',
  unused: 'No live frame uses this output',
  unknown: 'Live-frame use unconfirmed',
};

const rangeKeys = new Set([
  'ArrowLeft',
  'ArrowRight',
  'ArrowDown',
  'ArrowUp',
  'Home',
  'End',
  'PageDown',
  'PageUp',
]);

type PlaylistEdit = { volume: number } | { action: 'on' | 'off' | 'solo' };

export function PlaylistGainControl({
  channel,
  linkDown,
  compact = false,
}: {
  channel: number;
  linkDown: boolean;
  compact?: boolean;
}): JSX.Element {
  const localizeUi = useUiText();
  const [open, setOpen] = useState(false);
  const label = localizeUi('Playlist audio');
  return (
    <>
      <Button
        variant={compact ? 'ghost' : 'secondary'}
        disabled={linkDown}
        aria-label={label}
        title={
          linkDown ? localizeUi(BRIDGE_DOWN_REASON) : localizeUi('Adjust Playlist audio on air')
        }
        onClick={() => setOpen(true)}
      >
        <Icon icon={ListMusic} size={14} />
        {!compact && label}
      </Button>
      {open && <PlaylistGainEditor channel={channel} onClose={() => setOpen(false)} />}
    </>
  );
}

interface PlaylistGainEditorProps {
  channel: number;
  mixerItemId?: string | undefined;
  onClose?: () => void;
  refreshKey?: string;
}

export function PlaylistGainEditor(props: PlaylistGainEditorProps): JSX.Element {
  const health = useConnections();
  const linkDown = useLink() === 'disconnected';
  const ownerEpoch = `${props.channel}:${health?.currentPrimary ?? 'A'}:${health?.lastFailover?.at ?? ''}`;
  return <PlaylistGainForm key={ownerEpoch} {...props} linkDown={linkDown} />;
}

function PlaylistGainForm({
  channel,
  mixerItemId,
  onClose,
  refreshKey,
  linkDown,
}: PlaylistGainEditorProps & { linkDown: boolean }): JSX.Element {
  const localizeUi = useUiText();
  const localizeFeedback = useFeedbackText();
  const [{ reply, state }, setReadout] = useState<{
    reply?: PlaylistGainReply;
    state?: PlaylistGainState;
  }>({});
  const rememberReply = (result: PlaylistGainReply): void => {
    const current = result.ok ? result.state : result.current;
    setReadout((previous) => ({
      ...previous,
      reply: result,
      ...(current !== undefined && { state: current }),
    }));
  };
  const [draft, setDraft] = useState<number>();
  const volumeDraft = useRef<number>();
  const [writeRefused, setWriteRefused] = useState<string>();
  const changeDraft = (level?: number): void => {
    volumeDraft.current = level;
    setDraft(level);
  };
  const [refresh, setRefresh] = useState(0);
  const [reading, setReading] = useState(true);
  const [saving, setSaving] = useState(false);
  const pendingWrite = useRef<Promise<void>>();
  const fieldId = useId();
  const rangeId = useId();
  const title = localizeUi('Playlist audio');
  const outputLabel = localizeUi('Original programme output');
  const gainRange = localizeUi('100% = unity · Maximum {max}%', {
    max: String(playlistVolumeNumber(PLAYLIST_VOLUME_MAX)),
  });
  const failureReason = writeRefused ?? (reply?.ok === false ? refusal[reply.reason] : undefined);
  const failure = linkDown
    ? localizeFeedback(BRIDGE_DOWN_REASON)
    : failureReason === undefined
      ? undefined
      : localizeFeedback(failureReason);
  const hasCurrent = reply?.ok === true || reply?.current !== undefined;
  const canEdit = !linkDown && !reading && !saving && hasCurrent;
  const manualMute = state?.manualMute ?? state?.muted;
  const muted = state?.muted === true || manualMute === true;
  const canChangeGain = canEdit && !muted;
  const supportsMute = manualMute !== undefined;
  const layoutOnAir = state?.layoutOnAir === true;
  const automaticMuted = state?.automaticMute === true || state?.automaticMutePending === true;
  const canOff = canEdit && layoutOnAir && supportsMute && manualMute === false;
  const canOn = canEdit && !automaticMuted && (!muted || supportsMute);
  const canSolo = canOn && layoutOnAir && supportsMute && mixerItemId !== undefined;
  const volume = state === undefined ? 0 : playlistVolumeOf(state.gainDb);
  const position = playlistFaderPosition(volume);
  const allowZero = layoutOnAir && supportsMute;
  const shownVolume = draft ?? volume;
  const shownPosition = Math.max(allowZero ? 0 : 1, playlistFaderPosition(shownVolume));

  useEffect(() => {
    if (linkDown) return;
    let active = true;
    setReading(true);
    const read = async () => {
      // A row update can request a refresh while Apply is in flight.
      await pendingWrite.current;
      if (!active) return;
      try {
        const result = await window.cg.playlistGain.get({ channel });
        if (active) rememberReply(result);
      } catch {
        if (active) rememberReply({ ok: false, reason: 'unavailable' });
      } finally {
        if (active) setReading(false);
      }
    };
    void read();
    return () => {
      active = false;
    };
  }, [channel, linkDown, refresh, refreshKey]);

  useEffect(() => {
    if (
      reply?.ok !== true ||
      (reply.state.application === 'applied' &&
        reply.state.restorePending !== true &&
        reply.state.automaticMutePending !== true) ||
      draft !== undefined ||
      linkDown ||
      reading ||
      saving
    ) {
      return;
    }
    const timer = setTimeout(() => setRefresh((value) => value + 1), 2_000);
    return () => clearTimeout(timer);
  }, [reply, draft, linkDown, reading, saving]);

  const apply = (edit: PlaylistEdit): void => {
    if (state === undefined || pendingWrite.current !== undefined) return;
    const actionable =
      'volume' in edit
        ? canChangeGain
        : edit.action === 'on'
          ? canOn
          : edit.action === 'off'
            ? canOff
            : canSolo;
    if (!actionable) return;
    setWriteRefused(undefined);
    setSaving(true);
    const rejected = (result: Extract<PlaylistGainMixerReply, { ok: false }>): void => {
      setWriteRefused(
        'volume' in edit && result.reason === 'invalid-request'
          ? 'Playout refused that gain value.'
          : playlistMixerRefusal(result),
      );
      if (result.current !== undefined) {
        rememberReply({ ok: true, state: result.current });
      } else {
        setReadout(({ state: lastState }) => (lastState === undefined ? {} : { state: lastState }));
        setRefresh((value) => value + 1);
      }
    };
    const writeLevel = () =>
      window.cg.playlistGain.set({
        channel,
        editToken: state.editToken,
        ...('volume' in edit
          ? { gainDb: playlistGainOf(edit.volume) }
          : edit.action === 'off'
            ? { muted: true }
            : { gainDb: 0, ...(supportsMute && { muted: false }) }),
      });
    const request =
      'action' in edit && mixerItemId !== undefined && supportsMute
        ? window.cg.playlistGain
            .mixerAction({
              itemId: mixerItemId,
              target: { kind: 'playlist' },
              action: edit.action,
            })
            .then<PlaylistGainMixerReply>((result) =>
              !result.ok && result.reason === 'mixer-unavailable' && edit.action !== 'solo'
                ? writeLevel()
                : result,
            )
        : writeLevel();
    pendingWrite.current = request
      .then(
        (result) => {
          if (!result.ok) rejected(result);
          else if (result.state !== undefined) rememberReply({ ok: true, state: result.state });
          else setRefresh((value) => value + 1);
        },
        () => rejected({ ok: false, reason: 'uncertain' }),
      )
      .finally(() => {
        pendingWrite.current = undefined;
        changeDraft();
        setSaving(false);
      });
  };

  const commitFader = (): void => {
    const next = volumeDraft.current;
    if (next === undefined) return;
    if (playlistFaderPosition(next) === position || !canChangeGain || (next === 0 && !canOff)) {
      changeDraft();
      return;
    }
    apply(next === 0 ? { action: 'off' } : { volume: next });
  };
  const adjustFader = (key: string): void => {
    const current = volumeDraft.current ?? volume;
    const min = allowZero ? 0 : PLAYLIST_VOLUME_MIN;
    const step =
      key === 'PageDown'
        ? -10
        : key === 'PageUp'
          ? 10
          : key === 'ArrowDown' || key === 'ArrowLeft'
            ? -5
            : 5;
    const next =
      key === 'Home'
        ? min
        : key === 'End'
          ? PLAYLIST_VOLUME_MAX
          : Math.min(PLAYLIST_VOLUME_MAX, Math.max(min, current + step));
    changeDraft(next === 0 ? 0 : Math.max(PLAYLIST_VOLUME_MIN, next));
  };
  const status = [
    ...(saving
      ? ['Saving…']
      : state === undefined
        ? reading && !linkDown
          ? ['Reading Playlist gain…']
          : []
        : [linkDown || !hasCurrent ? 'Last read' : application[state.application]]),
    ...(muted ? ['Muted'] : []),
    ...(state?.restorePending === true ? ['Waiting for Playout to restore Playlist audio.'] : []),
    ...(state?.automaticMute === true ? ['Automatic mute active'] : []),
    ...(state?.automaticMutePending === true ? ['Automatic Playlist mute is unconfirmed'] : []),
  ];

  const refreshButton = (
    <Button
      variant="secondary"
      disabled={linkDown || reading || saving}
      onClick={() => {
        setWriteRefused(undefined);
        setReading(true);
        setRefresh((value) => value + 1);
      }}
    >
      {localizeUi('Refresh')}
    </Button>
  );
  const row = (
    <div
      className={`cg-audio-row cg-audio-row--playlist${onClose === undefined ? '' : ' cg-audio-row--playlist-standalone'}`}
      role="group"
      aria-label={title}
    >
      <div className="cg-audio-source">
        <span className="cg-audio-index" aria-hidden="true">
          <Icon icon={ListMusic} size={14} />
        </span>
        <div>
          <label htmlFor={fieldId} className="cg-audio-name">
            {onClose === undefined ? title : outputLabel}
          </label>
          {onClose === undefined && <small className="cg-audio-seat">{outputLabel}</small>}
          {state !== undefined && (
            <small className="cg-audio-seat">{localizeUi(usage[state.usage])}</small>
          )}
        </div>
      </div>
      <div className="cg-audio-slider">
        <div className="cg-playlist-fader" dir="ltr">
          <RangeInput
            id={fieldId}
            className="cg-field"
            min={allowZero ? 0 : 1}
            max={PLAYLIST_FADER_MAX}
            step={1}
            value={shownPosition}
            disabled={!canChangeGain}
            aria-label={localizeUi('Playlist volume')}
            aria-describedby={rangeId}
            aria-valuemin={allowZero ? 0 : PLAYLIST_VOLUME_MIN}
            aria-valuemax={playlistVolumeNumber(PLAYLIST_VOLUME_MAX)}
            aria-valuenow={state === undefined ? undefined : playlistVolumeNumber(shownVolume)}
            aria-valuetext={
              state === undefined ? undefined : `${playlistVolumeNumber(shownVolume)}%`
            }
            title={muted ? localizeUi('Restore Playlist audio to adjust its level.') : undefined}
            onChange={(event) =>
              changeDraft(playlistFaderVolume(event.currentTarget.valueAsNumber))
            }
            onPointerUp={commitFader}
            onPointerCancel={() => changeDraft()}
            onBlur={() => {
              if (pendingWrite.current === undefined) changeDraft();
            }}
            onKeyDown={(event) => {
              if (!rangeKeys.has(event.key)) return;
              event.preventDefault();
              adjustFader(event.key);
            }}
            onKeyUp={(event) => {
              if (rangeKeys.has(event.key)) commitFader();
            }}
          />
          <span className="cg-playlist-fader-unity" aria-hidden="true">
            100%
          </span>
        </div>
        <output className="cg-audio-readout" htmlFor={fieldId}>
          <bdi dir="ltr">{state === undefined ? '—' : `${playlistVolumeNumber(shownVolume)}%`}</bdi>
        </output>
        <small className="cg-audio-state cg-playlist-audio-status" aria-live="polite">
          {status.map((entry) => (
            <span key={entry}>{localizeUi(entry)}</span>
          ))}
          <span id={rangeId}>{gainRange}</span>
        </small>
      </div>
      <div className={onClose === undefined ? 'cg-audio-verbs' : 'cg-playlist-audio-actions'}>
        <Button
          variant="secondary"
          disabled={!canOn}
          title={localizeUi(
            automaticMuted
              ? 'Automatic Playlist mute is active for this preset or focused frame.'
              : 'Set Playlist volume to 100%',
          )}
          onClick={() => apply({ action: 'on' })}
        >
          {localizeUi('ON')}
        </Button>
        <Button
          variant="secondary"
          disabled={!canOff}
          title={
            !supportsMute
              ? localizeUi('This Playout does not report Playlist mute support.')
              : !layoutOnAir
                ? localizeUi('Take a multi-plate layout on air before muting Playlist audio.')
                : localizeUi('Mute Playlist output on air')
          }
          onClick={() => apply({ action: 'off' })}
        >
          {localizeUi('OFF')}
        </Button>
        {mixerItemId !== undefined && (
          <Button
            variant="caution"
            disabled={!canSolo}
            title={localizeUi(
              automaticMuted
                ? 'Automatic Playlist mute is active for this preset or focused frame.'
                : 'Solo Playlist audio and silence the frames in this layout',
            )}
            onClick={() => apply({ action: 'solo' })}
          >
            {localizeUi('SOLO')}
          </Button>
        )}
      </div>
      {failure !== undefined && onClose === undefined && (
        <div className="cg-playlist-audio-notice">
          <Notice noticeRole="refusal" text={failure} aria="alert" remedies={refreshButton} />
        </div>
      )}
    </div>
  );
  if (onClose === undefined) {
    return row;
  }
  return (
    <Modal
      title={title}
      subtitle={localizeUi('CH {channel} · Programme output', { channel: String(channel) })}
      emblem={SlidersHorizontal}
      onClose={onClose}
      busy={saving}
      {...(failure !== undefined && { message: { role: 'refusal', text: failure } })}
      footer={
        <>
          <ModalAction actionRole="cancel" disabled={saving} onClick={onClose}>
            {localizeUi('Close')}
          </ModalAction>
          {refreshButton}
        </>
      }
    >
      {row}
    </Modal>
  );
}
