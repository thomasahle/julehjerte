/**
 * The hearts of the statistics page ($lib/pages/StatisticsPage), handed over as the front page hands over
 * the gallery's (see its +page.ts and $lib/front/galleryHearts): drawn once, while prerendering; adopted as
 * they stand when the browser takes the page over; drawn from their designs after a client-side navigation.
 */
import { browser } from '$app/environment';
import { CLAIM_PRERENDERED } from '$lib/front/galleryHearts';
import { appHasStarted } from '$lib/hydration';
import type { HeartDesign } from '$lib/types/heart';
import { STATISTICS } from './statistics';

export interface StatisticsHearts {
	/** Each heart's SVG, when it is in the prerendered HTML. */
	markup: Record<string, string> | null;
	/** The designs to draw them from, when it is not. */
	designs: Record<string, HeartDesign> | null;
}

export async function loadStatisticsHearts(): Promise<StatisticsHearts> {
	const ids = STATISTICS.hearts.map((heart) => heart.id);
	if (browser && !appHasStarted()) {
		return { markup: Object.fromEntries(ids.map((id) => [id, CLAIM_PRERENDERED])), designs: null };
	}
	const { getGalleryDesign } = await import('$lib/data/heartDesigns');
	const designs: Record<string, HeartDesign> = {};
	for (const id of ids) {
		const design = getGalleryDesign(id);
		if (design) designs[id] = design;
	}
	if (browser) return { markup: null, designs };
	const { renderHeartSvg } = await import('$lib/rendering/prerenderHeart');
	return {
		markup: Object.fromEntries(Object.entries(designs).map(([id, design]) => [id, renderHeartSvg(design, `stat-${id}`)])),
		designs: null
	};
}
