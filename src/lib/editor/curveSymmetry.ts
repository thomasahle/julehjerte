/**
 * The geometry of the editor's symmetries: where a point's image lies when a cut mirrors or
 * turns onto itself, onto the other cuts of its lobe, or onto the other lobe, and how a cut is
 * changed to stay symmetric when a node or a handle moves.
 *
 * Nothing here knows the editor's state. `rect` is the woven square (the lobes' overlap) in the
 * editor's coordinates, and `anti` chooses the turned symmetry over the mirrored one.
 */
import type { Finger, LobeId, Vec } from '$lib/types/heart';
import type { SymmetryMode } from '$lib/paint/symmetry';
import { clamp } from '$lib/utils/math';
import type { OverlapRect } from '$lib/utils/overlapRect';
import { cloneSegments, reverseSegments, updateFingerSegments, type BezierSegment } from '$lib/geometry/bezierSegments';
import { vecAdd, vecLerp, vecSub } from '$lib/geometry/vec';
import { pointReflectAcrossMidpoint, reflectAcrossChordBisector } from '$lib/utils/symmetry';

export type { OverlapRect };

/** The nodes of a cut, in order: one more than its segments. */
export function getAnchorPositions(segments: BezierSegment[]): Vec[] {
	if (!segments.length) return [];
	const anchors: Vec[] = [segments[0]!.p0];
	for (let i = 0; i < segments.length; i++) anchors.push(segments[i]!.p3);
	return anchors;
}

/** A cut's end put back on the edge of the woven square it belongs to: the left lobe's cuts run from the right edge to the left, the right lobe's from the bottom to the top. */
export function projectEndpoint(rect: OverlapRect, finger: Finger, point: Vec, pointKey: 'p0' | 'p3'): Vec {
	const { left: minX, right: maxX, top: minY, bottom: maxY } = rect;

	if (finger.lobe === 'left') {
		const y = clamp(point.y, minY, maxY);
		const x = pointKey === 'p0' ? maxX : minX;
		return { x, y };
	}

	const x = clamp(point.x, minX, maxX);
	const y = pointKey === 'p0' ? maxY : minY;
	return { x, y };
}

/** Move the given nodes by `delta`, their handles with them; an end stays on its edge. Changes `segments` in place. */
export function applyDeltaToAnchorsInSegments(
	rect: OverlapRect,
	finger: Finger,
	segments: BezierSegment[],
	anchors: Iterable<number>,
	delta: Vec
): BezierSegment[] {
	if (!segments.length) return segments;
	const n = segments.length;

	const anchorList = Array.from(anchors)
		.filter((idx) => Number.isFinite(idx) && idx >= 0 && idx <= n)
		.slice()
		.sort((a, b) => a - b);

	// Endpoints: project back onto the correct edges.
	for (const idx of anchorList) {
		if (idx !== 0 && idx !== n) continue;
		if (idx === 0) {
			const old = segments[0]!.p0;
			const desired = vecAdd(old, delta);
			const nextP0 = projectEndpoint(rect, finger, desired, 'p0');
			const d = vecSub(nextP0, old);
			segments[0]!.p0 = nextP0;
			segments[0]!.p1 = vecAdd(segments[0]!.p1, d);
		} else {
			const last = segments[n - 1]!;
			const old = last.p3;
			const desired = vecAdd(old, delta);
			const nextP3 = projectEndpoint(rect, finger, desired, 'p3');
			const d = vecSub(nextP3, old);
			last.p3 = nextP3;
			last.p2 = vecAdd(last.p2, d);
		}
	}

	// Internal anchors: move junction and translate adjacent handles.
	for (const idx of anchorList) {
		if (idx <= 0 || idx >= n) continue;
		const seg = segments[idx]!;
		const prev = segments[idx - 1]!;
		const old = seg.p0;
		const next = vecAdd(old, delta);
		const d = vecSub(next, old);
		seg.p0 = next;
		prev.p3 = next;
		prev.p2 = vecAdd(prev.p2, d);
		seg.p1 = vecAdd(seg.p1, d);
	}

	return segments;
}

/** Where the cut's own symmetry puts `p`: mirrored (`anti` false) or turned (`anti` true). */
export function withinCurveMatePoint(segments: BezierSegment[], p: Vec, anti: boolean): Vec {
	if (!segments.length) return p;
	const p0 = segments[0]!.p0;
	const p3 = segments[segments.length - 1]!.p3;
	return anti ? pointReflectAcrossMidpoint(p0, p3, p) : reflectAcrossChordBisector(p0, p3, p);
}

/** A handle was moved: set the handle that is its image. */
export function applyWithinCurveSymmetryForControlInSegments(
	segments: BezierSegment[],
	segmentIndex: number,
	driver: 'p1' | 'p2',
	anti: boolean
) {
	const n = segments.length;
	if (!n) return;
	if (segmentIndex < 0 || segmentIndex >= n) return;
	const mateIdx = n - 1 - segmentIndex;
	const mate = (p: Vec) => withinCurveMatePoint(segments, p, anti);
	if (driver === 'p2') segments[mateIdx]!.p1 = mate(segments[segmentIndex]!.p2);
	else segments[mateIdx]!.p2 = mate(segments[segmentIndex]!.p1);
}

/** Make the whole cut symmetric, the half named by `sourceSide` deciding. */
export function applyWithinCurveSymmetryAllInSegments(
	rect: OverlapRect,
	finger: Finger,
	segments: BezierSegment[],
	sourceSide: 'start' | 'end',
	anti: boolean
) {
	const n = segments.length;
	if (!n) return;

	// Include endpoints in symmetry by aligning the opposite endpoint to match
	// the driver endpoint (so the chord becomes horizontal/vertical).
	const start = segments[0]!.p0;
	const end = segments[n - 1]!.p3;
	if (finger.lobe === 'left') {
		if (sourceSide === 'start') {
			const desiredEnd = projectEndpoint(rect, finger, { x: end.x, y: start.y }, 'p3');
			applyDeltaToAnchorsInSegments(rect, finger, segments, [n], vecSub(desiredEnd, end));
		} else {
			const desiredStart = projectEndpoint(rect, finger, { x: start.x, y: end.y }, 'p0');
			applyDeltaToAnchorsInSegments(rect, finger, segments, [0], vecSub(desiredStart, start));
		}
	} else {
		if (sourceSide === 'start') {
			const desiredEnd = projectEndpoint(rect, finger, { x: start.x, y: end.y }, 'p3');
			applyDeltaToAnchorsInSegments(rect, finger, segments, [n], vecSub(desiredEnd, end));
		} else {
			const desiredStart = projectEndpoint(rect, finger, { x: end.x, y: start.y }, 'p0');
			applyDeltaToAnchorsInSegments(rect, finger, segments, [0], vecSub(desiredStart, start));
		}
	}

	const mate = (p: Vec) => withinCurveMatePoint(segments, p, anti);

	const anchors: Vec[] = [];
	const outHandles: Vec[] = [];
	const inHandles: Array<Vec | null> = [];
	inHandles.length = n + 1;
	inHandles[0] = null;

	anchors[0] = segments[0]!.p0;
	for (let i = 0; i < n; i++) {
		outHandles[i] = segments[i]!.p1;
		inHandles[i + 1] = segments[i]!.p2;
		anchors[i + 1] = segments[i]!.p3;
	}

	for (let i = 0; i < n; i++) {
		const j = n - 1 - i;
		if (i >= j) break;
		const src = sourceSide === 'start' ? i : j;
		const dst = sourceSide === 'start' ? j : i;

		// dst segment is src segment reversed + mirrored/anti-mirrored.
		anchors[dst] = mate(anchors[src + 1]!);
		anchors[dst + 1] = mate(anchors[src]!);
		outHandles[dst] = mate(inHandles[src + 1]!);
		inHandles[dst + 1] = mate(outHandles[src]!);
	}

	if (n % 2 === 1) {
		const mid = (n - 1) / 2;
		if (sourceSide === 'start') {
			inHandles[mid + 1] = mate(outHandles[mid]!);
		} else {
			outHandles[mid] = mate(inHandles[mid + 1]!);
		}
	}

	for (let i = 0; i < n; i++) {
		const p0 = anchors[i]!;
		const p3 = anchors[i + 1]!;
		const p1 = outHandles[i]!;
		const p2 = inHandles[i + 1]!;
		segments[i] = { p0, p1, p2, p3 };
	}
}

/** Nodes were moved: move their images, and the handles beside them. */
export function applyWithinCurveSymmetryForMovedAnchors(
	rect: OverlapRect,
	finger: Finger,
	segments: BezierSegment[],
	movedAnchors: Iterable<number>,
	draggedAnchorIdx: number,
	anti: boolean
) {
	const n = segments.length;
	if (!n) return;

	const moved = Array.from(movedAnchors)
		.filter((idx) => Number.isFinite(idx) && idx >= 0 && idx <= n)
		.slice();

	const includesEndpoint = moved.some((idx) => idx === 0 || idx === n);
	if (includesEndpoint) {
		const sourceSide: 'start' | 'end' = draggedAnchorIdx >= n / 2 ? 'end' : 'start';
		applyWithinCurveSymmetryAllInSegments(rect, finger, segments, sourceSide, anti);
		return;
	}

	const matePoint = (p: Vec) => withinCurveMatePoint(segments, p, anti);
	const anchorPos = (idx: number): Vec => {
		if (idx <= 0) return segments[0]!.p0;
		if (idx >= n) return segments[n - 1]!.p3;
		return segments[idx]!.p0;
	};
	const moveAnchorTo = (idx: number, pos: Vec) => {
		const old = anchorPos(idx);
		const d = vecSub(pos, old);
		applyDeltaToAnchorsInSegments(rect, finger, segments, [idx], d);
	};

	for (const idx of moved) {
		const mateIdx = n - idx;
		if (mateIdx < 0 || mateIdx > n) continue;

		if (mateIdx === idx) {
			const a = anchorPos(idx);
			const projected = vecLerp(a, matePoint(a), 0.5);
			moveAnchorTo(idx, projected);
		} else {
			const desiredMate = matePoint(anchorPos(idx));
			moveAnchorTo(mateIdx, desiredMate);
		}

		// Also update the handle mates adjacent to this anchor.
		if (idx < n) {
			const mateSeg = n - 1 - idx;
			segments[mateSeg]!.p2 = matePoint(segments[idx]!.p1);
		}
		if (idx > 0) {
			const mateSeg = n - idx;
			segments[mateSeg]!.p1 = matePoint(segments[idx - 1]!.p2);
		}
	}
}

/** The cut made symmetric: after a handle's move (`segmentIndex`, `driver`), or the whole of it from its start. */
export function applyWithinCurveSymmetry(
	rect: OverlapRect,
	finger: Finger,
	anti: boolean,
	segmentIndex?: number,
	driver: 'p1' | 'p2' = 'p1'
): Finger {
	const segments = cloneSegments(finger.segments);
	if (!segments.length) return finger;

	if (segmentIndex != null) {
		applyWithinCurveSymmetryForControlInSegments(segments, segmentIndex, driver, anti);
		return updateFingerSegments(finger, segments);
	}

	applyWithinCurveSymmetryAllInSegments(rect, finger, segments, 'start', anti);
	return updateFingerSegments(finger, segments);
}

export function oppositeLobe(lobe: LobeId): LobeId {
	return lobe === 'left' ? 'right' : 'left';
}

/** A point of one lobe's cuts as the other lobe has it: mirrored in the square's diagonal, or in its other diagonal (`anti`). */
export function swapPointBetweenLobes(rect: OverlapRect, p: Vec, anti = false): Vec {
	const { left, top, width, height } = rect;
	const u = width ? (p.x - left) / width : 0;
	const v = height ? (p.y - top) / height : 0;
	if (!anti) return { x: left + v * width, y: top + u * height };
	return { x: left + (1 - v) * width, y: top + (1 - u) * height };
}

/** A point's image within its own lobe: mirrored in the lobe's middle line, or turned half way round the square's middle (`anti`). */
export function mirrorPointWithinLobe(rect: OverlapRect, lobe: LobeId, p: Vec, anti = false): Vec {
	const { left, top, width, height } = rect;
	const cx = left + width / 2;
	const cy = top + height / 2;
	if (anti) return { x: 2 * cx - p.x, y: 2 * cy - p.y };
	if (lobe === 'left') return { x: p.x, y: 2 * cy - p.y };
	return { x: 2 * cx - p.x, y: p.y };
}

/** An image of a cut: the cut number `index` of `lobe`, each point `map`'s of the cut's own; `reversed` where it runs the other way. */
export type CutImage = { lobe: LobeId; index: number; map: (p: Vec) => Vec; reversed: boolean };

/**
 * The cuts that follow cut number `index` of `lobe`, by the symmetry of a lobe's cuts and that of the two
 * lobes, alone and together. A lobe's cuts are numbered 0 to `last`, the same in both lobes where
 * `betweenLobes` is on. The middle cut is its own image within its lobe, and left as it is drawn.
 */
export function cutImages(rect: OverlapRect, lobe: LobeId, index: number, last: number, withinLobe: SymmetryMode, betweenLobes: SymmetryMode): CutImage[] {
	const images: CutImage[] = [];
	if (withinLobe !== 'off' && last - index !== index) {
		const anti = withinLobe === 'anti';
		images.push({ lobe, index: last - index, map: (p) => mirrorPointWithinLobe(rect, lobe, p, anti), reversed: anti });
	}
	if (betweenLobes === 'off') return images;
	const anti = betweenLobes === 'anti';
	const itself: CutImage = { lobe, index, map: (p) => p, reversed: false };
	return [
		...images,
		...[itself, ...images].map((image) => ({
			lobe: oppositeLobe(lobe),
			index: anti ? last - image.index : image.index,
			map: (p: Vec) => swapPointBetweenLobes(rect, image.map(p), anti),
			reversed: image.reversed !== anti
		}))
	];
}

/** A copy of `source` with every point sent through `mapPoint`, as the cut `targetId` of `targetLobe`; its ends are put on that lobe's edges. */
export function mapFinger(
	rect: OverlapRect,
	source: Finger,
	targetId: string,
	targetLobe: LobeId,
	mapPoint: (p: Vec) => Vec,
	reverseDirection = false
): Finger {
	const segments = source.segments;
	let mappedSegments = segments.map((seg) => ({
		p0: mapPoint(seg.p0),
		p1: mapPoint(seg.p1),
		p2: mapPoint(seg.p2),
		p3: mapPoint(seg.p3)
	}));
	const base: Finger = { id: targetId, lobe: targetLobe, segments: [] };
	if (!mappedSegments.length) return base;

	if (reverseDirection) {
		mappedSegments = reverseSegments(mappedSegments);
	}

	// Project endpoints to valid positions (and keep tangents by shifting adjacent controls).
	const first = mappedSegments[0]!;
	const last = mappedSegments[mappedSegments.length - 1]!;
	const projectedP0 = projectEndpoint(rect, base, first.p0, 'p0');
	if (projectedP0.x !== first.p0.x || projectedP0.y !== first.p0.y) {
		const d = vecSub(projectedP0, first.p0);
		first.p0 = projectedP0;
		first.p1 = vecAdd(first.p1, d);
	}
	const projectedP3 = projectEndpoint(rect, base, last.p3, 'p3');
	if (projectedP3.x !== last.p3.x || projectedP3.y !== last.p3.y) {
		const d = vecSub(projectedP3, last.p3);
		last.p3 = projectedP3;
		last.p2 = vecAdd(last.p2, d);
	}

	// The node types go with the nodes, counted from the other end on a copy that runs the other way.
	const n = mappedSegments.length;
	const nodeTypes = source.nodeTypes && Object.fromEntries(Object.entries(source.nodeTypes).map(([k, type]) => [String(reverseDirection ? n - Number(k) : Number(k)), type]));
	return { ...updateFingerSegments(base, mappedSegments), ...(nodeTypes ? { nodeTypes } : {}) };
}
