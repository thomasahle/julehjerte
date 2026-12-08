/**
 * The cuts of a lobe as a row of boundaries: the first and the last lie along the woven square's
 * edges, and the strips are what lies between neighbours. After an edit the row is put right
 * again here: an outer boundary that was pulled in is replaced, one that came to lie on an edge
 * is taken out, and the cuts are numbered in the order they lie.
 *
 * Nothing here knows the editor's state: each function takes the cuts and gives new ones.
 */
import type { Finger, LobeId, Vec } from '$lib/types/heart';
import { MAX_GRID_SIZE, MIN_GRID_SIZE } from '$lib/constants';
import { cloneSegments, updateFingerSegments } from '$lib/geometry/bezierSegments';
import { vecAdd, vecSub } from '$lib/geometry/vec';
import { idForBoundary } from '$lib/editor/cutIds';
import { projectEndpoint, type OverlapRect } from '$lib/editor/curveSymmetry';

/** How far an outer boundary's ends may be from the edge and still be the edge. */
const OUTER_EDGE_TOL = 0.75;
/** A boundary next to an outer one whose ends are this near the edge is taken out: it was dragged onto it. */
const OUTER_EDGE_REMOVE_TOL = 5;

/** A lobe's cuts in the order they lie: the left lobe's from the top, the right lobe's from the left. */
function inOrder(fingers: Finger[], lobe: LobeId): Finger[] {
	const at = lobe === 'left' ? (f: Finger) => f.segments[0]?.p0.y ?? 0 : (f: Finger) => f.segments[0]?.p0.x ?? 0;
	return fingers
		.filter((f) => f.lobe === lobe)
		.slice()
		.sort((a, b) => at(a) - at(b));
}

/** A plain new boundary of `lobe` across the square at `pos`: at height `pos` for the left lobe, at `pos` across for the right. */
export function newBoundary(rect: OverlapRect, lobe: LobeId, pos: number, id: string): Finger {
	const { left, right, top, bottom } = rect;
	const width = right - left;
	const height = bottom - top;

	if (lobe === 'right') {
		const x = pos;
		const p0: Vec = { x, y: bottom };
		const p3: Vec = { x, y: top };
		// Add slight curve like createDefaultFingers (with bow = 0 for neutral curve)
		const p1: Vec = { x: p0.x, y: p0.y - height * 0.3 };
		const p2: Vec = { x: p3.x, y: p3.y + height * 0.3 };
		return { id, lobe, segments: [{ p0, p1, p2, p3 }] };
	}

	const y = pos;
	const p0: Vec = { x: right, y };
	const p3: Vec = { x: left, y };
	// Add slight curve like createDefaultFingers (with bow = 0 for neutral curve)
	const p1: Vec = { x: p0.x - width * 0.3, y: p0.y };
	const p2: Vec = { x: p3.x + width * 0.3, y: p3.y };
	return { id, lobe, segments: [{ p0, p1, p2, p3 }] };
}

/** The cut with both its ends put on the edges they belong to, their handles moved with them. */
export function endsOnEdges(rect: OverlapRect, f: Finger): Finger {
	const segments = cloneSegments(f.segments);
	if (!segments.length) return f;
	const first = segments[0]!;
	const last = segments[segments.length - 1]!;
	const nextP0 = projectEndpoint(rect, f, first.p0, 'p0');
	if (nextP0.x !== first.p0.x || nextP0.y !== first.p0.y) {
		const d = vecSub(nextP0, first.p0);
		first.p0 = nextP0;
		first.p1 = vecAdd(first.p1, d);
	}
	const nextP3 = projectEndpoint(rect, f, last.p3, 'p3');
	if (nextP3.x !== last.p3.x || nextP3.y !== last.p3.y) {
		const d = vecSub(nextP3, last.p3);
		last.p3 = nextP3;
		last.p2 = vecAdd(last.p2, d);
	}
	return updateFingerSegments(f, segments);
}

/** The cut moved as a whole by `delta`. */
function translated(f: Finger, delta: Vec): Finger {
	const segs = cloneSegments(f.segments);
	for (const seg of segs) {
		seg.p0 = vecAdd(seg.p0, delta);
		seg.p1 = vecAdd(seg.p1, delta);
		seg.p2 = vecAdd(seg.p2, delta);
		seg.p3 = vecAdd(seg.p3, delta);
	}
	return updateFingerSegments(f, segs);
}

/**
 * The cuts named by where they lie (the left lobe's first, then the right's), and which name
 * each old name became.
 */
export function renumbered(fingers: Finger[]): { fingers: Finger[]; idMap: Map<string, string> } {
	const idMap = new Map<string, string>();
	const named = (lobe: LobeId) =>
		inOrder(fingers, lobe).map((f, i) => {
			const nextId = idForBoundary(lobe, i);
			idMap.set(f.id, nextId);
			return f.id === nextId ? f : { ...f, id: nextId };
		});
	return { fingers: [...named('left'), ...named('right')], idMap };
}

export type OuterBoundaries = {
	/** The cuts with their outer boundaries in place; the array given when nothing changed. */
	fingers: Finger[];
	changed: boolean;
	insertedTop: boolean;
	insertedBottom: boolean;
	insertedLeft: boolean;
	insertedRight: boolean;
};

/**
 * Every side of the square given its outer boundary. Where the outermost cut of a side no longer
 * lies on the edge (it was pulled in, and is now a cut of the heart), a new plain one is put on
 * the edge, named by `newId`. With the most strips the heart may have, the outermost cut is put
 * back on the edge instead. `rectOf` gives the woven square of a set of cuts: it is read from
 * the cuts' ends, so it is asked again once a cut has been moved.
 */
export function outerBoundariesEnsured(
	fingers: Finger[],
	rectOf: (fingers: Finger[]) => OverlapRect,
	newId: (lobe: LobeId) => string
): OuterBoundaries {
	const rect = rectOf(fingers);
	const { left, right, top, bottom } = rect;

	const endpoints = (f: Finger) => {
		const segs = f.segments;
		if (!segs.length) return null;
		return { p0: segs[0]!.p0, p3: segs[segs.length - 1]!.p3 };
	};

	const leftCurves = fingers.filter((f) => f.lobe === 'left');
	const rightCurves = fingers.filter((f) => f.lobe === 'right');

	const minBy = (arr: Finger[], key: (f: Finger) => number) => {
		let best: Finger | null = null;
		let bestK = Infinity;
		for (const f of arr) {
			const k = key(f);
			if (k < bestK) {
				best = f;
				bestK = k;
			}
		}
		return best;
	};
	const maxBy = (arr: Finger[], key: (f: Finger) => number) => {
		let best: Finger | null = null;
		let bestK = -Infinity;
		for (const f of arr) {
			const k = key(f);
			if (k > bestK) {
				best = f;
				bestK = k;
			}
		}
		return best;
	};

	const topFinger = minBy(leftCurves, (f) => f.segments[0]?.p0.y ?? 0);
	const bottomFinger = maxBy(leftCurves, (f) => f.segments[0]?.p0.y ?? 0);
	const leftFinger = minBy(rightCurves, (f) => f.segments[0]?.p0.x ?? 0);
	const rightFinger = maxBy(rightCurves, (f) => f.segments[0]?.p0.x ?? 0);

	const topE = topFinger ? endpoints(topFinger) : null;
	const bottomE = bottomFinger ? endpoints(bottomFinger) : null;
	const leftE = leftFinger ? endpoints(leftFinger) : null;
	const rightE = rightFinger ? endpoints(rightFinger) : null;

	const hasTop = !!topE && Math.abs(topE.p0.y - top) <= OUTER_EDGE_TOL && Math.abs(topE.p3.y - top) <= OUTER_EDGE_TOL;
	const hasBottom =
		!!bottomE && Math.abs(bottomE.p0.y - bottom) <= OUTER_EDGE_TOL && Math.abs(bottomE.p3.y - bottom) <= OUTER_EDGE_TOL;
	const hasLeft =
		!!leftE && Math.abs(leftE.p0.x - left) <= OUTER_EDGE_TOL && Math.abs(leftE.p3.x - left) <= OUTER_EDGE_TOL;
	const hasRight =
		!!rightE && Math.abs(rightE.p0.x - right) <= OUTER_EDGE_TOL && Math.abs(rightE.p3.x - right) <= OUTER_EDGE_TOL;

	const missingTop = !hasTop;
	const missingBottom = !hasBottom;
	const missingLeft = !hasLeft;
	const missingRight = !hasRight;

	const toAddLeft = (missingTop ? 1 : 0) + (missingBottom ? 1 : 0);
	const toAddRight = (missingLeft ? 1 : 0) + (missingRight ? 1 : 0);

	const newCurves: Finger[] = [];
	let next = fingers;
	let changed = false;
	let insertedTop = false;
	let insertedBottom = false;
	let insertedLeft = false;
	let insertedRight = false;

	// The cut put back on its edge: moved there as a whole, then its ends set on their edges.
	const backOnEdge = (id: string, delta: Vec) => {
		next = next.map((f) => (f.id === id ? translated(f, delta) : f));
		const moved = rectOf(next);
		next = next.map((f) => (f.id === id ? endsOnEdges(moved, f) : f));
	};

	if (toAddLeft) {
		const nextStrips = leftCurves.length + toAddLeft - 1;
		if (nextStrips <= MAX_GRID_SIZE) {
			if (missingTop) {
				newCurves.push(newBoundary(rect, 'left', top, newId('left')));
				insertedTop = true;
			}
			if (missingBottom) {
				newCurves.push(newBoundary(rect, 'left', bottom, newId('left')));
				insertedBottom = true;
			}
			changed = true;
		} else {
			// At max strips: snap the existing outer boundary back to the edge.
			if (missingTop && topFinger && topE) {
				backOnEdge(topFinger.id, { x: 0, y: top - topE.p0.y });
				changed = true;
			}
			if (missingBottom && bottomFinger && bottomE) {
				backOnEdge(bottomFinger.id, { x: 0, y: bottom - bottomE.p0.y });
				changed = true;
			}
		}
	}

	if (toAddRight) {
		const nextStrips = rightCurves.length + toAddRight - 1;
		if (nextStrips <= MAX_GRID_SIZE) {
			if (missingLeft) {
				newCurves.push(newBoundary(rect, 'right', left, newId('right')));
				insertedLeft = true;
			}
			if (missingRight) {
				newCurves.push(newBoundary(rect, 'right', right, newId('right')));
				insertedRight = true;
			}
			changed = true;
		} else {
			if (missingLeft && leftFinger && leftE) {
				backOnEdge(leftFinger.id, { x: left - leftE.p0.x, y: 0 });
				changed = true;
			}
			if (missingRight && rightFinger && rightE) {
				backOnEdge(rightFinger.id, { x: right - rightE.p0.x, y: 0 });
				changed = true;
			}
		}
	}

	if (newCurves.length) next = [...next, ...newCurves];
	const added = newCurves.length > 0;
	return { fingers: next, changed: changed || added, insertedTop, insertedBottom, insertedLeft, insertedRight };
}

/**
 * The cuts without those that were dragged onto an edge: the boundary next to an outer one is
 * taken out when both its ends lie on that edge, unless the lobe then had too few strips.
 * `removedTop` and `removedLeft` say whether a strip went at the top or the left, which shifts
 * the squares' colours.
 */
export function nearEdgeBoundariesRemoved(
	fingers: Finger[],
	rect: OverlapRect
): { fingers: Finger[]; removed: Set<string>; removedTop: boolean; removedLeft: boolean } {
	const { left, right, top, bottom } = rect;

	const endpointsMatch = (finger: Finger, axis: 'x' | 'y', pos: number, tol: number) => {
		const segs = finger.segments;
		if (!segs.length) return false;
		const first = segs[0]!;
		const last = segs[segs.length - 1]!;
		const a = axis === 'x' ? first.p0.x : first.p0.y;
		const b = axis === 'x' ? last.p3.x : last.p3.y;
		return Math.abs(a - pos) <= tol && Math.abs(b - pos) <= tol;
	};

	const sortedLeft = inOrder(fingers, 'left');
	const sortedRight = inOrder(fingers, 'right');

	const removed = new Set<string>();

	const maybeRemoveNearEdge = (boundaries: Finger[], which: 'min' | 'max', axis: 'x' | 'y', edgePos: number): boolean => {
		const strips = Math.max(0, boundaries.length - 1);
		if (strips <= MIN_GRID_SIZE) return false;
		const idx = which === 'min' ? 1 : boundaries.length - 2;
		const candidate = boundaries[idx];
		if (!candidate) return false;
		if (endpointsMatch(candidate, axis, edgePos, OUTER_EDGE_REMOVE_TOL)) {
			removed.add(candidate.id);
			return true;
		}
		return false;
	};

	const removedTop = maybeRemoveNearEdge(sortedLeft, 'min', 'y', top);
	maybeRemoveNearEdge(sortedLeft, 'max', 'y', bottom);
	const removedLeft = maybeRemoveNearEdge(sortedRight, 'min', 'x', left);
	maybeRemoveNearEdge(sortedRight, 'max', 'x', right);

	return { fingers: removed.size ? fingers.filter((f) => !removed.has(f.id)) : fingers, removed, removedTop, removedLeft };
}
