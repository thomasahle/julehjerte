// The figures the design page lists before any search (MOTIF_GROUPS in src/lib/generator/catalog.ts), as their
// own small file beside the catalogue: the page shows them from it at once, and fetches the whole catalogue,
// forty times its size, for searching. Run after the catalogue changes (build-outlines.py); a test holds the
// two together (src/lib/generator/improvements.test.ts).
//
//   node scripts/generator/featured.mjs
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const source = await fs.readFile(`${root}src/lib/generator/catalog.ts`, 'utf8');
const groups = /export const MOTIF_GROUPS = \{([\s\S]*?)\n\};/.exec(source);
if (!groups) throw new Error('MOTIF_GROUPS not found in catalog.ts');
const ids = [...groups[1].matchAll(/'([a-z0-9-]+)'/g)].map((m) => m[1]);
const catalog = JSON.parse(await fs.readFile(`${root}static/generator/catalog.json`, 'utf8'));
const byId = new Map(catalog.map((item) => [item.id, item]));
const missing = ids.filter((id) => !byId.has(id));
if (missing.length) throw new Error(`Not in the catalogue: ${missing.join(', ')}`);
await fs.writeFile(`${root}static/generator/featured.json`, JSON.stringify(ids.map((id) => byId.get(id))));
console.log(`${ids.length} figures, ${(await fs.stat(`${root}static/generator/featured.json`)).size} bytes`);
