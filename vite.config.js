import { defineConfig } from 'vite';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, relative } from 'node:path';

// Erzeugt beim Bauen den Service Worker mit der Liste aller Programmdateien.
function serviceWorker() {
  return {
    name: 'budget-service-worker',
    apply: 'build',
    generateBundle(_, bundle) {
      const publicDir = 'public';
      const walk = (dir) => readdirSync(dir).flatMap((f) => {
        const p = join(dir, f);
        return statSync(p).isDirectory() ? walk(p) : [relative(publicDir, p).split('\\').join('/')];
      });
      const files = ['./', 'index.html', ...Object.keys(bundle), ...walk(publicDir)]
        .filter((f) => f !== 'sw.js' && !f.endsWith('.map'));
      const unique = [...new Set(files)].map((f) => (f === './' ? f : `./${f}`));
      const version = createHash('sha256').update(unique.join('|')).digest('hex').slice(0, 12);
      const source = readFileSync('sw-template.js', 'utf8')
        .replace('__VERSION__', version)
        .replace('__PRECACHE__', JSON.stringify(unique, null, 2));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}

// Versionsangabe für die App (Bauzeitpunkt, deutsche Zeit)
const appVersion = new Intl.DateTimeFormat('de-DE', {
  timeZone: 'Europe/Berlin', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
}).format(new Date()).replace(',', '');

export default defineConfig({
  base: './',
  define: { __APP_VERSION__: JSON.stringify(appVersion) },
  plugins: [serviceWorker()],
  build: { assetsInlineLimit: 0, target: 'safari15' },
  test: { environment: 'node' },
});
