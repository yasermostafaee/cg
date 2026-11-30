'use strict';
/** Small, locally drawn tutorials. Playback starts on request. The slider also works with a keyboard. */
function manualDemo(product, id, language, forPrint = false) {
  const examples = {
    keyframes: [
      'key',
      'Scrub from frame 0 to 25. Two X keyframes move the caption at a constant speed.',
      'نشانگر را از فریم ۰ تا ۲۵ بکشید. دو کی‌فریم X عنوان را با سرعت ثابت جابه‌جا می‌کنند.',
      'حرّك المؤشر من الإطار ٠ إلى ٢٥. ينقل إطاران مفتاحيان على المحور X العنوان بسرعة ثابتة.',
    ],
    crawl: [
      'crawl',
      'Follow the same headline as it enters the viewing area and leaves the other edge.',
      'یک تیتر را از ورود به محدودهٔ نمایش تا خروج از لبهٔ دیگر دنبال کنید.',
      'تتبّع الخبر نفسه من دخوله مساحة العرض حتى خروجه من الحافة المقابلة.',
    ],
    sequence: [
      'sequence',
      'Advance through three pages. The active page changes while its frame stays in place.',
      'سه صفحه را مرور کنید. صفحهٔ فعال عوض می‌شود و محدودهٔ نمایش در جای خود می‌ماند.',
      'تقدّم عبر ثلاث صفحات. تتغيّر الصفحة المعروضة ويبقى موضع إطار العرض ثابتاً.',
    ],
    repeater: [
      'repeater',
      'Three records share the same row layout. Preview how a stagger changes their entrance order.',
      'سه رکورد از یک طرح سطر استفاده می‌کنند. ترتیب ورود سطرها را با تأخیر پیاپی ببینید.',
      'تستخدم السجلات الثلاثة تصميم الصف نفسه. راقب تتابع دخول الصفوف عند إضافة تأخير بينها.',
    ],
    steps: [
      'steps',
      'Move the countdown across 00:30. The warning colour changes when the remaining time reaches the configured threshold.',
      'شمارش را از ۰۰:۳۰ عبور دهید. وقتی زمان باقی‌مانده به آستانهٔ تعیین‌شده می‌رسد، رنگ هشدار تغییر می‌کند.',
      'مرّر العد التنازلي عبر ٠٠:٣٠. يتغيّر لون التحذير عندما يبلغ الوقت المتبقّي العتبة المحدّدة.',
    ],
    'preset-focus': [
      'focus',
      'Follow the inset as its base plate grows into Focus. The inset keeps its position relative to the base.',
      'قاب کوچک را هنگام فوکوس روی قاب زیرین دنبال کنید. جای آن نسبت به قاب زیرین حفظ می‌شود.',
      'تتبّع الإطار الصغير عند التركيز على الإطار الأساسي. يحافظ الإطار الصغير على موضعه بالنسبة إلى الأساسي.',
    ],
  };
  const ex = examples[id];
  if (!ex || (product === 'control') !== (id === 'preset-focus')) return null;
  const t = (...strings) => strings[language];
  const n = (tag, text) => {
    const el = document.createElement(tag);
    if (text) el.textContent = text;
    return el;
  };
  const fig = n('figure'),
    stage = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  fig.className = 'motion';
  stage.setAttribute('viewBox', '0 0 640 180');
  stage.setAttribute('aria-hidden', 'true');
  stage.setAttribute('direction', 'ltr');
  const cap = n('figcaption', ex[language + 1]),
    footer = n('footer'),
    play = n('button'),
    slider = n('input'),
    readout = n('output');
  slider.type = 'range';
  slider.min = '0';
  slider.max = '100';
  slider.value = '0';
  slider.setAttribute('aria-label', t('Example position', 'موقعیت در مثال', 'موضع العرض التوضيحي'));
  fig.append(cap, stage, footer);
  footer.append(play, slider, readout);
  const colour = ['#81d8d0', '#edb56e', '#c4b3e6'];
  const word = t('Evening bulletin', 'خبر شامگاهی', 'نشرة المساء');
  const desk = t('Newsroom', 'اتاق خبر', 'غرفة الأخبار');
  const rect = (x, y, w, h, fill) =>
    '<rect x="' +
    x +
    '" y="' +
    y +
    '" width="' +
    w +
    '" height="' +
    h +
    '" rx="4" fill="' +
    fill +
    '"/>';
  const text = (x, y, s, center = false) =>
    '<text x="' +
    x +
    '" y="' +
    y +
    '" text-anchor="' +
    (center ? 'middle' : 'start') +
    '">' +
    s +
    '</text>';
  let timer = 0;
  function render(clipId = 'crawl-window') {
    const p = Number(slider.value) / 100;
    let graphic = '',
      label = '';
    if (ex[0] === 'key') {
      const frame = Math.round(p * 25),
        x = 56 + frame * 12;
      graphic =
        rect(x, 44, 185, 48, '#286675') +
        text(x + 92, 75, word, true) +
        rect(56, 130, 500, 3, '#607b85');
      for (const at of [56, 556])
        graphic += '<path d="M' + at + ' 123 l8 8 -8 8 -8 -8z" fill="#8edee0"/>';
      graphic +=
        rect(54 + 20 * frame, 116, 3, 30, '#f6c877') + text(56, 161, '0') + text(550, 161, '25');
      label = t('Frame ', 'فریم ', 'الإطار ') + frame + ' · X ' + frame * 12;
    } else if (ex[0] === 'focus') {
      const x = 36 - 16 * p,
        y = 32 - 22 * p,
        w = 270 + 330 * p,
        h = 116 + 42 * p;
      graphic =
        rect(326, 32, 270, 116, '#53526f') +
        text(461, 96, 'B', true) +
        rect(x, y, w, h, '#236975') +
        text(x + w * 0.5, y + h * 0.53, 'A', true);
      graphic +=
        rect(x + w * 0.64, y + h * 0.61, w * 0.31, h * 0.31, '#c48653') +
        text(x + w * 0.795, y + h * 0.8, 'A₂', true);
      label =
        p === 0
          ? t('Preset', 'پریست', 'الإعداد المسبق')
          : p === 1
            ? t('Focus', 'فوکوس', 'التركيز')
            : t('Moving', 'در حال حرکت', 'أثناء الانتقال');
    } else if (ex[0] === 'steps') {
      const sec = 45 - Math.round(30 * p);
      graphic =
        rect(96, 38, 448, 92, sec <= 30 ? '#924024' : '#285768') +
        text(320, 90, '00:' + String(sec).padStart(2, '0'), true) +
        rect(96, 139, 448 * p, 3, sec <= 30 ? colour[1] : colour[0]);
      label =
        sec <= 30
          ? t('Warning step', 'مرحلهٔ هشدار', 'خطوة التحذير')
          : t('Default appearance', 'ظاهر اولیه', 'المظهر الأساسي');
    } else if (ex[0] === 'sequence') {
      const idx = Math.min(2, Math.floor(p * 3)),
        names = [
          t('Headlines', 'تیترها', 'العناوين'),
          t('Sport', 'ورزش', 'الرياضة'),
          t('Weather', 'هواشناسی', 'الطقس'),
        ];
      graphic =
        rect(92, 23, 456, 106, ['#235d6d', '#6b4935', '#48526b'][idx]) +
        text(320, 82, names[idx], true);
      for (let i = 0; i < 3; i++)
        graphic += rect(173 + 100 * i, 148, 90, 7, i === idx ? colour[idx] : '#516572');
      label = t('Page ', 'صفحهٔ ', 'الصفحة ') + (idx + 1) + ' / 3';
    } else if (ex[0] === 'repeater') {
      const names = [
        t('North', 'شمال', 'الشمال'),
        t('Central', 'مرکز', 'الوسط'),
        t('South', 'جنوب', 'الجنوب'),
      ];
      for (let i = 0; i < 3; i++) {
        const v = Math.max(0, Math.min(1, p * 3.8 - i * 0.85)),
          x = 88 - (1 - v) * 120;
        graphic +=
          '<g opacity="' +
          v +
          '">' +
          rect(x, 19 + 50 * i, 464, 41, '#275561') +
          rect(x, 19 + 50 * i, 6, 41, colour[i]) +
          text(x + 80, 46 + 50 * i, names[i], true) +
          text(x + 417, 46 + 50 * i, String([42, 38, 21][i]), true) +
          '</g>';
      }
      label =
        t('Rows visible', 'سطرهای قابل مشاهده', 'الصفوف الظاهرة') +
        ' · ' +
        Math.min(3, Math.ceil((p * 3.8) / 0.85));
    } else {
      const x = 625 - 890 * p;
      graphic =
        rect(22, 52, 596, 70, '#27525f') +
        '<defs><clipPath id="' +
        clipId +
        '"><rect x="28" y="52" width="582" height="70"/></clipPath></defs><g clip-path="url(#' +
        clipId +
        ')">' +
        rect(x, 64, 250, 44, '#376c77') +
        text(x + 125, 92, word, true) +
        '</g>';
      label = desk + ' · ' + Math.round(p * 100) + '%';
    }
    stage.innerHTML = graphic;
    readout.textContent = label;
    slider.setAttribute('aria-valuetext', label);
  }
  if (forPrint) {
    const [caption, positions] = {
      key: [
        t(
          'The two keyframes move the caption along X from frame 0 to frame 25.',
          'دو کی‌فریم، عنوان را از فریم ۰ تا ۲۵ در امتداد محور X جابه‌جا می‌کنند.',
          'ينقل الإطاران المفتاحيان العنوان على المحور X من الإطار ٠ إلى الإطار ٢٥.',
        ),
        [0, 50, 100],
      ],
      crawl: [
        t(
          'A headline enters at one edge of the viewing area, moves across, and leaves at the other.',
          'خبر از یک لبه وارد محدودهٔ نمایش می‌شود و پس از عبور، از لبهٔ مقابل خارج می‌شود.',
          'يدخل الخبر من إحدى حافتي منطقة العرض، ويعبرها ثم يخرج من الحافة المقابلة.',
        ),
        [15, 49, 83],
      ],
      sequence: [
        t(
          'The sequence displays headlines, sport and weather in the same area across three pages.',
          'سکانس تیترها، ورزش و هواشناسی را در سه صفحه و در یک محدودهٔ ثابت نمایش می‌دهد.',
          'يعرض التسلسل العناوين والرياضة والطقس في المنطقة نفسها عبر ثلاث صفحات.',
        ),
        [0, 50, 100],
      ],
      repeater: [
        t(
          'With staggered entry, the three rows appear one after another.',
          'با ورود پیاپی، سه سطر یکی پس از دیگری دیده می‌شوند.',
          'عند تتابع الدخول تظهر الصفوف الثلاثة واحدًا تلو الآخر.',
        ),
        [24, 46, 100],
      ],
      steps: [
        t(
          'The warning colour appears when the countdown reaches 00:30.',
          'با رسیدن شمارش معکوس به ۰۰:۳۰، رنگ هشدار ظاهر می‌شود.',
          'يظهر لون التحذير عندما يصل العد التنازلي إلى ٠٠:٣٠.',
        ),
        [0, 50],
      ],
      focus: [
        t(
          'From preset to Focus, the inset keeps its position relative to its growing base plate.',
          'از پریست تا فوکوس، قاب رویی جای خود را نسبت به قاب زیرینِ در حال بزرگ شدن حفظ می‌کند.',
          'عند الانتقال من الإعداد المسبق إلى التركيز، يحافظ الإطار الصغير على موضعه بالنسبة إلى الإطار الأساسي المتّسع.',
        ),
        [0, 100],
      ],
    }[ex[0]];
    fig.classList.add('print-motion');
    cap.textContent = caption;
    fig.replaceChildren(cap);
    for (const [index, position] of positions.entries()) {
      slider.value = String(position);
      render('printed-crawl-window-' + index);
      const frame = n('div');
      frame.className = 'printed-stage';
      frame.append(stage.cloneNode(true), n('p', readout.textContent));
      fig.append(frame);
    }
    return fig;
  }
  const startLabel = t('Play example', 'پخش مثال', 'تشغيل المثال'),
    pauseLabel = t('Pause', 'مکث', 'إيقاف مؤقت');
  function pause() {
    cancelAnimationFrame(timer);
    timer = 0;
    play.textContent = startLabel;
  }
  play.type = 'button';
  pause();
  render();
  play.onclick = () => {
    if (timer) {
      pause();
      return;
    }
    if (slider.value === '100') slider.value = '0';
    play.textContent = pauseLabel;
    const from = performance.now() - Number(slider.value) * 45;
    const frame = (now) => {
      if (!fig.isConnected) {
        pause();
        return;
      }
      slider.value = String(Math.min(100, Math.round((now - from) / 45)));
      render();
      if (slider.value === '100') pause();
      else timer = requestAnimationFrame(frame);
    };
    timer = requestAnimationFrame(frame);
  };
  slider.oninput = () => {
    pause();
    render();
  };
  return fig;
}
