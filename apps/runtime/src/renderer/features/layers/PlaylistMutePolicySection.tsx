import { useState } from 'react';
import { templateFocusTarget, type TemplateInfo } from '@cg/shared-ipc';
import {
  controlLiveLayoutLegacyOverlayFocus,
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
  const [pending, setPending] = useState(false);
  const [refused, setRefused] = useState(false);
  const layout = template.controlLiveLayout;
  const live = template.liveSources;
  if (live === undefined || live.sources.length <= 1) return null;
  const looks = live.looks ?? [];
  const presets = lookOptionsOf(live, layout) ?? [];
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

  const canEdit = canOperate && link === 'live' && !pending;
  const targets = [
    {
      kind: 'preset',
      title: 'Mute on these presets',
      options: presets,
      enabled: item.playlistMutePolicy?.presetIds,
    },
    {
      kind: 'focus',
      title: 'Mute when focusing these plates',
      options: focusIds.map((id) => ({
        id,
        label: plateDisplayName(id, live.sources, layout),
      })),
      enabled: item.playlistMutePolicy?.focusFrameIds,
    },
  ] as const;

  async function change(target: PlaylistMuteTarget, muted: boolean): Promise<void> {
    setPending(true);
    setRefused(false);
    try {
      const result = await window.cg.playlistGain.setLayoutMutePolicy({
        itemId: item.itemId,
        target,
        muted,
      });
      setRefused(!result.ok);
    } catch {
      setRefused(true);
    } finally {
      setPending(false);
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
      {refused && (
        <p role="alert" dir={language.feedback === 'en' ? 'ltr' : 'rtl'}>
          {feedback('The automatic Playlist mute setting could not be saved.')}
        </p>
      )}
    </details>
  );
}
