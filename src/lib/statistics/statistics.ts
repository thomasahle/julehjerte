/**
 * The season's numbers for each heart, and where the statistics page puts it.
 * The data comes from scripts/analytics/pack_hearts.py: totals only, nothing about single visitors.
 */
import heartCards from '$lib/data/heart-cards.json';
import data from '$lib/data/statistics-2026.json';

export interface HeartStatistics {
	id: string;
	/** Times its template was downloaded as a PDF, on its own or with others. */
	downloads: number;
	/** Of those, the times it was the only heart in the PDF. */
	alone: number;
	/** Times its page was opened. */
	views: number;
	/** The middle of its square in the big heart, and half its square's side in each view. */
	x: number;
	y: number;
	byDownloads: number;
	byViews: number;
	/** The day it came to the site, if that was during the count. */
	added?: string;
}

export type StatisticsMode = 'downloads' | 'views' | 'compare';

/** Hearts with fewer page views than this are left out of the comparison: their share is mostly chance. */
export const MIN_VIEWS = 50;

const all: { first: string; last: string; hearts: HeartStatistics[] } = data;

/** A heart taken out of the gallery later has no drawing and no page, so it goes from here too. */
export const STATISTICS = { ...all, hearts: all.hearts.filter((heart) => heart.id in heartCards) };

/** Downloads of the heart on its own per 100 page views. */
export function downloadShare(heart: HeartStatistics): number {
	return heart.views ? (100 * heart.alone) / heart.views : 0;
}

/** The comparison's plot, inside the 1000 x 930 drawing. */
export const PLOT = { left: 62, right: 975, top: 40, bottom: 850, minViews: 45, maxViews: 5000, maxShare: 46 };

/** Page views run along a logarithmic axis. */
export function plotX(views: number): number {
	const low = Math.log(PLOT.minViews);
	const share = (Math.log(Math.max(views, PLOT.minViews)) - low) / (Math.log(PLOT.maxViews) - low);
	return PLOT.left + share * (PLOT.right - PLOT.left);
}

export function plotY(share: number): number {
	return PLOT.bottom - (share / PLOT.maxShare) * (PLOT.bottom - PLOT.top);
}

/** Where a heart stands in a view: the middle of its square, and half the square's side. */
export function placeHeart(heart: HeartStatistics, mode: StatisticsMode): { x: number; y: number; r: number } {
	if (mode === 'compare') return { x: plotX(heart.views), y: plotY(downloadShare(heart)), r: 11 };
	return { x: heart.x, y: heart.y, r: mode === 'downloads' ? heart.byDownloads : heart.byViews };
}
