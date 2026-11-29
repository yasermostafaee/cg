// Each small station mark depicts the image authored as the Crawl separator.
const crawlFileMark =
  '<svg aria-hidden="true" width="20" height="16" viewBox="0 0 20 16"><rect width="20" height="16" rx="3" fill="#135872"/><circle cx="10" cy="8" r="5" fill="#eaf9ff"/><path fill="#135872" d="M9 5v6l4-3z"/></svg>';
chapter(
  'crawl-file-delimiters',
  'playout',
  [
    'Lab · Split a news file and check the Crawl separator',
    'تمرین جدا کردن خبرهای فایل و بررسی نشان بین خبرهای زیرنویس',
    'تمرين عملي · تقسيم ملف الأخبار وفحص الفاصل في الشريط المتحرّك',
  ],
  [
    `<p>Prepare three headlines for one news Crawl. Use a template whose headline list is connected to the Crawl and permits a file source. For the logo example, open a template whose designer selected an image as its Crawl separator.</p>
<h3>From the saved copy to the picture</h3>
<figure><figcaption>Source text in the newsroom file</figcaption><pre dir="ltr">Road reopened|Ferry at 16:00|Weather update</pre></figure>
<figure><figcaption>Three items in the Inspector, in source order</figcaption><ol><li>Road reopened</li><li>Ferry at 16:00</li><li>Weather update</li></ol></figure>
<figure><figcaption>Example of the strip when Designer supplies a station mark between items</figcaption><p>Road reopened ${crawlFileMark} Ferry at 16:00 ${crawlFileMark} Weather update</p></figure>
<p>The pipe is consumed when the text is split. The Crawl renderer draws the station mark between successive items. A text separator such as a bullet can occupy the same place when that is how the template was authored.</p>
<h3>Read, check and update the row</h3>
<ol><li>Save the sample line as a UTF-8 text file. Load the Crawl template onto a test layer. In Inspector → Fields, locate the headlines list and choose <b>From file…</b>. For a locked source, edit the file at the shared path displayed for the field.</li>
<li>Open <b>View content…</b>. Compare <b>File content</b> with <b>Parsed fields</b>. If the format is editable choose <b>Text / delimiter</b>, turn on <b>Split file</b>, and select <b>pipe</b>. You should see three items. If the field shows a locked delimiter, use that delimiter in the file. A file with a headline per line can use the station’s <b>new line</b> delimiter.</li>
<li>Choose <b>Done</b>. Click <b>Reload</b> beside the filename to read and stage the current list. Enable <b>ON PVW</b> and play the preview. Watch a boundary between successive headlines. Confirm the mark, gap and text direction match the designed strip.</li>
<li>In the same file change 16:00 to 17:00 and save. <b>Reload preview</b> inside View content refreshes the file inspection. Return to the Inspector and click the field’s <b>Reload</b> to stage the new time. Inspect PVW, then choose <b>Update</b> on a ready row or <b>Update on air</b> for an already playing test row. Check PGM when that item reaches the visible strip.</li></ol>
<h3>Identify which setting needs attention</h3>
<table><thead><tr><th scope="col">Observation</th><th scope="col">What to check</th></tr></thead><tbody>
<tr><th scope="row">The pipe appears in the picture and Parsed fields shows one item.</th><td>Whole-file mode retains the original text. Check Split file, and verify the chosen character exists in the file. Split mode trims spaces around entries and omits empty ones.</td></tr>
<tr><th scope="row">Three items are correct but the mark or spacing is wrong.</th><td>Review the Crawl separator asset or text and its spacing in Designer. The station delimiter changes how the file is read. Changes to these design properties require an updated template.</td></tr>
<tr><th scope="row">A headline contains commas or a separator character of its own.</th><td>Pick a delimiter that does not occur in headlines, such as a newline or a custom multi-character token. Under Settings → Text file delimiters an administrator can add a named token. The notation <bdi dir="ltr">\\n</bdi> means newline and <bdi dir="ltr">\\t</bdi> means tab. Other tokens match literally.</td></tr>
</tbody></table>`,
    `<p>سه خبر را برای یک زیرنویس متحرک آماده کنید. قالبی لازم است که فهرست خبرهایش به Crawl وصل باشد و اجازهٔ خواندن فایل بدهد. برای دیدن لوگو بین خبرها، قالبی را بردارید که طراح از قبل تصویر جداکننده‌اش را انتخاب کرده است.</p>
<h3>از متن فایل تا تصویر زیرنویس</h3>
<figure><figcaption>متنی که در فایل اخبار ذخیره می‌کنید</figcaption><pre dir="rtl">جاده باز شد|حرکت کشتی ساعت ۱۶|پیش‌بینی هوا</pre></figure>
<figure><figcaption>سه آیتم در پنل ویژگی‌ها، به ترتیب فایل</figcaption><ol><li>جاده باز شد</li><li>حرکت کشتی ساعت ۱۶</li><li>پیش‌بینی هوا</li></ol></figure>
<figure><figcaption>نمونهٔ نمای زیرنویس با نشان تصویری انتخاب‌شده در Designer بین خبرها</figcaption><p>جاده باز شد ${crawlFileMark} حرکت کشتی ساعت ۱۶ ${crawlFileMark} پیش‌بینی هوا</p></figure>
<p>هنگام جدا کردن خبرها، علامت خط عمودی از متن خوانده می‌شود و در آیتم‌ها باقی نمی‌ماند. موقع نمایش، خود Crawl نشان تصویری را بین دو خبر می‌گذارد. اگر طراح یک جداکنندهٔ متنی مثل نقطهٔ توپر انتخاب کرده باشد، همان علامت در این محل دیده می‌شود.</p>
<h3>فایل را بخوانید و تغییر را روی ردیف اعمال کنید</h3>
<ol><li>سطر نمونه را با کدگذاری UTF-8 در یک فایل متنی ذخیره کنید. قالب زیرنویس را روی لایهٔ تست بارگذاری کنید. در پنل ویژگی‌ها ← فیلدها، زیر فهرست تیترها «از فایل…» را بزنید. اگر منبع در قالب قفل شده، فایلِ مسیر اشتراکی نمایش‌داده‌شده را ویرایش کنید.</li>
<li>«مشاهدهٔ محتوا…» را باز کنید. «محتوای فایل» را با «فیلدهای خوانده‌شده» مقایسه کنید. اگر قالب اجازه می‌دهد، فرمت «متن / جداکننده» را انتخاب کنید، «تقسیم فایل» را روشن کنید و خط عمودی <bdi dir="ltr">|</bdi> را برگزینید. باید سه آیتم ببینید. اگر جداکننده قفل است، همان نشانهٔ مشخص‌شده را در فایل به کار ببرید. برای خبرهای جداشده در سطرهای مستقل می‌توانید «خط جدید» را انتخاب کنید.</li>
<li>پنجره را با «انجام شد» ببندید. کنار نام فایل «بارگذاری دوباره» را بزنید تا فهرست فعلی در ردیف آمادهٔ اعمال شود. «نمایش در PVW» را روشن کنید و پیش‌نمایش را پخش کنید. گذر از یک خبر به خبر بعدی را نگاه کنید و نشان بین خبرها، فاصله و جهت حرکت را بسنجید.</li>
<li>در همان فایل ساعت کشتی را از ۱۶ به ۱۷ تغییر دهید و ذخیره کنید. «تازه‌سازی پیش‌نمایش» در پنجرهٔ مشاهدهٔ محتوا، نمونهٔ خوانده‌شده را تازه می‌کند. به پنل ویژگی‌ها برگردید و «بارگذاری دوباره» کنار فایل را بزنید تا ساعت جدید آمادهٔ اعمال شود. آن را در PVW ببینید. برای ردیف آماده «به‌روزرسانی» و برای ردیفی که روی کانال تست در حال پخش است «به‌روزرسانی روی آنتن» را بزنید. وقتی خبر کشتی به بخش قابل‌دیدن نوار رسید، PGM را بررسی کنید.</li></ol>
<h3>اگر نتیجه متفاوت بود</h3>
<table><thead><tr><th scope="col">آنچه می‌بینید</th><th scope="col">مورد بررسی</th></tr></thead><tbody>
<tr><th scope="row">خط عمودی روی تصویر مانده و فقط یک آیتم خوانده شده است.</th><td>حالت «تمام فایل» متن را همان‌طور که هست نگه می‌دارد. «تقسیم فایل» و وجود جداکنندهٔ انتخابی را در متن کنترل کنید. در حالت تقسیم، فاصله‌های ابتدا و انتهای هر آیتم و آیتم‌های خالی کنار گذاشته می‌شوند.</td></tr>
<tr><th scope="row">سه آیتم درست‌اند ولی نشان یا فاصلهٔ بین خبرها اشتباه است.</th><td>فایل تصویر یا متن جداکننده و فاصلهٔ آیتم‌ها را در Designer ببینید. جداکنندهٔ ایستگاه شیوهٔ خواندن فایل را تعیین می‌کند. برای تغییر ظاهر زیرنویس باید قالب به‌روزشده را بارگذاری کنید.</td></tr>
<tr><th scope="row">خود خبر هم ویرگول یا علامتی مشابه جداکننده دارد.</th><td>از نشانه‌ای استفاده کنید که در متن خبر نیست، مانند خط جدید یا ترکیبی از چند نویسه. مدیر ایستگاه می‌تواند در تنظیمات ← جداکننده‌های فایل متنی، جداکنندهٔ نام‌دار اضافه کند. <bdi dir="ltr">\\n</bdi> به معنی خط جدید و <bdi dir="ltr">\\t</bdi> به معنی تب است. بقیهٔ نشانه‌ها عیناً تطبیق داده می‌شوند.</td></tr>
</tbody></table>`,
    `<p>جهّز ثلاثة عناوين لشريط أخبار متحرّك. استخدم قالباً يربط قائمة العناوين بعنصر Crawl ويسمح بقراءة ملف. لرؤية شعار بين الأخبار، اختر قالباً حدّد مصممه صورة الفاصل فيه مسبقاً.</p>
<h3>من نص الملف إلى صورة الشريط</h3>
<figure><figcaption>النص المحفوظ في ملف الأخبار</figcaption><pre dir="rtl">إعادة فتح الطريق|انطلاق العبّارة الساعة ١٦|نشرة الطقس</pre></figure>
<figure><figcaption>ثلاثة بنود في لوحة الخصائص بترتيب الملف</figcaption><ol><li>إعادة فتح الطريق</li><li>انطلاق العبّارة الساعة ١٦</li><li>نشرة الطقس</li></ol></figure>
<figure><figcaption>مثال للشريط عندما يضع Designer شعار المحطة بين البنود</figcaption><p>إعادة فتح الطريق ${crawlFileMark} انطلاق العبّارة الساعة ١٦ ${crawlFileMark} نشرة الطقس</p></figure>
<p>تُستهلك العلامة العمودية أثناء تقسيم النص ويضع عنصر Crawl صورة الشعار بين كل بندين متتاليين. إذا اختار المصمم فاصلاً نصياً مثل النقطة الممتلئة يظهر الرمز الذي اختاره في الموضع نفسه.</p>
<h3>اقرأ الملف وراجع الشريط واعتمد التعديل</h3>
<ol><li>احفظ السطر النموذجي في ملف نصي بترميز UTF-8. حمّل قالب الشريط على طبقة اختبار. من الخصائص ← الحقول ابحث عن قائمة العناوين واضغط «من ملف…». إذا كان المصدر مقفلاً فعدّل الملف في مسار المشاركة الظاهر للحقل.</li>
<li>افتح «عرض المحتوى…». قارن «محتوى الملف» بقسم «الحقول المقروءة». إذا أمكن تعديل الصيغة فاختر «نص / فاصل»، وفعّل تقسيم الملف واختر الخط العمودي <bdi dir="ltr">|</bdi>. يجب أن ترى ثلاثة بنود. إذا عيّن المصمم فاصلاً مقفلاً فاستخدمه في الملف. للعناوين المكتوبة على أسطر منفصلة اختر فاصل السطر الجديد.</li>
<li>اضغط «تم» ثم «إعادة التحميل» بجوار اسم الملف لتهيئة القائمة الحالية في الصف. فعّل العرض على PVW وشغّل المعاينة. راقب انتقال الشريط من عنوان إلى التالي وتحقق من الشعار والمسافة واتجاه الحركة.</li>
<li>غيّر ساعة العبّارة من ١٦ إلى ١٧ في الملف نفسه واحفظه. «تحديث المعاينة» داخل عرض المحتوى يحدّث فحص الملف. ارجع إلى الخصائص واضغط إعادة تحميل الحقل لتهيئة الوقت الجديد. افحصه على PVW ثم اضغط «تحديث» للصف الجاهز أو «تحديث على البث» للصف الذي يبث على قناة اختبار. افحص PGM عند وصول خبر العبّارة إلى الجزء المرئي من الشريط.</li></ol>
<h3>كيف تحدّد الإعداد الذي يحتاج إلى تصحيح؟</h3>
<table><thead><tr><th scope="col">الملاحظة</th><th scope="col">ما ينبغي فحصه</th></tr></thead><tbody>
<tr><th scope="row">يظهر الخط العمودي في الصورة وتعرض الحقول بنداً واحداً.</th><td>يحافظ وضع «الملف كله» على النص الأصلي. افحص خيار تقسيم الملف وتطابق العلامة المختارة مع النص. عند التقسيم تُحذف المسافات من طرفي كل بند وتُستبعد البنود الفارغة.</td></tr>
<tr><th scope="row">البنود الثلاثة صحيحة لكن الشعار أو التباعد يحتاج إلى تعديل.</th><td>افحص صورة الفاصل أو نصه والتباعد بين البنود في Designer. يضبط فاصل المحطة طريقة قراءة الملف. تتطلب تغييرات الشكل تحميل القالب المحدّث.</td></tr>
<tr><th scope="row">يحتوي نص الخبر نفسه على فواصل أو على الرمز المختار.</th><td>اختر علامة لا ترد في الأخبار، مثل سطر جديد أو سلسلة مميزة من عدة محارف. يستطيع مدير المحطة إضافة علامة باسم من الإعدادات ← فواصل الملفات النصية. يرمز <bdi dir="ltr">\\n</bdi> إلى سطر جديد و<bdi dir="ltr">\\t</bdi> إلى علامة جدولة. تُطابَق سائر العلامات حرفياً.</td></tr>
</tbody></table>`,
  ],
);
