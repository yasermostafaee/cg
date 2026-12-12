import { style } from '@vanilla-extract/css';
import { colors } from '../../theme.js';
import { checker } from '../inspector/ColorPopover.css.js';
import { cropHandle, cropRect } from './VideoImportModal.css.js';

export const body = style({
  display: 'grid',
  gridTemplateColumns: 'minmax(0, 1fr)',
  gap: '0.75rem',
  '@media': {
    '(max-height: 48rem)': { gap: '0.4rem' },
  },
});
export const actions = style({
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: '0.5rem',
});
export const meta = style({ color: colors.textMuted, fontSize: '0.8rem' });
export const caption = style([
  meta,
  actions,
  { justifyContent: 'space-between', minHeight: '1.6rem' },
]);
export const comparison = style({
  display: 'grid',
  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
  alignItems: 'end',
  gap: '0.75rem',
});
export const original = style({
  display: 'grid',
  width: '100%',
  height: '100%',
  placeItems: 'center',
  cursor: 'default',
  selectors: { '&[data-sampling]': { cursor: 'crosshair' } },
});
export const zoomedOriginal = style([
  original,
  {
    width: 'max-content',
    minWidth: '100%',
    height: 'max-content',
    placeItems: 'start center',
  },
]);
export const cropImage = style({
  position: 'relative',
  display: 'block',
  overflow: 'hidden',
  touchAction: 'none',
});
export const areaRect = style([
  cropRect,
  {
    borderColor: colors.caution,
    boxShadow: '0 0 0 1px ' + colors.background,
  },
]);
export const areaOutline = style([areaRect, { borderStyle: 'dashed', pointerEvents: 'none' }]);
export const areaHandle = style([cropHandle, { background: colors.caution }]);
export const sourceScroll = style({
  width: '100%',
  height: '100%',
  overflow: 'auto',
  // The global track is transparent. Here it would expose the comparison
  // colour (or the checkerboard) through the rails and their intersection.
  scrollbarColor: `${colors.textMuted} ${colors.background}`,
  selectors: {
    '&::-webkit-scrollbar-track': { background: colors.background },
    '&::-webkit-scrollbar-corner': { background: colors.background },
  },
  containerType: 'size',
});
export const frame = style([
  checker,
  {
    display: 'grid',
    placeItems: 'center',
    gridTemplate: 'minmax(0, 1fr) / minmax(0, 1fr)',
    width: '100%',
    aspectRatio: '16 / 9',
    maxHeight: '40vh',
    minHeight: 128,
    overflow: 'hidden',
    borderRadius: '0.3rem',
    // Keep the entire 16:9 box available for content, including at fractional widths.
    boxShadow: `0 0 0 1px ${colors.border}`,
  },
]);
export const resultScroll = style([sourceScroll, { display: 'flex' }]);
export const canvas = style({
  display: 'block',
  flex: 'none',
  margin: 'auto',
  height: 'auto',
});
export const originalCanvas = style({
  display: 'block',
  width: '100%',
  height: 'auto',
});
export const framePicker = style({
  display: 'grid',
  gridTemplateColumns: 'minmax(0, 1fr) auto',
  gap: '0.75rem',
});
export const ratioChoice = style({ width: '6.5rem' });
export const zoomControls = style([
  actions,
  { flexWrap: 'nowrap', marginInlineStart: 'auto', gap: '0.3rem' },
]);
export const position = style([meta, { textAlign: 'center', fontVariantNumeric: 'tabular-nums' }]);
export const zoomLevel = style({
  minWidth: '2rem',
  textAlign: 'center',
  fontSize: '0.8rem',
});
export const colourSettings = style({
  display: 'grid',
  gridTemplateColumns: 'minmax(0, 1fr)',
  gap: '0.35rem',
});
export const paletteRow = style({
  display: 'grid',
  gridTemplateColumns: 'auto minmax(0, 1fr) auto',
  gap: '0.5rem',
  alignItems: 'center',
  '@media': {
    '(max-width: 40rem)': { gridTemplateColumns: 'auto minmax(0, 1fr)' },
  },
});
export const swatches = style({
  display: 'flex',
  alignItems: 'center',
  gap: '0.3rem',
  overflowX: 'auto',
  minHeight: '2.25rem',
  paddingInline: '0.25rem',
  scrollbarWidth: 'thin',
});
export const colourActions = style([
  actions,
  {
    '@media': { '(max-width: 40rem)': { gridColumn: '1 / -1' } },
  },
]);
export const colourDot = style({
  width: 14,
  height: 14,
  borderRadius: '0.2rem',
  boxShadow: 'inset 0 0 0 1px ' + colors.border,
});
export const scopeHint = style([actions, { justifyContent: 'flex-end', minHeight: '1.5rem' }]);
export const enclosed = style([meta, { color: colors.caution }]);
export const figure = style({
  display: 'grid',
  gridTemplateColumns: 'minmax(0, 1fr)',
  gap: '0.25rem',
  margin: 0,
});
export const fields = style({
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(min(150px, 100%), 1fr))',
  gap: '0.75rem',
  alignItems: 'start',
});
export const field = style({ display: 'grid', gap: '0.25rem', minWidth: 0 });
export const frameSelect = style([
  field,
  {
    '@media': { '(max-width: 32rem)': { gridColumn: '1 / -1' } },
  },
]);
export const cropFields = style({
  display: 'grid',
  gridTemplateColumns: 'repeat(4, minmax(0, 1fr)) auto',
  gridTemplateRows: 'auto auto',
  gridAutoFlow: 'column',
  gap: '0.25rem 0.75rem',
  alignItems: 'center',
  '@media': {
    '(max-width: 32rem)': { gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' },
  },
});
export const resetCrop = style({
  gridColumn: '5',
  gridRow: '2',
  '@media': {
    '(max-width: 32rem)': {
      gridColumn: '1 / -1',
      gridRow: '3',
      justifySelf: 'end',
    },
  },
});
export const toggle = style({
  display: 'inline-flex',
  alignItems: 'center',
  gap: '0.35rem',
  color: colors.text,
  fontSize: '0.8rem',
});
