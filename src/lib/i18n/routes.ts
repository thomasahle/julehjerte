import { base } from '$app/paths';
import { langFromPathname } from './index';
import type { Language } from './translations';

/**
 * The site's URLs in both languages, in one place.
 *
 * Danish is the default and has no prefix; English lives under /en/. Most pages
 * mirror by prefixing (/editor/ ↔ /en/editor/), but the guide and about pages
 * have different slugs per language (/saadan-goer-du/ ↔ /en/how-to/), so the old
 * "slice /en off the pathname" trick produces wrong URLs for them. Everything
 * that maps a URL from one language to the other — the language toggle, the
 * hreflang alternates in the root layout and the sitemap — must go through this
 * module.
 *
 * Paths here are root-absolute and always end in a slash (trailingSlash =
 * 'always'). They do NOT include SvelteKit's `base`; use href()/heartHref() for
 * link targets, and the raw paths for absolute URLs built from SITE_URL.
 */
export type RouteKey = 'home' | 'generator' | 'editor' | 'paint' | 'howTo' | 'about' | 'history' | 'maths' | 'statistics' | 'archive';

export const ROUTES: Record<RouteKey, Record<Language, string>> = {
	home: { da: '/', en: '/en/' },
	generator: { da: '/design/', en: '/en/design/' },
	editor: { da: '/editor/', en: '/en/editor/' },
	// The editor's second mode (docs/redesign/PAINT.md §1). Its two slugs differ,
	// so it lives outside [[lang=lang]] and every language link goes through here.
	paint: { da: '/editor/mal/', en: '/en/editor/paint/' },
	howTo: { da: '/saadan-goer-du/', en: '/en/how-to/' },
	about: { da: '/om/', en: '/en/about/' },
	history: { da: '/historie/', en: '/en/history/' },
	maths: { da: '/matematikken/', en: '/en/maths/' },
	statistics: { da: '/statistik-2026/', en: '/en/statistics-2026/' },
	archive: { da: '/all/', en: '/en/all/' }
};

export const ROUTE_KEYS = Object.keys(ROUTES) as RouteKey[];

const LANGUAGES: Language[] = ['da', 'en'];

/** The path of a known page, without `base`. */
export function path(key: RouteKey, lang: Language): string {
	return ROUTES[key][lang];
}

/** The path of a known page as a link target (i.e. with `base` applied). */
export function href(key: RouteKey, lang: Language): string {
	return `${base}${ROUTES[key][lang]}`;
}

/** /hjerte/<id>/ in the given language, without `base`. */
export function heartPath(id: string, lang: Language): string {
	return `${lang === 'en' ? '/en' : ''}/hjerte/${id}/`;
}

/** /hjerte/<id>/ as a link target. */
export function heartHref(id: string, lang: Language): string {
	return `${base}${heartPath(id, lang)}`;
}

/**
 * A link to an anchor on the front page, e.g. `/#stjerner` or
 * `/en/#heart-jul`. The detail page and the editor both link back this way.
 */
export function homeAnchorHref(anchor: string, lang: Language): string {
	return `${href('home', lang)}#${anchor}`;
}

/**
 * A link to one gallery category on the front page, e.g. `/#stjerner`.
 * The category ids are the ones in hearts.jsonc and are the same in both
 * languages (klassiske, stjerner, moenstre, fliser, figurer, tekst, hjerter).
 */
export function categoryHref(categoryId: string, lang: Language): string {
	return homeAnchorHref(categoryId, lang);
}

/**
 * A link into the editor, e.g. `/en/editor/?from=jul` — `suffix` is the query
 * string and/or `#design=` fragment the editor reads its input from.
 */
export function editorHref(lang: Language, suffix = ''): string {
	return `${href('editor', lang)}${suffix}`;
}

/** Tegn opened on its Escher tab: `/editor/escher/`, `/en/editor/escher/`. */
export function escherEditorHref(lang: Language): string {
	return `${href('editor', lang)}escher/`;
}

/** Mal opened with its picture import dialog up: `/editor/mal/?import`, `/en/editor/paint/?import`. */
export function paintImportHref(lang: Language): string {
	return `${href('paint', lang)}?import`;
}

/** What the design page makes once past its start, and the last part of its address then. */
export const GENERATOR_MODES = ['figure', 'text'] as const;
export type GeneratorMode = (typeof GENERATOR_MODES)[number];

/** The design page opened on making a figure or a text, e.g. `/design/figure/`; without `mode`, its start. */
export function generatorHref(lang: Language, mode?: GeneratorMode): string {
	return `${href('generator', lang)}${mode ? `${mode}/` : ''}`;
}

export function otherLanguage(lang: Language): Language {
	return lang === 'en' ? 'da' : 'en';
}

function stripBase(pathname: string, basePath = ''): string {
	let p = pathname;
	if (basePath && p.startsWith(basePath)) p = p.slice(basePath.length) || '/';
	if (!p.startsWith('/')) p = `/${p}`;
	return p;
}

function withTrailingSlash(p: string): string {
	return p.endsWith('/') ? p : `${p}/`;
}

/** A page with an address of its own under another: what the design page makes, Tegn's Escher tab. */
export type SubPage = GeneratorMode | 'escher';

/** The page a path under the design page or under Tegn shows, and which of them it is under; null for every other path. */
export function subPageFromPathname(pathname: string, basePath = ''): { key: RouteKey; under: SubPage } | null {
	const p = withTrailingSlash(stripBase(pathname, basePath));
	for (const lang of LANGUAGES) {
		for (const mode of GENERATOR_MODES) if (p === `${ROUTES.generator[lang]}${mode}/`) return { key: 'generator', under: mode };
		if (p === `${ROUTES.editor[lang]}escher/`) return { key: 'editor', under: 'escher' };
	}
	return null;
}

/** The route key a path belongs to, in either language, or null. */
export function routeKeyFromPathname(pathname: string, basePath = ''): RouteKey | null {
	const p = withTrailingSlash(stripBase(pathname, basePath));
	for (const key of ROUTE_KEYS) {
		for (const lang of LANGUAGES) {
			if (ROUTES[key][lang] === p) return key;
		}
	}
	return null;
}

/**
 * The same page in the given language, as a root-absolute path without `base`.
 * Known pages come from the table (so differing slugs are handled); everything
 * else — /hjerte/<id>/ and any future prefixed route — falls back to adding or
 * removing the /en prefix.
 */
export function pathInLanguage(pathname: string, lang: Language, basePath = ''): string {
	const p = withTrailingSlash(stripBase(pathname, basePath));
	const key = routeKeyFromPathname(p);
	if (key) return ROUTES[key][lang];

	const neutral = p === '/en/' ? '/' : p.startsWith('/en/') ? p.slice('/en'.length) : p;
	if (lang === 'da') return neutral;
	return neutral === '/' ? '/en/' : `/en${neutral}`;
}

/** Both language variants of a path, for hreflang/canonical tags and the sitemap. */
export function alternatePaths(pathname: string, basePath = ''): Record<Language, string> {
	return {
		da: pathInLanguage(pathname, 'da', basePath),
		en: pathInLanguage(pathname, 'en', basePath)
	};
}

/**
 * Link target for the language toggle: the current page in the other language,
 * with `base` applied and the current query string and hash carried over.
 */
export function otherLanguageUrl(pathname: string, search = '', hash = '', basePath = base): string {
	const lang = langFromPathname(pathname, basePath);
	return `${basePath}${pathInLanguage(pathname, otherLanguage(lang), basePath)}${search}${hash}`;
}
