/** The grid meets diagonal support points of the silhouette itself. There is
 * no separate circle or polygon between the motif and its surrounding strips.
 * The same four gates carry the wedges, each a gap away from the motif. */
import {
	add, compile, fourPortMotif, support, uprightToSheet, dot, direction, distance, openLeg, FITTED,
	ConstructionError, type Ring, type Edge, type Point, type OpenFrame
} from './geometry';
import ClipperLib from 'clipper-lib';

/** Whether the motif is its own mirror image across the heart's middle, its
 * upright x = 0, to within a fiftieth of its area: the area where it and its
 * image differ, of the area either covers, even–odd (sampled at points, it
 * had read the diamond's edges, through them, as 4% apart). Then its frame
 * should be too (see `fittedGates`). */
export function mirrorSymmetric(rings: Ring[]): boolean {
	const points = rings.flat();
	if (!points.length) return false;
	const scale = 1e7 / Math.max(...points.map(p => Math.max(Math.abs(p[0]), Math.abs(p[1])))), shown = rings.filter(ring => ring.length >= 3);
	const paths = (side: number) => shown.map(ring => ring.map(([x, y]) => ({ X: Math.round(side * x * scale), Y: Math.round(y * scale) })));
	const area = (type: ClipperLib.ClipType) => {
		const clipper = new ClipperLib.Clipper(), out: ClipperLib.Paths = [];
		clipper.AddPaths(paths(1), ClipperLib.PolyType.ptSubject, true);
		clipper.AddPaths(paths(-1), ClipperLib.PolyType.ptClip, true);
		clipper.Execute(type, out, ClipperLib.PolyFillType.pftEvenOdd, ClipperLib.PolyFillType.pftEvenOdd);
		return Math.abs(out.reduce((sum, path) => sum + ClipperLib.Clipper.Area(path), 0));
	};
	const either = area(ClipperLib.ClipType.ctUnion);
	return either > 0 && area(ClipperLib.ClipType.ctXor) / either < .02;
}

/** A motif drawn a hair off its own mirror image across its upright middle,
 * made exactly its own mirror image: each corner and the image of its pair
 * averaged, where every corner has one other (or itself) whose image lies
 * within `near` of the motif's size and pairs with it back (the star, drawn a
 * unit of 89 off). None where some corner has no such pair, and the motif as
 * it is where none moves. */
export function mirrorMean(rings: Ring[], near = .02): Ring[] | undefined {
	const points = rings.flat();
	if (!points.length) return;
	const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
	const cx = (Math.min(...xs) + Math.max(...xs)) / 2, reach = near * Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
	// The first of the points nearest the image. Apart by more than the nearest so far in either coordinate is
	// farther: the hypotenuse is never shorter.
	const pair = (p: Point) => {
		const x = 2 * cx - p[0], y = p[1];
		let best = points[0], nearest = distance([x, y], best), beyond = nearest * (1 + 1e-9);
		for (const q of points) {
			if (Math.abs(x - q[0]) > beyond || Math.abs(y - q[1]) > beyond) continue;
			const d = distance([x, y], q);
			if (d < nearest) [best, nearest, beyond] = [q, d, d * (1 + 1e-9)];
		}
		return best;
	};
	const means: Ring[] = [];
	for (const ring of rings) {
		const mean: Ring = [];
		for (const p of ring) {
			const q = pair(p);
			if (distance([2 * cx - p[0], p[1]], q) > reach || pair(q) !== p) return;
			mean.push([(p[0] + 2 * cx - q[0]) / 2, (p[1] + q[1]) / 2]);
		}
		means.push(mean);
	}
	return means.some((mean, k) => mean.some((p, i) => distance(p, rings[k][i]) > 1e-9)) ? means : rings;
}
/** A motif made exactly its own mirror image across its upright middle another way, where its corners do not
 * pair (see `mirrorMean`): its left half and that half's mirror image, joined along the middle. None where
 * nothing of it lies left of the middle. */
export function mirrorHalf(rings: Ring[]): Ring[] | undefined {
	const shown = rings.filter(ring => ring.length >= 3), points = shown.flat();
	if (!points.length) return;
	const xs = points.map(p => p[0]), ys = points.map(p => p[1]), cx = (Math.min(...xs) + Math.max(...xs)) / 2;
	const reach = Math.max(Math.max(...xs) - cx, ...ys.map(Math.abs)), scale = 1e7 / reach, far = Math.round(2e7);
	const clip = (subject: ClipperLib.Paths, other: ClipperLib.Paths, type: ClipperLib.ClipType) => {
		const clipper = new ClipperLib.Clipper(), out: ClipperLib.Paths = [];
		clipper.AddPaths(subject, ClipperLib.PolyType.ptSubject, true);
		clipper.AddPaths(other, ClipperLib.PolyType.ptClip, true);
		clipper.Execute(type, out, ClipperLib.PolyFillType.pftEvenOdd, ClipperLib.PolyFillType.pftEvenOdd);
		return out;
	};
	const left = clip(shown.map(ring => ring.map(([x, y]) => ({ X: Math.round((x - cx) * scale), Y: Math.round(y * scale) }))),
		[[{ X: -far, Y: -far }, { X: 0, Y: -far }, { X: 0, Y: far }, { X: -far, Y: far }]], ClipperLib.ClipType.ctIntersection);
	if (!left.length) return;
	return clip(left, left.map(path => path.map(({ X, Y }) => ({ X: -X, Y })).reverse()), ClipperLib.ClipType.ctXor)
		.filter(path => path.length >= 3).map(path => path.map(({ X, Y }): Point => [X / scale + cx, Y / scale]));
}
import { gridClearance } from '$lib/geometry/clearance';

/** How a frame's gates treat separate extremes that tie (see
 * `symmetricSupport`): share a gate midway between them, or not; `mirror`
 * shares those on the heart's middle and takes the upper of those beside it,
 * whose mirror image the gate opposite takes. */
export type GateTies = boolean | 'mirror';

/** The motif's extreme point in direction `angle`. Separate extremes that tie,
 * like the two lower tips of a star, share a gate midway between them on their
 * common supporting line, so a symmetric motif gets a symmetric frame. An
 * invisible coincident cut then joins that gate to the motif. With `upper`,
 * the uppermost of them on the heart is the gate instead. */
function symmetricSupport(artwork: Ring[], angle: number, extent: number, symmetric: boolean | 'upper' = true): Point {
	const d = direction(angle), across: Point = [-d[1], d[0]];
	const extreme = artwork.map(r => support(r, angle).point).reduce((a, b) => dot(a, d) > dot(b, d) ? a : b);
	if (!symmetric) return extreme;
	const reach = dot(extreme, d);
	// Upwards on the heart is towards the paper's corner (0, 0).
	if (symmetric === 'upper') return artwork.flat().filter(p => reach - dot(p, d) < .01 * extent)
		.reduce((a, b) => a[0] + a[1] <= b[0] + b[1] ? a : b);
	const tied = artwork.flat().filter(p => reach - dot(p, d) < .01 * extent).map(p => dot(p, across));
	const middle = (Math.min(...tied) + Math.max(...tied)) / 2;
	const gate: Point = [d[0] * reach + across[0] * middle, d[1] * reach + across[1] * middle];
	// A single extreme, or one flat side, keeps its point on the outline.
	return distance(gate, extreme) < 1 ? extreme : gate;
}

/** The motif's farthest point in direction `angle` on the heart's middle, the
 * paper's diagonal x = y, where the outline crosses it; none if it does not.
 * Between two tied tips beside the middle (the lower stars of three), the gate
 * there can meet the motif further in, its legs passing between them. */
function middleSupport(artwork: Ring[], angle: number): Point | undefined {
	const d = direction(angle);
	let best: Point | undefined;
	for (const ring of artwork)
		for (let k = 0; k < ring.length; k++) {
			const p = ring[k], q = ring[(k + 1) % ring.length];
			const a = p[0] - p[1], b = q[0] - q[1];
			if (a === b || Math.sign(a) === Math.sign(b) && a !== 0) continue;
			const t = a / (a - b), point: Point = [p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])];
			if (!best || dot(point, d) > dot(best, d)) best = point;
		}
	return best;
}

/** The motif upright at its size, on the paper. */
function placeFitted(rings: Ring[], size: number, scale: number): Ring[] {
	return rings.filter(r => r.length).map(r => r.map(p => uprightToSheet([p[0] * size * scale, p[1] * size * scale])));
}

/** The corner of the paper the legs from gate `i` run to. */
const legCorner = (i: number): Point => [i === 0 || i === 3 ? 0 : 100, i < 2 ? 0 : 100];

/** Where the legs meet the motif: its support points in the four diagonal
 * directions, each moved out by the frame's gap. Moving a support direction
 * within its quadrant chooses another actual silhouette point with clear
 * outward projections; the motif never moves. In a frame with outer strips,
 * whose legs fit the motif, the space moves those strips instead. */
function fittedGates(artwork: Ring[], extent: number, open: OpenFrame, symmetric: GateTies, padding = 0,
	angleOffsets: readonly [number, number, number, number] = [0, 0, 0, 0], axisGap = 0, onMiddle = false) {
	const angles = [-3 * Math.PI / 4, -Math.PI / 4, Math.PI / 4, 3 * Math.PI / 4].map((angle, i) => angle + angleOffsets[i]);
	const legGap = open.border ? 0 : open.gap;
	// The gates on the heart's middle (above and below the motif) may stand
	// further out, where two tied tips leave their joining cut no room, or
	// meet the motif on the middle itself.
	const gates = angles.map((angle, i) => (onMiddle && i % 2 === 0 && middleSupport(artwork, angle)) ||
		symmetricSupport(artwork, angle, extent, symmetric === 'mirror' ? i % 2 === 0 || 'upper' : symmetric))
		.map((p, i): Point => [
			p[0] + (padding * gridClearance(5) + legGap + (i % 2 ? 0 : axisGap)) * Math.cos(angles[i]),
			p[1] + (padding * gridClearance(5) + legGap + (i % 2 ? 0 : axisGap)) * Math.sin(angles[i])
		]);
	return { angles, gates };
}

/** An open frame's picture, before its cuts are found (see `picture`): the
 * motif, the wedge each pair of legs closes off towards its corner, and, in a
 * frame with outer strips, the strips, as `generateFittedFigure` builds them
 * with symmetric gates. */
export function fittedPicture(rings: Ring[], size = 70, scale = .7, open: OpenFrame = FITTED): Ring[] {
	const artwork = placeFitted(rings, size, scale), points = artwork.flat();
	if (!points.length) return [];
	const out = [...artwork];
	for (const [i, p] of fittedGates(artwork, size * scale, open, true).gates.entries()) {
		const corner = legCorner(i);
		out.push([p, openLeg(p, corner, 1, open.taper), corner, openLeg(p, corner, 0, open.taper)]);
	}
	if (open.border) {
		const band = 4 + open.gap, xs = points.map(p => p[0]), ys = points.map(p => p[1]);
		const [left, right, top, bottom] = [Math.min(...xs) - band, Math.max(...xs) + band, Math.min(...ys) - band, Math.max(...ys) + band];
		// Each strip line turns the colour over on one side of it.
		out.push([[0, 0], [left, 0], [left, 100], [0, 100]], [[right, 0], [100, 0], [100, 100], [right, 100]],
			[[0, 0], [100, 0], [100, top], [0, top]], [[0, bottom], [100, bottom], [100, 100], [0, 100]]);
	}
	return out;
}

/** How `generateFittedFigure` places its four gates (see `fittedGates`) and
 * reaches the motif from them. */
export type FittedOptions = {
	/** What gives the motif its connections to the gates. */
	route?: typeof fourPortMotif;
	/** Turns of the four diagonal directions the gates look in. */
	angleOffsets?: readonly [number, number, number, number];
	/** How far out the gates stand, in clearance units. */
	padding?: number;
	open?: OpenFrame;
	/** How separate extremes that tie share a gate (see `GateTies`). */
	symmetric?: GateTies;
	/** How much further out the gates on the heart's middle stand. */
	axisGap?: number;
	/** The gates on the heart's middle meet the motif on the middle itself. */
	onMiddle?: boolean;
};

export function generateFittedFigure(rings: Ring[], size = 70, scale = .7, {
	route = fourPortMotif, angleOffsets = [0, 0, 0, 0], padding = 0, open = FITTED, symmetric = true, axisGap = 0,
	onMiddle = false
}: FittedOptions = {}) {
	const artwork = placeFitted(rings, size, scale);
	const points = artwork.flat();
	if (!points.length) throw new ConstructionError('empty', 'No contour');
	const { angles, gates } = fittedGates(artwork, size * scale, open, symmetric, padding, angleOffsets, axisGap, onMiddle);
	const band = 4 + (open.border ? open.gap : 0);
	// An outward offset leaves space for a coincident connection to a detached
	// part before reaching the main silhouette. It adds no visible frame edge.
	// Each support point has clear outward horizontal and vertical projections.
	const edges: Edge[] = [];
	route(edges, artwork, gates, angles.map(a => a + Math.PI), gridClearance(open.border ? 5 : 3));
	for (const [i, p] of gates.entries()) {
		const corner = legCorner(i);
		add(edges, [openLeg(p, corner, 1, open.taper), p], 'A', 'frame');
		add(edges, [openLeg(p, corner, 0, open.taper), p], 'B', 'frame');
	}
	if (!open.border) return { edges, artwork, geometry: compile(edges), domain: [gates, ...artwork] };
	const minX = Math.min(...points.map(p => p[0])), maxX = Math.max(...points.map(p => p[0]));
	const minY = Math.min(...points.map(p => p[1])), maxY = Math.max(...points.map(p => p[1]));
	if (Math.min(minX, minY, 100 - maxX, 100 - maxY) <= band)
		throw new ConstructionError('clearance', 'No room for the outer strips');
	for (const x of [minX - band, maxX + band]) add(edges, [[x, 0], [x, 100]], 'A', 'frame');
	for (const y of [minY - band, maxY + band]) add(edges, [[0, y], [100, y]], 'B', 'frame');
	// The central quadrilateral and every part of the motif must reproduce the
	// original artwork. The grid may change colour outside that fitted region.
	return { edges, artwork, geometry: compile(edges), domain: [gates, ...artwork] };
}
