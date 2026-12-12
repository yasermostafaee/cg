import { useState } from 'react';
import type { ClockElement } from '@cg/shared-schema';
import { SelectField, TextField } from './controls.js';
import * as dds from './DynamicDataSection.css.js';

const formats = {
  'hours minutes seconds': 'HH:mm:ss',
  'hours and minutes': 'HH:mm',
  'minutes and seconds': 'mm:ss',
  'total minutes': 'm',
  'total seconds': 'ss',
  '12 hour minutes': 'hh:mm a',
  '12 hour seconds': 'hh:mm:ss a',
} as const;
type Preset = keyof typeof formats;
const wall: Preset[] = [
  'hours minutes seconds',
  'hours and minutes',
  '12 hour minutes',
  '12 hour seconds',
];
const counts: Preset[] = [
  'hours minutes seconds',
  'hours and minutes',
  'minutes and seconds',
  'total minutes',
  'total seconds',
];
const delimiters = [':', '.', '-', '/', ' '] as const;

export function ClockFormatFields({
  mode,
  format,
  onCommit,
}: Pick<ClockElement, 'mode' | 'format'> & { onCommit: (format: string) => void }): JSX.Element {
  // Save only the existing format string. Choosing Custom keeps that exact
  // string editable, even when it also matches one of the presets.
  const [manual, setManual] = useState(false);
  const choices = mode === 'wall' ? wall : counts;
  const preset = choices.find((name) =>
    delimiters.some((delimiter) => formats[name].replaceAll(':', delimiter) === format),
  );
  const delimiter =
    delimiters.find((d) => preset && formats[preset].replaceAll(':', d) === format) ?? ':';
  const custom = manual || !preset;
  return (
    <>
      <SelectField<Preset | 'custom'>
        label={mode === 'countdown' ? 'countdown display' : 'format preset'}
        value={custom ? 'custom' : preset}
        options={[...choices, 'custom']}
        labels={[
          ...choices.map((name) => {
            if (name === 'total minutes') return 'm · Total minutes';
            if (name === 'total seconds') return 'ss · Total seconds';
            return formats[name].replaceAll(':', delimiter);
          }),
          'Custom',
        ]}
        onCommit={(choice) => {
          setManual(choice === 'custom');
          if (choice !== 'custom') onCommit(formats[choice].replaceAll(':', delimiter));
        }}
      />
      {custom ? (
        <>
          <TextField
            label="format"
            value={format}
            resetKey={mode}
            onCommit={(next) => {
              if (next !== '') onCommit(next);
            }}
          />
          <p className={dds.hint}>
            {mode === 'wall'
              ? 'Use HH, H, hh, h, mm, m, ss, s, A or a. Other characters appear as typed.'
              : 'Use HH, H, mm, m, ss or s. For a 90-minute count, mm:ss shows 90:00.'}
          </p>
        </>
      ) : formats[preset].includes(':') ? (
        <SelectField
          label="delimiter"
          value={delimiter}
          options={delimiters}
          labels={['Colon ( : )', 'Dot ( . )', 'Dash ( - )', 'Slash ( / )', 'Space']}
          onCommit={(next) => onCommit(formats[preset].replaceAll(':', next))}
        />
      ) : null}
    </>
  );
}
