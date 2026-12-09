import type { ClockElement, Element, RepeaterElement, Scene } from '@cg/shared-schema';
import {
  galleryScene,
  gradient,
  layer,
  reveal,
  shape,
  solid,
  text,
  tf,
} from './gallery-helpers.js';
import { iranMaghribItems } from './iran-maghrib-data.js';

export const IRAN_MAGHRIB_STARTER_ID = 'iran-maghrib-ramadan';

const TITLE = 'اذان مغرب';
const SEASON = 'رمضان ۱۴۴۸';
const FONT = 'asset-iran-maghrib-vazir';
const ROW = 'comp-iran-maghrib-city';
const FIRST_DATE = '2027-02-08';
const SLOT_COUNT = 6;
const CARD_WIDTH = 218;
const CARD_HEIGHT = 100;
const CARD_GAP = 10;
const CARD_STRIP_WIDTH = SLOT_COUNT * CARD_WIDTH + (SLOT_COUNT - 1) * CARD_GAP;

const INK = '#F9F5EC';
const MUTED = '#B8BDD2';
const CHAMPAGNE = '#E3C895';
const CARD_FILL = '#1C263E';
const ACTIVE_FILL = '#09635E';

// Each city has its own invisible trigger. The visible time is ordinary
// text supplied by the dated Repeater, and does not tick on air.
const clock: ClockElement = {
  id: 'maghrib-trigger',
  name: 'محرک رسیدن اذان',
  type: 'clock',
  transform: tf(0, 0, CARD_WIDTH, CARD_HEIGHT),
  opacity: 1,
  visible: false,
  locked: false,
  zIndex: 5,
  font: {
    family: FONT,
    weight: 600,
    style: 'normal',
    size: 20,
    lineHeight: 1.15,
    letterSpacing: 0,
  },
  color: INK,
  align: 'center',
  verticalAlign: 'middle',
  mode: 'countdown',
  format: 'HH:mm:ss',
  digits: 'persian',
  target: { kind: 'datetime', iso: `${FIRST_DATE}T18:00:00+03:30` },
  drivesHold: false,
  afterZero: 'hide-digits',
  steps: {
    before: {
      name: 'قبل از اذان',
      changes: [
        { elementId: 'maghrib-city-panel', property: 'fill', value: CARD_FILL },
        { elementId: 'maghrib-city-marker', property: 'visible', value: false },
      ],
    },
    steps: [
      {
        atMs: 0,
        name: 'رسیدن وقت اذان مغرب',
        transition: { kind: 'fade', ms: 280 },
        changes: [
          { elementId: 'maghrib-city-panel', property: 'fill', value: ACTIVE_FILL },
          { elementId: 'maghrib-city-marker', property: 'visible', value: true },
        ],
      },
    ],
  },
};

const card: NonNullable<Scene['compositions']>[number] = {
  id: ROW,
  name: 'کارت شهر',
  resolution: { width: CARD_WIDTH, height: CARD_HEIGHT },
  frameRange: { in: 0, out: 140 },
  playout: { mode: 'static' },
  editorBackdrop: 'transparent',
  layers: [
    layer('layer-iran-maghrib-city', 'کارت', [
      shape(
        'maghrib-city-panel',
        'زمینهٔ کارت',
        tf(0, 0, CARD_WIDTH, CARD_HEIGHT),
        solid(CARD_FILL),
        0,
        {
          radius: 11,
          stroke: { color: '#ABB7DF30', width: 1 },
        },
      ),
      shape(
        'maghrib-city-glass',
        'نور سطح کارت',
        tf(1, 1, CARD_WIDTH - 2, CARD_HEIGHT - 2),
        gradient(110, '#B3C4F219', '#030B1C30'),
        1,
        { radius: 10 },
      ),
      {
        ...shape('maghrib-city-marker', 'نشان وقت اذان', tf(206, 12, 3, 76), solid(CHAMPAGNE), 2, {
          radius: 1.5,
        }),
        visible: false,
      },
      text('maghrib-city-name', 'نام شهر', 'تهران', tf(15, 7, 188, 27), FONT, 24, 700, INK, 3, {
        align: 'center',
        maxLines: 1,
      }),
      text(
        'maghrib-city-time',
        'ساعت اذان مغرب',
        '۱۷:۵۸',
        tf(15, 31, 188, 49),
        FONT,
        38,
        800,
        '#F9E6C1',
        3,
        {
          align: 'center',
          direction: 'ltr',
          maxLines: 1,
        },
      ),
      text('maghrib-city-province', 'استان', '', tf(15, 78, 188, 16), FONT, 12, 500, MUTED, 3, {
        align: 'center',
        maxLines: 1,
      }),
      clock,
    ]),
  ],
  fields: [
    { id: 'city', label: 'شهر', required: true, type: 'text', default: 'تهران', direction: 'rtl' },
    {
      id: 'province',
      label: 'استان',
      required: false,
      type: 'text',
      default: '',
      direction: 'rtl',
    },
    {
      id: 'maghrib',
      label: 'ساعت اذان',
      required: false,
      type: 'text',
      default: '۱۷:۵۸',
      direction: 'ltr',
      digits: 'persian',
    },
    {
      id: 'targetTime',
      label: 'موعد اذان',
      required: false,
      type: 'text',
      default: '',
      direction: 'ltr',
    },
  ],
  bindings: [
    { fieldId: 'city', target: { kind: 'text', elementId: 'maghrib-city-name' } },
    { fieldId: 'province', target: { kind: 'text', elementId: 'maghrib-city-province' } },
    { fieldId: 'maghrib', target: { kind: 'text', elementId: 'maghrib-city-time' } },
    { fieldId: 'targetTime', target: { kind: 'clock-target', elementId: 'maghrib-trigger' } },
  ],
};

const cities: RepeaterElement = {
  id: 'maghrib-cities',
  name: 'مراکز استان‌ها به‌ترتیب اذان',
  type: 'repeater',
  compositionId: ROW,
  transform: tf(16, 18, CARD_STRIP_WIDTH, CARD_HEIGHT),
  opacity: 1,
  visible: true,
  locked: false,
  zIndex: 4,
  direction: 'row',
  flow: 'rtl',
  gap: CARD_GAP,
  itemEntrance: 'fade-left',
  itemExit: 'fade-left',
  itemExitOrder: 'reverse',
  itemTransitionMs: 300,
  itemExitTransitionMs: 180,
  itemStaggerMs: 45,
  schedule: {
    targetFieldId: 'targetTime',
    visibleCount: SLOT_COUNT,
    lingerMs: 30_000,
    calendar: {
      firstDate: FIRST_DATE,
      dayCount: 30,
      utcOffsetMinutes: 210,
      timesFieldId: 'maghribMinutes',
      displayFieldId: 'maghrib',
    },
  },
  items: iranMaghribItems,
};

const children: Element[] = [
  shape(
    'maghrib-backplate',
    'زمینهٔ نوار',
    tf(0, 4, 1712, 128),
    gradient(118, '#102139F5', '#14162CF7'),
    0,
    {
      radius: 18,
      stroke: { color: '#A8B9EF38', width: 1 },
      shadow: { offsetX: 0, offsetY: 10, blur: 30, color: '#02081382' },
    },
  ),
  shape(
    'maghrib-surface',
    'نور روی نوار',
    tf(1, 5, 1710, 126),
    gradient(134, '#AABEFF1A', '#8A9BFF02'),
    1,
    { radius: 17 },
  ),
  shape(
    'maghrib-title-panel',
    'پنل عنوان',
    tf(1390, 18, 306, 100),
    gradient(155, '#3C3A5DF5', '#232443FC'),
    2,
    { radius: 12, stroke: { color: '#C4B5DB37', width: 1 } },
  ),
  shape(
    'maghrib-title-rule',
    'خط تأکید عنوان',
    tf(1556, 18, 122, 2),
    gradient(90, '#E3C89500', CHAMPAGNE),
    3,
    { radius: 1 },
  ),
  text('maghrib-season', 'ماه رمضان', SEASON, tf(1410, 28, 265, 26), FONT, 17, 700, CHAMPAGNE, 3, {
    align: 'start',
  }),
  text('maghrib-title', 'عنوان نوار', TITLE, tf(1410, 53, 265, 54), FONT, 43, 800, INK, 3, {
    align: 'start',
    maxLines: 1,
  }),
];

export const iranMaghribRamadanScene = galleryScene({
  id: IRAN_MAGHRIB_STARTER_ID,
  name: 'اذان مغرب مراکز استان‌ها',
  description:
    'ساعت اذان مغرب ۳۱ مرکز استان در رمضان ۱۴۴۸، با ورود شهرهای بعدی پس از پایان مهلت نمایش.',
  templateType: 'lower-third',
  fontFamily: FONT,
  onAirId: 'comp-iran-maghrib-onair',
  onAirName: 'نوار اذان مغرب',
  onAirSize: { width: 1712, height: 136 },
  onAirPosition: { x: 104, y: 826 },
  lifecycle: { outPoint: 60 },
  children: [
    ...children.map((element) => ({
      ...element,
      animation: reveal(0, element.transform.position.y),
    })),
    cities,
  ],
  fields: [
    { id: 'title', label: 'عنوان', required: true, type: 'text', default: TITLE, direction: 'rtl' },
    { id: 'season', label: 'ماه', required: true, type: 'text', default: SEASON, direction: 'rtl' },
  ],
  bindings: [
    { fieldId: 'title', target: { kind: 'text', elementId: 'maghrib-title' } },
    { fieldId: 'season', target: { kind: 'text', elementId: 'maghrib-season' } },
  ],
  extraCompositions: [card],
});
