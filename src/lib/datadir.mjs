// The one place that knows the layout of the data directory (data/README.md). Plain JavaScript, so the loader
// (src/lib/data.ts), the importers (scripts/*.mjs) and astro.config.mjs share it.
import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';

export const DATA = path.resolve(process.env.DATA_DIR ?? 'data');
export const MEDIA = path.join(DATA, 'media');
export const p = (...parts) => path.join(DATA, ...parts);
export const exists = (...parts) => fs.existsSync(p(...parts));
export const readYaml = (...parts) => YAML.parse(fs.readFileSync(p(...parts), 'utf8'));
export const readJson = (...parts) => JSON.parse(fs.readFileSync(p(...parts), 'utf8'));

/** Every location (data/locations/<location>/location.yaml) with its mission folders. */
export function locations() {
  const root = p('locations');
  return fs.readdirSync(root, { withFileTypes: true })
    .filter((d) => d.isDirectory() && fs.existsSync(path.join(root, d.name, 'location.yaml')))
    .map((d) => {
      const loc = { id: d.name, ...readYaml('locations', d.name, 'location.yaml') };
      const missions = fs.readdirSync(path.join(root, d.name), { withFileTypes: true })
        .filter((m) => m.isDirectory() && fs.existsSync(path.join(root, d.name, m.name, 'mission.yaml')))
        .map((m) => ({ folder: m.name, dir: path.join('locations', d.name, m.name), ...readYaml('locations', d.name, m.name, 'mission.yaml') }));
      return { ...loc, missions };
    })
    .sort((a, b) => a.order - b.order);
}

/** Every mission (unit) by its id: { id, dir (relative to data/), location, mission meta }. */
export function units() {
  const out = new Map();
  for (const loc of locations()) {
    for (const m of loc.missions) {
      if (out.has(m.id)) throw new Error(`mission id ${m.id} is used twice (${out.get(m.id).dir}, ${m.dir})`);
      out.set(m.id, { ...m, location: loc });
    }
  }
  return out;
}

/** Game facts shared by every map (data/game/): condition types, rule sets, link types, step warnings. Read at build time; the browser
 *  gets the same object through the virtual module `virtual:hg-game` (src/integrations/data-media.mjs). */
export function loadGame() {
  return {
    conditions: readYaml('game', 'conditions.yaml'),
    rulesets: readYaml('game', 'rulesets.yaml'),
    linkTypes: readYaml('game', 'link-types.yaml'),
    warnings: readYaml('game', 'warnings.yaml'),
    gear: readYaml('game', 'gear.yaml'),
  };
}
