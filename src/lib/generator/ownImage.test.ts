import { describe, expect, it } from 'vitest';
import { ownImageOfHalf, ownImageOfRings } from './ownImage';
import type { Edge, Family, Point } from './geometry';

// A square standing on the heart's middle, corners P and Q on it, R and S either side: its own mirror image. Paper A
// cuts the two sides at P and paper B the two at Q, joined by a hidden cut at R and at S to a line of each paper:
// the picture is its own image, the papers' lines are not each other's.
const P: Point = [30, 30], Q: Point = [70, 70], R: Point = [70, 30], S: Point = [30, 70];
const line = (from: Point, to: Point, family: Family, kind: Edge['kind'] = 'outline'): Edge => ({ from, to, family, kind });
const edges: Edge[] = [
	line([80, 0], [80, 30], 'A', 'frame'), line([80, 30], R, 'AB', 'shared'), line(R, P, 'A'), line(P, S, 'A'),
	line(S, [30, 80], 'AB', 'shared'), line([30, 80], [30, 100], 'A', 'frame'),
	line([100, 30], [80, 30], 'B', 'frame'), line(R, Q, 'B'), line(Q, S, 'B'), line([30, 80], [0, 80], 'B', 'frame')
];
const flip = (p: Point): Point => [p[1], p[0]];
const same = (p: Point, q: Point) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-9;
const has = (es: Edge[], from: Point, to: Point, family: Family) =>
	es.some(e => e.family === family && (same(e.from, from) && same(e.to, to) || same(e.from, to) && same(e.to, from)));

describe('a construction made its own mirror image', () => {
	it('keeps one half, mirrors it into the other paper and joins the papers along the middle', () => {
		for (const side of [1, -1] as const) {
			const made = ownImageOfHalf(edges, side)!;
			expect(made).toBeDefined();
			// Each paper's lines are the other's mirror image, and the hidden cuts their own.
			for (const e of made) expect(has(made, flip(e.from), flip(e.to), e.family === 'A' ? 'B' : e.family === 'B' ? 'A' : 'AB')).toBe(true);
			// Where a side of the square changes paper on the middle, a hidden cut runs along it to the next such place.
			expect(has(made, P, Q, 'AB')).toBe(true);
			expect(made.filter(e => e.family === 'AB')).toHaveLength(3);
			// The picture is the one it was: every line shown is still shown, by one paper or the other.
			for (const e of edges.filter(e => e.family !== 'AB')) expect(has(made, e.from, e.to, 'A') || has(made, e.from, e.to, 'B')).toBe(true);
		}
	});

	it('refuses a picture that is not its own mirror image', () => {
		const moved: Point = [70, 34];
		const skewed = edges.map(e => ({ ...e, from: same(e.from, R) ? moved : e.from, to: same(e.to, R) ? moved : e.to }));
		expect(ownImageOfHalf(skewed, 1)).toBeUndefined();
		expect(ownImageOfHalf(skewed, -1)).toBeUndefined();
	});

	it('takes a picture under a millimetre off its own image as its own, and draws the half kept twice', () => {
		const moved: Point = [70, 30.5];
		const nearly = edges.map(e => ({ ...e, from: same(e.from, R) ? moved : e.from, to: same(e.to, R) ? moved : e.to }));
		const made = ownImageOfHalf(nearly, 1)!;
		expect(has(made, moved, P, 'A')).toBe(true);
		expect(has(made, flip(moved), P, 'B')).toBe(true);
		expect(has(made, S, P, 'A') || has(made, S, P, 'B')).toBe(false);
	});

	it('refuses where a cut along the middle would pass a line across it', () => {
		// A line of each paper through the square's middle, each the other's image.
		const crossed = [...edges, line([50, 0], [50, 100], 'A', 'frame'), line([0, 50], [100, 50], 'B', 'frame')];
		expect(ownImageOfHalf(crossed, 1)).toBeUndefined();
	});

	it('makes the picture its own image as the cuts are: the half kept and its mirror image', () => {
		const ring: Point[] = [P, [70, 30.5], Q, S];
		const [made] = ownImageOfRings([ring], 1);
		const near = (p: Point) => made.some(q => Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-4);
		expect(near([70, 30.5]) && near([30.5, 70]) && near(P) && near(Q)).toBe(true);
		expect(near(S)).toBe(false);
	});
});
