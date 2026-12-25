/** Room for a figure's cuts: where the motif's outline passes too near the
 * lines beside it, or two of its own sides are too near each other, the
 * outline is eased aside there, by no more than anyone sees (see
 * `easedAside`). */
import { inferOverlapRect } from '$lib/utils/overlapRect';
import type { HeartDesign, Vec } from '$lib/types/heart';
import { searchIssuePlaces } from './searchClearance';
import { mix, type Point, type Ring } from './geometry';

/** The outline moves by `by` at `at` (see `eased`): away from another part of
 * it, only what lies on this side of the middle `from` between the two. */
export type Push = { at: Point; by: Point; from?: Point };
/** How far a push is felt along the outline, in hundredths of the square. */
const REACH = 11;
/** The most any point of the outline moves, in hundredths of the square. */
const MOST = 1.7;
/** Two places of one cut nearer than this along it are its own corner. */
const CORNER = 2.5;
/** A point of a cut this near the outline is on it. */
const ON = .1;
/** Points of the cuts are taken no further apart than this. */
const STEP = .5;

const apart = (p: Point, q: Point) => Math.hypot(p[0] - q[0], p[1] - q[1]);

/** How far p is from the segment ab. */
export function distanceTo(p: Point, a: Point, b: Point): number {
	const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)) : 0;
	return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}

/** Two points of cuts too near each other, one of each. */
export type Spot = [Point, Point];
/** The nearest of the spots found about each place, the nearest first. */
function apartOnly(found: { d: number; p: Point; q: Point }[]): Spot[] {
	const kept: Spot[] = [];
	for (const { p, q } of found.sort((a, b) => a.d - b.d))
		if (!kept.some(([r, s]) => apart(mix(p, q, .5), mix(r, s, .5)) < REACH / 3)) kept.push([p, q]);
	return kept;
}
/** The places that make the design hard to cut (see `searchIssuePlaces`), cuts of one sheet nearer than `room`. */
export function hardSpots(design: HeartDesign, room: number): Spot[] {
	const rect = inferOverlapRect(design.fingers, design.gridSize), at = ({ x, y }: Vec): Point => [(x - rect.left) / rect.width * 100, (y - rect.top) / rect.height * 100];
	return apartOnly(searchIssuePlaces(design.fingers, room / 100 * rect.width).map(([a, b]) => ({ d: apart(at(a), at(b)), p: at(a), q: at(b) })));
}
/** The places where two cuts of one sheet, or two parts of one cut, are
 * nearer than `room`, the nearest first: more of them than `hardSpots`, which
 * leaves out where a cut only bends. */
export function tightSpots(design: HeartDesign, room: number): Spot[] {
	const rect = inferOverlapRect(design.fingers, design.gridSize), found: { d: number; p: Point; q: Point }[] = [];
	for (const lobe of ['left', 'right'] as const) {
		const cells = new Map<string, { cut: number; along: number; p: Point }[]>(), all: { cut: number; along: number; p: Point }[] = [];
		for (const [cut, finger] of design.fingers.filter(f => f.lobe === lobe).entries()) {
			let along = 0, last: Point | undefined;
			for (const { p0, p1, p2, p3 } of finger.segments) {
				const steps = Math.max(1, Math.ceil(Math.hypot(p3.x - p0.x, p3.y - p0.y) / rect.width * 100 / STEP), Math.ceil(Math.hypot(p1.x - p2.x, p1.y - p2.y) / rect.width * 100 / STEP));
				for (let k = last ? 1 : 0; k <= steps; k++) {
					const t = k / steps, w = 1 - t, at = (a: 'x' | 'y') => w * w * w * p0[a] + 3 * w * w * t * p1[a] + 3 * w * t * t * p2[a] + t * t * t * p3[a];
					const p: Point = [(at('x') - rect.left) / rect.width * 100, (at('y') - rect.top) / rect.height * 100];
					if (last) along += apart(last, p);
					last = p;
					all.push({ cut, along, p });
				}
			}
		}
		const size = room + STEP, cell = (p: Point) => p.map(v => Math.floor(v / size));
		for (const spot of all) {
			const [x, y] = cell(spot.p);
			for (let i = x - 1; i <= x + 1; i++) for (let j = y - 1; j <= y + 1; j++)
				for (const other of cells.get(`${i},${j}`) ?? []) {
					const d = apart(spot.p, other.p);
					if (d < room && (other.cut !== spot.cut || Math.abs(other.along - spot.along) > CORNER)) found.push({ d, p: spot.p, q: other.p });
				}
			const key = `${x},${y}`;
			cells.set(key, [...cells.get(key) ?? [], spot]);
		}
	}
	return apartOnly(found);
}

/** The pushes that would open the tight `spots` to `room` where the
 * outline is a side of them; for a motif that is its own mirror image, their
 * images too. */
export function pushesFor(spots: Spot[], outline: Ring[], room: number, mirrored: boolean): Push[] {
	const pushes: Push[] = [], off = (p: Point) => Math.min(...outline.map(ring => Math.min(...ring.map((a, k) => distanceTo(p, a, ring[(k + 1) % ring.length])))));
	const add = (at: Point, by: Point, from?: Point) => {
		if (!pushes.some(push => apart(push.at, at) < 1 && apart(push.by, by) < .5)) pushes.push({ at, by, from });
	};
	for (const [p, q] of spots) {
		const d = apart(p, q);
		// Cuts that meet part by no push.
		if (d < 1e-3) continue;
		const [offP, offQ] = [off(p), off(q)], sides: [Point, Point][] = [...offP < ON ? [[p, q] as [Point, Point]] : [], ...offQ < ON ? [[q, p] as [Point, Point]] : []];
		const middle = sides.length === 2 ? mix(p, q, .5) : undefined;
		for (const [side, other] of sides) {
			const f = (room * 1.08 - d) / d / sides.length, by: Point = [(side[0] - other[0]) * f, (side[1] - other[1]) * f];
			add(side, by, middle);
			if (mirrored) add([side[1], side[0]], [by[1], by[0]], middle && [middle[1], middle[0]]);
		}
	}
	return pushes;
}

/** The outline after each round of pushes in turn. A straight side moves
 * whole, so that it stays straight; a curve bends, less and less out to REACH.
 * No corner moves further than MOST from where it was. */
export function eased(rings: Ring[], rounds: Push[][]): Ring[] {
	return rounds.reduce((now, pushes) => {
		const sides = pushes.map(({ at }) => {
			let side: [Point, Point] = [at, at], least = Infinity;
			for (const ring of now) for (let k = 0; k < ring.length; k++) {
				const next = ring[(k + 1) % ring.length], d = distanceTo(at, ring[k], next);
				if (d < least) [least, side] = [d, [ring[k], next]];
			}
			return side;
		});
		return now.map((ring, r) => ring.map((p, k) => {
			let total = 0, x = 0, y = 0, most = 0;
			for (const [i, { at, by, from }] of pushes.entries()) {
				const [a, b] = sides[i], d = distanceTo(p, a, b) / REACH;
				if (d >= 1) continue;
				const beyond = from ? ((p[0] - from[0]) * by[0] + (p[1] - from[1]) * by[1]) / ((at[0] - from[0]) * by[0] + (at[1] - from[1]) * by[1]) : 1;
				if (beyond <= 0) continue;
				const w = Math.min(1, beyond) * (1 + Math.cos(Math.PI * d)) / 2, share = w / (1 + apart(p, at));
				most = Math.max(most, w);
				total += share;
				x += by[0] * share;
				y += by[1] * share;
			}
			if (!total) return p;
			const start = rings[r][k], moved: Point = [p[0] + x / total * most - start[0], p[1] + y / total * most - start[1]], far = Math.hypot(...moved);
			return far > MOST ? [start[0] + moved[0] * MOST / far, start[1] + moved[1] * MOST / far] : [start[0] + moved[0], start[1] + moved[1]];
		}));
	}, rings);
}

/** How the motif lies on the sheet: the turn, size and move that take one of
 * its rings to a ring of the frame's picture, and back. None where no ring of
 * the picture is the motif's. */
export function placementOf(contours: Ring[], picture: Ring[]): { to(p: Point): Point; back(p: Point): Point } | undefined {
	const middle = (ring: Ring): Point => [0, 1].map(axis => ring.reduce((sum, p) => sum + p[axis], 0) / ring.length) as Point;
	const from = contours.reduce((most, ring) => ring.length > most.length ? ring : most, contours[0] ?? []), c = middle(from);
	for (const ring of picture) {
		if (!from.length || ring.length !== from.length) continue;
		const d = middle(ring);
		let re = 0, im = 0, all = 0;
		for (const [k, p] of from.entries()) {
			const x = p[0] - c[0], y = p[1] - c[1], u = ring[k][0] - d[0], v = ring[k][1] - d[1];
			re += x * u + y * v;
			im += x * v - y * u;
			all += x * x + y * y;
		}
		const [a, b] = [re / all, im / all], size = a * a + b * b;
		const to = ([x, y]: Point): Point => [a * (x - c[0]) - b * (y - c[1]) + d[0], b * (x - c[0]) + a * (y - c[1]) + d[1]];
		if (!(size > 0) || from.some((p, k) => apart(to(p), ring[k]) > ON / 2)) continue;
		return { to, back: ([x, y]) => [(a * (x - d[0]) + b * (y - d[1])) / size + c[0], (a * (y - d[1]) - b * (x - d[0])) / size + c[1]] };
	}
}

/** Whether a point is farther from the outline than easing moves it. */
export const awayFrom = (outline: Ring[], p: Point) => outline.every(ring => ring.every((a, k) => distanceTo(p, a, ring[(k + 1) % ring.length]) > MOST + 1));
