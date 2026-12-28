// The figures, single letters and family words visitors most often made hearts of on the design page, for the
// statistics page:
//
//     node scripts/analytics/favourites.mjs <first day> <last day> > <folder>/favourites.json   (days as YYYYMMDD)
//
// A heart is named after its figure or its text. Only the names asked for here are read: those of the figures on
// the design page's shelf (written as the page writes them, "Kat", so a text KAT is not one), single letters and
// the family words below. What else people wrote, first names above all, never leaves BigQuery.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';

const [, , first, last] = process.argv;
if (!/^\d{8}$/.test(first ?? '') || !/^\d{8}$/.test(last ?? '')) throw new Error('usage: favourites.mjs YYYYMMDD YYYYMMDD');
/** Figures and family words in fewer designs than this are left out. */
const FEWEST = 3;
const FAMILY = 'mor far mormor morfar farmor farfar bedste bedstemor bedstefar oldemor oldefar moster faster onkel søster bror mama papa mom dad mum grandma grandpa'.split(' ');

const server = await createServer({ configFile: false, logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, watch: null, preTransformRequests: false }, optimizeDeps: { noDiscovery: true, include: [] } });
const { MOTIF_GROUPS, motifLabel, motifSource } = await server.ssrLoadModule('/src/lib/generator/catalog.ts');
await server.close();
const catalogue = new Map(JSON.parse(readFileSync('static/generator/catalog.json', 'utf8')).map((item) => [item.id, item]));
const shelf = Object.values(MOTIF_GROUPS).flat().map((id) => catalogue.get(id)).filter(Boolean);
const figureOf = new Map();
for (const item of shelf) for (const lang of ['da', 'en']) if (!figureOf.has(motifLabel(item, lang))) figureOf.set(motifLabel(item, lang), item);

const sql = `
WITH hearts AS (
  SELECT DISTINCT (SELECT value.string_value FROM UNNEST(event_params) WHERE key = 'heart_id') AS id,
    TRIM((SELECT value.string_value FROM UNNEST(event_params) WHERE key = 'heart_name')) AS name
  FROM \`thomasdybdahlahle.analytics_516612715.events_*\`
  WHERE _TABLE_SUFFIX BETWEEN @first AND @last AND event_name = 'download_heart'
), kinds AS (
  SELECT id, CASE
    WHEN name IN UNNEST(@figures) THEN CONCAT('figure:', name)
    WHEN REGEXP_CONTAINS(name, r'^\\p{L}$') THEN CONCAT('letter:', UPPER(name))
    WHEN LOWER(name) IN UNNEST(@family) THEN CONCAT('family:', LOWER(name)) END AS kind
  FROM hearts WHERE STARTS_WITH(id, 'user-')
)
SELECT kind, COUNT(DISTINCT id) AS designs FROM kinds WHERE kind IS NOT NULL GROUP BY kind`;
const rows = JSON.parse(execFileSync('bq', ['query', '--quiet', '--project_id=thomasdybdahlahle', '--use_legacy_sql=false', '--format=json', '--max_rows=1000',
	`--parameter=first:STRING:${first}`, `--parameter=last:STRING:${last}`,
	`--parameter=figures:ARRAY<STRING>:${JSON.stringify([...figureOf.keys()])}`, `--parameter=family:ARRAY<STRING>:${JSON.stringify(FAMILY)}`, sql], { encoding: 'utf8' }));

const figures = new Map(), letters = [], family = [];
for (const { kind, designs } of rows) {
	const [group, name] = kind.split(/:(.*)/s), n = Number(designs);
	if (group === 'figure') figures.set(figureOf.get(name), (figures.get(figureOf.get(name)) ?? 0) + n);
	else if (group === 'letter') letters.push({ letter: name, designs: n });
	else if (n >= FEWEST) family.push({ word: name, designs: n });
}
console.log(JSON.stringify({
	figures: [...figures].filter(([, n]) => n >= FEWEST).sort((a, b) => b[1] - a[1] || a[0].id.localeCompare(b[0].id))
		.map(([item, designs]) => ({ id: item.id, da: motifLabel(item, 'da'), en: motifLabel(item, 'en'), source: motifSource(item), designs, box: item.box, art: item.art })),
	letters: letters.sort((a, b) => a.letter.localeCompare(b.letter, 'da')),
	family: family.sort((a, b) => b.designs - a.designs || a.word.localeCompare(b.word, 'da'))
}));
