import { withoutEditorBackdrop, type Element } from '@cg/shared-schema';
import {
  galleryScene,
  gradient,
  image,
  reveal,
  shape,
  solid,
  text,
  tf,
} from './gallery-helpers.js';

const FAM = 'asset-countdown-steps-vazir';
export const COUNTDOWN_AZAN_ARTWORK = 'countdown-azan-artwork';
export const COUNTDOWN_AZAN_REACHED = 'countdown-azan-reached';

const TITLE = 'تا اذان مغرب به افق تهران';
const ANNOUNCEMENT = 'اذان مغرب به افق تهران';
// A teaching deadline, not a calculated prayer time. The normal bound date/time field owns it.
const DEMO_TARGET = new Date(Date.now() + 7 * 60_000).toISOString();
const BOARD = { width: 1488, height: 248 };
const INK = '#FFF7E9';
const GOLD = '#EDCF96';
const TIMER_INK = '#FFFFFF';
const TIMER_BASE = '#142C3B';
const TIMER_REACHED = '#205344';
const TIME_STAGES = [
  { minutes: 60, name: 'شصت دقیقه تا اذان', color: '#134A51' },
  { minutes: 30, name: 'سی دقیقه تا اذان', color: '#213F6A' },
  { minutes: 10, name: 'ده دقیقه تا اذان', color: '#3A4B52' },
  { minutes: 5, name: 'پنج دقیقه تا اذان', color: '#70451E' },
  { minutes: 1, name: 'یک دقیقه تا اذان', color: '#741F31' },
] as const;

const children: Element[] = [
  image(
    'countdown-bg',
    'تصویر پس‌زمینهٔ اذان',
    COUNTDOWN_AZAN_ARTWORK,
    tf(0, 0, BOARD.width, BOARD.height),
    0,
    'contain',
  ),
  shape(
    'countdown-copy-panel',
    'زمینهٔ عنوان و زمان',
    tf(57, 60, 1053, 144),
    gradient(107, '#0B1828FC', '#1B3236F5'),
    1,
    {
      radius: 13,
      stroke: { color: '#A7864B80', width: 1 },
    },
  ),
  shape('countdown-clock-bg', 'قاب شمارش', tf(91, 77, 332, 114), solid(TIMER_BASE), 2, {
    radius: 12,
    stroke: { color: '#E8C48680', width: 1 },
  }),
  shape('countdown-clock-inlay', 'حاشیهٔ قاب شمارش', tf(96, 82, 322, 104), solid('#00000000'), 3, {
    radius: 8,
    stroke: { color: '#FFF5D52E', width: 1 },
  }),
  shape(
    'countdown-title-divider',
    'خط کنار عنوان',
    tf(464, 88, 1, 90),
    gradient(180, '#EDCF9600', '#EDCF9680'),
    3,
  ),
  text(
    'countdown-badge-label',
    'برچسب اوقات شرعی',
    'اوقات شرعی',
    tf(488, 78, 589, 27),
    FAM,
    21,
    700,
    GOLD,
    3,
    { maxLines: 1 },
  ),
  text('countdown-title', 'عنوان', TITLE, tf(488, 104, 589, 73), FAM, 51, 800, INK, 3, {
    maxLines: 1,
  }),
  text(
    'countdown-normal',
    'برچسب شمارش',
    'زمان باقی‌مانده',
    tf(108, 89, 298, 26),
    FAM,
    19,
    600,
    GOLD,
    3,
    {
      align: 'center',
      maxLines: 1,
    },
  ),
  {
    id: 'countdown-clock',
    name: 'شمارش معکوس',
    type: 'clock',
    transform: tf(104, 114, 306, 66),
    opacity: 1,
    visible: true,
    locked: false,
    zIndex: 3,
    font: {
      family: FAM,
      weight: 800,
      style: 'normal',
      size: 59,
      lineHeight: 1.05,
      letterSpacing: 1,
    },
    color: TIMER_INK,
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
        changes: [
          { elementId: 'countdown-clock', property: 'textColor', value: TIMER_INK },
          { elementId: 'countdown-clock-bg', property: 'fill', value: TIMER_BASE },
        ],
      },
      steps: [
        ...TIME_STAGES.map(({ minutes, name, color }) => ({
          name,
          atMs: minutes * 60_000,
          transition: { kind: 'fade', ms: 350 },
          changes: [
            { elementId: 'countdown-clock', property: 'textColor', value: TIMER_INK },
            { elementId: 'countdown-clock-bg', property: 'fill', value: color },
          ],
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
            { elementId: 'countdown-clock-bg', property: 'fill', value: TIMER_REACHED },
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
      tf(488, 104, 589, 73),
      FAM,
      51,
      800,
      INK,
      3,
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
      tf(102, 98, 310, 71),
      FAM,
      44,
      800,
      '#FFF1CC',
      3,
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
