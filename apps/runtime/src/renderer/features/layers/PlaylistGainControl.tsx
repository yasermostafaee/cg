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
import { Checkbox } from '../../ui/Checkbox.js';
import { Icon } from '../../ui/Icon.js';
import { Modal, ModalAction } from '../../ui/Modal.js';
import { Notice } from '../../ui/Notice.js';
import { NumericInput } from '../../ui/NumericInput.js';
import { BRIDGE_DOWN_REASON } from '../../ui/reachWording.js';
import { Tag } from '../../ui/Tag.js';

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
  const [draft, setDraft] = useState<string>();
  const [draftMuted, setDraftMuted] = useState<boolean>();
  const [refresh, setRefresh] = useState(0);
  const [reading, setReading] = useState(true);
  const [saving, setSaving] = useState(false);
  const pendingWrite = useRef<Promise<void>>();
  const fieldId = useId();
  const muteId = useId();
  const rangeId = useId();
  const title = localizeUi('Playlist audio');
  const gainRange = localizeUi('{min} to +{max} dB', {
    min: String(PLAYLIST_GAIN_MIN_DB),
    max: String(PLAYLIST_GAIN_MAX_DB),
  });
  const failure = linkDown
    ? localizeFeedback(BRIDGE_DOWN_REASON)
    : reply?.ok === false
      ? localizeFeedback(refusal[reply.reason])
      : undefined;
  const hasCurrent = reply?.ok === true || reply?.current !== undefined;
  const canEdit = !linkDown && !reading && !saving && hasCurrent;
  const draftValue = draft ?? (state === undefined ? '' : String(state.gainDb));
  const parsed = draftValue.trim() === '' ? NaN : Number(draftValue);
  const validGain = parsed >= PLAYLIST_GAIN_MIN_DB && parsed <= PLAYLIST_GAIN_MAX_DB;
  const canChangeMute = state?.layoutOnAir === true || state?.muted === true;
  const manualMute = state?.manualMute ?? state?.muted;
  const gainChanged = state !== undefined && parsed !== state.gainDb;
  const muteChanged =
    canChangeMute &&
    manualMute !== undefined &&
    draftMuted !== undefined &&
    draftMuted !== manualMute;
  const canApply = canEdit && validGain && (gainChanged || muteChanged);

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
      draftMuted !== undefined ||
      linkDown ||
      reading ||
      saving
    ) {
      return;
    }
    const timer = setTimeout(() => setRefresh((value) => value + 1), 2_000);
    return () => clearTimeout(timer);
  }, [reply, draft, draftMuted, linkDown, reading, saving]);

  const apply = (): void => {
    if (!canApply || state === undefined || pendingWrite.current !== undefined) return;
    setSaving(true);
    pendingWrite.current = window.cg.playlistGain
      .set({
        channel,
        editToken: state.editToken,
        ...(gainChanged && { gainDb: parsed }),
        ...(muteChanged && { muted: draftMuted }),
      })
      .then(
        (result) => {
          rememberReply(result);
          if (result.ok) {
            setDraft(undefined);
            setDraftMuted(undefined);
          }
        },
        () => rememberReply({ ok: false, reason: 'uncertain' }),
      )
      .finally(() => {
        pendingWrite.current = undefined;
        setSaving(false);
      });
  };

  const actions = (
    <>
      <Button
        variant="secondary"
        disabled={linkDown || reading || saving}
        onClick={() => {
          setReading(true);
          setRefresh((value) => value + 1);
        }}
      >
        {localizeUi('Refresh')}
      </Button>
      <ModalAction actionRole="primary" disabled={!canApply} onClick={apply}>
        {localizeUi('Apply')}
      </ModalAction>
    </>
  );
  const contents = (
    <div className="cg-playlist-audio-body">
      {state === undefined ? (
        !linkDown && reading && <p role="status">{localizeUi('Reading Playlist gain…')}</p>
      ) : (
        <>
          <div className="cg-playlist-audio-status" aria-live="polite">
            <Tag>
              <bdi dir="ltr">{`${String(state.gainDb)} dB`}</bdi>
              {` · ${localizeUi(linkDown || !hasCurrent ? 'Last read' : application[state.application])}`}
            </Tag>
            <Tag>{localizeUi(usage[state.usage])}</Tag>
            {state.automaticMute === true && <Tag>{localizeUi('Automatic mute active')}</Tag>}
            {state.automaticMutePending === true && (
              <Tag>{localizeUi('Automatic Playlist mute is unconfirmed')}</Tag>
            )}
          </div>
          {manualMute !== undefined ? (
            <>
              <p>
                <label htmlFor={muteId} className="cg-playlist-audio-mute">
                  <Checkbox
                    id={muteId}
                    checked={canChangeMute ? (draftMuted ?? manualMute) : manualMute}
                    disabled={!canChangeMute || !canEdit}
                    onChange={(checked) =>
                      setDraftMuted(checked === manualMute ? undefined : checked)
                    }
                  />
                  {localizeUi('Mute Playlist output on air')}
                </label>
              </p>
              <p>
                {localizeUi(
                  state.layoutOnAir === true || state.muted === true
                    ? 'Playlist audio muted here returns when the last multi-plate layout stops or is cleared.'
                    : 'Take a multi-plate layout on air before muting Playlist audio.',
                )}
              </p>
              {state.restorePending === true && (
                <p role="status">{localizeUi('Waiting for Playout to restore Playlist audio.')}</p>
              )}
            </>
          ) : (
            <p>{localizeUi('This Playout does not report Playlist mute support.')}</p>
          )}
          <div className="cg-playlist-audio-gain">
            <label htmlFor={fieldId}>
              {localizeUi('Programme gain (dB)')}
              <NumericInput
                id={fieldId}
                className="cg-field cg-field--mono"
                value={draftValue}
                onValueChange={setDraft}
                allow="number"
                decimal
                dir="ltr"
                aria-describedby={rangeId}
                aria-invalid={draft !== undefined && !validGain}
                disabled={!canEdit}
              />
            </label>
            <Button
              variant="secondary"
              disabled={!canEdit}
              title={localizeUi('Unity gain')}
              onClick={() => setDraft('0')}
            >
              <bdi dir="ltr">0 dB</bdi>
            </Button>
            <small id={rangeId} className="cg-playlist-audio-range">
              {gainRange}
            </small>
          </div>
        </>
      )}
    </div>
  );
  if (onClose === undefined) {
    return (
      <section className="cg-playlist-audio-inline" aria-label={title}>
        <h3>{title}</h3>
        {failure !== undefined && <Notice noticeRole="refusal" text={failure} aria="alert" />}
        {contents}
        <div className="cg-playlist-audio-actions">{actions}</div>
      </section>
    );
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
          {actions}
        </>
      }
    >
      {contents}
    </Modal>
  );
}
