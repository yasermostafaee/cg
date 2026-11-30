import { useEffect, useState } from 'react';
import { liveSourceCarrierState, templateFocusTarget, type TemplateInfo } from '@cg/shared-ipc';
import {
  controlLiveLayoutLegacyOverlayFocus,
  type PlaylistMutePolicy,
  type PlaylistMuteTarget,
  type StackItemState,
} from '@cg/shared-schema';
import { useCanOperate } from '../../hooks/useCanOperate.js';
import { useLink } from '../../hooks/useLink.js';
import { useFeedbackText, useLanguages, useUiText } from '../../i18n/locale.js';
import { Checkbox } from '../../ui/Checkbox.js';
import { plateDisplayName } from '../../ui/operatorNaming.js';
import { lookOptionsOf } from './LookPicker.js';
import './playlist-mute-policy.css';

export function PlaylistMutePolicySection({
  item,
  template,
}: {
  item: StackItemState;
  template: TemplateInfo;
}): JSX.Element | null {
  const canOperate = useCanOperate();
  const link = useLink();
  const language = useLanguages();
  const ui = useUiText();
  const feedback = useFeedbackText();
  const [saveState, setSaveState] = useState<'pending' | 'saved' | 'refused'>();
  const [acknowledged, setAcknowledged] = useState<{
    itemId: string;
    before: string | undefined;
    policy: PlaylistMutePolicy | undefined;
  }>();
  const published = JSON.stringify(item.playlistMutePolicy);
  const awaitingPublication =
    acknowledged !== undefined &&
    acknowledged.itemId === item.itemId &&
    published === acknowledged.before;
  const policy = awaitingPublication ? acknowledged.policy : item.playlistMutePolicy;
  useEffect(() => {
    if (!awaitingPublication) setAcknowledged(undefined);
  }, [acknowledged, awaitingPublication]);
  const layout = template.controlLiveLayout;
  const live = template.liveSources;
  if (
    liveSourceCarrierState(template) !== 'declared' ||
    live === undefined ||
    live.sources.length <= 1
  )
    return null;
  const looks = live.looks ?? [];
  const presets = (lookOptionsOf(live, layout) ?? []).filter(
    ({ id }) => controlLiveLayoutLegacyOverlayFocus(layout, id) === undefined,
  );
  const focusIds = [
    ...new Set(
      looks.flatMap(({ id }) => {
        if (controlLiveLayoutLegacyOverlayFocus(layout, id) !== undefined) return [];
        const focus = templateFocusTarget(live, layout, id);
        return focus === undefined ? [] : [focus.frameId];
      }),
    ),
  ];

  if (presets.length === 0 && focusIds.length === 0) return null;

  const canEdit = canOperate && link === 'live' && saveState !== 'pending';
  const targets = [
    {
      kind: 'preset',
      title: 'Mute on these presets',
      options: presets,
      enabled: policy?.presetIds,
    },
    {
      kind: 'focus',
      title: 'Mute when focusing these plates',
      options: focusIds.map((id) => ({
        id,
        label: plateDisplayName(id, live.sources, layout),
      })),
      enabled: policy?.focusFrameIds,
    },
  ] as const;

  async function change(target: PlaylistMuteTarget, muted: boolean): Promise<void> {
    setSaveState('pending');
    try {
      const result = await window.cg.playlistGain.setLayoutMutePolicy({
        itemId: item.itemId,
        target,
        muted,
      });
      if (!result.ok) {
        setSaveState('refused');
        return;
      }
      setAcknowledged({
        itemId: result.item.itemId,
        before: published,
        policy: result.item.playlistMutePolicy,
      });
      setSaveState('saved');
    } catch {
      setSaveState('refused');
    }
  }

  return (
    <details className="cg-playlist-mute-policy">
      <summary>{ui('Automatic Playlist mute')}</summary>
      <p>
        {ui(
          'While focused, the plate’s setting takes effect. Return restores the preset’s setting.',
        )}
      </p>
      {targets.map(({ kind, title, options, enabled }) =>
        options.length === 0 ? null : (
          <fieldset key={kind}>
            <legend>{ui(title)}</legend>
            {options.map(({ id, label }) => (
              <label key={id}>
                <Checkbox
                  checked={enabled?.includes(id) ?? false}
                  disabled={!canEdit}
                  onChange={(muted) => void change({ kind, id }, muted)}
                />
                <bdi>{label || id}</bdi>
              </label>
            ))}
          </fieldset>
        ),
      )}
      {saveState === 'pending' && <p role="status">{ui('Saving…')}</p>}
      {saveState === 'saved' && (
        <p role="status" dir={language.feedback === 'en' ? 'ltr' : 'rtl'}>
          {feedback('Automatic Playlist mute setting saved.')}
        </p>
      )}
      {saveState === 'refused' && (
        <p role="alert" dir={language.feedback === 'en' ? 'ltr' : 'rtl'}>
          {feedback('The automatic Playlist mute setting could not be saved.')}
        </p>
      )}
    </details>
  );
}
