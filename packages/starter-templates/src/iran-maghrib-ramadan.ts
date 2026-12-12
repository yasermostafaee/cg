import type {
  ClockElement,
  Element,
  RepeaterCalendar,
  RepeaterElement,
  Scene,
} from '@cg/shared-schema';
import {
  calendarDeadlineForDate,
  MAGHRIB_DEADLINE_SOURCE_FIELD,
  withoutEditorBackdrop,
} from '@cg/shared-schema';
import {
  galleryScene,
  gradient,
  image,
  layer,
  reveal,
  shape,
  text,
  tf,
} from './gallery-helpers.js';
import { iranMaghribItems } from './iran-maghrib-data.js';

export const IRAN_MAGHRIB_STARTER_ID = 'iran-maghrib-ramadan';
export const IRAN_MAGHRIB_DUSK_ASSET = 'iran-maghrib-city-dusk';
export const IRAN_MAGHRIB_SUNSET_ASSET = 'iran-maghrib-city-sunset';
export const IRAN_MAGHRIB_DUSK_LABEL = 'کاشی نیلی';
export const IRAN_MAGHRIB_SUNSET_LABEL = 'کاشی سبز';
export const IRAN_MAGHRIB_CARD_BASE_ASSET = 'iran-maghrib-card-base';
export const IRAN_MAGHRIB_CARD_ACTIVE_ASSET = 'iran-maghrib-card-active';

const TITLE = 'اذان مغرب';
const SEASON = 'ماه مبارک رمضان';
const FONT = 'asset-iran-maghrib-vazir';
const ROW = 'comp-iran-maghrib-city';
const ON_AIR = 'comp-iran-maghrib-onair';
const FIRST_DATE = '2027-02-08';
const SLOT_COUNT = 6;
const CARD_WIDTH = 218;
const CARD_HEIGHT = 122;
const CARD_GAP = 10;
const CARD_STRIP_WIDTH = SLOT_COUNT * CARD_WIDTH + (SLOT_COUNT - 1) * CARD_GAP;
const MASTHEAD_X = 1372;
const MASTHEAD_WIDTH = 340;
const STRIP_HEIGHT = 164;

const INK = '#FFF7E8';
const DUSK_TIME = '#FAE1AB';
const SUNSET_TIME = '#FFF3D1';
const CHAMPAGNE = '#E7CA90';
const CITY_BLINK_MS = 3_000;
const CITY_BLINK_COLOUR = '#FFBE43';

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
    steps: [
      {
        atMs: 0,
        name: 'رسیدن وقت اذان مغرب',
        transition: { kind: 'fade', ms: 280 },
        changes: [
          {
            elementId: 'maghrib-city-artwork',
            property: 'image',
            value: { source: 'project', assetId: IRAN_MAGHRIB_CARD_ACTIVE_ASSET },
          },
          { elementId: 'maghrib-city-time', property: 'textColor', value: SUNSET_TIME },
          {
            elementId: 'maghrib-city-name',
            property: 'blink',
            value: true,
            durationMs: CITY_BLINK_MS,
            periodMs: 1_000,
            color: { property: 'textColor', value: CITY_BLINK_COLOUR },
          },
          {
            elementId: 'maghrib-city-time',
            property: 'blink',
            value: true,
            durationMs: CITY_BLINK_MS,
            periodMs: 1_000,
            color: { property: 'textColor', value: CITY_BLINK_COLOUR },
          },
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
      image(
        'maghrib-city-artwork',
        'زمینهٔ کارت شهر',
        IRAN_MAGHRIB_CARD_BASE_ASSET,
        tf(0, 0, CARD_WIDTH, CARD_HEIGHT),
        0,
        'contain',
      ),
      text('maghrib-city-name', 'نام شهر', 'تهران', tf(24, 28, 170, 39), FONT, 25, 700, INK, 2, {
        align: 'center',
        maxLines: 1,
      }),
      text(
        'maghrib-city-time',
        'ساعت اذان مغرب',
        '۱۷:۵۸',
        tf(24, 53, 170, 52),
        FONT,
        42,
        800,
        DUSK_TIME,
        2,
        {
          align: 'center',
          direction: 'ltr',
          maxLines: 1,
        },
      ),
      clock,
    ]),
  ],
  fields: [
    { id: 'city', label: 'شهر', required: true, type: 'text', default: 'تهران', direction: 'rtl' },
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
    { fieldId: 'maghrib', target: { kind: 'text', elementId: 'maghrib-city-time' } },
    { fieldId: 'targetTime', target: { kind: 'clock-target', elementId: 'maghrib-trigger' } },
  ],
};

const maghribCalendar: RepeaterCalendar = {
  firstDate: FIRST_DATE,
  dayCount: 30,
  utcOffsetMinutes: 210,
  timesFieldId: 'maghribMinutes',
  displayFieldId: 'maghrib',
  rowKeyFieldId: 'city',
  explicitDeadlines: true,
  deadlineSourceFieldId: MAGHRIB_DEADLINE_SOURCE_FIELD,
};

const cities: RepeaterElement = {
  id: 'maghrib-cities',
  name: 'مراکز استان‌ها به‌ترتیب اذان',
  type: 'repeater',
  compositionId: ROW,
  transform: tf(0, 24, CARD_STRIP_WIDTH, CARD_HEIGHT),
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
  itemExitTransitionMs: 500,
  itemStaggerMs: 45,
  schedule: {
    targetFieldId: 'targetTime',
    visibleCount: SLOT_COUNT,
    lingerMs: 30_000,
    calendar: maghribCalendar,
  },
  items: iranMaghribItems.map((item) => {
    const deadline = calendarDeadlineForDate(item, maghribCalendar, FIRST_DATE);
    return deadline === undefined
      ? item
      : { ...item, targetTime: deadline, [MAGHRIB_DEADLINE_SOURCE_FIELD]: deadline };
  }),
};

const children: Element[] = [
  shape(
    'maghrib-repeater-backdrop',
    'زمینهٔ نوار شهرها',
    tf(0, 69, CARD_STRIP_WIDTH, 76),
    gradient(180, '#173047C7', '#081422EF'),
    0,
    {
      radius: 15,
      stroke: { color: '#A99D784D', width: 1 },
    },
  ),
  shape(
    'maghrib-repeater-inlay',
    'حاشیهٔ نوار شهرها',
    tf(18, 138, CARD_STRIP_WIDTH - 36, 1),
    gradient(90, '#C7A66C20', '#DFC69B60'),
    1,
  ),
  image(
    'maghrib-title-artwork',
    'طرح سربرگ رمضان',
    IRAN_MAGHRIB_DUSK_ASSET,
    tf(MASTHEAD_X, 0, MASTHEAD_WIDTH, STRIP_HEIGHT),
    0,
    'contain',
  ),
  text(
    'maghrib-season',
    'ماه رمضان',
    SEASON,
    tf(MASTHEAD_X + 55, 53, 230, 27),
    FONT,
    19,
    700,
    CHAMPAGNE,
    3,
    { align: 'center', maxLines: 1 },
  ),
  text(
    'maghrib-title',
    'عنوان نوار',
    TITLE,
    tf(MASTHEAD_X + 55, 76, 230, 54),
    FONT,
    43,
    800,
    INK,
    3,
    {
      align: 'center',
      maxLines: 1,
    },
  ),
];

const gallery = galleryScene({
  id: IRAN_MAGHRIB_STARTER_ID,
  name: 'اذان مغرب مراکز استان‌ها',
  description:
    'دموی ۳۱ مرکز استان با زمان‌های آزمایشی. تبریز و ارومیه یک دقیقه بعد هم‌زمان می‌رسند. جدول رمضان هم در دسترس است.',
  templateType: 'lower-third',
  fontFamily: FONT,
  onAirId: ON_AIR,
  onAirName: 'نوار اذان مغرب',
  onAirSize: { width: MASTHEAD_X + MASTHEAD_WIDTH, height: STRIP_HEIGHT },
  onAirPosition: { x: 104, y: 819 },
  lifecycle: { outPoint: 60 },
  children: [
    ...children.map((element) => ({
      ...element,
      animation: reveal(0, element.transform.position.y),
    })),
    cities,
  ],
  fields: [
    {
      id: 'title',
      label: 'عنوان',
      required: true,
      type: 'text',
      default: TITLE,
      direction: 'rtl',
    },
    {
      id: 'season',
      label: 'ماه',
      required: true,
      type: 'text',
      default: SEASON,
      direction: 'rtl',
    },
    {
      id: 'masthead',
      label: 'طرح سربرگ رمضان',
      required: true,
      type: 'image',
      defaultAssetId: IRAN_MAGHRIB_DUSK_ASSET,
      inputMode: 'choices',
      accept: ['png'],
      assetOptions: [
        { assetId: IRAN_MAGHRIB_DUSK_ASSET, label: IRAN_MAGHRIB_DUSK_LABEL, source: 'project' },
        { assetId: IRAN_MAGHRIB_SUNSET_ASSET, label: IRAN_MAGHRIB_SUNSET_LABEL, source: 'project' },
      ],
    },
  ],
  bindings: [
    { fieldId: 'title', target: { kind: 'text', elementId: 'maghrib-title' } },
    { fieldId: 'season', target: { kind: 'text', elementId: 'maghrib-season' } },
    { fieldId: 'masthead', target: { kind: 'image', elementId: 'maghrib-title-artwork' } },
  ],
  extraCompositions: [card],
});

export const iranMaghribRamadanScene = withoutEditorBackdrop({
  ...gallery,
  compositions: gallery.compositions?.map((composition) =>
    composition.id === ON_AIR
      ? { ...composition, fields: gallery.fields, bindings: gallery.bindings }
      : composition,
  ),
});
