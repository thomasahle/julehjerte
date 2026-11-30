import { gridClearance } from '$lib/geometry/clearance';
/** Divide a complicated motif into neighbouring woven cells. Clipped boundaries
 * are not visible seams: the two cells contribute opposite sheet families there,
 * producing exactly coincident cuts after the pieces are stitched together. */
import {
	ConstructionError,
	type Ring,
	type Point,
	type Edge,
	type Frame,
	type OpenFrame,
	FITTED,
	near,
	ray,
	distance,
	support,
	dot,
	sub,
	inside,
	direction,
	area,
	forest,
	mix,
	add,
	compile,
	frameRing,
	uprightToSheet,
	fourPortMotif,
	connectCellGrid,
	ringGate
} from './geometry';
import { mirrorHalf, mirrorMean, mirrorSymmetric } from './fitted';

const key = (p: Point) => p.map((x) => x.toFixed(6)).join(',');

/** Clip an even-odd contour forest, joining crossings in filled-interval order.
 * Unlike clipping rings separately, this opens holes that meet the divider and
 * keeps all disconnected pieces. Touching contours may share a vertex, but each
 * returned contour is a closed cycle. */
export function clipContours(rings: Ring[], x: number, left: boolean): Ring[] {
	const edges: [Point, Point][] = [];
	const keep = (p: Point) => (left ? p[0] <= x : p[0] >= x);
	for (const r of rings)
		for (const [i, a] of r.entries()) {
			const b = r[(i + 1) % r.length],
				ka = keep(a),
				kb = keep(b);
			if (ka && kb) {
				if (!near(a, b)) edges.push([a, b]);
			} else if (ka !== kb) {
				const p = mix(a, b, (x - a[0]) / (b[0] - a[0]));
				p[0] = x;
				const pair: [Point, Point] = ka ? [a, p] : [p, b];
				if (!near(...pair)) edges.push(pair);
			}
		}
	const adjacency = () => {
		const map = new Map<string, number[]>();
		for (const [i, pair] of edges.entries())
			for (const p of pair) map.set(key(p), [...(map.get(key(p)) ?? []), i]);
		return map;
	};
	let adj = adjacency();
	const ends = [...adj.entries()]
		.filter(([, ids]) => ids.length === 1)
		.map(([k, ids]) => edges[ids[0]].find((p) => key(p) === k)!)
		.sort((a, b) => a[1] - b[1]);
	if (ends.length % 2)
		throw new ConstructionError('topology', 'Unpaired clipping intersection');
	for (let i = 0; i < ends.length; i += 2) edges.push([ends[i], ends[i + 1]]);
	adj = adjacency();
	if ([...adj.values()].some((ids) => ids.length % 2))
		throw new ConstructionError('topology', 'Unpaired clipping vertex');
	if ([...adj.values()].some((ids) => ids.length > 2)) {
		// A kissing contour is not an open or branching boundary. Extract each
		// closed walk at its repeated vertex instead of joining the touching
		// rings into one self-touching outline. The edge set and even-odd fill
		// stay unchanged; the eventual paper paths still need full validation.
		const used = new Set<number>(), rings: Ring[] = [];
		for (let start = 0; start < edges.length; start++) {
			if (used.has(start)) continue;
			const path: Point[] = [edges[start][0]], positions = new Map([[key(path[0]), 0]]);
			let at = path[0];
			for (;;) {
				const id = adj.get(key(at))!.find(i => !used.has(i));
				if (id === undefined) break;
				used.add(id);
				const edge = edges[id];
				at = key(edge[0]) === key(at) ? edge[1] : edge[0];
				const existing = positions.get(key(at));
				if (existing === undefined) {
					positions.set(key(at), path.length);
					path.push(at);
				} else {
					const ring = path.slice(existing);
					if (ring.length >= 3 && Math.abs(area(ring)) > 1e-6) rings.push(ring);
					for (const point of path.slice(existing + 1)) positions.delete(key(point));
					path.splice(existing + 1);
				}
			}
			if (path.length !== 1) throw new ConstructionError('topology', 'Open clipped contour');
		}
		return rings;
	}
	const used = new Set<number>(),
		result: Ring[] = [];
	for (let start = 0; start < edges.length; start++) {
		if (used.has(start)) continue;
		let p = edges[start][0];
		const ring: Ring = [];
		for (;;) {
			ring.push(p);
			const i = adj.get(key(p))!.find((i) => !used.has(i));
			if (i === undefined) break;
			used.add(i);
			const e = edges[i];
			p = key(e[0]) === key(p) ? e[1] : e[0];
			if (key(p) === key(ring[0])) break;
		}
		if (key(p) !== key(ring[0]))
			throw new ConstructionError('topology', 'Open clipped contour');
		if (ring.length >= 3 && Math.abs(area(ring)) > 1e-6) result.push(ring);
	}
	return result;
}

/** Atomic divider segments cancel within a sheet, or combine into an AB cut.
 * Splitting at every endpoint handles the different port positions of two cells. */
export function stitch(edges: Edge[], dividers: number[], axis: 0 | 1 = 0): Edge[] {
	let result = edges;
	const uprightX = (p: Point) =>
		(axis === 0 ? p[0] - p[1] : p[0] + p[1] - 100) * Math.SQRT1_2;
	const uprightY = (p: Point) =>
		(axis === 0 ? p[0] + p[1] - 100 : p[0] - p[1]) * Math.SQRT1_2;
	for (const x of dividers) {
		const on = (e: Edge) =>
			Math.abs(uprightX(e.from) - x) < 1e-5 &&
			Math.abs(uprightX(e.to) - x) < 1e-5;
		const selected = result.filter(on);
		const vertices = selected
			.flatMap((e) => [e.from, e.to])
			.sort((a, b) => uprightY(a) - uprightY(b))
			.filter(
				(p, i, all) => !i || Math.abs(uprightY(p) - uprightY(all[i - 1])) > 1e-5
			);
		const positions = vertices.map(uprightY);
		const canonical = (p: Point) =>
			Math.abs(uprightX(p) - x) < 1e-5
				? (vertices.find((q) => Math.abs(uprightY(p) - uprightY(q)) < 1e-5) ??
					p)
				: p;
		result = result
			.filter((e) => !on(e))
			.map((e) => ({ ...e, from: canonical(e.from), to: canonical(e.to) }));
		for (let i = 1; i < positions.length; i++) {
			const a = positions[i - 1],
				b = positions[i],
				y = (a + b) / 2;
			let bits = 0;
			for (const e of selected) {
				const lo = Math.min(uprightY(e.from), uprightY(e.to)),
					hi = Math.max(uprightY(e.from), uprightY(e.to));
				if (y > lo && y < hi)
					bits ^= e.family === 'A' ? 1 : e.family === 'B' ? 2 : 3;
			}
			if (bits)
				add(
					result,
					[vertices[i - 1], vertices[i]],
					bits === 3 ? 'AB' : bits === 1 ? 'A' : 'B',
					bits === 3 ? 'shared' : 'outline'
				);
		}
	}
	return result;
}

/** Attach both neighbours inside the widest filled part of their shared seam.
 * Clipping opens counters onto that seam, so its midpoint may otherwise land
 * in a hole. Sorting geometrically also makes opposite contour orders agree. */
export function filledSeamGate(parts: Ring[], axis: 0 | 1, value: number, target: number): Point | undefined {
	const spans: [number, number][] = [];
	for (const ring of parts) for (const [i, a] of ring.entries()) {
		const b = ring[(i + 1) % ring.length];
		if (Math.abs(a[axis] - value) < 1e-6 && Math.abs(b[axis] - value) < 1e-6)
			spans.push([Math.min(a[1 - axis], b[1 - axis]), Math.max(a[1 - axis], b[1 - axis])]);
	}
	spans.sort((a, b) => a[0] - b[0]);
	const merged: [number, number][] = [];
	for (const span of spans) {
		const last = merged.at(-1);
		if (last && span[0] <= last[1] + 1e-6) last[1] = Math.max(last[1], span[1]);
		else merged.push([...span]);
	}
	const rounded = (x: number) => Math.round(x * 1e6);
	merged.sort((a, b) => rounded((b[1] - b[0]) - (a[1] - a[0])) ||
		rounded(Math.abs((a[0] + a[1]) / 2 - target) - Math.abs((b[0] + b[1]) / 2 - target)) || a[0] - b[0]);
	const span = merged[0];
	if (!span) return;
	const t = (span[0] + span[1]) / 2;
	return uprightToSheet(axis === 0 ? [value, t] : [t, value]);
}

/** A counter opened onto a seam can become a separate filled component.
 * Give that component the shared gate: placing every gate on the surrounding
 * background leaves no open approach to its small outline. */
export function componentSeamGate(parts: Ring[], axis: 0 | 1, value: number, target: number): Point | undefined {
	const roots = forest(parts).filter(node => node.ring.some((point, i) =>
		Math.abs(point[axis] - value) < 1e-6 &&
		Math.abs(node.ring[(i + 1) % node.ring.length][axis] - value) < 1e-6));
	roots.sort((a, b) => Math.abs(area(a.ring)) - Math.abs(area(b.ring)));
	return filledSeamGate(roots.length > 1 ? [roots[0].ring] : parts, axis, value, target);
}

/** Keep panel widths comparable while moving dividers away from contour vertices.
 * A midpoint in a wider coordinate gap avoids grazing a tip or creating a tiny
 * clipped fragment. This changes only the invisible partition, never the motif. */
export function panelDividers(values: number[], low: number, high: number, count: number) {
	const sorted = [...new Set(values)].sort((a, b) => a - b), width = (high - low) / count;
	return Array.from({ length: count - 1 }, (_, i) => {
		const target = low + (i + 1) * width;
		const gaps = sorted.slice(1).map((b, j) => ({ midpoint: (sorted[j] + b) / 2, width: b - sorted[j] }))
			.filter(gap => Math.abs(gap.midpoint - target) < width * .25 && gap.width > 1e-5);
		const score = (gap: typeof gaps[number]) => gap.width / (1 + Math.abs(gap.midpoint - target) / width);
		gaps.sort((a, b) => score(b) - score(a));
		return gaps[0]?.midpoint ?? target;
	});
}

/** Points of the background inside a motif's box, nearest its centre first,
 * where the junction of four panels can lie. Its two seams then cross the
 * motif's paper but not each other: seams crossing inside the paper would make
 * a four-way joint no cut pattern allows. Each of the four panels around it
 * keeps some of the motif. Each point keeps clear of the outline, and of the
 * points before it. A convex motif has none: four panels with paper around a
 * point outside it cannot exist. */
export function backgroundJunctions(rings: Ring[], limit = 4): Point[] {
	const points = rings.flat();
	if (!points.length) return [];
	const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
	const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
	const extent = Math.max(right - left, bottom - top), centre: Point = [(left + right) / 2, (top + bottom) / 2];
	const outline = (p: Point) => Math.min(...rings.flatMap(r => r.map((a, i) => {
		const b = r[(i + 1) % r.length], d = sub(b, a), t = Math.max(0, Math.min(1, dot(sub(p, a), d) / (dot(d, d) || 1)));
		return distance(p, [a[0] + t * d[0], a[1] + t * d[1]]);
	})));
	const steps = 40, candidates: Point[] = [], ink: Point[] = [];
	for (let i = 1; i < steps; i++) for (let j = 1; j < steps; j++) {
		const p: Point = [left + (i / steps) * (right - left), top + (j / steps) * (bottom - top)];
		(rings.filter(r => inside(p, r)).length % 2 ? ink : candidates).push(p);
	}
	candidates.sort((a, b) => distance(a, centre) - distance(b, centre));
	// Every panel keeps a share of the motif's paper, not a sliver of it.
	const surrounded = (p: Point) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].every(([sx, sy]) =>
		ink.filter(q => (q[0] - p[0]) * sx > 0 && (q[1] - p[1]) * sy > 0).length >= .02 * ink.length);
	const chosen: Point[] = [];
	for (const p of candidates) {
		if (chosen.length >= limit) break;
		if (outline(p) < .04 * extent || !surrounded(p) || chosen.some(q => distance(p, q) < .15 * extent)) continue;
		chosen.push(p);
	}
	return chosen;
}

/** Points of the background where the seams through them (level and upright)
 * cross the outline most nearly square: by the narrowest angle at any
 * crossing, widest first, each with some paper in every panel round it (a
 * finer search than `backgroundJunctions`, and less paper: a seam that misses
 * a narrow point by a little leaves a panel little of the motif). */
export function squareJunctions(rings: Ring[], limit = 6): Point[] {
	const points = rings.flat();
	if (!points.length) return [];
	const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
	const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
	const extent = Math.max(right - left, bottom - top), steps = 60;
	const at = (i: number, j: number): Point => [left + (i / steps) * (right - left), top + (j / steps) * (bottom - top)];
	// Ink on the grid, and how much lies beyond each point each way round
	// (counts of the grid points at or past i, j, by quadrant via sums).
	const ink = Array.from({ length: steps + 1 }, (_, i) => Array.from({ length: steps + 1 }, (_, j) =>
		i > 0 && i < steps && j > 0 && j < steps && rings.filter(r => inside(at(i, j), r)).length % 2 ? 1 : 0));
	const sum = Array.from({ length: steps + 2 }, () => new Array<number>(steps + 2).fill(0));
	for (let i = steps; i >= 0; i--) for (let j = steps; j >= 0; j--)
		sum[i][j] = ink[i][j] + sum[i + 1][j] + sum[i][j + 1] - sum[i + 1][j + 1];
	const total = sum[0][0], beyond = (i0: number, i1: number, j0: number, j1: number) =>
		sum[i0][j0] - sum[i1 + 1][j0] - sum[i0][j1 + 1] + sum[i1 + 1][j1 + 1];
	const surrounded = (i: number, j: number) => [beyond(i + 1, steps, j + 1, steps), beyond(0, i - 1, j + 1, steps),
		beyond(0, i - 1, 0, j - 1), beyond(i + 1, steps, 0, j - 1)].every(n => n >= .01 * total);
	const outline = (p: Point) => Math.min(...rings.flatMap(r => r.map((a, i) => {
		const b = r[(i + 1) % r.length], d = sub(b, a), t = Math.max(0, Math.min(1, dot(sub(p, a), d) / (dot(d, d) || 1)));
		return distance(p, [a[0] + t * d[0], a[1] + t * d[1]]);
	})));
	// The narrowest angle a seam through p makes with an edge it crosses.
	const narrowest = (p: Point) => {
		let least = Math.PI / 2;
		for (const r of rings) for (const [i, a] of r.entries()) {
			const b = r[(i + 1) % r.length];
			for (const axis of [0, 1] as const) {
				if ((a[axis] - p[axis]) * (b[axis] - p[axis]) > 0 || a[axis] === b[axis]) continue;
				const d = sub(b, a), along = Math.abs(d[1 - axis]) / Math.hypot(d[0], d[1]);
				// The seam runs along the other axis: the angle between them.
				least = Math.min(least, Math.acos(Math.min(1, along)));
			}
		}
		return least;
	};
	const scored: { p: Point; angle: number }[] = [];
	for (let i = 1; i < steps; i++) for (let j = 1; j < steps; j++) {
		const p = at(i, j);
		if (ink[i][j] || !surrounded(i, j) || outline(p) < .04 * extent) continue;
		scored.push({ p, angle: narrowest(p) });
	}
	scored.sort((a, b) => b.angle - a.angle);
	const chosen: Point[] = [];
	for (const { p } of scored) {
		if (chosen.length >= limit) break;
		if (chosen.some(q => distance(p, q) < .15 * extent)) continue;
		chosen.push(p);
	}
	return chosen;
}

/** Shared cuts may meet an internal seam only at that seam's agreed gate.
 * Bounds and flags follow the gates: top, right, bottom, left, in upright space.
 * Outer sides are unrestricted. Use the same tolerance as divider stitching. */
export function panelSeamGuard(gates: Point[], bounds: number[], internal: boolean[], contours?: Ring[], clearance = 0) {
	// Irregular pieces can have an external gate on a divider's extension.
	// Constrain the actual clipped segments, including their endpoints, while
	// allowing that external approach beyond the piece's boundary.
	const upright = contours?.map(r => r.map(([x, y]): Point =>
		[(x - y) * Math.SQRT1_2, (x + y - 100) * Math.SQRT1_2]));
	const spans = upright && internal.map((enabled, side) => {
		const ranges: [number, number][] = [];
		if (!enabled) return ranges;
		const axis = side % 2 ? 0 : 1, other = 1 - axis, bound = bounds[side];
		for (const ring of upright) for (const [i, a] of ring.entries()) {
			if (Math.abs(a[axis] - bound) >= 1e-5) continue;
			const b = ring[(i + 1) % ring.length];
			ranges.push([a[other], a[other]]);
			if (Math.abs(b[axis] - bound) < 1e-5)
				ranges.push([Math.min(a[other], b[other]), Math.max(a[other], b[other])]);
		}
		return ranges;
	});
	return (point: Point) => {
		const u = (point[0] - point[1]) * Math.SQRT1_2,
			v = (point[0] + point[1] - 100) * Math.SQRT1_2;
		// A contact just beside a seam can leave a tiny outline arc on a
		// separate paper strip after stitching. Keep the agreed gate, but
		// leave room around the actual clipped segment and its endpoints.
		if (clearance > 0 && spans) return internal.every((seam, side) => {
			if (!seam || distance(point, gates[side]) < 1e-5) return true;
			const across = Math.abs((side % 2 ? u : v) - bounds[side]), along = side % 2 ? v : u;
			return !spans[side].some(([lo, hi]) =>
				Math.hypot(across, Math.max(lo - along, along - hi, 0)) < clearance);
		});
		return internal.every((seam, side) => !seam ||
			Math.abs((side % 2 ? u : v) - bounds[side]) >= 1e-5 ||
			spans && !spans[side].some(([lo, hi]) => (side % 2 ? v : u) >= lo - 1e-5 && (side % 2 ? v : u) <= hi + 1e-5) ||
			distance(point, gates[side]) < 1e-5);
	};
}

/** How `generatePanelFigure` divides the motif into panels and joins them. */
export type PanelOptions = {
	columns?: number;
	rows?: number;
	style?: 'rays' | 'check';
	/** Passed to the frame's legs (see `connectCellGrid`). */
	spread?: boolean;
	/** What gives each panel's part of the motif its connections. */
	route?: typeof fourPortMotif;
	/** How a panel's gates are placed: at its part's support, where a ray
	 * from the gate meets that part, or on the seams of a filled motif or of
	 * its separate components. */
	attachments?: 'support' | 'ray' | 'filled' | 'components';
	/** The seams placed by the motif (see `panelDividers`), not evenly. */
	adaptive?: boolean;
	/** The slope of the horizontal seams. */
	shear?: number;
	/** Turns of the four directions an open frame's outer gates look in. */
	angleOffsets?: readonly [number, number, number, number];
	/** Where the seams of two by two panels cross. */
	junction?: Point;
};

export function generatePanelFigure(rings: Ring[], frame: Frame | OpenFrame | undefined, size: number, scale: number, options: PanelOptions = {}) {
	// A motif that is its own mirror image, a seam on its middle: the panels either side are mirror images,
	// each given its hidden cuts by itself, so not always as mirror images; and a hidden cut one ends on the
	// seam the other may end there too, from the other side, where no paper can turn (the penguin's eyes,
	// each joined to the seam between them). It can also be made as its own mirror image (see
	// `mirrorImageOf`), which is what is made where it cannot be made as it is.
	// Made once for each way: the generator asks again where the first tears, and a refusal costs as much.
	const made = new Map<number, PanelFigure | ConstructionError | undefined>();
	const asMirrorImage: Mirror = (apart = 0) => {
		if (!made.has(apart)) try {
			const mirrored = middleSeam(rings, options);
			made.set(apart, mirrored && asOwnMirrorImage(panelFigure(mirrored, frame, size, scale, options, true, apart), asMirrorImage));
		} catch (error) {
			if (!(error instanceof ConstructionError)) throw error;
			made.set(apart, error);
		}
		const found = made.get(apart);
		if (found instanceof ConstructionError) throw found;
		return found;
	};
	let figure: ReturnType<typeof panelFigure>;
	try {
		figure = panelFigure(rings, frame, size, scale, options);
	} catch (error) {
		if (!(error instanceof ConstructionError)) throw error;
		try {
			const mirrored = asMirrorImage();
			if (mirrored) return Object.assign(mirrored, { mirrorOnly: true as const, holdsOnly: true as const });
		} catch (again) {
			if (!(again instanceof ConstructionError)) throw again;
		}
		throw error;
	}
	mirrorImages.set(figure, asMirrorImage);
	return figure;
}
type Mirror = (apart?: number) => PanelFigure | undefined;
const mirrorImages = new WeakMap<object, Mirror>();
/** The figures that are their own mirror images (see `mirrorImageOf`), each with what makes it again. */
const ownMirrorImages = new WeakMap<object, Mirror>();
const asOwnMirrorImage = <T extends object>(figure: T, again: Mirror): T => {
	ownMirrorImages.set(figure, again);
	return figure;
};
type PanelFigure = ReturnType<typeof panelFigure> & { strips?: number };
/** A panel figure of a motif that is its own mirror image, a seam on its middle, made as its own mirror
 * image: the panels of one side, their hidden cuts ending on that seam at the panels' gates only, where the
 * seam's own cuts turn, and their mirror images in the other paper; the lobes then share a template. None
 * where the figure is not such a one; a ConstructionError where it cannot be made so. With `apart`, the two
 * hidden cuts that meet a hole meet it that far apart where they can: the paper inside hangs by what lies
 * between them (the owl's eyes). A figure that is its own mirror image already (`mirrorOnly`: one that
 * could not be made otherwise) is made again. */
export function mirrorImageOf(figure: object, apart = 0): PanelFigure | undefined {
	return (ownMirrorImages.get(figure) ?? mirrorImages.get(figure))?.(apart);
}
/** Whether a figure could only be made as its own mirror image (see `generatePanelFigure`); a copy of one
 * says so too. */
export const mirrorOnly = (figure: object) => !!(figure as { mirrorOnly?: boolean }).mirrorOnly;
/** Whether a figure is one that could not be made at all before it was made as its own mirror image, or with
 * its outer gates on the ring: where it was refused the frame's next ways came, some on fewer strips with
 * paper that holds, so it is kept only where its own paper holds (see the generator's `finishConstruction`).
 * A copy of one says so too. */
export const holdsOnly = (figure: object) => !!(figure as { holdsOnly?: boolean }).holdsOnly;
/** A figure made from a panel figure `from` (a sunburst round it), which can be made as its own mirror image
 * wherever `from` can: `border` of that image. */
export function withMirrorImage<T extends object>(figure: T, from: object, border: (inner: PanelFigure) => PanelFigure): T {
	const bordered = (inner: Mirror): Mirror => apart => {
		const mirrored = inner(apart);
		return mirrored && asOwnMirrorImage(border(mirrored), bordered(inner));
	};
	const image = mirrorImages.get(from), own = ownMirrorImages.get(from);
	if (image) mirrorImages.set(figure, bordered(image));
	if (own) ownMirrorImages.set(figure, bordered(own));
	return Object.assign(figure, mirrorOnly(from) && { mirrorOnly: true as const }, holdsOnly(from) && { holdsOnly: true as const });
}
/** A motif that is its own mirror image (see `mirrorSymmetric`), exactly (see `mirrorMean`, `mirrorHalf`),
 * where a panel seam lies on its middle: an even number of even columns. */
function middleSeam(rings: Ring[], { columns = 2, adaptive, shear, junction }: PanelOptions): Ring[] | undefined {
	if (columns % 2 || adaptive || shear || junction || !rings.length) return;
	const xs = rings.flat().map(p => p[0]), middle = (Math.min(...xs) + Math.max(...xs)) / 2;
	return mirrorSymmetric(rings.map(ring => ring.map(([x, y]): Point => [x - middle, y]))) ? mirrorMean(rings) ?? mirrorHalf(rings) : undefined;
}
function panelFigure(
	rings: Ring[],
	frame: Frame | OpenFrame | undefined,
	size: number,
	scale: number,
	{
		columns: count = 2, style = 'rays', rows = 1, spread = false, route = fourPortMotif, attachments = 'support',
		adaptive = false, shear = 0, angleOffsets = [0, 0, 0, 0], junction
	}: PanelOptions = {},
	/** The panels right of the middle are the mirror images of those left of it (see `generatePanelFigure`). */
	mirrored = false,
	/** How far apart the two hidden cuts that meet a hole meet it, where they can (see `mirrorImageOf`). */
	apart = 0
) {
	// Without a centre panel, the frame is open: its legs meet the paper edges.
	const open = typeof frame === 'string' ? undefined : frame ?? FITTED;
	const factor = size * scale;
	const artworkUpright = rings.map((r) =>
		r.map(([x, y]) => [x * factor, y * factor] as Point)
	);
	// Work in coordinates with horizontal panel seams, then undo the shear
	// before attaching the frame. Only the invisible partition is tilted:
	// the visible motif, counters and surrounding frame keep their shape.
	const upright = shear ? artworkUpright.map(r => r.map(([x, y]): Point => [x, y - shear * x])) : artworkUpright;
	const points = upright.flat();
	if (!points.length) throw new ConstructionError('empty', 'No contour');
	const xs = points.map((p) => p[0]),
		ys = points.map((p) => p[1]);
	const left = Math.min(...xs) - 2,
		right = Math.max(...xs) + 2,
		top = Math.min(...ys) - 2,
		bottom = Math.max(...ys) + 2;
	const width = (right - left) / count,
		height = (bottom - top) / rows;
	const vertical = adaptive ? panelDividers(xs, left, right, count) : Array.from(
		{ length: count - 1 },
		(_, i) => left + (i + 1) * width
	);
	const horizontal = adaptive ? panelDividers(ys, top, bottom, rows) : Array.from(
		{ length: rows - 1 },
		(_, i) => top + (i + 1) * height
	);
	if (junction) {
		if (count !== 2 || rows !== 2 || !junction.every(Number.isFinite) ||
			junction[0] <= left || junction[0] >= right || junction[1] <= top || junction[1] >= bottom)
			throw new ConstructionError('topology', 'Invalid four-panel junction');
		vertical[0] = junction[0];
		horizontal[0] = junction[1];
	}
	const xLines = [left, ...vertical, right], yLines = [top, ...horizontal, bottom];
	let edges: Edge[] = [];
	const cells: Point[][][] = [];
	const swap = (r: Ring): Ring => r.map(([x, y]) => [y, x]);
	// A point's mirror image across the middle seam, and a panel's edges as their mirror images are cut: in
	// the other paper.
	const image = (p: Point): Point => {
		const x = (p[0] - p[1]) * Math.SQRT1_2, y = (p[0] + p[1] - 100) * Math.SQRT1_2;
		return uprightToSheet([2 * vertical[count / 2 - 1] - x, y]);
	};
	const ring = open || shear ? undefined : frameRing(frame as Frame, size), ringRadius = ring ? Math.min(...ring.map(p => distance(p, [50, 50]))) : 0;
	let onRing = false;
	const routed: Edge[][][] = [];
	for (let row = 0; row < rows; row++) {
		cells.push([]);
		routed.push([]);
		for (let col = 0; col < count; col++) {
			if (mirrored && col >= count / 2) {
				const [up, right, down, left] = cells[row][count - 1 - col];
				cells[row].push([up, left, down, right].map(image));
				edges.push(...routed[row][count - 1 - col].map(e =>
					({ ...e, from: image(e.from), to: image(e.to), family: e.family === 'A' ? 'B' as const : e.family === 'B' ? 'A' as const : e.family })));
				continue;
			}
			const before = edges.length;
			const lo = adaptive || junction ? xLines[col] : left + col * width,
				hi = adaptive || junction ? xLines[col + 1] : lo + width,
				up = adaptive || junction ? yLines[row] : top + row * height,
				down = adaptive || junction ? yLines[row + 1] : up + height;
			let parts = upright;
			if (col) parts = clipContours(parts, lo, false);
			if (col < count - 1) parts = clipContours(parts, hi, true);
			if (row) parts = clipContours(parts.map(swap), up, false).map(swap);
			if (row < rows - 1)
				parts = clipContours(parts.map(swap), down, true).map(swap);
			if (!parts.length) throw new ConstructionError('topology', 'Empty panel');
			const x = (lo + hi) / 2,
				y = (up + down) / 2;
			const gates = [
				[x, up],
				[hi, y],
				[x, down],
				[lo, y]
			].map((p) => uprightToSheet(p as Point));
			// A motif that nearly fills its frame has its box's sides at the ring or beyond it: an outer gate
			// there is joined to the ring back across the motif's connections. It is the ring's own gate
			// instead (see `ringGate`), which the hidden cut then leaves straight for the motif.
			if (ring) for (const [side, outside] of [row === 0, col === count - 1, row === rows - 1, col === 0].entries())
				if (outside && distance(gates[side], [50, 50]) > ringRadius - 1e-6) {
					gates[side] = ringGate(ring, side, side % 2 ? row : col, side % 2 ? rows : count, style, spread);
					onRing = true;
				}
			if (attachments === 'filled' || attachments === 'components') {
				const gate = attachments === 'components' ? componentSeamGate : filledSeamGate;
				if (row) gates[0] = gate(parts, 1, up, x) ?? gates[0];
				if (row < rows - 1) gates[2] = gate(parts, 1, down, x) ?? gates[2];
				if (col) gates[3] = gate(parts, 0, lo, y) ?? gates[3];
				if (col < count - 1) gates[1] = gate(parts, 0, hi, y) ?? gates[1];
			}
			const contours = parts.map(r => r.map(uprightToSheet));
			const angles = [Math.PI / 4, (3 * Math.PI) / 4, (-3 * Math.PI) / 4, -Math.PI / 4];
			if (open) {
				// In the close-fitting template, outer grid lines meet the actual
				// silhouette of each panel. Interior gates retain the shared seam.
				// A wedge's tip stays its gap further out, on the same direction.
				const outward = (point: Point, side: number): Point => open.gap
					? [point[0] - open.gap * Math.cos(angles[side]), point[1] - open.gap * Math.sin(angles[side])] : point;
				for (const [side, outside] of [row === 0, col === count - 1, row === rows - 1, col === 0].entries()) {
					if (!outside) continue;
					if (attachments !== 'support') {
						// An extremum at the seam can belong to both panels. Project
						// inward from this panel's side to give it its own attachment.
						const origin = gates[side];
						const hits = contours.flatMap(r => {
							try { return [ray(r, origin, angles[side]).point]; }
							catch (error) {
								if (!(error instanceof ConstructionError)) throw error;
								return [];
							}
						});
						if (hits.length) {
							gates[side] = outward(hits.reduce((a, b) => distance(a, origin) < distance(b, origin) ? a : b), side);
							continue;
						}
					}
					// An outer support may move along the same silhouette without
					// changing the shared seam between neighbouring panels.
					const angle = angles[side] + Math.PI + angleOffsets[side], d = direction(angle);
					gates[side] = outward(contours.map(r => support(r, angle).point)
						.reduce((a, b) => dot(a, d) > dot(b, d) ? a : b), side);
				}
			}
			route(
				edges,
				contours,
				gates,
				angles,
				gridClearance(count + rows + 1),
				undefined,
				undefined,
				{
					...attachments === 'components' && { boundaryIslands: true },
					...apart && { apart },
					...mirrored && col === count / 2 - 1 && {
						connectionAllowed: (p: Point) => Math.abs((p[0] - p[1]) * Math.SQRT1_2 - vertical[col]) > 1e-4 || gates.some(gate => distance(gate, p) < 1e-6)
					}
				}
			);
			routed[row].push(edges.slice(before));
			cells[row].push(gates);
		}
	}
	edges = stitch(stitch(edges, vertical), horizontal, 1);
	if (shear) {
		const restore = (p: Point): Point => {
			const x = (p[0] - p[1]) * Math.SQRT1_2,
				y = (p[0] + p[1] - 100) * Math.SQRT1_2;
			return uprightToSheet([x, y + shear * x]);
		};
		edges = edges.map(edge => ({ ...edge, from: restore(edge.from), to: restore(edge.to) }));
		for (const row of cells) for (const gates of row)
			for (let side = 0; side < gates.length; side++) gates[side] = restore(gates[side]);
	}
	connectCellGrid(edges, cells, open ? undefined : frameRing(frame as Frame, size), style, spread, open);
	const artwork = artworkUpright.map(r => r.map(uprightToSheet));
	return {
		geometry: compile(edges),
		edges,
		artwork,
		...(open ? { domain: [...cells.flat(), ...artwork] } : {}),
		// A figure that could not be made before (see `holdsOnly`).
		...onRing && { holdsOnly: true as const }
	};
}
