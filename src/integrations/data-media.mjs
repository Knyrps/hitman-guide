// Serves data/media/ as if it were part of public/: in `astro dev` through a middleware, in `astro build` by copying it
// into the output folder once the pages are written (so `astro preview` and GitHub Pages serve it too). A file at
// data/media/img/wiki/x.webp is served at <base>img/wiki/x.webp. Application assets (CSS, fonts, interface icons) stay in public/.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MEDIA, DATA, loadGame } from '../lib/datadir.mjs';

const TYPES = { '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.svg': 'image/svg+xml' };

export default function dataMedia() {
  let base = '/';
  return {
    name: 'data-media',
    hooks: {
      'astro:config:setup': ({ updateConfig }) => updateConfig({ vite: { plugins: [gameModule()] } }),
      'astro:config:done': ({ config }) => { base = config.base.replace(/\/?$/, '/'); },
      'astro:server:setup': ({ server }) => {
        server.middlewares.use((req, res, next) => {
          let u = decodeURIComponent((req.url ?? '').split('?')[0]);
          if (u.startsWith(base)) u = '/' + u.slice(base.length);
          const file = path.join(MEDIA, u);
          if (!file.startsWith(MEDIA + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return next();
          res.setHeader('Content-Type', TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream');
          fs.createReadStream(file).pipe(res);
        });
      },
      'astro:build:done': ({ dir }) => {
        const out = fileURLToPath(dir);
        // A file that public/ already put there wins; the two folders hold different files (README of data/).
        fs.cpSync(MEDIA, out, { recursive: true, force: false, dereference: true });
      },
    },
  };
}

// `import GAME from 'virtual:hg-game'` in browser code: the game facts of data/game/ as one JSON object, built in.
function gameModule() {
  const ID = 'virtual:hg-game', RID = '\0' + ID;
  return {
    name: 'hg-game',
    resolveId: (id) => (id === ID ? RID : undefined),
    load(id) {
      if (id !== RID) return undefined;
      for (const f of ['conditions.yaml', 'rulesets.yaml', 'link-types.yaml', 'warnings.yaml']) this.addWatchFile(path.join(DATA, 'game', f));
      return `export default ${JSON.stringify(loadGame())};`;
    },
  };
}
