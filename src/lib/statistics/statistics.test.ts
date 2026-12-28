import { describe, expect, it } from 'vitest';
import { getGalleryDesign } from '$lib/data/heartDesigns';
import { MIN_VIEWS, PLOT, STATISTICS, placeHeart } from './statistics';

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
