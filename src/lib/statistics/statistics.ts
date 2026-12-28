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

/** What visitors made themselves and downloaded; which designs they were is not recorded here. */
export interface OwnDesigns {
	/** Different designs from the design page (figures and texts), and from Tegn and Mal. */
	designer: number;
	editor: number;
	/** Of those, the ones downloaded a single time. */
	once: number;
	/** Times they were downloaded, all together. */
	downloads: number;
	/** Presses of the buttons that draw a random pattern. */
	random: number;
	/** The gallery's hearts most often opened in the editor. */
	starts: { id: string; times: number }[];
	/** Downloads in each week, from its Monday: own designs, and the gallery's most downloaded heart. */
	weeks: { monday: string; own: number; classic: number }[];
	/** What the designs from the design page were most often of, with the number of designs of each. */
	favourites: {
		/** The most used first; `art` is the drawing inside a box of side `box`, `source` who drew it. */
		figures: { id: string; da: string; en: string; source: string; designs: number; box: number; art: string }[];
		letters: { letter: string; designs: number }[];
		family: { word: string; designs: number }[];
	};
}

export type StatisticsMode = 'downloads' | 'views' | 'compare';

/** Hearts with fewer page views than this are left out of the comparison: their share is mostly chance. */
export const MIN_VIEWS = 50;

const all: { first: string; last: string; own: OwnDesigns; hearts: HeartStatistics[] } = data;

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

/** How many times a heart with a square of half side 1, its middle at (0, 0), must grow to reach (x, y). */
function heartGauge(x: number, y: number): number {
	const u = (x + y) * Math.SQRT1_2;
	const v = (y - x) * Math.SQRT1_2;
	const disc = (w: number) => (w < 0 ? (u * u + v * v) / (-2 * w) : Infinity);
	return Math.min(Math.max(Math.abs(u), Math.abs(v)), disc(u), disc(v));
}

/**
 * The middles of `count` equal hearts (of half side 1) that together make one heart, from its middle
 * outwards: the first of them make a smaller heart inside it. Every other row is moved half a heart,
 * so that the lobes of one row fill the notches between the points of the row above.
 */
export function heartOfHearts(count: number): [x: number, y: number][] {
	const across = 3.75;
	const down = 2.8;
	const reach = Math.ceil(Math.sqrt(count)) + 2;
	const middles: { at: [number, number]; far: number }[] = [];
	for (let row = -reach; row <= reach; row++) {
		for (let column = -reach; column <= reach; column++) {
			const x = (column + (row % 2 ? 0.5 : 0)) * across;
			const y = row * down;
			middles.push({ at: [x, y], far: heartGauge(x, y) });
		}
	}
	return middles.sort((a, b) => a.far - b.far || a.at[1] - b.at[1] || a.at[0] - b.at[0]).slice(0, count).map(({ at }) => at);
}
