import { style } from '@vanilla-extract/css';
import { colors } from '../../theme.js';
import { checker } from '../inspector/ColorPopover.css.js';

export const timingMode = style({ width: '10rem' });

export const timeUnit = style({ width: '7rem' });

export const duration = style({
  marginTop: '0.25rem',
  color: colors.text,
  fontVariantNumeric: 'tabular-nums',
});

export const extend = style({
  display: 'flex',
  alignItems: 'center',
  gap: '0.375rem',
  fontSize: '0.8rem',
  cursor: 'pointer',
});

export const thumbnails = style({
  display: 'flex',
  flexWrap: 'wrap',
  gap: '0.65rem',
});

export const thumbnail = style({
  display: 'grid',
  gap: '0.25rem',
  width: 'min(10rem, calc(50% - 0.325rem))',
  minWidth: 0,
  margin: 0,
});

export const imageBox = style([
  checker,
  {
    display: 'grid',
    placeItems: 'center',
    aspectRatio: '16 / 9',
    overflow: 'hidden',
    borderRadius: '0.25rem',
    border: `1px solid ${colors.border}`,
  },
]);

export const image = style({
  display: 'block',
  width: '100%',
  height: '100%',
  objectFit: 'contain',
});

export const videoFrame = style([image, { imageOrientation: 'none' }]);

export const caption = style({
  display: 'grid',
  gap: '0.1rem',
  color: colors.textMuted,
  fontSize: '0.8rem',
  minWidth: 0,
});

export const filename = style({
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  color: colors.text,
});

export const unavailable = style({
  padding: '0.25rem',
  background: colors.panel,
  borderRadius: '0.25rem',
  color: colors.textMuted,
  fontSize: '0.75rem',
  textAlign: 'center',
});
