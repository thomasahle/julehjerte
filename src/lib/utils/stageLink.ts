/**
 * The heart page's address names the view its stage shows: `…/hjerte/stjerne/#film`.
 * A heart sent by link already keeps its design there (`#design=…`), so on such a
 * page the view is one more field: `#design=…&view=film`.
 */
export const STAGE_VIEWS = ['mine', 'heart', 'photo', 'template', 'film'] as const;
export type StageView = (typeof STAGE_VIEWS)[number];

function isView(word: string | null): word is StageView {
	return (STAGE_VIEWS as readonly string[]).includes(word ?? '');
}

/** The view a hash asks for, or null where it names none. */
export function stageViewFromHash(hash: string): StageView | null {
	const body = hash.replace(/^#/, '');
	const word = body.includes('=') ? new URLSearchParams(body).get('view') : body;
	return isView(word) ? word : null;
}

/**
 * The hash that names `view` (null: none, the page's own first view), keeping
 * whatever else the hash holds. An anchor that is not a view is replaced.
 */
export function hashWithStageView(hash: string, view: StageView | null): string {
	const body = hash.replace(/^#/, '');
	if (!body.includes('=')) return view ? `#${view}` : '';
	// Not through URLSearchParams.toString(): a design's payload stays as it was written.
	const fields = body.split('&').filter((field) => field && !field.startsWith('view='));
	if (view) fields.push(`view=${view}`);
	return fields.length ? `#${fields.join('&')}` : '';
}
