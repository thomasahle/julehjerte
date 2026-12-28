/**
 * Heart pages' meta descriptions: every gallery heart's, in both languages,
 * fits in a search result, and is built from whole sentences where it can be.
 */
import { describe, expect, it } from 'vitest';
import heartMeta from '$lib/data/heart-meta.json';
import { ALL_HEART_IDS } from '$lib/data/categories';
import { heartDescription } from '$lib/data/heartDescriptions';
import { META_DESCRIPTION_MAX, heartMetaDescription, pageDescription, pageTitle, siteMetaDescription } from './seo';
import { ROUTES, subPageFromPathname } from '$lib/i18n/routes';
import { t, type Language } from '$lib/i18n';

type Meta = { name: string; gridSize: { x: number; y: number } };
const META = heartMeta as unknown as Record<string, Meta>;
const IDS = ALL_HEART_IDS;
const LANGS: Language[] = ['da', 'en'];

/** What the heart page passes for a gallery heart. */
function describeHeart(id: string, lang: Language): string {
	const meta = META[id];
	return heartMetaDescription(
		{ name: meta.name, x: meta.gridSize.x, y: meta.gridSize.y },
		heartDescription(id, lang),
		lang
	);
}

describe('heartMetaDescription', () => {
	it('covers the gallery', () => {
		expect(IDS.length).toBeGreaterThan(40);
		for (const id of IDS) expect(META[id], id).toBeDefined();
	});

	it.each(LANGS)('keeps every gallery heart within 160 characters (%s)', (lang) => {
		const tooLong = IDS.map((id) => [id, describeHeart(id, lang)] as const).filter(
			([, d]) => d.length > 160
		);
		expect(tooLong).toEqual([]);
		for (const id of IDS) expect(describeHeart(id, lang).length).toBeLessThanOrEqual(META_DESCRIPTION_MAX);
	});

	it.each(LANGS)('starts with the intro and keeps a whole first sentence where one fits (%s)', (lang) => {
		for (const id of IDS) {
			const meta = META[id];
			const intro = t('heartMetaDescription', lang, { name: meta.name, ...meta.gridSize });
			const out = describeHeart(id, lang);
			expect(out.startsWith(intro), id).toBe(true);
			expect(out, id).toMatch(/[.!?…]$/);
		}
	});

	it('uses whole sentences and the download line when they fit', () => {
		const out = heartMetaDescription({ name: 'Jul', x: 3, y: 3 }, 'Et kort hjerte. Let at klippe.', 'da');
		expect(out).toBe(
			`${t('heartMetaDescription', 'da', { name: 'Jul', x: 3, y: 3 })} Et kort hjerte. Let at klippe. ${t('heartMetaDownload', 'da')}`
		);
	});

	it('drops the download line before a sentence about the heart', () => {
		const heart = { name: 'Jul', x: 3, y: 3 };
		const intro = t('heartMetaDescription', 'da', heart);
		const download = t('heartMetaDownload', 'da');
		// One sentence that fits only without the download line.
		const room = META_DESCRIPTION_MAX - intro.length - 1;
		const sentence = `${'a'.repeat(room - 1)}.`;
		expect(heartMetaDescription(heart, sentence, 'da')).toBe(`${intro} ${sentence}`);
		expect(heartMetaDescription(heart, sentence, 'da')).not.toContain(download);
	});

	it('cuts a first sentence that does not fit at a word, with an ellipsis', () => {
		const heart = { name: 'Jul', x: 3, y: 3 };
		const long = `${'ord '.repeat(60).trim()}. Kort.`;
		const out = heartMetaDescription(heart, long, 'en');
		expect(out.length).toBeLessThanOrEqual(META_DESCRIPTION_MAX);
		expect(out.endsWith('ord…')).toBe(true);
	});

	it('keeps intro and download line for a heart without prose', () => {
		const heart = { name: 'Mit hjerte', x: 4, y: 4 };
		expect(heartMetaDescription(heart, null, 'da')).toBe(
			`${t('heartMetaDescription', 'da', heart)} ${t('heartMetaDownload', 'da')}`
		);
		expect(heartMetaDescription({ ...heart, name: 'x'.repeat(300) }, null, 'da').length).toBeLessThanOrEqual(
			META_DESCRIPTION_MAX
		);
	});
});

describe('page titles', () => {
	it('tell the pages apart: no two share one, in either language', () => {
		// Tegn and the design page were both "Design dit eget hjerte" until the user chose to rename Tegn's (2026-11-30).
		for (const lang of ['da', 'en'] as const) {
			const titles = (['home', 'generator', 'editor', 'paint', 'howTo', 'history', 'maths', 'statistics', 'about', 'archive'] as const).map((route) => pageTitle(route, lang));
			expect(new Set(titles).size, titles.join(' / ')).toBe(titles.length);
		}
		expect(pageTitle('editor', 'da')).toBe('Tegn dit eget hjerte | Juleflet');
		expect(pageTitle('editor', 'en')).toBe('Draw your own heart | Juleflet');
	});
});

describe('every page description', () => {
	it('fits what a search result shows, in both languages', () => {
		// A longer one is cut off with an ellipsis in a search result (the history page's was, at 192 characters).
		for (const lang of ['da', 'en'] as const) {
			for (const route of ['home', 'generator', 'editor', 'howTo', 'history', 'maths', 'statistics', 'about', 'archive'] as const) {
				expect(pageDescription(route, lang).length, `${route} ${lang}`).toBeLessThanOrEqual(META_DESCRIPTION_MAX);
			}
		}
	});
});

describe('the front page description', () => {
	it('fits what a search result shows', () => {
		for (const lang of ['da', 'en'] as const) expect(siteMetaDescription(lang).length).toBeLessThanOrEqual(META_DESCRIPTION_MAX);
	});
});

describe('pages with an address under another page', () => {
	// The design page making a figure or a text, and Tegn on its Escher tab, each have a canonical address:
	// each gets a title and a description of its own, not its parent's and not the front page's.
	const pages = [
		{ path: 'figure/', parent: 'generator', under: 'figure' },
		{ path: 'text/', parent: 'generator', under: 'text' },
		{ path: 'escher/', parent: 'editor', under: 'escher' }
	] as const;

	it('are told from their addresses in both languages, and no other address is', () => {
		for (const lang of ['da', 'en'] as const) {
			for (const { path, parent, under } of pages) expect(subPageFromPathname(`${ROUTES[parent][lang]}${path}`)).toEqual({ key: parent, under });
			for (const key of ['home', 'generator', 'editor', 'paint'] as const) expect(subPageFromPathname(ROUTES[key][lang])).toBeNull();
		}
		expect(subPageFromPathname('/hjerte/figure/')).toBeNull();
	});

	it('have titles and descriptions of their own that fit a search result', () => {
		for (const lang of ['da', 'en'] as Language[]) {
			const titles = new Set([pageTitle('home', lang), pageTitle('generator', lang), pageTitle('editor', lang)]);
			const descriptions = new Set([siteMetaDescription(lang), pageDescription('generator', lang), pageDescription('editor', lang)]);
			for (const { parent, under } of pages) {
				const title = pageTitle(parent, lang, under), description = pageDescription(parent, lang, under);
				expect(titles.has(title), title).toBe(false);
				expect(descriptions.has(description), description).toBe(false);
				expect(description.length, description).toBeLessThanOrEqual(META_DESCRIPTION_MAX);
				titles.add(title); descriptions.add(description);
			}
		}
	});
});
