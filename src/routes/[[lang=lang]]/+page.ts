import type { PageLoad } from './$types';
import { browser } from '$app/environment';
import heartCards from '$lib/data/heart-cards.json';
import { appHasStarted } from '$lib/hydration';
import { CLAIM_PRERENDERED, type GalleryHeart } from '$lib/front/galleryHearts';
import { HERO_HEART_IDS, HERO_HEART_IDS_MOBILE, HERO_HEART_IDS_WIDE } from '$lib/utils/randomHearts';
import { HERO_PICKS_ATTRIBUTE, heroBootstrapScript } from '$lib/front/heroBootstrap';
import { strandBootstrapScript } from '$lib/front/strandBootstrap';
import {
	LEVELS,
	LEVEL_LABEL_KEYS,
	LEVEL_PARAM,
	LEVEL_SLUGS,
	LEVEL_STORAGE_KEY
} from '$lib/front/levelFilter';
import { CATEGORIES, categoryTitle } from '$lib/data/categories';
import { USER_COLLECTION_KEY } from '$lib/stores/collection';
import { langFromParam, t } from '$lib/i18n';
import type { HeartDesign, HeartNames } from '$lib/types/heart';
import { heartName } from '$lib/utils/heartName';
import type { DifficultyLevel } from '$lib/utils/difficulty';

// Enable SSR for meta tags (crawlers need them in initial HTML)
export const prerender = true;
export const ssr = true;

// name (and the name per language) + difficulty per gallery heart, generated
// alongside heart-meta.json. It
// is the only thing about a heart the front page downloads, so it is its own
// file: heart-meta.json carries seven more fields the gallery never shows.
const CARDS = heartCards as Record<string, { name: string; names?: HeartNames; difficulty: DifficultyLevel }>;

/**
 * The front page's hearts.
 *
 * The gallery is 38 finished heart SVGs and they are all in the prerendered
 * HTML, so this load function's job in the browser is mostly to *not* fetch
 * anything: the hearts' geometry is 295 KB and the browser has no use for a
 * drawing it is already showing. See $lib/front/galleryHearts.
 *
 * That leaves three cases, and `browser` alone tells apart only the first:
 *
 *   prerendering  draw every heart once, here, and hand the cards their SVG as
 *                 a string. The heart data is imported lazily so its 1.2 MB
 *                 stays in a chunk of its own, which the browser never asks for.
 *   hydrating     hand the cards CLAIM_PRERENDERED instead: the SVGs in the
 *                 HTML are adopted as they are and nothing is rebuilt. The hero
 *                 is read back out of the DOM, because the inline bootstrap has
 *                 already chosen its hearts (see $lib/front/heroBootstrap).
 *   navigating    a client-side navigation to the front page: none of that HTML
 *                 exists, so the hearts have to be drawn after all and the
 *                 designs are fetched like before.
 */
/** The hearts the hero's three layouts are prerendered with. */
const PRERENDERED_HERO: Record<'desktop' | 'wide' | 'mobile', string[]> = {
	desktop: [...HERO_HEART_IDS],
	wide: [...HERO_HEART_IDS_WIDE],
	mobile: [...HERO_HEART_IDS_MOBILE]
};

export const load: PageLoad = async ({ params }) => {
	const indexCategories = CATEGORIES.map(({ id, hearts }) => ({ id, hearts }));
	const ids = indexCategories.flatMap((category) => category.hearts);
	const lang = langFromParam(params.lang);

	// What a card shows besides the heart: its name in this page's language and
	// its difficulty. The
	// difficulty used to be computed from the geometry, which is exactly what is
	// no longer downloaded, so it is read off the build-time data instead.
	const hearts: Record<string, GalleryHeart> = {};
	for (const id of ids) {
		const card = CARDS[id];
		if (card) hearts[id] = { id, name: heartName(card, lang), difficulty: card.difficulty };
	}

	if (!browser) {
		const { getGalleryDesign } = await import('$lib/data/heartDesigns');
		const { renderHeartSvg } = await import('$lib/rendering/prerenderHeart');

		const markup: Record<string, string> = {};
		for (const id of ids) {
			const design = getGalleryDesign(id);
			if (design) markup[id] = renderHeartSvg(design, `card-${id}`);
		}
		// The hero's own copies: same hearts, but PaperHeartSVG's clip-path ids are
		// document-global, so each slot needs its own. Only a visitor without
		// JavaScript ever sees these — the bootstrap script replaces them.
		const heroSlot = (id: string, idPrefix: string) => {
			const design = getGalleryDesign(id);
			return design ? renderHeartSvg(design, idPrefix) : undefined;
		};

		return {
			indexCategories,
			hearts,
			markup,
			designs: null,
			heroIds: PRERENDERED_HERO,
			heroMarkup: {
				desktop: HERO_HEART_IDS.map((id, i) => heroSlot(id, `hero-d-${i}-${id}`)),
				wide: HERO_HEART_IDS_WIDE.map((id, i) => heroSlot(id, `hero-w-${i}-${id}`)),
				mobile: HERO_HEART_IDS_MOBILE.map((id, i) => heroSlot(id, `hero-m-${i}-${id}`))
			},
			// The label still carries its {name} placeholder; the script fills in
			// whichever heart it hangs in the slot.
			heroScript: heroBootstrapScript(t('heroGoToHeart', lang)) as string | null,
			// Lays the gallery out on the hill line before it paints (desktop only).
			strandScript: strandBootstrapScript({
				// The bar's chips: the categories with hearts, counted as the gallery counts them.
				categories: indexCategories
					.map((category) => {
						const shown = category.hearts.filter((id) => id in hearts);
						return {
							id: category.id,
							title: categoryTitle(category.id, lang),
							count: shown.length,
							levels: shown.map((id) => hearts[id].difficulty),
							hearts: shown
						};
					})
					.filter((category) => category.count > 0),
				// The difficulty filter's chip, and its menu's levels: one per level some gallery heart has.
				filter: {
					label: t('difficulty', lang),
					levels: LEVELS.filter((level) => ids.some((id) => hearts[id]?.difficulty === level)).map(
						(level) => ({
							level,
							slug: LEVEL_SLUGS[level],
							label: t(LEVEL_LABEL_KEYS[level], lang)
						})
					),
					param: LEVEL_PARAM,
					storageKey: LEVEL_STORAGE_KEY
				},
				mine: t('categoryMine', lang),
				download: t('printSelected', lang),
				storageKey: USER_COLLECTION_KEY
			}) as string | null
		};
	}

	if (appHasStarted()) {
		const { getGalleryDesign } = await import('$lib/data/heartDesigns');
		const designs: Record<string, HeartDesign> = {};
		for (const id of ids) {
			const design = getGalleryDesign(id);
			if (design) designs[id] = design;
		}
		return {
			indexCategories,
			hearts,
			markup: null,
			designs,
			heroIds: PRERENDERED_HERO,
			heroMarkup: null,
			heroScript: null as string | null,
			strandScript: null as string | null
		};
	}

	// The bootstrap script ran while the page parsed and left its draw on the
	// root element. Rendering those hearts rather than the prerendered ones is
	// what keeps hydration from writing the wrong card link back over each slot.
	const picked = (document.documentElement.getAttribute(HERO_PICKS_ATTRIBUTE) ?? '')
		.split(' ')
		.filter((id) => id in hearts);
	// Every layout shows the first hearts of the same draw.
	const heroIds =
		picked.length === HERO_HEART_IDS_WIDE.length
			? {
					desktop: picked.slice(0, HERO_HEART_IDS.length),
					wide: picked,
					mobile: picked.slice(0, HERO_HEART_IDS_MOBILE.length)
				}
			: PRERENDERED_HERO;
	const claimed = Object.fromEntries(ids.map((id) => [id, CLAIM_PRERENDERED]));

	return {
		indexCategories,
		hearts,
		markup: claimed,
		designs: null,
		heroIds,
		heroMarkup: {
			desktop: HERO_HEART_IDS.map(() => CLAIM_PRERENDERED),
			wide: HERO_HEART_IDS_WIDE.map(() => CLAIM_PRERENDERED),
			mobile: HERO_HEART_IDS_MOBILE.map(() => CLAIM_PRERENDERED)
		},
		heroScript: null as string | null,
		strandScript: null as string | null
	};
};
