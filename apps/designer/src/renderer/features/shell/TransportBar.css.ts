import { style } from '@vanilla-extract/css';
import { colors } from '../../theme.js';

export const bar = style({
  containerType: 'inline-size',
  display: 'grid',
  gridTemplateColumns: '1fr auto 1fr',
  alignItems: 'center',
  gap: '0.45rem',
  padding: '0.3rem 0.75rem',
  background: colors.panel,
  border: `1px solid ${colors.border}`,
  borderRadius: '0.22rem',
  fontSize: '0.74rem',
  flexShrink: 0,
});

export const group = style({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '0.3rem',
  gridColumn: 2,
  '@container': {
    '(max-width: 450px)': {
      gridRow: 2,
      gridColumn: '1 / -1',
      flexWrap: 'wrap',
    },
  },
});

export const groupDivider = style({
  width: '1px',
  height: '14px',
  background: colors.border,
  margin: '0 0.25rem',
});

export const button = style({
  background: 'transparent',
  color: colors.text,
  border: `1px solid ${colors.border}`,
  borderRadius: '0.18rem',
  fontSize: '0.78rem',
  padding: '0.2rem 0.5rem',
  cursor: 'pointer',
  lineHeight: 1,
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '0.32rem',
});

// Hover and selected use a brighter background instead of a border accent.
export const buttonHover = style({
  background: 'rgba(255, 255, 255, 0.10)',
});

export const buttonActive = style({
  background: 'rgb(223 157 78 / 18%)',
  color: '#ff9f5d',
});

export const frameReadout = style({
  display: 'inline-flex',
  flexWrap: 'wrap',
  justifyContent: 'flex-end',
  alignItems: 'baseline',
  columnGap: '0.35rem',
  color: colors.textMuted,
  fontSize: '0.72rem',
  fontVariantNumeric: 'tabular-nums',
  justifySelf: 'end',
  gridColumn: 3,
});

export const frameValue = style({ whiteSpace: 'nowrap' });

export const elapsedReadout = style({
  display: 'inline-flex',
  flexWrap: 'wrap',
  alignItems: 'baseline',
  columnGap: '0.35rem',
  gridColumn: 1,
  justifySelf: 'start',
  color: colors.textMuted,
  fontSize: '0.72rem',
  fontVariantNumeric: 'tabular-nums',
});

export const icon = style({ display: 'block' });
