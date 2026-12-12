// Chapter text is aligned by paragraph so that each language carries the same exercise.
(() => {
  const languages = [0, 1, 2];
  const pick = (entry, language) => entry[language];
  const paragraph =
    (...entry) =>
    (lang) =>
      '<p>' + pick(entry, lang) + '</p>';
  const heading =
    (...entry) =>
    (lang) =>
      '<h3>' + pick(entry, lang) + '</h3>';
  const steps =
    (...entries) =>
    (lang) =>
      '<ol>' + entries.map((entry) => '<li>' + pick(entry, lang) + '</li>').join('') + '</ol>';
  const examples = (items) => (lang) =>
    '<p>' +
    items
      .map(([file, labels]) => {
        const relative = Array.isArray(file) ? pick(file, lang) : file;
        const name = relative.split('/').at(-1);
        return (
          '<a href="../examples/' + relative + '" download="' + name + '">' + labels[lang] + '</a>'
        );
      })
      .join(' · ') +
    '</p>';
  const related = (id, labels) => (lang) =>
    '<p><a href="#' + ['en', 'fa', 'ar'][lang] + '-' + id + '">' + labels[lang] + '</a></p>';
  const reference =
    (...entries) =>
    (lang) =>
      '<dl>' +
      entries
        .map(
          ([label, ...entry]) =>
            '<dt><bdi>' +
            (Array.isArray(label) ? pick(label, lang) : label) +
            '</bdi></dt><dd>' +
            pick(entry, lang) +
            '</dd>',
        )
        .join('') +
      '</dl>';
  const topic = (id, group, titles, ...blocks) =>
    chapter(
      id,
      group,
      titles,
      languages.map((lang) => blocks.map((block) => block(lang)).join('')),
    );

  const comparison =
    (headers, ...rows) =>
    (lang) => {
      const header = headers[lang].map((label) => '<th scope="col">' + label + '</th>').join('');
      const body = rows
        .map(
          ([choice, result, check]) =>
            '<tr><th scope="row"><bdi>' +
            choice +
            '</bdi></th><td>' +
            result[lang] +
            '</td><td>' +
            check[lang] +
            '</td></tr>',
        )
        .join('');
      return '<table><thead><tr>' + header + '</tr></thead><tbody>' + body + '</tbody></table>';
    };

  topic(
    'keyframes',
    'animation',
    [
      'Animate a lower third with two keyframes',
      'ساخت حرکت زیرنویس با دو فریم کلیدی',
      'تحريك شريط الاسم بإطارين مفتاحيين',
    ],
    paragraph(
      'Make a name move 300 pixels in half a second. Use a 50 fps composition for the frame numbers below. At 25 fps, 25 frames take one second.',
      'در این تمرین نام گوینده در نیم ثانیه ۳۰۰ پیکسل حرکت می‌کند. برای اجرای آن با شماره‌فریم‌های زیر، ترکیب‌بندی را روی ۵۰ فریم بر ثانیه بگذارید. در ۲۵ فریم بر ثانیه، ۲۵ فریم یک ثانیه طول می‌کشد.',
      'في هذا التمرين يتحرك اسم المذيع ٣٠٠ بكسل خلال نصف ثانية. استخدم تركيبة بمعدل ٥٠ إطارًا في الثانية لتطبيق الأرقام أدناه. عند ٢٥ إطارًا في الثانية يستغرق قطع ٢٥ إطارًا ثانية كاملة.',
    ),
    steps(
      [
        'Create a text element, type a name and place it near the lower edge of the canvas. Expand its row and transform properties in the timeline. Choose the horizontal position, X.',
        'یک عنصر متن بسازید، نام گوینده را بنویسید و آن را نزدیک پایین تصویر بگذارید. ردیف متن و ویژگی‌های Transform آن را در خط زمان باز کنید. موقعیت افقی، یعنی X، را پیدا کنید.',
        'أضف عنصر نص، واكتب اسم المذيع وضعه قرب أسفل الشاشة. وسّع صفه وخصائص التحويل في الخط الزمني لتصل إلى الموضع الأفقي X.',
      ],
      [
        'Move the playhead to frame 0. Set X to 100. Click the empty diamond beside X to store that value. The diamond over the lane marks its frame.',
        'نشانگر زمان را روی فریم صفر ببرید. مقدار X را ۱۰۰ بگذارید و روی لوزی خالی کنار X کلیک کنید تا مقدار ثبت شود. لوزی روی مسیر، جای فریم را نشان می‌دهد.',
        'ضع مؤشر الزمن على الإطار صفر واجعل X يساوي ١٠٠. انقر المعين الفارغ بجوار X لتسجيل القيمة. يظهر معين على المسار عند الإطار المسجّل.',
      ],
      [
        'Move to frame 25 and edit X in the same track to 400. An existing animated track records an edit at the playhead. Confirm the second diamond is there before clicking again; toggling a filled diamond removes that point.',
        'به فریم ۲۵ بروید و در همان مسیر مقدار X را به ۴۰۰ تغییر دهید. وقتی مسیر انیمیشن دارد، تغییر مقدار در فریم فعلی ثبت می‌شود. وجود لوزی دوم را بررسی کنید؛ زدن دوبارهٔ لوزی پُر، همان نقطه را حذف می‌کند.',
        'انتقل إلى الإطار ٢٥ وأدخل ٤٠٠ في المسار نفسه. عند تعديل مسار متحرك تُحفظ القيمة عند مؤشر الزمن. تأكد من ظهور المعين الثاني قبل النقر مجددًا، فالنقر على معين ممتلئ يحذف تلك النقطة.',
      ],
      [
        'Click the segment between the two diamonds. Set its Easing preset to Linear. Scrub to frame 10: X should read 220. Return to the start and play. The name stops moving when it reaches X = 400.',
        'روی خط بین دو لوزی کلیک و Easing preset را روی Linear تنظیم کنید. نشانگر را روی فریم ۱۰ بگذارید؛ X باید ۲۲۰ باشد. از ابتدا پخش کنید. نام گوینده پس از رسیدن به X برابر ۴۰۰ در همان‌جا می‌ماند.',
        'انقر المقطع بين المعينين واختر Linear في Easing preset. حرّك المؤشر إلى الإطار ١٠ وتحقق من أن X يساوي ٢٢٠. شغّل من البداية، وستتوقف حركة الاسم عند X = ٤٠٠.',
      ],
    ),
    reference(
      [
        'Frame / Value',
        'Click a point to open its Inspector. Edit its frame to retime it or its value to change where the element lands. Drag the diamond horizontally for a quick retime.',
        'با انتخاب یک نقطه، ویژگی‌های آن باز می‌شود. تغییر Frame زمان رسیدن و تغییر Value محل رسیدن را عوض می‌کند. برای جابه‌جایی سریع زمان، لوزی را افقی بکشید.',
        'انقر أي نقطة لفتح خصائصها. غيّر Frame لتعديل توقيتها أو Value لتغيير موضع وصول العنصر. ويمكنك سحب المعين أفقيًا لتعديل الوقت مباشرة.',
      ],
      [
        'Opacity, scale, rotation',
        'Each property has a separate track. To fade in while moving, add two opacity points aligned with the X points, from transparent to fully opaque. Look for the diamond beside a property to identify what the selected element can animate.',
        'شفافیت، اندازه و چرخش هر کدام مسیر جداگانه دارند. برای ظاهر شدن همراه حرکت، در همان دو فریمِ مسیر X، شفافیت را از کاملاً شفاف به کاملاً نمایان برسانید. لوزی کنار هر ویژگی نشان می‌دهد که آن ویژگی روی عنصر انتخابی قابل انیمیشن است.',
        'لكل من العتامة والمقياس والدوران مسار مستقل. لإظهار الاسم تدريجيًا أثناء الحركة أضف نقطتي عتامة عند إطاري X نفسيهما، من الشفافية الكاملة إلى الظهور الكامل. يشير المعين بجانب الخاصية إلى إمكان تحريكها على العنصر المحدد.',
      ],
      [
        'Reveal text inside a strip',
        'Create a child composition 120 px high. Animate a 60 px text box at 100% opacity. Set Y to 120 at frame 0, 30 at frames 10 and 15, and 120 at frame 25. Set the child’s Outro start to 15. In the parent, place the child exactly over a strip of the same size. Its edges clip the moving letters.',
        'یک کامپوزیشن فرزند با ارتفاع ۱۲۰ پیکسل بسازید. برای کادر متن با ارتفاع ۶۰ و Opacity صددرصد، مقدار Y را در فریم صفر روی ۱۲۰، در فریم‌های ۱۰ و ۱۵ روی ۳۰ و در فریم ۲۵ دوباره روی ۱۲۰ بگذارید. در فرزند، Outro start را روی ۱۵ تنظیم کنید. در مادر، فرزند را دقیقاً روی نواری هم‌اندازه بگذارید. بخش بیرون‌زدهٔ حروف در مرز کادر فرزند بریده می‌شود.',
        'أنشئ تركيباً فرعياً بارتفاع ١٢٠ بكسل. استخدم إطار نص ارتفاعه ٦٠ بكسل وعتامته ١٠٠٪. اضبط Y على ١٢٠ عند الإطار صفر، و٣٠ عند الإطارين ١٠ و١٥، و١٢٠ عند الإطار ٢٥. ضع Outro start في التركيب الفرعي عند ١٥. في التركيب الأم ضعه فوق شريط بنفس الأبعاد تماماً. تحجب حدود التركيب الفرعي أجزاء الحروف التي تتجاوزها.',
      ],
      [
        'Instance → Keyframes from layer start',
        'Enable this option on the child in the parent timeline. Start its bar at 19, keep it visible through 50, and set the parent’s Outro start to 40. Scrub the parent. The text rises from frames 19 to 29, stays in place and descends from 40 to 50. Move the bar’s left edge to change the entrance while keeping the exit at 40.',
        'در خط زمان مادر، فرزند را انتخاب و این گزینه را روشن کنید. شروع نوار را روی ۱۹، پایان آن را روی ۵۰ و Outro start مادر را روی ۴۰ بگذارید. نشانگر را حرکت دهید. متن از فریم ۱۹ تا ۲۹ بالا می‌آید، ثابت می‌ماند و از ۴۰ تا ۵۰ پایین می‌رود. با جابه‌جایی لبهٔ چپ نوار زمان ورود عوض می‌شود و خروج همچنان از ۴۰ شروع می‌شود.',
        'حدّد النسخة في الخط الزمني للأم وفعّل هذا الخيار. ابدأ شريطها عند ١٩ ومدّه إلى ٥٠، واضبط Outro start للأم عند ٤٠. اسحب المؤشر. يصعد النص من الإطار ١٩ إلى ٢٩، ثم يثبت ويهبط من ٤٠ إلى ٥٠. غيّر الطرف الأيسر للشريط لتعديل توقيت الدخول مع بقاء الخروج عند ٤٠.',
      ],
      [
        'Delete keyframe',
        'Right-click the diamond and choose Delete keyframe. Select multiple points with Shift or Ctrl/Command to set their easing together. Back to element inspector returns to the element.',
        'روی لوزی کلیک‌راست کنید و Delete keyframe را بزنید تا آن نقطه حذف شود. با Shift یا Ctrl/Command می‌توانید منحنی حرکت چند نقطه را با هم عوض کنید. با Back to element inspector به ویژگی‌های عنصر برگردید.',
        'انقر المعين بزر الفأرة الأيمن واختر Delete keyframe لحذف النقطة. استخدم Shift أو Ctrl/Command لتحديد عدة نقاط وتعديل منحنياتها معًا. يعيدك Back to element inspector إلى خصائص العنصر.',
      ],
    ),
  );

  topic(
    'easing',
    'animation',
    ['Set the speed and shape of a movement', 'تنظیم سرعت و شتاب حرکت', 'ضبط سرعة الحركة وتسارعها'],
    paragraph(
      'Two animations can start and finish on the same frames yet feel different. The curve on the first keyframe determines how far the element has travelled on each frame before the next keyframe.',
      'دو انیمیشن می‌توانند در فریم‌های یکسان شروع و تمام شوند و حس متفاوتی داشته باشند. منحنیِ فریم کلیدی اول تعیین می‌کند عنصر در هر فریم تا رسیدن به نقطهٔ بعد چه مسافتی را طی کند.',
      'يمكن لحركتين أن تبدآ وتنتهيا عند الإطارين نفسيهما مع اختلاف الإحساس بهما. يحدد منحنى الإطار المفتاحي الأول مقدار التقدم في كل إطار حتى الوصول إلى النقطة التالية.',
    ),
    reference(
      [
        'Linear',
        'Equal distance on each frame. Use it to test speed numerically or keep a motion constant.',
        'مسافت حرکت در هر فریم یکسان است. برای حرکت با سرعت ثابت یا بررسی عددی سرعت از آن استفاده کنید.',
        'يقطع العنصر مسافة متساوية في كل إطار. استخدمه لضبط سرعة ثابتة أو التحقق منها حسابيًا.',
      ],
      [
        'Ease In / Ease Out',
        'Ease In accelerates away from the start. Ease Out approaches the final position gently. For a name sliding into place, try Ease Out.',
        'Ease In حرکت را آرام آغاز می‌کند و سرعت می‌گیرد. Ease Out نزدیک مقصد آرام می‌شود. برای ورود نام گوینده، Ease Out را امتحان کنید.',
        'يزداد تسارع الحركة مع Ease In بعد البداية، ويتباطأ العنصر عند الاقتراب من النهاية مع Ease Out. جرّب Ease Out عند إدخال اسم المذيع.',
      ],
      [
        'Ease In-Out / Sine',
        'Ease In-Out eases both ends. Compare Sine for an alternative smooth curve over the same interval.',
        'با Ease In-Out هم شروع و هم پایان حرکت نرم می‌شود. برای مقایسهٔ دو حرکت نرم، Sine را در همان بازه امتحان کنید.',
        'يخفف Ease In-Out الحركة عند طرفيها. جرّب Sine وقارن المنحنيين في الفترة الزمنية نفسها.',
      ],
      [
        'Custom',
        'Drag either handle in the curve graph, or edit its coordinates. Horizontal progress represents elapsed time and vertical progress represents interpolation between the stored values. The preset displays Custom when the handles no longer match a preset.',
        'یکی از دو دستگیرهٔ نمودار را بکشید یا مختصاتش را وارد کنید. محور افقی زمان سپری‌شده و محور عمودی سهم طی‌شده از مقدار آغاز تا پایان را نشان می‌دهد. پس از تغییر منحنی، اگر با الگوها منطبق نباشد Custom نمایش داده می‌شود.',
        'اسحب أحد مقبضي المنحنى أو حرّر إحداثياته. يمثل المحور الأفقي الزمن المنقضي، ويمثل العمودي نسبة الانتقال بين القيمتين. يظهر Custom متى اختلفت الإحداثيات عن المنحنيات الجاهزة.',
      ],
    ),
    heading('Compare two arrivals', 'مقایسهٔ دو نوع ورود', 'مقارنة طريقتين للوصول'),
    steps(
      [
        'Use the two X points from the previous exercise. Select the first point and switch between Linear and Ease Out. Scrub halfway through and compare the positions.',
        'دو نقطهٔ X تمرین قبل را نگه دارید. نقطهٔ اول را انتخاب کنید و بین Linear و Ease Out جابه‌جا شوید. در نیمهٔ حرکت موقعیت متن را مقایسه کنید.',
        'استخدم نقطتي X من التمرين السابق. حدّد الأولى وبدّل بين Linear وEase Out ثم قارن موضع النص في منتصف الحركة.',
      ],
      [
        'If changing a curve makes no visible difference, click the connecting segment. This selects its start point. A curve on the last point affects motion only after another point is added.',
        'اگر تغییری نمی‌بینید، روی خط بین نقاط کلیک کنید تا نقطهٔ آغاز آن باز شود. منحنیِ آخرین نقطه بعد از افزودن یک نقطهٔ دیگر اثر خود را نشان می‌دهد.',
        'إذا لم يتغير المشهد فانقر المقطع الواصل ليُحدد إطار بدايته. لا يظهر أثر منحنى النقطة الأخيرة إلا عند إضافة نقطة تليها.',
      ],
    ),
  );

  topic(
    'timing',
    'animation',
    [
      'Build the Intro, Hold and Outro',
      'طراحی ورود، مکث و خروج گرافیک',
      'تصميم الدخول والثبات والخروج',
    ],
    paragraph(
      'Decide who ends the graphic before animating its exit. For a guest name, the operator usually decides. For a list of three headlines, the final item can decide.',
      'پیش از طراحی خروج مشخص کنید چه چیزی پایان پخش را تعیین می‌کند. برای نام مهمان معمولاً اپراتور تصمیم می‌گیرد. برای سه تیتر پشت سر هم، پایان آخرین تیتر می‌تواند فرمان خروج باشد.',
      'حدّد أولًا ما الذي ينهي عرض الرسم. في شريط اسم الضيف يتولى المشغّل عادة قرار الخروج. أما في موجز من ثلاثة عناوين فيمكن أن يبدأ الخروج عند اكتمال العنوان الأخير.',
    ),
    steps(
      [
        'Choose a scene whose active region includes frame 100. Select the name element. Set opacity to 0%, 100%, 100% and 0% at frames 0, 25, 75 and 100 respectively. Add a key at frame 75 even though its value is unchanged. Then click empty canvas space to see composition Playback in the Inspector.',
        'صحنه‌ای انتخاب کنید که فریم ۱۰۰ در بازهٔ فعال آن باشد. عنصر نام را انتخاب کنید. روی فریم‌های ۰، ۲۵، ۷۵ و ۱۰۰، مقدار Opacity را به‌ترتیب ۰٪، ۱۰۰٪، ۱۰۰٪ و ۰٪ ثبت کنید. روی فریم ۷۵ هم با وجود ثابت بودن مقدار، یک فریم کلیدی بسازید. سپس روی فضای خالی بوم کلیک کنید تا بخش Playback ترکیب‌بندی در پنل ویژگی‌ها باز شود.',
        'اختر مشهدًا يشمل نطاقه النشط الإطار ١٠٠. حدّد عنصر الاسم واضبط العتامة على ٠٪ ثم ١٠٠٪ ثم ١٠٠٪ ثم ٠٪ عند الإطارات ٠ و٢٥ و٧٥ و١٠٠ بالترتيب. أضف نقطة عند ٧٥ حتى مع بقاء القيمة كما هي. ثم انقر موضعًا فارغًا في اللوحة لتصل إلى Playback في خصائص التركيبة.',
      ],
      [
        'Use Set beside Outro start and drag its timeline marker to 75. Set Hold start to 25 for an exact end to the entrance. Without an explicit hold marker the editor derives the end of the entrance.',
        'کنار Outro start روی Set بزنید و نشانگرش را در خط زمان روی ۷۵ بگذارید. برای پایان دقیق ورود، Hold start را روی ۲۵ تنظیم کنید. اگر این نشانگر را نسازید، پایان ورود به‌صورت خودکار مشخص می‌شود.',
        'اضغط Set بجوار Outro start واسحب علامته إلى الإطار ٧٥. اضبط Hold start عند ٢٥ لتحديد نهاية الدخول بدقة. عند ترك هذه العلامة تلقائية يحسب المحرّر نهاية الدخول.',
      ],
      [
        'Choose Manual and Freeze at stop, enable Rehearse on the canvas and press Play. Watch the ruler pass 25 and move on to 75. The name stays visible there until Stop. Press Stop and watch it fade to frame 100. Drag the ruler back to 50 to inspect the name again.',
        'Manual و Freeze at stop را انتخاب کنید. روی بوم Rehearse را روشن کنید و Play را بزنید. نشانگر از فریم ۲۵ می‌گذرد و تا ۷۵ پیش می‌رود. نام همان‌جا می‌ماند تا Stop را بزنید. با Stop نام تا فریم ۱۰۰ کم‌کم محو می‌شود. برای بازبینی، نشانگر را به فریم ۵۰ برگردانید.',
        'اختر Manual وFreeze at stop، ثم فعّل Rehearse على اللوحة واضغط Play. راقب المؤشّر وهو يتجاوز الإطار ٢٥ ويتقدّم إلى ٧٥. يبقى الاسم ظاهراً هناك حتى تضغط Stop، ثم يتلاشى تدريجياً حتى الإطار ١٠٠. أعد المؤشّر إلى الإطار ٥٠ لفحص الاسم مجدداً.',
      ],
    ),
    reference(
      [
        'Static / Manual',
        'Without an Outro marker, Static plays the entrance, holds the last frame and cuts on stop. Manual uses the Outro marker for an operator-triggered exit.',
        'بدون نشانگر خروج، Static ورود را پخش می‌کند، روی فریم آخر می‌ایستد و با فرمان توقف بلافاصله قطع می‌شود. در Manual اپراتور زمان آغاز خروجِ طراحی‌شده را تعیین می‌کند.',
        'من دون علامة خروج يعرض Static المقدمة ويثبت على الإطار الأخير ويقطع عند الإيقاف. في Manual يبدأ المشغّل الخروج المرسوم وقت الحاجة.',
      ],
      [
        'Auto-out / Loop cycle',
        'Auto-out ends after the hold. Loop cycle repeats Intro, Hold and Outro. Repeat controls the pass count or infinite repeat. Delay between passes leaves the graphic off screen between cycles.',
        'Auto-out پس از مکث وارد خروج می‌شود. Loop cycle چرخهٔ ورود، مکث و خروج را تکرار می‌کند. Repeat تعداد دفعات یا تکرار نامحدود را تعیین می‌کند. Delay between passes وقفه‌ای است که بین دو چرخه گرافیک از صفحه خارج است.',
        'يبدأ Auto-out الخروج بعد فترة الثبات. يكرر Loop cycle دورة الدخول والثبات والخروج. يحدد Repeat عدد الدورات أو التكرار المستمر. تحدد Delay between passes مدة غياب الرسم بين دورتين.',
      ],
      [
        'Timed / Content-driven',
        'Timed uses the Hold duration in milliseconds. Content-driven waits for all selected, visible drivers, such as a finite crawl or sequence. An infinite driver keeps the graphic on screen. Exit delay adds time after completion; 1500 ms gives the viewer another 1.5 seconds.',
        'Timed از مدت مکث بر حسب میلی‌ثانیه استفاده می‌کند. Content-driven منتظر پایان تمام عناصر نمایانِ انتخاب‌شده می‌ماند، مثلاً آخرین دور زیرنویس یا آخرین صفحهٔ سکانس. عنصر با تکرار نامحدود مانع خروج خودکار می‌شود. Exit delay با مقدار ۱۵۰۰، یک‌ونیم ثانیه بعد از پایان محتوا برای خواندن فرصت می‌دهد.',
        'يعتمد Timed على مدة الثبات بالمللي ثانية. ينتظر Content-driven اكتمال جميع العناصر الظاهرة المحددة، مثل شريط متحرك محدود الدورات أو تسلسل صفحات. يبقي العنصر الذي يتكرر بلا نهاية الرسم معروضًا. تضيف قيمة ١٥٠٠ في Exit delay ثانية ونصفًا للقراءة بعد انتهاء المحتوى.',
      ],
      [
        'On hold',
        'Freeze at stop plays through the middle once and waits at Outro start. Loop middle repeats the marked range for the selected elements. A clock or crawl may keep moving while the picture holds. In Static, Loop media repeats selected media ranges. Preview loop on the canvas only repeats the editing playhead.',
        'در Freeze at stop بخش میانی یک بار پخش می‌شود و مکث روی Outro start است. Loop middle بازهٔ میانی را برای عناصر انتخاب‌شده تکرار می‌کند. هنگام مکث تصویر، ساعت یا زیرنویس متحرک می‌تواند به کارش ادامه دهد. در Static، گزینهٔ Loop media بازهٔ رسانه‌های انتخاب‌شده را تکرار می‌کند. Preview loop روی بوم فقط نشانگر ویرایش را تکرار می‌کند.',
        'يشغّل Freeze at stop الجزء الأوسط مرة ثم يثبت عند Outro start. يكرّر Loop middle المقطع المحدّد للعناصر المختارة. يمكن للساعة أو شريط الأخبار الاستمرار أثناء ثبات الصورة. في Static يكرّر Loop media نطاقات الوسائط المختارة. يكرّر Preview loop على اللوحة حركة مؤشر التحرير فقط.',
      ],
      [
        'timer start / hold ms',
        'For a Timed hold, Outro start is the default. The timer begins the first time the playhead reaches that marker. Choose Hold start to count the first trip through the middle. Freeze at stop waits at Outro start for any time left. If the timer expires during Loop middle, the current pass finishes and flows into the exit. Stop commands the exit immediately.',
        'در حالت Timed، شمارش به‌طور پیش‌فرض از اولین رسیدن به Outro start آغاز می‌شود. با انتخاب Hold start، اولین عبور از بخش میانی هم حساب می‌شود. در Freeze at stop فقط به اندازهٔ زمان باقی‌مانده روی Outro start مکث می‌کنید. اگر زمان در میانهٔ Loop middle تمام شود، همان دور کامل می‌شود و خروج ادامه پیدا می‌کند. با Stop فرمان خروج بلافاصله صادر می‌شود.',
        'في وضع Timed يبدأ العدّ افتراضياً عند أول وصول إلى Outro start. اختر Hold start لاحتساب المرور الأول بالجزء الأوسط. ينتظر Freeze at stop عند Outro start للوقت المتبقي فقط. إذا انتهت المهلة أثناء Loop middle تكتمل الدورة الجارية ثم يتصل بها الخروج. يصدر Stop أمر الخروج فوراً.',
      ],
      [
        'Loop cycle → loop direction',
        'Forward starts the next pass at the beginning. With Ping-pong, after delay ms the composition frames play backwards before the next forward pass. Repeat counts forward passes. The last one ends with its normal exit. Videos and crawls keep their own playback settings.',
        'با Forward هر دور از ابتدا شروع می‌شود. در Ping-pong پس از گذشت delay ms، فریم‌های کامپوزیشن پیش از دور بعد برعکس پخش می‌شوند. Repeat تعداد دورهای رو به جلو را می‌شمارد. دور آخر با خروج عادی تمام می‌شود. ویدئو و زیرنویس متحرک تنظیم پخش خودشان را دارند.',
        'يبدأ Forward كل دورة من البداية. في Ping-pong وبعد انقضاء delay ms تُعرض إطارات التركيب عكسياً قبل الدورة التالية. يحسب Repeat الدورات الأمامية وتنتهي الأخيرة بالخروج العادي. للفيديو وشريط الأخبار إعدادات تشغيل خاصة بهما.',
      ],
    ),
    heading(
      'Choose how to hold and how to leave',
      'چه چیزی هنگام مکث حرکت کند و چه زمانی گرافیک خارج شود؟',
      'ما الذي يتحرك أثناء الثبات ومتى يغادر الرسم؟',
    ),
    comparison(
      [
        ['Playback setting', 'Use it when…', 'What to check in Preview'],
        ['تنظیم پخش', 'چه زمانی به کار می‌آید؟', 'چه چیزی را در پیش‌نمایش بررسی کنید؟'],
        ['إعداد التشغيل', 'متى يفيد؟', 'ما الذي تفحصه في المعاينة؟'],
      ],
      [
        'Freeze at stop',
        [
          'A name strap needs a still background while its clock or crawl keeps running.',
          'نوار نام باید ثابت بماند ولی ساعت یا زیرنویسِ روی آن همچنان کار کند.',
          'عندما تريد بقاء خلفية شريط الاسم ثابتة مع استمرار الساعة أو شريط الأخبار.',
        ],
        [
          'Check the held frame is readable. A following video parks at the derived start of its outro.',
          'خواناییِ فریم مکث را ببینید. ویدئو در حالت Follow روی فریمی می‌ایستد که آغاز خروج خودش است.',
          'افحص وضوح إطار الثبات. يتوقف الفيديو المرتبط عند أول إطار من الخاتمة التي حُسبت له.',
        ],
      ],
      [
        'Loop middle',
        [
          'The artwork should keep moving during an operator wait or while headlines finish.',
          'طرح زمینه باید هنگام انتظار برای فرمان اپراتور یا پایان تیترها، در حرکت بماند.',
          'عندما تريد استمرار حركة الخلفية حتى أمر المشغّل أو اكتمال العناوين.',
        ],
        [
          'Hold start must be earlier than Outro start. Check the video in Repeat during Hold. Watch the join when it wraps.',
          'Hold start باید پیش از Outro start باشد. در Repeat during Hold ویدئو را انتخاب کنید و محل اتصال انتها به ابتدای حلقه را ببینید.',
          'ضع Hold start قبل Outro start. حدّد الفيديو في Repeat during Hold وراقب نقطة وصل نهاية الحلقة ببدايتها.',
        ],
      ],
      [
        'Manual',
        [
          'A director decides when the guest name leaves. Set an Outro start to make this mode available.',
          'زمان برداشتن نام مهمان را کارگردان تعیین می‌کند. با تعیین Outro start این حالت در دسترس قرار می‌گیرد.',
          'عندما يقرر المخرج وقت إزالة اسم الضيف. عيّن Outro start لإتاحة هذا الوضع.',
        ],
        [
          'Let the content finish. The graphic stays until Stop triggers its authored exit.',
          'بگذارید محتوا تمام شود. گرافیک می‌ماند تا Stop خروج طراحی‌شده را آغاز کند.',
          'دع المحتوى يكتمل. يبقى الرسم إلى أن يبدأ Stop الخروج المرسوم.',
        ],
      ],
      [
        'Auto-out · Timed',
        [
          'For three seconds on a still frame choose Freeze at stop, set timer start to Outro start and enter 3000 in hold ms.',
          'برای سه ثانیه مکث روی یک فریم، Freeze at stop را انتخاب کنید، timer start را روی Outro start بگذارید و در hold ms مقدار ۳۰۰۰ را بنویسید.',
          'للثبات ثلاث ثوانٍ على إطار واحد اختر Freeze at stop واضبط timer start على Outro start وأدخل ٣٠٠٠ في hold ms.',
        ],
        [
          'Try a longer headline. The hold stays three seconds and may cut it short.',
          'یک تیتر بلندتر امتحان کنید. زمان مکث سه ثانیه می‌ماند و ممکن است متن ناتمام بماند.',
          'جرّب عنوانًا أطول. سيبقى زمن الثبات ثلاث ثوانٍ وقد يغادر الرسم قبل اكتمال النص.',
        ],
      ],
      [
        'Auto-out · Content-driven',
        [
          'The graphic must leave after its last headline, page or countdown. Select the content that determines completion.',
          'اگر گرافیک باید بعد از آخرین تیتر یا صفحه یا پایان شمارش معکوس خارج شود، عناصر تعیین‌کنندهٔ پایان را علامت بزنید.',
          'عندما يجب أن يغادر الرسم بعد آخر عنوان أو صفحة أو عند انتهاء العد التنازلي. حدّد العناصر التي يُنتظر اكتمالها.',
        ],
        [
          'With no active driver the Timed duration applies. One checked infinite driver keeps the graphic up. Set a finite repeat, or uncheck a decorative looping clip.',
          'اگر هیچ عنصر فعالی انتخاب نشده باشد، مدت Timed اعمال می‌شود. یک عنصر انتخاب‌شده با تکرار نامحدود کافی است تا گرافیک باقی بماند. تعداد تکرار را مشخص کنید یا علامت ویدئوی تزئینیِ حلقه‌ای را بردارید.',
          'إذا لم يكن هناك عنصر فعّال يُستخدم زمن Timed. ويكفي عنصر محدد يتكرر بلا نهاية ليبقى الرسم معروضًا. اختر عدد دورات محدودًا أو ألغ اختيار فيديو الخلفية من عناصر الإنهاء.',
        ],
      ],
      [
        'Loop cycle',
        [
          'The complete graphic should enter, hold, exit and appear again. Choose the number of passes and delay ms between cycles.',
          'اگر قرار است کل گرافیک وارد شود، مکث کند، خارج شود و دوباره وارد شود، تعداد دور و delay ms بین دو دور را تعیین کنید.',
          'عندما تريد تكرار دخول الرسم وثباته وخروجه كاملًا. حدّد عدد الدورات ومدة delay ms بين الدورات.',
        ],
        [
          'Each pass must finish its own hold. An infinite content driver prevents the second entrance. For a background that repeats under one crawl, choose Loop middle.',
          'مکث هر دور باید پایان پیدا کند. یک عنصرِ تعیین‌کنندهٔ پایان با تکرار نامحدود مانع شروع دور دوم می‌شود. اگر فقط زمینهٔ یک زیرنویس باید تکرار شود، Loop middle را انتخاب کنید.',
          'يجب أن ينتهي الثبات داخل كل دورة. عنصر إنهاء يتكرر بلا نهاية يمنع الدخول الثاني. لتكرار الخلفية أثناء مرور شريط واحد اختر Loop middle.',
        ],
      ],
    ),
  );

  topic(
    'video-crawl',
    'animation',
    [
      'Build a news crawl over a moving video strip',
      'ساخت زیرنویس خبری روی نوار ویدئویی متحرک',
      'إنشاء شريط أخبار بخلفية فيديو متحركة',
    ],
    paragraph(
      'Use <code>Lower_Default.avi</code> as the artwork behind live text. The clip opens the strip, the headlines pass over it, then the clip plays its own ending as the last item clears. You can substitute an alpha video with an opening, a readable middle and an ending.',
      'در این تمرین <code>Lower_Default.avi</code> زمینهٔ متن متحرک است. ابتدا نوار وارد تصویر می‌شود، تیترها روی آن حرکت می‌کنند و پس از خروج آخرین تیتر، بخش پایانی ویدئو پخش می‌شود. با کلیپ شفاف دیگری هم می‌توانید تمرین کنید، به شرطی که بخش ورود، فضای میانیِ مناسب متن و بخش خروج داشته باشد.',
      'في هذا التمرين يشكّل <code>Lower_Default.avi</code> الخلفية المتحركة للنص. يدخل الشريط، تمرّ العناوين فوقه، وعندما يغادر آخر عنوان يُعرض ختام المقطع. يمكنك استخدام فيديو آخر ذي شفافية، بمقدمة ومساحة وسطى مقروءة وخاتمة.',
    ),
    heading(
      'Place the video at its original size',
      'قرار دادن ویدئو با اندازهٔ اصلی',
      'وضع الفيديو بحجمه الأصلي',
    ),
    steps(
      [
        'Create a 1920 × 1080 composition. In Project assets choose Add asset, Video… and open the AVI. The example is 1920 × 282, 25 fps and 14.32 seconds, with transparency and no audio. Leave Crop off to preserve its original registration. Convert &amp; import conforms the clip to the project rate. When conversion finishes, click Place element.',
        'ترکیب‌بندی <bdi>1920 × 1080</bdi> بسازید. در Project assets از منوی Add asset گزینهٔ Video… را بزنید و فایل AVI را باز کنید. نمونهٔ این تمرین <bdi>1920 × 282</bdi>، با نرخ ۲۵ فریم بر ثانیه و مدت ۱۴٫۳۲ ثانیه است، زمینهٔ شفاف دارد و صدا ندارد. Crop را خاموش بگذارید تا جای طرح در تصویر تغییر نکند. Convert &amp; import ویدئو را با نرخ فریم پروژه هماهنگ می‌کند. پس از پایان تبدیل، Place element را بزنید.',
        'أنشئ تركيبة بقياس <bdi>1920 × 1080</bdi>. في Project assets افتح Add asset ثم Video… واختر ملف AVI. قياس المثال <bdi>1920 × 282</bdi>، ومعدله ٢٥ إطارًا في الثانية، ومدته ١٤٫٣٢ ثانية. له خلفية شفافة ومن دون صوت. اترك Crop معطّلًا ليبقى الرسم في موضعه، واضغط Convert &amp; import لمواءمة المقطع مع معدل المشروع. بعد التحويل اضغط Place element.',
      ],
      [
        'Select the video in the timeline. In Transform set W = 1920, H = 282, scale = 100% and rotation = 0. Place its upper-left corner at X = 0, Y = 798 (1080 − 282). Transparent pixels above the artwork are part of the clip. Give the composition and its active region enough frames to inspect the whole clip, for example 375 frames at 25 fps. Scrub to five seconds to see the open white strip.',
        'ویدئو را در خط زمان انتخاب کنید. در Transform عرض را ۱۹۲۰، ارتفاع را ۲۸۲، مقیاس را ۱۰۰٪ و چرخش را صفر بگذارید. گوشهٔ بالای چپِ ویدئو باید در <bdi>X = 0, Y = 798</bdi> باشد، چون <bdi>1080 − 282 = 798</bdi>. فضای شفاف بالای نوار هم جزو ابعاد فایل است. برای بررسی کل کلیپ، طول ترکیب‌بندی و بازهٔ فعال آن را به‌اندازهٔ کافی بگیرید؛ مثلاً ۳۷۵ فریم در پروژهٔ ۲۵ فریم بر ثانیه. نشانگر را روی ثانیهٔ پنجم ببرید تا نوارِ سفید و باز را ببینید.',
        'حدّد الفيديو في الخط الزمني. في Transform اضبط العرض على ١٩٢٠ والارتفاع على ٢٨٢ والمقياس على ١٠٠٪ والدوران على صفر. ضع زاويته العلوية اليسرى عند <bdi>X = 0, Y = 798</bdi>، فالقيمة هي <bdi>1080 − 282</bdi>. المساحة الشفافة فوق الشريط جزء من الملف. لفحص المقطع كاملًا اترك للتركيبة ولنطاقها النشط مدة كافية، مثل ٣٧٥ إطارًا في مشروع بمعدل ٢٥ إطارًا في الثانية. حرّك المؤشر إلى الثانية الخامسة لترى الشريط الأبيض مفتوحًا.',
      ],
    ),
    heading(
      'Fit the crawl inside the strip',
      'جای‌گذاری تیترها روی نوار',
      'ضبط موضع النص داخل الشريط',
    ),
    steps(
      [
        'Add a Crawl element. In the timeline drag the name of its row above the video row so the letters appear in front. At the open point of this AVI the white area is approximately X = 101…1818, Y = 995…1060 on the composition. For an initial fit use X = 140, Y = 1002, W = 1640, H = 50 for the crawl box. Adjust these values for another clip or canvas size.',
        'یک عنصر Crawl بسازید. در خط زمان نام ردیف آن را بگیرید و بالای ردیف ویدئو بگذارید تا نوشته روی نوار دیده شود. در ثانیهٔ پنجمِ این فایل، ناحیهٔ سفید تقریباً از X برابر ۱۰۱ تا ۱۸۱۸ و از Y برابر ۹۹۵ تا ۱۰۶۰ روی بوم است. برای شروع، کادر زیرنویس را در <bdi>X = 140, Y = 1002</bdi> با عرض ۱۶۴۰ و ارتفاع ۵۰ بگذارید. با عوض شدن کلیپ یا ابعاد بوم، این اعداد را متناسب با نوار جدید تنظیم کنید.',
        'أضف عنصر Crawl واسحب اسم صفّه في الخط الزمني إلى أعلى صفّ الفيديو حتى تظهر الحروف أمامه. في الثانية الخامسة تمتد المنطقة البيضاء تقريبًا بين ١٠١ و١٨١٨ أفقيًا وبين ٩٩٥ و١٠٦٠ رأسيًا على اللوحة. جرّب صندوقًا عند <bdi>X = 140, Y = 1002</bdi> بعرض ١٦٤٠ وارتفاع ٥٠. عدّل هذه القيم عند استخدام مقطع أو قياس شاشة مختلف.',
      ],
      [
        'In Crawl Text choose dark text and centre it vertically. Start with size 32 px and check the tallest letters and descenders. In Items add a short headline and a much longer one. Choose a direction and try 180 px/s. Play to check the travel and reading pace. Under repeat choose count, set passes to 1 and set cycle seam to drain so the line clears at a pass boundary.',
        'در Crawl Text رنگ نوشته را تیره بگذارید و تراز عمودی را وسط تنظیم کنید. از اندازهٔ ۳۲ پیکسل شروع کنید و جای نقطه‌ها و حروف کشیده را ببینید. در Items یک تیتر کوتاه و یک تیتر بلند اضافه کنید. جهت حرکت را انتخاب و سرعت ۱۸۰ پیکسل بر ثانیه را امتحان کنید. برای سنجش جهت و خوانایی Play را بزنید. برای repeat گزینهٔ count، برای passes عدد ۱ و برای cycle seam گزینهٔ drain را انتخاب کنید تا انتهای هر دور، آخرین تیتر کاملاً بیرون برود.',
        'اختر لونًا داكنًا في Crawl Text ووسّط الحروف رأسيًا. ابدأ بحجم ٣٢ بكسل وافحص النقاط والحروف ذات الأجزاء النازلة. في Items أضف عنوانًا قصيرًا وآخر طويلًا. اختر اتجاه الحركة وجرّب سرعة ١٨٠ بكسل في الثانية. شغّلها للتحقق من الاتجاه وسهولة القراءة. اختر count ضمن repeat، وأدخل ١ في passes، واضبط cycle seam على drain حتى يخرج آخر عنوان بالكامل في نهاية الدورة.',
      ],
    ),
    heading(
      'Make the last headline trigger the exit',
      'شروع خروج با پایان آخرین تیتر',
      'بدء الخروج عند اكتمال آخر عنوان',
    ),
    steps(
      [
        'Click empty canvas space and open Playback. At Outro start click Set and drag the timeline marker to leave room for the clip’s exit before the active end. Set Hold start at the end of the opening, earlier than Outro start. In Auto-out choose Content-driven. Under Which content closes the graphic? check the Crawl alone. Leave the video unchecked even if you want its picture to loop.',
        'روی فضای خالی بوم کلیک کنید و Playback را باز کنید. کنار Outro start روی Set بزنید. نشانگر را طوری بگذارید که تا انتهای بازهٔ فعال، برای خروج ویدئو زمان بماند. Hold start را در پایان ورود و پیش از Outro start بگذارید. در حالت Auto-out، گزینهٔ Content-driven را انتخاب کنید. در فهرست Which content closes the graphic? فقط Crawl را علامت بزنید. حتی اگر می‌خواهید تصویرِ ویدئو تکرار شود، ویدئو را در این فهرست علامت نزنید.',
        'انقر موضعًا فارغًا في اللوحة وافتح Playback. اضغط Set بجوار Outro start واترك بين العلامة ونهاية النطاق النشط وقتًا يكفي لخروج المقطع. ضع Hold start في نهاية الدخول وقبل Outro start. اختر Auto-out ثم Content-driven. في قائمة Which content closes the graphic? حدّد Crawl وحده. اترك الفيديو غير محدد في هذه القائمة حتى عند الرغبة في تكرار صورته.',
      ],
      [
        'Select the video and press Follow composition. Its timing readout shows which part of the source is used for entry, hold and exit. The entrance uses the head of the AVI; the exit uses the matching duration at its tail. For example, at 25 fps, reserving 25 composition frames for the exit uses the last 1.00 s of this file (13.32–14.32 s), with outro delay at zero.',
        'ویدئو را انتخاب کنید و Follow composition را بزنید. مشخصات زمان‌بندی ویدئو نشان می‌دهد کدام بخشِ فایل برای ورود، مکث و خروج استفاده می‌شود. ورود از ابتدای AVI و خروج از انتهای آن خوانده می‌شود. مثلاً در پروژهٔ ۲۵ فریم بر ثانیه، اگر برای خروج ۲۵ فریم جا بگذارید و outro delay صفر باشد، یک ثانیهٔ آخر این فایل، از ۱۳٫۳۲ تا ۱۴٫۳۲ ثانیه، برای خروج پخش می‌شود.',
        'حدّد الفيديو واضغط Follow composition. تبيّن قراءة التوقيت أي جزء من الملف يُستخدم للدخول والثبات والخروج. يبدأ الدخول من أول AVI ويؤخذ الخروج من نهايته. في مشروع بمعدل ٢٥ إطارًا في الثانية، خصص مثلًا ٢٥ إطارًا للخروج مع outro delay يساوي صفرًا؛ عندها تُستخدم الثانية الأخيرة من الملف، من ١٣٫٣٢ إلى ١٤٫٣٢ ثانية.',
      ],
      [
        'Back in composition Playback, choose Freeze at stop to hold the settled artwork as the text scrolls. Verify that the displayed held frame is a readable, open strip. For continuous artwork motion choose Loop middle and tick the video under Repeat during Hold. That list chooses the motion to repeat. The separate content checklist still has only the crawl checked. Watch the end-to-start seam for a visible jump.',
        'به Playback ترکیب‌بندی برگردید. با Freeze at stop تصویرِ نوار هنگام عبور متن ثابت می‌ماند. بررسی کنید فریمی که برای مکث نشان داده می‌شود نوارِ باز و قابل‌خواندن باشد. برای حرکت مداومِ زمینه، Loop middle را بزنید و این بار در فهرست Repeat during Hold ویدئو را علامت بزنید. این فهرست برای تکرار حرکت است؛ در فهرست تعیین‌کنندهٔ پایان گرافیک همچنان فقط Crawl علامت دارد. لحظهٔ برگشت از انتها به ابتدای حلقه را ببینید تا پرش تصویر نداشته باشید.',
        'ارجع إلى Playback الخاص بالتركيبة. اختر Freeze at stop لتثبيت خلفية الشريط أثناء مرور النص، وافحص إطار الثبات للتأكد من أن الشريط مفتوح ومقروء. إذا أردت خلفية مستمرة الحركة فاختر Loop middle وحدّد الفيديو في Repeat during Hold. تضبط هذه القائمة العناصر التي تتكرر حركتها؛ وفي قائمة إنهاء الرسم يظل Crawl وحده محددًا. راقب نقطة الوصل عند عودة الحلقة إلى بدايتها للتحقق من سلاسة الصورة.',
      ],
      [
        'To keep the current video timing when the composition markers move, select the linked video and choose Detach. The Inspector shows Saved video timing. Choose Follow composition to link the clip again. To change where the middle repeats, move Hold start or Outro start in the composition and check the result in Rehearse.',
        'اگر می‌خواهید با جابه‌جایی نشانگرهای کامپوزیشن، زمان‌بندی فعلی ویدئو ثابت بماند، ویدئوی متصل را انتخاب کنید و Detach را بزنید. عبارت Saved video timing در Inspector نمایش داده می‌شود. برای اتصال دوباره، Follow composition را بزنید. برای تغییر محدودهٔ تکرار، Hold start یا Outro start را در کامپوزیشن جابه‌جا کنید و نتیجه را در Rehearse ببینید.',
        'للحفاظ على توقيت الفيديو الحالي عند تحريك علامات التركيبة، حدّد الفيديو المرتبط واختر Detach. تظهر عبارة Saved video timing في Inspector. اختر Follow composition لربط المقطع مجددًا. لتغيير نطاق التكرار، حرّك Hold start أو Outro start في التركيبة وراجع النتيجة في Rehearse.',
      ],
    ),
    heading(
      'Rehearse the complete result',
      'تمرین از ورود تا خروج',
      'تجربة الشريط من الدخول حتى الخروج',
    ),
    paragraph(
      'On the canvas transport enable Rehearse and press Play, or open Preview and Play. Allow the long headline to clear. The background should stay during both headlines, play its exit once and disappear. Lengthen the second headline and repeat: the exit should occur later without changing a marker. Then try Stop halfway through to see the operator-triggered exit. The timeline’s Preview loop only repeats the editing playhead.',
      'در کنترل‌های بوم، Rehearse و سپس Play را بزنید، یا Preview را باز و پخش کنید. بگذارید تیتر بلند کامل خارج شود. زمینه باید در تمام مدتِ هر دو تیتر بماند، خروجش را یک‌بار اجرا کند و از تصویر برود. تیتر دوم را بلندتر کنید و دوباره ببینید؛ بدون تغییر نشانگرها باید خروج دیرتر آغاز شود. یک بار هم وسط تیتر Stop را بزنید تا خروجِ دستی را ببینید. Preview loop در خط زمان فقط نشانگر ویرایش را تکرار می‌کند.',
      'في أدوات تشغيل اللوحة فعّل Rehearse واضغط Play، أو شغّل الرسم في Preview. انتظر حتى يغادر العنوان الطويل. يفترض أن تبقى الخلفية أثناء مرور العنوانين ثم تؤدي حركة الخروج مرة واحدة وتختفي. أطِل العنوان الثاني وجرّب مجددًا؛ ينبغي أن يتأخر الخروج من دون تغيير أي علامة. اختبر أيضًا Stop في منتصف العنوان لرؤية الخروج بأمر المشغّل. يكرر Preview loop في الخط الزمني مؤشر التحرير وحده.',
    ),
    paragraph(
      'If no text is visible, check the order of the rows, the crawl box and the text colour on the white strip. If the background leaves before the text, check the hold source and the last item. If it never leaves, look for an infinite crawl or a looping video checked as a closer. A background that sits still while headlines move can be the intended Freeze picture.',
      'اگر نوشته دیده نمی‌شود، ترتیب ردیف‌ها، جای کادر زیرنویس و رنگ متن روی نوار سفید را بررسی کنید. اگر زمینه زودتر از متن می‌رود، منبع پایان مکث و آخرین تیتر را بررسی کنید. اگر گرافیک هرگز خارج نمی‌شود، ببینید زیرنویس روی تکرار نامحدود مانده یا ویدئوی حلقه‌ای به‌عنوان تعیین‌کنندهٔ پایان علامت خورده است. ثابت‌ماندنِ تصویر زمینه هنگام حرکت تیترها در حالت Freeze طبیعی است.',
      'عند غياب النص افحص ترتيب الصفوف، وموضع صندوق النص، ولون الحروف فوق الشريط الأبيض. إذا غادرت الخلفية قبل النص فراجع مصدر نهاية الثبات وآخر عنوان. وإذا لم يغادر الرسم فتفقّد التكرار المستمر للشريط أو اختيار فيديو متكرر ضمن عناصر إنهاء الرسم. ثبات الخلفية مع استمرار حركة العناوين هو السلوك المتوقع في Freeze.',
    ),
  );

  topic(
    'effects',
    'animation',
    [
      'Choose effects for pages, plates and Focus',
      'انتخاب افکت صفحه، قاب و فوکوس',
      'اختيار مؤثرات الصفحات والإطارات والتركيز',
    ],
    paragraph(
      'First identify what changes. Turning a Sequence page replaces content inside one element. Selecting a preset moves the plates on the canvas. Focusing a plate changes the view of a preset. Each action has its own controls and units.',
      'ابتدا مشخص کنید چه چیزی تغییر می‌کند. ورق زدن Sequence محتوای داخل یک عنصر را عوض می‌کند. انتخاب پریست می‌تواند چند قاب را جابه‌جا کند. فوکوس، نمای یک قاب در پریست را تغییر می‌دهد. هر کدام تنظیمات و واحد زمان خودش را دارد.',
      'حدّد أولًا ما الذي سيتغيّر. يقلب Sequence المحتوى داخل عنصر واحد. يؤدي اختيار إعداد مسبق إلى إعادة ترتيب الإطارات، ويغيّر التركيز طريقة عرض إطار منه. لكل عملية ضوابطها ووحدة زمنها.',
    ),
    reference(
      [
        'Sequence · Crossfade / Fade out, fade in',
        'Crossfade blends outgoing and incoming pages at once. Fade out, fade in finishes the exit before the entrance. The four drift variants combine a crossfade with the new page drifting from the left, right, top or bottom.',
        'در Crossfade هم‌زمان با محو شدن صفحهٔ قبلی، صفحهٔ بعد نمایان می‌شود. در Fade out, fade in ابتدا خروج تمام می‌شود. چهار حالت Drift همراه محو شدن، صفحهٔ بعد را از چپ، راست، بالا یا پایین وارد می‌کنند.',
        'يمزج Crossfade خروج الصفحة القديمة ودخول الجديدة في الوقت نفسه. في Fade out, fade in يكتمل الخروج قبل الدخول. تضيف خيارات Drift الأربعة حركة للصفحة الواردة من اليسار أو اليمين أو الأعلى أو الأسفل.',
      ],
      [
        'Sequence · Push / Slide / Cut / Custom',
        'Push moves both pages together in the chosen direction. Slide sends the old page away before the new one enters. Cut swaps instantly. Set in, out and timing independently to make a custom combination. Transition time is in seconds; dwell controls reading time between turns.',
        'Push دو صفحه را هم‌زمان در جهت انتخابی حرکت می‌دهد. در Slide صفحهٔ قبلی خارج و سپس بعدی وارد می‌شود. Cut جابه‌جایی فوری است. برای ترکیب دلخواه، in، out و timing را جدا تنظیم کنید. Transition time بر حسب ثانیه است. dwell فرصت خواندن بین دو تعویض را تعیین می‌کند.',
        'يحرّك Push الصفحتين معًا في الاتجاه المحدد. في Slide تغادر الصفحة السابقة قبل دخول اللاحقة. يبدّل Cut فورًا. اضبط in وout وtiming كلًا على حدة لصنع حركة مخصصة. تُقاس Transition time بالثواني، وتحدد dwell زمن قراءة الصفحة بين انتقالين.',
      ],
      [
        'Upcoming Programs · Entrance and exit / Next motion',
        'Entrance and Exit apply when the overall graphic appears and leaves. Together moves all cards as a group; Staggered cards offsets their starts. Next motion applies between pages. Choose Page effect for a whole-page change, or Exit then enter to tune the outgoing and arriving cards independently.',
        'در Upcoming Programs گزینه‌های Entrance و Exit برای ورود و خروج کل گرافیک‌اند. Together کارت‌ها را یکجا حرکت می‌دهد و Staggered cards شروع کارت‌ها را با فاصله می‌چیند. Next motion برای تعویض صفحه است. با Page effect تمام صفحه یک افکت دارد و در Exit then enter می‌توانید خروج و ورود کارت‌ها را جدا طراحی کنید.',
        'يتحكم Entrance وExit في بدء رسم البرامج القادمة وانتهائه. يحرّك Together البطاقات معًا، بينما يوزع Staggered cards بداياتها على الزمن. يخص Next motion الانتقال بين الصفحات. اختر Page effect لتغيير الصفحة كاملة أو Exit then enter لضبط خروج البطاقات ودخولها بصورة مستقلة.',
      ],
      [
        'Preset effect',
        'With a preset selected, Preset motion sets the movement into it. Cut is immediate; Linear is constant; Ease in, Ease out and Ease in/out vary acceleration. Bounce adds a rebound and Elastic a spring-like settle. Fade adds an opacity change. Set Duration (ms) and the arriving/departing directions where available. Use console setting delegates the choice to CG Control.',
        'با انتخاب پریست، Preset motion حرکت ورود به آن را تعیین می‌کند. Cut فوری و Linear با سرعت ثابت است. Ease in و Ease out شتاب ابتدا یا انتها را تغییر می‌دهند و Ease in/out هر دو را. Bounce جهش و Elastic نوسانی شبیه فنر دارد. Fade شفافیت را هم تغییر می‌دهد. Duration بر حسب میلی‌ثانیه است. جهت ورود و خروج قاب‌ها را در گزینه‌های مربوط بگذارید. Use console setting انتخاب را به CG Control می‌سپارد.',
        'عند اختيار إعداد مسبق يحدد Preset motion حركة الانتقال إليه. Cut فوري وLinear ثابت السرعة. تغيّر خيارات Ease التسارع عند البداية أو النهاية أو كليهما. يضيف Bounce ارتدادًا ويضيف Elastic اهتزازًا شبيهًا بالنابض. يغيّر Fade العتامة أيضًا. اضبط Duration بالمللي ثانية واتجاهات الإطارات الداخلة والخارجة حيث تتوفر. يترك Use console setting الاختيار إلى CG Control.',
      ],
      [
        'Focus effects',
        'Assign each base plate a destination preset, choose Create solo preset when available, or set Off. Focus and Return motion governs entry and return. Switch focused plate governs a direct jump to a second focused plate and can inherit that motion, cut, fade, push or slide over. Direction applies to Push and Slide over.',
        'برای هر قابِ پایه، پریست مقصد فوکوس را مشخص کنید. در صورت وجود، با Create solo preset پریست تک‌قاب بسازید یا با Off فوکوس را خاموش کنید. Focus and Return motion برای رفت و برگشت است. Switch focused plate رفتار رفتن مستقیم از فوکوس یک قاب به قاب دیگر را تعیین می‌کند. می‌تواند همان حرکت، Cut، Fade، Push یا Slide over باشد. دو گزینهٔ آخر جهت هم دارند.',
        'اختر إعداد وجهة لكل إطار أساسي، أو أنشئ إعدادًا منفردًا عبر Create solo preset حين يتاح، أو اختر Off. يحدد Focus and Return motion حركة الدخول والعودة. يحدد Switch focused plate الانتقال مباشرة من إطار مركّز إلى آخر، مع إمكان وراثة الحركة أو اختيار القطع أو التلاشي أو الدفع أو الانزلاق فوق الصورة. يمكن ضبط الاتجاه مع Push وSlide over.',
      ],
    ),
    heading(
      'Try the same turn with two settings',
      'یک تعویض را با دو تنظیم مقایسه کنید',
      'جرّب انتقالًا واحدًا بإعدادين',
    ),
    steps(
      [
        'In a Sequence with two items enable operator steps, select manual advance and set Crossfade with a transition time of 0.4 s. In Preview press Play then Next. Both pages are briefly visible.',
        'در سکانسی با دو آیتم، operator steps را روشن کنید، advance را روی manual بگذارید و Crossfade با مدت ۰٫۴ ثانیه انتخاب کنید. در Preview ابتدا Play و سپس Next را بزنید. دو صفحه مدتی کوتاه با هم دیده می‌شوند.',
        'في تسلسل بعنصرين فعّل operator steps واختر manual للحقل advance واضبط Crossfade على ٠٫٤ ثانية. في Preview اضغط Play ثم Next. ستظهر الصفحتان متداخلتين فترة وجيزة.',
      ],
      [
        'Set Cut and repeat. The second page replaces the first immediately. If Next does nothing, check the element’s operator steps switch and whether a second item exists.',
        'همان کار را با Cut تکرار کنید. صفحهٔ دوم فوراً جای اول را می‌گیرد. اگر Next عمل نمی‌کند، operator steps و وجود آیتم دوم را بررسی کنید.',
        'أعد التجربة مع Cut. تحل الصفحة الثانية محل الأولى فورًا. إذا لم يستجب Next فتحقق من تفعيل operator steps ووجود عنصر ثانٍ.',
      ],
    ),
  );

  topic(
    'steps',
    'animation',
    [
      'Countdown Steps: show a warning at ten seconds',
      'نمایش هشدار در ده ثانیهٔ آخر با Steps شمارش معکوس',
      'إظهار تنبيه في الثواني العشر الأخيرة باستخدام Steps',
    ],
    paragraph(
      'A countdown can change several elements when the remaining time crosses a threshold. For an event opener you might show an amber clock at one minute, then a red clock and a warning at ten seconds. Each step can change multiple properties.',
      'با رسیدن شمارش معکوس به یک زمان مشخص می‌توانید چند عنصر را هم‌زمان تغییر دهید. مثلاً یک دقیقه مانده به شروع برنامه، ساعت زرد شود و در ده ثانیهٔ آخر، قرمز شود و متن هشدار ظاهر شود. هر مرحله می‌تواند چند تغییر داشته باشد.',
      'يمكن للعد التنازلي تغيير عدة عناصر عند بلوغ وقت محدد. قبل الحدث بدقيقة مثلًا تتحول الساعة إلى اللون الكهرماني، وفي الثواني العشر الأخيرة تصبح حمراء ويظهر تنبيه. تقبل كل مرحلة عدة تغييرات.',
    ),
    steps(
      [
        'Add a Clock in countdown mode and a text element named Warning. Select the countdown, expand Steps in its Inspector and open the Steps editor. The 60 / 30 / 10 min preset is a quick way to study a finished three-threshold setup. Apply it before making your own edits because it replaces the step list.',
        'یک Clock در حالت countdown و یک متن به نام «هشدار» بسازید. ساعت را انتخاب کنید، بخش Steps را باز کنید و وارد ویرایشگر آن شوید. برای آشنایی می‌توانید الگوی ۶۰، ۳۰ و ۱۰ دقیقه را ببینید. اگر از آن استفاده می‌کنید، پیش از ویرایش‌های خودتان باشد چون جای مراحل موجود را می‌گیرد.',
        'أضف Clock في وضع العد التنازلي وعنصر نص باسم «تنبيه». حدّد الساعة وافتح محرر Steps من خصائصها. يمكنك دراسة الإعداد الجاهز لعتبات ٦٠ و٣٠ و١٠ دقائق. طبّقه قبل تخصيص خطواتك لأنه يستبدل قائمة المراحل.',
      ],
      [
        'Choose Add step. Give it a name such as Final ten. Set when to 10, unit to s and side to or less remain. Under Changes add the clock’s text color and choose red. Add a second change for Warning, select visibility and Show. Give Warning an initial hidden state, for example in Before first, so its appearance is visible.',
        'با Add step یک مرحله به نام «ده ثانیهٔ آخر» اضافه کنید. در when عدد ۱۰، در unit گزینهٔ s و در side گزینهٔ or less remain را بگذارید. در Changes برای متن ساعت رنگ قرمز انتخاب کنید. تغییر دیگری برای متن هشدار بسازید و visibility را روی Show بگذارید. در وضعیت اولیه، مثلاً در Before first، هشدار را پنهان کنید تا هنگام رسیدن به مرحله ظاهر شود.',
        'أضف مرحلة عبر Add step وسمّها «الثواني الأخيرة». أدخل ١٠ في when واختر s للوحدة وor less remain للجهة. أضف ضمن Changes تغييرًا للون نص الساعة واختر الأحمر. أضف تغييرًا ثانيًا لعنصر التنبيه يضبط visibility على Show. أخفِ التنبيه في حالته الأولى، مثل Before first، حتى يظهر عند دخول المرحلة.',
      ],
      [
        'Choose Cut for an immediate change or Fade and enter the duration in ms. On the Rehearse strip select the named step. Verify the digits and warning together, then choose Live to return to the countdown. Done closes the editor; changes are already recorded.',
        'برای تغییر آنی Cut را بزنید یا Fade را با مدت بر حسب میلی‌ثانیه انتخاب کنید. در نوار Rehearse نام مرحله را بزنید تا رنگ ساعت و هشدار را با هم ببینید. با Live به شمارش واقعی برگردید. تغییرات همان موقع ثبت می‌شوند و Done ویرایشگر را می‌بندد.',
        'اختر Cut للتبديل الفوري أو Fade وأدخل المدة بالمللي ثانية. من شريط Rehearse اختر اسم المرحلة للتحقق من لون الأرقام والتنبيه معًا، ثم اضغط Live للعودة إلى العد الفعلي. تُحفظ التعديلات أثناء العمل ويغلق Done المحرر.',
      ],
    ),
    reference(
      [
        'Changes',
        'Pick an element, then an offered property and a value. Typical targets are visibility, opacity, available text/fill/stroke colors, blink, or the asset of an image element. For a nested composition, Show/Hide can trigger its authored entrance/exit. A nested composition with its own step countdown governs its own elements.',
        'عنصر، ویژگی ارائه‌شده برای آن و مقدار را به‌ترتیب انتخاب کنید. گزینه‌ها می‌توانند نمایش، شفافیت، رنگ متن یا داخل و حاشیه، چشمک‌زدن یا فایل تصویر باشند. نمایش و پنهان‌کردن یک ترکیب‌بندی تو‌در‌تو می‌تواند ورود و خروج خودش را اجرا کند. اگر در آن ترکیب‌بندی ساعتِ دارای Steps وجود داشته باشد، همان ساعت عناصر داخلی‌اش را کنترل می‌کند.',
        'اختر العنصر، ثم إحدى خصائصه المتاحة، ثم القيمة. تشمل الخيارات الظهور والعتامة وألوان النص والتعبئة والحدود والوميض وصورة العنصر. يمكن أن يُشغّل إظهار تركيبة متداخلة أو إخفاؤها حركتي الدخول والخروج الخاصتين بها. إذا كان للتركيبة المتداخلة عد تنازلي بمراحل مستقلة فهو الذي يتحكم بعناصرها.',
      ],
      [
        'Blink → On / Timed / Off',
        'Countdown steps follow time order. To alert viewers at zero, add a blink change to At zero. Choose Timed and set Duration to 3 s and Period (full cycle) to 1000 ms for three cycles. On continues until another change stops it. Off stops the effect.',
        'مرحله‌ها به ترتیب زمان اجرا می‌شوند. برای هشدار لحظهٔ صفر، در At zero تغییر blink را اضافه کنید. Timed را انتخاب کنید، Duration را ۳ ثانیه و Period (full cycle) را ۱۰۰۰ میلی‌ثانیه بگذارید تا سه چرخه ببینید. On چشمک را تا تغییر بعدیِ این ویژگی ادامه می‌دهد و Off آن را متوقف می‌کند.',
        'تتبع الخطوات ترتيب الوقت. للتنبيه عند الصفر أضف تغيير blink إلى At zero. اختر Timed واضبط Duration على ٣ ثوانٍ وPeriod (full cycle) على ١٠٠٠ مللي ثانية لثلاث دورات. يستمر On حتى تغيّر الخاصية من جديد، ويوقف Off الوميض.',
      ],
      [
        'Effect → Alternate color',
        'Show/Hide switches visibility. To keep lettering legible throughout, choose Alternate color where available, select the Color property and pick the second colour. The text alternates between its current colour and your choice, then returns to its current colour. Test in Live at the deadline.',
        'Show/Hide عنصر را پنهان و دوباره نمایان می‌کند. برای اینکه نوشته همیشه خوانا بماند، اگر Alternate color در دسترس است آن را انتخاب کنید. در Color property ویژگی رنگ و سپس رنگ دوم را تعیین کنید. متن بین دو رنگ جابه‌جا می‌شود و در پایان به رنگ جاری برمی‌گردد. نتیجه را در حالت Live هنگام رسیدن موعد ببینید.',
        'يُخفي Show/Hide العنصر ويُظهره بالتناوب. لبقاء الكتابة مقروءة اختر Alternate color عند توفره. حدّد الخاصية في Color property ثم اختر اللون الثاني. يتناوب النص بين اللون الحالي واللون المختار ثم يعود إلى لونه الحالي. اختبر ذلك في Live عند حلول الموعد.',
      ],
      [
        'Changes / Period (full cycle)',
        'Each element’s changes appear together. Edit or remove an individual change in its row. Set a period from 400 to 10000 ms independently of Duration. Reduced motion keeps the element steady.',
        'تغییرات هر عنصر در یک ردیف قرار می‌گیرند. هر تغییر را جداگانه ویرایش یا حذف کنید. زمان هر چرخه را مستقل از مدت کل، از ۴۰۰ تا ۱۰٬۰۰۰ میلی‌ثانیه تنظیم کنید. در حالت کاهش حرکت، عنصر ثابت می‌ماند.',
        'تجتمع تغييرات كل عنصر في صف واحد. عدّل كل تغيير أو احذفه على حدة. اضبط زمن الدورة بين ٤٠٠ و١٠٬٠٠٠ مللي ثانية بشكل مستقل عن المدة الكلية. عند تفعيل تقليل الحركة يبقى العنصر ثابتاً.',
      ],
      [
        'At zero / After zero',
        'Use At zero for an exact zero event. After zero chooses Hold at zero, Count past zero, Hide the digits or Close the graphic. For the countdown to close the whole graphic it must be an enabled driver of a content-driven hold. Check the status if the graphic remains visible.',
        'برای تغییر دقیقاً در لحظهٔ صفر از At zero استفاده کنید. After zero تعیین می‌کند ساعت روی صفر بایستد، از صفر بگذرد، ارقام پنهان شوند یا گرافیک بسته شود. برای بسته شدن کل گرافیک، در تنظیمات Content-driven باید این ساعت از عناصر تعیین‌کنندهٔ پایان مکث باشد. اگر گرافیک می‌ماند، وضعیت آن گزینه را بررسی کنید.',
        'استخدم At zero لتنفيذ تغيير لحظة الوصول إلى الصفر. يحدد After zero تثبيت الصفر أو مواصلة العد بعده أو إخفاء الأرقام أو إغلاق الرسم. لإغلاق الرسم بأكمله يجب أن تكون الساعة عنصرًا مفعلًا يتحكم بنهاية الثبات في وضع Content-driven. راجع هذه الحالة إذا بقي الرسم ظاهرًا.',
      ],
      [
        'Rehearse ×10 / ×60 / ×600',
        'In Preview, acceleration starts from the current real time on Play. Choose a future deadline to observe a crossing or use Show step for an immediate visual check. Setting a past deadline does not create a new countdown.',
        'در Preview با Play زمانِ شبیه‌سازی از ساعت فعلی شروع می‌شود. برای دیدن عبور از آستانه، موعدی در آینده بگذارید یا با Show step مستقیماً شکل آن مرحله را ببینید. موعدِ گذشته با افزایش سرعت به آینده منتقل نمی‌شود.',
        'يبدأ تسريع الوقت في Preview من الساعة الفعلية عند الضغط على Play. حدّد موعدًا في المستقبل لمشاهدة عبور العتبة أو استخدم Show step لفحص الشكل فورًا. لا يعيد التسريع الموعد الماضي إلى المستقبل.',
      ],
    ),
  );

  topic(
    'bindings',
    'data',
    [
      'Make a field editable in CG Control',
      'قابل‌ویرایش کردن یک فیلد در CG Control',
      'إتاحة تعديل حقل في CG Control',
    ],
    paragraph(
      'A data key connects the operator’s form to a specific piece of the drawing. For a guest strap, expose the guest’s name while keeping the type size, position and station logo under the designer’s control.',
      'کلید داده، یک ورودی در فرم اپراتور را به بخشی از گرافیک وصل می‌کند. برای معرفی مهمان، نام او را در اختیار اپراتور بگذارید و اندازهٔ نوشته، موقعیت و نشان شبکه را خودتان در طراحی حفظ کنید.',
      'يربط مفتاح البيانات إدخالًا في نموذج المشغّل بجزء معين من الرسم. في شريط تعريف الضيف اجعل الاسم قابلًا للتحرير، واحتفظ بحجم الخط والموضع وشعار القناة ضمن التصميم.',
    ),
    steps(
      [
        'On the canvas add Text for the name. Select it, open Dynamic / Data and enter <code>guestName</code> in Data key. Commit with Enter or by leaving the control. Give Title the operator-friendly label Guest name, enter a sample Value and add a Description if spelling or formatting matters.',
        'در بوم یک متن برای نام بسازید و انتخابش کنید. در بخش Dynamic / Data عبارت <code>guestName</code> را در Data key وارد کنید و با Enter یا خروج از فیلد ثبت کنید. در Title بنویسید «نام مهمان»، در Value یک نام نمونه بگذارید و اگر نحوهٔ نوشتن اهمیت دارد، در Description توضیح بدهید.',
        'أضف نصًا لاسم الضيف وحدده على اللوحة. في Dynamic / Data اكتب <code>guestName</code> في Data key وثبّته بالضغط على Enter أو بمغادرة الحقل. اكتب «اسم الضيف» في Title وأدخل اسمًا تجريبيًا في Value وتعليمات الإملاء عند الحاجة في Description.',
      ],
      [
        'Open Variables and locate guestName. Check the Title and its binding to the name element. In Preview press Play with the sample value. While the graphic is playing, enter another name and press Update all. The replacement should occupy exactly the same position and style.',
        'تب Variables را باز کنید و عنوان و اتصال فیلد guestName به عنصرِ نام را ببینید. در Preview با نام نمونه Play را بزنید. هنگام پخش، نام دیگری وارد کنید و Update all را بزنید. نام جدید باید با همان سبک و در همان جای قبلی ظاهر شود.',
        'افتح Variables وابحث عن guestName، وتحقق من العنوان وربطه بعنصر الاسم. في Preview اضغط Play لعرض الاسم التجريبي، ثم أدخل اسمًا آخر أثناء التشغيل واضغط Update all. يجب أن يظهر الاسم الجديد في الموضع نفسه وبنمط الكتابة نفسه.',
      ],
      [
        'Try the longest name the operator is likely to enter. If the text clips or wraps poorly, adjust the text box, its typography or the length limit before exporting. Verify with a sample containing Persian or Arabic together with Latin letters.',
        'بلندترین نام محتمل را هم امتحان کنید. اگر متن بریده شد یا بد شکست، پیش از خروجی گرفتن کادر، سبک متن یا محدودیت طول را اصلاح کنید. نمونه‌ای با نام فارسی یا عربی و حروف لاتین هم بررسی کنید.',
        'جرّب أطول اسم متوقع. إذا قُصّ النص أو توزعت كلماته بصورة غير مناسبة فعدّل صندوق النص أو تنسيقه أو الحد الأقصى للطول قبل التصدير. اختبر أيضًا قيمة تجمع العربية أو الفارسية والأحرف اللاتينية.',
      ],
    ),
    reference(
      [
        'Key / Title / Description / Required',
        'The key identifies the field in data; Title and Description tell the operator what to enter. Required marks a mandatory value. Reuse an unbound compatible field through the key suggestions if reconnecting an existing form. Two elements claiming the same convenience key cause a conflict.',
        'کلید شناسهٔ فیلد در داده است. Title و Description به اپراتور می‌گویند چه بنویسد. Required مقدار را الزامی می‌کند. اگر می‌خواهید فرم قبلی را دوباره وصل کنید، از پیشنهادهای کلید یک فیلدِ سازگار و آزاد را بردارید. استفاده از یک کلیدِ متعلق به عنصر دیگر باعث تداخل می‌شود.',
        'المفتاح معرّف الحقل في البيانات، وTitle وDescription يشرحان للمشغّل ماذا يدخل. يجعل Required القيمة إلزامية. لإعادة وصل نموذج سابق اختر حقلًا متوافقًا غير مربوط من الاقتراحات. يؤدي استخدام مفتاح مملوك أصلًا لعنصر آخر إلى تعارض.',
      ],
      [
        'Text / Multiline / Pattern',
        'Set minimum and maximum length for text. Enable Multiline for paragraphs. Use Pattern for a known format or a custom regex and test both a valid and an invalid example. Keep the default valid under your new limits.',
        'حداقل و حداکثر طول متن را تعیین کنید. برای چند سطر Multiline را فعال کنید. با Pattern یک قالب آماده یا عبارت منظم دلخواه بدهید و یک نمونهٔ معتبر و نامعتبر را امتحان کنید. مقدار پیشفرض هم باید در محدودهٔ مجاز باشد.',
        'اضبط الحدين الأدنى والأقصى لطول النص، وفعّل Multiline للفقرات. استخدم Pattern لتنسيق جاهز أو تعبير نمطي مخصص واختبر مثالًا صالحًا وآخر مرفوضًا. تأكد من صلاحية القيمة الافتراضية بعد تطبيق القيود.',
      ],
      [
        'Number / Choice list',
        'Use Number for a score. Allowed values accepts any number, an explicit choice list or custom minimum, maximum and increment. Numeric aliases display words while retaining a number for rules. A text Choice list presents the configured choices instead of free typing.',
        'برای امتیاز، Number را انتخاب کنید. در Allowed values می‌توانید همهٔ اعداد، فهرست مقادیر یا حداقل و حداکثر و گام افزایش را تعیین کنید. نام نمایشیِ انتخاب عددی برای اپراتور کلمه نشان می‌دهد ولی مقدار برای Rules عدد می‌ماند. Choice list متنی، گزینه‌های مشخصی برای انتخاب می‌دهد.',
        'اختر Number للنتيجة الرقمية. يتيح Allowed values قبول أي رقم أو قائمة أرقام محددة أو حدودًا وخطوة زيادة مخصصة. تعرض الأسماء البديلة وصفًا للمشغّل مع بقاء القيمة رقمية للقواعد. أما Choice list النصية فتعرض اختيارات معدّة مسبقًا.',
      ],
      [
        'Operator control · Image',
        'For a bound image choose Allowed images for a curated set, Browse Windows for a file picker, or the combined option. Try the actual image proportions in Preview and check fit in its box.',
        'برای تصویرِ متصل، با Allowed images فهرست تأییدشده بسازید. Browse Windows انتخاب فایل را ممکن می‌کند و گزینهٔ ترکیبی هر دو را می‌دهد. نسبت واقعی تصویرها و نحوهٔ پر شدن کادر را در Preview بررسی کنید.',
        'للصور المرتبطة اختر Allowed images لقائمة معتمدة أو Browse Windows لمتصفح الملفات أو الخيار الجامع. اختبر أبعاد الصور الحقيقية وطريقة احتوائها في صندوقها داخل Preview.',
      ],
      [
        'Unbind / Bind from canvas / Delete',
        'Unbind detaches the field from its targets but keeps the field. Bind from canvas highlights compatible targets; select one or cancel the operation. Delete removes the variable and its bindings. Review nested composition groups when two instances use the same child field name.',
        'Unbind اتصال فیلد به مقصدهایش را برمی‌دارد و فیلد باقی می‌ماند. با Bind from canvas مقصد سازگار در بوم مشخص می‌شود؛ آن را انتخاب کنید یا از اتصال خارج شوید. Delete متغیر و اتصال‌هایش را حذف می‌کند. اگر دو نمونه از یک ترکیب‌بندی، فیلد هم‌نام دارند، گروه مربوط به همان نمونه را باز کنید.',
        'يفصل Unbind الحقل عن وجهاته مع الاحتفاظ به. يبرز Bind from canvas الأهداف المتوافقة على اللوحة، فاختر هدفًا أو ألغِ العملية. يحذف Delete المتغير وروابطه. راجع مجموعة النسخة المناسبة عندما تستخدم نسختان من تركيبة داخلية اسم الحقل نفسه.',
      ],
    ),
  );

  topic(
    'rules',
    'data',
    [
      'Use an input value to show a warning',
      'نمایش هشدار بر اساس مقدار ورودی با Rules',
      'إظهار تنبيه تبعًا لقيمة الإدخال باستخدام Rules',
    ],
    paragraph(
      'A rule checks an input when data is applied, including the first set of defaults. For example, show a red badge when a score is high even if the operator only edits the number.',
      'Rule هنگام اعمال داده، حتی هنگام خواندن مقادیر اولیه، ورودی را بررسی می‌کند. مثلاً اپراتور فقط امتیاز را عوض کند و وقتی از حدی بالاتر رفت، خود گرافیک نشان قرمز را نمایش دهد.',
      'تفحص القاعدة الإدخال عند تطبيق البيانات، بما فيها القيم الافتراضية عند البداية. يمكنك مثلًا إظهار شارة حمراء لنتيجة مرتفعة بينما يكتفي المشغّل بتعديل الرقم.',
    ),
    steps(
      [
        'Create a text element with data key <code>score</code>, set its Field type to number and set its default to 5. Draw a rectangle for a badge and give it a neutral authored fill.',
        'یک متن با کلید <code>score</code> بسازید. Field type را روی number و مقدار اولیه را روی ۵ بگذارید. برای نشان یک مستطیل بکشید و رنگ عادی آن را خنثی انتخاب کنید.',
        'أنشئ نصًا بمفتاح <code>score</code>، واختر number لنوع الحقل و٥ قيمة افتراضية. ارسم مستطيلًا للشارة واختر له لون تعبئة محايدًا.',
      ],
      [
        'Select the rectangle. Open its Value rules editor, choose score as input and Add rule. Set comparison to at least, value to 10, effect to fill color and choose red. Close with Done.',
        'مستطیل را انتخاب و ویرایشگر Value rules آن را باز کنید. ورودی را score بگذارید و Add rule را بزنید. در comparison گزینهٔ at least، در value عدد ۱۰ و در effect گزینهٔ fill color با رنگ قرمز را انتخاب کنید. با Done ببندید.',
        'حدّد المستطيل وافتح محرر Value rules، واختر score إدخالًا واضغط Add rule. اختر at least للمقارنة والقيمة ١٠، ثم fill color للتأثير واختر الأحمر. أغلق عبر Done.',
      ],
      [
        'In Preview play the graphic and send values 9, 10 and 8 using Update all. The badge should show its original fill, then red at the boundary, then the original fill again. A return to the original appearance is part of the test.',
        'در Preview گرافیک را پخش کنید. با Update all به ترتیب ۹، ۱۰ و ۸ را اعمال کنید. نشان باید اول رنگ معمول، در ۱۰ رنگ قرمز و در ۸ دوباره رنگ معمول را بگیرد. بازگشت به رنگ اولیه هم بخشی از آزمون است.',
        'شغّل الرسم في Preview وأرسل القيم ٩ ثم ١٠ ثم ٨ عبر Update all. يجب أن ترى اللون الأصلي، ثم الأحمر عند الحد، ثم اللون الأصلي مجددًا. اختبر العودة إلى الحالة الأصلية أيضًا.',
      ],
    ),
    reference(
      [
        'Comparison',
        'Equals and does not equal test a specific value. Numeric comparisons include less than, at most, greater than, at least and between. Between includes its two endpoints. With a numeric choice list, select its named alias and the comparison uses its stored numeric value.',
        'equals و does not equal برای برابری و نابرابری‌اند. برای عدد می‌توانید کوچک‌تر، حداکثر، بزرگ‌تر، حداقل یا between را برگزینید. در between دو سر بازه هم حساب می‌شوند. در فهرست عددی، نام گزینه را انتخاب می‌کنید و مقایسه با عدد ذخیره‌شده انجام می‌شود.',
        'يختبر equals وdoes not equal المساواة وعدم المساواة. تشمل المقارنات العددية أصغر من وعلى الأكثر وأكبر من وعلى الأقل وبين حدين. يشمل between طرفي النطاق. في قائمة الأرقام ذات الأسماء البديلة تعتمد المقارنة الرقم المخزّن.',
      ],
      [
        'Effect / order',
        'Available effects depend on the target: visibility, text/background/fill/stroke color or picture. Rules are evaluated top to bottom. The first matching rule for each target property wins. Place a narrow exception above a broad rule affecting the same property.',
        'اثرهای مجاز به عنصر بستگی دارند؛ نمایش، رنگ متن، زمینه، داخل یا حاشیه و تغییر تصویر از جمله آن‌ها هستند. قواعد از بالا خوانده می‌شوند. برای هر ویژگی، اولین قاعده‌ای که شرطش برقرار است اثر می‌کند. استثنای محدود را بالاتر از قاعدهٔ کلی همان ویژگی بگذارید.',
        'تتبع التأثيرات نوع العنصر، مثل الظهور وألوان النص والخلفية والتعبئة والحدود أو الصورة. تُقرأ القواعد من أعلى إلى أسفل وتسري أول قاعدة مطابقة لكل خاصية. ضع الاستثناء الأكثر تحديدًا فوق القاعدة العامة التي تغير الخاصية نفسها.',
      ],
      [
        'Input missing',
        'The editor offers scalar fields from the target composition. Create the input first. If a referenced key is removed, reconnect an existing compatible input and rehearse again. Lists of rows are edited through their list controls.',
        'ویرایشگر، فیلدهای تک‌مقداری همان ترکیب‌بندی را ارائه می‌دهد. ابتدا ورودی را بسازید. اگر کلید حذف شده، دوباره یک ورودی سازگار انتخاب و آزمون را تکرار کنید. فهرست ردیف‌ها از کنترل مخصوص فهرست ویرایش می‌شود.',
        'يعرض المحرر حقول القيم المفردة من التركيبة التي ينتمي إليها الهدف. أنشئ الإدخال أولًا. إذا حُذف المفتاح فأعد اختيار إدخال متوافق وجرّب مجددًا. تُعدّل قوائم الصفوف بأدوات القائمة الخاصة بها.',
      ],
    ),
  );

  topic(
    'file-data',
    'data',
    [
      'Connect a crawl or a text field to a shared file',
      'اتصال زیرنویس متحرک یا متن به فایل مشترک',
      'ربط شريط الأخبار أو النص بملف مشترك',
    ],
    paragraph(
      'For a daily bulletin the newsroom can edit a shared file and the operator can reload it. Determine who may edit the value and who may replace the source file. These are two separate permissions.',
      'برای بولتن روزانه، تحریریه می‌تواند فایل مشترک را ویرایش کند و اپراتور آن را دوباره بخواند. مشخص کنید چه کسی اجازهٔ تغییر مقدار و چه کسی اجازهٔ تعویض خود فایل را دارد. این دو مجوز جدا هستند.',
      'في النشرة اليومية تستطيع غرفة الأخبار تحرير ملف مشترك ويعيد المشغّل تحميله. حدّد من يحق له تحرير القيمة ومن يحق له استبدال الملف نفسه. هاتان صلاحيتان مستقلتان.',
    ),
    examples([
      [
        'headlines-pipe.txt',
        [
          'Download the three-headline text file',
          'دریافت فایل متنی سه تیتر',
          'تنزيل ملف النص الذي يتضمن ثلاثة عناوين',
        ],
      ],
    ]),
    heading(
      'Turn one line into three scrolling headlines',
      'تبدیل یک خط فایل به سه تیتر متحرک',
      'تحويل سطر واحد إلى ثلاثة عناوين متحركة',
    ),
    paragraph(
      'Save headlines-pipe.txt in the station’s shared files folder or a test folder with the same file name. Open it in a text editor. There are three Persian headlines on one line, with a vertical bar between them. In the bound Crawl’s file preview, choose pipe under File delimiter. The parsed list should have three entries. A new line, the initial default, yields one entry for this file. Empty entries and whitespace around each entry are discarded.',
      'فایل headlines-pipe.txt را در پوشهٔ فایل‌های مشترک ایستگاه یا در پوشهٔ آزمایشی با همین نام ذخیره کنید و با ویرایشگر متن باز کنید. سه تیتر فارسی در یک خط با علامت | از هم جدا شده‌اند. در پیش‌نمایش فایلِ Crawl، از File delimiter گزینهٔ pipe را انتخاب کنید. در فهرست نتیجه باید سه تیتر ببینید. با مقدار اولیهٔ new line همین فایل یک تیتر می‌شود. ورودی خالی و فاصله‌های ابتدا و انتهای هر تیتر حذف می‌شوند.',
      'احفظ headlines-pipe.txt في مجلد الملفات المشتركة للمحطة أو في مجلد تجريبي بالاسم نفسه وافتحه في محرّر نص. يضم ثلاثة عناوين فارسية في سطر واحد يفصل بينها الرمز |. في معاينة ملف Crawl اختر pipe ضمن File delimiter؛ يجب أن تظهر ثلاثة بنود. يعطي الخيار الابتدائي new line بندًا واحدًا لهذا الملف. تُحذف البنود الفارغة والمسافات على طرفي كل بند.',
    ),
    paragraph(
      'In the Crawl Inspector choose a visible text separator such as •, set repeat to count and passes to 1, then Play in Preview. You should read three headlines separated by bullets. The pipe only split the source file. Replace the last headline in the file, save and Reload in the file preview; check the new third item. Manage delimiters… lets you name a literal separator, for example two vertical bars for a newsroom file that uses ||.',
      'در ویژگی‌های Crawl، علامت • را به‌عنوان جداکنندهٔ نمایشی انتخاب کنید، repeat را روی count و passes را روی ۱ بگذارید و در Preview پخش کنید. سه تیتر باید با نقطه از هم جدا شوند. علامت | فقط برای تقسیم متن فایل استفاده شد. آخرین تیتر فایل را عوض و ذخیره کنید؛ در پیش‌نمایش فایل Reload را بزنید و تیتر سوم را بررسی کنید. با Manage delimiters… می‌توانید برای علامت دیگری مثل دو خط عمودیِ || یک نام تعریف کنید.',
      'في خصائص Crawl اختر • فاصلًا مرئيًا، واضبط repeat على count وpasses على ١، ثم شغّل في Preview. تظهر ثلاثة عناوين تفصلها نقاط. اقتصر دور | على تقسيم الملف. عدّل العنوان الأخير في الملف واحفظه واضغط Reload في معاينة الملف وتحقّق من البند الثالث. يتيح Manage delimiters… تسمية فاصل حرفي آخر مثل شرطتين عموديتين || إذا كانت ملفات غرفة الأخبار تستخدمهما.',
    ),
    related('crawl-controls', [
      'Choose the on-screen separator, spacing and travel direction',
      'انتخاب جداکنندهٔ نمایشی، فاصله و جهت حرکت',
      'اختيار الفاصل المرئي والتباعد واتجاه الحركة',
    ]),
    steps(
      [
        'On a compatible text or crawl element set a Data key. Enable Allow file source, browse a shared file and open View content and fields… to inspect how its contents were interpreted. The shared path must be reachable by the station’s CG Bridge.',
        'برای متن یا زیرنویس سازگار یک Data key تعیین کنید. Allow file source را روشن کنید و با Browse shared file فایل را انتخاب کنید. در View content and fields… ببینید داده چگونه خوانده شده است. مسیر مشترک باید از ایستگاهی که CG Bridge روی آن اجرا می‌شود در دسترس باشد.',
        'عيّن Data key لنص أو شريط أخبار يدعم المصدر. فعّل Allow file source، واختر الملف المشترك ثم افتح View content and fields… لفحص كيفية قراءة محتواه. يجب أن يكون المسار المشترك متاحًا من محطة CG Bridge.',
      ],
      [
        'For a list select Text / delimiter or CSV rows as appropriate. Check two or more items in the interpreted preview. If several headlines appear as one item, check the chosen delimiter against the characters that actually separate items in the file.',
        'برای فهرست، متناسب با فایل Text / delimiter یا CSV rows را انتخاب کنید. در پیش‌نمایش داده دست‌کم دو آیتم مجزا را ببینید. اگر همهٔ تیترها یک آیتم شده‌اند، جداکننده را با کاراکتر واقعی بین تیترها در فایل تطبیق دهید.',
        'للقائمة اختر Text / delimiter أو CSV rows وفق بنية الملف. تحقق من فصل بندين على الأقل في معاينة البيانات. إذا ظهرت كل العناوين كبند واحد فطابق الفاصل المختار مع المحارف التي تفصل البنود فعليًا في الملف.',
      ],
      [
        'Use File only when changes must come through a file. After choosing the correct file, enable Lock file if the operator may reload it but must keep using this particular source. A fixed-source workflow is also available on supported elements under Fixed file source without an operator Data key.',
        'اگر ویرایش فقط باید از فایل انجام شود، File only را فعال کنید. بعد از انتخاب فایل درست، Lock file را بزنید تا اپراتور بتواند همان فایل را دوباره بخواند و مسیر ثابت بماند. برای عناصر سازگار، Fixed file source نیز بدون ساخت کلید برای اپراتور قابل استفاده است.',
        'فعّل File only إذا كان التحرير يجب أن يمر عبر الملف. بعد اختيار الملف الصحيح فعّل Lock file للسماح بإعادة تحميله مع تثبيت المصدر. تتيح العناصر المدعومة أيضًا Fixed file source من دون تعريف مفتاح بيانات للمشغّل.',
      ],
      [
        'Change a single bulletin in the file, save it and reload it. Verify both the number and the order of items before exporting. If Designer reads it and the station cannot, compare the selected local path with the CG Control file path shown in the inspector.',
        'یک تیتر را در فایل عوض و ذخیره کنید، سپس فایل را دوباره بخوانید. پیش از خروجی، تعداد و ترتیب آیتم‌ها را بررسی کنید. اگر Designer فایل را می‌خواند و ایستگاه نمی‌خواند، مسیر محلی را با مسیر CG Control file در بخش ویژگی‌ها مقایسه کنید.',
        'غيّر عنوانًا واحدًا في الملف واحفظه وأعد تحميله. تحقق من عدد البنود وترتيبها قبل التصدير. إذا قرأه Designer وتعذرت قراءته في المحطة فقارن المسار المحلي بمسار CG Control file المعروض في الخصائص.',
      ],
    ),
  );

  topic(
    'page-data',
    'data',
    [
      'Fill a Repeater or a paged Sequence from a workbook',
      'پر کردن ردیف‌های Repeater و صفحه‌های Sequence با فایل اکسل',
      'تعبئة صفوف Repeater وصفحات Sequence من مصنف',
    ],
    paragraph(
      'A results table uses one row design repeatedly. The child composition supplies its column keys, titles, types and choices. A workbook generated from that design gives the data editor the correct columns.',
      'جدول نتایج، طراحی یک ردیف را تکرار می‌کند. ترکیب‌بندی داخلی، کلید، عنوان، نوع و گزینه‌های هر ستون را مشخص می‌کند. فایل اکسل ساخته‌شده از همین طراحی، ستون‌های درست را در اختیار مسئول ورود اطلاعات می‌گذارد.',
      'يستخدم جدول النتائج تصميم صف واحد عدة مرات. توفر التركيبة الفرعية مفاتيح الأعمدة وعناوينها وأنواعها وخياراتها. ويعطي المصنف الذي يولد من التصميم محرر البيانات الأعمدة الصحيحة.',
    ),
    steps(
      [
        'Create the child composition for one team. Bind the team name and score to fields such as <code>team</code> and <code>points</code>. In the parent, point the Repeater at this composition and give it room for the intended row count.',
        'برای یک تیم یک ترکیب‌بندی داخلی بسازید. نام و امتیاز را به فیلدهایی مثل <code>team</code> و <code>points</code> وصل کنید. در ترکیب‌بندی اصلی، Repeater را روی همین ترکیب‌بندی بگذارید و فضای کافی برای تعداد ردیف مورد نیاز در نظر بگیرید.',
        'صمّم تركيبة فرعية لصف فريق واحد. اربط الاسم والنقاط بحقلين مثل <code>team</code> و<code>points</code>. في التركيبة الأم اختر هذه التركيبة في Repeater وخصص المساحة اللازمة لعدد الصفوف المطلوب.',
      ],
      [
        'Open Rows and data file… on the Repeater. Add two trial rows and Apply rows. Reopen the manager and use the Excel file action to save and connect a workbook. Edit the data rows in the workbook while keeping its field columns and types.',
        'در Repeater گزینهٔ Rows and data file… را باز کنید. دو ردیف آزمایشی بسازید و Apply rows را بزنید. دوباره وارد شوید و با گزینهٔ Excel یک فایل بسازید و وصل کنید. داخل اکسل دادهٔ ردیف‌ها را ویرایش کنید و ستون‌ها و نوع مقادیر را مطابق الگو نگه دارید.',
        'افتح Rows and data file… في Repeater، وأضف صفين تجريبيين واضغط Apply rows. أعد فتح المدير واستخدم إجراء Excel لحفظ مصنف وربطه. عدّل بيانات الصفوف مع الحفاظ على أعمدة الحقول وأنواعها.',
      ],
      [
        'Save the workbook and reload it. Check that each team and score stay together. A single Repeater has a row cap. If the file exceeds it, raise max items or reduce the source rows. Changing preview rows in Designer does not write those edits back to the connected workbook.',
        'فایل را ذخیره و دوباره بخوانید. مطمئن شوید کنار هر تیم امتیاز خودش دیده می‌شود. اگر ردیف‌ها از ظرفیت یک Repeater بیشترند، max items را افزایش دهید یا تعداد ردیف‌های فایل را کم کنید. تغییر ردیف در پیش‌نمایش Designer فایل اکسلِ متصل را بازنویسی نمی‌کند.',
        'احفظ المصنف وأعد تحميله. تأكد من اقتران كل فريق بنقاطه. إذا تجاوز الملف سعة Repeater واحد فارفع max items أو قلّل الصفوف في المصدر. لا تكتب تعديلات صفوف المعاينة في Designer فوق المصنف المرتبط.',
      ],
    ),
    reference(
      [
        'Page data…',
        'For a Sequence of composition pages, use Page data… to edit the exact fields of each page. Matching pages with the same supported Repeater structure offer a bulk rows workbook. Apply and make pages distributes rows by max items. With a capacity of three, seven rows fill two pages and leave one row on the third.',
        'برای Sequence از نوع صفحه‌های ترکیب‌بندی، با Page data… فیلدهای هر صفحه را باز کنید. اگر ساختار Repeater در صفحه‌ها یکسان و سازگار باشد، اکسل ردیف‌های جمعی در دسترس است. Apply and make pages ردیف‌ها را بر اساس max items پخش می‌کند. با ظرفیت سه، هفت ردیف به شکل سه، سه و یک روی سه صفحه تقسیم می‌شوند.',
        'لتسلسل صفحات مؤلفة من تركيبات، افتح Page data… لتحرير حقول كل صفحة. إذا تطابقت بنية Repeater المدعومة في الصفحات يظهر مصنف جماعي للصفوف. يقسّم Apply and make pages الصفوف حسب max items. بسعة ثلاثة مثلًا تتوزع سبعة صفوف على ثلاث صفحات بأعداد ٣ و٣ و١.',
      ],
      [
        'Save and connect Data file…',
        'Where pages have different grouped fields, the manager generates structured JSON for those exact pages and groups. Begin with the generated file to preserve the shape and keys. Use Reload connected file to validate changed values.',
        'اگر صفحه‌ها فیلدهای گروه‌بندی‌شدهٔ متفاوت دارند، برنامه برای همان صفحه‌ها و گروه‌ها فایل JSON می‌سازد. از فایل تولیدشده شروع کنید تا ساختار و کلیدهای لازم حفظ شود. با Reload connected file مقادیر تغییرکرده را بخوانید و اعتبارشان را بسنجید.',
        'عندما تختلف مجموعات الحقول بين الصفحات يولّد المدير ملف JSON منظمًا لهذه الصفحات والمجموعات. ابدأ بالملف المولّد للحفاظ على البنية والمفاتيح. استخدم Reload connected file للتحقق من القيم المعدّلة.',
      ],
      [
        'Allow row editing in CG Control',
        'Enable it when operators should be able to correct individual rows. Leave row editing off for file-managed data. Column locks can protect selected fields while other columns are editable. After changing the field structure, save and connect a new matching file if the manager reports stale columns or choices.',
        'اگر اپراتور باید بتواند یک ردیف را اصلاح کند، این گزینه را روشن کنید. برای داده‌ای که فقط از فایل مدیریت می‌شود، ویرایش ردیف را خاموش بگذارید. با قفل ستون‌ها می‌توانید فقط ستون‌های مشخصی را از ویرایش محافظت کنید. اگر بعد از تغییر طراحی دربارهٔ قدیمی بودن ستون‌ها یا گزینه‌ها پیام گرفتید، فایل تازه‌ای با ساختار جدید بسازید و وصل کنید.',
        'فعّله عندما يحتاج المشغّل إلى تصحيح صف بعينه. اترك تحرير الصفوف مغلقًا للبيانات المدارة بالملف. يمكن لأقفال الأعمدة حماية حقول معينة مع إبقاء البقية قابلة للتحرير. إذا تغيرت بنية الحقول وظهر تنبيه بشأن الأعمدة أو الخيارات فاحفظ ملفًا مطابقًا جديدًا واربطه.',
      ],
    ),
  );

  topic(
    'repeater-file',
    'data',
    [
      'Connect a Repeater to a results workbook',
      'اتصال جدول Repeater به فایل نتایج',
      'ربط جدول Repeater بمصنف النتائج',
    ],
    paragraph(
      'Build a three-team scoreboard and change Central’s points from 9 to 14 without editing its artwork. Use the XLSX when working in Excel. The CSV has the same headings and values for inspection or for a CG Control row where the designer allows choosing a source.',
      'جدول سه تیم را بسازید و بدون تغییر طرح، امتیاز Central را از ۹ به ۱۴ برسانید. برای ویرایش در اکسل از XLSX استفاده کنید. فایل CSV هم همین ستون‌ها و مقادیر را دارد و برای بررسی داده یا ردیفی از CG Control که اجازهٔ انتخاب فایل دارد مناسب است.',
      'صمّم جدولًا لثلاثة فرق وغيّر نقاط Central من ٩ إلى ١٤ دون تعديل الرسم. استخدم XLSX للعمل في Excel. يحمل ملف CSV العناوين والقيم نفسها للمراجعة، أو لصف في CG Control يسمح مصممه باختيار ملف.',
    ),
    examples([
      ['teams.xlsx', ['Download teams.xlsx', 'دریافت فایل اکسل تیم‌ها', 'تنزيل مصنف الفرق']],
      ['teams.csv', ['Download teams.csv', 'دریافت فایل CSV تیم‌ها', 'تنزيل ملف CSV للفرق']],
    ]),
    heading(
      'Set up one reusable scoreboard row',
      'طراحی یک ردیف برای تمام تیم‌ها',
      'تصميم صف واحد لجميع الفرق',
    ),
    steps(
      [
        'Make a child composition named Team row. Add two text elements. In Dynamic / Data bind the first to key <code>team</code>, Title <bdi>Team</bdi>, and the second to <code>points</code>, Title <bdi>Points</bdi>, Field type number. The example workbook header is exactly <code>Team,Points</code>. If your operator-facing titles differ, generate a workbook with your own headings.',
        'یک ترکیب‌بندی داخلی با نام Team row بسازید و دو عنصر متن در آن قرار دهید. در Dynamic / Data برای اولی کلید <code>team</code> و عنوان <bdi>Team</bdi> را تعیین کنید. برای دومی کلید <code>points</code>، عنوان <bdi>Points</bdi> و نوع عددی بگذارید. عنوان ستون‌های فایل نمونه دقیقاً <code>Team,Points</code> است. برای عنوان‌های متفاوت، فایل را از طراحی خودتان بسازید.',
        'أنشئ تركيبة فرعية باسم Team row وأضف عنصري نص. في Dynamic / Data اربط الأول بالمفتاح <code>team</code> والعنوان <bdi>Team</bdi>، والثاني بالمفتاح <code>points</code> والعنوان <bdi>Points</bdi> واجعل نوعه رقميًا. ترويسة ملف المثال هي <code>Team,Points</code> تمامًا. إذا اختلفت عناوين تصميمك فولّد مصنفًا بعناوينه.',
      ],
      [
        'In the parent composition add a Repeater and select Team row in composition. Set max items to at least 3. Open Rows and data file…. Click the disk icon, Save and connect Excel file…, and save a new teams.xlsx in your exercise folder. If the browser downloads the file, use the folder icon, Connect existing Excel file…, to attach it. Copy the three sample rows into the Data sheet below its headings and save.',
        'در کامپوزیشن مادر Repeater اضافه کنید و در composition همان Team row را انتخاب کنید. max items را دست‌کم ۳ بگذارید. Rows and data file… را باز کنید و با آیکون دیسک، Save and connect Excel file…، فایل جدید teams.xlsx را در پوشهٔ تمرین ذخیره کنید. اگر مرورگر فایل را دانلود کرد، با آیکون پوشه و فرمان Connect existing Excel file… آن را متصل کنید. سه ردیف دادهٔ نمونه را زیر عنوان‌های برگهٔ Data بچسبانید و ذخیره کنید.',
        'أضف Repeater في التركيب الأم واختر Team row في composition. اجعل max items يساوي ٣ على الأقل. افتح Rows and data file… واضغط أيقونة القرص Save and connect Excel file… لحفظ مصنّف جديد باسم teams.xlsx في مجلد التمرين. إذا نزّل المتصفح الملف، فاربطه بأيقونة المجلد Connect existing Excel file…. انسخ صفوف البيانات الثلاثة إلى ورقة Data أسفل العناوين ثم احفظ الملف.',
      ],
      [
        'Click Reload connected file. You should see North 12, Central 9 and South 6; Designer reload applies those rows to the drawing. In Excel set Central’s Points cell to 14 and save. Click Reload again, then Preview and Play. Confirm the middle row shows 14. An unchanged number usually means that Excel saved a different copy. Compare the selected path, not just the filename.',
        'Reload connected file را بزنید. باید North با امتیاز ۱۲، Central با ۹ و South با ۶ دیده شوند. در Designer خواندنِ دوباره، ردیف‌ها را روی طرح اعمال می‌کند. در اکسل امتیاز Central را ۱۴ کنید و ذخیره کنید. دوباره Reload و سپس در Preview دکمهٔ Play را بزنید. اگر ردیف دوم هنوز ۹ است، مسیر کامل فایل متصل را با مسیر فایلی که در اکسل ذخیره کردید مقایسه کنید.',
        'اضغط Reload connected file. تظهر North بنقاط ١٢ وCentral بنقاط ٩ وSouth بنقاط ٦. يطبّق Designer الصفوف على التصميم عند إعادة القراءة. اضبط نقاط Central في Excel على ١٤ واحفظ. اضغط Reload مجددًا ثم Play في Preview. إذا بقي الصف الأوسط على ٩ فقارن المسار الكامل للملف المرتبط مع مسار النسخة التي عدلتها.',
      ],
    ),
    heading(
      'Deliver the same data to the station',
      'خواندن همین داده در ایستگاه',
      'قراءة البيانات نفسها في المحطة',
    ),
    steps(
      [
        'Under the selected path, read CG Control file. For this exercise it is <code>teams.xlsx</code>. Save the project and export the parent .vcg. Put this workbook at that relative path under the station’s Shared files folder with read access for CG Bridge. Saving a workbook on the Designer desktop or importing the .vcg does not transfer the external file to that folder.',
        'زیر مسیر فایل انتخابی، مقدار CG Control file را بخوانید؛ در تمرین ما <code>teams.xlsx</code> است. پروژه را ذخیره و از ترکیب‌بندی اصلی خروجی .vcg بگیرید. فایل اکسل را در همین مسیر نسبی زیر پوشهٔ Shared files ایستگاه قرار دهید و دسترسی خواندن را به CG Bridge بدهید. فایل موجود روی دسکتاپ Designer با وارد کردن .vcg به پوشهٔ ایستگاه منتقل نمی‌شود.',
        'اقرأ قيمة CG Control file أسفل المسار المختار؛ في هذا التمرين هي <code>teams.xlsx</code>. احفظ المشروع وصدّر ملف .vcg للتركيبة الأم. ضع المصنف في هذا المسار النسبي داخل مجلد Shared files بالمحطة، مع إتاحة قراءته لخدمة CG Bridge. استيراد .vcg لا ينقل المصنف الموجود على سطح مكتب Designer إلى المجلد المشترك.',
      ],
      [
        'Load the .vcg on a CG Control test row and open its Inspector. The authored file is initially read through CG Bridge. If the imported values equal those already on the row, no draft is created. Edit the shared copy of the workbook, save and press Reload for the field. Inspect the proposed rows in PVW. Commit changed data with Update on the prepared row or, intentionally, Update on air on an on-air test row. Saving in Excel or pressing Reload alone does not take a change to air.',
        'در CG Control قالب را روی یک ردیف آزمایشی بارگذاری کنید و ویژگی‌های آن را باز کنید. خواندن اولیهٔ فایلِ تعیین‌شده از طریق CG Bridge انجام می‌شود. اگر مقادیر با ردیف یکسان باشند، پیش‌نویسی ساخته نمی‌شود. نسخهٔ مشترک اکسل را تغییر دهید و ذخیره کنید؛ در فیلد مربوطه Reload را بزنید. ردیف‌های پیشنهادی را در PVW ببینید. روی ردیف آماده، Update و هنگام آزمایش ردیفِ روی آنتن، Update on air تغییر را اعمال می‌کند. ذخیره در اکسل یا Reload به‌تنهایی تغییری روی آنتن نمی‌فرستد.',
        'حمّل القالب في صف اختبار داخل CG Control وافتح خصائصه. تُقرأ بيانات الملف المحدد أول مرة عبر CG Bridge. إذا طابقت قيم الصف فلن تنشأ مسودة. عدّل النسخة المشتركة من المصنف واحفظ ثم اضغط Reload في الحقل. راجع الصفوف المقترحة في PVW. اعتمد التغيير عبر Update للصف الجاهز أو Update on air لصف الاختبار المعروض على الهواء. لا يكفي حفظ Excel أو الضغط على Reload لإرسال تغيير إلى البث.',
      ],
    ),
    paragraph(
      'For a file-managed table leave Allow row editing in CG Control unchecked. Enable it to allow manual corrections. Individual unchecked columns remain protected; locking any column also fixes the row count and order in CG Control. In Designer, a direct Repeater rejects a workbook with more rows than max items. Increase its capacity or reduce the input, then Reload. A Repeater inside Sequence pages gets its file at the Sequence level.',
      'اگر جدول باید از فایل مدیریت شود، Allow row editing in CG Control را خاموش بگذارید. برای اصلاح دستی اپراتور آن را روشن کنید. ستون‌هایی که علامتشان را برداشته‌اید حفاظت می‌شوند؛ قفل‌کردن حتی یک ستون، تعداد و ترتیب ردیف‌ها را هم در CG Control ثابت می‌کند. در Designer اگر تعداد ردیف‌های فایل از max items یک Repeater مستقل بیشتر باشد، خواندن خطا می‌دهد. ظرفیت را بیشتر کنید یا ردیف‌ها را کاهش دهید و Reload کنید. اگر Repeater داخل صفحه‌های Sequence است، فایل را روی خود Sequence وصل کنید.',
      'اترك Allow row editing in CG Control معطّلًا إذا كانت إدارة الجدول من الملف فقط، وفعّله للسماح بالتصحيح اليدوي. تظل الأعمدة غير المحددة محمية؛ وقفل عمود واحد يثبّت عدد الصفوف وترتيبها في CG Control. في Designer يرفض Repeater المستقل ملفًا تتجاوز صفوفه max items. ارفع السعة أو قلّل الصفوف ثم أعد القراءة. إذا كان Repeater داخل صفحات Sequence فاربط الملف بالتسلسل نفسه.',
    ),
    related('sequence-file', [
      'Make one file fill multiple weather pages',
      'تقسیم یک فایل بین چند صفحهٔ هواشناسی',
      'تقسيم ملف واحد على عدة صفحات طقس',
    ]),
  );

  topic(
    'sequence-file',
    'data',
    [
      'Update weather pages from one file',
      'به‌روزرسانی صفحه‌های هواشناسی از یک فایل',
      'تحديث صفحات الطقس من ملف واحد',
    ],
    paragraph(
      'Download <a href="examples/en/weather-pages.cgproj" download>Regional weather pages</a> and open it with Home → Import project. City weather row draws one city. City forecast page repeats up to eight rows, and the outer Sequence named City forecasts turns the pages. A nine-row file puts eight cities on page one and the ninth on page two.',
      'از قالب آمادهٔ «آب‌وهوای مراکز استان‌ها» استفاده کنید. ترکیب‌بندی «ردیف آب‌وهوای شهر» یک شهر را ترسیم می‌کند، در «صفحه شهرها» حداکثر هشت شهر زیر هم ظاهر می‌شوند و Sequence بیرونی با نام «صفحات شهرها» صفحه‌ها را عوض می‌کند. یک فایل نه‌ردیفی، هشت شهر را در صفحهٔ اول و شهر نهم را در صفحهٔ دوم قرار می‌دهد.',
      'نزّل <a href="examples/ar/weather-pages.cgproj" download>نشرة الطقس الإقليمية</a> وافتحها من الصفحة الرئيسية عبر <bdi dir="ltr">Import project</bdi>. يعرض «صف طقس المدينة» مدينة واحدة، وتكرّر «صفحة توقعات المدن» حتى ثمانية صفوف. يتولى التسلسل الرئيسي «توقعات المدن» الانتقال بين الصفحات. يضع الملف ذو التسعة صفوف ثماني مدن في الصفحة الأولى والتاسعة في الثانية.',
    ),
    examples([
      [
        ['en/pages-weather.xlsx', 'pages-weather.xlsx', 'ar/pages-weather.xlsx'],
        ['Download the nine-city workbook', 'دریافت اکسل ۹ شهر', 'تنزيل مصنف المدن التسع'],
      ],
      [
        ['en/pages-weather.csv', 'pages-weather.csv', 'ar/pages-weather.csv'],
        [
          'Download the same weather rows as CSV',
          'دریافت همان ردیف‌ها در قالب CSV',
          'تنزيل صفوف الطقس نفسها بصيغة CSV',
        ],
      ],
    ]),
    heading(
      'Match the headings and weather choices',
      'عنوان ستون‌ها و گزینه‌های واقعی وضعیت هوا',
      'مطابقة عناوين الأعمدة وخيارات حالة الطقس',
    ),
    reference(
      [
        ['City · city', 'شهر · city', 'المدينة · city'],
        'Enter the city name as text, for example Bushehr.',
        'نام شهر یک مقدار متنی است؛ مثلاً بوشهر.',
        'أدخل اسم المدينة كنص، مثل بوشهر.',
      ],
      [
        ['Temperature · temp', 'دما · temp', 'درجة الحرارة · temp'],
        'Enter a number from −40 to 60. The template supplies the degree sign. To show 29°, enter 29.',
        'عدد بین منفی ۴۰ تا مثبت ۶۰ را وارد کنید. علامت درجه را خود قالب اضافه می‌کند؛ برای نمایش ۲۹ درجه فقط ۲۹ وارد کنید.',
        'أدخل رقمًا بين ‎−٤٠ و٦٠. يضيف القالب علامة الدرجة؛ لعرض ٢٩° أدخل ٢٩.',
      ],
      [
        [
          'Weather condition · weatherType',
          'نوع آب‌وهوا · weatherType',
          'حالة الطقس · weatherType',
        ],
        'Select Sunny, Cloudy, Rain, Snow or Partly cloudy in the workbook. The image rules use this field to choose the icon.',
        'از فهرست اکسل یکی از «آفتابی»، «ابری»، «بارانی»، «برفی» و «نیمه‌ابری» را انتخاب کنید. در این قالب قواعد تغییر تصویر از همین فیلد برای انتخاب آیکون هوا استفاده می‌کنند.',
        'اختر من قائمة المصنف مشمس أو غائم أو ممطر أو مثلج أو غائم جزئياً. تستخدم قواعد الصورة هذا الحقل لتحديد رمز الطقس.',
      ],
    ),
    steps(
      [
        'In Regional weather pages, select City forecasts and open Page data…. Choose Save and connect Excel file… and save a new pages-weather.xlsx in your test folder. Open that connected file in Excel. Keep the headings on Data and replace the city rows with the nine rows of the downloaded workbook. Remove any rows below the ninth city and save.',
        'در ترکیب‌بندی اصلی «صفحات شهرها» را انتخاب کنید و Page data… را بزنید. با Save and connect Excel file… یک فایل تازه به نام pages-weather.xlsx در پوشهٔ تمرین ذخیره کنید. در اکسل همین فایل تازه را باز کنید. عنوان‌های برگهٔ Data را نگه دارید، ردیف‌های اولیه را با نه ردیف نمونهٔ دانلودشده جایگزین و ذخیره کنید. اگر بعد از شهر نهم ردیفی از دادهٔ قبلی باقی مانده، آن را حذف کنید.',
        'في «نشرة الطقس الإقليمية» حدّد «توقعات المدن» وافتح <bdi dir="ltr">Page data…</bdi>. اختر <bdi dir="ltr">Save and connect Excel file…</bdi> واحفظ ملفًا جديدًا باسم <bdi dir="ltr">pages-weather.xlsx</bdi> في مجلد التمرين. افتح الملف المتصل في Excel واحتفظ بعناوين الأعمدة في ورقة <bdi dir="ltr">Data</bdi>. استبدل صفوف المدن بالصفوف التسعة من الملف المنزّل. احذف أي صفوف تحت المدينة التاسعة واحفظ الملف.',
      ],
      [
        'Click Reload connected file to rebuild the pages from the file. If you edit directly in the grid, use Apply and make pages. In Preview, wait for page two or use Next when enabled. Bushehr should show 26 and the snow icon. In Excel, set Bushehr to 29 and choose Rain. Save, reload and play again to check the new temperature and rain icon.',
        'Reload connected file را بزنید. Designer صفحه‌ها را با دادهٔ فایل دوباره می‌سازد. اگر مستقیم در جدول پنجره ویرایش می‌کنید، Apply and make pages تغییرات جدول را ثبت می‌کند. در Preview با زمان‌بندی صفحه‌ها یا با Next در صورت فعال بودن، به صفحهٔ دوم بروید. دمای بوشهر باید ۲۶ و آیکون آن برفی باشد. در اکسل دما را ۲۹ و وضعیت همین ردیف را «بارانی» کنید. ذخیره کنید، Reload را بزنید و دوباره پخش کنید؛ در صفحهٔ دوم باید ۲۹ و آیکون باران ببینید.',
        'اضغط <bdi dir="ltr">Reload connected file</bdi> لإعادة بناء الصفحات من الملف. عند التعديل داخل الجدول استخدم <bdi dir="ltr">Apply and make pages</bdi>. في <bdi dir="ltr">Preview</bdi> انتظر الصفحة الثانية أو استخدم <bdi dir="ltr">Next</bdi> إذا كان مفعّلًا. تظهر بوشهر بدرجة ٢٦ مع رمز الثلج. غيّر الدرجة في Excel إلى ٢٩ واختر «ممطر». احفظ الملف وأعد قراءته وشغّل المعاينة للتحقق من الدرجة الجديدة ورمز المطر.',
      ],
      [
        'Export the outer composition. Place the working workbook in the station’s Shared files folder at the exact relative path printed beside CG Control file. In CG Control load it on a test row. In Inspector use the all pages section for the outer Sequence. Its first read uses the authored file. After an external edit press its Reload, check the page and row counts, then Update or Update on air to commit. Editing Excel alone will not refresh the broadcast. With no column locks, a seventeenth row creates a third page in this layout.',
        'از ترکیب‌بندی اصلی خروجی بگیرید و نسخهٔ کاری اکسل را در پوشهٔ Shared files ایستگاه، دقیقاً در مسیر نسبیِ مقابل CG Control file بگذارید. در CG Control قالب را روی ردیفی آزمایشی بارگذاری کنید. در ویژگی‌ها از بخش «همهٔ صفحه‌ها» برای Sequence اصلی استفاده کنید. فایلِ تعیین‌شده بار اول خوانده می‌شود. بعد از ویرایش بیرونی، Reload همین بخش را بزنید، تعداد ردیف و صفحه را ببینید و با Update یا Update on air تغییرات را اعمال کنید. ذخیرهٔ اکسل به‌تنهایی پخش را تغییر نمی‌دهد. با ستون‌های باز، اضافه شدن شهر هفدهم در این چیدمان صفحهٔ سوم را می‌سازد.',
        'صدّر التركيبة الأم وضع نسخة المصنف العاملة في مجلد Shared files بالمحطة تحت المسار النسبي الظاهر بجانب CG Control file. حمّل القالب على صف اختبار في CG Control. في الخصائص افتح قسم جميع الصفحات للتسلسل الخارجي. تُقرأ بيانات الملف المحدد عند البداية. بعد تعديل خارجي اضغط Reload في هذا القسم وراجع عدد الصفوف والصفحات ثم اعتمدها عبر Update أو Update on air. حفظ Excel وحده لا يحدّث البث. عند ترك الأعمدة قابلة للتحرير تضيف المدينة السابعة عشرة صفحة ثالثة.',
      ],
    ),
    paragraph(
      'Configure Allow row editing in CG Control on the outer Sequence. In file-managed mode the operator can view the current data and reload it. Enabling row edits makes the permitted columns editable. Locking any column preserves its values and fixes the row count and order for station edits and file reloads. To change protected values, change the design and export it. A Repeater within these pages shows Rows… and identifies its parent Sequence as the file source.',
      'Allow row editing in CG Control را روی Sequence بیرونی تنظیم کنید. در حالت مدیریت از فایل، اپراتور می‌تواند دادهٔ فعلی را ببیند و دوباره بخواند. با فعال کردن ویرایش، ستون‌های مجاز باز می‌شوند. قفل‌کردن یک ستون، مقادیر آن و همچنین تعداد و ترتیب ردیف‌ها را برای ویرایش اپراتور و Reload ایستگاه حفظ می‌کند. برای تغییر دادهٔ حفاظت‌شده، طراحی را اصلاح و دوباره خروجی بگیرید. در Repeater داخل این صفحه‌ها، دکمهٔ Rows… و نام Sequence به‌عنوان صاحب فایل دیده می‌شود.',
      'اضبط Allow row editing in CG Control على التسلسل الخارجي. يتيح الوضع المُدار بالملف للمشغّل معاينة البيانات الحالية وإعادة قراءتها. عند تفعيل التحرير يمكن تعديل الأعمدة المسموح بها. يحمي قفل عمود قيمه ويثبّت عدد الصفوف وترتيبها عند تحرير المحطة وإعادة القراءة. لتغيير القيم المحمية عدّل التصميم وأعد التصدير. يظهر Rows… داخل Repeater ويبيّن اسم التسلسل الذي يتولى ملف البيانات.',
    ),
    heading(
      'When each page has different fields',
      'وقتی فیلدهای صفحه‌ها متفاوت‌اند',
      'عندما تختلف الحقول من صفحة إلى أخرى',
    ),
    examples([
      [
        'mixed-pages.json',
        [
          'Download the two-page JSON example',
          'دریافت نمونهٔ JSON دو صفحه',
          'تنزيل مثال JSON لصفحتين',
        ],
      ],
    ]),
    paragraph(
      'For a different exercise make a Sequence with two composition items. Bind the first page’s text to headline; bind the second page’s two texts to city and numeric temp. In Page data… choose Save and connect Data file…. The generated JSON includes a pages array in display order. The downloadable example fits these exact fields: Morning bulletin on page one, Shiraz and 24 on page two. Copy its pages values into the generated file, save and choose Reload connected file. Preserve any nested group keys from your own generated sample. The JSON reader validates keys against each page that already exists.',
      'برای تمرینی جدا، یک Sequence با دو آیتم از نوع ترکیب‌بندی بسازید. متن صفحهٔ اول را به headline وصل کنید. دو متن صفحهٔ دوم را به city و temp عددی وصل کنید. در Page data… روی Save and connect Data file… بزنید. در JSON تولیدشده، آرایهٔ pages به‌ترتیب نمایش است. نمونهٔ دانلودی برای همین فیلدهاست؛ صفحهٔ اول Morning bulletin و صفحهٔ دوم Shiraz با دمای ۲۴ را نشان می‌دهد. مقدار pages را از نمونه در فایل تازه کپی و ذخیره کنید و Reload connected file را بزنید. در طراحی‌های تو‌در‌تو، کلید گروه‌های فایل تولیدشدهٔ خودتان را حفظ کنید. خوانندهٔ JSON کلیدهای هر صفحه را با طراحی موجود می‌سنجد.',
      'لتمرين مستقل أنشئ Sequence بعنصرين من نوع تركيبة. اربط نص الصفحة الأولى بالمفتاح headline، ونصّي الثانية بالمفتاحين city وtemp الرقمي. في Page data… اختر Save and connect Data file…. يضم ملف JSON المولّد مصفوفة pages بترتيب العرض. يطابق المثال المنزّل هذه الحقول؛ يعرض Morning bulletin في الأولى وShiraz مع ٢٤ في الثانية. انسخ قيم pages إلى الملف المولّد واحفظ ثم اضغط Reload connected file. احتفظ بمفاتيح المجموعات المتداخلة من الملف المولّد لتصميمك. يتحقق القارئ من المفاتيح بحسب حقول كل صفحة موجودة.',
    ),
    paragraph(
      'For these dissimilar pages reload the JSON in Designer and re-export the revised composition for the station. CG Control’s all-pages workbook workflow requires matching flat page layouts and reads XLSX or CSV. Reopening a project can retain the authored CG Control path while Designer’s local file handle is absent. Save and connect another file under a new name, transfer the edited data into it, then reload; keep the external original as the source of those edits.',
      'برای این نوع صفحه‌های متفاوت، JSON را در Designer دوباره بخوانید و ترکیب‌بندی اصلاح‌شده را برای ایستگاه خروجی بگیرید. مسیر «همهٔ صفحه‌ها» در CG Control مخصوص صفحه‌های جدولیِ هم‌ساختار با فایل XLSX یا CSV است. بعد از بازکردن دوبارهٔ پروژه ممکن است مسیر CG Control حفظ شده باشد ولی Designer دیگر فایل محلی را برای Reload در اختیار نداشته باشد. در این حالت با Save and connect another file یک فایل تازه با نام دیگری بسازید، دادهٔ ویرایش‌شده را از فایل اصلی به آن منتقل کنید و دوباره بخوانید.',
      'لهذه الصفحات المختلفة أعد قراءة JSON في Designer ثم أعد تصدير التركيبة المحدّثة للمحطة. يتطلب مسار جميع الصفحات في CG Control صفحات جدولية متطابقة ويقرأ XLSX أو CSV. عند إعادة فتح المشروع قد يبقى مسار CG Control محفوظًا بينما لا يملك Designer مقبض الملف المحلي. أنشئ ملفًا جديدًا باسم مختلف عبر Save and connect another file، وانقل إليه البيانات المعدّلة من الملف الخارجي الأصلي ثم أعد القراءة.',
    ),
  );

  topic(
    'preview',
    'publish',
    [
      'Rehearse with real values before export',
      'پیش‌نمایش گرافیک با دادهٔ واقعی پیش از خروجی',
      'معاينة الرسومات ببيانات فعلية قبل التصدير',
    ],
    paragraph(
      'The canvas transport is for drawing and inspecting frames. Rehearse on the canvas exercises the playout lifecycle. Preview for the open composition runs the packaged-style graphic with its operator form. It opens with an empty stage until Play.',
      'کنترل‌های خط زمان برای طراحی و بررسی فریم‌اند. با Rehearse روی بوم، رفتار ورود و خروج گرافیک را تمرین می‌کنید. Preview ترکیب‌بندی فعال، گرافیک را با فرم اپراتور شبیه خروجی واقعی اجرا می‌کند. تا Play را نزنید صحنهٔ آن خالی است.',
      'تُستخدم أزرار الخط الزمني للرسم وفحص الإطارات. يختبر Rehearse على اللوحة دورة العرض. وتشغّل Preview للتركيبة المفتوحة الرسم كما سيظهر في القالب مع نموذج إدخال المشغّل. تظل منصتها فارغة حتى الضغط على Play.',
    ),
    steps(
      [
        'Select the composition and use Preview from its action bar. Enter a sample name, headline list or countdown target in the variables. Press Play to start with those values.',
        'ترکیب‌بندی موردنظر را باز کنید و از نوار عملیات آن Preview را بزنید. نام نمونه، فهرست تیترها یا زمان هدفِ شمارش معکوس را در متغیرهایش وارد کنید و با Play شروع کنید.',
        'افتح التركيبة المقصودة واضغط Preview في شريط إجراءاتها. أدخل اسمًا أو قائمة عناوين أو موعد العد التنازلي في حقول النموذج ثم اضغط Play للبدء بتلك القيم.',
      ],
      [
        'While it plays, change one value. The form marks an edit as pending. Press Update all and watch the graphic update in place without replaying its entrance. Try an empty optional field, the longest expected label and a different language.',
        'حین پخش یک مقدار را عوض کنید. فرم آن را در انتظار اعمال نشان می‌دهد. با Update all باید گرافیکِ در حال اجرا همان‌جا عوض شود و ورود آن دوباره آغاز نشود. یک فیلد اختیاری خالی، یک نام بلند و متنی با زبان متفاوت را هم امتحان کنید.',
        'أثناء العرض غيّر قيمة واحدة. يشير النموذج إلى تعديل معلق. اضغط Update all وراقب تغير الرسم في مكانه من دون إعادة الدخول. جرّب حقلًا اختياريًا فارغًا وأطول تسمية متوقعة ونصًا بلغة أخرى.',
      ],
      [
        'For a Sequence with operator steps, check Next and Previous. For a composition with presets, select each available preset. For a countdown, try its rehearsal rate or Show step. Pause and Resume test the running graphic. Stop ends the rehearsal; Reset restores its seeded values and time.',
        'برای سکانسِ دارای operator steps، Next و Previous را بررسی کنید. در ترکیب‌بندی دارای پریست، هر پریست را انتخاب کنید. برای شمارش معکوس سرعت تمرین یا Show step را امتحان کنید. با Pause و Resume مکث و ادامه را ببینید. Stop پخش تمرینی را پایان می‌دهد و Reset زمان و داده‌های اولیهٔ آزمون را برمی‌گرداند.',
        'جرّب Next وPrevious للتسلسل الذي يسمح بخطوات المشغّل. اختر كل إعداد مسبق في التركيبات التي توفرها. للعد التنازلي جرّب سرعة التدريب أو Show step. اختبر Pause وResume. ينهي Stop التجربة ويعيد Reset الوقت وقيم البداية.',
      ],
    ),
    reference(
      [
        'Advanced · Timing',
        'Inspect timing for the composition and its eligible nested content. Mode and hold source are facts from the design. Where offered, test a different hold duration, pass count, crawl boundary or item dwell. These are rehearsal settings for the session.',
        'در Advanced و Timing زمان‌بندی ترکیب‌بندی و محتوای داخلیِ مرتبط را ببینید. Mode و hold source از طراحی می‌آیند. هرجا کنترلش هست، مدت مکث، تعداد دور، مرز تکرار زیرنویس یا مدت ماندن یک آیتم را برای همین جلسهٔ تمرین عوض کنید.',
        'راجع توقيت التركيبة والمحتوى المتداخل المؤهل في Advanced ثم Timing. يأتي الوضع ومصدر الثبات من التصميم. حيث تتاح الضوابط جرّب مدة ثبات أو عدد دورات أو حد دورة شريط الأخبار أو زمن عرض بند. تخص هذه التعديلات جلسة التدريب.',
      ],
      [
        'Seamless / Drain',
        'For a repeating crawl, Seamless lets the first item follow the last. Drain lets the last item exit before the next pass starts. Watch the pass boundary rather than the first few seconds to see the difference.',
        'در زیرنویس تکرارشونده، با Seamless آیتم اول پشت آخرین آیتم می‌آید. با Drain ابتدا آخرین آیتم بیرون می‌رود و سپس دور بعد شروع می‌شود. برای مقایسه، پایان یک دور را ببینید.',
        'في الشريط المتكرر يجعل Seamless أول بند يتبع الأخير. ينتظر Drain خروج آخر بند قبل بدء الدورة الجديدة. راقب نهاية دورة كاملة لترى الفرق.',
      ],
      [
        'Sound / Out',
        'The Sound switch is shared with the editor timeline. For Upcoming Programs an additional audition option plays the focused program’s test sound. Its Out command rehearses the animated exit. A blank preview, a paused preview and an element hidden by a rule are distinct: check transport state, then field values.',
        'کلید Sound با خط زمان ویرایشگر مشترک است. در Upcoming Programs با گزینهٔ audition می‌توانید صدای آزمایشیِ برنامهٔ فوکوس‌شده را بشنوید و با Out خروج متحرک را ببینید. اگر تصویر ندارید، ابتدا وضعیت پخش را بررسی کنید و سپس مقدار فیلدها و قواعد نمایش را.',
        'مفتاح Sound مشترك مع الخط الزمني للمحرر. في Upcoming Programs يتيح خيار الاستماع سماع صوت اختبار البرنامج المركّز ويعرض Out حركة الخروج. إذا بقيت الشاشة فارغة فتحقق من حالة التشغيل ثم من قيم الحقول وقواعد الظهور.',
      ],
    ),
  );

  topic(
    'path-motion',
    'animation',
    [
      'Morph a path and time a media clip',
      'تغییر شکل مسیر و زمان‌بندی کلیپ',
      'تحوير شكل المسار وضبط توقيت الوسائط',
    ],
    heading(
      'Turn a straight edge into a curved edge',
      'تبدیل لبهٔ صاف به منحنی',
      'تحويل حافة مستقيمة إلى منحنى',
    ),
    steps(
      [
        'Draw a closed path with the Pen tool. Select it and find the Path property with the point count. At frame 0 click its diamond. This records the complete shape as the starting pose.',
        'با قلم یک مسیر بسته بکشید. آن را انتخاب کنید و ویژگی Path را که تعداد نقطه‌ها را نشان می‌دهد پیدا کنید. روی فریم صفر، لوزی آن را بزنید تا شکل کامل به عنوان حالت آغاز ثبت شود.',
        'ارسم مسارًا مغلقًا بأداة القلم، ثم حدده واعثر على الخاصية Path التي تعرض عدد النقاط. عند الإطار صفر انقر معينها لتسجيل الشكل كاملًا في وضع البداية.',
      ],
      [
        'At frame 20 double-click the path on the canvas to enter point editing. Drag an anchor or its Bézier handle. Scrub back through the twenty frames. The points travel toward the new shape while the layer keeps its position.',
        'در فریم ۲۰ روی مسیر در بوم دوبار کلیک کنید تا ویرایش نقطه‌ها فعال شود. یک نقطه یا دستگیرهٔ بزیهٔ آن را بکشید. حالا نشانگر را روی این بیست فریم حرکت دهید. شکل به‌تدریج عوض می‌شود و جای خود لایه ثابت می‌ماند.',
        'عند الإطار ٢٠ انقر المسار مرتين في اللوحة للدخول إلى تحرير النقاط. اسحب نقطة ارتكاز أو مقبض بيزيه. مرّر المؤشر خلال الإطارات العشرين لترى النقاط تنتقل نحو الشكل الجديد مع بقاء الطبقة في موضعها.',
      ],
      [
        'Change the outgoing easing of the first Path keyframe to alter the pace of the morph. Fill color, stroke and layer transform use their own diamonds. If the entire shape shifts unchanged, enter point editing and drag an anchor rather than the transform box.',
        'برای تغییر شتاب دگرگونی شکل، منحنی اولین فریم کلیدیِ Path را عوض کنید. رنگ داخل، حاشیه و جابه‌جایی کل لایه، لوزی‌های جدا دارند. اگر کل شکل بدون تغییر فرم جابه‌جا می‌شود، دوباره وارد ویرایش نقاط شوید و خودِ نقطه را بکشید.',
        'غيّر منحنى الإطار المفتاحي الأول للمسار لتعديل سرعة التحوّر. للّون والحدود وتحويل الطبقة معيّنات مستقلة. إذا تحرك الشكل كله دون تغير حافته فادخل تحرير النقاط واسحب نقطة الارتكاز.',
      ],
    ),
    heading(
      'Choose the clock that drives a clip',
      'انتخاب مبنای زمانی کلیپ',
      'اختيار مرجع توقيت المقطع',
    ),
    reference(
      [
        'Lottie',
        'Speed changes the imported animation’s rate. With manual phases, intro end and outro start use the Lottie file’s frame numbers. The readout converts these to composition frames. Choose Freeze at stop or Loop middle in composition Playback and watch the boundary in Rehearse.',
        'با Speed سرعت انیمیشن را تنظیم کنید. در حالت دستی، intro end و outro start با شماره‌فریم‌های خودِ فایل Lottie تعیین می‌شوند؛ معادل آن‌ها روی خط زمان ترکیب‌بندی هم نمایش داده می‌شود. Freeze at stop یا Loop middle را در Playback ترکیب‌بندی انتخاب کنید و مرز مکث را در Rehearse ببینید.',
        'يضبط Speed سرعة الرسوم المستوردة. في التوقيت اليدوي تُقاس قيمتا intro end وoutro start بإطارات ملف Lottie ويظهر ما يقابلهما من إطارات التركيبة. اختر Freeze at stop أو Loop middle في Playback الخاص بالتركيبة وافحص الانتقال إلى الثبات في Rehearse.',
      ],
      [
        'Follow composition',
        'For supported video or Lottie elements this derives entrance, middle and exit from the composition markers. Set the composition Outro start before using it. While Follow is active, moving the composition boundary changes the clip’s derived timing. Compare entry, middle and exit after trimming the scene.',
        'برای ویدئو یا Lottie سازگار، این گزینه زمان ورود، میانه و خروج را از نشانگرهای ترکیب‌بندی می‌گیرد. نخست Outro start ترکیب‌بندی را تعیین کنید. وقتی Follow روشن است، جابه‌جایی نشانگر ترکیب‌بندی روی زمان‌بندی کلیپ هم اثر دارد. بعد از کوتاه‌کردن صحنه هر سه بخش را بازبینی کنید.',
        'للفيديو أو Lottie المدعوم يُستمد توقيت الدخول والوسط والخروج من علامات التركيبة. حدّد Outro start للتركيبة أولًا. أثناء تفعيل Follow يؤثر تحريك علامة التركيبة في توقيت المقطع المحسوب. راجع الأجزاء الثلاثة بعد تقصير المشهد.',
      ],
      [
        'Trim and audition',
        'Drag the end of the scene’s active region to limit playback/export while keeping the full scene ruler. Advance a frame at a time to check a cut or align a keyframe. Use Play with Sound enabled to audition an audio element at its scheduled position.',
        'انتهای بازهٔ فعال صحنه را بکشید تا محدودهٔ پخش و خروجی تغییر کند و طول کامل خط‌کش صحنه بماند. برای بررسی محل برش یا هم‌ترازی فریم کلیدی، فریم‌به‌فریم جلو بروید. برای شنیدن عنصر صوتی در زمان مقرر، Sound را روشن کنید و Play را بزنید.',
        'اسحب نهاية النطاق النشط لتغيير حد التشغيل والتصدير مع الحفاظ على مسطرة المشهد الكاملة. تقدّم إطارًا واحدًا كل مرة للتحقق من موضع قطع أو محاذاة نقطة. شغّل مع تفعيل Sound لسماع العنصر الصوتي في موضعه الزمني.',
      ],
    ),
  );

  topic(
    'export',
    'publish',
    [
      'Export a composition and verify it in CG Control',
      'خروجی گرفتن از ترکیب‌بندی و بررسی در CG Control',
      'تصدير تركيبة والتحقق منها في CG Control',
    ],
    paragraph(
      'A project is the editable source. Export (.vcg) makes a package for the selected composition and the nested compositions and assets it uses. Choose the parent when you want the assembled lower third, and choose the child when you intend to deliver just that component.',
      'پروژه فایلِ قابل ویرایش شماست. Export (.vcg) برای ترکیب‌بندی انتخاب‌شده و ترکیب‌بندی‌ها و منابعی که در آن استفاده می‌شوند یک بسته می‌سازد. برای تحویل زیرنویسِ کامل، ترکیب‌بندی اصلی را انتخاب کنید. اگر فقط جزء داخلی لازم است، همان را باز کنید و خروجی بگیرید.',
      'المشروع هو المصدر القابل للتحرير. ينشئ Export (.vcg) حزمة للتركيبة المحددة وما تستخدمه من تركيبات متداخلة وأصول. اختر التركيبة الأم لتسليم الشريط المركب، أو افتح الفرعية لتصدير ذلك الجزء وحده.',
    ),
    steps(
      [
        'Save the project. Open the composition you tested and confirm its name beside Preview and Export. Use Export (.vcg), select a destination and wait for the written-file result. Keep the project for the next design revision.',
        'پروژه را ذخیره کنید. ترکیب‌بندی‌ای را که آزمودید باز کنید و نام آن را کنار Preview و Export ببینید. Export (.vcg) را بزنید، مقصد را انتخاب کنید و منتظر پیام نوشته‌شدن فایل بمانید. پروژه را برای اصلاح بعدی نگه دارید.',
        'احفظ المشروع وافتح التركيبة التي اختبرتها. تحقق من اسمها بجوار Preview وExport. اضغط Export (.vcg)، واختر الوجهة وانتظر رسالة كتابة الملف. احتفظ بالمشروع للتعديلات اللاحقة.',
      ],
      [
        'If export reports validation errors, press the export control to open Issues and select the affected elements. Open the first error, repair its cause and run Export again. A referenced picture, shared asset or bundled font needs its actual file. For an oversized template, reduce or resize the packaged media as the notice directs.',
        'اگر خروجی به دلیل خطای اعتبارسنجی متوقف شد، دکمهٔ خروجی را بزنید تا Issues باز شود و عناصر مرتبط انتخاب شوند. علت اولین خطا را برطرف کنید و دوباره خروجی بگیرید. فایلِ واقعی تصویر، منبع مشترک و فونتِ بسته‌بندی‌شده باید در دسترس باشد. برای خطای حجم، طبق پیام تعداد یا اندازهٔ رسانه‌های داخل بسته را کاهش دهید.',
        'إذا أوقف التحقق التصدير فاضغط زر التصدير لفتح Issues وتحديد العناصر المعنية. أصلح سبب الخطأ الأول وأعد التصدير. تحتاج الصورة المشار إليها والأصل المشترك والخط المضمّن إلى ملفاتها الفعلية. إذا تجاوز القالب حد الحجم فخفف وسائط الحزمة حسب رسالة الخطأ.',
      ],
      [
        'In CG Control choose the intended channel, open its templates picker and select Import a .vcg. Load the imported template onto a test row and inspect its fields. Edit a value and stage it for preview. Use ON PVW and test Play/Next/Stop in the preview panel.',
        'در CG Control کانال موردنظر را انتخاب کنید، فهرست قالب‌های آن را باز کنید و Import a .vcg را بزنید. قالب را در یک ردیف آزمایشی بارگذاری و فیلدهایش را بررسی کنید. یک مقدار برای پیش‌نمایش آماده کنید. با ON PVW آن را به پیش‌نمایش ببرید و Play، Next و Stop پنل پیش‌نمایش را بیازمایید.',
        'في CG Control اختر القناة المطلوبة وافتح منتقي القوالب فيها ثم Import a .vcg. حمّل القالب في صف اختبار وافحص حقوله. عدّل قيمة وجهّزها للمعاينة ثم اضغط ON PVW واختبر Play وNext وStop داخل لوحة المعاينة.',
      ],
      [
        'For a station acceptance test use a designated test output. Play the row, compare the return in PGM with PVW, then change the guest name with Update on air and stop the row. For a live plate, verify its assigned station source as well as the authored graphics.',
        'برای تحویل فنی روی خروجیِ آزمایشی مشخص کار کنید. ردیف را پخش کنید، تصویر برگشتی PGM را با PVW بسنجید و سپس با Update on air نام مهمان را عوض و در پایان ردیف را متوقف کنید. برای قاب زنده، علاوه بر طرح، اتصال به منبع واقعی ایستگاه را هم بررسی کنید.',
        'في اختبار المحطة استخدم خرجًا مخصصًا للتجربة. شغّل الصف وقارن إشارة PGM الراجعة مع PVW، ثم بدّل الاسم عبر Update on air وأوقف الصف. وللإطار الحي تحقق أيضًا من إسناد مصدر المحطة الفعلي.',
      ],
    ),
  );

  topic(
    'integration-data',
    'publish',
    [
      'Field keys in JSON and CasparCG template-data XML',
      'کلید فیلدها در JSON و XML قالب CasparCG',
      'مفاتيح الحقول في JSON وXML الخاص بقوالب CasparCG',
    ],
    paragraph(
      'A system integrating with the template’s CasparCG adapter sends data to the exported template. The key must match a declared field and its binding. For a CG Control installation the ordinary route is the .vcg import and operator form described in the export chapter.',
      'سامانه‌ای که به رابط CasparCG قالب وصل می‌شود، داده را برای قالبِ خروجی می‌فرستد. کلید باید همان فیلدی باشد که در طراحی تعریف و متصل شده است. در ایستگاه CG Control مسیر معمول، وارد کردن .vcg و تکمیل فرم اپراتور است که در بخش خروجی توضیح داده شد.',
      'يرسل النظام المتكامل مع واجهة CasparCG بياناته إلى القالب المصدّر. يجب أن يطابق المفتاح حقلًا معرّفًا ومربوطًا في التصميم. في محطة CG Control يكون المسار المعتاد استيراد .vcg واستخدام نموذج المشغّل كما في فصل التصدير.',
    ),
    heading('Test one text value', 'آزمون یک مقدار متنی', 'اختبار قيمة نصية واحدة'),
    paragraph(
      'For the bound text key <code>guestName</code>, the JSON payload below sets the entire displayed name. Preserve the spelling and capitalization of the key.',
      'برای فیلد متنیِ متصل به کلید <code>guestName</code>، دادهٔ JSON زیر نامِ روی صفحه را کامل جایگزین می‌کند. حروف بزرگ و کوچک کلید باید مطابق طراحی باشند.',
      'لمفتاح النص المرتبط <code>guestName</code> تحدد بيانات JSON أدناه الاسم المعروض كاملًا. التزم بتهجئة المفتاح وحالة أحرفه.',
    ),
    () => '<pre dir="ltr"><code>{"guestName":"Sara Rahimi"}</code></pre>',
    paragraph(
      'A controller using legacy CasparCG template-data XML can send the same value using the componentData id. The inner data value holds the text. Escape characters such as ampersands inside an XML attribute.',
      'کنترلری که از XML قدیمیِ قالب CasparCG استفاده می‌کند، همین مقدار را با شناسهٔ componentData می‌فرستد. متن در value مربوط به data قرار می‌گیرد. کاراکترهایی مثل &amp; را داخل ویژگی XML مطابق قواعد XML بنویسید.',
      'يستطيع متحكم يستخدم XML القديم لقوالب CasparCG إرسال القيمة نفسها عبر معرّف componentData. يُكتب النص في value داخل data. استخدم ترميز XML للمحارف الخاصة مثل علامة العطف داخل السمة.',
    ),
    () =>
      '<pre dir="ltr"><code>&lt;templateData&gt;\n  &lt;componentData id="guestName"&gt;\n    &lt;data id="text" value="Sara Rahimi"/&gt;\n  &lt;/componentData&gt;\n&lt;/templateData&gt;</code></pre>',
    paragraph(
      'If a value never changes, first set it in Designer Preview. If that succeeds, compare the integration’s key and encoding. Unknown keys do not update a visible element. The file-source manager has its own import formats, shown beside the file control. An XML template payload is consumed at playout.',
      'اگر مقدار عوض نمی‌شود، اول همان فیلد را در Preview خود Designer تغییر دهید. اگر درست بود، کلید و کدگذاری دادهٔ ارسالی را مقایسه کنید. کلید ناشناخته عنصر نمایان را تغییر نمی‌دهد. قالب فایل‌هایی که می‌توانید به یک منبع متصل کنید در همان بخش انتخاب فایل نوشته شده است. دادهٔ XML این مثال هنگام پخش به قالب می‌رسد.',
      'إذا لم تتغير القيمة فاختبر الحقل أولًا في Preview داخل Designer. إن نجح، فقارن مفتاح البيانات المرسلة وترميزها. لا يغيّر المفتاح المجهول عنصرًا ظاهرًا. تظهر تنسيقات استيراد مصادر الملفات بجوار ضابط الملف نفسه. أما حمولة XML في هذا المثال فتصل إلى القالب عند التشغيل.',
    ),
  );
})();
