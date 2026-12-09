import { withoutEditorBackdrop, type Element } from '@cg/shared-schema';
import { galleryScene, image, reveal, text, tf } from './gallery-helpers.js';

const FAM = 'asset-countdown-steps-vazir';
export const COUNTDOWN_AZAN_ARTWORK = 'countdown-azan-artwork';
export const COUNTDOWN_AZAN_REACHED = 'countdown-azan-reached';

const TITLE = 'تا اذان مغرب به افق تهران';
const ANNOUNCEMENT = 'اذان مغرب به افق تهران';
// A teaching deadline, not a calculated prayer time. The normal bound date/time field owns it.
const DEMO_TARGET = new Date(Date.now() + 7 * 60_000).toISOString();
const BOARD = { width: 1488, height: 248 };
const LINE_Y = 162;
const LINE_HEIGHT = 76;
const TIMER = { x: 213, width: 246, size: 37 };
const HEADLINE = { x: 554, width: 349, size: 30 };
const INK = '#FFF7E9';
const GOLD = '#EDCF96';
const TIMER_INK = '#FFFFFF';
const TIME_STAGES = [
  { minutes: 60, name: 'شصت دقیقه تا اذان', color: '#8DE7DE' },
  { minutes: 30, name: 'سی دقیقه تا اذان', color: '#AED0FF' },
  { minutes: 10, name: 'ده دقیقه تا اذان', color: '#FFE7AD' },
  { minutes: 5, name: 'پنج دقیقه تا اذان', color: '#FFBD80' },
  { minutes: 1, name: 'یک دقیقه تا اذان', color: '#FFABAC' },
] as const;

const line = (x: number, width: number) => tf(x, LINE_Y, width, LINE_HEIGHT);

const children: Element[] = [
  image(
    'countdown-bg',
    'تصویر پس‌زمینهٔ اذان',
    COUNTDOWN_AZAN_ARTWORK,
    tf(0, 0, BOARD.width, BOARD.height),
    0,
    'contain',
  ),
  text(
    'countdown-badge-label',
    'برچسب اوقات شرعی',
    'اوقات شرعی',
    line(914.5, 117),
    FAM,
    21,
    700,
    GOLD,
    1,
    { align: 'end', maxLines: 1 },
  ),
  text(
    'countdown-title',
    'عنوان',
    TITLE,
    line(HEADLINE.x, HEADLINE.width),
    FAM,
    HEADLINE.size,
    800,
    INK,
    1,
    {
      maxLines: 1,
    },
  ),
  text(
    'countdown-normal',
    'برچسب شمارش',
    'زمان باقی‌مانده',
    line(443, 126),
    FAM,
    21,
    700,
    GOLD,
    1,
    {
      align: 'end',
      maxLines: 1,
    },
  ),
  {
    id: 'countdown-clock',
    name: 'شمارش معکوس',
    type: 'clock',
    transform: line(TIMER.x, TIMER.width),
    opacity: 1,
    visible: true,
    locked: false,
    zIndex: 1,
    font: {
      family: FAM,
      weight: 800,
      style: 'normal',
      size: TIMER.size,
      lineHeight: 1.05,
      letterSpacing: 0.02,
    },
    color: INK,
    align: 'center',
    verticalAlign: 'middle',
    mode: 'countdown',
    format: 'HH:mm:ss',
    digits: 'persian',
    target: { kind: 'datetime', iso: DEMO_TARGET },
    drivesHold: false,
    afterZero: 'hide-digits',
    steps: {
      before: {
        name: 'بیش از یک ساعت',
        transition: { kind: 'fade', ms: 300 },
        changes: [{ elementId: 'countdown-clock', property: 'textColor', value: TIMER_INK }],
      },
      steps: [
        ...TIME_STAGES.map(({ minutes, name, color }) => ({
          name,
          atMs: minutes * 60_000,
          transition: { kind: 'fade', ms: 350 },
          changes: [{ elementId: 'countdown-clock', property: 'textColor', value: color }],
        })),
        {
          name: 'اذان مغرب',
          atMs: 0,
          transition: { kind: 'fade', ms: 400 },
          changes: [
            {
              elementId: 'countdown-bg',
              property: 'image',
              value: { source: 'project', assetId: COUNTDOWN_AZAN_REACHED },
            },
            { elementId: 'countdown-clock', property: 'visible', value: false },
            { elementId: 'countdown-title', property: 'visible', value: false },
            { elementId: 'countdown-normal', property: 'visible', value: false },
            { elementId: 'countdown-zero', property: 'visible', value: true },
            { elementId: 'countdown-zero-status', property: 'visible', value: true },
          ],
        },
      ],
    },
  } as Element,
  {
    ...text(
      'countdown-zero',
      'اعلان اذان',
      ANNOUNCEMENT,
      line(HEADLINE.x, HEADLINE.width),
      FAM,
      HEADLINE.size,
      800,
      INK,
      1,
      {
        maxLines: 1,
      },
    ),
    visible: false,
  } as Element,
  {
    ...text(
      'countdown-zero-status',
      'وضعیت اذان',
      'هم‌اکنون',
      line(TIMER.x, TIMER.width),
      FAM,
      TIMER.size,
      800,
      '#FFF1CC',
      1,
      { align: 'center', maxLines: 1 },
    ),
    visible: false,
  } as Element,
];

export const countdownStepsScene = withoutEditorBackdrop(
  galleryScene({
    id: 'countdown-steps',
    name: 'شمارش معکوس اذان',
    description:
      'زیرنویس اذان مغرب با زمان هدف نمونه و قابل ویرایش؛ در صفر، شمارش جای خود را به اعلان اذان می‌دهد و تا توقف دستی می‌ماند. زمان نمونه، ساعت شرعی محاسبه‌شده نیست.',
    templateType: 'lower-third',
    lifecycle: { outPoint: 100 },
    fontFamily: FAM,
    onAirId: 'comp-countdown-steps-onair',
    onAirName: 'اذان مغرب',
    onAirSize: BOARD,
    onAirPosition: { x: 216, y: 730 },
    children: children.map((element) => ({
      ...element,
      animation: reveal(0, element.transform.position.y),
    })),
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
        id: 'eventTime',
        label: 'زمان اذان',
        required: true,
        type: 'text',
        default: DEMO_TARGET,
        direction: 'ltr',
        digits: 'latin',
      },
      {
        id: 'announcement',
        label: 'اعلان اذان',
        required: true,
        type: 'text',
        default: ANNOUNCEMENT,
        direction: 'rtl',
      },
    ],
    bindings: [
      { fieldId: 'title', target: { kind: 'text', elementId: 'countdown-title' } },
      { fieldId: 'eventTime', target: { kind: 'clock-target', elementId: 'countdown-clock' } },
      { fieldId: 'announcement', target: { kind: 'text', elementId: 'countdown-zero' } },
    ],
    entryPlayout: { mode: 'manual', holdSource: 'timed' },
    onAirPlayout: { mode: 'manual', holdSource: 'timed' },
  }),
);
