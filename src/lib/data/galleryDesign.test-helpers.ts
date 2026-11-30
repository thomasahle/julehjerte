/**
 * The `fetch` a page's `load` is given, for the tests: it answers for the
 * gallery designs' own files (src/routes/data/design) from the data itself,
 * and with 404 for anything else.
 */
import { getGalleryDesign } from './heartDesigns';

export const designFetch = (async (input: RequestInfo | URL) => {
	const id = /^\/data\/design\/(.+)\.json$/.exec(String(input))?.[1];
	const design = id ? getGalleryDesign(id) : null;
	return design ? new Response(JSON.stringify(design), { headers: { 'content-type': 'application/json' } }) : new Response('', { status: 404 });
}) as typeof fetch;
