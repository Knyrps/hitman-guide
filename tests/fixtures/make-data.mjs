// Builds a data directory for the feature tests: the real game facts, profiles and media, plus ONE mission,
// whittleton-creek-escalations, whose guide is replaced by tests/fixtures/features/guide.yaml. That guide carries the
// examples of every optional schema feature (data/README.md); the real guide in data/ stays untouched.
//   node tests/fixtures/make-data.mjs <out-dir>
//   DATA_DIR=<out-dir> npx astro build --outDir <site-dir>            (and PROFILE=new-player for the second build)
import fs from 'node:fs';
import path from 'node:path';

const out = path.resolve(process.argv[2] ?? 'tests/fixtures/.data');
const src = path.resolve('data');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
fs.cpSync(path.join(src, 'game'), path.join(out, 'game'), { recursive: true });
fs.cpSync(path.join(src, 'profiles'), path.join(out, 'profiles'), { recursive: true });
fs.symlinkSync(path.join(src, 'media'), path.join(out, 'media'));
const loc = path.join('locations', 'whittleton-creek');
fs.mkdirSync(path.join(out, loc), { recursive: true });
fs.copyFileSync(path.join(src, loc, 'location.yaml'), path.join(out, loc, 'location.yaml'));
fs.cpSync(path.join(src, loc, 'escalations'), path.join(out, loc, 'escalations'), { recursive: true });
fs.copyFileSync(path.resolve('tests/fixtures/features/guide.yaml'), path.join(out, loc, 'escalations', 'guide.yaml'));
// Achievements name other units; the fixture has only this one, and a missing unit is simply not linked.
console.log(`fixture data directory: ${out}`);
