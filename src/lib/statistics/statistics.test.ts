import { describe, expect, it } from 'vitest';
import { getGalleryDesign } from '$lib/data/heartDesigns';
import { MOTIF_GROUPS } from '$lib/generator/catalog';
import { MIN_VIEWS, PLOT, STATISTICS, heartOfHearts, placeHeart } from './statistics';

/** Whether a point is inside the heart whose square has its middle at (0, 0) and half side r. */
function inside(x: number, y: number, r: number): boolean {
	const u = (x + y) * Math.SQRT1_2;
	const v = (y - x) * Math.SQRT1_2;
	return Math.max(Math.abs(u), Math.abs(v)) < r || Math.hypot(u + r, v) < r || Math.hypot(u, v + r) < r;
}

describe('the statistics page', () => {
	it('has a drawing for every heart it counts', () => {
		expect(STATISTICS.hearts.length).toBeGreaterThan(90);
		for (const { id } of STATISTICS.hearts) expect(getGalleryDesign(id), id).toBeTruthy();
	});

	it('gives every heart an area in proportion to its count', () => {
		for (const [count, size] of [['downloads', 'byDownloads'], ['views', 'byViews']] as const) {
			const big = STATISTICS.hearts.reduce((a, b) => (b[count] > a[count] ? b : a));
			// The very smallest are drawn a little larger, so that they can be seen.
			for (const heart of STATISTICS.hearts.filter((h) => h[size] > 6)) {
				expect((heart[size] / big[size]) ** 2, heart.id).toBeCloseTo(heart[count] / big[count], 2);
			}
		}
	});

	it('lets no two hearts overlap', () => {
		for (const mode of ['downloads', 'views'] as const) {
			const placed = STATISTICS.hearts.map((heart) => ({ id: heart.id, ...placeHeart(heart, mode) }));
			for (const a of placed) {
				// Points round a's edge, a hair inside it.
				const edge = Array.from({ length: 48 }, (_, i) => {
					const angle = (i * Math.PI) / 24;
					let far = 2 * a.r;
					while (!inside(far * Math.cos(angle), far * Math.sin(angle), a.r)) far -= a.r / 50;
					return [a.x + far * 0.98 * Math.cos(angle), a.y + far * 0.98 * Math.sin(angle)];
				});
				for (const b of placed) {
					if (b === a || Math.hypot(a.x - b.x, a.y - b.y) > 2 * (a.r + b.r)) continue;
					expect(edge.some(([x, y]) => inside(x! - b.x, y! - b.y, b.r)), `${mode}: ${a.id} in ${b.id}`).toBe(false);
				}
			}
		}
	});

	it('adds up what visitors made themselves', () => {
		const { own } = STATISTICS;
		expect(own.once).toBeLessThanOrEqual(own.designer + own.editor);
		expect(own.downloads).toBeGreaterThanOrEqual(own.designer + own.editor);
		expect(own.weeks.reduce((sum, week) => sum + week.own, 0)).toBe(own.downloads);
		expect(own.weeks.reduce((sum, week) => sum + week.classic, 0)).toBe(
			STATISTICS.hearts.find((heart) => heart.id === 'classic-3x3')!.downloads
		);
	});

	it('names only figures, single letters and family words, never a first name', () => {
		const { figures, letters, family } = STATISTICS.own.favourites;
		const shelf = new Set<string>(Object.values(MOTIF_GROUPS).flat());
		expect(figures.filter((figure) => !shelf.has(figure.id))).toEqual([]);
		expect(figures.map((figure) => figure.designs)).toEqual(figures.map((figure) => figure.designs).sort((a, b) => b - a));
		expect(letters.filter(({ letter }) => !/^\p{Lu}$/u.test(letter))).toEqual([]);
		expect(family.filter(({ word }) => !/^(old|bedste|mor|far|mos|fas|onk|søs|bro|mama|papa|mom|dad|mum|grand)/.test(word))).toEqual([]);
	});

	it('packs equal hearts into a heart, none over another', () => {
		const middles = heartOfHearts(300);
		expect(middles).toHaveLength(300);
		// Symmetric but for the last ones, which fill the edge.
		expect(Math.abs(middles.reduce((sum, [x]) => sum + x, 0) / 300)).toBeLessThan(0.5);
		const edge = Array.from({ length: 48 }, (_, i) => {
			const angle = (i * Math.PI) / 24;
			let far = 2;
			while (!inside(far * Math.cos(angle), far * Math.sin(angle), 1)) far -= 0.02;
			return [far * Math.cos(angle), far * Math.sin(angle)] as const;
		});
		for (const [ax, ay] of middles.slice(0, 40)) {
			for (const [bx, by] of middles) {
				if (ax === bx && ay === by) continue;
				expect(edge.some(([x, y]) => inside(ax + x - bx, ay + y - by, 1))).toBe(false);
			}
		}
	});

	it('keeps the comparison inside its axes', () => {
		for (const heart of STATISTICS.hearts.filter((h) => h.views >= MIN_VIEWS)) {
			const { x, y } = placeHeart(heart, 'compare');
			expect(x, heart.id).toBeGreaterThan(PLOT.left);
			expect(x, heart.id).toBeLessThan(PLOT.right);
			expect(y, heart.id).toBeGreaterThan(PLOT.top);
			expect(y, heart.id).toBeLessThanOrEqual(PLOT.bottom);
		}
	});
});
