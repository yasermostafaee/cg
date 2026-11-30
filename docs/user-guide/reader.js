'use strict';
(() => {
  const product = document.body.dataset.product;
  const langs = ['en', 'fa', 'ar'];
  const groups = {
    start: ['Getting started', 'شروع کار', 'الخطوات الأولى'],
    workspace: ['Workspace', 'محیط کار', 'مساحة العمل'],
    elements: ['Elements and their properties', 'عناصر و ویژگی‌ها', 'العناصر وخصائصها'],
    data: ['Fields and data', 'فیلدها و داده‌ها', 'الحقول والبيانات'],
    animation: ['Animation and timing', 'انیمیشن و زمان‌بندی', 'الحركة والتوقيت'],
    publish: ['Preview and export', 'پیش‌نمایش و خروجی', 'المعاينة والتصدير'],
    playout: ['Preview and playout', 'پیش‌نمایش و پخش', 'المعاينة والبث'],
    plates: ['Multi-plate graphics', 'گرافیک چندقاب', 'الرسومات متعددة الإطارات'],
    station: ['Station setup', 'تنظیمات ایستگاه', 'إعداد المحطة'],
    workshops: ['Practical workshops', 'کارگاه‌های عملی', 'تمارين عملية'],
  };
  const labels = {
    title:
      product === 'designer'
        ? ['CG Designer user guide', 'راهنمای CG Designer', 'دليل CG Designer']
        : ['CG Control user guide', 'راهنمای CG Control', 'دليل استخدام CG Control'],
    chapters: ['Contents', 'فهرست فصل‌ها', 'الفهرس'],
    search: ['Search the guide', 'جست‌وجو در راهنما', 'البحث في الدليل'],
    noHits: ['No matching chapters.', 'فصلی با این عبارت پیدا نشد.', 'لم يُعثر على فصل مطابق.'],
    language: ['Guide language', 'زبان راهنما', 'لغة الدليل'],
    enlarge: ['Enlarge image', 'بزرگ‌نمایی تصویر', 'تكبير الصورة'],
    contents: ['On this page', 'در این فصل', 'في هذا الفصل'],
    related: ['Related chapters', 'فصل‌های مرتبط', 'فصول ذات صلة'],
    close: ['Close image', 'بستن تصویر', 'إغلاق الصورة'],
    previous: ['Previous chapter', 'فصل قبل', 'الفصل السابق'],
    next: ['Next chapter', 'فصل بعد', 'الفصل التالي'],
  };
  const oldLinks =
    product === 'designer'
      ? { variables: 'bindings', composition: 'compositions' }
      : {
          plates: 'preset-focus',
          audio: 'plate-audio',
          station: 'station-channel',
          monitors: 'programme-monitors',
        };
  const $ = (id) => document.getElementById(id);
  const search = $('find'),
    menu = $('topics'),
    directory = $('directory'),
    reader = $('reading'),
    lightbox = $('lightbox');
  const node = (name, value) => {
    const el = document.createElement(name);
    if (value !== undefined) el.textContent = value;
    return el;
  };
  const navToggle = node('button');
  navToggle.id = 'mobile-topics';
  navToggle.setAttribute('aria-controls', 'nav-content');
  const navContent = node('div');
  navContent.className = 'nav-content';
  navContent.id = 'nav-content';
  navContent.append($('search-label'), search, menu);
  directory.append(navToggle, navContent);
  let activeLanguage = 'fa',
    activeId = 'introduction',
    languageIndex = 1;
  const txt = (values) => values[languageIndex];
  function expandDirectory(open) {
    directory.classList.toggle('expanded', open);
    navToggle.setAttribute('aria-expanded', String(open));
  }
  navToggle.onclick = () => expandDirectory(!directory.classList.contains('expanded'));
  function route() {
    const [hashLang, ...parts] = location.hash.slice(1).split('~')[0].split('-');
    const lang = langs.includes(hashLang)
      ? hashLang
      : new URLSearchParams(location.search).get('lang');
    activeLanguage = langs.includes(lang) ? lang : 'fa';
    languageIndex = langs.indexOf(activeLanguage);
    const id = parts.join('-');
    activeId = manualChapters.has(id)
      ? id
      : manualChapters.has(oldLinks[id])
        ? oldLinks[id]
        : 'introduction';
  }
  const fold = (s) =>
    s
      .toLowerCase()
      .replaceAll('ي', 'ی')
      .replaceAll('ك', 'ک')
      .replace(/[\u064b-\u065f\u200c]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  const searchable = new Map();
  function searchText(item) {
    const key = activeLanguage + item.id;
    if (!searchable.has(key)) {
      const doc = document.createElement('template');
      doc.innerHTML = txt(item.bodies);
      searchable.set(
        key,
        fold(item.id + ' ' + item.titles.join(' ') + ' ' + doc.content.textContent),
      );
    }
    return searchable.get(key);
  }
  function href(id) {
    return '#' + activeLanguage + '-' + id;
  }
  const workshopIds = new Set([
    'video-crawl',
    'weather-graphic',
    'import-media',
    'repeater-file',
    'sequence-file',
    'multiplate-rehearsal',
    'refresh-file-data',
    'crawl-file-delimiters',
  ]);
  const firstChapters =
    product === 'designer'
      ? ['introduction', 'projects', 'workspace', 'start']
      : ['introduction', 'connect-sign-in', 'console-workspace', 'start'];
  function category(item) {
    if (firstChapters.includes(item.id)) return 'start';
    return workshopIds.has(item.id) ? 'workshops' : item.group;
  }
  function ordered() {
    return Object.keys(groups).flatMap((g) =>
      g === 'start'
        ? firstChapters.map((id) => manualChapters.get(id))
        : Array.from(manualChapters.values()).filter((c) => category(c) === g),
    );
  }
  function renderMenu() {
    const query = fold(search.value);
    const compactQuery = query.replaceAll(' ', '');
    const rows = ordered().filter((item) => {
      if (!query) return true;
      const content = searchText(item);
      return (
        content.includes(query) ||
        (/[\u0600-\u06ff]/u.test(query) && content.replaceAll(' ', '').includes(compactQuery))
      );
    });
    menu.replaceChildren();
    for (const [group, names] of Object.entries(groups)) {
      const children = rows.filter((c) => category(c) === group);
      if (!children.length) continue;
      const details = node('details');
      details.open = !!query || group === category(manualChapters.get(activeId));
      const summary = node('summary', txt(names));
      details.append(summary);
      for (const c of children) {
        const a = node('a', txt(c.titles));
        a.href = href(c.id);
        if (c.id === activeId) a.setAttribute('aria-current', 'page');
        a.addEventListener('click', () => {
          expandDirectory(false);
          search.value = '';
          if (c.id === activeId) renderMenu();
        });
        details.append(a);
      }
      menu.append(details);
    }
    if (!rows.length) {
      const none = node('p', txt(labels.noHits));
      none.id = 'empty';
      none.setAttribute('role', 'status');
      menu.append(none);
    }
  }
  function photo(pic) {
    const cap = txt(pic.captions),
      fig = node('figure'),
      button = node('button'),
      img = node('img'),
      caption = node('figcaption', cap);
    button.className = 'shot';
    button.type = 'button';
    button.setAttribute('aria-label', txt(labels.enlarge) + ' · ' + cap);
    img.src = 'pictures/' + (pic.localizedImages[activeLanguage] ?? pic.image) + '.webp';
    img.alt = cap;
    button.append(img);
    fig.append(button, caption);
    button.addEventListener('click', () => {
      const large = lightbox.querySelector('img');
      large.src = img.src;
      large.alt = cap;
      lightbox.querySelector('figcaption').textContent = cap;
      lightbox.showModal();
    });
    return fig;
  }
  function render(resetScroll) {
    if (lightbox.open) lightbox.close();
    route();
    document.documentElement.lang = activeLanguage;
    document.documentElement.dir = activeLanguage === 'en' ? 'ltr' : 'rtl';
    document.querySelector('h1').textContent = txt(labels.title);
    document.title = txt(manualChapters.get(activeId).titles) + ' · ' + txt(labels.title);
    $('languages').setAttribute('aria-label', txt(labels.language));
    document
      .querySelectorAll('[data-lang]')
      .forEach((button) =>
        button.setAttribute('aria-pressed', String(button.dataset.lang === activeLanguage)),
      );
    $('search-label').textContent = txt(labels.search);
    menu.setAttribute('aria-label', txt(labels.chapters));
    navToggle.textContent = txt(labels.chapters);
    $('close-photo').textContent = txt(labels.close);
    lightbox.setAttribute('aria-label', txt(labels.enlarge));
    const item = manualChapters.get(activeId),
      section = reader.querySelector('section');
    section.id = activeLanguage + '-' + activeId;
    const h = node('h2', txt(item.titles));
    h.tabIndex = -1;
    const body = node('div');
    body.innerHTML = txt(item.bodies);
    for (const t of body.querySelectorAll('table')) {
      const wrap = node('div');
      wrap.className = 'table-wrap';
      t.before(wrap);
      wrap.append(t);
    }
    const categoryLabel = node('p', txt(groups[category(item)]));
    categoryLabel.className = 'chapter-category';
    section.replaceChildren(categoryLabel, h, body);
    const headings = Array.from(body.querySelectorAll('h3'));
    if (headings.length > 1) {
      const localNav = node('nav');
      localNav.className = 'local-nav';
      localNav.setAttribute('aria-label', txt(labels.contents));
      const head = node('strong', txt(labels.contents));
      localNav.append(head);
      headings.forEach((heading, i) => {
        heading.id = activeLanguage + '-' + activeId + '~' + (i + 1);
        const a = node('a', heading.textContent);
        a.href = '#' + heading.id;
        localNav.append(a);
      });
      h.after(localNav);
    }
    const pictures = manualFigures.get(activeId) ?? [];
    const anchor = body.querySelector(':scope > h3,:scope > ol,:scope > table,:scope > ul');
    pictures.forEach((picture, index) => {
      const nextSection = index === 0 ? anchor : headings[index];
      const illustration = photo(picture);
      if (nextSection) nextSection.before(illustration);
      else body.append(illustration);
    });
    const related = (chapterConnections[activeId] ?? []).filter((id) => manualChapters.has(id));
    const demo = manualDemo(product, activeId, languageIndex);
    if (demo) body.append(demo);
    if (related.length) {
      const links = node('nav');
      links.className = 'local-nav related';
      links.setAttribute('aria-label', txt(labels.related));
      links.append(node('strong', txt(labels.related)));
      for (const id of related) {
        const a = node('a', txt(manualChapters.get(id).titles));
        a.href = href(id);
        links.append(a);
      }
      body.append(links);
    }
    renderMenu();
    const all = ordered(),
      index = all.findIndex((c) => c.id === activeId);
    const adj = $('adjacent');
    adj.replaceChildren();
    for (const [target, label] of [
      [all[index - 1], labels.previous],
      [all[index + 1], labels.next],
    ]) {
      if (!target) {
        adj.append(node('span'));
        continue;
      }
      const a = node('a');
      a.href = href(target.id);
      a.append(node('small', txt(label)), document.createTextNode(txt(target.titles)));
      adj.append(a);
    }
    const fragment = location.hash.slice(1);
    if (fragment.includes('~') && document.getElementById(fragment))
      document.getElementById(fragment).scrollIntoView();
    else if (resetScroll) {
      window.scrollTo(0, 0);
      h.focus({ preventScroll: true });
    }
  }
  $('close-photo').onclick = () => lightbox.close();
  lightbox.addEventListener('click', (e) => {
    if (e.target === lightbox) lightbox.close();
  });
  search.addEventListener('input', renderMenu);
  document.querySelectorAll('[data-lang]').forEach((button) =>
    button.addEventListener('click', () => {
      search.value = '';
      location.hash = button.dataset.lang + '-' + activeId;
    }),
  );
  window.addEventListener('hashchange', () => render(true));
  expandDirectory(false);
  render(false);
})();
