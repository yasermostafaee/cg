// P-006 / P-077. Packaging checks a human review, never records one implicitly.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { REPO } from './build-guide.mjs';
import { parseReleaseHistory, releaseHistoryHtml } from './build-release-history.mjs';
import { markdownToHtml } from './markdown.mjs';
import { releaseVersion } from './release-version.mjs';

const reviewFile = 'docs/release/documentation-review.json';
const command = 'node tools/release/src/check-release-docs.mjs';
const history = 'docs/release/release-history.json';
const publicPage = 'docs/release/index.html';
const normalize = (text) => text.replaceAll('\r\n', '\n');
const textFile = /\.(?:tsx?|jsx?|json|css|html|rs|md|txt|svg|csv)$/i;

function filesIn(root, folder) {
  const files = [];
  for (const entry of fs.readdirSync(path.join(root, folder), { withFileTypes: true })) {
    const name = entry.name;
    if (
      name.startsWith('.') ||
      /^(?:node_modules|dist|target|build|coverage|generated|__tests__|tests?)$/.test(name)
    )
      continue;
    const file = folder + '/' + name;
    if (entry.isDirectory()) files.push(...filesIn(root, file));
    else if (entry.isFile() && !/\.(?:test|spec|stories)\.|\.d\.ts$/.test(name)) files.push(file);
  }
  return files;
}

// Frame each relative path with a fixed-width digest. Normalize only text, never screenshot bytes.
function digest(root, files) {
  const hash = createHash('sha256');
  for (const file of files.sort()) {
    const bytes = fs.readFileSync(path.join(root, file));
    if (bytes.length === 0) throw new Error('Empty documentation input: ' + file);
    const content = textFile.test(file) ? normalize(bytes.toString('utf8')) : bytes;
    hash.update(file).update('\0').update(createHash('sha256').update(content).digest());
  }
  return hash.digest('hex');
}

function installFiles(root, version) {
  const guide = 'docs/release/' + version + '/install-guide.fa.md';
  const source = fs.readFileSync(path.join(root, guide), 'utf8');
  if (!source.match(/\b\d+\.\d+\.\d+\b/g)?.includes(version)) {
    throw new Error(guide + ' must describe version ' + version);
  }
  const files = [guide];
  // Use the PDF builder’s reader. Some guides refer to pictures from an earlier release.
  markdownToHtml(source, (src) => {
    const file = path.posix.join(path.posix.dirname(guide), src);
    if (
      file.startsWith('../') ||
      path.win32.isAbsolute(src) ||
      src.includes('\\') ||
      !/\.(?:png|jpe?g)$/i.test(src)
    ) {
      throw new Error(guide + ' needs a relative PNG or JPEG in the repository: ' + src);
    }
    files.push(file);
    return src;
  });
  return files;
}

function inventory(root) {
  const version = releaseVersion(root);
  const data = parseReleaseHistory(fs.readFileSync(path.join(root, history), 'utf8'));
  const current =
    data.releases.find((entry) => entry.version === version) ??
    data.releases.find((entry) => entry.candidateVersion === version);
  if (
    !current ||
    (current.version === 'next'
      ? current.status !== 'development'
      : !['prepared', 'published'].includes(current.status)) ||
    current.features.length + current.fixes.length === 0
  ) {
    throw new Error(
      history +
        ' needs completed features or fixes for ' +
        version +
        ' (prepared, published or next.candidateVersion)',
    );
  }
  // The public page intentionally omits the candidate. A draft edit still invalidates the review.
  if (
    normalize(fs.readFileSync(path.join(root, publicPage), 'utf8')) !==
    normalize(releaseHistoryHtml(data))
  ) {
    throw new Error(
      publicPage + ' is stale. Run pnpm --filter @cg/release history and review the public page.',
    );
  }

  const ui = (folder) =>
    digest(
      root,
      filesIn(root, folder).filter(
        (file) =>
          /\.(?:tsx?|jsx?|css|json|html|rs|svg)$/.test(file) &&
          !/\/(?:state|lib|hooks)\/.*\.[jt]s$/.test(file),
      ),
    );
  const manuals = filesIn(root, 'docs/user-guide');
  for (const prefix of ['', 'designer/', 'control/']) {
    const index = 'docs/user-guide/' + prefix + 'index.html';
    if (!manuals.includes(index)) throw new Error('Missing user guide: ' + index);
  }
  return {
    version,
    areas: {
      designerUi: ui('apps/designer/src/renderer'),
      controlUi: ui('apps/runtime/src/renderer'),
      sharedUi: ui('packages/ui/src'),
      setupUi: ui('tools/setup-ui/src'),
      designerManual: digest(
        root,
        manuals.filter((file) => file.startsWith('docs/user-guide/designer/')),
      ),
      controlManual: digest(
        root,
        manuals.filter((file) => file.startsWith('docs/user-guide/control/')),
      ),
      sharedManual: digest(
        root,
        manuals.filter((file) => !/^docs\/user-guide\/(?:designer|control)\//.test(file)),
      ),
      installGuide: digest(root, installFiles(root, version)),
      releaseHistory: digest(root, [history, publicPage]),
    },
  };
}

export function checkReleaseDocs(root = REPO, { recordReview = false } = {}) {
  const current = inventory(root);
  const file = path.join(root, reviewFile);
  if (recordReview) {
    fs.writeFileSync(file, JSON.stringify(current, null, 2) + '\n');
  } else {
    let saved;
    if (fs.existsSync(file)) {
      try {
        saved = JSON.parse(fs.readFileSync(file, 'utf8'));
      } catch (error) {
        throw new Error(reviewFile + ' is unreadable. Check the review file before packaging.', {
          cause: error,
        });
      }
    }
    const stale = Object.keys(current.areas).filter(
      (key) => saved?.areas?.[key] !== current.areas[key],
    );
    if (current.version !== saved?.version) stale.unshift('version');
    if (stale.length) {
      throw new Error(
        reviewFile +
          ' is missing or stale for ' +
          current.version +
          ': ' +
          stale.join(', ') +
          '. Review the affected instructions, localized screenshots and release notes before running ' +
          command +
          ' --record-review.',
      );
    }
  }
  return current;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const args = process.argv.slice(2);
    const recordReview = args.length === 1 && args[0] === '--record-review';
    if (args.length && !recordReview) throw new Error('Usage: ' + command + ' [--record-review]');
    const { version } = checkReleaseDocs(REPO, { recordReview });
    process.stdout.write(
      'Documentation review ' + (recordReview ? 'recorded' : 'verified') + ' for ' + version + '\n',
    );
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
