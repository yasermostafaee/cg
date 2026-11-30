/** The native WebView print command can target the containing window. Keep a paper
 * copy outside the scrolling modal while leaving the script-enabled reader sandboxed. */
const htmlTags = new Set(
  'main section article div p h1 h2 h3 h4 h5 ol ul li dl dt dd table thead tbody tfoot tr th td caption figure img figcaption pre code kbd samp bdi bdo a strong b em i span br hr small blockquote'.split(
    ' ',
  ),
);
const svgTags = new Set(['svg', 'defs', 'clipPath', 'g', 'rect', 'text', 'path']);
const svgNamespace = 'http://www.w3.org/2000/svg';
const paperClasses = new Set([
  'guide-print',
  'print-chapter',
  'chapter-category',
  'print-figure',
  'motion',
  'print-motion',
  'printed-stage',
  'metric',
  'figure-note',
]);

function paperCopy(doc: Document, source: Node, base: string): Node | undefined {
  if (source.nodeType === 3) return doc.createTextNode(source.textContent ?? '');
  if (source.nodeType !== 1) return;
  const el = source as Element;
  const tag = el.localName;
  const svg = el.namespaceURI === svgNamespace;
  if (!(svg ? svgTags : htmlTags).has(tag)) return;
  const copy = svg ? doc.createElementNS(svgNamespace, tag) : doc.createElement(tag);
  for (const name of el.classList) if (paperClasses.has(name)) copy.classList.add(name);
  for (const { name, value } of el.attributes) {
    if (name === 'dir' && /^(rtl|ltr|auto)$/.test(value)) copy.setAttribute(name, value);
    if (name === 'lang' && /^(en|ar|fa)$/.test(value)) copy.setAttribute(name, value);
    if (tag === 'img' && name === 'alt') copy.setAttribute(name, value);
    if (
      tag === 'img' &&
      name === 'src' &&
      /^(?:pictures\/(?:[a-z]{2}\/)?[\w-]+\.webp|\.\.\/examples\/news-marker\.png)$/.test(value)
    )
      copy.setAttribute('src', new URL(value, base).href);
    if (/^(th|td)$/.test(tag) && /^(colspan|rowspan)$/.test(name) && /^\d{1,2}$/.test(value))
      copy.setAttribute(name, value);
    if (svg && /^(viewBox|x|y|rx|width|height|opacity|d|text-anchor|direction)$/.test(name))
      copy.setAttribute(name, value);
    if (svg && name === 'fill' && /^#[\da-f]{3,8}$/i.test(value)) copy.setAttribute(name, value);
    if (tag === 'clipPath' && name === 'id' && /^printed-crawl-window-\d+$/.test(value))
      copy.setAttribute(name, value);
    if (svg && name === 'clip-path' && /^url\(#printed-crawl-window-\d+\)$/.test(value))
      copy.setAttribute(name, value);
  }
  for (const child of el.childNodes) {
    const safe = paperCopy(doc, child, base);
    if (safe) copy.append(safe);
  }
  return copy;
}

type Page = { html: string; lang: 'en' | 'ar' | 'fa'; title: string };

/** Attach to the modal's actual document, including a detached operator window. */
export function attachGuidePrint(frame: HTMLIFrameElement): () => void {
  const doc = frame.ownerDocument;
  const win = doc.defaultView!;
  const root = doc.createElement('div');
  root.id = 'cg-guide-paper';
  root.hidden = true;
  const styles = ['../type/fonts.css', '../reader.css', '../host-print.css'].map((path) => {
    const link = doc.createElement('link');
    link.rel = 'stylesheet';
    link.media = 'print';
    link.href = new URL(path, frame.src).href;
    return link;
  });
  doc.head.append(...styles);
  doc.body.append(root);
  let chapter: Page | undefined;
  let paperTitle = '';
  let savedTitle: string | undefined;
  let explicit = false;
  let disposed = false;

  function render(page: Page) {
    const template = doc.createElement('template');
    template.innerHTML = page.html;
    const main = template.content.querySelector('main.guide-print');
    if (!main) return false;
    const safe = paperCopy(doc, main, frame.src);
    if (!safe) return false;
    root.replaceChildren(safe);
    root.lang = page.lang;
    root.dir = page.lang === 'en' ? 'ltr' : 'rtl';
    paperTitle = page.title;
    doc.documentElement.setAttribute('data-guide-print-active', '');
    return true;
  }
  function beforePrint() {
    if (paperTitle && savedTitle === undefined) {
      savedTitle = doc.title;
      doc.title = paperTitle;
    }
  }
  function afterPrint() {
    if (savedTitle !== undefined) doc.title = savedTitle;
    savedTitle = undefined;
    if (explicit && chapter) render(chapter);
    explicit = false;
  }
  async function message(event: MessageEvent) {
    if (event.source !== frame.contentWindow) return;
    const page = event.data;
    if (
      page?.type !== 'cg-user-guide:print-content' ||
      typeof page.html !== 'string' ||
      typeof page.title !== 'string' ||
      !['en', 'fa', 'ar'].includes(page.lang) ||
      typeof page.print !== 'boolean'
    )
      return;
    if (!page.print) {
      chapter = page;
      if (!explicit) render(page);
      return;
    }
    if (explicit || !render(page)) return;
    explicit = true;
    try {
      await Promise.allSettled([...root.querySelectorAll('img')].map((image) => image.decode()));
      await doc.fonts.ready;
      if (!disposed) win.print();
    } catch (error) {
      afterPrint();
      throw error;
    }
  }
  function sync() {
    frame.contentWindow?.postMessage({ type: 'cg-user-guide:sync' }, '*');
  }
  // Pointer events inside a frame stay in that document. Forward a click on the
  // surrounding guide dialog to the same menu, at the nearest edge of the reader.
  const dialog = frame.closest<HTMLElement>('[role="dialog"]');
  function openContextMenu(x: number, y: number) {
    const bounds = frame.getBoundingClientRect();
    frame.contentWindow?.postMessage(
      { type: 'cg-user-guide:context-menu', x: x - bounds.left, y: y - bounds.top },
      '*',
    );
  }
  function contextMenu(event: MouseEvent) {
    event.preventDefault();
    openContextMenu(event.clientX, event.clientY);
  }
  function contextKey(event: KeyboardEvent) {
    if (event.key !== 'ContextMenu' && !(event.shiftKey && event.key === 'F10')) return;
    event.preventDefault();
    const anchor = doc.activeElement?.getBoundingClientRect() ?? frame.getBoundingClientRect();
    openContextMenu(anchor.left, anchor.bottom);
  }
  dialog?.addEventListener('contextmenu', contextMenu);
  dialog?.addEventListener('keydown', contextKey);
  win.addEventListener('message', message);
  win.addEventListener('beforeprint', beforePrint);
  win.addEventListener('afterprint', afterPrint);
  frame.addEventListener('load', sync);
  sync();
  return () => {
    disposed = true;
    if (savedTitle !== undefined) doc.title = savedTitle;
    dialog?.removeEventListener('contextmenu', contextMenu);
    dialog?.removeEventListener('keydown', contextKey);
    frame.removeEventListener('load', sync);
    win.removeEventListener('message', message);
    win.removeEventListener('beforeprint', beforePrint);
    win.removeEventListener('afterprint', afterPrint);
    doc.documentElement.removeAttribute('data-guide-print-active');
    root.remove();
    styles.forEach((link) => link.remove());
  };
}
