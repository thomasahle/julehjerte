/**
 * One gallery heart's design as a file of its own, /data/design/<id>.json,
 * written by the build: what `getGalleryDesign` returns for it.
 *
 * The heart page shows one heart and a row of six more. All hundred designs
 * together are 1.2 MB of script (226 KB as sent), which the page used to load
 * for those seven; it asks for these files instead ($lib/data/galleryDesign).
 */
import { error, json } from '@sveltejs/kit';
import { ALL_HEART_IDS } from '$lib/data/categories';
import { getGalleryDesign } from '$lib/data/heartDesigns';
import type { EntryGenerator, RequestHandler } from './$types';

export const prerender = true;

export const entries: EntryGenerator = () => ALL_HEART_IDS.map((id) => ({ file: `${id}.json` }));

export const GET: RequestHandler = ({ params }) => {
	const id = params.file.endsWith('.json') ? params.file.slice(0, -5) : '';
	const design = ALL_HEART_IDS.includes(id) ? getGalleryDesign(id) : null;
	if (!design) error(404, 'No such heart');
	return json(design);
};
