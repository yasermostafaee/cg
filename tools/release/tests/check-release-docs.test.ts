import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { REPO } from '../src/build-guide.mjs';
import { parseReleaseHistory, releaseHistoryHtml } from '../src/build-release-history.mjs';
import { checkReleaseDocs } from '../src/check-release-docs.mjs';
import { releaseVersion, VERSION_SOURCES } from '../src/release-version.mjs';

const version = releaseVersion(REPO);
const guide = 'docs/release/' + version + '/install-guide.fa.md';
const picture = 'docs/release/previous/img/setup.png';
const page = 'docs/release/index.html';
const history = 'docs/release/release-history.json';
const review = 'docs/release/documentation-review.json';
const label = { fa: 'تغییر', en: 'Change', ar: 'تغيير' };
const published = { version, status: 'published' };
const candidate = { version: 'next', candidateVersion: version, status: 'development' };

let root: string;
const save = (file: string, value: string | Buffer) => {
  const full = path.join(root, file);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, value);
};
const read = (file: string) => fs.readFileSync(path.join(root, file), 'utf8');
const record = () => checkReleaseDocs(root, { recordReview: true });

function writeHistory(entry: object) {
  const changes = { title: label, summary: label, features: [label], fixes: [], planned: [label] };
  const source = JSON.stringify({
    schemaVersion: 3,
    product: 'CG',
    releases: [
      { ...changes, ...entry },
      { ...changes, version: '0.0.1', status: 'published' },
    ],
  });
  save(history, source);
  save(page, releaseHistoryHtml(parseReleaseHistory(source)));
}

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'cg-doc-review-'));
  for (const { file } of VERSION_SOURCES) save(file, fs.readFileSync(path.join(REPO, file)));
  writeHistory(candidate);
  for (const file of [
    'apps/designer/src/renderer/Panel.tsx',
    'apps/runtime/src/renderer/i18n/fa.json',
    'packages/ui/src/theme.css',
    'tools/setup-ui/src/layout.rs',
    'docs/user-guide/index.html',
    'docs/user-guide/control/index.html',
    'docs/user-guide/designer/index.html',
  ])
    save(file, 'original\n');
  save(guide, '# ' + version + '\n![Setup](../previous/img/setup.png "37%")\n');
  save(picture, Buffer.from([0, 13, 10, 255]));
});

afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

describe('documentation review before packaging', () => {
  it('only records explicitly and ignores checkout paths, line endings and non-UI files', () => {
    expect(() => checkReleaseDocs(root)).toThrow(/documentation-review.json.*--record-review/);
    expect(fs.existsSync(path.join(root, review))).toBe(false);
    const reviewData = record();
    const manifest = read(review);
    expect(manifest).not.toContain('cg-doc-review-');
    for (const file of [guide, page, 'apps/designer/src/renderer/Panel.tsx']) {
      save(file, read(file).replace(/\r?\n/g, '\r\n'));
    }
    for (const file of [
      'tests/Panel.tsx',
      'Panel.dom.test.tsx',
      'dist/index.js',
      'state/store.ts',
    ]) {
      save('apps/designer/src/renderer/' + file, 'irrelevant');
    }
    expect(checkReleaseDocs(root)).toEqual(reviewData);
    expect(record()).toEqual(reviewData);
    expect(read(review)).toBe(manifest);
  });

  it('names changed interfaces, translated manuals, binary figures and draft-only changes', () => {
    record();
    const saved = read(review);
    save('apps/designer/src/renderer/Panel.tsx', 'new');
    save('apps/runtime/src/renderer/i18n/fa.json', '{}');
    save('packages/ui/src/theme.css', 'new');
    save('tools/setup-ui/src/layout.rs', 'new');
    save('docs/user-guide/designer/pictures/ar/crop.webp', 'new');
    save('docs/user-guide/control/index.html', 'new');
    save('docs/user-guide/reader.js', 'new');
    save(picture, Buffer.from([0, 10, 255]));
    writeHistory({ ...candidate, fixes: [label] });
    expect(() => checkReleaseDocs(root)).toThrow(
      /designerUi.*controlUi.*sharedUi.*setupUi.*designerManual.*controlManual.*sharedManual.*installGuide.*releaseHistory/,
    );
    expect(read(review)).toBe(saved);
  });

  it.each(['prepared', 'published'])(
    'accepts completed %s fixes and refuses a stale public page even on record',
    (status) => {
      writeHistory({ ...published, status, features: [], fixes: [label] });
      expect(record().version).toBe(version);
      save(page, '<html>old</html>');
      expect(record).toThrow(/index.html.*history/);
    },
  );

  it('rejects planned-only notes and a draft for a different version', () => {
    writeHistory({ ...published, status: 'development' });
    expect(record).toThrow(/prepared, published/);
    writeHistory({ ...candidate, features: [] });
    expect(record).toThrow(/completed features or fixes/);
    writeHistory({ ...candidate, candidateVersion: '0.0.2' });
    expect(record).toThrow(/next.candidateVersion/);
  });

  it('cannot record a review with a missing manual', () => {
    fs.unlinkSync(path.join(root, 'docs/user-guide/control/index.html'));
    expect(record).toThrow(/control\/index.html/);
    expect(fs.existsSync(path.join(root, review))).toBe(false);
  });

  it('requires the current install guide and every referenced screenshot before recording', () => {
    fs.unlinkSync(path.join(root, picture));
    expect(record).toThrow(/setup.png/);
    save(guide, '# 0.0.1');
    expect(record).toThrow(/must describe version/);
    fs.unlinkSync(path.join(root, guide));
    expect(record).toThrow(/install-guide.fa.md/);
  });
});
