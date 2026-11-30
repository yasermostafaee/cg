/* global chapter */
(() => {
  // The English labels match the controls in Designer. The surrounding
  // material is in the reader's chosen language.
  const tr = (en, fa, ar) => [en, fa, ar];
  const title = tr(
    'Crawl controls · build a branded headline strip',
    'کنترل‌های Crawl · ساخت نوار خبر با نشان شبکه',
    'أدوات Crawl · تصميم شريط أخبار بشعار القناة',
  );
  const intro = tr(
    'Open a working news strip, replace its diamond separator with a circular station mark and rehearse a complete pass. Change one control at a time to see whether it changes the window, the letters or the artwork between headlines.',
    'در یک نوار خبر آماده، لوزی بین تیترها را با نشان گرد شبکه عوض کنید و یک دور کامل را ببینید. با تغییر جداگانهٔ هر گزینه می‌توانید اثر آن را روی اندازهٔ نوار، نوشته‌ها یا فاصلهٔ بین تیترها تشخیص دهید.',
    'افتح شريط أخبار جاهزاً واستبدل المعيّن الفاصل بين الأخبار بشعار دائري، ثم شاهد دورة كاملة. عدّل خياراً واحداً كل مرة لترى أثره على نافذة الشريط أو الحروف أو الرسم بين العناوين.',
  );
  const sampleAlt = tr(
    'White and teal circular marker on a transparent background',
    'نشان گرد سفید و فیروزه‌ای با زمینهٔ شفاف',
    'علامة دائرية باللونين الأبيض والفيروزي على خلفية شفافة',
  );
  const sampleText = tr(
    'Download the 80 × 80 PNG separator',
    'دریافت تصویر جداکننده با فرمت PNG و اندازهٔ ۸۰ × ۸۰',
    'تنزيل صورة الفاصل PNG بمقاس ٨٠ × ٨٠',
  );
  const setup = tr(
    'Rehearse with two recognisable headlines',
    'تمرین با دو تیتر قابل تشخیص',
    'تجربة الشريط بعنوانين يسهل تمييزهما',
  );
  const steps = [
    tr(
      'Download the <a href="examples/en/news-crawl.cgproj" download>Evening headlines project</a>. On Home, click Import project and open the saved file. In Compositions, open News strap, then select <bdi>crawl</bdi> in the timeline. The navy band and the red NEWS label are separate layers.',
      'در صفحهٔ خانه نمونهٔ «زیرنویس حرکت افقی» را باز کنید و با Save As یک کپی تمرینی بگیرید. در پنل Compositions، «نوار خبر (روی آنتن)» را باز کنید و از تایم‌لاین عنصر <bdi>crawl</bdi> را انتخاب کنید. نوار تیره و بخش قرمز «خبر فوری» هرکدام لایهٔ جداگانه‌ای دارند.',
      'نزّل <a href="examples/ar/news-crawl.cgproj" download>مشروع شريط العناوين</a>. من الصفحة الرئيسية اضغط <bdi dir="ltr">Import project</bdi> وافتح الملف. من <bdi dir="ltr">Compositions</bdi> افتح «شريط الأخبار المباشر»، ثم حدّد <bdi dir="ltr">crawl</bdi> في الخط الزمني. للشريط الكحلي ولافتة «أخبار عاجلة» طبقتان منفصلتان.',
    ),
    tr(
      'Download the marker above. In <b>Project Assets → + → Image…</b> import <code>news-marker.png</code>. Keep the file in Project Assets. You will assign it to the Crawl through its separator picker.',
      'نشان بالا را دریافت و فایل <code>news-marker.png</code> را از <bdi>Project Assets → + → Image…</bdi> وارد کنید. همین که فایل در فهرست پروژه باشد کافی است. در مرحلهٔ بعد آن را به جداکنندهٔ Crawl اختصاص می‌دهید.',
      'نزّل العلامة أعلاه واستورد <code>news-marker.png</code> من <bdi>Project Assets → + → Image…</bdi>. اترك الصورة ضمن أصول المشروع. ستربطها بالشريط في الخطوة التالية من منتقي الفواصل.',
    ),
    tr(
      'In <b>Crawl</b> set direction to <code>ltr</code> for the English headlines and keep speed at <b>120 px/s</b>. Set gap to <b>32 px</b>. Switch separator from text to image, open the image chooser and select <b>news-marker (project)</b>. Set width and height to 40 px and its vertical offset to −4 px.',
      'در بخش <bdi>Crawl</bdi>، direction را روی <code>rtl</code> و سرعت را روی ۱۲۰ پیکسل‌برثانیه بگذارید. gap را ۳۲ پیکسل کنید. برای separator به‌جای text گزینهٔ image را بزنید، در فهرست تصویرها <bdi>news-marker (project)</bdi> را انتخاب کنید، عرض و ارتفاع را ۴۰ پیکسل و vertical offset تصویر را منفی ۴ پیکسل بدهید.',
      'في قسم <bdi>Crawl</bdi> اضبط direction على <code>rtl</code> والسرعة على ١٢٠ بكسلاً في الثانية وgap على ٣٢ بكسلاً. غيّر separator من text إلى image، وافتح منتقي الصور واختر <bdi>news-marker (project)</bdi>. اضبط العرض والارتفاع على ٤٠ بكسلاً والإزاحة الرأسية للصورة على سالب ٤ بكسلات.',
    ),
    tr(
      'Return to the main composition Evening headlines and open Preview. In the Headlines list check the first two rows, <bdi>Clear skies this afternoon</bdi> and <bdi>Kickoff at 18:00</bdi>. Press Play. The two headlines cross the band from right to left with one moving logo between them. The red label stays in position. Use Stop when finished.',
      'به کامپوزیشن اصلی «زیرنویس حرکت افقی» برگردید و Preview را باز کنید. در فهرست تیترها، دو ردیف اول را به «هوا امروز آفتابی است» و «مسابقه ساعت ۱۸ آغاز می‌شود» تغییر دهید. Play را بزنید. دو خبر از چپ به راست در نوار تیره حرکت می‌کنند، بینشان یک نشان متحرک است و برچسب قرمز سر جای خود می‌ماند. در پایان Stop را بزنید.',
      'عُد إلى التركيب الرئيسي «شريط العناوين» وافتح <bdi dir="ltr">Preview</bdi>. في قائمة العناوين تحقّق من السطرين الأولين «سماء صافية بعد الظهر» و«تنطلق المباراة الساعة السادسة». اضغط <bdi dir="ltr">Play</bdi>. يعبر الخبران الشريط من اليسار إلى اليمين وبينهما شعار متحرّك، وتبقى اللافتة الحمراء ثابتة. اضغط <bdi dir="ltr">Stop</bdi> عند الانتهاء.',
    ),
  ];
  const sections = [
    [
      tr(
        'Direction, pace and the gap between items',
        'جهت خواندن، سرعت و فاصلهٔ تیترها',
        'اتجاه القراءة والسرعة والتباعد',
      ),
      [
        [
          'direction · rtl / ltr',
          tr(
            'Choose the reading direction of your headlines. For Persian or Arabic, rtl brings text in at the left edge and moves it to the right. For English, ltr brings it in at the right edge and moves it left. Each headline keeps its own text run, so an English team name can stay readable inside a Persian line.',
            'جهت خواندن تیترها را انتخاب کنید. برای فارسی و عربی، rtl خبر را از لبهٔ چپ وارد می‌کند و به راست می‌برد. برای انگلیسی، ltr خبر را از لبهٔ راست وارد می‌کند و به چپ می‌برد. هر خبر جدا نمایش داده می‌شود تا نام انگلیسی تیم هم در یک تیتر فارسی درست خوانده شود.',
            'اختر اتجاه قراءة الأخبار. يدخل النص الفارسي أو العربي من الحافة اليسرى في rtl ويتحرّك يميناً. يدخل الإنجليزي من اليمين في ltr ويتحرّك يساراً. يُعرض كل خبر كوحدة مستقلة، فتظلّ الأسماء الإنجليزية مقروءة داخل السطر العربي.',
          ),
        ],
        [
          'speed / gap',
          tr(
            'Speed uses composition pixels per second, with 1 as the minimum. At 120 px/s a point travels 600 composition pixels in five seconds. Gap is the empty space between adjacent pieces. With an image separator you see a gap before and after it. To spread headlines apart without changing their speed, raise the gap. A longer headline or wider logo lengthens a pass.',
            'واحد سرعت پیکسلِ کامپوزیشن بر ثانیه و حداقل آن ۱ است. در سرعت ۱۲۰، هر نقطه طی پنج ثانیه ۶۰۰ پیکسل روی کامپوزیشن جابه‌جا می‌شود. gap فاصلهٔ خالی بین دو جزء مجاور است. اگر جداکننده تصویر باشد، دو طرفش این فاصله را می‌بینید. برای فاصله دادن به خبرها با همان سرعت، gap را زیاد کنید. تیتر بلندتر یا نشان پهن‌تر زمان یک دور را افزایش می‌دهد.',
            'تُقاس السرعة ببكسلات التركيب في الثانية، وأدنى قيمة ١. عند ١٢٠ بكسلاً في الثانية تقطع النقطة ٦٠٠ بكسل خلال خمس ثوانٍ. يحدّد gap المساحة الفارغة بين جزأين متتابعين، فتظهر مسافة على جانبي الفاصل المصوّر. زِد الفجوة لتباعد الأخبار بالسرعة نفسها. يطيل الخبر الأطول أو الشعار الأعرض مدة الدورة.',
          ),
        ],
        [
          'digits / Items',
          tr(
            'Use Keyboard to retain typed digit forms, or choose Persian, Latin or Arabic-Indic for a consistent set. A bound headlines list exposes its digits in Dynamic / Data. For directly authored items use Items to edit one headline per row, append another, reorder with the row controls or remove it. These entries seed the list shown in Preview.',
            'با Keyboard شکل رقم‌ها هنگام تایپ حفظ می‌شود. برای یکدست‌کردن رقم‌ها Persian، Latin یا Arabic-Indic را انتخاب کنید. اگر تیترها به فیلد لیستی وصل‌اند، انتخاب رقم در Dynamic / Data همان فیلد دیده می‌شود. برای ورود دستی از Items استفاده کنید. هر ردیف یک خبر است. می‌توانید ردیف بیفزایید، با کنترل‌های ردیف جابه‌جایش کنید یا آن را حذف کنید. فهرست اولیهٔ Preview از همین تیترها می‌آید.',
            'يحافظ Keyboard على شكل الأرقام المكتوبة، ويمكن توحيده باختيار Persian أو Latin أو Arabic-Indic. إذا رُبطت الأخبار بحقل قائمة تظهر إعدادات أرقامه في Dynamic / Data. لتحرير العناوين مباشرة اكتب خبراً في كل صف من Items، وأضف صفاً وغيّر ترتيبه بأدوات الصف أو احذفه. تُستخدم هذه الأخبار قيماً ابتدائية للمعاينة.',
          ),
        ],
      ],
    ],
    [
      tr('A glyph or a station logo', 'جداکنندهٔ متنی یا نشان شبکه', 'فاصل نصي أو شعار القناة'),
      [
        [
          'separator → text',
          tr(
            'Enter a character such as ◆, • or a short text. The starter uses ◆. The separator appears between headlines. With an empty text value, the gap alone separates them. Switching back from image clears the selected artwork, so type the glyph again.',
            'یک نویسه مثل ◆ یا • یا یک متن کوتاه وارد کنید. نمونهٔ آماده از ◆ استفاده می‌کند. این جداکننده بین تیترها دیده می‌شود. اگر مقدار text خالی باشد فقط فاصله می‌ماند. وقتی از image به text برمی‌گردید، تصویر پاک می‌شود و باید نویسهٔ دلخواه را دوباره وارد کنید.',
            'أدخل محرفاً مثل ◆ أو • أو نصاً قصيراً. يستخدم النموذج ◆. يظهر الفاصل بين العناوين. إذا أفرغت النص بقيت الفجوة وحدها. عند الرجوع من image إلى text يُمحى اختيار الصورة، فأدخل المحرف من جديد.',
          ),
        ],
        [
          'separator → image',
          tr(
            'The picker lists pictures in Project Assets and Shared Library and identifies which collection contains each one. Choosing image activates the picker. A specific picture must be selected before the width, height and vertical offset controls appear.',
            'فهرست، تصویرهای Project Assets و Shared Library را با نام مجموعه نشان می‌دهد. با زدن image کنترل انتخاب تصویر ظاهر می‌شود. برای دیدن کنترل عرض، ارتفاع و جابه‌جایی عمودی باید فایل تصویر را هم انتخاب کنید.',
            'يعرض المنتقي الصور الموجودة في Project Assets وShared Library ويبيّن مصدر كل منها. يتيح image اختيار صورة. تظهر عناصر تحكّم العرض والارتفاع والإزاحة بعد اختيار الملف نفسه.',
          ),
        ],
        [
          'width / height / vertical offset',
          tr(
            'A new logo starts in a 48 × 48 px box. The image fits inside it while preserving its proportions. The box width reserves space on the moving track. With a narrow portrait logo inside a wide box, unused horizontal space will remain around the artwork. Negative vertical offset lifts only the logo. Positive lowers it.',
            'جداکنندهٔ تصویری تازه با کادر ۴۸ × ۴۸ پیکسل ساخته می‌شود. تصویر با حفظ نسبت داخل کادر جا می‌گیرد و عرض کادر روی نوار حرکت فضا می‌گیرد. اگر لوگوی باریکی را در کادر پهن بگذارید، اطراف خود لوگو خالی می‌ماند. vertical offset منفی فقط نشان را بالا می‌برد و مقدار مثبت آن را پایین می‌آورد.',
            'يبدأ الشعار الجديد في صندوق ٤٨ × ٤٨ بكسلاً. تحتفظ الصورة بتناسبها داخل الصندوق، ويُحجز عرض الصندوق في مسار الحركة. لذلك يترك الشعار الرفيع فراغاً جانبياً إذا كان صندوقه عريضاً. ترفع الإزاحة الرأسية السالبة الشعار وحده وتخفضه القيمة الموجبة.',
          ),
        ],
      ],
    ],
    [
      tr(
        'Size the band and align its contents',
        'اندازهٔ نوار و تراز اجزای آن',
        'أبعاد الشريط ومحاذاة محتواه',
      ),
      [
        [
          'Transform · Position / Size / Scale',
          tr(
            'Position X and Y place the entire window on the canvas. Width sets how much of the crawl is visible at once. Height sets the space available for lettering and logos. Scale X/Y enlarges or shrinks the finished element, including its type and image. Use equal scale values to preserve proportions. To widen the viewing window at the same text size change Width.',
            'X و Y در Position کل پنجرهٔ نوار را روی بوم جابه‌جا می‌کنند. Width تعیین می‌کند چه مقدار از خبر هم‌زمان دیده شود و Height فضای عمودی حروف و لوگو است. Scale در دو محور کل عنصر، از جمله نوشته و تصویر، را کوچک یا بزرگ می‌کند. برای حفظ تناسب دو مقدار را برابر بگذارید. اگر پنجرهٔ عریض‌تر با همان اندازهٔ متن می‌خواهید، Width را عوض کنید.',
            'يضبط X وY موضع نافذة الشريط كاملة. يحدّد Width مقدار النص الظاهر في اللحظة نفسها ويحدّد Height حيّز الحروف والشعار. يغيّر Scale X/Y حجم العنصر كله بما فيه الخط والصورة. استخدم نسبتين متساويتين لحفظ التناسب. لتوسيع النافذة مع بقاء حجم الحروف غيّر Width.',
          ),
        ],
        [
          'Crawl Text · Font family / weight / size / text color',
          tr(
            'Choose a project typeface or a shared font that contains the required alphabet. The starter uses Vazirmatn at 32 px and weight 600. Weight controls the thickness of the letters. Size changes their measured width and therefore the time each headline occupies the band. Set text color against the backing layer. In this starter the backing is the separate shape named bar.',
            'قلمی از پروژه یا کتابخانه انتخاب کنید که حروف موردنیاز را داشته باشد. در نمونهٔ آماده قلم وزیرمتن با اندازهٔ ۳۲ پیکسل و وزن ۶۰۰ به کار رفته است. weight ضخامت حروف است. size عرض واقعی متن و مدت حضور آن روی نوار را هم عوض می‌کند. رنگ را با توجه به زمینه تعیین کنید. زمینهٔ این نمونه شکل جداگانه‌ای به نام bar است.',
            'اختر خطاً من المشروع أو المكتبة يتضمّن الحروف المطلوبة. يستخدم النموذج Vazirmatn بمقاس ٣٢ بكسلاً وسماكة ٦٠٠. تضبط weight سماكة الحروف. يغيّر size العرض المقاس للنص والمدة التي يحتلها الخبر أثناء مروره. اضبط text color فوق لون الخلفية، وهي في هذا النموذج طبقة شكل منفصلة باسم bar.',
          ),
        ],
        [
          'Vertical alignment / Text vertical offset',
          tr(
            'Top, Middle or Bottom aligns the text and the separator within the band. Text vertical offset then moves just the letters, in scene pixels. For a visually low logo, leave the text in place and reduce the image separator’s own vertical offset. Horizontal placement along the band comes from the scrolling direction and pace.',
            'Top و Middle و Bottom متن و جداکننده را داخل ارتفاع نوار تراز می‌کنند. بعد از تراز، Text vertical offset فقط نوشته را برحسب پیکسل جابه‌جا می‌کند. اگر لوگو پایین‌تر به نظر می‌رسد، متن را سر جایش نگه دارید و vertical offset خود تصویر را کم کنید. جای افقی خبرها در طول پخش از جهت و سرعت حرکت می‌آید.',
            'تحاذي Top وMiddle وBottom النص والفاصل داخل ارتفاع الشريط. بعد المحاذاة يحرّك Text vertical offset الحروف وحدها ببكسلات المشهد. إذا بدا الشعار منخفضاً فأبقِ النص مكانه وقلّل الإزاحة الرأسية للصورة نفسها. يتحدّد الموضع الأفقي المتغيّر بالاتجاه والسرعة.',
          ),
        ],
        [
          'Text Shadow / Filter / Opacity',
          tr(
            'To lift white text from a changing picture, start with a dark shadow, X 0, Y 2 px and blur 4 px. Transform Opacity fades the whole element. Filter offers blur, brightness, contrast, grayscale, hue rotate, invert, opacity, saturate and sepia. A diamond next to a setting lets you keyframe that value while the crawl continues at its configured speed.',
            'برای خوانا ماندن متن سفید روی تصویر متغیر، از سایه‌ای تیره با X صفر، Y دو پیکسل و blur چهار پیکسل شروع کنید. Opacity در Transform کل عنصر را محو می‌کند. Filter شامل blur، brightness، contrast، grayscale، hue rotate، invert، opacity، saturate و sepia است. لوزی کنار گزینه یعنی می‌توانید همان مقدار را کی‌فریم بدهید و خبر همچنان با سرعت تعیین‌شده حرکت می‌کند.',
            'لإبراز النص الأبيض فوق صورة متغيّرة ابدأ بظل داكن وإزاحة X صفر وY بكسلين وتمويه ٤ بكسلات. تخفّف Opacity في Transform عتامة العنصر كله. يضم Filter التمويه والسطوع والتباين والرمادي وتدوير اللون والعكس والعتامة والتشبّع والسيبيا. تتيح الماسة بجانب الخيار ضبط إطارات مفتاحية لقيمته مع استمرار حركة الأخبار بالسرعة المحدّدة.',
          ),
        ],
      ],
    ],
    [
      tr('How a run repeats or ends', 'تکرار و پایان پخش نوار', 'تكرار الدورة وإنهاء الشريط'),
      [
        [
          'repeat · infinite / count / passes',
          tr(
            'Infinite keeps feeding the list until stopped. Select count to expose passes, then enter a whole number of at least 1. With two passes, the last headline of the second round clears the far edge completely. The separator appears between items and never follows the final item of a finite run.',
            'infinite فهرست را تا زمان توقف تکرار می‌کند. با انتخاب count، فیلد passes نمایان می‌شود. در آن یک عدد صحیح از ۱ به بالا بدهید. در دو دور، آخرین تیتر دور دوم کاملاً از لبهٔ مقابل خارج می‌شود. جداکننده بین دو خبر است و پس از آخرین خبر اجرای محدود نمایش داده نمی‌شود.',
            'يعيد infinite إدخال الأخبار حتى الإيقاف. اختر count لإظهار passes وأدخل عدداً صحيحاً يبدأ من ١. عند اختيار دورتين يغادر آخر خبر من الدورة الثانية الحافة المقابلة بالكامل. يفصل الشعار بين خبرين ولا يظهر بعد الخبر الأخير في التشغيل المحدود.',
          ),
        ],
        [
          'cycle seam · seamless / drain',
          tr(
            'Seamless feeds the first headline of the new pass after the last one, keeping the stream continuous. Drain lets the last headline leave the window before the next pass begins. Compare both with two short headlines, repeat count 2 and the same speed. Observe the end of the first pass.',
            'در seamless اولین تیتر دور بعد پس از آخرین تیتر دور قبلی می‌آید و نوار پیوسته حرکت می‌کند. در drain آخرین تیتر از نوار بیرون می‌رود و بعد دور جدید شروع می‌شود. با دو تیتر کوتاه، دو دور و سرعت ثابت هر دو حالت را در انتهای دور اول مقایسه کنید.',
            'يدرِج seamless أول خبر في الدورة الجديدة خلف آخر خبر لتبقى الحركة متصلة. ينتظر drain خروج آخر خبر من النافذة قبل بدء الدورة التالية. قارن الحالتين في نهاية الدورة الأولى باستخدام خبرين قصيرين ودورتين بالسرعة نفسها.',
          ),
        ],
        [
          'Playback · Auto-out / Content-driven',
          tr(
            'To close the graphic when its news finishes, give the Crawl a finite count. In composition Playback use Auto-out and a Content-driven hold. Under Which content closes the graphic? include the Crawl and review other enabled drivers. The outro starts once all participating content completes. An enabled infinite crawl keeps the graphic open until Stop.',
            'برای اینکه با پایان خبرها خود گرافیک هم بسته شود، تعداد دور محدود بدهید. در Playback کامپوزیشن حالت Auto-out و مکث Content-driven را انتخاب کنید. در Which content closes the graphic? این Crawl را فعال و دیگر موارد انتخابی را بررسی کنید. بعد از اتمام تمام موارد فعال، خروج گرافیک شروع می‌شود. Crawl نامحدودِ فعال گرافیک را تا Stop نگه می‌دارد.',
            'لإغلاق الرسم بانتهاء الأخبار حدّد عدداً محدوداً للدورات. في Playback للتركيب اختر Auto-out وثباتاً من نوع Content-driven. ضمّ الشريط ضمن Which content closes the graphic? وراجع بقية العناصر المفعّلة. يبدأ الخروج بعد انتهاء جميع العناصر المشاركة. يُبقي الشريط اللانهائي المفعّل الرسم مفتوحاً حتى Stop.',
          ),
        ],
      ],
    ],
  ];
  const checkTitle = tr(
    'Three checks in Preview',
    'سه بررسی در Preview',
    'ثلاثة اختبارات في Preview',
  );
  const checks = [
    tr(
      'If the editing canvas looks still, run Play in Preview. Dragging the timeline cursor changes the sampled frame and keyed appearance. The headlines advance during playback.',
      'اگر بوم ویرایش ثابت است، در Preview دکمهٔ Play را بزنید. کشیدن نشانگر تایم‌لاین فریم و ظاهر کی‌فریم‌شده را عوض می‌کند. حرکت تیترها را هنگام پخش می‌بینید.',
      'إذا بدت اللوحة ساكنة فاضغط Play في Preview. يغيّر سحب مؤشر الزمن الإطار المعروض والخصائص المتحركة، أمّا مرور العناوين فتراه أثناء التشغيل.',
    ),
    tr(
      'If the marker looks stretched or clipped, check the actual logo aspect, its own width and height, the band height, its two scale values and the separate logo offset. Compare at full size. A transparent margin in the PNG is part of the picture.',
      'اگر نشان کشیده یا بریده دیده می‌شود، نسبت اصلی تصویر، عرض و ارتفاع خود نشان، ارتفاع نوار، دو مقدار Scale و جابه‌جایی عمودی نشان را بررسی کنید. نتیجه را در اندازهٔ واقعی ببینید. حاشیهٔ شفاف فایل PNG هم بخشی از تصویر است.',
      'إذا بدا الشعار مشوّهاً أو مقصوصاً فتأكّد من نسبته الأصلية وأبعاد صندوقه وارتفاع الشريط ومقداري Scale وإزاحة الشعار. قارن في الحجم الكامل. تدخل الهوامش الشفافة لملف PNG ضمن الصورة.',
    ),
    tr(
      'If the strip finishes but its red label and backing stay on screen, check the parent composition’s Playback mode and hold drivers. This starter is authored for manual Stop. A timed or content-driven exit requires the matching composition settings.',
      'اگر خبرها تمام می‌شوند ولی زمینه و برچسب قرمز روی تصویر می‌مانند، حالت Playback و عناصر تعیین‌کنندهٔ پایان مکث در کامپوزیشن مادر را بررسی کنید. این نمونه برای توقف دستی ساخته شده است. برای خروج خودکار باید تنظیم مربوط به زمان یا پایان محتوا را در کامپوزیشن هم اعمال کنید.',
      'إذا انتهت الأخبار وبقيت اللافتة والخلفية على الشاشة، فراجع وضع Playback وعناصر الثبات في التركيب الأم. صُمّم هذا النموذج للإيقاف اليدوي. يتطلّب الخروج التلقائي ضبط التركيب بحسب التوقيت أو اكتمال المحتوى.',
    ),
  ];
  const body = title.map((_, lang) => {
    const rows = (items) =>
      items
        .map(
          ([label, text]) =>
            '<tr><th scope="row"><bdi dir="ltr">' +
            label +
            '</bdi></th><td>' +
            text[lang] +
            '</td></tr>',
        )
        .join('');
    const list = (items) => items.map((item) => '<li>' + item[lang] + '</li>').join('');
    return (
      '<p>' +
      intro[lang] +
      '</p><p><a href="../examples/news-marker.png" download="news-marker.png"><img src="../examples/news-marker.png" width="40" height="40" alt="' +
      sampleAlt[lang] +
      '"> ' +
      sampleText[lang] +
      '</a></p>' +
      '<h3>' +
      setup[lang] +
      '</h3><ol>' +
      list(steps) +
      '</ol>' +
      sections
        .map(
          ([heading, items]) =>
            '<h3>' +
            heading[lang] +
            '</h3><table><thead><tr><th>' +
            ['Control', 'گزینه', 'الخيار'][lang] +
            '</th><th>' +
            ['What to watch', 'تغییر قابل مشاهده', 'الأثر في العرض'][lang] +
            '</th></tr></thead><tbody>' +
            rows(items) +
            '</tbody></table>',
        )
        .join('') +
      '<h3>' +
      checkTitle[lang] +
      '</h3><ul>' +
      list(checks) +
      '</ul>'
    );
  });
  chapter('crawl-controls', 'elements', title, body);
})();
