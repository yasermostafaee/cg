'use strict';

/** Used by the offline shelf and both readers, including when opened from disk. */
function installGuidePrintMenu(printCurrent) {
  const menu = document.createElement('div');
  const action = document.createElement('button');
  const labels = { en: 'Print', fa: 'چاپ', ar: 'طباعة' };
  menu.className = 'guide-context-menu';
  menu.setAttribute('role', 'menu');
  action.type = 'button';
  action.setAttribute('role', 'menuitem');
  menu.append(action);
  let opener;

  function close(restoreFocus = false) {
    if (!menu.isConnected) return;
    menu.remove();
    if (restoreFocus && opener?.isConnected) opener.focus({ preventScroll: true });
    opener = undefined;
  }

  function open(x, y) {
    if (!menu.contains(document.activeElement)) opener = document.activeElement;
    const label = labels[document.documentElement.lang] ?? labels.en;
    action.textContent = label;
    menu.setAttribute('aria-label', label);
    // A modal image viewer makes its siblings inert. Mount inside it while it is open.
    (document.querySelector('dialog[open]') ?? document.body).append(menu);
    const width = menu.offsetWidth;
    const left = document.documentElement.dir === 'rtl' ? x - width : x;
    const view = document.documentElement;
    menu.style.left = Math.max(0, Math.min(left, view.clientWidth - width)) + 'px';
    menu.style.top = Math.max(0, Math.min(y, view.clientHeight - menu.offsetHeight)) + 'px';
    action.focus({ preventScroll: true });
  }

  function openAtFocus() {
    const rect = document.activeElement?.getBoundingClientRect();
    open(
      document.documentElement.dir === 'rtl' ? (rect?.right ?? 0) : (rect?.left ?? 0),
      rect?.bottom ?? 0,
    );
  }

  document.addEventListener('contextmenu', (event) => {
    event.preventDefault();
    if (event.clientX === 0 && event.clientY === 0) openAtFocus();
    else open(event.clientX, event.clientY);
  });
  document.addEventListener(
    'keydown',
    (event) => {
      if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
        event.preventDefault();
        if (!event.repeat) openAtFocus();
      } else if (menu.isConnected && event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        close(true);
      } else if (menu.isConnected && event.key === 'Tab') {
        close(true);
      }
    },
    true,
  );
  document.addEventListener(
    'pointerdown',
    (event) => {
      if (!menu.contains(event.target)) close();
    },
    true,
  );
  document.addEventListener('focusin', (event) => {
    if (!menu.contains(event.target)) close();
  });
  // Scrolling a heading into focus can deliver a delayed scroll event after Shift+F10.
  // Dismiss on the user's scrolling gesture so that event cannot close the newly opened menu.
  for (const type of ['wheel', 'touchmove']) {
    document.addEventListener(type, () => close(), { capture: true, passive: true });
  }
  for (const type of ['blur', 'resize', 'hashchange', 'beforeprint']) {
    window.addEventListener(type, () => close());
  }
  action.onclick = () => {
    close(true);
    printCurrent();
  };
  return open;
}
