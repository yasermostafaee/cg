import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createContext, runInContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { guideAssets } from '../src/guide-assets.mjs';
import { appReleaseHistoryHtml, parseReleaseHistory } from '../src/build-release-history.mjs';

const root = fileURLToPath(new URL('../../../docs/user-guide/', import.meta.url));
const products = ['designer', 'control'] as const;
const languages = ['en', 'fa', 'ar'] as const;
type Product = (typeof products)[number];
type Language = (typeof languages)[number];

interface Chapter {
  titles: string[];
  bodies: string[];
}

interface Figure {
  image: string;
  captions: string[];
  localizedImages: Partial<Record<Language, string>>;
}

function readManual(product: Product) {
  const index = readFileSync(path.join(root, product, 'index.html'), 'utf8');
  const topicScripts = [...index.matchAll(/<script defer src="([^"]+)"><\/script>/gu)].flatMap(
    ([, src]) =>
      src === undefined || src.endsWith('reader.js') || src.endsWith('demonstrations.js')
        ? []
        : [path.join(root, product, src)],
  );
  const context = createContext({});
  for (const file of topicScripts) {
    runInContext(readFileSync(file, 'utf8'), context, { filename: file });
  }
  return runInContext('({ chapters: manualChapters, figures: manualFigures })', context) as {
    chapters: Map<string, Chapter>;
    figures: Map<string, Figure[]>;
  };
}

function bundledFiles(product: Product): Map<string, Buffer> {
  const files = new Map<string, Buffer>();
  guideAssets(product).generateBundle.call({
    emitFile({ fileName, source }: { fileName: string; source: Buffer }) {
      files.set(fileName, source);
    },
  });
  return files;
}

describe('bundled product manuals', () => {
  it('ships the same current release notes in each app and keeps the public page separate', () => {
    const notes = parseReleaseHistory(readFileSync(path.join(root, '../release/release-history.json'), 'utf8'));
    const { version } = JSON.parse(readFileSync(path.join(root, '../../apps/designer/package.json'), 'utf8')) as { version: string };
    const expected = appReleaseHistoryHtml(notes, version);
    for (const product of products) {
      expect(bundledFiles(product).get('user-guide/version-history.html')?.toString()).toBe(expected);
    }
    if (notes.releases.some((r) => r.candidateVersion === version)) {
      expect(readFileSync(path.join(root, '../release/index.html'), 'utf8')).not.toContain(`id="version-${version}"`);
    }
  });

  for (const product of products) {
    it(`bundles the ${product} manual with real figures and practice files for each language`, () => {
      const { chapters, figures } = readManual(product);
      const assets = bundledFiles(product);
      const verified = new Set<string>();
      const verifyFile = (file: string): Buffer => {
        const bytes = assets.get('user-guide/' + file);
        if (bytes === undefined) throw new Error('Missing bundled file: ' + file);
        if (!verified.has(file)) {
          expect(bytes.length, file).toBeGreaterThan(0);
          expect(bytes.equals(readFileSync(path.join(root, file))), file).toBe(true);
          verified.add(file);
        }
        return bytes;
      };
      verifyFile(product + '/index.html');
      verifyFile('reader.js');
      const other = product === 'designer' ? 'control' : 'designer';
      expect(assets.has('user-guide/' + other + '/index.html')).toBe(false);

      for (const [id, chapter] of chapters) {
        expect(chapter.titles, id).toHaveLength(languages.length);
        expect(chapter.bodies, id).toHaveLength(languages.length);
        for (const body of chapter.bodies) {
          for (const [, href = ''] of body.matchAll(/<a href="([^"]+)" download\b/gu)) {
            expect(href, id).not.toMatch(/^(?:[a-z]+:|\/)/iu);
            const file = path.posix.join(product, href);
            const bytes = verifyFile(file);
            if (file.endsWith('.xlsx') || file.endsWith('.cgproj')) {
              expect(bytes.subarray(0, 4), file).toEqual(Buffer.from([0x50, 0x4b, 3, 4]));
            }
          }
        }
      }
      for (const [id, pictures] of figures) {
        expect(chapters.has(id), id).toBe(true);
        for (const figure of pictures) {
          expect(figure.captions, figure.image).toHaveLength(languages.length);
          for (const language of languages) {
            const image = figure.localizedImages[language] ?? figure.image;
            const file = `${product}/pictures/${image}.webp`;
            const bytes = verifyFile(file);
            expect(bytes.subarray(0, 4).toString(), file).toBe('RIFF');
            expect(bytes.subarray(8, 12).toString(), file).toBe('WEBP');
          }
        }
      }
    });
  }

  it('uses distinct authored Designer captures in English, Persian and Arabic', () => {
    const { figures } = readManual('designer');
    for (const [chapter, name] of [
      ['workspace', 'workspace'],
      ['preview', 'preview'],
      ['crawl-controls', 'crawl-logo-preview'],
      ['weather-graphic', 'weather-rules'],
    ] as const) {
      const capture = figures.get(chapter)?.find(({ image }) => image === name);
      expect(capture?.localizedImages, name).toMatchObject({
        en: 'en/' + name,
        ar: 'ar/' + name,
      });
      const files = ['', 'en/', 'ar/'].map((locale) =>
        readFileSync(path.join(root, 'designer/pictures', locale + name + '.webp')),
      );
      for (const [index, bytes] of files.entries()) {
        expect(
          files.slice(index + 1).some((other) => bytes.equals(other)),
          name,
        ).toBe(false);
      }
    }
  });

  it('routes the standalone library to real chapters and cover images', () => {
    const shelf = readFileSync(path.join(root, 'index.html'), 'utf8');
    const manuals = {
      designer: readManual('designer'),
      control: readManual('control'),
    };
    const origin = 'https://guides.invalid/';
    const links = [...shelf.matchAll(/<a[^>]+href="([^"]+)"/gu)].map(([, href]) => href);
    expect(links).not.toHaveLength(0);
    for (const href of links) {
      const url = new URL(href ?? '', origin);
      const route = url.pathname.match(/^\/(designer|control)\/index\.html$/u);
      expect(url.origin + '/', href).toBe(origin);
      expect(route, href).not.toBeNull();
      const product = route?.[1] as Product;
      const language = url.searchParams.get('lang');
      expect(languages).toContain(language);
      readFileSync(path.join(root, product, 'index.html'));
      if (url.hash) {
        expect(url.hash, href).toMatch(new RegExp(`^#${language}-`, 'u'));
        expect(manuals[product].chapters.has(url.hash.slice(4)), href).toBe(true);
      }
    }
    for (const [, file = ''] of shelf.matchAll(/<img src="([^"]+)"/gu)) {
      const bytes = readFileSync(path.join(root, file));
      expect(bytes.subarray(8, 12).toString(), file).toBe('WEBP');
    }
  });
});
