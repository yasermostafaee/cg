import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  appReleaseHistoryHtml,
  parseReleaseHistory,
  releaseAssetNames,
  releaseHistoryHtml,
} from '../src/build-release-history.mjs';
import { REPO } from '../src/build-guide.mjs';

const releaseName = { fa: 'نسخه', en: 'Release', ar: 'الإصدار' };

function historyFixture(features: unknown[], fixes: unknown[] = [], schemaVersion = 3) {
  return JSON.stringify({
    schemaVersion,
    product: 'APASAI CG',
    releases: [
      {
        version: '1.2.3',
        title: releaseName,
        date: '2026-11-08',
        status: 'published',
        summary: releaseName,
        features,
        fixes,
      },
    ],
  });
}

describe('versioned release history', () => {
  it('keeps customer version 1.4.0 separate from internal build labels and pending checks', () => {
    const data = parseReleaseHistory(
      fs.readFileSync(path.join(REPO, 'docs', 'release', 'release-history.json'), 'utf8'),
    );
    const release = data.releases.find((entry) => entry.version === '1.4.0');
    expect(['prepared', 'published']).toContain(release?.status);
    expect(release?.planned).toEqual([]);
    expect(JSON.stringify(release)).not.toMatch(/آزمایشی|نسخة تجريبية|Internal build|1\.3\.1\b/u);
    const html = appReleaseHistoryHtml(data, '1.4.0');
    for (const prefix of ['', 'en-', 'ar-']) {
      expect(html).toContain(`id="${prefix}version-1.4.0" open`);
    }
  });

  it('records confirmed customer releases as published in all three languages', () => {
    const data = parseReleaseHistory(
      fs.readFileSync(path.join(REPO, 'docs', 'release', 'release-history.json'), 'utf8'),
    );
    for (const version of ['1.0.0', '1.1.0', '1.2.4', '1.2.5', '1.2.11', '1.2.12', '1.2.13', '1.3.0']) {
      expect(data.releases.find((release) => release.version === version)?.status).toBe('published');
    }
    const html = releaseHistoryHtml(data, { currentVersion: '1.2.13' });
    for (const [prefix, label] of [['version-', 'منتشرشده'], ['en-version-', 'Published'], ['ar-version-', 'منشور']]) {
      const card = html.slice(html.indexOf('id="' + prefix + '1.2.13"'));
      const summary = card.slice(0, card.indexOf('</summary>'));
      expect(summary).toContain('data-status="published">' + label);
      expect(summary).not.toContain('data-status="development"');
    }
  });

  it('omits customer delivery dates while retaining recorded public release dates', () => {
    const data = parseReleaseHistory(
      fs.readFileSync(path.join(REPO, 'docs', 'release', 'release-history.json'), 'utf8'),
    );
    const html = releaseHistoryHtml(data, { currentVersion: '1.2.13' });
    for (const version of ['1.2.12', '1.2.13', '1.3.0']) {
      expect(data.releases.find((release) => release.version === version)?.date).toBeNull();
      for (const prefix of ['version-', 'en-version-', 'ar-version-']) {
        const card = html.slice(html.indexOf('id="' + prefix + version + '"'));
        expect(card.slice(0, card.indexOf('</summary>'))).not.toContain('<time');
      }
    }
    expect(html).not.toMatch(/2026-11-(22|29)|November (22|29), 2026/);
    const dated = releaseHistoryHtml(parseReleaseHistory(historyFixture([])));
    expect(dated).toContain('<time datetime="2026-11-08">2026-11-08</time>');
  });

  it('renders all locales with distinct feature and fix sections and embedded Vazirmatn', () => {
    const data = parseReleaseHistory(
      fs.readFileSync(path.join(REPO, 'docs', 'release', 'release-history.json'), 'utf8'),
    );
    const html = releaseHistoryHtml(data, { currentVersion: '1.0.0' });

    expect(data.languages).toEqual(['fa', 'en', 'ar']);
    expect(html).toContain('lang="fa" dir="rtl"');
    expect(html).toContain('lang="ar" dir="rtl"');
    expect(html).toContain('data-language="ar" lang="ar" aria-controls="history-ar" aria-pressed="false">العربية');
    expect(html).not.toContain('id="version-next"');
    expect(html).not.toContain('id="en-version-next"');
    expect(html).not.toContain('id="ar-version-next"');
    expect(html).toContain('id="version-1.0.0"');
    expect(html).toContain('id="en-version-1.0.0"');
    expect(html).toContain('id="ar-version-1.0.0"');
    expect(html).toContain('lang="en" dir="ltr"');
    expect(html).toContain('Features and improvements');
    expect(html).toContain('Bug fixes');
    expect(html).toContain('قابلیت‌ها و بهبودها');
    expect(html).toContain('رفع باگ‌ها');
    expect(html).toContain('الميزات والتحسينات');
    expect(html).toContain('إصلاحات الأخطاء');
    expect(html).toContain('c770cab9');
    expect(html).toContain('data:font/woff2;base64,');
    expect(html).toContain('لایه‌های متنی مخفی');
    expect(html).not.toContain('data-download-file=');
    expect(html).not.toContain('class="downloads"');
    expect(html).not.toContain('دانلودهای این نسخه');
    expect(html).not.toContain('Downloads for this version');
    expect(html).toContain('aria-label="صفحه‌بندی نسخه‌ها"');
    expect(html).toContain('aria-label="Release history pages"');
    expect(html).toContain('aria-label="صفحات سجل الإصدارات"');
  });

  it('requires both legacy schema v2 locales', () => {
    expect(() =>
      parseReleaseHistory(JSON.stringify({
        schemaVersion: 2,
        product: 'APASAI CG',
        releases: [{
          version: '1.2.3',
          title: { fa: 'نسخه', en: 'Release' },
          date: '2026-11-08',
          status: 'prepared',
          summary: { fa: 'آماده', en: 'Ready' },
          features: [],
          fixes: [{ fa: 'رفع باگ' }],
        }],
      })),
    ).toThrow(/fixes\[0\]\.en/);
  });

  it.each(['fa', 'en', 'ar'])('requires %s text in schema v3', (language) => {
    const names = { fa: 'نسخه', en: 'Release', ar: 'الإصدار' };
    const fixes: Record<string, string> = { fa: 'رفع باگ', en: 'Bug fix', ar: 'إصلاح' };
    delete fixes[language];
    expect(() => parseReleaseHistory(JSON.stringify({
      schemaVersion: 3, product: 'APASAI CG', releases: [{
        version: '1.2.3', title: names, date: '2026-11-08', status: 'published',
        summary: names, features: [], fixes: [fixes],
      }],
    }))).toThrow('fixes[0].' + language);
  });

  it.each(['fa', 'en', 'ar'])('requires %s text in topic titles and details', (language) => {
    const incomplete: Record<string, string> = { ...releaseName };
    delete incomplete[language];
    expect(() =>
      parseReleaseHistory(historyFixture([{ title: incomplete, items: [releaseName] }])),
    ).toThrow('features[0].title.' + language);
    expect(() =>
      parseReleaseHistory(historyFixture([], [{ title: releaseName, items: [incomplete] }])),
    ).toThrow('fixes[0].items[0].' + language);
  });

  it('rejects empty, incomplete and ambiguous change groups', () => {
    expect(() =>
      parseReleaseHistory(historyFixture([{ title: releaseName, items: [] }])),
    ).toThrow('features[0].items must contain at least one change');
    expect(() => parseReleaseHistory(historyFixture([{ title: releaseName }]))).toThrow(
      'features[0].items must be an array',
    );
    expect(() =>
      parseReleaseHistory(
        historyFixture([{ ...releaseName, title: releaseName, items: [releaseName] }]),
      ),
    ).toThrow('features[0] must be a translation or a change group');
  });

  it('renders escaped change groups collapsed with localized detail counts', () => {
    const title = { fa: 'چیدمان', en: 'Layout <changes>', ar: 'التخطيط' };
    const detail = { fa: 'ظاهر دکمه‌ها', en: 'Labels & icons', ar: 'مظهر الأزرار' };
    const fix = { fa: 'پخش', en: 'Playback', ar: 'التشغيل' };
    const fixDetail = { fa: 'رفع مکث تصویر', en: 'Video stutter fixed', ar: 'إصلاح تقطع الصورة' };
    const data = parseReleaseHistory(
      historyFixture([{ title, items: [detail, releaseName] }, detail], [
        { title: fix, items: [fixDetail] },
      ]),
    );
    expect(data.releases[0]?.features).toEqual([{ title, items: [detail, releaseName] }, detail]);
    const html = releaseHistoryHtml(data);
    expect(html.match(/<details class="change-topic">/g)).toHaveLength(9);
    expect(html).not.toMatch(/<details class="change-topic"[^>]*\bopen\b/u);
    expect(html).toContain('data-change-kind="features"><h3>Features and improvements</h3>');
    expect(html).toContain('data-change-kind="fixes"><h3>Bug fixes</h3>');
    expect(html).toContain('Layout &lt;changes&gt;</span> <span class="topic-count">2</span>');
    expect(html).toContain('چیدمان</span> <span class="topic-count">۲</span>');
    expect(html).toContain(
      'التخطيط</span> <span class="topic-count">' + new Intl.NumberFormat('ar').format(2) + '</span>',
    );
    expect(html).toContain('<li>Labels &amp; icons</li><li>Release</li>');
    expect(html).toContain(
      'Other changes</span> <span class="topic-count">1</span></summary><ul><li>Labels &amp; icons</li>',
    );
    expect(html).toContain(
      'Playback</span> <span class="topic-count">1</span></summary><ul><li>Video stutter fixed</li>',
    );
  });

  it.each([2, 3])('puts flat schema v%i notes under one disclosure per section', (schemaVersion) => {
    const feature = { fa: 'چیدمان', en: 'Layout', ar: 'التخطيط' };
    const fix = { fa: 'رفع باگ', en: 'Fix', ar: 'إصلاح' };
    const html = releaseHistoryHtml(
      parseReleaseHistory(historyFixture([feature], [fix], schemaVersion)),
    );
    expect(html).toContain('data-change-kind="features"><details class="change-topic"><summary>');
    expect(html).toContain('data-change-kind="fixes"><details class="change-topic"><summary>');
    expect(html).toContain(
      'Features and improvements</span> <span class="topic-count">1</span></summary><ul><li>Layout</li>',
    );
    expect(html).toContain(
      'Bug fixes</span> <span class="topic-count">1</span></summary><ul><li>Fix</li>',
    );
    expect(html).not.toContain('Other changes');
  });

  it('keeps download sections hidden when a historical host URL is supplied', () => {
    const data = parseReleaseHistory(
      JSON.stringify({
        schemaVersion: 1,
        product: 'APASAI CG',
        releases: [
          {
            version: '1.2.3',
            title: 'Release',
            date: '2026-11-08',
            status: 'published',
            summary: 'Ready',
            changes: ['One change'],
            planned: [],
            downloadBaseUrl: 'https://downloads.example.test/cg/1.2.3/',
          },
        ],
      }),
    );
    const html = releaseHistoryHtml(data, { currentVersion: '1.2.3' });
    expect(releaseAssetNames('1.2.3').control).toBe('CG-Control_1.2.3_x64-setup.exe');
    expect(html).not.toContain('https://downloads.example.test');
    expect(html).toContain('id="history-fa"');
    expect(html).toContain('id="history-en"');
    expect(html).not.toContain('data-language="ar"');
    expect(html).toContain(
      'Features and improvements</span> <span class="topic-count">1</span></summary><ul><li>One change</li>',
    );
    expect(html).not.toContain('class="downloads"');
    expect(html).not.toContain('data-download-file=');
  });

  it.each([2, 3])('paginates history and excludes the next-release draft with schema v%i', (schemaVersion) => {
    const languageCount = schemaVersion === 3 ? 3 : 2;
    const data = parseReleaseHistory(JSON.stringify({
      schemaVersion,
      product: 'APASAI CG',
      releases: [
        {
          version: 'next',
          title: { fa: 'بعدی', en: 'Next', ar: 'التالي' },
          date: '2026-11-17',
          status: 'development',
          summary: { fa: 'آینده', en: 'Future', ar: 'القادم' },
          features: [],
          fixes: [],
        },
        ...Array.from({ length: 32 }, (_, index) => ({
          version: '2.0.' + String(index),
          title: { fa: 'نسخه', en: 'Release', ar: 'الإصدار' },
          date: '2026-11-17',
          status: 'published',
          summary: { fa: 'تغییرات', en: 'Changes', ar: 'التغييرات' },
          features: [],
          fixes: [],
        })),
      ],
    }));
    const html = releaseHistoryHtml(data);
    expect(html.match(/<details class="release"/g)).toHaveLength(32 * languageCount);
    expect(html.match(/<details class="release"[^>]* hidden/g)).toHaveLength(17 * languageCount);
    expect(html).toContain('Page 1 of 3');
    expect(html).toContain('صفحه ۱ از ۳');
    expect(html.includes('data-language="ar"')).toBe(schemaVersion === 3);
    if (schemaVersion === 3) {
      const number = new Intl.NumberFormat('ar');
      const pageStatus = /data-page-label="الصفحة"[^>]*>([^<]+)<\/span>/.exec(html)?.[1];
      expect(pageStatus).toBe('الصفحة ' + number.format(1) + ' من ' + number.format(3));
    }
    expect(html).not.toContain('id="ar-version-next"');
    expect(html).not.toContain('id="version-next"');
    expect(html).not.toContain('id="en-version-next"');
  });

  it('refuses an installer build whose version has no recorded changes', () => {
    const data = parseReleaseHistory(
      JSON.stringify({
        schemaVersion: 1,
        product: 'APASAI CG',
        releases: [
          {
            version: '1.0.0',
            title: 'Release',
            date: '2026-11-08',
            status: 'prepared',
            summary: 'Ready',
            changes: [],
          },
        ],
      }),
    );
    expect(() => releaseHistoryHtml(data, { currentVersion: '1.0.1' })).toThrow(
      /add its changes before building installers/u,
    );
  });

  it('accepts the documented internal installer candidate and hides its draft from public history', () => {
    const source = JSON.parse(historyFixture([]));
    source.releases.push({
      ...source.releases[0],
      version: 'next',
      status: 'development',
      candidateVersion: '1.2.4',
    });
    const data = parseReleaseHistory(JSON.stringify(source));
    const html = releaseHistoryHtml(data, { currentVersion: '1.2.4' });
    expect(html).toBe(releaseHistoryHtml(data, { currentVersion: '1.2.3' }));
    expect(html).not.toContain('version-1.2.4');
    expect(() => releaseHistoryHtml(data, { currentVersion: '1.2.5' })).toThrow(
      /add its changes before building installers/u,
    );
  });

  it('opens the installed candidate first without publishing pending work or duplicating a release', () => {
    const source = JSON.parse(historyFixture([releaseName]));
    source.releases.push({
      ...source.releases[0], version: 'next', status: 'development', candidateVersion: '1.2.4',
      fixes: [{ ...releaseName, en: 'Current fix' }], planned: [{ ...releaseName, en: 'Pending check' }],
    });
    const data = parseReleaseHistory(JSON.stringify(source));
    const html = appReleaseHistoryHtml(data, '1.2.4');
    for (const label of ['Internal build', 'نسخهٔ آزمایشی', 'نسخة تجريبية']) {
      expect(html).toContain(label);
    }
    expect(html).toContain('id="version-1.2.4" open');
    expect(html).toContain('Current fix');
    expect(html).not.toContain('version-next');
    expect(html).not.toContain('Pending check');
    expect(releaseHistoryHtml(data)).not.toContain('Current fix');
    expect(appReleaseHistoryHtml(data, '1.2.3')).toBe(releaseHistoryHtml(data));
    expect(() => appReleaseHistoryHtml(data, '1.2.5')).toThrow(/Record changes/u);
    expect(() => appReleaseHistoryHtml(parseReleaseHistory(historyFixture([])), '1.2.3')).toThrow(/Record changes/u);
  });

  it('requires the installer candidate number to belong to the draft', () => {
    const source = JSON.parse(historyFixture([]));
    source.releases[0].candidateVersion = '1.2.4';
    expect(() => parseReleaseHistory(JSON.stringify(source))).toThrow(
      /candidateVersion must be a numeric version on the next-release draft/u,
    );
  });
});
