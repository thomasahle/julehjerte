/**
 * A construction's straight cuts made their own mirror image across the heart's middle (the paper's diagonal
 * x = y), where the picture is its own: then one template cuts both lobes.
 *
 * The lobes share a template where each paper's lines are the other's mirror image and the hidden cuts their own.
 * A frame builds its hidden cuts for paper that holds, not for that: a star in the circle with a double border is
 * joined to the circle by a cut either side, each the other's image, and one paper cuts the star's top and the
 * other its bottom, which no mirror maps onto each other. Made its own image, the lines of one half are kept, the
 * other half's are their images in the other paper, and where a line then changes paper on the middle (the star's
 * top tip and the notch below: its left side is one paper's, its right the other's) a hidden cut runs along the
 * middle from there to the next such place, through the star. As many strips as before, and the picture the same.
 */
import type { Edge, Family, Point, Ring } from './geometry';
import ClipperLib from 'clipper-lib';

const ON = 1e-6, SAME = 1, NEARLY = .05;
const flip = (p: Point): Point => [p[1], p[0]];
const other = (family: Family): Family => family === 'A' ? 'B' : family === 'B' ? 'A' : 'AB';
const key = (p: Point) => `${p[0].toFixed(6)},${p[1].toFixed(6)}`;
const apart = (p: Point, q: Point) => Math.hypot(p[0] - q[0], p[1] - q[1]);
const away = (p: Point, a: Point, b: Point) => {
	const l2 = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2, t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / l2)) : 0;
	return apart(p, [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
};

/**
 * The edges of the half `side` of the middle (1: x > y), their mirror images in the other paper, and hidden cuts
 * along the middle wherever a paper's line would end on it. Lines that cross the middle as each other's images
 * (a board's own, a cut square to the middle) stay whole; one that crosses alone is parted there. A hidden cut
 * with one end on the middle is left out, or with `spokes` kept with its image (two from one point).
 *
 * A point within NEARLY of the middle is taken as on it (a drawing's tip a hair off its own image).
 *
 * None where the picture is not its own mirror image (a line of the other half lies further than SAME from the
 * images: under a millimetre on the printed template, which is no difference to cut), where a line shown runs along the middle, where a cut along the middle would pass a line across it,
 * or where a paper's lines would not then each run on from end to end.
 */
export function ownImageOfHalf(edges: Edge[], side: 1 | -1, spokes = false): Edge[] | undefined {
	const off = (p: Point) => side * (p[0] - p[1]), on = (p: Point) => Math.abs(p[0] - p[1]) < ON;
	const kept: Edge[] = [], whole: Edge[] = [], far: Edge[] = [], crossings: number[] = [];
	// Points that near the middle are on it, and those of them within 2 NEARLY of each other one point (a tip drawn
	// with a corner either side of the middle).
	const nearly = new Map<string, Point>();
	for (const e of edges) for (const p of [e.from, e.to]) if (Math.abs(p[0] - p[1]) < NEARLY) nearly.set(key(p), [(p[0] + p[1]) / 2, (p[0] + p[1]) / 2]);
	let last: Point | undefined;
	for (const [k, p] of [...nearly].sort((x, y) => x[1][0] - y[1][0])) {
		if (last && p[0] - last[0] < 2 * NEARLY) nearly.set(k, last);
		else last = p;
	}
	const snapped = (p: Point): Point => nearly.get(key(p)) ?? p;
	for (const given of edges) {
		const e: Edge = { ...given, from: snapped(given.from), to: snapped(given.to) };
		if (apart(e.from, e.to) < ON) continue;
		const [a, b] = [off(e.from), off(e.to)], [onA, onB] = [on(e.from), on(e.to)];
		if (onA && onB) {
			if (e.family !== 'AB') return;
			continue;
		}
		if (!onA && !onB && a * b < 0) {
			const t = a / (a - b), m: Point = [e.from[0] + t * (e.to[0] - e.from[0]), e.from[1] + t * (e.to[1] - e.from[1])], x: Point = [(m[0] + m[1]) / 2, (m[0] + m[1]) / 2];
			const [p, q] = [flip(e.from), flip(e.to)];
			const imaged = e.family === 'AB' ? apart(p, e.to) < ON
				: edges.some(o => o.family === other(e.family) && (apart(o.from, p) < ON && apart(o.to, q) < ON || apart(o.from, q) < ON && apart(o.to, p) < ON));
			if (imaged) {
				whole.push(e);
				crossings.push(x[0]);
			} else {
				kept.push(a > 0 ? { ...e, to: x } : { ...e, from: x });
				if (e.family !== 'AB') far.push(a > 0 ? { ...e, from: x } : { ...e, to: x });
			}
			continue;
		}
		if (a > ON || b > ON) {
			if (e.family !== 'AB' || spokes || (!onA && !onB)) kept.push(e);
		} else if (e.family !== 'AB') far.push(e);
	}
	const image = kept.map((e): Edge => ({ ...e, from: flip(e.from), to: flip(e.to), family: other(e.family) }));
	// The picture as it was: the other half's lines lie on the images, and the images on them.
	const shown = image.filter(e => e.family !== 'AB'), mid = (e: Edge): Point => [(e.from[0] + e.to[0]) / 2, (e.from[1] + e.to[1]) / 2];
	const covered = (lines: Edge[], by: Edge[]) => lines.every(e => { const m = mid(e); return by.some(o => away(m, o.from, o.to) < SAME); });
	if (!covered(far, shown) || !covered(shown, far)) return;
	const made = [...kept, ...image, ...whole];
	// How many of each paper's lines end at each point.
	const ends = new Map<string, { p: Point; A: number; B: number }>();
	const count = (e: Edge) => {
		for (const p of [e.from, e.to]) {
			const k = key(p), at = ends.get(k) ?? { p, A: 0, B: 0 };
			if (e.family !== 'B') at.A++;
			if (e.family !== 'A') at.B++;
			ends.set(k, at);
		}
	};
	made.forEach(count);
	const edge = (p: Point, axis: 0 | 1) => p[axis] === 0 || p[axis] === 100;
	// On the middle a paper's line that ends is joined to the next that does, along the middle.
	const middle = [...ends.values()].filter(at => on(at.p)).sort((x, y) => x.p[0] - y.p[0]);
	const open = middle.filter(at => at.A === 1 && !edge(at.p, 1));
	if (open.length % 2) return;
	for (let k = 0; k < open.length; k += 2) {
		const [p, q] = [open[k].p, open[k + 1].p];
		if (middle.some(at => at.p[0] > p[0] + ON && at.p[0] < q[0] - ON) || crossings.some(x => x > p[0] + ON && x < q[0] - ON)) return;
		const cut: Edge = { from: p, to: q, family: 'AB', kind: 'shared' };
		made.push(cut);
		count(cut);
	}
	for (const at of ends.values())
		if (at.A && at.A !== (edge(at.p, 1) ? 1 : 2) || at.B && at.B !== (edge(at.p, 0) ? 1 : 2)) return;
	return made;
}

/** A picture made its own mirror image across the heart's middle as `ownImageOfHalf` makes the cuts: what its
 * rings cover (even–odd) in the half `side`, and that half's mirror image. */
export function ownImageOfRings(rings: Ring[], side: 1 | -1): Ring[] {
	const scale = 1e7 / 100, far = 4e7;
	const clip = (subject: ClipperLib.Paths, other: ClipperLib.Paths, type: ClipperLib.ClipType) => {
		const clipper = new ClipperLib.Clipper(), out: ClipperLib.Paths = [];
		clipper.AddPaths(subject, ClipperLib.PolyType.ptSubject, true);
		clipper.AddPaths(other, ClipperLib.PolyType.ptClip, true);
		clipper.Execute(type, out, ClipperLib.PolyFillType.pftEvenOdd, ClipperLib.PolyFillType.pftEvenOdd);
		return out;
	};
	const paths = rings.filter(ring => ring.length >= 3).map(ring => ring.map(([x, y]) => ({ X: Math.round(x * scale), Y: Math.round(y * scale) })));
	const half = clip(paths, [side > 0 ? [{ X: -far, Y: -far }, { X: far, Y: -far }, { X: far, Y: far }] : [{ X: -far, Y: -far }, { X: far, Y: far }, { X: -far, Y: far }]], ClipperLib.ClipType.ctIntersection);
	return clip(half, half.map(path => path.map(({ X, Y }) => ({ X: Y, Y: X })).reverse()), ClipperLib.ClipType.ctXor)
		.filter(path => path.length >= 3).map(path => path.map(({ X, Y }): Point => [X / scale, Y / scale]));
}
