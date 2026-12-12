import { style } from '@vanilla-extract/css';
import { colors } from '../../theme.js';
import { checker } from '../inspector/ColorPopover.css.js';

export const body = style({ display: 'grid', gap: '1rem' });
export const actions = style({
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: '0.5rem',
});
export const meta = style({ color: colors.textMuted, fontSize: '0.8rem' });
export const comparison = style({
  display: 'grid',
  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
  gap: '0.75rem',
});
export const original = style({
  display: 'grid',
  width: '100%',
  height: '100%',
  placeItems: 'center',
  cursor: 'crosshair',
});
export const zoomedOriginal = style([
  original,
  { width: 'max-content', minWidth: '100%', height: 'max-content', placeItems: 'start center' },
]);
export const cropImage = style({
  position: 'relative',
  display: 'block',
  overflow: 'hidden',
});
export const sourceScroll = style({
  alignSelf: 'stretch',
  width: '100%',
  minWidth: 0,
  maxHeight: '40vh',
  overflow: 'auto',
  containerType: 'inline-size',
});
export const frame = style([
  checker,
  {
    display: 'grid',
    placeItems: 'center',
    minHeight: 128,
    overflow: 'hidden',
    borderRadius: '0.3rem',
    border: `1px solid ${colors.border}`,
  },
]);
export const canvas = style({ display: 'block', maxWidth: '100%', maxHeight: '40vh' });
export const originalCanvas = style({ display: 'block', width: '100%', height: 'auto' });
export const framePicker = style({
  display: 'grid',
  gridTemplateColumns: 'minmax(0, 1fr) 80px',
  gap: '0.5rem',
});
export const figure = style({ display: 'grid', gap: '0.25rem', margin: 0 });
export const fields = style({
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(min(150px, 100%), 1fr))',
  gap: '0.75rem',
  alignItems: 'start',
});
export const field = style({ display: 'grid', gap: '0.25rem', minWidth: 0 });
export const toggle = style({
  display: 'inline-flex',
  alignItems: 'center',
  gap: '0.35rem',
  color: colors.text,
  fontSize: '0.8rem',
});
