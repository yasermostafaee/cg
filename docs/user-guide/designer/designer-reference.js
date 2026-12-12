/* global chapter */
// English control names identify the actual labels in the Designer interface.
(() => {
  const stepHeading = ['Try it in Designer', 'در Designer امتحان کنید', 'جرّب في Designer'];
  const propertyHeading = [
    'Controls and their effects',
    'گزینه‌ها و اثر هرکدام',
    'عناصر التحكّم وتأثيرها',
  ];
  const checkHeading = ['Check the result', 'نتیجه را بررسی کنید', 'تحقّق من النتيجة'];
  const labels = ['Control', 'گزینه', 'الخيار'];
  const effects = ['What changes', 'چه چیزی تغییر می‌کند', 'ما الذي يتغيّر'];
  function reference(id, group, titles, introduction, steps, properties, check) {
    const body = titles.map((_, lang) => {
      const instructions = steps.map((step) => '<li>' + step[lang] + '</li>').join('');
      const rows = properties
        .map(
          ([label, ...description]) =>
            '<tr><th scope="row"><bdi>' +
            label +
            '</bdi></th><td>' +
            description[lang] +
            '</td></tr>',
        )
        .join('');
      return (
        '<p>' +
        introduction[lang] +
        '</p><h3>' +
        stepHeading[lang] +
        '</h3><ol>' +
        instructions +
        '</ol><h3>' +
        propertyHeading[lang] +
        '</h3><table><thead><tr><th>' +
        labels[lang] +
        '</th><th>' +
        effects[lang] +
        '</th></tr></thead><tbody>' +
        rows +
        '</tbody></table><h3>' +
        checkHeading[lang] +
        '</h3><p>' +
        check[lang] +
        '</p>'
      );
    });
    chapter(id, group, titles, body);
  }

  reference(
    'projects',
    'workspace',
    [
      'Creating, opening and saving projects',
      'ساختن، باز کردن و ذخیرهٔ پروژه',
      'إنشاء المشاريع وفتحها وحفظها',
    ],
    [
      'A .cgproj project is the editable master. A composition inside it becomes the template that an operator loads in CG Control. Choose the project frame rate before laying out cues.',
      'فایل پروژه با پسوند <bdi>.cgproj</bdi> نسخهٔ قابل ویرایش طرح است. از کامپوزیشن داخل آن قالبی می‌سازید که اپراتور در CG Control بارگذاری می‌کند. نرخ فریم پروژه را پیش از زمان‌بندی انتخاب کنید.',
      'ملف المشروع بصيغة <bdi>.cgproj</bdi> هو النسخة القابلة للتحرير. تُصدَّر إحدى تراكيبه كقالب يحمّله المشغّل في CG Control. حدّد معدل الإطارات قبل ضبط التوقيت.',
    ],
    [
      [
        'From Home choose <b>New project</b>. Give it a name, choose a resolution or Custom W × H, and set the frame rate to match your output.',
        'در صفحهٔ خانه <b>New project</b> را بزنید. نام پروژه، رزولوشن آماده یا Custom W × H و نرخ فریم مناسب خروجی را تعیین کنید.',
        'اختر <b>New project</b> من الصفحة الرئيسية. اكتب الاسم واختر الدقة أو حدّد العرض والارتفاع بنفسك، ثم طابق معدل الإطارات مع الخرج.',
      ],
      [
        'For a ten-second graphic at 25 fps, enter a duration of 10 seconds. Check that Total frames reads 250, then create the project. To study a working design, open a starter card from Home instead.',
        'برای طرح ده‌ثانیه‌ای با نرخ ۲۵ فریم‌برثانیه، مدت را ۱۰ ثانیه بدهید. Total frames باید ۲۵۰ شود. پروژه را بسازید. برای مطالعهٔ طرح تکمیل‌شده، از صفحهٔ خانه یک نمونهٔ آماده باز کنید.',
        'لرسم مدته عشر ثوانٍ بمعدل ٢٥ إطاراً في الثانية، أدخل مدة ١٠ ثوانٍ وتحقّق من وصول Total frames إلى ٢٥٠. أنشئ المشروع. ويمكن فتح نموذج من الصفحة الرئيسية لدراسة تصميم جاهز.',
      ],
      [
        'Use <b>File → Save</b>, then <b>Save As</b> to keep an independent revision. Return Home and reopen the saved project from Recent or File → Open.',
        'از <b>File → Save</b> ذخیره کنید. برای نگه‌داشتن نسخهٔ جداگانه <b>Save As</b> را بزنید. به خانه برگردید و پروژهٔ ذخیره‌شده را از فهرست اخیر یا File → Open باز کنید.',
        'احفظ من <b>File → Save</b> واستعمل <b>Save As</b> للاحتفاظ بنسخة مستقلة. عُد إلى الصفحة الرئيسية وافتح مشروعك من القائمة الأخيرة أو من File → Open.',
      ],
    ],
    [
      [
        'Resolution / Frame rate',
        'Resolution sets the canvas pixel grid. The chosen project rate is shown read-only in the composition Inspector.',
        'رزولوشن شبکهٔ پیکسلی بوم را تعیین می‌کند. نرخ فریم انتخابی در پنل ویژگی‌های کامپوزیشن به‌صورت فقط‌خواندنی دیده می‌شود.',
        'تحدّد الدقة شبكة بكسلات اللوحة. يظهر معدل المشروع في خصائص التركيب للقراءة فقط.',
      ],
      [
        'Total frames / Duration',
        'Two views of the same length. Use frames to line up a cue exactly or seconds to set a rough running time.',
        'هر دو طول یکسانی را نشان می‌دهند. برای نشانهٔ دقیق از فریم و برای مدت تقریبی از ثانیه استفاده کنید.',
        'يعرضان المدة نفسها. استخدم الإطارات لضبط إشارة دقيقة والثواني لتقدير مدة العرض.',
      ],
      [
        'Edit → Project defaults…',
        'Set starting values for future projects. Use the current composition Inspector for its editable dimensions.',
        'مقادیر اولیهٔ پروژه‌های بعدی را تعیین می‌کند. برای تغییر ابعاد کامپوزیشن فعلی به پنل ویژگی‌های همان کامپوزیشن بروید.',
        'يضبط القيم الابتدائية للمشاريع اللاحقة. يمكن تعديل أبعاد التركيب المفتوح من خصائصه.',
      ],
      [
        'Rename Project… / Close project',
        'Rename the project in File or by double-clicking its name in the top bar. Closing or switching with unsaved work opens the save decision.',
        'نام پروژه را از File یا با دوبارکلیک روی نام بالای صفحه تغییر دهید. هنگام بستن یا عوض کردن پروژه، برنامه دربارهٔ تغییرات ذخیره‌نشده سؤال می‌کند.',
        'أعد التسمية من File أو بالنقر المزدوج على الاسم في الشريط العلوي. عند الإغلاق أو الانتقال يسألك التطبيق عن التغييرات غير المحفوظة.',
      ],
    ],
    [
      'Reopen the saved project and check the composition names and frame rate. To give a template to an operator, export the intended composition as a .vcg.',
      'پروژهٔ ذخیره‌شده را دوباره باز کنید و نام کامپوزیشن‌ها و نرخ فریم را بررسی کنید. برای تحویل قالب به اپراتور، از کامپوزیشن مورد نظر خروجی .vcg بگیرید.',
      'أعد فتح المشروع وتحقّق من أسماء التراكيب ومعدل الإطارات. لتسليم قالب للمشغّل، صدّر التركيب المطلوب بصيغة .vcg.',
    ],
  );

  reference(
    'workspace',
    'workspace',
    ['The workspace and selection', 'محیط کار و انتخاب عناصر', 'مساحة العمل وتحديد العناصر'],
    [
      'The canvas shows the active composition at the playhead. Its selection determines what appears in the Inspector. Use the timeline layer list to select items hidden behind other artwork.',
      'بوم کامپوزیشن فعال را در فریم فعلی نشان می‌دهد. گزینه‌های پنل ویژگی‌ها به انتخاب شما بستگی دارند. برای انتخاب عنصری که پشت گرافیک دیگری قرار دارد، از فهرست لایه‌های تایم‌لاین استفاده کنید.',
      'تعرض اللوحة التركيب المفتوح عند مؤشر الزمن. تتغيّر الخصائص حسب العنصر المحدّد. استخدم قائمة الطبقات لتحديد عنصر تحجبه رسومات أخرى.',
    ],
    [
      [
        'Open a starter, double-click a composition to open it, then click a visible title with <b>Select</b>. Rename the element in the Inspector so you can identify it in the timeline.',
        'یک طرح آماده باز کنید، روی یک کامپوزیشن دوبارکلیک کنید و با ابزار <b>Select</b> عنوانی را انتخاب کنید. نام عنصر را در پنل ویژگی‌ها تغییر دهید تا در تایم‌لاین قابل تشخیص باشد.',
        'افتح نموذجاً ثم انقر نقراً مزدوجاً على التركيب. حدّد عنواناً بأداة <b>Select</b> وأعد تسميته في الخصائص لتجده في المخطط الزمني.',
      ],
      [
        'Shift-click another element. Shared properties appear for the selection. Click the empty canvas or press Esc to reach composition settings.',
        'با نگه‌داشتن Shift روی عنصر دوم کلیک کنید تا ویژگی‌های مشترک ظاهر شوند. با کلیک روی فضای خالی بوم یا Esc تنظیمات کامپوزیشن را ببینید.',
        'انقر على عنصر ثانٍ مع Shift لعرض الخصائص المشتركة. انقر على مساحة فارغة أو اضغط Esc للوصول إلى خصائص التركيب.',
      ],
      [
        'Use the Hand tool to pan the workspace and Ctrl + wheel to zoom. Switch back to Select before dragging a layer. Resize the panel splitters for a closer look at the timeline.',
        'با ابزار Hand نمای بوم را جابه‌جا کنید و با Ctrl و چرخ ماوس بزرگ‌نمایی کنید. قبل از کشیدن لایه به Select برگردید. برای دیدن تایم‌لاین، جداکننده‌های پنل‌ها را بکشید.',
        'استعمل Hand لتحريك مجال الرؤية وعجلة الفأرة مع Ctrl للتكبير. ارجع إلى Select قبل سحب الطبقة. اسحب الفواصل لتوسيع المخطط الزمني.',
      ],
    ],
    [
      [
        'Compositions / Project Assets / Shared Library',
        'Open scenes, manage this project’s media or reuse shared pictures and fonts. Drag a supported asset onto the active canvas.',
        'کامپوزیشن‌ها را باز کنید، رسانه‌های پروژه را مدیریت کنید یا از تصاویر و فونت‌های مشترک استفاده کنید. فایل قابل استفاده را روی بوم فعال بکشید.',
        'افتح التراكيب وأدر وسائط المشروع أو أعد استعمال الصور والخطوط المشتركة. اسحب الأصل المدعوم إلى اللوحة النشطة.',
      ],
      [
        'Canvas / Timeline',
        'Canvas handles change geometry. Timeline rows select and order elements, show their lifespans and expose animated properties.',
        'دستگیره‌های بوم هندسه را تغییر می‌دهند. ردیف‌های تایم‌لاین برای انتخاب، ترتیب، مدت حضور و ویژگی‌های متحرک عناصر هستند.',
        'تعدّل مقابض اللوحة الأبعاد والموضع. تتيح صفوف المخطط تحديد العناصر وترتيبها ورؤية مدة ظهورها وخصائص الحركة.',
      ],
      [
        'Inspector / Issues',
        'The Inspector edits the selection. Issues locates validation problems that matter at export. Click the active composition’s Preview button to rehearse with data.',
        'در پنل ویژگی‌ها انتخاب فعلی را ویرایش کنید. Issues اشکال‌های مؤثر بر خروجی را نشان می‌دهد. دکمهٔ Preview کنار نام کامپوزیشن اجرای آزمایشی با داده را باز می‌کند.',
        'تعدّل لوحة الخصائص التحديد الحالي. تعرض Issues مشكلات التحقق المتعلقة بالتصدير. افتح Preview للتركيب النشط لتجربته بالبيانات.',
      ],
      [
        'View / Help',
        'Ruler (R), Snapping and fullscreen (F11) affect the editing view. Help → Keyboard Shortcuts lists the physical keys used by the editor.',
        'Ruler با کلید R، Snapping و تمام‌صفحه با F11 نمای ویرایش را تنظیم می‌کنند. فهرست کلیدها در Help → Keyboard Shortcuts است.',
        'تضبط Ruler بالمفتاح R والمحاذاة المغناطيسية وملء الشاشة بالمفتاح F11 طريقة العرض. يعرض Help → Keyboard Shortcuts المفاتيح الفعلية للمحرّر.',
      ],
    ],
    [
      'If Transform has disappeared, check the selection. A blank selection shows composition settings, multiple elements show shared controls, and a selected keyframe opens its own Inspector.',
      'اگر Transform را نمی‌بینید، انتخاب را بررسی کنید. با لغو انتخاب، تنظیمات کامپوزیشن دیده می‌شود. انتخاب گروهی گزینه‌های مشترک دارد و کی‌فریم پنل ویژگی‌های خود را دارد.',
      'إذا غابت Transform فراجع التحديد. يعرض التحديد الفارغ خصائص التركيب، والتحديد المتعدد الخصائص المشتركة، وللإطار المفتاحي لوحة خاصة.',
    ],
  );

  // Each row has the same three translations in reading order. The first column
  // of a property row is the exact control name in the English editor.
  const tr = (line) => line.split(' | ');
  function page(id, group, title, introduction, steps, rows, check) {
    reference(id, group, tr(title), tr(introduction), steps.map(tr), rows.map(tr), tr(check));
  }

  page(
    'compositions',
    'workspace',
    'Compositions and reusable instances | کامپوزیشن‌ها و استفادهٔ مجدد از آن‌ها | التراكيب وإعادة استخدام نُسخها',
    'Build a lower-third once and place it in a larger programme graphic. A composition owns its elements, fields and playback settings. An instance places that design inside another composition. | یک زیرنویس معرفی بسازید و آن را در طرح بزرگ‌تر برنامه استفاده کنید. هر کامپوزیشن عناصر، فیلدها و تنظیمات پخش خود را دارد. با قرار دادن یک نمونه از آن، طرح در کامپوزیشن دیگری هم نمایش داده می‌شود. | صمّم شريط تعريف مرة واحدة واستخدمه داخل رسم أكبر للبرنامج. لكل تركيب عناصره وحقوله وتوقيته. تؤدي إضافة نسخة منه إلى عرض التصميم داخل تركيب آخر.',
    [
      'In <b>Compositions</b> use + to create a small composition named Name strap. Add a shape and text inside it. | در پنل <b>Compositions</b> با + یک کامپوزیشن کوچک به نام «نام مهمان» بسازید و داخل آن یک شکل و متن بگذارید. | أنشئ تركيباً صغيراً باسم «اسم الضيف» بواسطة + في <b>Compositions</b>، ثم أضف إليه شكلاً ونصاً.',
      'Double-click the parent composition. Right-click Name strap in the list and choose <b>Add to composition</b>. Select its instance on the parent canvas and resize it. | روی کامپوزیشن مادر دوبارکلیک کنید. در فهرست روی «نام مهمان» راست‌کلیک کنید و <b>Add to composition</b> را بزنید. نمونه را روی بوم مادر انتخاب کنید و اندازه‌اش را تغییر دهید. | افتح التركيب الأم بنقر مزدوج. انقر بزر الفأرة الأيمن على «اسم الضيف» واختر <b>Add to composition</b>. حدّد النسخة على لوحة التركيب الأم وغيّر حجمها.',
      'Right-click the parent and choose <b>Set as main</b>. Reopen the project to check which composition opens. To reuse only the appearance and then edit separately, duplicate the child before placing it. | روی مادر راست‌کلیک کنید و <b>Set as main</b> را بزنید. با باز کردن دوبارهٔ پروژه ببینید کدام کامپوزیشن باز می‌شود. اگر نسخه‌ای با طرح مشابه ولی قابل ویرایش مستقل می‌خواهید، ابتدا فرزند را Duplicate کنید. | انقر بزر الفأرة الأيمن على التركيب الأم واختر <b>Set as main</b> ثم أعد فتح المشروع. للحصول على تصميم مشابه يمكن تعديله بشكل مستقل، انسخ التركيب الفرعي بأمر Duplicate قبل وضعه.',
    ],
    [
      'Set as main / Unset main | Select which composition opens by default. The composition action bar still previews or exports the composition it names. | کامپوزیشن اولیه هنگام باز کردن پروژه را تعیین می‌کند. دکمه‌های Preview و Export روی کامپوزیشنی عمل می‌کنند که نامش کنار آن‌ها آمده است. | يحدّد التركيب الذي يفتح افتراضياً. تعمل أزرار المعاينة والتصدير على التركيب المسمّى بجانبها.',
      'Keep proportions | Changing width or height preserves the child’s aspect ratio. Turn it off to stretch the instance on one axis. | با تغییر عرض یا ارتفاع، نسبت ابعاد فرزند حفظ می‌شود. برای کشیدن نمونه در یک محور آن را خاموش کنید. | يحافظ تغيير العرض أو الارتفاع على نسبة أبعاد التركيب الفرعي. أوقفه لتمديد النسخة على محور واحد.',
      'Starts hidden / Show text in this instance | Start an instance invisible for a later reveal. Choose which child text layers are visible in this particular instance. | برای نمایان‌کردن در مرحله‌ای بعد، نمونه را ابتدا مخفی کنید. مشخص کنید کدام متن‌های فرزند در همین نمونه دیده شوند. | ابدأ بنسخة مخفية لإظهارها لاحقاً. حدّد طبقات النص الفرعية التي ستظهر في هذه النسخة.',
      'Duplicate / Rename / Delete | These commands act on the composition in the list. Removing an instance from the parent canvas and deleting its source composition affect different objects. | این فرمان‌ها روی کامپوزیشن انتخاب‌شده در فهرست عمل می‌کنند. حذف نمونه از بوم مادر با حذف کامپوزیشن منبع دو کار جداست. | تنفَّذ الأوامر على التركيب المحدّد في القائمة. إزالة النسخة من لوحة التركيب الأم تختلف عن حذف تركيبها المصدر.',
    ],
    'Reopen the child and change its background colour. Check the instances in the parent. If Add to composition is unavailable, check the open parent and whether the child already contains it. | رنگ زمینهٔ فرزند را عوض کنید و نمونه‌ها را در مادر ببینید. اگر Add to composition در دسترس نیست، مادر فعال را بررسی کنید؛ فرزند نباید خودش مادر را درونش داشته باشد. | غيّر لون خلفية التركيب الفرعي ثم تحقّق من نُسخه داخل التركيب الأم. إذا تعذّرت الإضافة فتحقّق من التركيب المفتوح ومن خلوّ الفرعي من مرجع يعيدك إليه.',
  );

  page(
    'layers',
    'workspace',
    'Layers, stacking and the right-click menu | لایه‌ها، ترتیب نمایش و منوی راست‌کلیک | الطبقات وترتيب العرض وقائمة الزر الأيمن',
    'Keep a background, name and logo on distinct rows so each can be selected even when the canvas is crowded. The layer context menu acts on the selected elements. | زمینه، نام و لوگو را در ردیف‌های جدا نگه دارید تا حتی در بوم شلوغ بتوانید هرکدام را انتخاب کنید. منوی راست‌کلیک لایه روی عناصر انتخاب‌شده عمل می‌کند. | ضع الخلفية والاسم والشعار في صفوف منفصلة لتسهيل التحديد عند تراكبها. تعمل قائمة الطبقة على العناصر المحدّدة.',
    [
      'Create a rectangle and a text layer. Select each by its timeline name and use the eye to check which artwork it draws. Use the lock on your finished background to protect it while editing. | یک مستطیل و یک لایهٔ متن بسازید. از روی نام ردیف در تایم‌لاین انتخاب کنید و با علامت چشم ببینید هرکدام چه چیزی را نشان می‌دهد. زمینهٔ نهایی را قفل کنید تا حین ویرایش جابه‌جا نشود. | أنشئ مستطيلاً وطبقة نص. حدّد كل عنصر من اسمه في المخطط الزمني واستعمل العين لمعرفة ما يعرض. اقفل الخلفية المكتملة لحمايتها أثناء التحرير.',
      'Right-click a layer name. Pick <b>Color</b> to label related rows alike, then <b>Duplicate</b> the name strap and change the copy’s text. | روی نام لایه راست‌کلیک کنید. با <b>Color</b> برای ردیف‌های مرتبط رنگ مشترک بگذارید. زیرنویس را <b>Duplicate</b> کنید و متن نسخهٔ جدید را تغییر دهید. | انقر بزر الفأرة الأيمن على الاسم. اختر <b>Color</b> لتمييز الصفوف ذات الوظيفة نفسها ثم <b>Duplicate</b> لنسخ شريط التعريف وتعديل نص النسخة.',
      'Shift- or Ctrl-click to select several rows. Move their order in the layer list and check the overlap on the canvas. Expand a row to reach its tracks. | با Shift یا Ctrl چند ردیف را انتخاب کنید. ترتیبشان را در فهرست جابه‌جا کنید و نتیجهٔ هم‌پوشانی را روی بوم ببینید. ردیف را برای دسترسی به ترک‌های آن باز کنید. | حدّد عدة صفوف باستخدام Shift أو Ctrl. عدّل الترتيب في قائمة الطبقات وتحقّق من التراكب على اللوحة. وسّع الصف للوصول إلى مساراته.',
    ],
    [
      'Color | Changes the timeline label colour. To colour the actual artwork, use the fill or text colour in the Inspector. | رنگ نشانهٔ ردیف را تغییر می‌دهد. برای رنگ خود گرافیک از fill یا Text Color در پنل ویژگی‌ها استفاده کنید. | يغيّر لون علامة الصف. لتلوين الرسم نفسه استعمل لون التعبئة أو النص في الخصائص.',
      'Fit workspace | Sets the selected layer’s lifespan to the current timeline work range. Inspect the start and end edges of the layer bar. | بازهٔ حضور لایه را با محدودهٔ کار فعلی تایم‌لاین یکسان می‌کند. ابتدا و انتهای نوار لایه را بررسی کنید. | يضبط فترة ظهور الطبقة وفق نطاق العمل الحالي للمخطط. تحقّق من طرفي شريط الطبقة.',
      'Copy / Cut / Paste | Copy preserves the original. Cut removes it for pasting elsewhere. The paste command needs elements on the Designer clipboard. | Copy اصل را نگه می‌دارد. Cut آن را برای چسباندن در جای دیگر برمی‌دارد. برای Paste باید عنصری در حافظهٔ کپی Designer باشد. | يبقي Copy الأصل. يزيله Cut للصقه في موضع آخر. يتطلب Paste وجود عناصر منسوخة داخل Designer.',
      'Duplicate / Delete | Duplicate creates another editable element. With a keyframe selected, the Delete key acts on the point first. Check the selection and any dependency warning. | Duplicate یک عنصر قابل ویرایش دیگر می‌سازد. وقتی کی‌فریم انتخاب شده باشد، کلید Delete ابتدا آن نقطه را حذف می‌کند. انتخاب و هشدار وابستگی را بررسی کنید. | ينشئ Duplicate عنصراً آخر يمكن تحريره. إذا كان إطار مفتاحي محدّداً، يحذف مفتاح Delete النقطة أولاً. راجع التحديد وأي تحذير بشأن العناصر المرتبطة.',
    ],
    'Scrub before and after the work range to check layer visibility. A hidden eye, an out-of-range layer or a covering layer can all make an element disappear. | قبل و بعد از محدودهٔ کار، نشانگر زمان را حرکت دهید. خاموش‌بودن چشم، تمام‌شدن بازهٔ حضور یا پوشیده‌شدن زیر لایهٔ دیگر هر سه ممکن است عنصر را پنهان کنند. | حرّك المؤشر قبل نطاق العمل وبعده. قد يختفي العنصر بسبب إخفاء العين أو انتهاء مدة عرضه أو وجود طبقة تغطيه.',
  );

  page(
    'geometry',
    'workspace',
    'Moving, sizing and aligning artwork | جابه‌جایی، تغییر اندازه و تراز عناصر | تحريك الرسومات وضبط أحجامها ومحاذاتها',
    'Use the canvas handles to compose a shot, then use Transform for repeatable numeric placement. A guide marks a reference in the editor. | با دستگیره‌های بوم جای تقریبی عناصر را تعیین کنید. برای موقعیت دقیق و تکرارپذیر از Transform استفاده کنید. خط راهنما یک مرجع در محیط ویرایش است. | رتّب المشهد بمقابض اللوحة ثم أدخل القيم الدقيقة في Transform. يوفّر الدليل مرجعاً في المحرّر.',
    [
      'Turn on <b>View → Ruler</b> and drag a guide from a ruler to the required margin. Enable Snapping. | از <b>View → Ruler</b> خط‌کش را روشن کنید و از آن یک خط راهنما تا حاشیهٔ دلخواه بکشید. Snapping را فعال کنید. | فعّل <b>View → Ruler</b> واسحب دليلاً من المسطرة إلى الهامش المطلوب. فعّل Snapping.',
      'Select the element. Drag its body to move it, drag a handle to resize and use the rotation handle on visual elements that support rotation. For a precise one-pixel move press an arrow key. | عنصر را انتخاب کنید. با کشیدن بدنه آن را جابه‌جا کنید. دستگیره‌ها اندازه را تغییر می‌دهند. برای عناصر دارای چرخش از دستگیرهٔ چرخش استفاده کنید. برای حرکت یک‌پیکسلی کلید جهت را بزنید. | حدّد العنصر واسحب جسمه لتحريكه والمقابض لتعديل حجمه. استعمل مقبض التدوير للعناصر التي تدعمه. اضغط مفتاح سهم للتحريك بكسلاً واحداً.',
      'Set the final values under <b>Transform</b>. Use Shift + arrow for ten pixels or Alt while dragging to bypass snapping. Toggle safe areas with Shift + S to check the title against your guide. | مقدار نهایی را در <b>Transform</b> وارد کنید. با Shift و جهت، ده پیکسل حرکت کنید. با Alt هنگام کشیدن، موقتاً از چسبیدن به راهنما عبور کنید. با Shift + S محدوده‌های امن را بررسی کنید. | أدخل القيم النهائية ضمن <b>Transform</b>. استخدم Shift مع السهم للتحريك عشر بكسلات، وAlt أثناء السحب لتجاوز الالتقاط مؤقتاً. اعرض المناطق الآمنة بـ Shift + S لمراجعة العنوان.',
    ],
    [
      'Position X / Y | Coordinates in composition pixels. Positive X moves right and positive Y moves down. Zoom changes only the editing view. | مختصات بر حسب پیکسل کامپوزیشن است. افزایش X حرکت به راست و افزایش Y حرکت به پایین است. بزرگ‌نمایی فقط نمای ویرایش را تغییر می‌دهد. | إحداثيات بوحدة بكسل التركيب. تزيد X نحو اليمين وY نحو الأسفل. يؤثّر تكبير اللوحة على المعاينة في المحرّر فقط.',
      'Size / Scale | Width and height set the box. Scale stretches the rendered result as a percentage. For text wrapping or image fit, set the box size first. | عرض و ارتفاع اندازهٔ کادر را تعیین می‌کنند. Scale نتیجه را درصدی بزرگ یا کوچک می‌کند. برای شکست خطوط متن یا جاگیری عکس ابتدا اندازهٔ کادر را تنظیم کنید. | يحدّد العرض والارتفاع أبعاد الصندوق. يحجّم Scale النتيجة بنسبة مئوية. اضبط أبعاد الصندوق أولاً عند التفاف النص أو ملاءمة الصورة.',
      'Rotation / Opacity | Rotation is in degrees. Opacity at 100% is fully visible, 0% transparent. A native video plate has different supported geometry. | چرخش با درجه تعیین می‌شود. شفافیت ۱۰۰٪ یعنی نمایش کامل و ۰٪ یعنی نامرئی. قاب ورودی زنده فقط بخشی از این تغییرات را پشتیبانی می‌کند. | الدوران بالدرجات. عتامة ١٠٠٪ تعني ظهوراً كاملاً و٠٪ شفافية تامة. لإطار الفيديو الحي مجموعة مختلفة من التحويلات المدعومة.',
    ],
    'Look at the active frame before typing values on an animated layer. A change made at a keyframe can alter that moment in the motion. | پیش از وارد کردن مقدار روی لایهٔ متحرک، فریم فعلی را ببینید. تغییر در محل کی‌فریم می‌تواند همان لحظه از حرکت را اصلاح کند. | راجع الإطار الحالي قبل إدخال القيم لطبقة متحركة. قد يتغيّر موضعها في تلك اللحظة عند تعديل إطارها المفتاحي.',
  );

  page(
    'assets',
    'workspace',
    'Importing assets and managing shared media | وارد کردن فایل و مدیریت کتابخانهٔ مشترک | استيراد الأصول وإدارة المكتبة المشتركة',
    'Project Assets holds the files belonging to one project. Shared Library stores reusable pictures and fonts on this device. Choose the library deliberately when adding a station logo or a one-off photograph. | Project Assets فایل‌های یک پروژه را نگه می‌دارد. Shared Library تصاویر و فونت‌های قابل استفاده در چند پروژه را روی همین سیستم ذخیره می‌کند. هنگام افزودن لوگوی شبکه یا عکس مخصوص یک برنامه، کتابخانهٔ مناسب را انتخاب کنید. | تضمّ Project Assets ملفات المشروع المفتوح. وتحتفظ Shared Library على هذا الجهاز بالصور والخطوط القابلة لإعادة الاستخدام بين المشاريع. اختر المكتبة بحسب الغرض من الصورة.',
    [
      'In <b>Project Assets → +</b> choose the matching import type and select the file. Use Search or the list view to find its name later. | در <b>Project Assets → +</b> نوع فایل را انتخاب کنید و فایل را وارد کنید. بعداً با جست‌وجو یا نمای فهرستی آن را پیدا کنید. | من <b>Project Assets → +</b> اختر نوع الاستيراد ثم الملف. استعمل البحث أو عرض القائمة للعثور على اسمه لاحقاً.',
      'Drag the picture onto the canvas. For a font, select a text element and choose the imported face in its font picker. | تصویر را روی بوم بکشید. برای استفاده از فونت، یک عنصر متنی انتخاب کنید و در فهرست فونت‌ها، فونت واردشده را برگزینید. | اسحب الصورة إلى اللوحة. لاستخدام الخط، حدّد عنصراً نصياً واختر الخط المستورد من قائمة الخطوط.',
      'For a station-wide logo or font used on this device, add it with + in <b>Shared Library</b>. Open a second project and check that the shared item is still available. | برای لوگو یا فونت ثابت شبکه، از + در <b>Shared Library</b> استفاده کنید. پروژهٔ دوم را باز کنید و ببینید فایل مشترک همچنان در دسترس است. | لشعار قناة أو خط متكرر على الجهاز، أضفه بعلامة + في <b>Shared Library</b>. افتح مشروعاً آخر وتحقّق من وجوده.',
    ],
    [
      'Image… / Font… | A project image becomes a picture layer when placed. Importing a font adds a family for styling text. | تصویر پروژه پس از قرارگرفتن روی بوم به لایهٔ تصویر تبدیل می‌شود. فونت واردشده در انتخاب خانوادهٔ فونت قابل استفاده است. | تتحوّل الصورة إلى طبقة عند وضعها على اللوحة. يضيف استيراد الخط عائلة متاحة لتنسيق النص.',
      'Lottie… / Video… / Audio… | Import a motion graphic, a video clip or a sound. Use the matching import workflow for phase timing, transparency and playback options. | به‌ترتیب گرافیک متحرک، کلیپ ویدئویی یا صدا وارد کنید. مسیر هر نوع فایل، تنظیمات مرتبط با فازهای پخش، شفافیت یا زمان‌بندی را دارد. | تستورد رسماً متحركاً أو مقطع فيديو أو صوتاً. يوفّر مسار كل نوع إعداداته الخاصة بالتوقيت أو الشفافية أو التشغيل.',
      'Image sequence… | Choose PNG, JPEG or WebP images or their folder. Use Import as video… for two or more numbered frames, or Remove backgrounds… to sample a colour and crop the frames before saving PNGs. Clear Remove matching colour for crop only. For separate pages an operator advances, use the Sequence element. | تصاویر PNG، JPEG یا WebP یا پوشهٔ آن‌ها را انتخاب کنید. Import as video… دو یا چند فریم شماره‌دار را به کلیپ تبدیل می‌کند. در Remove backgrounds… می‌توانید رنگ را نمونه‌برداری کنید و پیش از ذخیرهٔ PNG همهٔ فریم‌ها را برش بزنید. برای برشِ تنها، تیک Remove matching colour را بردارید. برای صفحاتی که اپراتور ورق می‌زند، از عنصر Sequence استفاده کنید. | اختر صور PNG أو JPEG أو WebP أو مجلدها. استخدم Import as video… لتحويل إطارين مرقّمين أو أكثر إلى فيديو. في Remove backgrounds… يمكنك أخذ عيّنة من اللون واقتصاص الإطارات قبل حفظ صور PNG. ألغِ تحديد Remove matching colour للاقتصاص فقط. ولصفحات منفصلة يتنقّل بينها المشغّل استخدم العنصر Sequence.',
      'Original preview zoom | In Remove backgrounds…, choose 2× or 4× and scroll the Original image to sample a fine detail. Choose Fit to see the whole image. | در Remove backgrounds… برای نمونه‌برداری دقیق، Original را روی 2× یا 4× بگذارید و در تصویر پیمایش کنید. برای دیدن کل تصویر، Fit را بزنید. | في Remove backgrounds… اختر 2× أو 4× ومرّر الصورة الأصلية لأخذ عيّنة دقيقة. اختر Fit لعرض الصورة كاملة.',
      'Prepare PNGs | Use Import images to add the prepared frames to Project Assets, Use for video… to review a numbered sequence of at least two frames, or Download PNG ZIP to save the PNGs together. | پس از Prepare PNGs، با Import images فریم‌ها را به Project Assets اضافه کنید، با Use for video… دو یا چند فریم شماره‌دار را در پنجرهٔ دنباله بررسی کنید، یا با Download PNG ZIP فایل‌ها را یکجا ذخیره کنید. | بعد Prepare PNGs، استخدم Import images لإضافة الإطارات إلى Project Assets، أو Use for video… لمراجعة تسلسل من إطارين مرقّمين على الأقل، أو Download PNG ZIP لحفظ الملفات معًا.',
      'Delete | Review the usage count before removing an asset. Removing a shared item can leave references in open projects. Previously exported templates retain their bundled resources. | پیش از حذف، تعداد موارد استفاده را بررسی کنید. با حذف فایل مشترک ممکن است ارجاع پروژه به فایل موجود نباشد. قالب‌های صادرشده منابع بسته‌بندی‌شدهٔ خود را دارند. | راجع عدد مرات الاستخدام قبل الحذف. قد تبقى في المشروع مراجع إلى أصل مشترك حُذف من الجهاز. تحتفظ القوالب المصدّرة بمواردها المضمّنة.',
    ],
    'Open the composition Preview to check the actual asset and font. If a thumbnail is missing after a library change, reassign the element to an available picture before exporting. | در Preview کامپوزیشن، خود فایل و فونت را بررسی کنید. اگر تصویر پس از تغییر کتابخانه پیدا نمی‌شود، پیش از خروجی گرفتن تصویر موجودی را دوباره به عنصر اختصاص دهید. | راجع الصورة والخط في معاينة التركيب. إذا اختفت الصورة بعد تعديل المكتبة فأعد تعيين صورة متاحة للعنصر قبل التصدير.',
  );

  page(
    'text',
    'elements',
    'Text, typography and fitting long names | متن، تایپوگرافی و جا دادن نام‌های بلند | النص والطباعة واحتواء الأسماء الطويلة',
    'A name strap must survive longer operator text. Set the box and its reading direction before styling a short sample. | زیرنویس معرفی باید نام بلند اپراتور را هم جا بدهد. پیش از تنظیم ظاهر نمونهٔ کوتاه، کادر و جهت نوشتار را تعیین کنید. | يجب أن يتّسع شريط التعريف لنص طويل يدخله المشغّل. حدّد أبعاد الصندوق واتجاه الكتابة قبل تنسيق مثال قصير.',
    [
      'Choose <b>Text</b> in the canvas toolbar and place it. Double-click the text to edit. For Persian typography use Shift + Space to insert a half-space where needed. | از نوار بوم ابزار <b>Text</b> را انتخاب کنید و متن را بگذارید. با دوبارکلیک، متن را ویرایش کنید. برای نیم‌فاصلهٔ فارسی از Shift + Space استفاده کنید. | اختر <b>Text</b> في شريط اللوحة وضعه، ثم انقر نقراً مزدوجاً لتحرير النص. تتوفر مسافة فصل غير واصلة عبر Shift + Space عند كتابة الفارسية.',
      'In <b>Text → Sizing</b> choose Fixed, set width and height, turn on Shrink to Fit and pick an Overflow treatment. Enter a long full name to reveal the limit. | در <b>Text → Sizing</b> گزینهٔ Fixed را بزنید، عرض و ارتفاع را تعیین کنید، Shrink to Fit را روشن کنید و رفتار Overflow را انتخاب کنید. یک نام بلند کامل وارد کنید تا حد جاگیری را ببینید. | اختر Fixed ضمن <b>Text → Sizing</b> وحدّد الأبعاد، ثم فعّل Shrink to Fit واختر طريقة Overflow. أدخل اسماً طويلاً لاختبار الحد.',
      'Choose a shaping-capable font, set alignment and direction, then compare a short Persian name, a mixed Latin name and a two-line caption in Preview. | فونتی با حروف‌چینی صحیح فارسی انتخاب کنید و تراز و جهت را تنظیم کنید. نام کوتاه فارسی، نام ترکیبی با لاتین و متن دوخطی را در Preview مقایسه کنید. | اختر خطاً يدعم اتصال الحروف وحدّد المحاذاة والاتجاه. جرّب اسماً عربياً قصيراً واسماً مختلطاً باللاتينية وتعليقاً من سطرين في المعاينة.',
    ],
    [
      'Auto / Fixed / Shrink to Fit | Auto grows with the content. Fixed keeps the box. Shrink to Fit can reduce type to half the original size. Clip or Ellipsis handles text that still exceeds it. | Auto اندازه را با متن تغییر می‌دهد و Fixed کادر را ثابت نگه می‌دارد. Shrink to Fit اندازهٔ حروف را تا نصف کم می‌کند. برای متن باقی‌مانده Clip بریده و Ellipsis سه‌نقطه نشان می‌دهد. | يتمدّد Auto مع المحتوى ويحافظ Fixed على الصندوق. يمكن لـ Shrink to Fit تصغير الحروف إلى نصف الحجم الأصلي. يتعامل Clip أو Ellipsis مع النص الذي يظلّ أطول من المساحة.',
      'Fixed size keyframes → Auto | Switching to Auto removes existing size keyframes on confirmation because content determines the box. Cancel keeps the fixed dimensions and keys. An accepted change can be undone. | اگر متن کی‌فریم اندازه داشته باشد، با تأیید تغییر به Auto آن کی‌فریم‌ها حذف می‌شوند، چون محتوا اندازهٔ کادر را تعیین می‌کند. با Cancel اندازهٔ ثابت و کلیدها حفظ می‌شوند. تغییر تأییدشده هم Undo دارد. | عند التحويل إلى Auto تصبح الأبعاد تابعة للمحتوى وتُحذَف إطارات الحجم المفتاحية بعد التأكيد. يحافظ Cancel على الأبعاد الثابتة والمفاتيح ويمكن التراجع عن التحويل بعد قبوله.',
      'Text Wrap / Line height / Letter spacing | Wrap permits additional lines. Line height controls their separation. Letter spacing changes tracking. Inspect connected scripts at the final size. | Wrap اجازهٔ شکستن خط را می‌دهد. Line height فاصلهٔ خط‌ها و Letter spacing فاصلهٔ حروف را تعیین می‌کند. اتصال حروف فارسی را در اندازهٔ نهایی بررسی کنید. | يسمح Wrap بانتقال الكلمات إلى سطور إضافية. يضبط Line height تباعد الأسطر وLetter spacing تباعد الحروف. راجع اتصال الحروف العربية بالحجم النهائي.',
      'Text Color / Background / Text Padding | Colour the glyphs or their box. Padding reserves space between the text and the box edges. Link sides or adjust them independently. | رنگ حروف و زمینهٔ کادر جداست. Text Padding فاصلهٔ داخل کادر تا متن است. چهار طرف را یکجا یا جدا تنظیم کنید. | اضبط لون الحروف ولون خلفية الصندوق على حدة. يحجز Text Padding مسافة داخلية حول النص. اربط الجوانب أو اضبط كل جانب مستقلاً.',
      'Align / Direction / Digits | Alignment positions the text within its box. Direction determines reading order. Digits controls numeral appearance and is especially visible with dates and scores. | تراز، محل متن در کادر و جهت، ترتیب خواندن آن را تعیین می‌کند. Digits شکل ارقام را کنترل می‌کند؛ آن را با تاریخ یا نتیجهٔ مسابقه امتحان کنید. | تحدّد المحاذاة مكان النص في الصندوق ويحدّد الاتجاه ترتيب القراءة. يضبط Digits شكل الأرقام، ويمكن اختباره بتاريخ أو نتيجة مباراة.',
    ],
    'If the text is cut off, check box dimensions, padding, wrapping, shrink limit and the actual font. A wider box, smaller padding or a deliberate two-line title may read better on the output. | اگر متن بریده شد، اندازهٔ کادر، حاشیهٔ داخلی، شکست خط، حد کوچک‌شدن و فونت واقعی را بررسی کنید. نتیجهٔ افزایش عرض، کاهش حاشیه یا دوخطی‌کردن عمدی را روی خروجی ببینید. | عند اقتطاع النص افحص الأبعاد والهوامش الداخلية والتفاف السطر وحد التصغير والخط المستخدم. قارن النتيجة بعد توسيع الصندوق أو تقليل الهامش أو توزيع العنوان على سطرين.',
  );

  page(
    'shapes',
    'elements',
    'Rectangles, ellipses, fills and borders | مستطیل، بیضی، رنگ داخل و خط دور | المستطيلات والأشكال البيضاوية والتعبئة والحدود',
    'Use Rectangle or Ellipse for a title backing or station mark. The Inspector styles the boundary independently from the interior. | برای زمینهٔ عنوان یا نشانهٔ گرافیکی از Rectangle یا Ellipse استفاده کنید. در پنل ویژگی‌ها، داخل شکل و مرز آن جداگانه تنظیم می‌شوند. | استخدم Rectangle أو Ellipse لخلفية عنوان أو علامة رسومية. يمكن تنسيق الحدّ والتعبئة كلٌّ على حدة.',
    [
      'Draw a Rectangle behind a title. Select it and open <b>Path Style → fill</b>. Choose the fill mode and its colour. | پشت عنوان یک Rectangle رسم کنید. آن را انتخاب کنید و <b>Path Style → fill</b> را باز کنید. روش پر کردن و رنگ را انتخاب کنید. | ارسم Rectangle خلف عنوان. حدّده وافتح <b>Path Style → fill</b> ثم اختر نوع التعبئة ولونها.',
      'For a gradient, choose two stops, edit each colour and position, then adjust the angle or radius. To compare a solid backing, switch to a solid fill. | در گرادیان دو نقطهٔ رنگی انتخاب کنید، رنگ و جای هرکدام را تغییر دهید و سپس زاویه یا شعاع را تنظیم کنید. با رنگ یکدست مقایسه کنید. | للتدرّج اختر نقطتي لون وعدّل لون كل منهما وموقعها، ثم اضبط الزاوية أو نصف القطر. قارن النتيجة بتعبئة أحادية اللون.',
      'Set stroke width to 3 px and a contrasting stroke. In Border Radius try a linked radius, then unlink corners and round only the leading edge. | ضخامت خط دور را ۳ پیکسل و رنگ آن را متضاد بگذارید. در Border Radius ابتدا همهٔ گوشه‌ها را یکسان گرد کنید، سپس اتصال را بردارید و فقط گوشه‌های یک سمت را گرد کنید. | اضبط سماكة الحدّ على ٣ بكسلات واختر لوناً مغايراً. في Border Radius اربط الزوايا ثم افصلها لتدوير زوايا طرف واحد فقط.',
    ],
    [
      'Fill | Choose Solid for one colour, Linear for a directional gradient or Radial for a gradient spreading from a centre. Gradient stops choose where each colour occurs. | Solid داخل شکل را یکدست رنگ می‌کند. Linear گرادیان جهت‌دار و Radial گرادیان شعاعی از یک نقطهٔ مرکزی می‌دهد. نقطه‌های گرادیان محل هر رنگ را تعیین می‌کنند. | اختر Solid للون ثابت أو Linear لتدرّج باتجاه محدّد أو Radial لتدرّج ينتشر من المركز. تحدّد نقاط التدرّج مواضع الألوان.',
      'Stroke / Stroke width / Dash array | Stroke paints the contour. Width sets its thickness. Dash lengths give a broken line suitable for a route or guide graphic. | Stroke رنگ مرز و Stroke width ضخامت آن است. با Dash array خط‌چین بسازید، مثلاً برای نشان‌دادن مسیر. | يلوّن Stroke المحيط ويضبط Stroke width سماكته. تحدّد Dash array أطوال الشرطات لرسم مسار متقطّع.',
      'Border Radius / Box Shadow | Corner radius changes the outline of a rectangle. The shadow gives separation from background video and can be fine-tuned in its own section. | شعاع گوشه مرز مستطیل را تغییر می‌دهد. سایه به تفکیک شکل از ویدئوی پشت کمک می‌کند و تنظیمات جداگانه دارد. | يغيّر نصف القطر شكل زوايا المستطيل. يساعد ظل الصندوق على فصله بصرياً عن الفيديو خلفه ويمكن ضبطه في قسمه.',
    ],
    'If the outline seems absent, compare its colour with the fill and check stroke width. View the shape on a light and a dark background before using it as a name strap. | اگر مرز پیدا نیست، رنگ آن را با داخل شکل مقایسه کنید و ضخامت را بررسی کنید. شکل را پیش از استفاده به‌عنوان زیرنویس روی زمینهٔ روشن و تیره ببینید. | إذا لم يظهر الحد فقارن لونه بالتعبئة وراجع السماكة. عاين الشكل على خلفيتين فاتحة وداكنة قبل استخدامه شريطاً للتعريف.',
  );

  page(
    'pen',
    'elements',
    'Drawing and editing a Bézier path | رسم و ویرایش مسیر بزیه | رسم مسارات بيزيه وتحريرها',
    'Use Pen for custom artwork such as a curved end cap. A corner is defined by its anchor, while smooth sections also have tangent handles. | برای شکل دلخواه مثل انتهای خمیدهٔ نوار از Pen استفاده کنید. گوشه با نقطهٔ کنترل تعیین می‌شود و بخش منحنی دستگیره‌های مماس هم دارد. | استخدم Pen لرسم شكل مخصّص مثل طرف منحني لشريط. تحدّد نقطة الارتكاز الزاوية وتضبط مقابض المماس انحناء الأجزاء الناعمة.',
    [
      'Choose <b>Pen</b>. Click for the first corner, click for another, then press and drag the next point to give it curve handles. | <b>Pen</b> را انتخاب کنید. برای دو گوشهٔ اول کلیک کنید. نقطهٔ بعدی را با کلیک و کشیدن بسازید تا دستگیره‌های منحنی ظاهر شوند. | اختر <b>Pen</b>. انقر لتثبيت زاويتين، ثم انقر واسحب النقطة التالية لإنشاء مقابض المنحنى.',
      'Click the first point to close a filled shape. Enter or double-click finishes an open path. Escape cancels a drawing in progress. Switch back to Select when finished drawing. | با کلیک روی نقطهٔ اول شکل بسته بسازید. Enter یا دوبارکلیک، مسیر باز را تمام می‌کند. Esc رسم در حال انجام را لغو می‌کند. پس از رسم به Select برگردید. | انقر على النقطة الأولى لإغلاق الشكل. يُنهي Enter أو النقر المزدوج مساراً مفتوحاً، ويلغي Esc المسار الجاري رسمه. ارجع إلى Select بعد الانتهاء.',
      'With Select active, double-click the path to edit its points. Right-click a segment and choose <b>Add curve point</b>. Drag the new anchor and handles, then undo to compare. | با ابزار Select روی مسیر دوبارکلیک کنید تا ویرایش نقاط باز شود. روی یک قطعه راست‌کلیک کنید و <b>Add curve point</b> را بزنید. نقطه و دستگیره‌های جدید را بکشید. با Undo نتیجه را مقایسه کنید. | باستخدام Select انقر نقراً مزدوجاً على المسار لتحرير نقاطه. انقر بزر الفأرة الأيمن على مقطع واختر <b>Add curve point</b>. اسحب النقطة والمقابض ثم استخدم التراجع للمقارنة.',
    ],
    [
      'Add point / Add curve point | On a segment, add a corner or insert a point with tangents following the curve. | روی قطعهٔ مسیر، یک گوشه یا نقطه‌ای با مماس در امتداد منحنی اضافه می‌کند. | أضف زاوية على المقطع أو أدرج نقطة ذات مماسات تتبع المنحنى.',
      'Delete point | Right-click an existing anchor to remove that point. Select the whole layer in the timeline to act on the entire shape. | با راست‌کلیک روی نقطهٔ موجود همان نقطه را بردارید. برای عمل روی کل شکل، لایه‌اش را در تایم‌لاین انتخاب کنید. | انقر بزر الفأرة الأيمن على نقطة موجودة لإزالتها. لتحديد الشكل بأكمله اختر طبقته في المخطط الزمني.',
      'Tangent handles | Drag to change curvature. Hold Alt to break a mirrored pair and shape the two sides independently. | برای تغییر انحنا دستگیره را بکشید. با Alt تقارن دو دستگیره را بردارید و دو سمت را جدا تنظیم کنید. | اسحب المقبض لتعديل الانحناء. اضغط Alt لفصل المقبضين المتناظرين وتحرير الجانبين باستقلال.',
    ],
    'Inspect the outline at high zoom and check open ends. A filled silhouette usually needs a closed contour. Use Path Style to give an open line a visible stroke. | در بزرگ‌نمایی بالا انتهای مسیر را ببینید. برای سطح توپر معمولاً مرز بسته لازم است. در Path Style به خط باز رنگ و ضخامت بدهید. | افحص المحيط بالتكبير وتحقّق من الأطراف المفتوحة. يحتاج الشكل الممتلئ عادةً إلى محيط مغلق. اضبط خطاً ظاهراً للمسار المفتوح في Path Style.',
  );

  page(
    'images',
    'elements',
    'Images, logos and crop behaviour | تصویر، لوگو و روش جاگیری | الصور والشعارات وطريقة احتوائها',
    'The image element has a source and a destination box. The fit setting controls what happens when their shapes differ. | عنصر تصویر یک فایل منبع و یک کادر نمایش دارد. وقتی نسبت ابعادشان متفاوت است، گزینهٔ fit نحوهٔ نمایش را تعیین می‌کند. | لعنصر الصورة مصدر وصندوق عرض. يحدّد خيار الملاءمة طريقة العرض عندما تختلف النسبتان.',
    [
      'Import a photo with Project Assets → + → Image, then drag the thumbnail onto the canvas. | از Project Assets و دکمهٔ + با Image عکس وارد کنید. تصویر کوچک را روی بوم بکشید. | استورد صورة من Project Assets ثم + ثم Image، واسحب مصغّرها إلى اللوحة.',
      'Set a wide photo in a square box. Compare <b>contain</b> with <b>cover</b> before choosing which preserves the important subject. | عکس افقی را داخل کادری مربعی بگذارید. <b>contain</b> و <b>cover</b> را مقایسه کنید و ببینید در کدام حالت سوژه بهتر دیده می‌شود. | ضع صورة أفقية داخل صندوق مربع. قارن <b>contain</b> مع <b>cover</b> واختر ما يُبقي الموضوع المهم ظاهراً.',
      'For a replaceable logo use an image field in Dynamic / Data. Test a square and a wide logo in Preview. For a fixed logo, keep the assigned picture. | برای لوگوی قابل تعویض از فیلد تصویر در Dynamic / Data استفاده کنید. در Preview لوگوی مربع و عریض را امتحان کنید. برای لوگوی ثابت همان تصویر اختصاص‌یافته کافی است. | لشعار قابل للاستبدال، استخدم حقل صورة في Dynamic / Data. جرّب شعاراً مربعاً وآخر عريضاً في المعاينة. أمّا الشعار الثابت فيكفي تعيين صورته.',
    ],
    [
      'contain / cover | Contain preserves the full picture and can leave margins. Cover fills the box while cropping excess at the edges. | contain کل تصویر را با حفظ نسبت نشان می‌دهد و ممکن است حاشیه باقی بگذارد. cover کادر را پر و بخش اضافهٔ لبه‌ها را برش می‌دهد. | يعرض contain الصورة كاملةً وقد يترك هوامش. يملأ cover الصندوق ويقص الأجزاء الزائدة عند الحواف.',
      'fill / original | Fill stretches the image to both dimensions. Original uses its native dimensions. Check a circular logo for distortion. | fill تصویر را در هر دو جهت تا اندازهٔ کادر می‌کشد. original ابعاد اصلی را به کار می‌برد. دایرهٔ لوگو را از نظر تغییر شکل بررسی کنید. | يمدّد fill الصورة لتطابق البعدين. يستخدم original أبعادها الأصلية. افحص شعاراً دائرياً لاكتشاف التشوّه.',
      'fit width / fit height | Match one dimension while keeping proportions. Examine the other dimension for cropping or unused space. | یک بُعد را با حفظ تناسب منطبق می‌کند. بعد دیگر را از نظر برش یا فضای خالی بررسی کنید. | يطابق بُعداً واحداً مع الحفاظ على النسب. راجع البعد الآخر لاحتمال وجود اقتطاع أو فراغ.',
    ],
    'Place a coloured shape behind a transparent logo to see the alpha edges. A checkerboard in the editor indicates transparency. | یک شکل رنگی پشت لوگوی شفاف بگذارید تا لبه‌ها را ببینید. شطرنجی بوم نشانهٔ شفافیت است. | ضع شكلاً ملوّناً خلف شعار شفاف لفحص حواف ألفا. تشير مربعات خلفية المحرّر إلى الشفافية.',
  );

  page(
    'styles',
    'elements',
    'Shadows, colour and image filters | سایه، رنگ و فیلترهای تصویر | الظلال والألوان ومرشّحات الصورة',
    'Keep captions legible over moving footage. Begin with one dark shadow, rehearse over the busiest part of the picture, then tune individual effects. | برای خوانایی متن روی ویدئوی متحرک، با یک سایهٔ تیره شروع کنید. روی شلوغ‌ترین بخش تصویر تمرین کنید و بعد افکت‌ها را جدا تنظیم کنید. | للحفاظ على وضوح العناوين فوق الفيديو، ابدأ بظل داكن واحد وعاينه فوق الجزء الأكثر ازدحاماً من اللقطة ثم اضبط كل تأثير.',
    [
      'Select a text layer. In <b>Text Shadow</b> set a small offset and blur and use a partially transparent dark colour. Compare it with Box Shadow on the background. | یک متن انتخاب کنید. در <b>Text Shadow</b> جابه‌جایی و محوشدگی کم و رنگ تیرهٔ نیمه‌شفاف بدهید. آن را با Box Shadow روی زمینه مقایسه کنید. | حدّد النص. في <b>Text Shadow</b> اختر إزاحة وتمويهاً صغيرين ولوناً داكناً نصف شفاف. قارنه بظل الصندوق على الخلفية.',
      'Select an image. Open <b>Filter</b> and vary a single value. Try Grayscale at 100% and back at 0%, then inspect Brightness and Contrast separately. | یک تصویر انتخاب کنید. در <b>Filter</b> هر بار یک مقدار را تغییر دهید. Grayscale را ۱۰۰٪ و دوباره ۰٪ کنید، سپس Brightness و Contrast را جدا بیازمایید. | حدّد صورة وافتح <b>Filter</b>. غيّر قيمة واحدة في كل مرة. جرّب Grayscale عند ١٠٠٪ ثم ٠٪ وعاين Brightness وContrast كلّاً على حدة.',
    ],
    [
      'Text Shadow / Box Shadow | Text Shadow follows letters, Box Shadow follows the box. Offset moves the shadow, Blur softens its edges, and Spread enlarges a box shadow. | سایهٔ متن مسیر حروف و سایهٔ کادر مرز کادر را دنبال می‌کند. Offset جای سایه، Blur نرمی لبه و Spread گسترش سایهٔ کادر است. | يتبع ظلّ النص شكل الحروف ويتبع ظلّ الصندوق حدوده. تضبط Offset الإزاحة وBlur نعومة الحواف وSpread امتداد ظل الصندوق.',
      'Blur / Brightness / Contrast | Blur softens detail in pixels. Brightness and Contrast have a neutral value of 100%. | Blur جزئیات را بر حسب پیکسل محو می‌کند. مقدار خنثی روشنایی و کنتراست ۱۰۰٪ است. | يخفّف Blur التفاصيل بوحدة بكسل. القيمة المحايدة للسطوع والتباين هي ١٠٠٪.',
      'Grayscale / Sepia / Invert / Hue rotate | The first three mix toward monochrome, sepia or inverted colours from 0 to 100%. Hue rotate shifts the hues in degrees. | سه مورد اول رنگ را از ۰ تا ۱۰۰٪ به خاکستری، قهوه‌ای قدیمی یا رنگ معکوس می‌برند. چرخش فام بر حسب درجه است. | تمزج الخيارات الثلاثة الأولى الألوان نحو الرمادي أو البني العتيق أو الألوان المعكوسة بنسبة من ٠ إلى ١٠٠٪. تُقاس إزاحة تدرّج اللون بالدرجات.',
      'Saturate / Opacity | Saturation is neutral at 100%. Filter opacity controls transparency in addition to the element’s Transform opacity. | اشباع روی ۱۰۰٪ حالت عادی دارد. شفافیت در بخش Filter علاوه بر شفافیت Transform روی نتیجه اثر دارد. | التشبّع الطبيعي عند ١٠٠٪. تؤثّر عتامة المرشّح في النتيجة إلى جانب العتامة في Transform.',
    ],
    'Check both the held frame and the moving image. A property with a keyframe diamond can vary with time. Inspect the current playhead when an effect appears unexpectedly strong. | هم فریم ثابت و هم تصویر متحرک را ببینید. ویژگی‌های دارای لوزی کی‌فریم ممکن است در طول زمان تغییر کنند. اگر افکتی ناگهان شدید شد، محل نشانگر زمان را بررسی کنید. | افحص الإطار الثابت والصورة المتحركة. يمكن أن تتغيّر الخاصية ذات ماسة الإطار المفتاحي مع الزمن. راجع موضع المؤشر إذا ظهر تأثير أقوى مما توقّعت.',
  );

  page(
    'video',
    'elements',
    'Video clips and numbered image sequences | کلیپ ویدئویی و فریم‌های شماره‌دار | مقاطع الفيديو وتسلسلات الصور المرقّمة',
    'Use a video element for a moving background or an animation with alpha. Importing numbered PNG, JPEG or WebP frames builds one timed clip. | برای زمینهٔ متحرک یا انیمیشن شفاف از عنصر ویدیو استفاده کنید. وارد کردن فریم‌های شماره‌دار PNG، JPEG یا WebP یک کلیپ زمان‌بندی‌شده می‌سازد. | استخدم عنصر الفيديو للخلفيات المتحركة أو الرسوم الشفافة. يحوّل استيراد إطارات PNG أو JPEG أو WebP المرقّمة إلى مقطع واحد.',
    [
      'Choose <b>Project Assets → + → Video…</b> for a clip, or <b>Image sequence…</b> for numbered frames. The sequence dialog accepts individual files or a folder. | برای یک کلیپ، <b>Project Assets → + → Video…</b> و برای فریم‌های شماره‌دار <b>Image sequence…</b> را باز کنید. در پنجرهٔ فریم‌ها می‌توانید فایل‌ها یا یک پوشه را انتخاب کنید. | اختر <b>Project Assets → + → Video…</b> لمقطع فيديو، أو <b>Image sequence…</b> للإطارات المرقّمة. تتيح نافذة التسلسل اختيار ملفات أو مجلد.',
      'For a sequence, check the first and last thumbnails, frame rate and handling of missing or differently sized frames. Select Import as video…, then complete the conversion and place the clip on the canvas. | تصویر بندانگشتی فریم اول و آخر، نرخ فریم و نحوهٔ برخورد با فریم‌های گم‌شده یا ناهم‌اندازه را بررسی کنید. Import as video… را بزنید، تبدیل را کامل کنید و کلیپ را روی بوم قرار دهید. | افحص الصورتين المصغّرتين للإطار الأول والأخير ومعدل الإطارات وطريقة التعامل مع الإطارات المفقودة أو المختلفة الأبعاد. اختر Import as video… ثم أكمل التحويل وضع المقطع على اللوحة.',
      'Preview the whole clip. A new video plays as its intro. For a background that should settle and exit with your graphic, set an Out point in composition Playback and choose Follow composition on the video. | کل کلیپ را ببینید. ویدئوی تازه، کل کلیپ را در مرحلهٔ ورود پخش می‌کند. برای زمینه‌ای که هم‌زمان با گرافیک مکث کند و خارج شود، در Playback کامپوزیشن نقطهٔ Out را تعیین کنید و برای ویدئو Follow composition را بزنید. | عاين المقطع كاملاً. يشغّل الفيديو الجديد المقطع كله في مرحلة الدخول. لكي تستقر الخلفية ثم تخرج مع الرسم، حدّد نقطة Out في Playback للتركيب واختر Follow composition للفيديو.',
    ],
    [
      'Picture shape / Crop | Interpret source proportions before cropping. The video Inspector records the source size and resulting crop to help diagnose stretched pictures. | پیش از برش، نسبت ابعاد منبع را تعیین کنید. در پنل ویدئو اندازهٔ منبع و نتیجهٔ برش ثبت شده و برای پیدا کردن علت کشیدگی تصویر مفید است. | حدّد نسبة المصدر قبل الاقتصاص. تعرض خصائص الفيديو حجم المصدر والاقتصاص الناتج لتشخيص تمدّد الصورة.',
      'In point / Out point | On a video with manual marks, In point ends the intro and sets its poster. Out point begins the outro. Both values are milliseconds measured from the start of the clip. | در کلیپی با نشانه‌های دستی، In point پایان ورود و فریم نمایندهٔ کلیپ است. Out point شروع خروج است. هر دو برحسب میلی‌ثانیه از ابتدای فایل اندازه‌گیری می‌شوند. | في فيديو ذي علامات يدوية، تحدّد In point نهاية الدخول وصورة المقطع الثابتة. وتحدّد Out point بداية الخروج. تُقاس القيمتان بالملّي ثانية من بداية الملف.',
      'Alpha / Audio | For transparency use a supported source with an alpha channel and inspect edges over a colour. Video import omits audio tracks. Add the sound separately via Audio…. | برای شفافیت از فایل پشتیبانی‌شدهٔ دارای کانال آلفا استفاده کنید و لبه را روی رنگ ببینید. وارد کردن ویدئو ترک صوتی را وارد نمی‌کند. صدا را جدا از Audio… اضافه کنید. | للشفافية استخدم مصدراً مدعوماً يحوي قناة ألفا وافحص حوافه فوق لون. يستورد مسار الفيديو الصورة وحدها. أضف الصوت عبر Audio… على حدة.',
    ],
    'If conversion refuses a file, check the codec in the supported-formats information beside Video. The extension alone cannot identify the codec. For a clip longer than the composition, review the extend or backdrop choice before insertion. | اگر تبدیل انجام نشد، کُدک را با اطلاعات کنار Video مقایسه کنید. پسوند به‌تنهایی کُدک را مشخص نمی‌کند. برای کلیپ طولانی‌تر از کامپوزیشن، پیش از افزودن تصمیم بگیرید که مدت کامپوزیشن افزایش یابد یا کلیپ به‌صورت زمینه استفاده شود. | إذا رُفض الملف فتحقّق من الترميز في معلومات الصيغ بجانب Video. لا تعرّف اللاحقة الترميز بمفردها. إذا تجاوز المقطع مدة التركيب فراجع خيار تمديد المدة أو استخدامه كخلفية.',
  );

  page(
    'lottie',
    'elements',
    'Lottie graphics and playback phases | گرافیک Lottie و فازهای پخش | رسومات Lottie ومراحل تشغيلها',
    'A Lottie clip can animate in, hold a settled pose or loop a middle section, then animate out. Its source frames can run at a different rate from the composition. | یک کلیپ Lottie می‌تواند وارد شود، روی یک فریم بماند یا بخش میانی را تکرار کند و سپس خارج شود. نرخ فریم منبع می‌تواند با کامپوزیشن متفاوت باشد. | يمكن لمقطع Lottie عرض الدخول والثبات أو تكرار جزء وسط ثم الخروج. قد يختلف معدل إطارات المصدر عن معدل التركيب.',
    [
      'Import the animation from <b>Project Assets → + → Lottie…</b> and place it on the canvas. Select its Lottie section and read the measured frame rate, duration and phase markers. | انیمیشن را از <b>Project Assets → + → Lottie…</b> وارد کنید و روی بوم قرار دهید. در بخش Lottie نرخ فریم، مدت و نشانه‌های فاز را ببینید. | استورد الرسم من <b>Project Assets → + → Lottie…</b> وضعه على اللوحة. راجع معدل الإطارات والمدة وعلامات المراحل في قسم Lottie.',
      'Choose the source markers when already authored. If following the composition, set content and Out points under Playback. Rehearse an early Stop and one after a full entrance. | اگر فایل نشانه‌های فاز دارد، همان‌ها را به کار ببرید. برای دنبال‌کردن کامپوزیشن، نقاط محتوا و Out را در Playback تعیین کنید. یک بار پیش از پایان ورود و یک بار پس از ورود کامل Stop بزنید. | استعمل علامات المصدر إن كان المؤلف قد حدّدها. لمتابعة توقيت التركيب اضبط نقطتي المحتوى وOut في Playback. جرّب Stop أثناء الدخول ثم بعد اكتماله.',
    ],
    [
      'Speed | A positive speed multiplier changes how fast source frames play. Compare the seconds readout with the equivalent number of composition frames. | ضریب سرعت مثبت تعیین می‌کند فریم‌های منبع با چه سرعتی پخش شوند. ثانیهٔ نمایش‌داده‌شده را با تعداد فریم معادل در کامپوزیشن مقایسه کنید. | يغيّر معامل السرعة الموجب سرعة عرض إطارات المصدر. قارن المدة بالثواني بعدد الإطارات المكافئ في التركيب.',
      'Intro end / Outro start | Where manual phase timing is offered, these values bound the middle of the clip. With no middle span there is no section to loop. | هنگام زمان‌بندی دستی، این مقادیر ابتدا و انتهای بخش میانی کلیپ را مشخص می‌کنند. اگر طول بخش میانی صفر باشد، چیزی برای تکرار وجود ندارد. | عند ضبط المراحل يدوياً تحدّد القيمتان حدود الجزء الأوسط. إذا كان طول هذا الجزء صفراً فلا توجد إطارات لتكرارها.',
      'Follow composition timing | Derives phase boundaries from the composition. Without an Out point the clip can play through as an intro and hold its last frame. | مرز فازها را از کامپوزیشن می‌گیرد. بدون نقطهٔ Out ممکن است کل کلیپ در فاز ورود اجرا شود و روی فریم آخر بماند. | يستمد حدود المراحل من التركيب. عند غياب نقطة Out قد يُعرض المقطع كله كدخول ثم يثبت على آخر إطار.',
    ],
    'Inspect the middle across at least two repeats and play the exit. A frozen pose can be the authored hold behaviour. Check the phase span before changing speed. | میانه را دست‌کم در دو تکرار ببینید و خروج را اجرا کنید. ثابت‌بودن تصویر ممکن است رفتار تعریف‌شدهٔ Hold باشد. قبل از تغییر سرعت، بازهٔ فازها را بررسی کنید. | راجع الوسط خلال دورتين على الأقل وجرّب الخروج. قد يكون ثبات الصورة هو سلوك التثبيت المضبوط. افحص مجال المرحلة قبل تعديل السرعة.',
  );

  page(
    'sound',
    'elements',
    'Sound cues, level and fades | نشانه‌های صوتی، سطح صدا و محو شدن | الإشارات الصوتية ومستوياتها والتلاشي',
    'Use a Sound layer for an entrance sting or a timed cue. Each sound has its own trigger and volume and appears in the timeline. | برای صدای ورود یا نشانهٔ صوتی زمان‌دار، لایهٔ Sound اضافه کنید. زمان آغاز و سطح صدای هر لایه جداگانه تنظیم می‌شود و ردیف آن در تایم‌لاین دیده می‌شود. | خصّص طبقة Sound لمؤثر دخول أو إشارة موقّتة. لكل صوت نقطة تشغيل ومستوى مستقلّان ويظهر في المخطط الزمني.',
    [
      'Import a sound using <b>Project Assets → + → Audio…</b>. Select its layer in the timeline to reveal Sound properties. | صدا را از <b>Project Assets → + → Audio…</b> وارد کنید. ردیف آن را در تایم‌لاین انتخاب کنید تا تنظیمات Sound باز شود. | استورد الملف عبر <b>Project Assets → + → Audio…</b>. حدّد طبقته في المخطط لتظهر خصائص الصوت.',
      'Set starts to entrance for a sting, exit for an outro, or time for a specific cue. At a specific time enter milliseconds. Apply short fades to trim abrupt edges. | برای آرم آغازین شروع را entrance، برای پایان exit و برای نشانهٔ دقیق time بگذارید. زمان مشخص را به میلی‌ثانیه وارد کنید. با محوشدن کوتاه، لبه‌های تیز صدا را نرم کنید. | اختر entrance لمؤثر الدخول وexit لمؤثر الخروج أو time لتعيين لحظة بالميلي ثانية. أضف تلاشياً قصيراً لتنعيم الانقطاع المفاجئ.',
    ],
    [
      'Peak / Loudness / True peak | Read the measured source level and estimated peak. Compare clips before choosing a normalisation gain. | سطح اندازه‌گیری‌شدهٔ منبع و قلهٔ برآوردشده را ببینید. پیش از هم‌سطح‌سازی، کلیپ‌ها را مقایسه کنید. | راجع مستوى المصدر المقاس والذروة المقدّرة. قارن المقاطع قبل اختيار كسب تسوية المستوى.',
      'Volume (dB) / Normalisation gain | Adjust the layer’s playback level. The normalisation adjustment is applied before volume and fades. Zero dB is unity gain. | سطح پخش لایه را تغییر می‌دهد. تغییر سطح هم‌سطح‌سازی پیش از ولوم و محوشدن اعمال می‌شود. صفر دسی‌بل یعنی سطح اصلی. | اضبط مستوى تشغيل الطبقة. يُطبّق كسب التسوية قبل مستوى الصوت والتلاشي. الصفر ديسيبل يحافظ على المستوى الأصلي.',
      'Fade in / Fade out (ms) | Control how quickly the cue rises from silence and returns to silence at its end. | مدت بالا آمدن صدا از سکوت و محو شدن در پایان را بر حسب میلی‌ثانیه می‌دهد. | يحدّدان مدة ارتفاع الصوت من الصمت وعودته إليه في نهاية الإشارة بالميلي ثانية.',
    ],
    'Use Preview with audio monitoring enabled and trigger both Play and Stop. A sound layer provides no visible canvas object. Select its timeline row to edit it again. | در Preview با پایش صدای روشن، Play و Stop را امتحان کنید. صدا شیء دیداری روی بوم ندارد. برای ویرایش دوباره، ردیف آن را از تایم‌لاین انتخاب کنید. | فعّل مراقبة الصوت في المعاينة وجرّب Play وStop. لا يرسم الصوت عنصراً مرئياً على اللوحة. حدّد صفّه في المخطط لتحريره مجدداً.',
  );

  page(
    'crawl',
    'elements',
    'Crawl · building a scrolling news strip | Crawl · ساخت نوار خبر روان | Crawl · إنشاء شريط أخبار متحرّك',
    'Use a Crawl to move a continuous list of headlines across a fixed-width window. Reading direction, character shaping and motion speed all affect readability. | با Crawl فهرست پیوستهٔ تیترها را از پنجره‌ای با عرض مشخص عبور دهید. جهت حرکت، نمایش حروف و سرعت بر خوانایی اثر دارند. | يعرض Crawl عناوين متتابعة تتحرّك عبر نافذة ثابتة العرض. تتأثر سهولة القراءة باتجاه الحركة وتشكيل الحروف والسرعة.',
    [
      'Choose <b>Crawl</b> from the canvas tools and place a wide shallow box along the lower safe area. In Items add two clearly different headlines. | از ابزارهای بوم <b>Crawl</b> را انتخاب کنید و یک کادر عریض و کم‌ارتفاع در پایین محدودهٔ امن بگذارید. در Items دو تیتر متفاوت وارد کنید. | اختر <b>Crawl</b> من أدوات اللوحة وضع صندوقاً عريضاً وقصيراً قرب أسفل المنطقة الآمنة. أضف عنوانين مختلفين ضمن Items.',
      'Choose direction, try a speed of 100 px/s and a gap of 32 px. Set a text separator or select an image between headlines. Choose a readable size in Crawl Text. | جهت را مشخص کنید. برای آزمایش سرعت را ۱۰۰ پیکسل‌برثانیه و فاصله را ۳۲ پیکسل بگذارید. میان تیترها یک متن یا تصویر جداکننده قرار دهید و در Crawl Text اندازهٔ خوانا بدهید. | حدّد الاتجاه وجرّب سرعة ١٠٠ بكسل في الثانية ومسافة ٣٢ بكسلاً. اختر فاصلاً نصياً أو صورة بين العناوين ثم اضبط حجم الخط في Crawl Text.',
      'Choose a repeat count of two and run Preview through the end of the first pass. Compare Seamless and Drain using the same text and speed. To allow an operator to supply headlines, expose the list through Dynamic / Data. | تعداد تکرار را دو بار بگذارید و Preview را تا پایان دور اول ببینید. Seamless و Drain را با متن و سرعت یکسان مقایسه کنید. برای وارد کردن خبر توسط اپراتور، فهرست را در Dynamic / Data در دسترس قرار دهید. | اضبط عدد الدورات على اثنتين وشغّل المعاينة حتى نهاية الأولى. قارن Seamless وDrain مع النص والسرعة نفسيهما. لجعل العناوين قابلة للإدخال من المشغّل، اربط القائمة في Dynamic / Data.',
    ],
    [
      'Direction / Speed / Gap | Direction sets the travel of the crawl, speed is measured in pixels per second, and gap is the distance between successive items. Longer text extends the pass duration. | Direction جهت حرکت، Speed سرعت برحسب پیکسل‌برثانیه و Gap فاصلهٔ دو خبر است. با طولانی‌تر شدن متن، مدت هر دور بیشتر می‌شود. | يحدّد Direction جهة الحركة وSpeed السرعة بالبكسل في الثانية وGap المسافة بين خبرين. يطيل النص الأطول مدة الدورة.',
      'Repeat / Passes / Cycle seam | Infinite runs continuously. Count stops after the chosen number of passes. Seamless follows the last item immediately with the first. Drain lets the current pass leave the window before the next starts. | Infinite پیوسته می‌چرخد. Count به تعداد Passes تکرار می‌کند. در Seamless اولین خبر پشت آخرین خبر می‌آید. در Drain دور فعلی کاملاً از کادر خارج می‌شود و سپس دور بعد شروع می‌شود. | يستمر Infinite بلا حد. يكرّر Count بعدد Passes. في Seamless يلي أول عنوان آخر عنوان مباشرةً. ينتظر Drain خروج الدورة من النافذة قبل بدء التالية.',
      'Separator / Width / Height / Vertical offset | A text separator inherits the strip typography. For a picture separator choose its asset and adjust the size and vertical position against the text baseline. | جداکنندهٔ متنی با ظاهر نوشته‌های نوار نمایش داده می‌شود. برای تصویر، فایل، اندازه و جابه‌جایی عمودی را طوری انتخاب کنید که با خط متن تراز شود. | يتبع الفاصل النصي تنسيق الشريط. أمّا فاصل الصورة فاختر ملفه واضبط حجمه وموقعه الرأسي بالنسبة إلى سطر النص.',
      'Crawl Text / Digits / Items | Set typography, colour, band background, shadow and numeral style. When a list is file-driven, its source supplies the items instead of the local item editor. | فونت، رنگ، زمینهٔ نوار، سایه و شکل ارقام را تنظیم کنید. در فهرست متصل به فایل، خبرها از منبع فایل خوانده می‌شوند. | اضبط الخط واللون وخلفية الشريط والظل وشكل الأرقام. عند ربط القائمة بملف، تأتي العناوين من ذلك المصدر.',
    ],
    'Press Play to check a crawl. Dragging the timeline playhead changes the graphic’s frame but does not simulate the scrolling text. Check a complete pass at normal speed. | برای بررسی حرکت Play بزنید. کشیدن نشانگر تایم‌لاین، فریم طرح را عوض می‌کند و حرکت پیوستهٔ خبر را شبیه‌سازی نمی‌کند. یک دور کامل را در سرعت عادی ببینید. | اضغط Play لفحص الحركة. يغيّر سحب مؤشر الزمن إطار الرسم، بينما يحتاج تمرير العناوين إلى التشغيل الفعلي. راقب دورة كاملة بالسرعة العادية.',
  );

  page(
    'sequence',
    'elements',
    'Sequence · pages, transitions and operator advance | Sequence · صفحه‌ها، گذارها و فرمان بعدی | Sequence · الصفحات والانتقالات والتحكّم في التقدّم',
    'Use Sequence for one item at a time. A page can contain a picture, text or a composition. Manual advance suits a presenter following a script. Auto advance suits an unattended rotation. | با Sequence هر بار یک آیتم نمایش دهید. هر صفحه می‌تواند تصویر، نوشته یا کامپوزیشن باشد. برای همراهی با اجرای مجری، پیشروی دستی و برای گردش زمان‌بندی‌شده پیشروی خودکار را انتخاب کنید. | يعرض Sequence عنصراً واحداً في كل مرة، مثل صورة أو نص أو تركيب. يناسب التقدّم اليدوي إيقاع المذيع، والتلقائي جدول عرض يستمر وحده.',
    [
      'Place a <b>Sequence</b> on the canvas. In the pages/items area add three text pages for three headlines, or choose pictures for a page book. Click a thumbnail to see that item on the canvas. | یک <b>Sequence</b> روی بوم قرار دهید. در بخش صفحات یا آیتم‌ها سه صفحهٔ متنی برای تیترها بسازید یا برای کتاب تصویری چند عکس انتخاب کنید. با کلیک روی بندانگشتی همان صفحه روی بوم دیده می‌شود. | ضع <b>Sequence</b> على اللوحة. في منطقة الصفحات أو العناصر أضف ثلاث صفحات نصية للعناوين أو اختر صوراً لكتاب مرئي. انقر على مصغّر لعرض صفحته على اللوحة.',
      'Open the page manager. Drag to reorder, use Shift-click to select a range and use the list view to set a longer dwell or a text data key for an individual item. | مدیریت صفحه‌ها را باز کنید. با کشیدن ترتیب را تغییر دهید و با Shift و کلیک یک بازه را برگزینید. در نمای فهرستی برای یک آیتم مکث طولانی‌تر یا کلید دادهٔ متن تعیین کنید. | افتح مدير الصفحات. اسحب لتعديل الترتيب واستخدم Shift والنقر لتحديد مجموعة متتابعة. في عرض القائمة يمكن ضبط زمن بقاء أطول أو مفتاح بيانات لنص عنصر بعينه.',
      'Set <b>advance</b> to manual, allow operator steps and choose Crossfade. In Preview, Play then Next twice and check pages two and three. Return to auto and use 3 seconds for the default dwell to compare. | <b>advance</b> را manual بگذارید، operator steps را فعال کنید و Crossfade انتخاب کنید. در Preview، Play و دوبار Next بزنید و صفحهٔ دوم و سوم را ببینید. سپس auto و مکث سه‌ثانیه‌ای را مقایسه کنید. | اضبط <b>advance</b> على manual وفعّل operator steps ثم اختر Crossfade. في المعاينة اضغط Play ثم Next مرتين لمراجعة الصفحتين الثانية والثالثة. قارن ذلك بـ auto مع مدة بقاء ثلاث ثوانٍ.',
    ],
    [
      'Add pictures / Replace with pictures / Add composition | Adding appends files in natural filename order, so page2 comes before page10. Replacing picture pages retains the existing text and composition items. Add composition inserts a reusable page when another composition exists in the project. | افزودن تصویر فایل‌ها را به ترتیب طبیعی نام به انتها می‌افزاید و page2 پیش از page10 می‌آید. هنگام تعویض صفحه‌های تصویری، صفحه‌های متنی و کامپوزیشن‌ها حفظ می‌شوند. اگر کامپوزیشن دیگری در پروژه باشد، با Add composition می‌توانید آن را به‌عنوان صفحه اضافه کنید. | تُلحَق الصور بترتيب أسماء الملفات الطبيعي، فيسبق page2 الملف page10. يبقي استبدال صفحات الصور على العناصر النصية وصفحات التراكيب. يسمح Add composition بإدراج صفحة قابلة لإعادة الاستخدام عند وجود تركيب آخر في المشروع.',
      'Transition / In / Out / Timing | Crossfade overlaps fades. Fade out, fade in plays them one after another. Push moves both pages together. Slide moves them in succession. Custom exposes separate incoming/outgoing effects and simultaneous or sequential timing. | Crossfade دو محوشدن را هم‌زمان اجرا می‌کند و Fade out, fade in آن‌ها را پشت‌سرهم. Push دو صفحه را هم‌زمان جابه‌جا می‌کند و Slide آن‌ها را پی‌درپی حرکت می‌دهد. در Custom افکت ورود و خروج و اجرای هم‌زمان یا پیاپی جداست. | يداخل Crossfade التلاشيين، بينما ينفّذهما Fade out, fade in بالتتابع. يحرّك Push الصفحتين معاً بينما يحرّكهما Slide بالتتابع. يتيح Custom اختيار مؤثر الدخول والخروج وتزامنهما أو تعاقبهما.',
      'Transition time / Default dwell | Transition time is how long the change takes. Dwell is how long an item stays in auto mode. An item-specific dwell overrides the default for that item. | Transition time مدت گذار است. Default dwell مدت ماندن آیتم در حالت خودکار است. مکث اختصاصی یک آیتم بر مقدار پیشفرض همان آیتم اولویت دارد. | تحدّد الأولى مدة الانتقال والثانية مدة بقاء العنصر في التقدّم التلقائي. تتقدّم مدة العنصر الخاصة على القيمة الافتراضية لذلك العنصر.',
      'Operator steps / Repeat / Passes | Permit operator participation through Next, choose manual or auto advance and set a finite number of cycles or infinite repeat. | مشارکت اپراتور با Next، پیشروی دستی یا خودکار و تعداد دورهای محدود یا نامحدود را تعیین کنید. | حدّد إتاحة Next للمشغّل، وطريقة التقدّم، وعدد الدورات أو التكرار المستمر.',
      'Picture fit / Sort by name | Set the picture fit for image pages. Name sort uses natural file order (page2 before page10). Grid is useful for checking image order and List for individual page settings. | روش جاگیری تصاویر را تعیین کنید. مرتب‌سازی نام، page2 را پیش از page10 می‌آورد. نمای شبکه‌ای برای ترتیب عکس‌ها و نمای فهرستی برای تنظیم صفحه مناسب است. | اختر ملاءمة صور الصفحات. يرتّب الفرز بالاسم page2 قبل page10. يعرض النمط الشبكي ترتيب الصور وتتيح القائمة إعدادات كل صفحة.',
    ],
    'A sequence on Manual remains on its current page until advanced. If Next is unavailable, check operator steps and that the template has started. To judge transition time, rehearse in motion. | Sequence در حالت Manual تا فرمان بعدی روی همان صفحه می‌ماند. اگر Next در دسترس نیست، operator steps و شروع پخش قالب را بررسی کنید. زمان گذار را حین پخش بسنجید. | يظل التسلسل اليدوي على الصفحة الحالية حتى يصله أمر التقدّم. إذا تعذّر Next فراجع operator steps وتحقّق من بدء تشغيل القالب. قيّم مدة الانتقال أثناء العرض.',
  );

  page(
    'repeater',
    'elements',
    'Repeater · build a table from one row design | Repeater · ساخت جدول از طرح یک ردیف | Repeater · إنشاء جدول من تصميم صف واحد',
    'A Repeater places one child composition per data row. Design the row once. The child’s field keys identify the columns shared by all rows. | Repeater برای هر ردیف داده یک نمونه از کامپوزیشن فرزند می‌گذارد. ردیف را یک‌بار طراحی کنید. کلید فیلدهای فرزند ستون‌های مشترک ردیف‌ها را تعیین می‌کنند. | يضع Repeater نسخة من تركيب فرعي لكل صف من البيانات. صمّم الصف مرة واحدة. تحدّد مفاتيح حقول التركيب الفرعي الأعمدة المشتركة بين الصفوف.',
    [
      'Create a child composition called Result row with two text elements. Give their dynamic fields distinct keys such as <code>team</code> and <code>score</code>. Size the child to a single row. | یک کامپوزیشن فرزند به نام «ردیف نتیجه» با دو متن بسازید. کلیدهای مستقل مثل <code>team</code> و <code>score</code> بدهید و ابعاد کامپوزیشن را برای یک ردیف تعیین کنید. | أنشئ تركيباً فرعياً باسم «صف النتيجة» بعنصري نص. عيّن لحقلَيهما مفتاحين مختلفين مثل <code>team</code> و<code>score</code> واضبط أبعاده لصف واحد.',
      'Open the parent, place a <b>Repeater</b>, and select Result row under composition. Set direction to column, gap to 8 px and max items to 3. | مادر را باز کنید، <b>Repeater</b> بگذارید و «ردیف نتیجه» را زیر composition انتخاب کنید. جهت را column، فاصله را ۸ پیکسل و max items را ۳ بگذارید. | افتح التركيب الأم وضع <b>Repeater</b> واختر «صف النتيجة» ضمن composition. اضبط الاتجاه على column والمسافة على ٨ بكسلات والعدد الأقصى على ٣.',
      'Open <b>Rows and data file…</b>. Add three rows with different team names and scores, apply rows and Play in Preview. For a file-fed list, check the CG Control file path and reload the attachment after changing the file. | <b>Rows and data file…</b> را باز کنید، سه ردیف با نام و امتیاز متفاوت وارد کنید، Apply rows بزنید و در Preview پخش کنید. برای دادهٔ فایلی مسیر CG Control file را ببینید و پس از تغییر فایل آن را Reload کنید. | افتح <b>Rows and data file…</b> وأدخل ثلاثة فرق ونتائج مختلفة. طبّق الصفوف وجرّب Play في المعاينة. إذا كانت القائمة من ملف فتحقّق من مسار CG Control file وأعد تحميل المرفق بعد تغييره.',
      'For a rank column add separate text inside the child, leave its Data key empty, then enable <b>Repeater context → Automatic row number</b>. It displays 1, 2, 3 in order. | برای ستون رتبه، در فرزند یک متن جدا اضافه کنید، Data key را خالی بگذارید و <b>Repeater context → Automatic row number</b> را روشن کنید. ردیف‌ها به‌ترتیب ۱، ۲ و ۳ می‌شوند. | لعمود الترتيب، أضف نصاً منفصلاً في التركيب الفرعي، اترك Data key فارغاً وفعّل <b>Repeater context → Automatic row number</b>. تظهر الأرقام ١ و٢ و٣ بالتتابع.',
    ],
    [
      'Direction / Flow / Gap / Max items | Column stacks vertically. Row uses horizontal LTR or RTL flow. Gap is between instances. Set max items to 0 for unlimited rows. | Column ردیف‌ها را زیر هم و Row کنار هم می‌چیند. Flow جهت راست‌به‌چپ یا چپ‌به‌راست ردیف افقی است. Gap بین نمونه‌هاست. صفر یعنی بدون سقف ردیف. | يرصّ Column الصفوف رأسياً وRow أفقياً مع اتجاه Flow من اليمين أو اليسار. تفصل Gap النسخ. الصفر في Max items يترك العدد مفتوحاً.',
      'Alternating row background | Choose a second background colour for alternate rows, which helps the eye follow a long score table. | رنگ زمینهٔ یک‌درمیان تعیین می‌کند تا دنبال‌کردن ردیف‌های جدول آسان‌تر شود. | يعيّن لون خلفية بالتناوب لتسهيل تتبّع الصفوف في جدول طويل.',
      'Item entrance / Item delay / Exit order | Choose an effect, its duration and the delay between the starts of consecutive rows. Reverse exit removes rows from the opposite end. | افکت، مدت آن و تأخیر آغاز ردیف‌های پیاپی را تنظیم می‌کند. خروج معکوس ردیف‌ها را از انتهای مقابل خارج می‌کند. | اختر المؤثر ومدته والفاصل بين بدايات الصفوف المتعاقبة. يجعل ترتيب الخروج المعكوس الإزالة تبدأ من الطرف الآخر.',
      'Save and connect Excel file… / Reload / Detach | Generate a workbook using the current child fields as columns. Apply rows updates the design. Reload reads the saved workbook and replaces local row edits. After changing the field list, save a new connected workbook to include the revised columns and choices. | فایل اکسل را از فیلدهای فعلی فرزند بسازید تا هر فیلد یک ستون داشته باشد. Apply rows ردیف‌ها را در طرح ثبت می‌کند. Reload فایل ذخیره‌شده را می‌خواند و ویرایش محلی ردیف‌ها را جایگزین می‌کند. پس از تغییر فیلدها، اکسل متصل تازه‌ای بسازید تا ستون‌ها و گزینه‌ها به‌روز باشند. | أنشئ مصنفاً تصبح حقول التركيب الفرعي أعمدته. يطبّق Apply rows الصفوف على التصميم، ويعيد Reload قراءة الملف المحفوظ ويستبدل التعديلات المحلية. بعد تغيير بنية الحقول احفظ مصنفاً مرتبطاً جديداً ليتضمّن الأعمدة والخيارات المحدّثة.',
      'Allow row editing in CG Control | For a connected file, choose whether the operator may change rows directly. If the child’s fields or choices change, refresh the workbook columns before delivery. | برای فایل متصل تعیین کنید آیا اپراتور مجاز است ردیف‌ها را مستقیم تغییر دهد. پس از تغییر فیلدها یا انتخاب‌های فرزند، ستون‌های فایل را پیش از تحویل به‌روز کنید. | لملف متصل، اختر إن كان يمكن للمشغّل تحرير الصفوف مباشرة. بعد تغيير حقول التركيب الفرعي أو خياراته حدّث أعمدة المصنف قبل التسليم.',
    ],
    'Values in existing rows can update during playout. The number of rows is established at Play. If a fourth row does not appear, raise Max items and take the template again. | مقدار داخل ردیف موجود در طول پخش قابل تغییر است. تعداد ردیف‌ها هنگام Play تعیین می‌شود. اگر ردیف چهارم دیده نشد، Max items را بیشتر کنید و قالب را دوباره پخش کنید. | يمكن تحديث قيم الصفوف الموجودة أثناء العرض. يُحدَّد عدد الصفوف عند Play. إذا غاب الصف الرابع فارفع Max items وأعد تشغيل القالب.',
  );

  page(
    'clock',
    'elements',
    'Clock · local time, elapsed time and countdowns | Clock · ساعت، زمان سپری‌شده و شمارش معکوس | Clock · الساعة والزمن المنقضي والعدّ التنازلي',
    'Choose the meaning of the clock first. Wall displays the time, Countup measures upward from a starting value, and Countdown measures the interval remaining to a target. | ابتدا کاربرد ساعت را مشخص کنید. Wall ساعت روز را نشان می‌دهد، Countup زمان را از مقدار اولیه بالا می‌برد و Countdown زمان باقی‌مانده تا هدف را نشان می‌دهد. | اختر وظيفة الساعة أولاً. يعرض Wall الوقت الحالي، ويحسب Countup الوقت تصاعدياً من قيمة بداية، ويعرض Countdown الزمن المتبقي حتى الهدف.',
    [
      'Place <b>Clock</b> from the canvas tools. In mode choose wall and enter <code>HH:mm:ss</code> as the format. Set the digit style, font size and horizontal alignment. | با ابزار <b>Clock</b> ساعت بگذارید. در mode گزینهٔ wall و در format الگوی <code>HH:mm:ss</code> را انتخاب کنید. نوع ارقام، اندازهٔ فونت و تراز را تنظیم کنید. | ضع <b>Clock</b> من أدوات اللوحة. اختر wall وأدخل التنسيق <code>HH:mm:ss</code>. حدّد شكل الأرقام وحجم الخط والمحاذاة.',
      'For a one-minute countdown set mode to countdown, target to duration and duration to 60 seconds in the displayed units. Start Preview from the beginning and watch a full second elapse. | برای یک دقیقه شمارش معکوس، حالت را countdown، هدف را duration و مدت را معادل ۶۰ ثانیه در واحد نمایش‌داده‌شده بگذارید. Preview را از ابتدا پخش کنید و گذشت یک ثانیه را ببینید. | لعدّ دقيقة واحدة اختر countdown وهدف duration وأدخل ما يعادل ٦٠ ثانية بوحدة الحقل. ابدأ المعاينة من البداية وراقب مرور ثانية كاملة.',
      'For a scheduled event switch the target to time of day or date & time. Check the intended local time or offset and the displayed date. Use a near-future target to rehearse what happens at zero. | برای رویداد زمان‌بندی‌شده هدف را time of day یا date & time بگذارید. ساعت محلی یا اختلاف ساعت و تاریخ نمایش‌داده‌شده را بررسی کنید. با هدفی در چند لحظهٔ آینده رفتار لحظهٔ صفر را تمرین کنید. | لحدث مجدول اختر time of day أو date & time. تحقّق من الوقت المحلي أو الإزاحة والتاريخ المعروض. استخدم هدفاً قريباً لمعاينة ما يحدث عند الصفر.',
    ],
    [
      'Mode / Time source | Wall can use local time or a custom offset. Check the target workstation’s clock when the time differs from the studio reference. | Wall از ساعت محلی یا اختلاف ساعت دلخواه استفاده می‌کند. اگر ساعت با مرجع استودیو فرق دارد، ساعت سیستم پخش را بررسی کنید. | يمكن لـ Wall استعمال الوقت المحلي أو إزاحة مخصّصة. راجع ساعة جهاز العرض إذا اختلف الوقت عن مرجع الاستوديو.',
      'Start at / Countup limit / Ceiling | Set an initial elapsed value for Countup. Enable its limit to stop increasing at the chosen ceiling. | برای Countup زمان آغاز را مشخص کنید. با فعال‌کردن حد، افزایش زمان در سقف انتخابی متوقف می‌شود. | حدّد القيمة الابتدائية للعدّ التصاعدي، ثم فعّل الحد لإيقاف الزيادة عند القيمة القصوى المحدّدة.',
      'Target / Data key | Duration counts a relative interval. Time of day targets a clock time. Date & time targets a specific instant. The target data key exposes an editable target where offered. | Duration یک بازهٔ نسبی، Time of day یک ساعت مشخص و Date & time یک تاریخ و ساعت معین است. با Data key هدف، در حالت‌هایی که ارائه می‌شود آن را برای ویرایش در دسترس قرار دهید. | يستخدم Duration مدة نسبية، ويربط Time of day العدّ بساعة معيّنة، ويربط Date & time العدّ بتاريخ ووقت محدّدين. يتيح مفتاح بيانات الهدف تحريره في الأوضاع التي تدعمه.',
      'Countdown display / Blink colon | Choose total minutes, hours and minutes or a custom format. Adjust colon spacing, vertical offset and blink rate without changing the timer’s speed. | نمایش را به صورت مجموع دقایق، ساعت و دقیقه یا قالب دلخواه تنظیم کنید. فاصله، جابه‌جایی عمودی و سرعت چشمک دونقطه، سرعت زمان‌سنج را تغییر نمی‌دهند. | اختر إجمالي الدقائق أو الساعات والدقائق أو تنسيقاً مخصّصاً. يمكن تعديل تباعد النقطتين وموضعهما ومعدل الوميض مع بقاء سرعة المؤقّت ثابتة.',
      'Countdown steps | Attach changes to thresholds, rehearse the zero step and choose the after-zero behaviour. Plan these before switching the clock to another mode because countdown settings belong to Countdown. | تغییرات را به آستانه‌های زمانی وصل کنید، گام صفر را تمرین کنید و رفتار بعد از صفر را تعیین کنید. پیش از تغییر حالت، تنظیمات را بررسی کنید چون گام‌های شمارش معکوس به همان حالت تعلق دارند. | اربط التغييرات بعتبات الزمن وجرّب خطوة الصفر واختر سلوك ما بعده. راجع هذه الإعدادات قبل تغيير وضع الساعة لأن خطوات العدّ تتبع وضع Countdown.',
    ],
    'Run the composition to see time advance. Scrubbing alone does not run the clock. A static clock image at the edit cursor is expected. For date and time values compare against the same timezone on the playout workstation. | برای دیدن حرکت زمان، کامپوزیشن را اجرا کنید. با کشیدن نشانگر تایم‌لاین ساعت شروع به کار نمی‌کند. مقادیر تاریخ و ساعت را با همان منطقهٔ زمانی روی ایستگاه پخش مقایسه کنید. | شغّل التركيب لرؤية تقدّم الوقت. سحب مؤشر الزمن وحده لا يشغّل الساعة. قارن التاريخ والوقت بالمنطقة الزمنية نفسها على جهاز البث.',
  );

  page(
    'upcoming',
    'elements',
    'Upcoming Programs · schedule cards and carousel | Upcoming Programs · کارت برنامه و نمایش گردشی | Upcoming Programs · بطاقات البرامج والعرض الدوّار',
    'Present a programme lineup with title, airtime, image or video and optional sound. Decide whether rehearsal examples stay local or the exported template carries prepared programme data. | فهرست برنامه‌ها را با نام، ساعت پخش، عکس یا ویدئو و صدای اختیاری نشان دهید. مشخص کنید نمونه‌ها فقط تمرینی باشند یا برنامه‌های آماده نیز در خروجی صادر شوند. | اعرض جدول برامج بعناوين وأوقات وصور أو فيديو وصوت اختياري. حدّد ما إذا كانت الأمثلة للبروفة فقط أو ستُضمَّن بيانات البرامج الجاهزة في القالب.',
    [
      'In Project Assets import the programme pictures or clips and any sounds. Place <b>Upcoming Programs</b> on the canvas. Under Test data add three programmes, enter their titles and airtimes and assign media. | در Project Assets عکس یا کلیپ و صدای برنامه‌ها را وارد کنید. <b>Upcoming Programs</b> روی بوم بگذارید. در Test data سه برنامه اضافه کنید، نام و ساعت بدهید و رسانهٔ هرکدام را انتخاب کنید. | استورد الصور أو المقاطع والأصوات من Project Assets. ضع <b>Upcoming Programs</b> على اللوحة. أضف ثلاثة برامج في Test data وأدخل العناوين والأوقات وعيّن الوسائط.',
      'Try Side by side with two visible cards. Switch to Carousel and adjust Focused scale and Focused border to show which programme is highlighted. Compare Auto advance and manual Next. | حالت Side by side را با دو کارت قابل نمایش امتحان کنید. سپس Carousel را انتخاب کنید و اندازه و خط دور کارت فوکوس‌شده را تغییر دهید تا برنامهٔ برجسته مشخص باشد. پیشروی خودکار و Next دستی را مقایسه کنید. | جرّب Side by side ببطاقتين ظاهرتين. اختر Carousel واضبط حجم البطاقة النشطة وحدّها لإبراز البرنامج المحدّد. قارن التقدّم التلقائي بأمر Next اليدوي.',
      'If these are the programmes to transmit, choose <b>On-air data → Prepared in Designer</b> and assign actual project media before export. | اگر همین برنامه‌ها قرار است پخش شوند، <b>On-air data → Prepared in Designer</b> را انتخاب کنید و پیش از خروجی گرفتن رسانه‌های واقعی پروژه را اختصاص دهید. | إذا كانت هذه البرامج جاهزة للبث فاختر <b>On-air data → Prepared in Designer</b> وعيّن الوسائط الفعلية من المشروع قبل التصدير.',
    ],
    [
      'Layout / Visible cards | Single displays one card. Side by side lays out cards together. Sequential advances through the list. Carousel emphasises the focused card. | Single یک کارت، Side by side کارت‌های کنار هم و Sequential نمایش پی‌درپی می‌دهد. Carousel کارت فوکوس‌شده را برجسته می‌کند. | يعرض Single بطاقة واحدة وSide by side بطاقات متجاورة وSequential البرامج بالتتابع. يبرز Carousel البطاقة النشطة.',
      'Card appearance / Card title / Show airtime | Set card dimensions, gap, background, border, corners, text direction, digits and text regions. The focused state can use a distinct title or airtime treatment. | ابعاد کارت، فاصله، زمینه، خط دور، گوشه، جهت نوشته، شکل ارقام و محدوده‌های متن را تعیین کنید. عنوان یا زمان کارت فوکوس‌شده می‌تواند ظاهر جدا داشته باشد. | اضبط أبعاد البطاقة والفجوة والخلفية والحدّ والزوايا واتجاه الكتابة والأرقام ومناطق النص. يمكن تخصيص مظهر عنوان البطاقة النشطة ووقت بثّها.',
      'Carousel focus / Media fit | Choose a fixed focus slot or let focus move across cards. Allow focus overlap lets an enlarged card cover its neighbours. Contain or Cover controls the media inside the card. | محل فوکوس را ثابت بگذارید یا اجازه دهید میان کارت‌ها حرکت کند. Allow focus overlap اجازه می‌دهد کارت بزرگ‌شده روی کناری‌ها بیاید. Contain یا Cover نحوهٔ جاگیری رسانه داخل کارت را تعیین می‌کند. | اختر موضع تركيز ثابتاً أو تركيزاً ينتقل بين البطاقات. يسمح Allow focus overlap للبطاقة المكبّرة بتغطية جيرانها. يضبط Contain أو Cover ملاءمة الوسائط داخل البطاقة.',
      'Next motion / Entrance and exit / Drive content hold | Configure slide changes separately from opening and closing the graphic. In content-driven playback, Drive content hold allows the completed programme list to release the hold for Auto-out. | تغییر صفحه را جدا از ورود و خروج کل گرافیک تنظیم کنید. در پخش وابسته به محتوا، Drive content hold اجازه می‌دهد پس از پایان فهرست، Hold آزاد و خروج خودکار اجرا شود. | اضبط انتقال الصفحات مستقلاً عن دخول الرسم وخروجه. في التشغيل المرتبط بالمحتوى يسمح Drive content hold بانتهاء التثبيت بعد آخر برنامج وبدء الخروج التلقائي.',
    ],
    'Preview a full cycle to check first and last programmes, focus overlap and the length of each airtime label. Check the On-air data choice if the exported template lacks the list you rehearsed. | یک دور کامل را ببینید و برنامهٔ اول و آخر، هم‌پوشانی و طول نمایش ساعت‌ها را بررسی کنید. اگر فهرست تمرینی در خروجی نیست گزینهٔ On-air data را بررسی کنید. | عاين دورة كاملة وافحص البرنامجين الأول والأخير وتراكب البطاقات وطول تسميات الوقت. إذا غابت قائمة البروفة عن القالب المصدّر فراجع خيار On-air data.',
  );

  page(
    'plates',
    'elements',
    'Live plates, presets, masks and operator permissions | قاب‌های زنده، پریست‌ها، ماسک و مجوز اپراتور | الإطارات الحية والإعدادات المسبقة والأقنعة وصلاحيات المشغّل',
    'A plate reserves a region for a source that the operator assigns in CG Control. A source ID identifies the input across presets. Give repeat appearances of the same source a consistent ID. | قاب، محدوده‌ای برای منبعی است که اپراتور در CG Control تعیین می‌کند. شناسهٔ منبع یک ورودی را در پریست‌های مختلف مشخص می‌کند. برای تکرار همان ورودی از یک شناسهٔ ثابت استفاده کنید. | يخصّص الإطار مساحة لمصدر يعيّنه المشغّل في CG Control. يعرّف معرّف المصدر المدخل عبر الإعدادات المسبقة. استخدم المعرّف نفسه عند إعادة عرض المدخل نفسه.',
    [
      'Use <b>Add multi-frame group</b> in the canvas toolbar for a preset-driven layout. Add or open a Preset under Compositions, choose Plate and draw the guest’s box. Set or check its source ID. | برای چیدمان پریستی، <b>Add multi-frame group</b> را در نوار بوم بزنید. در Compositions یک Preset بسازید یا باز کنید. با ابزار Plate کادر مهمان را رسم کنید و شناسهٔ منبع را بررسی کنید. | استخدم <b>Add multi-frame group</b> من شريط اللوحة لتصميم ذي إعدادات مسبقة. أضف Preset أو افتحه في Compositions وارسم إطار الضيف بأداة Plate. اضبط معرّف المصدر أو راجعه.',
      'Choose the input fit, stroke and fallback. For a masked window use <b>Add plate mask</b>, edit it on the canvas or set its X, Y, width and height. Use Revert when the visible region should be outside the mask. | روش جاگیری ورودی، خط دور و تصویر جایگزین را انتخاب کنید. با <b>Add plate mask</b> ماسک بگذارید و آن را روی بوم یا با X، Y، عرض و ارتفاع تنظیم کنید. برای نمایش بیرون ماسک Revert را بزنید. | اختر ملاءمة المدخل وحدّ الإطار والصورة البديلة. استعمل <b>Add plate mask</b> ثم حرّر القناع على اللوحة أو اضبط موضعه وأبعاده رقمياً. فعّل Revert لإظهار خارج القناع.',
      'Under <b>CG Control</b>, set Allow move and the Resize policy for each plate. Choose overlap and mask-editing permissions for the intended operator workflow. Enable composition Auto layout only with compatible movement and resizing permissions. | در بخش <b>CG Control</b> برای هر قاب، Allow move و سیاست Resize را تنظیم کنید. مجوز هم‌پوشانی و ویرایش ماسک را هم بر اساس کار اپراتور بدهید. Auto layout کامپوزیشن به مجوزهای مناسب حرکت و تغییر اندازه نیاز دارد. | ضمن <b>CG Control</b> اضبط Allow move وسياسة Resize لكل إطار، ثم اسمح بالتراكب أو بتحرير القناع وفق عمل المشغّل. يحتاج الترتيب التلقائي للتركيب إلى صلاحيات حركة وتغيير حجم متوافقة.',
      'Set Focus effects on the preset. Rehearse its multiple-frame view, a guest focus and Return. Check the package in CG Control PVW with actual source assignments. | در پریست Focus effects را تنظیم کنید. چیدمان چندقاب، فوکوس روی مهمان و Return را تمرین کنید. بسته را در PVW نرم‌افزار CG Control با منابع واقعی اختصاص‌یافته بررسی کنید. | اضبط Focus effects للإعداد المسبق. جرّب المشهد المتعدد والتركيز على الضيف ثم Return. اختبر الحزمة في PVW داخل CG Control بعد تعيين المصادر الفعلية.',
    ],
    [
      'Auto source id / Source id | With automatic naming enabled, the source identifier is read-only. Turn off auto source id to set a stable name such as guest1, then reuse it on appearances of the same default source. | با نام‌گذاری خودکار، شناسهٔ منبع فقط خواندنی است. برای وارد کردن نام ثابتی مثل guest1، گزینهٔ auto source id را خاموش کنید. برای نمایش‌های مختلف همان منبع پیشفرض، همان شناسه را بگذارید. | عند تفعيل التسمية الآلية يكون معرّف المصدر للقراءة فقط. عطّل auto source id لتعيين اسم ثابت مثل guest1 واستخدمه لظهور المصدر الافتراضي نفسه في توزيعات أخرى.',
      'Aspect / Fit Plate to canvas / Fit Plate with margin | Set the expected source proportions, keep them while resizing, or use Fit plate to aspect to repair the box. Fit Plate with margin centres the plate within a minimum outer margin. | نسبت مورد انتظار منبع را تعیین کنید. هنگام تغییر اندازه می‌توانید نسبت را قفل کنید یا با Fit plate to aspect کادر را اصلاح کنید. Fit Plate with margin قاب را با حداقل حاشیهٔ انتخابی وسط بوم می‌گذارد. | عيّن النسبة المنتظرة للمصدر وثبّتها عند تغيير الحجم، أو أصلح الصندوق عبر Fit plate to aspect. يوسّط Fit Plate with margin الإطار مع حد أدنى للهوامش الخارجية.',
      'Fit whole picture / Fill box (crop edges) | The first preserves all of the input and may show the template background. The second fills the plate and crops excess at opposite edges. | اولی کل منبع را نشان می‌دهد و ممکن است زمینهٔ قالب دیده شود. دومی قاب را پر می‌کند و بخش اضافهٔ دو لبه را می‌بُرد. | يعرض الأول المدخل كاملاً وقد تظهر خلفية القالب. يملأ الثاني الإطار ويقص الزائد عند الحافتين المتقابلتين.',
      'Show fallback on air | Choose bars, a solid colour or a picture. Decide if the fallback should be visible where the input is empty or leaves room. | نوار رنگ، رنگ ثابت یا تصویر تعیین کنید و مشخص کنید آیا جای خالی منبع یا حاشیهٔ باقی‌مانده روی آنتن با آن پر شود. | اختر أشرطة الألوان أو لوناً موحّداً أو صورة. حدّد ظهور البديل في البث إذا كان المدخل فارغاً أو ترك هوامش.',
      'Resize / Allow overlap / Mask editing | Locked keeps the authored size. Preserve aspect ratio permits proportional resizing. Operator chooses aspect ratio permits a new shape. Allow overlap when moving or resizing grants an additional per-plate permission. | Locked اندازه را ثابت نگه می‌دارد. Preserve aspect ratio تغییر اندازه با نسبت ثابت می‌دهد. Operator chooses aspect ratio انتخاب نسبت تازه را آزاد می‌گذارد. مجوز هم‌پوشانی هنگام حرکت یا تغییر اندازه برای هر قاب جداست. | يحافظ Locked على الحجم المؤلَّف، ويتيح Preserve aspect ratio التحجيم المتناسب. يتيح Operator chooses aspect ratio تغيير النسبة. صلاحية التراكب أثناء التحريك أو التحجيم مستقلة لكل إطار.',
      'Allow live plate overlap / Live order | Composition overlap permits authored overlapping geometry. Apply it on the parent you export. For artwork that should appear in front of a live source, inspect the visual element’s Live foreground ordering. | مجوز هم‌پوشانی کامپوزیشن برای جای‌گذاری ازپیش‌طراحی‌شدهٔ قاب‌ها روی هم است. آن را روی مادری که خروجی می‌گیرید تنظیم کنید. برای گرافیک روی ویدئوی زنده، ترتیب Live foreground عنصر دیداری را بررسی کنید. | يسمح تراكب التركيب بتداخل الإطارات أثناء التأليف. اضبطه على التركيب الأم الذي ستصدّره. لتظهر الرسومات أمام مدخل حي، راجع ترتيب Live foreground للعنصر المرئي.',
      'Focus and Return / Switch focused plate | Define movement, duration and fade for entering or leaving focus. Switching between focused plates can use a different Cut, Fade, Push or Slide over effect. | حرکت، مدت و محوشدن را برای ورود و خروج فوکوس تعیین کنید. تعویض میان دو قاب فوکوس‌شده می‌تواند برش، محوشدن، هل دادن یا لغزش جداگانه داشته باشد. | حدّد الحركة والمدة والتلاشي عند التركيز أو الرجوع. يمكن تعيين Cut أو Fade أو Push أو Slide over مستقلاً للتبديل بين إطارين مركّز عليهما.',
    ],
    'Designer previews geometry and fallback artwork. For a frame that shows bars on the station, check the source ID, its assignment and actual availability. For misplaced artwork, also check the preset’s order and the artwork’s Live order setting. | Designer هندسه و تصویر جایگزین را نشان می‌دهد. برای قابی که روی ایستگاه نوار رنگ نشان می‌دهد، شناسه، تخصیص و دسترسی واقعی منبع را بررسی کنید. برای گرافیک جابه‌جا یا پنهان، ترتیب پریست و Live foreground را هم ببینید. | يعرض Designer مواضع الإطارات والصور البديلة. إذا ظهرت أشرطة على المحطة فتحقّق من معرّف المصدر وتعيينه وتوافره فعلياً. وإذا اختفى الرسم فراجع ترتيب الإعداد وLive foreground.',
  );

  page(
    'arrangements',
    'elements',
    'Multi-frame groups · build and arrange a preset | گروه چندقاب · ساخت و چیدن پریست | مجموعات الإطارات · إنشاء التوزيعات وترتيبها',
    'Create two camera compositions for a discussion. A multi-frame group stores alternate presets for the operator. Each preset describes which plates to show and where to place them. | برای یک گفت‌وگو دو چیدمان دوربین بسازید. گروه چندقاب پریست‌های مختلف را در اختیار اپراتور قرار می‌دهد. در هر پریست، قاب‌های قابل نمایش و محل قرارگیری آن‌ها را تعیین می‌کنید. | جهّز توزيعَين للكاميرات في حوار. تتيح مجموعة الإطارات للمشغّل التنقل بين توزيعات تحدّد الإطارات الظاهرة ومواضعها.',
    [
      'Open the composition that will hold the group. On the canvas toolbar choose <b>Add multi-frame group</b>. In a narrow view first open the tools overflow. In the Compositions panel find <b>Presets → Add Preset</b>. | کامپوزیشنی را باز کنید که باید گروه داشته باشد. از ابزارهای بوم <b>Add multi-frame group</b> را بزنید. در نمای باریک، ابتدا منوی ابزارهای بیشتر را باز کنید. در پنل Compositions بخش <b>Presets → Add Preset</b> را پیدا کنید. | افتح التركيب الذي سيضم المجموعة واختر <b>Add multi-frame group</b> من أدوات اللوحة. في العرض الضيق افتح قائمة الأدوات الإضافية. ابحث عن <b>Presets → Add Preset</b> في Compositions.',
      'Open the preset composition, place two Plate elements and assign meaningful source IDs. Select both plates and open <b>Arrange</b>. Choose Side by side and set the horizontal gap. Choose Top and bottom to stack them, then adjust the vertical gap. | کامپوزیشن پریست را باز کنید، دو عنصر Plate بگذارید و برای منبع هرکدام شناسه‌ای معنادار تعیین کنید. هردو را انتخاب و <b>Arrange</b> را باز کنید. Side by side را بزنید و فاصلهٔ افقی را تنظیم کنید. برای چیدن روی هم Top and bottom و فاصلهٔ عمودی را امتحان کنید. | افتح تركيب التوزيع وأضف عنصري Plate وعيّن معرّفاً واضحاً لمصدر كل منهما. حدّدهما معاً وافتح <b>Arrange</b>. اختر Side by side واضبط المسافة الأفقية. جرّب Top and bottom والمسافة الرأسية للرّص فوق بعضهما.',
      'Add another preset, or right-click an eligible composition and choose Make a Preset. Reuse a source ID when the plate should have the same default input across presets. Right-click a preset and choose Show Preset on composition to inspect it on its parent. | پریست دیگری بسازید یا روی کامپوزیشن واجد شرایط راست‌کلیک و Make a Preset را انتخاب کنید. برای قابی با ورودی پیشفرض مشترک در چند پریست، شناسهٔ منبع را یکسان بگذارید. برای بررسی نتیجه در مادر، روی پریست راست‌کلیک و Show Preset on composition را بزنید. | أضف توزيعاً آخر أو انقر بالزر الأيمن على تركيب مؤهل واختر Make a Preset. أعِد استخدام معرّف المصدر إذا أردت المدخل الافتراضي نفسه عبر التوزيعات. انقر على التوزيع بالزر الأيمن واختر Show Preset on composition لمعاينته في التركيب الأم.',
    ],
    [
      'Arrange evenly / More frames on top or bottom | For a larger selection distribute the frames. When there is a choice, put the extra frames in the top or bottom row. The selected plate count determines which controls appear. | برای انتخاب چندقابی، قاب‌ها را توزیع کنید. هرجا انتخاب وجود داشته باشد می‌توانید قاب‌های اضافه را در ردیف بالا یا پایین بگذارید. گزینه‌های موجود به تعداد قاب‌های انتخابی بستگی دارند. | وزّع الإطارات المحدّدة. عند إتاحة الخيار، ضع الإطارات الزائدة في الصف العلوي أو السفلي. يتغيّر ما يظهر من خيارات بحسب عدد الإطارات المحدّدة.',
      'Horizontal / Vertical gap / Outer margins | Gaps separate adjacent plates in pixels. Margins control distance from each canvas edge. Zero margins restores all four outer margins to zero. | فاصلهٔ بین قاب‌های مجاور برحسب پیکسل است. با حاشیه‌ها فاصله از چهار لبهٔ بوم را تعیین کنید. Zero margins هر چهار حاشیهٔ بیرونی را صفر می‌کند. | تفصل المسافات بين الإطارات المتجاورة بالبكسل. تحدّد الهوامش المسافة من كل حافة في اللوحة. يصفّر Zero margins الهوامش الخارجية الأربعة.',
      'Swap frame order / Custom | Swap exchanges positions while keeping layer order. Custom returns to selecting and placing individual frames on the canvas. | Swap جای قاب‌ها را با حفظ ترتیب لایه‌ها عوض می‌کند. Custom برای انتخاب و جای‌گذاری جداگانهٔ قاب‌ها روی بوم است. | يبدّل Swap مواضع الإطارات مع بقاء ترتيب الطبقات. يعيد Custom إمكانية تحديد كل إطار ووضعه يدوياً على اللوحة.',
      'Allow Auto layout in CG Control | Grant automatic arrangement on the preset and check the affected plates’ Allow move and Resize permissions. The Plates section lists sources derived from the plates actually used. | برای چیدمان خودکار به پریست اجازه دهید و مجوزهای جابه‌جایی و تغییر اندازهٔ قاب‌های آن را بررسی کنید. بخش Plates فهرست منبع‌ها را از قاب‌های استفاده‌شده می‌گیرد. | اسمح بالترتيب الآلي في التوزيع وتحقّق من إذن الحركة وتغيير الحجم للإطارات المعنية. يسرد قسم Plates المصادر المستخلصة من الإطارات المستخدمة.',
    ],
    'The group button is disabled once the template already has its group. Add further presets in the existing Presets list. If Arrange is missing, select the actual plate elements together and inspect the resulting selection. | پس از افزودن گروه چندقاب، دکمهٔ ساخت گروه غیرفعال می‌شود. پریست‌های بعدی را از فهرست Presets همان گروه اضافه کنید. اگر Arrange را نمی‌بینید، خود عناصر قاب را با هم انتخاب و گزینه‌های انتخاب فعلی را بررسی کنید. | يتعطّل زر إنشاء المجموعة عند وجودها في القالب. أضف توزيعات أخرى إلى قائمة Presets القائمة. إذا لم يظهر Arrange فحدّد عناصر الإطارات نفسها معاً وافحص خصائص التحديد.',
  );

  page(
    'safe-guides',
    'workspace',
    'Safe areas, editor backdrop and output placement | محدوده‌های امن، زمینهٔ بوم و موقعیت در خروجی | المناطق الآمنة وخلفية المحرّر والموضع في الخرج',
    'A reference guide helps place graphics in the intended frame. A smaller composition can also be anchored inside the project output. These are separate adjustments in the same settings panel. | خطوط راهنما برای جاگذاری گرافیک در محدودهٔ مناسب‌اند. یک کامپوزیشن کوچک را هم می‌توان داخل خروجی پروژه جای‌گذاری کرد. این دو تنظیم جدا در یک پنل قرار دارند. | يساعد الدليل في وضع الرسومات داخل النطاق المناسب. ويمكن تثبيت تركيب صغير داخل خرج المشروع. هذان إعدادان منفصلان في اللوحة نفسها.',
    [
      'Switch on Safe areas with <b>Shift + S</b>, then open <b>Configure safe areas</b>. Choose the reference aspect you want to edit. Set visibility for that reference and the individual inner borders. | محدوده‌های امن را با <b>Shift + S</b> روشن کنید و <b>Configure safe areas</b> را باز کنید. نسبت مرجع موردنظر را انتخاب و نمایش خود محدوده و خط‌های داخلی را تنظیم کنید. | فعّل المناطق الآمنة بـ <b>Shift + S</b> وافتح <b>Configure safe areas</b>. اختر نسبة المرجع واضبط ظهور المرجع والحدود الداخلية.',
      'For a small corner graphic, inspect <b>Composition position on output</b>. Select a corner anchor and check X and Y on the output. Use an editor backdrop colour to inspect transparency. | برای لوگوی کوچک در گوشهٔ صفحه، قسمت <b>Composition position on output</b> را ببینید. نقطهٔ اتصال گوشه را انتخاب و X و Y را روی خروجی بررسی کنید. برای دیدن شفافیت، زمینهٔ ویرایشگر را رنگی کنید. | لرسم صغير في زاوية الشاشة، افتح <b>Composition position on output</b>. اختر مرساة في الزاوية وراجع X وY على الخرج. اختر لوناً لخلفية المحرّر لفحص الشفافية.',
    ],
    [
      'Auto / 16:9 / 4:3 / Add custom frame | Edit a reference fitted to the composition or choose an explicit aspect ratio. For custom frames enter the width-to-height ratio and choose which references are visible together. | مرجع متناسب با کامپوزیشن یا نسبت ثابت انتخاب کنید. برای محدودهٔ سفارشی نسبت عرض به ارتفاع را وارد کنید و تعیین کنید کدام محدوده‌ها هم‌زمان دیده شوند. | اختر مرجعاً يتبع نسبة التركيب أو نسبة ثابتة. للنسبة المخصّصة أدخل العرض والارتفاع وحدّد المراجع التي ستظهر معاً.',
      'Reference colour / Percentage borders | Choose a common colour or override an individual border. A percentage measures the width and height retained within the selected reference. The 100% line marks its outer edge. | رنگ مشترک یا رنگ جدا برای هر خط انتخاب کنید. درصد نشان می‌دهد چه سهمی از عرض و ارتفاع مرجع در محدوده باقی می‌ماند. خط ۱۰۰٪ مرز بیرونی مرجع است. | اختر لوناً عاماً أو خصّص لوناً لحد بعينه. تعبّر النسبة عن الحصة الباقية من عرض المرجع وارتفاعه. يشير حد ١٠٠٪ إلى الحافة الخارجية.',
      'Composition output anchor / X / Y | Position the composition within the project raster. A new anchor resets offsets to that anchor. Change the pixel coordinates to fine-tune the placement. | کامپوزیشن را داخل ابعاد خروجی پروژه جای‌گذاری می‌کند. انتخاب نقطهٔ اتصال تازه، جابه‌جایی آن نقطه را صفر می‌کند. برای تنظیم دقیق از مختصات پیکسلی استفاده کنید. | يحدّد موضع التركيب داخل أبعاد خرج المشروع. يعيد اختيار مرساة الإزاحة إلى مرجعها. عدّل الإحداثيات بالبكسل للوضع الدقيق.',
      'Editor backdrop | Change the viewing colour or show transparency. For a coloured backdrop that should appear on air, draw a full-frame rectangle behind the elements. | رنگ نمای بوم را تغییر دهید یا شفافیت را ببینید. برای زمینهٔ رنگی روی آنتن، پشت عناصر یک مستطیل تمام‌صفحه رسم کنید. | غيّر لون عرض المحرّر أو أظهر الشفافية. لإنشاء خلفية ملوّنة تظهر في البث، ارسم مستطيلاً بحجم الإطار خلف العناصر.',
    ],
    'Inspect a rehearsal on the intended output dimensions. Toggle the guides and backdrop to distinguish edge alignment, real background artwork and transparent areas. | اجرای آزمایشی را با ابعاد واقعی خروجی ببینید. با روشن و خاموش کردن خطوط راهنما و زمینهٔ ویرایشگر، تراز لبه‌ها، گرافیک زمینه و نقاط شفاف را تشخیص دهید. | عاين البروفة بأبعاد الخرج المطلوبة. بدّل ظهور الأدلة وخلفية المحرّر لتمييز محاذاة الحواف والخلفية المرسومة والمناطق الشفافة.',
  );

  page(
    'weather-graphic',
    'data',
    'Workshop · a weather graphic driven by city data | تمرین ساخت گرافیک آب‌وهوا با داده‌های شهرها | تطبيق عملي · تصميم نشرة طقس من بيانات المدن',
    'Download <a href="examples/en/weather-cards.cgproj" download>Regional weather cards</a> and open it with Home → Import project. The blue bulletin displays four cards per page. Change the data for two cities to see how temperature colours and condition icons update. | در صفحهٔ خانه نمونهٔ <b>آب‌وهوای شهرها — کارت‌های تصویری</b> را باز کنید و با Save As یک نسخهٔ تمرینی بسازید. دو شهر با دما و وضعیت متفاوت وارد می‌کنید تا هم رنگ نمایش دما و هم تصویر همان لایهٔ آیکون تغییر کند. | نزّل <a href="examples/ar/weather-cards.cgproj" download>بطاقات الطقس الإقليمية</a> وافتح الملف من الصفحة الرئيسية عبر <bdi dir="ltr">Import project</bdi>. تعرض النشرة الزرقاء أربع بطاقات في الصفحة. عدّل بيانات مدينتين لترى كيف يتغير لون الحرارة ورمز حالة الطقس.',
    [
      'In Compositions open City weather card and select Condition. In Dynamic / Data, check the Data key <code>weatherType</code> and the Select field type. Change Value from Sunny to Rain to update both the text and the icon. | در Compositions، «کارت آب‌وهوای شهر» را باز و لایهٔ «وضعیت» را انتخاب کنید. در Dynamic / Data کلید <code>weatherType</code> و نوع Select را ببینید. Value را از «آفتابی» به «بارانی» تغییر دهید. هم متن وضعیت و هم تصویر باران عوض می‌شود. | افتح «بطاقة طقس المدينة» من <bdi dir="ltr">Compositions</bdi> وحدّد طبقة «حالة الطقس». في <bdi dir="ltr">Dynamic / Data</bdi> راجع المفتاح <code>weatherType</code> ونوع الحقل <bdi dir="ltr">Select</bdi>. غيّر القيمة من «مشمس» إلى «ممطر» ولاحظ تغيّر النص والرمز.',
      'Select the Weather icon layer and open Value rules. Each rule reads the same field, tests one exact choice with = and sets Image to a project asset. Follow the rain rule to <code>weather-rain</code>. To use your own illustration, import it under Project Assets → + → Image… and choose it for the matching rule. | تصویر «آیکون آب‌وهوا — Value rules» را انتخاب و Value rules را باز کنید. هر قاعده مقدار همان فیلد را با یکی از گزینه‌ها مقایسه می‌کند و در صورت برابری تصویر مربوط را از فایل‌های پروژه می‌گذارد. مقصد قاعدهٔ باران <code>weather-rain</code> است. برای استفاده از طرح خودتان، آن را از Project Assets → + → Image… وارد و در قاعدهٔ مربوط انتخاب کنید. | حدّد طبقة «رمز الطقس» وافتح <bdi dir="ltr">Value rules</bdi>. تقرأ كل قاعدة الحقل نفسه وتقارن إحدى قيمه بالمساواة وتضبط Image على أصل من المشروع. اختَر قاعدة المطر لتجد <code>weather-rain</code>. لاستعمال رسمك استورده من Project Assets → + → Image… واختره في القاعدة الموافقة.',
      'Return to Regional weather cards, select the City forecasts Sequence and open <b>Page data…</b>. In the first two rows enter Tabriz, 3, Snow and Ahvaz, 30, Sunny. Enter the numbers without a degree sign. Keep the remaining sample rows to see page changes. Click <b>Apply and make pages</b>. | به کامپوزیشن اصلی برگردید، Sequence با نام «صفحات شهرها» را انتخاب کنید و <b>Page data…</b> را بزنید. در دو ردیف اول «تبریز، ۳، برفی» و «اهواز، ۳۰، آفتابی» را وارد کنید. علامت درجه را همراه عدد ننویسید. باقی ردیف‌ها را برای آزمایش تغییر صفحه نگه دارید و <b>Apply and make pages</b> را بزنید. | ارجع إلى «بطاقات الطقس الإقليمية» وحدّد التسلسل «توقعات المدن»، ثم افتح <bdi dir="ltr">Page data…</bdi>. أدخل تبريز و٣ و«مثلج» في الصف الأول، والأهواز و٣٠ و«مشمس» في الثاني. اكتب الرقم وحده. أبقِ صفوف النموذج الأخرى واختَر <b>Apply and make pages</b>.',
      'Open Preview for the main composition and press Play. Tabriz should have snow with a blue temperature and underline. Ahvaz should have sun with a warm-coloured temperature and underline. Wait for a page turn or press Next. To feed a spreadsheet, return to Page data… → Save and connect Excel file…, edit those columns in the generated workbook, save, then Reload connected file. Preview again. | پیش‌نمایش کامپوزیشن اصلی را باز کنید و Play بزنید. تبریز باید با برف، دما و خط زیر کارت به رنگ آبی دیده شود. اهواز باید آفتابی باشد و عدد و خط کارت آن رنگ گرم بگیرند. برای صفحهٔ بعد صبر کنید یا Next را بزنید. برای تغذیه از اکسل، در Page data… گزینهٔ Save and connect Excel file… را بزنید. سطرهای فایل ساخته‌شده را تغییر دهید، ذخیره کنید، Reload connected file را بزنید و دوباره پیش‌نمایش بگیرید. | افتح Preview للتركيب الرئيسي واضغط Play. تظهر تبريز بالثلج والحرارة والخط السفلي باللون الأزرق. تظهر الأهواز بالشمس وتتحوّل الحرارة والخط إلى لون دافئ. انتظر انتقال الصفحة أو اضغط Next. لاستخدام Excel اختر Save and connect Excel file… من Page data…، وحرّر الصفوف في المصنف المُنشأ واحفظه، ثم اضغط Reload connected file وعاين النتيجة.',
    ],
    [
      'city / temp | City is text. Temperature accepts numbers from −40 to 60. The degree sign is its own text element. Rules on the temperature layer apply the warm colour at ≥25 and blue at ≤5. | شهر متنی است. دما عددی بین ۴۰− و ۶۰ است. علامت درجه یک عنصر متنی مستقل دارد. قواعد لایهٔ دما از ۲۵ به بالا رنگ گرم و در ۵ یا کمتر آبی را اعمال می‌کنند. | المدينة نص، والحرارة رقم من ‎−40 إلى 60. تُرسَم علامة الدرجة بطبقة نص مستقلة. تطبّق قواعد طبقة الحرارة اللون الدافئ ابتداءً من ٢٥، والأزرق عند ٥ أو أقل.',
      'weatherType | The five choices in the English practice project are Sunny, Cloudy, Rain, Snow and Partly cloudy. The artwork is an animated SVG selected by an Image value rule. | پنج مقدار تعریف‌شده آفتابی، ابری، بارانی، برفی و نیمه‌ابری‌اند. همان مقادیر فهرست را انتخاب کنید. آیکون یک تصویر SVG متحرک است که با قاعدهٔ Image انتخاب می‌شود. | خيارات مشروع التدريب هي «مشمس» و«غائم» و«ممطر» و«مثلج» و«غائم جزئياً». الرسم ملف SVG متحرك تعيّنه قاعدة Image.',
      'cities / Page data… | The parent Sequence holds pages. Each page feeds <code>cities</code> to the City list Repeater, showing up to four cards per page. A card default is the starting design; actual page rows supply the broadcast values. | Sequence اصلی صفحه‌ها را نگه می‌دارد. دادهٔ <code>cities</code> در هر صفحه به Repeater «فهرست شهرها» می‌رسد و تا چهار کارت نمایش داده می‌شود. مقدار اولیهٔ کارت هنگام ساخت کاربرد دارد و هنگام پخش مقادیر ردیف‌های صفحه روی آن اعمال می‌شود. | يخزّن Sequence الصفحات، وتغذّي <code>cities</code> في كل صفحة المكرّر «قائمة المدن» بما يصل إلى أربع بطاقات. تمثّل قيم البطاقة الابتدائية نموذج التصميم وتحدّد صفوف الصفحة قيم العرض.',
    ],
    'If the single card preview looks correct but the main bulletin still shows the original city, reopen Page data on the main Sequence and check the actual row. If the caption changes but the icon stays fixed, inspect the choice, the equality condition and the Image asset selected by its rule. | اگر کارت به‌تنهایی درست است ولی در بولتن شهر قبلی را می‌بینید، Page data مربوط به Sequence اصلی را باز کنید و مقدار همان ردیف را بررسی کنید. اگر وضعیت عوض می‌شود ولی آیکون ثابت است، گزینهٔ انتخابی، شرط برابری و فایل تصویر در قاعدهٔ آن را بررسی کنید. | إذا صحّت البطاقة المفردة وبقيت المدينة القديمة في النشرة، فافحص صفّها في Page data للتسلسل الرئيسي. وإذا تغيّر نص الحالة وحده، فراجع قيمة الاختيار وشرط المساواة وملف الصورة الذي تعيّنه القاعدة.',
  );

  page(
    'plate-masks',
    'elements',
    'Masking part of a live input | ماسک‌کردن بخشی از یک ورودی زنده | إظهار جزء من مدخل حي بقناع',
    'To keep a strip from a source with a burned-in caption, draw the window in coordinates relative to that plate. A second plate underneath can show through the transparent area. | برای نگه داشتن نوار زیرنویسی که جزئی از خود تصویر ورودی است، یک پنجرهٔ ماسک نسبت به همان قاب بکشید. از بخش شفاف، تصویر قاب زیرین دیده می‌شود. | لعزل شريط ترجمة مدمج في صورة المصدر، ارسم نافذة قناع نسبةً إلى إطاره. يمكن أن يظهر إطار سفلي من المواضع الشفافة.',
    [
      'Select the upper live plate. In Plate mask choose <b>Add plate mask</b> and drag across the caption area on the canvas. Drag the resulting window by its body to move it or by a corner to resize it. | قاب زندهٔ بالایی را انتخاب کنید. در Plate mask دکمهٔ <b>Add plate mask</b> را بزنید و روی بوم محدودهٔ نوار را بکشید. برای جابه‌جایی داخل پنجره و برای تغییر اندازه یکی از گوشه‌های آن را بکشید. | حدّد الإطار العلوي. في Plate mask اختر <b>Add plate mask</b> واسحب على اللوحة حول شريط الترجمة. اسحب جسم النافذة لتحريكها أو إحدى زواياها لتغيير الحجم.',
      'For a bottom fifth strip covering the width, enter X 0%, Y 80%, width 100%, height 20%. Add another mask only if you want to retain a separate visible region. Use the plate mask list to pick the rectangle to edit. | برای نواری به ارتفاع یک‌پنجم پایین تصویر، X را ۰٪، Y را ۸۰٪، عرض را ۱۰۰٪ و ارتفاع را ۲۰٪ قرار دهید. اگر بخش جداگانه‌ای هم باید دیده شود، ماسک دیگری اضافه کنید. از فهرست plate mask پنجرهٔ مورد نظر را انتخاب کنید. | لشريط يمتد على الخُمس السفلي اضبط X على ٠٪ وY على ٨٠٪ والعرض على ١٠٠٪ والارتفاع على ٢٠٪. أضف قناعاً ثانياً إذا احتجت إلى إظهار منطقة منفصلة واختر النافذة المطلوبة من قائمة plate mask.',
      'Check the result against a contrasting picture underneath. Tick <b>Revert</b> to cut a hole through the top source at the same coordinates. Toggle it back for the caption strip. To grant the operator this adjustment, enable <b>Allow mask editing in CG Control</b> before exporting. | تصویر را با یک زمینهٔ متفاوت زیر آن بررسی کنید. با <b>Revert</b> همان مستطیل از تصویر بالایی حذف می‌شود. برای نمایش خود نوار، تیک را بردارید. اگر اپراتور باید ماسک را تغییر دهد، پیش از خروجی <b>Allow mask editing in CG Control</b> را فعال کنید. | افحص النتيجة فوق صورة بلون مختلف. يجعل <b>Revert</b> منطقة المستطيل نفسها فتحة في المصدر العلوي. ألغِه لإظهار الشريط وحده. للسماح للمشغّل بالتحرير فعّل <b>Allow mask editing in CG Control</b> قبل التصدير.',
    ],
    [
      'Mask X / Y / Width / Height | All are percentages of this plate. X and Y place the top-left corner. Coordinates remain relative when the plate changes size. | هر چهار مقدار درصدی از اندازهٔ خود قاب‌اند. X و Y جای گوشهٔ بالا سمت چپ را مشخص می‌کنند. با تغییر اندازهٔ قاب، این نسبت‌ها حفظ می‌شوند. | القيم نسب مئوية من الإطار نفسه. تحدّد X وY موضع الزاوية العليا اليسرى. تبقى النسب مرتبطة بالإطار عند تغيير حجمه.',
      'Add / Edit / Remove | Up to eight rectangles may share one plate. Their combined area is visible. Revert makes that combined area transparent. Remove the last rectangle to restore the full plate. The same clipping applies to its fallback. | روی هر قاب تا هشت مستطیل می‌توان گذاشت. مجموع آن‌ها دیده می‌شود و با Revert همان مجموع شفاف می‌شود. با حذف آخرین ماسک، تمام قاب دیده می‌شود. تصویر جایگزین قاب هم با همین محدوده بریده می‌شود. | يقبل الإطار ثمانية مستطيلات كحد أقصى. يظهر مجموع مساحاتها ويجعله Revert شفافاً. تعيد إزالة آخر مستطيل عرض الإطار كاملاً. يخضع البديل عند فقد المصدر للقناع نفسه.',
      'Allow live plate overlap | For an upper plate crossing a lower one, enable overlaps in the composition. An operator who should move or resize masks also needs the separate mask-edit permission. | برای قرار دادن یک قاب روی قاب دیگر، اجازهٔ هم‌پوشانی را در کامپوزیشن فعال کنید. اپراتوری که باید ماسک را جابه‌جا کند یا اندازه‌اش را تغییر دهد به مجوز جداگانهٔ ویرایش ماسک نیاز دارد. | فعّل تداخل الإطارات في التركيب إذا أردت وضع إطار فوق آخر. يحتاج المشغّل أيضاً إلى إذن تحرير القناع إذا كان سيحرك نافذته أو يغيّر حجمها.',
    ],
    'If dragging moves the whole input, select the desired mask and activate Edit plate mask on Canvas. Check both the normal view and its fallback. A strip at the far edge can become very narrow when a preset scales down the full plate. | اگر با کشیدن، تمام ورودی جابه‌جا می‌شود، ماسک موردنظر را انتخاب و Edit plate mask on Canvas را روشن کنید. هم تصویر اصلی و هم تصویر جایگزین را بررسی کنید. وقتی پریست اندازهٔ قاب را کم می‌کند، نوار باریک لبه هم کوچک‌تر می‌شود. | إذا حرّك السحب المدخل كله، حدّد القناع وفعّل Edit plate mask on Canvas. عاين المصدر والبديل. قد يصبح الشريط الحافي ضيقاً عندما يصغّر التوزيع حجم الإطار كله.',
  );

  page(
    'preset-focus',
    'elements',
    'Preset transitions and focus shortcuts | انتقال بین پریست‌ها و میان‌برهای فوکوس | الانتقال بين التوزيعات واختصارات التركيز',
    'A multi-plate preset can have one effect for entering the preset and a different effect for selecting a guest full-screen. Configure both before exporting a layout to the operator. | برای ورود به یک پریست چندقاب و برای تمام‌صفحه کردن مهمان می‌توانید دو افکت متفاوت تعریف کنید. هردو را پیش از خروجی گرفتن برای اپراتور بررسی کنید. | يمكن لتوزيع متعدد الإطارات استخدام تأثير عند دخوله وتأثير آخر عند عرض ضيف بملء الشاشة. اضبط الحالتين قبل تصدير القالب للمشغّل.',
    [
      'Open the relevant preset and clear the element selection to show its composition settings. In <b>Preset effect</b> choose Ease in/out, enable Fade if needed and set Duration to 400 ms. Arrange one common plate in a new position and add a guest in only the second preset. | پریست را باز و انتخاب عناصر را لغو کنید تا تنظیمات کامپوزیشن آن دیده شود. در <b>Preset effect</b> گزینهٔ Ease in/out را بزنید، در صورت نیاز Fade را فعال کنید و مدت را ۴۰۰ میلی‌ثانیه بدهید. جای یک قاب مشترک را در پریست دوم عوض کنید و یک مهمان را فقط در همان پریست اضافه کنید. | افتح التوزيع وألغِ تحديد العناصر لإظهار خصائص تركيبه. في <b>Preset effect</b> اختر Ease in/out وفعّل Fade عند الحاجة واضبط ٤٠٠ ملّي ثانية. غيّر موضع إطار مشترك في التوزيع الثاني وأضف ضيفاً فيه وحده.',
      'Set Arriving plates to From bottom and Departing plates to Slide up. In the focus settings choose the corresponding solo preset for the guest, or Create solo preset… when it is offered. | برای Arriving plates گزینهٔ From bottom و برای Departing plates گزینهٔ Slide up را بزنید. در تنظیمات فوکوس، پریست تک‌قاب همان مهمان را انتخاب کنید یا در صورت وجود گزینهٔ Create solo preset… آن را بسازید. | اضبط Arriving plates على From bottom وDeparting plates على Slide up. في إعدادات التركيز اختر توزيع الضيف المنفرد أو أنشئه بـ Create solo preset… عند إتاحة الخيار.',
      'Set Focus and Return motion and its duration. Use Switch focused plate to choose the effect when switching directly between two guests. In CG Control rehearse the destination preset, guest 1, guest 2 and Return. | حرکت و زمان Focus and Return را تعیین کنید. در Switch focused plate افکت رفتن مستقیم از یک مهمان به دیگری را مشخص کنید. در CG Control به‌ترتیب پریست مقصد، مهمان اول، مهمان دوم و Return را در پیش‌نمایش امتحان کنید. | اضبط حركة Focus and Return ومدتها. يحدّد Switch focused plate الانتقال المباشر بين ضيفين. جرّب التوزيع ثم الضيف الأول والثاني ثم Return في معاينة CG Control.',
    ],
    [
      'Use console setting / Cut | The first leaves the preset motion to the console. An authored Cut changes the picture immediately. Linear uses even motion. The Ease variants accelerate or slow it. Bounce and Elastic give a more pronounced finish. | مورد اول حرکت پریست را به تنظیم کنسول می‌سپارد. Cut تصویر را آنی عوض می‌کند. Linear سرعت یکنواخت دارد. گزینه‌های Ease حرکت را نرم شروع یا تمام می‌کنند و Bounce و Elastic پایان جهشی یا فنری دارند. | يترك الخيار الأول الحركة لإعدادات وحدة التحكم. يغيّر Cut الصورة فوراً، وLinear بسرعة ثابتة. تُبطئ خيارات Ease بداية الحركة أو نهايتها، وتضيف Bounce وElastic ارتداداً أو حركة نابضية.',
      'Arriving / Departing | Changes how plates unique to either preset appear or leave. A common plate can travel to its new position. Fade and directional motion can be combined for a transition. | نحوهٔ ورود و خروج قاب‌هایی را تعیین می‌کند که فقط در یکی از پریست‌ها هستند. قاب مشترک می‌تواند به جای جدیدش برود. می‌توانید محو شدن و حرکت جهت‌دار را با هم تنظیم کنید. | تضبط كيفية دخول الإطارات الموجودة في التوزيع الجديد وحده أو خروج الإطارات القديمة. يمكن للإطار المشترك الانتقال إلى مكانه الجديد. يمكن الجمع بين التلاشي والحركة الاتجاهية.',
      'Focus / Switch focused plate | Off hides that plate’s focus shortcut. Return restores its preset. Cut, Fade, Push and Slide over are available for switching between solos. Push and Slide over also offer a direction. | با Off میان‌بر فوکوس آن قاب پنهان می‌شود. Return پریست را برمی‌گرداند. برای سوییچ بین دو فوکوس می‌توانید Cut، Fade، Push یا Slide over انتخاب کنید. دو گزینهٔ آخر تعیین جهت هم دارند. | يخفي Off اختصار تركيز ذلك الإطار ويعيد Return التوزيع الأصلي. يتاح Cut وFade وPush وSlide over للانتقال بين عرضين منفردين، مع اختيار الاتجاه للحالتين الأخيرتين.',
    ],
    'If a guest has no shortcut, check that the focus target is a solo preset containing that specific plate. Compare switching between two solos with returning to the multi-plate preset to verify both effects. | اگر میان‌بر مهمان دیده نمی‌شود، مطمئن شوید مقصد فوکوس یک پریست تک‌قاب برای همان قاب است. جابه‌جایی بین دو فوکوس را جدا از بازگشت به پریست چندقاب آزمایش کنید تا هر دو افکت دیده شوند. | إذا غاب اختصار الضيف فتحقّق من أن الهدف توزيع منفرد يحتوي ذلك الإطار تحديداً. قارن الانتقال بين ضيفين بالعودة إلى التوزيع المتعدد للتحقق من التأثيرين.',
  );

  page(
    'import-media',
    'workspace',
    'Workshop · bring in a picture, typeface and video | تمرین وارد کردن تصویر، قلم و ویدئو | تطبيق عملي · استيراد صورة وخط وفيديو',
    'Use a station logo with a transparent background, the station typeface and a short channel ident. Place all three in one composition and compare the result against a dark and a light background. | یک لوگوی شفاف، قلم شبکه و یک ویدئوی کوتاه معرفی شبکه انتخاب کنید. هر سه را در یک کامپوزیشن قرار دهید و نتیجه را روی زمینهٔ تیره و روشن مقایسه کنید. | جهّز شعار القناة بخلفية شفافة وملف خط ومقطعاً قصيراً من هويتها. اجمعها في تركيب واحد وافحص النتيجة فوق خلفية داكنة ثم فاتحة.',
    [
      'Open a composition, choose <b>Project Assets → + → Image…</b> and pick the logo. Find its thumbnail in Project Assets. Drag it to the desired canvas position. Select the new image row, set its width and height and use contain to keep the whole mark visible. | یک کامپوزیشن باز کنید، از <b>Project Assets → + → Image…</b> فایل لوگو را انتخاب کنید و تصویر کوچک آن را از پنل روی بوم بکشید. ردیف جدید تصویر را انتخاب کنید، عرض و ارتفاع را تنظیم کنید و با contain کل لوگو را در کادر جا دهید. | افتح تركيباً واختر الشعار من <b>Project Assets → + → Image…</b>. اسحب مصغّره من اللوحة إلى موضعه المطلوب. حدّد صف الصورة الجديد واضبط العرض والارتفاع واختر contain لإظهار الشعار كاملاً.',
      'Choose <b>Project Assets → + → Font…</b> and open the font file. Draw a Text element, type a station name and select the text layer. Open <b>Font family → Project fonts</b> in Text settings and choose the imported face. Open More text options to set Font weight and Normal or Italic. | فایل قلم را از <b>Project Assets → + → Font…</b> وارد کنید. یک عنصر Text بسازید، نام شبکه را بنویسید و همان لایه را انتخاب کنید. در بخش Text، <b>Font family → Project fonts</b> را باز و قلم واردشده را انتخاب کنید. در More text options وزن قلم و حالت معمولی یا ایتالیک را تنظیم کنید. | استورد ملف الخط من <b>Project Assets → + → Font…</b>. أنشئ عنصر Text واكتب اسم القناة وحدّد طبقة النص. افتح <b>Font family → Project fonts</b> ضمن خصائص النص واختر الخط المستورد. افتح More text options لضبط سماكة الخط واختيار العادي أو المائل.',
      'Choose <b>Project Assets → + → Video…</b>. Open the video file, inspect the source picture, crop and transparency, then press <b>Convert &amp; import</b>. Inspect the result and press <b>Place element</b>. The new clip is centred and fitted to the composition. Drag its tile from Project Assets to add another instance later. | فایل ویدئو را از <b>Project Assets → + → Video…</b> باز کنید. تصویر منبع، برش و شفافیت را بررسی کنید و <b>Convert &amp; import</b> را بزنید. نتیجه را ببینید و <b>Place element</b> را بزنید. کلیپ در مرکز کامپوزیشن و متناسب با اندازهٔ آن قرار می‌گیرد. بعداً با کشیدن همان فایل از پنل روی بوم می‌توانید نمونهٔ دیگری اضافه کنید. | افتح الملف من <b>Project Assets → + → Video…</b>. افحص صورة المصدر والاقتصاص والشفافية، ثم اضغط <b>Convert &amp; import</b>. عاين النتيجة واضغط <b>Place element</b>. يتمركز المقطع ويلائم مساحة التركيب. لإضافة نسخة أخرى اسحب مصغّر الفيديو من Project Assets.',
      'Move the clip below the logo and title in the layer order. Play the composition Preview, then close and reopen the saved project. Check the same letters, logo edges and moving picture with the packaged assets. | در ترتیب لایه‌ها ویدئو را پایین لوگو و عنوان قرار دهید. Preview را پخش کنید. پروژه را ذخیره کنید، ببندید و دوباره باز کنید. شکل حروف، لبه‌های لوگو و حرکت ویدئو را با فایل‌های همراه پروژه بررسی کنید. | ضع المقطع تحت الشعار والعنوان في ترتيب الطبقات. شغّل Preview ثم احفظ المشروع وأعد فتحه. افحص شكل الحروف وحواف الشعار وحركة الفيديو بعد الفتح.',
    ],
    [
      'Font family / Shared Library fonts | Text, Ticker, Clock and Sequence use the font picker. A reusable station font imported into Shared Library appears under Shared Library fonts in the picker. Apply the particular family to each element that needs it. | متن، نوار متحرک، ساعت و Sequence فهرست انتخاب قلم دارند. قلم شبکه که در Shared Library وارد شده، زیر Shared Library fonts دیده می‌شود. برای هر عنصر مورد نیاز همان قلم را انتخاب کنید. | تستخدم عناصر النص والشريط والساعة وSequence قائمة الخطوط. يظهر خط القناة المُضاف إلى المكتبة المشتركة ضمن Shared Library fonts. اختر العائلة لكل عنصر يحتاج إليها.',
      'Picture shape / Standard file colors | For non-square pixels, From file honours the source display shape. Try Pixel dimensions when the file’s setting stretches a circle. Match VLC 3 colors is a special interpretation offered for supported older QuickTime Animation ARGB clips. | برای پیکسل غیرمربعی، From file نسبت نمایش ثبت‌شده را اعمال می‌کند. اگر تنظیم فایل دایره را کشیده نشان می‌دهد، Pixel dimensions را مقایسه کنید. Match VLC 3 colors فقط برای تفسیر رنگ بعضی کلیپ‌های قدیمی QuickTime Animation با ARGB در دسترس است. | للبكسلات غير المربعة يعتمد From file نسبة العرض المسجلة. قارن Pixel dimensions إذا شوّهت بيانات الملف شكل دائرة. يتاح Match VLC 3 colors لتفسير ألوان ملفات QuickTime Animation القديمة المدعومة ذات ARGB.',
      'Premultiplied alpha / Alpha bleed | If a legacy black-matted source shows dark fringes on soft edges, compare Premultiplied alpha. Alpha bleed extends colour into fully transparent nearby pixels to reduce compression halos. Inspect the converted edges before placing the clip. | اگر لبه‌های نرم منبعی قدیمی که روی زمینهٔ سیاه ساخته شده هالهٔ سیاه دارد، نتیجهٔ Premultiplied alpha را مقایسه کنید. Alpha bleed رنگ لبه را به پیکسل‌های کاملاً شفاف کنارش می‌گستراند تا هالهٔ فشرده‌سازی کمتر شود. پیش از قرار دادن کلیپ لبه‌های خروجی تبدیل را ببینید. | إذا ظهرت حواف سوداء في مصدر قديم جُهّز على خلفية سوداء، جرّب Premultiplied alpha. يمدّ Alpha bleed لون الحافة إلى البكسلات الشفافة المجاورة للتخفيف من هالات الضغط. افحص الحواف المحوّلة قبل وضع المقطع.',
      'Supported video formats / Convert again | For transparent video, use QuickTime Animation (QTRLE) in MOV or uncompressed BGRA in AVI. For opaque video use H.264 in MP4/MOV or VP8/VP9 in WebM. Open the info beside Video for the full list of picker extensions and recommended codec combinations. For numbered pictures, use Image sequence…. If you alter settings after conversion, Convert again refreshes the result eligible for placement. Import sound separately through Audio…. | برای ویدئوی شفاف از MOV با کدک QuickTime Animation (QTRLE) یا AVI با BGRA فشرده‌نشده استفاده کنید. برای ویدئوی بدون شفافیت، MP4/MOV با H.264 یا WebM با VP8/VP9 مناسب است. راهنمای کنار Video فهرست کامل پسوندهای قابل انتخاب و ترکیب‌های پیشنهادی کدک را نشان می‌دهد. عکس‌های شماره‌دار را از Image sequence… وارد کنید. بعد از تغییر تنظیمات تبدیل، Convert again را بزنید تا نتیجهٔ جدید قابل استفاده باشد. صدا را جداگانه از Audio… وارد کنید. | للفيديو الشفاف، استخدم MOV بترميز QuickTime Animation‏ (QTRLE) أو AVI بترميز BGRA غير المضغوط. للفيديو المعتم استخدم H.264 داخل MP4/MOV أو VP8/VP9 داخل WebM. افتح المعلومات بجوار Video للاطّلاع على قائمة امتدادات الملفات الكاملة وتركيبات الترميز الموصى بها. للصور المرقّمة استخدم Image sequence…. إذا غيّرت الإعدادات بعد التحويل، حدّث النتيجة عبر Convert again. استورد الصوت منفصلاً من Audio….',
    ],
    'If the video covers the logo, move its row behind the image. If the title keeps its former face, select its Text element and check the value actually chosen under Font family. A font thumbnail alone does not assign it to existing text. | اگر ویدئو لوگو را می‌پوشاند، ردیف آن را پشت تصویر قرار دهید. اگر قلم عنوان عوض نشد، خود عنصر Text را انتخاب و مقدار Font family را بررسی کنید. وارد کردن فایل قلم به‌تنهایی قلم متن‌های موجود را عوض نمی‌کند. | إذا حجب الفيديو الشعار انقل صفّه خلف الصورة. إذا احتفظ العنوان بخطّه السابق، حدّد عنصر Text نفسه وتحقّق من Font family. استيراد الخط وحده لا يعيّنه للنصوص الموجودة.',
  );

  page(
    'context-actions',
    'workspace',
    'Right-click actions by item | گزینه‌های راست‌کلیک برحسب مورد انتخابی | أوامر النقر الأيمن بحسب العنصر',
    'The same right-click opens different commands on a composition, a layer, a picture asset and a path point. Use a practice project to see the effect of each command. | راست‌کلیک روی کامپوزیشن، ردیف لایه، فایل تصویر و نقطهٔ مسیر فرمان‌های متفاوتی نشان می‌دهد. برای دیدن اثر هر فرمان روی یک پروژهٔ تمرینی کار کنید. | تختلف أوامر النقر الأيمن بين التركيب وصف الطبقة والأصل ونقطة المسار. جرّبها في نسخة تدريبية من المشروع.',
    [
      'Open the parent composition. Right-click a normal child under Compositions. <b>Add to composition</b> inserts an instance in the parent. <b>Make a Preset</b> appears where the project supports creating one. For an existing preset, use <b>Show Preset on composition</b> to see it in context. | کامپوزیشن مادر را باز کنید و در Compositions روی فرزند راست‌کلیک کنید. <b>Add to composition</b> نمونه‌ای از فرزند را در مادر می‌گذارد. وقتی شرایط ساخت پریست فراهم باشد <b>Make a Preset</b> دیده می‌شود. برای دیدن پریست موجود روی کامپوزیشن، <b>Show Preset on composition</b> را بزنید. | افتح التركيب الأم وانقر بالزر الأيمن على فرعي عادي في Compositions. يدرج <b>Add to composition</b> نسخة داخل الأم. يظهر <b>Make a Preset</b> عند إتاحة إنشاء توزيع. لمعاينة توزيع موجود في سياقه اختر <b>Show Preset on composition</b>.',
      'Create a short path and enter point editing by double-clicking it with Select. Right-click a segment and choose <b>Add curve point</b>. Drag a handle to change its bend. Right-click that anchor and choose <b>Delete point</b> to remove it. | یک مسیر کوتاه بسازید. با Select روی آن دوبارکلیک کنید تا ویرایش نقطه‌ها فعال شود. روی بخشی از مسیر راست‌کلیک و <b>Add curve point</b> را انتخاب کنید. با کشیدن دستگیره انحنا را عوض کنید. برای حذف همان نقطه روی آن راست‌کلیک و <b>Delete point</b> را بزنید. | ارسم مساراً قصيراً وانقر عليه مرتين بأداة Select لتحرير نقاطه. انقر بالزر الأيمن على مقطع واختر <b>Add curve point</b>، ثم اسحب المقبض لتغيير الانحناء. انقر على النقطة نفسها بالزر الأيمن واختر <b>Delete point</b> لإزالتها.',
    ],
    [
      'Layer name → Fit workspace / Color | Fit workspace adjusts the selected element’s span on the timeline. Color assigns a row label that helps find related layers. Duplicate produces editable copies. | Fit workspace بازهٔ زمانی عنصر انتخابی را با محدودهٔ کار هماهنگ می‌کند. Color به ردیف رنگ نشانه می‌دهد تا لایه‌های مرتبط را پیدا کنید. Duplicate کپی قابل ویرایش می‌سازد. | يضبط Fit workspace امتداد العنصر زمنياً وفق مجال العمل. يلوّن Color وسم الصف للتعرف على الطبقات المرتبطة، ويُنشئ Duplicate نسخاً قابلة للتحرير.',
      'Composition → Delete Preset / Delete | Delete Preset removes that preset, its instance and its composition. Delete on a normal composition acts on that composition. Duplicate a separate revision before experimenting with deletion. | Delete Preset همان پریست، نمونهٔ آن و کامپوزیشن مربوط را حذف می‌کند. Delete روی کامپوزیشن عادی برای حذف خود آن است. برای آزمایش حذف، ابتدا نسخه‌ای جداگانه بگیرید. | يزيل Delete Preset التوزيع ونسخته وتركيبه. يعمل Delete على التركيب العادي المحدّد. احتفظ بنسخة مستقلة قبل تجربة الحذف.',
      'Project Assets / Shared Library | The project asset menu offers Delete asset and reports affected uses. In Shared Library, Remove from library applies to the reusable entry on this machine. | منوی فایل پروژه Delete asset دارد و کاربردهای تحت تأثیر را نشان می‌دهد. Remove from library در کتابخانهٔ مشترک روی فایل قابل استفادهٔ مجدد در همین سیستم عمل می‌کند. | في أصول المشروع يعرض Delete asset الاستخدامات المتأثرة. أما Remove from library فيتعامل مع الأصل المشترك القابل لإعادة الاستخدام على هذا الجهاز.',
      'Path segment / Anchor | Add point inserts a corner. Add curve point inserts a smooth point with tangent handles aligned to the segment. Delete point is available by right-clicking an anchor in point-edit mode. | Add point یک نقطهٔ گوشه‌دار و Add curve point یک نقطهٔ نرم با دستگیره‌های هم‌جهت با مسیر می‌افزاید. Delete point با راست‌کلیک روی خود نقطه در حالت ویرایش آن دردسترس است. | يدرج Add point نقطة زاوية، ويُدرج Add curve point نقطة ناعمة بمقابض مماسّة للمقطع. يظهر Delete point بالنقر الأيمن على نقطة في وضع تحرير النقاط.',
    ],
    'If a command seems absent, check which surface received the click. The project asset list manages files, the timeline operates on element rows or keyframes, and selecting the actual path segment is necessary to insert a point. | اگر فرمان موردنظر دیده نمی‌شود، ببینید روی چه بخشی کلیک کرده‌اید. فهرست فایل‌های پروژه فایل‌ها را مدیریت می‌کند، تایم‌لاین با عناصر و کی‌فریم‌ها کار می‌کند و برای افزودن نقطه باید روی خود قطعهٔ مسیر کلیک کنید. | إذا غاب أمر فتأكد أين نقرت. تتعامل قائمة الأصول مع الملفات والمخطط الزمني مع صفوف العناصر والإطارات المفتاحية. لإدراج نقطة يجب النقر على مقطع المسار نفسه.',
  );

  page(
    'find-issues',
    'publish',
    'Finding and correcting a preflight issue | پیدا کردن و رفع اشکال پیش از خروجی | العثور على مشكلات ما قبل التصدير وإصلاحها',
    'An export error can originate in a small part of a graphic, such as the image between two news headlines. Use Issues to locate that element and verify the repair on the output you intend to publish. | گاهی علت خطای خروجی بخشی کوچک از طرح است، مثلاً تصویری که بین دو خبر نمایش می‌دهید. از Issues برای پیدا کردن عنصر و بررسی دوبارهٔ آن در همان خروجی استفاده کنید. | قد يكون سبب رفض التصدير جزءاً صغيراً مثل صورة تفصل بين خبرين. استعمل Issues للوصول إلى العنصر وافحص الإصلاح في الخرج المقصود.',
    [
      'Open <b>Issues</b> and read the complete issue, its severity and the field identifier when present. Click <b>Go to element</b> on the row if it has a target. Inspect the selected layer and its properties. | <b>Issues</b> را باز کنید و متن کامل مورد، شدت آن و شناسهٔ فیلد را در صورت وجود بخوانید. اگر ردیف مقصد مشخصی دارد، <b>Go to element</b> را بزنید و ویژگی‌های لایهٔ انتخاب‌شده را بررسی کنید. | افتح <b>Issues</b> واقرأ الرسالة ودرجتها ومعرّف الحقل إن وُجد. اضغط <b>Go to element</b> في الصف ذي العنصر المستهدف وافحص خصائص الطبقة المحدّدة.',
      'For a missing picture separator in a Crawl, inspect Separator on that Crawl. Replace the missing image with a valid project or library picture, or choose a text separator if that is what should appear. Check Issues again after the edit. | اگر خطا مربوط به تصویر جداکنندهٔ خبرهاست، Separator همان Crawl را بررسی کنید. تصویر گم‌شده را با تصویر موجود پروژه یا کتابخانه جایگزین کنید یا اگر جداکننده باید متن باشد، متن انتخاب کنید. پس از ویرایش Issues را دوباره ببینید. | إذا كانت صورة الفاصل في Crawl مفقودة، افحص Separator في الشريط نفسه. حدّد صورة موجودة في المشروع أو المكتبة، أو اختر فاصلاً نصياً إذا كان هو التصميم المقصود. راجع Issues مجدداً بعد التعديل.',
      'Open the chosen composition in Preview and play far enough to see the separator. If the notice is about a crawl font, compare the face chosen under Font family with the project’s available fonts before exporting. | پیش‌نمایش کامپوزیشن را تا جایی پخش کنید که جداکننده دیده شود. اگر پیام دربارهٔ قلم نوار متحرک است، پیش از خروجی، Font family انتخابی را با قلم‌های موجود پروژه مقایسه کنید. | شغّل Preview إلى أن تشاهد الفاصل. إذا ورد تنبيه عن خط الشريط فتحقّق من Font family والخطوط المتاحة للمشروع قبل التصدير.',
    ],
    [
      'Error / Warning / Info | An error identifies a blocking problem. Review warnings for changes that could affect the appearance on the playout machine. The issue list updates as the project changes. | Error مشکلی را مشخص می‌کند که مانع خروجی است. Warning را برای مواردی که می‌توانند ظاهر طرح را روی ایستگاه عوض کنند بررسی کنید. فهرست هم‌زمان با تغییر پروژه به‌روز می‌شود. | تحدّد Error مشكلة تمنع التصدير. راجع Warning بحثاً عن اختلاف قد يؤثّر في المظهر على محطة البث. تتحدّث القائمة مع تغيّر المشروع.',
      'Field / Go to element | A field ID identifies the data used by the template. The locate action selects the element named by the issue. Some project-wide issues have no single element to select. | شناسهٔ فیلد دادهٔ مورد استفادهٔ قالب را مشخص می‌کند. با دکمهٔ مکان‌یابی، عنصری که خطا درباره‌اش است انتخاب می‌شود. بعضی موارد کلی پروژه به عنصر واحدی مربوط نیستند. | يعرّف معرّف الحقل بيانات القالب. يحدّد زر الانتقال العنصر الذي تشير إليه الرسالة. وقد تتعلّق بعض المشكلات بالمشروع كله.',
      'Missing asset / Font | Check the exact asset used by the layer, the separator or the image rule. If a design depends on a particular typeface, import and select its project font so the package can carry it. | فایل انتخابی خود لایه، جداکننده یا قاعدهٔ تصویر را بررسی کنید. اگر طرح به قلم خاصی وابسته است، فایل قلم را وارد پروژه و همان قلم را انتخاب کنید تا بسته بتواند آن را همراه ببرد. | راجع الأصل المشار إليه داخل الطبقة أو الفاصل أو قاعدة الصورة. وإذا تطلّب التصميم خطاً بعينه فاستورد ملفه واختره من خطوط المشروع لكي تتضمّنه الحزمة.',
    ],
    'After the blocking issue clears, export the corrected composition and open that package in CG Control Preview. Check the feature that caused the issue, including a full headline boundary for a separator. | پس از رفع خطای مسدودکننده، از کامپوزیشن اصلاح‌شده خروجی بگیرید و همان بسته را در پیش‌نمایش CG Control باز کنید. ویژگی مسئله‌دار را بررسی کنید. برای دیدن جداکننده صبر کنید تا یک خبر کامل رد شود. | بعد زوال الخطأ المانع، صدّر التركيب المصحّح وافتح الحزمة في معاينة CG Control. اختبر الموضع المعني، وانتظر نهاية خبر كامل لمعاينة الفاصل.',
  );
})();
