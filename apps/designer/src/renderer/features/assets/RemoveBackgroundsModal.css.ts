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
export const figure = style({ display: 'grid', gap: '0.25rem', margin: 0 });
export const fields = style({
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(min(150px, 100%), 1fr))',
  gap: '0.75rem',
  alignItems: 'start',
});
export const field = style({ display: 'grid', gap: '0.25rem', minWidth: 0 });
