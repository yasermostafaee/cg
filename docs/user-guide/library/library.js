'use strict';
const languages = ['fa', 'en', 'ar'];
function showLanguage() {
  const requested = location.hash.slice(1);
  const language = languages.includes(requested) ? requested : 'fa';
  document.documentElement.lang = language;
  document.documentElement.dir = language === 'en' ? 'ltr' : 'rtl';
  for (const page of document.querySelectorAll('[data-locale]')) {
    page.hidden = page.dataset.locale !== language;
    if (!page.hidden) document.title = page.querySelector('h1').textContent + ' · APASAI';
  }
  document
    .getElementById('languages')
    .setAttribute(
      'aria-label',
      { fa: 'زبان راهنما', en: 'Guide language', ar: 'لغة الدليل' }[language],
    );
  for (const button of document.querySelectorAll('[data-lang]'))
    button.setAttribute('aria-pressed', String(button.dataset.lang === language));
}
for (const button of document.querySelectorAll('[data-lang]'))
  button.addEventListener('click', () => {
    location.hash = button.dataset.lang;
  });
window.addEventListener('hashchange', showLanguage);
showLanguage();
installGuidePrintMenu(() => window.print());
