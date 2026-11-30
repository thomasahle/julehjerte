/**
 * A gallery heart's design fetched by itself (src/routes/data/design), for a
 * page that shows a few hearts and should not load all hundred
 * ($lib/data/heartDesigns is 1.2 MB of script).
 *
 * Called from a page's `load` with the `fetch` it is given: what is fetched
 * while the page is prerendered is written into its HTML, so the page as it
 * arrives asks for nothing; going on to another heart asks for that heart's
 * files. The address is from the site's root: a prerendered page's `base` is a
 * relative path, and the same address has to be asked for in the browser for
 * what the HTML carries to be found.
 */
import { ALL_HEART_IDS } from '$lib/data/categories';
import type { HeartDesign } from '$lib/types/heart';

/** Where a gallery heart's design is. */
export const galleryDesignPath = (id: string) => `/data/design/${id}.json`;

/** The design of a gallery heart; null for an id that is none (a visitor's own heart, a shared one). */
export async function fetchGalleryDesign(fetch: typeof globalThis.fetch, id: string): Promise<HeartDesign | null> {
	if (!ALL_HEART_IDS.includes(id)) return null;
	const response = await fetch(galleryDesignPath(id));
	return response.ok ? ((await response.json()) as HeartDesign) : null;
}
