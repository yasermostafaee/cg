import { useFeedbackText, useUiText } from '../../i18n/locale.js';
import { useEffect, useId, useRef, useState } from 'react';
import {
  PLAYLIST_GAIN_MAX_DB,
  PLAYLIST_GAIN_MIN_DB,
  type PlaylistGainFailure,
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

const refusal: Record<PlaylistGainFailure, string> = {
  unavailable: 'The connected Playout does not provide Playlist gain for this channel.',
  forbidden: 'This sign-in cannot control Playlist gain for this channel.',
  'backup-sign-in': 'Server B owns this channel and needs its own authorized operator session.',
  'owner-changed': 'The channel owner or sign-in changed. Refresh to read its current gain.',
  'invalid-request': 'Playout refused that gain value.',
  'layout-not-on-air': 'Take a multi-plate layout on air before muting Playlist audio.',
  conflict: 'The gain changed or the edit expired. Review the current value before applying again.',
  busy: 'Playout is busy. Review the current value before applying again.',
  'peer-owner': 'The peer Engine owns this channel.',
  uncertain: 'Playout did not confirm the edit. Check the current gain before applying again.',
};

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

type PlaylistEdit = { gainDb: number } | { muted: boolean };

function gainLabel(value: number): string {
  return `${String(value)} dB`;
}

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
  const [dragGain, setDragGain] = useState<number>();
  const [writeRefused, setWriteRefused] = useState<PlaylistGainFailure>();
  const [refresh, setRefresh] = useState(0);
  const [reading, setReading] = useState(true);
  const [saving, setSaving] = useState(false);
  const pendingWrite = useRef<Promise<void>>();
  const fieldId = useId();
  const rangeId = useId();
  const title = localizeUi('Playlist audio');
  const outputLabel = localizeUi('Original programme output');
  const gainRange = localizeUi('{min} to +{max} dB', {
    min: String(PLAYLIST_GAIN_MIN_DB),
    max: String(PLAYLIST_GAIN_MAX_DB),
  });
  const failureReason = writeRefused ?? (reply?.ok === false ? reply.reason : undefined);
  const failure = linkDown
    ? localizeFeedback(BRIDGE_DOWN_REASON)
    : failureReason === undefined
      ? undefined
      : localizeFeedback(refusal[failureReason]);
  const hasCurrent = reply?.ok === true || reply?.current !== undefined;
  const canEdit = !linkDown && !reading && !saving && hasCurrent;
  const manualMute = state?.manualMute ?? state?.muted;
  const muted = state?.muted === true || manualMute === true;
  const canChangeGain = canEdit && !muted;
  const canChangeMute = canEdit && (state?.layoutOnAir === true || muted);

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
      dragGain !== undefined ||
      linkDown ||
      reading ||
      saving
    ) {
      return;
    }
    const timer = setTimeout(() => setRefresh((value) => value + 1), 2_000);
    return () => clearTimeout(timer);
  }, [reply, dragGain, linkDown, reading, saving]);

  const apply = (edit: PlaylistEdit): void => {
    if (state === undefined || pendingWrite.current !== undefined) return;
    if ('gainDb' in edit) {
      if (
        !canChangeGain ||
        edit.gainDb === state.gainDb ||
        !Number.isFinite(edit.gainDb) ||
        edit.gainDb < PLAYLIST_GAIN_MIN_DB ||
        edit.gainDb > PLAYLIST_GAIN_MAX_DB
      ) {
        setDragGain(undefined);
        return;
      }
    } else if (!canChangeMute || manualMute === undefined || edit.muted === manualMute) {
      return;
    }
    setWriteRefused(undefined);
    setSaving(true);
    const rejected = (result: Extract<PlaylistGainReply, { ok: false }>): void => {
      rememberReply(result);
      setWriteRefused(result.reason);
      if (result.current === undefined) setRefresh((value) => value + 1);
    };
    pendingWrite.current = window.cg.playlistGain
      .set({
        channel,
        editToken: state.editToken,
        ...edit,
      })
      .then(
        (result) => {
          if (result.ok) rememberReply(result);
          else rejected(result);
        },
        () => rejected({ ok: false, reason: 'uncertain' }),
      )
      .finally(() => {
        pendingWrite.current = undefined;
        setDragGain(undefined);
        setSaving(false);
      });
  };

  const shownGain = dragGain ?? state?.gainDb ?? 0;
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
        <RangeInput
          id={fieldId}
          className="cg-field"
          min={PLAYLIST_GAIN_MIN_DB}
          max={PLAYLIST_GAIN_MAX_DB}
          step={0.5}
          value={shownGain}
          dir="ltr"
          disabled={!canChangeGain}
          aria-label={localizeUi('Programme gain (dB)')}
          aria-describedby={rangeId}
          aria-valuetext={state === undefined ? undefined : gainLabel(shownGain)}
          title={muted ? localizeUi('Restore Playlist audio to adjust its level.') : undefined}
          onChange={(event) => setDragGain(event.currentTarget.valueAsNumber)}
          onPointerUp={(event) => apply({ gainDb: event.currentTarget.valueAsNumber })}
          onPointerCancel={() => setDragGain(undefined)}
          onBlur={() => {
            if (pendingWrite.current === undefined) setDragGain(undefined);
          }}
          onKeyUp={(event) => {
            if (rangeKeys.has(event.key)) apply({ gainDb: event.currentTarget.valueAsNumber });
          }}
        />
        <output className="cg-audio-readout" htmlFor={fieldId}>
          <bdi dir="ltr">{state === undefined ? '—' : gainLabel(shownGain)}</bdi>
        </output>
        <small className="cg-audio-state cg-playlist-audio-status" aria-live="polite">
          {status.map((entry) => (
            <span key={entry}>{localizeUi(entry)}</span>
          ))}
          <span id={rangeId}>{gainRange}</span>
        </small>
      </div>
      <div className="cg-playlist-audio-actions">
        <Button
          variant="secondary"
          disabled={!canChangeGain || state?.gainDb === 0}
          title={localizeUi('Unity gain')}
          onClick={() => apply({ gainDb: 0 })}
        >
          <bdi dir="ltr">0 dB</bdi>
        </Button>
        <Button
          variant={manualMute === true ? 'caution-strong' : 'caution'}
          disabled={!canChangeMute || manualMute === undefined}
          title={
            manualMute === undefined
              ? localizeUi('This Playout does not report Playlist mute support.')
              : !canChangeMute && !muted && state?.layoutOnAir !== true
                ? localizeUi('Take a multi-plate layout on air before muting Playlist audio.')
                : undefined
          }
          aria-label={localizeUi(
            manualMute === true ? 'Unmute Playlist output' : 'Mute Playlist output on air',
          )}
          onClick={() => apply({ muted: manualMute !== true })}
        >
          {localizeUi(manualMute === true ? 'Unmute' : 'Mute')}
        </Button>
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
