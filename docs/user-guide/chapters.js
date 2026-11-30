'use strict';
const manualChapters = new Map();
const manualFigures = new Map();
function chapter(id, group, titles, bodies) {
  if (manualChapters.has(id)) throw new Error('Duplicate manual chapter: ' + id);
  manualChapters.set(id, { id, group, titles, bodies });
}
function figure(chapters, image, captions, localizedImages = {}) {
  for (const id of chapters) {
    const list = manualFigures.get(id) || [];
    list.push({ image, captions, localizedImages });
    manualFigures.set(id, list);
  }
}
