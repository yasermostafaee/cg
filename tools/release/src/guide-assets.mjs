import { readFileSync, readdirSync } from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../../docs/user-guide/', import.meta.url));
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.woff2': 'font/woff2', '.txt': 'text/plain', '.csv': 'text/csv', '.json': 'application/json', '.png':'image/png', '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', '.cgproj': 'application/octet-stream' };

/** Serve and bundle the printable, file-compatible manual for this product. */
export function guideAssets(product) {
  const files = new Map();
  function collect(folder) {
    for (const entry of readdirSync(join(root, folder), { withFileTypes: true })) {
      const relative = folder + entry.name;
      // The standalone library links both products; each app includes its own reader.
      if (relative === 'index.html') continue;
      if (entry.isDirectory()) {
        if (folder || entry.name === product || entry.name === 'type' || entry.name === 'examples') collect(relative + '/');
      } else if (Object.hasOwn(mime, extname(relative))) {
        files.set('/user-guide/' + relative, join(root, relative));
      }
    }
  }
  collect('');
  return {
    name: 'cg-offline-user-guide',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const file = files.get(req.url?.split('?')[0]);
        if (!file) return next();
        const extension = extname(file);
        res.setHeader('Content-Type', mime[extension] + (['.webp', '.woff2', '.xlsx', '.png', '.cgproj'].includes(extension) ? '' : '; charset=utf-8'));
        res.end(readFileSync(file));
      });
    },
    generateBundle() {
      for (const [url, file] of files) {
        this.emitFile({ type: 'asset', fileName: url.slice(1), source: readFileSync(file) });
      }
    },
  };
}
