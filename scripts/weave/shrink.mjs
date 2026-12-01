#!/usr/bin/env node
/**
 * Write the films' recordings small, in place: each recording still as pack.py wrote it ('JHB1')
 * goes through repack.mjs, and scripts/weave/films.json gets its new version and size. Seconds
 * a film. Afterwards "npm run generate:heart-data" tells the pages.
 *
 *   node scripts/weave/shrink.mjs                  every film in films.json
 *   node scripts/weave/shrink.mjs jul-tern …       these hearts' films
 *   --under BYTES   keep fewer frames in a film (every 2nd, 3rd, 4th, 6th, 8th) until it is under this
 *   --dry           say what would be written; change nothing
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FILMS_DIR, readFilms, writeFilms } from './films-data.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '../..');
const args = process.argv.slice(2);
const flag = (name) => { const at = args.indexOf(name); if (at < 0) return false; args.splice(at, 1); return true; };
const option = (name) => { const at = args.indexOf(name); return at < 0 ? null : args.splice(at, 2)[1]; };
const dry = flag('--dry'), under = option('--under');
const films = readFilms(root), ids = args.length ? args : Object.keys(films).sort();
let before = 0, after = 0, written = 0;
for (const id of ids) {
  const entry = films[id], file = path.join(root, FILMS_DIR, `${id}.jhb`);
  if (!entry || !fs.existsSync(file)) { if (args.length) console.log(`${id}: no film`); continue; }
  const fd = fs.openSync(file, 'r'), magic = Buffer.alloc(4);
  fs.readSync(fd, magic, 0, 4, 0);
  fs.closeSync(fd);
  if (magic.toString('latin1') !== 'JHB1') { console.log(`${id}: small already`); continue; }
  if (fs.statSync(file).size !== entry.bytes) { console.log(`${id}: its recording is not the one films.json lists; left alone`); continue; }
  const fresh = `${file}.small`;
  const run = spawnSync(process.execPath, [path.join(here, 'repack.mjs'), file, fresh, ...(under ? ['--under', under] : [])], { encoding: 'utf8' });
  if (run.status !== 0) { fs.rmSync(fresh, { force: true }); console.log(`${id}: ${run.stderr.trim().split('\n').pop()}`); process.exitCode = 1; continue; }
  const bytes = fs.statSync(fresh).size, frames = / -> (\d+) frames/.exec(run.stdout)?.[1];
  console.log(`${id}: ${entry.bytes} -> ${bytes} bytes, ${frames} frames`);
  before += entry.bytes; after += bytes; written++;
  if (dry) { fs.rmSync(fresh); continue; }
  films[id] = { ...entry, v: createHash('sha256').update(fs.readFileSync(fresh)).digest('hex').slice(0, 10), bytes };
  fs.renameSync(fresh, file);
}
if (!dry && written) writeFilms(root, films);
console.log(`${written} films, ${(before / 1e6).toFixed(1)} MB -> ${(after / 1e6).toFixed(1)} MB${dry ? ' (nothing written)' : written ? '; now run "npm run generate:heart-data"' : ''}`);
