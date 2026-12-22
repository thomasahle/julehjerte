import { redirect } from '@sveltejs/kit';
import type { PageLoad } from './$types';
import heartMeta from '$lib/data/heart-meta.json';
import { ALL_HEART_IDS, categoryOfHeart, siblingHeartIds, type CategoryId } from '$lib/data/categories';
import { fetchGalleryDesign } from '$lib/data/galleryDesign';
import type { DifficultyLevel } from '$lib/utils/difficulty';
import type { HeartDesign, HeartNames } from '$lib/types/heart';
import { heartName } from '$lib/utils/heartName';
import { SHARED_HEART_ID } from '$lib/utils/shareDesign';
import { langFromParam } from '$lib/i18n';
import { heartPath } from '$lib/i18n/routes';
import type { WeaveFilmEntry } from '$lib/weave/film';

export const prerender = true;

/** `credit`: who took the photo, where we know it (src/lib/data/photo-credits.json). */
export type HeartPhoto = { src: string; width: number; height: number; credit?: string };

// Build-time metadata for a gallery heart (see scripts/generate-heart-data.mjs).
export type HeartMeta = {
	name: string;
	/** The name per site language, when the SVG has one; resolve with `heartName`. */
	names?: HeartNames;
	author: string | null;
	authorUrl: string | null;
	publisher: string | null;
	publisherUrl: string | null;
	source: string | null;
	date: string | null;
	description: string | null;
	gridSize: { x: number; y: number };
	difficulty: DifficultyLevel;
	symmetry: {
		isClassic: boolean;
		curveSymmetry: boolean;
		lobeSymmetry: boolean;
		mirrorSymmetry: boolean;
		sharedTemplate: boolean;
	};
	photo: HeartPhoto | null;
	/** The heart's weaving film, when one has been made of it as it is drawn now (scripts/weave). */
	film: WeaveFilmEntry | null;
};

/** One entry in the detail page's "Flere {kategori}" row. */
export type RelatedHeart = { id: string; name: string; design: HeartDesign };

/**
 * How many siblings the related row shows. The row is one line of the
 * `minmax(150px, 1fr)` grid on a 1280 px column, and the "Se alle N {kategori}"
 * link next to the heading leads to the rest — docs/redesign/DESIGN.md §4.
 */
const RELATED_LIMIT = 6;

/**
 * Hearts that have left the gallery while links to them are still out, and the heart each
 * address goes on to. Kogle left on 2026-10-27, after its Pin was made ($lib/pinterest); the
 * Pin's link now reaches the gallery's pinecone heart. Prerendered, each is a small page
 * that forwards the browser. Sprossevindue was Superellipser's first name, for a day.
 */
const MOVED_HEARTS: Record<string, string> = { kogle: 'amy-pinecone', sprossevindue: 'superellipser', roserude: 'amy-rosette' };

const HEART_META = heartMeta as Record<string, HeartMeta>;

// Generate all possible heart page URLs for prerendering
export function entries() {
	// Generate entries for both languages (da = default/no lang, en). /hjerte/delt/
	// renders a user heart shared in the URL fragment (see $lib/utils/shareDesign).
	const ids = [...ALL_HEART_IDS, SHARED_HEART_ID, ...Object.keys(MOVED_HEARTS)];
	return [
		...ids.map((id) => ({ lang: undefined, id })), // Danish (default)
		...ids.map((id) => ({ lang: 'en', id })) // English
	];
}

// Gallery hearts get their metadata and precomputed design at build time so the
// prerendered HTML has the real title, description, header and preview. User-created
// hearts (localStorage) have neither here and are loaded entirely in the browser.
//
// The related row is resolved here too — categoryOfHeart()/siblingHeartIds() are
// synchronous lookups over hearts.jsonc — so "Flere {kategori}" is in the
// prerendered HTML and its links are crawlable.
export const load: PageLoad = async ({ params, fetch }) => {
	// The designs of this heart and of its row, each from a file of its own ($lib/data/galleryDesign):
	// all the gallery's designs together are 1.2 MB of script, which this page does not need.
	// Same reason: 55 hearts × two languages of prose (heart-descriptions.json)
	// belong in that chunk, not in the bundle every page of the site loads.
	const { heartDescription } = await import('$lib/data/heartDescriptions');

	const lang = langFromParam(params.lang);
	const movedTo = MOVED_HEARTS[params.id];
	if (movedTo) redirect(308, heartPath(movedTo, lang));
	const category = categoryOfHeart(params.id);
	const [own, ...siblings] = await Promise.all(
		[params.id, ...siblingHeartIds(params.id).slice(0, RELATED_LIMIT)].map((id) => fetchGalleryDesign(fetch, id))
	);
	const related: RelatedHeart[] = [];
	for (const [k, id] of siblingHeartIds(params.id).slice(0, RELATED_LIMIT).entries()) {
		const design = siblings[k];
		if (design) related.push({ id, name: HEART_META[id] ? heartName(HEART_META[id], lang) : id, design });
	}

	return {
		meta: HEART_META[params.id] ?? null,
		design: own ?? null,
		/**
		 * The written paragraph for a gallery heart, already in the language of this
		 * URL — `/hjerte/<id>/` is Danish and `/en/hjerte/<id>/` English, and both are
		 * prerendered, so only the one language ends up in each page's data. `null`
		 * for a user's own or a shared heart; those show what their maker typed.
		 */
		description: heartDescription(params.id, lang),
		shared: params.id === SHARED_HEART_ID,
		/** The gallery category this heart is in — null for user/shared hearts. */
		categoryId: (category?.id ?? null) as CategoryId | null,
		/** How many hearts that category holds in total (for "Se alle N …"). */
		categoryCount: category?.hearts.length ?? 0,
		related
	};
};
