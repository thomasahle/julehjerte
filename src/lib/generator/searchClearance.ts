/**
 * The clearance rule the generator judges paper by: the editor's earlier
 * check, which tells a cut that comes close to itself from an ordinary bend by
 * how far apart the two places are along it. The generator's constructions,
 * retries and hard-to-cut spacings were all tuned with it.
 * The editor now searches each whole cut for a return on itself instead
 * (`$lib/geometry/curveReturns`), and also marks a needle tip, where a cut
 * turns back on itself through 180 degrees or more, which this rule leaves to
 * the generator's count of sharp tips; it is also far slower at the narrow
 * spacings a hard-to-cut heart is measured at. Coordinates are the editor's
 * internal pixels, as there.
 */
import type { Finger, Vec } from '$lib/types/heart';
import type { BezierSegment } from '$lib/geometry/bezierSegments';
import { bezierBBox, closestPointOnBezier, closestPointsBetweenBeziers, intersectBezierCurves, isLinearBezier } from '$lib/geometry/curves';
import { bezierPointClamped, segmentIntersection, splitBezierAt } from '$lib/geometry/cubic';
import { vecDist } from '$lib/geometry/vec';

const INTERSECTION_EPS = 0.5;
const MAX_INTERSECTION_DEPTH = 18;
const SELF_INTERSECTION_EPS = 0.2;
// Self-intersection checks ignore hits this close to the curve's own endpoints.
const SELF_ENDPOINT_TOLERANCE = 2;

type BBox = { x: number; y: number; width: number; height: number };

function bboxesOverlap(a: BBox, b: BBox): boolean {
	return a.x <= b.x + b.width && a.x + a.width >= b.x && a.y <= b.y + b.height && a.y + a.height >= b.y;
}

function bboxDistanceSq(a: BBox, b: BBox): number {
	const ax0 = a.x;
	const ay0 = a.y;
	const ax1 = a.x + a.width;
	const ay1 = a.y + a.height;
	const bx0 = b.x;
	const by0 = b.y;
	const bx1 = b.x + b.width;
	const by1 = b.y + b.height;

	let dx = 0;
	if (ax1 < bx0) dx = bx0 - ax1;
	else if (bx1 < ax0) dx = ax0 - bx1;

	let dy = 0;
	if (ay1 < by0) dy = by0 - ay1;
	else if (by1 < ay0) dy = ay0 - by1;

	return dx * dx + dy * dy;
}

function cross(a: Vec, b: Vec): number {
	return a.x * b.y - a.y * b.x;
}

function cubicDerivativeAt(seg: BezierSegment, t: number): Vec {
	const tt = Math.max(0, Math.min(1, t));
	const ax = -seg.p0.x + 3 * seg.p1.x - 3 * seg.p2.x + seg.p3.x;
	const bx = 3 * seg.p0.x - 6 * seg.p1.x + 3 * seg.p2.x;
	const cx = -3 * seg.p0.x + 3 * seg.p1.x;
	const ay = -seg.p0.y + 3 * seg.p1.y - 3 * seg.p2.y + seg.p3.y;
	const by = 3 * seg.p0.y - 6 * seg.p1.y + 3 * seg.p2.y;
	const cy = -3 * seg.p0.y + 3 * seg.p1.y;
	return { x: (3 * ax * tt + 2 * bx) * tt + cx, y: (3 * ay * tt + 2 * by) * tt + cy };
}

const GAUSS_5_X = [-0.9061798459, -0.5384693101, 0, 0.5384693101, 0.9061798459];
const GAUSS_5_W = [0.2369268851, 0.4786286705, 0.5688888889, 0.4786286705, 0.2369268851];

function cubicArcLength(seg: BezierSegment, t0: number, t1: number): number {
	if (t0 === t1) return 0;
	let a = t0;
	let b = t1;
	if (a > b) [a, b] = [b, a];
	const half = (b - a) / 2;
	const mid = (a + b) / 2;
	let sum = 0;
	for (let i = 0; i < GAUSS_5_X.length; i++) {
		const t = mid + half * GAUSS_5_X[i]!;
		const d = cubicDerivativeAt(seg, t);
		sum += GAUSS_5_W[i]! * Math.hypot(d.x, d.y);
	}
	return sum * half;
}

function cubicSelfIntersectionParams(seg: BezierSegment): { t1: number; t2: number } | null {
	const a = {
		x: -seg.p0.x + 3 * seg.p1.x - 3 * seg.p2.x + seg.p3.x,
		y: -seg.p0.y + 3 * seg.p1.y - 3 * seg.p2.y + seg.p3.y
	};
	const b = {
		x: 3 * seg.p0.x - 6 * seg.p1.x + 3 * seg.p2.x,
		y: 3 * seg.p0.y - 6 * seg.p1.y + 3 * seg.p2.y
	};
	const c = { x: -3 * seg.p0.x + 3 * seg.p1.x, y: -3 * seg.p0.y + 3 * seg.p1.y };
	const ab = cross(a, b);
	if (Math.abs(ab) < 1e-9) return null;
	const u = -cross(a, c) / ab;
	let v: number | null = null;
	if (Math.abs(a.x) > 1e-9) v = u * u + (b.x * u + c.x) / a.x;
	else if (Math.abs(a.y) > 1e-9) v = u * u + (b.y * u + c.y) / a.y;
	if (v == null) return null;
	const disc = u * u - 4 * v;
	if (disc <= 1e-9) return null;
	const root = Math.sqrt(disc);
	const t1 = 0.5 * (u - root);
	const t2 = 0.5 * (u + root);
	if (t1 <= 0 || t1 >= 1 || t2 <= 0 || t2 >= 1) return null;
	if (Math.abs(t1 - t2) < 1e-4) return null;
	return { t1, t2 };
}

function cubicSelfIntersectionLoopSize(seg: BezierSegment): number | null {
	const params = cubicSelfIntersectionParams(seg);
	if (!params) return null;
	const p1 = bezierPointClamped(seg, params.t1);
	const p2 = bezierPointClamped(seg, params.t2);
	if (vecDist(p1, p2) > SELF_INTERSECTION_EPS) return null;
	const t1 = Math.min(params.t1, params.t2);
	const t2 = Math.max(params.t1, params.t2);
	const total = cubicArcLength(seg, 0, 1);
	if (total <= 0) return null;
	const part = cubicArcLength(seg, t1, t2);
	return Math.min(part, total - part);
}

function hasAdjacentIntersection(segA: BezierSegment, segB: BezierSegment, join: Vec, minDist: number): boolean {
	if (isLinearBezier(segA) && isLinearBezier(segB)) {
		const hit = segmentIntersection(segA.p0, segA.p3, segB.p0, segB.p3);
		return hit !== null && vecDist(hit, join) >= minDist;
	}
	const stack: Array<{ a: BezierSegment; b: BezierSegment; depth: number }> = [{ a: segA, b: segB, depth: 0 }];
	while (stack.length) {
		const next = stack.pop();
		if (!next) break;
		const { a, b, depth } = next;
		const ba = bezierBBox(a);
		const bb = bezierBBox(b);
		if (!bboxesOverlap(ba, bb)) continue;

		const sizeA = Math.max(ba.width, ba.height);
		const sizeB = Math.max(bb.width, bb.height);
		if (depth >= MAX_INTERSECTION_DEPTH || (sizeA <= INTERSECTION_EPS && sizeB <= INTERSECTION_EPS)) {
			const hit = segmentIntersection(a.p0, a.p3, b.p0, b.p3);
			if (!hit) continue;
			if (vecDist(hit, join) < minDist) continue;
			return true;
		}

		if (sizeA >= sizeB) {
			const [a0, a1] = splitBezierAt(a, 0.5);
			stack.push({ a: a0, b, depth: depth + 1 }, { a: a1, b, depth: depth + 1 });
		} else {
			const [b0, b1] = splitBezierAt(b, 0.5);
			stack.push({ a, b: b0, depth: depth + 1 }, { a, b: b1, depth: depth + 1 });
		}
	}
	return false;
}

/**
 * How far apart two points of one curve are *along* it, following the curve from
 * the earlier to the later. Null when the two are in the same segment or the
 * lengths do not describe these segments.
 */
function curveArcSeparation(
	segs: BezierSegment[],
	prefixLengths: number[],
	idxA: number,
	tA: number,
	idxB: number,
	tB: number
): number | null {
	if (prefixLengths.length !== segs.length + 1) return null;
	let i = idxA;
	let j = idxB;
	let ti = tA;
	let tj = tB;
	if (i > j) {
		[i, j] = [j, i];
		[ti, tj] = [tj, ti];
	}
	if (i === j || i < 0 || j >= segs.length) return null;
	let forward = cubicArcLength(segs[i]!, ti, 1);
	if (j > i + 1) {
		forward += prefixLengths[j]! - prefixLengths[i + 1]!;
	}
	forward += cubicArcLength(segs[j]!, 0, tj);
	return forward;
}

function curveLoopSizeBetween(
	segs: BezierSegment[],
	prefixLengths: number[],
	idxA: number,
	tA: number,
	idxB: number,
	tB: number
): number | null {
	const total = prefixLengths[prefixLengths.length - 1] ?? 0;
	if (total <= 0) return null;
	const forward = curveArcSeparation(segs, prefixLengths, idxA, tA, idxB, tB);
	if (forward == null) return null;
	// A crossing cuts the curve into two loops; the smaller one is the sliver.
	const other = Math.max(0, total - forward);
	return Math.min(forward, other);
}

/** A minimum on a segment is not necessarily a minimum on the whole cut:
 * moving through a subdivision point may keep reducing the distance. Only
 * a local minimum on both sides can represent two nearby returning parts of
 * one cut. Ordinary bends have a descent direction towards their own join.
 * At a corner test both one-sided tangents, rather than averaging them away. */
function isLocalDistanceMinimum(segs: BezierSegment[], index: number, t: number, delta: Vec): boolean {
	const directions: Array<{ tangent: Vec; sign: number }> = [];
	const add = (seg: BezierSegment, at: number, sign: number) => {
		let tangent = cubicDerivativeAt(seg, at);
		if (Math.hypot(tangent.x, tangent.y) < 1e-9) {
			const a = bezierPointClamped(seg, Math.max(0, at - 1e-4));
			const b = bezierPointClamped(seg, Math.min(1, at + 1e-4));
			tangent = { x: b.x - a.x, y: b.y - a.y };
		}
		directions.push({ tangent, sign });
	};
	if (t > 1e-5) add(segs[index]!, t, -1);
	else if (index > 0) add(segs[index - 1]!, 1, -1);
	if (t < 1 - 1e-5) add(segs[index]!, t, 1);
	else if (index + 1 < segs.length) add(segs[index + 1]!, 0, 1);
	return directions.every(({ tangent, sign }) => {
		const derivative = sign * (delta.x * tangent.x + delta.y * tangent.y);
		const scale = Math.hypot(delta.x, delta.y) * Math.hypot(tangent.x, tangent.y);
		return derivative >= -1e-3 * scale;
	});
}

function segmentsHaveIssues(
	segsA: BezierSegment[],
	bboxesA: BBox[],
	endpointsA: { start: Vec; end: Vec },
	segsB: BezierSegment[],
	bboxesB: BBox[],
	endpointsB: { start: Vec; end: Vec },
	opts: {
		minDistance: number;
		endpointTolerance: number;
		proximityEndpointTolerance: number;
		skipAdjacent?: boolean;
		intersectionLoopThreshold?: number;
		/** Along-curve distance below which a curve returning near itself is one
		 * bend, not a neck of paper. Defaults to `minDistance`. */
		resolution?: number;
		/** Told of every place the curves come too near each other, the search then going on to the end. */
		found?: (a: Vec, b: Vec) => void;
	}
): boolean {
	const same = segsA === segsB;
	const skipAdjacent = opts.skipAdjacent ?? false;
	const minDist2 = opts.minDistance * opts.minDistance;
	const resolution = opts.resolution ?? opts.minDistance;
	const loopThreshold = same ? opts.intersectionLoopThreshold : undefined;
	const intersectionEps = loopThreshold != null ? 0.2 : INTERSECTION_EPS;
	let prefixLengths: number[] | null = null;
	if (same) {
		prefixLengths = [0];
		let total = 0;
		for (const seg of segsA) {
			total += cubicArcLength(seg, 0, 1);
			prefixLengths.push(total);
		}
	}
	for (let i = 0; i < segsA.length; i++) {
		const sa = segsA[i]!;
		const ba = bboxesA[i]!;
		const start = same ? i + (skipAdjacent ? 2 : 1) : 0;
		for (let j = start; j < segsB.length; j++) {
			const sb = segsB[j]!;
			const bb = bboxesB[j]!;
			if (bboxesOverlap(ba, bb)) {
				const ix = intersectBezierCurves(sa, sb);
				for (const pt of ix) {
					if (loopThreshold != null && prefixLengths) {
						const hitA = closestPointOnBezier(sa, pt);
						if (hitA.distance > intersectionEps) continue;
						const hitB = closestPointOnBezier(sb, pt);
						if (hitB.distance > intersectionEps) continue;
						if (vecDist(hitA.point, hitB.point) > intersectionEps) continue;
						const atEndpoint =
							vecDist(hitA.point, endpointsA.start) < opts.endpointTolerance ||
							vecDist(hitA.point, endpointsA.end) < opts.endpointTolerance ||
							vecDist(hitB.point, endpointsB.start) < opts.endpointTolerance ||
							vecDist(hitB.point, endpointsB.end) < opts.endpointTolerance;
						if (atEndpoint) continue;
						const loopSize = curveLoopSizeBetween(segsA, prefixLengths, i, hitA.t, j, hitB.t);
						if (loopSize != null && loopSize < loopThreshold) continue;
						if (opts.found) continue;
						return true;
					}
					const atEndpoint =
						vecDist(pt, endpointsA.start) < opts.endpointTolerance ||
						vecDist(pt, endpointsA.end) < opts.endpointTolerance ||
						vecDist(pt, endpointsB.start) < opts.endpointTolerance ||
						vecDist(pt, endpointsB.end) < opts.endpointTolerance;
					if (!atEndpoint && !opts.found) return true;
				}
			}

			if (bboxDistanceSq(ba, bb) >= minDist2) continue;
			// Wherever on these two segments the curve comes nearest itself, it is one bend (see below).
			if (same && prefixLengths && prefixLengths[j + 1]! - prefixLengths[i]! < resolution * .99) continue;
			const hit = closestPointsBetweenBeziers(sa, sb, { samplesPerCurve: 5, maxSeeds: 8, newtonIterations: 10 });
			if (vecDist(hit.pointA, endpointsA.start) < opts.proximityEndpointTolerance) continue;
			if (vecDist(hit.pointA, endpointsA.end) < opts.proximityEndpointTolerance) continue;
			if (vecDist(hit.pointB, endpointsB.start) < opts.proximityEndpointTolerance) continue;
			if (vecDist(hit.pointB, endpointsB.end) < opts.proximityEndpointTolerance) continue;
			if (hit.distance < opts.minDistance) {
				// Two points of one curve that are also close *along* it are not a
				// sliver of paper: they are the same cut, seen from either side of a
				// short segment between them. Only a curve that comes back on itself
				// after travelling further than the margin leaves a neck of paper
				// that can tear. Skipping the neighbouring segment is not enough —
				// converted engine cuts carry the odd two-pixel segment at a corner,
				// and the segments either side of one are a couple of pixels apart
				// without the cut having doubled back at all. The crossing check
				// above already measures the same way (`intersectionLoopThreshold`).
				if (same && prefixLengths) {
					const along = curveArcSeparation(segsA, prefixLengths, i, hit.u, j, hit.v);
					if (along != null && along < resolution) continue;
					const delta = { x: hit.pointA.x - hit.pointB.x, y: hit.pointA.y - hit.pointB.y };
					// Limit the subdivision exemption to a nearby bend. A remote
					// return still uses the full proximity check, even if its
					// approximate closest point has not converged to a stationary pair.
					if (along != null && along < 2 * resolution &&
						(!isLocalDistanceMinimum(segsA, i, hit.u, delta) ||
						 !isLocalDistanceMinimum(segsA, j, hit.v, { x: -delta.x, y: -delta.y }))) continue;
				}
				if (!opts.found) return true;
				opts.found(hit.pointA, hit.pointB);
			}
		}
	}
	return false;
}

/**
 * Whether a curve would ruin the heart: it loops back on itself, or it crosses, touches or
 * comes within `minDistance` (internal px, see intersectionMarginPx) of another curve in the
 * same lobe — anywhere along the curves, including where they meet the fold line.
 * `resolution` is the smallest feature a cut can have: loops and bends shorter than it are
 * part of one cut. It defaults to `minDistance`; a narrower spacing check keeps the usual one.
 */
export function searchFingerIssues(finger: Finger, fingers: Finger[], minDistance: number, resolution = minDistance): boolean {
	const curve = searchCurve(finger);
	if (!curve.segs.length) return false;
	if (searchCurveSelfIssues(curve, minDistance, resolution)) return true;

	for (const other of fingers) {
		if (other.id === finger.id) continue;
		if (other.lobe !== finger.lobe) continue;
		if (searchCurvePairIssues(curve, searchCurve(other), minDistance)) return true;
	}

	return false;
}

/** A curve's segments, their boxes and its ends, for the checks below. */
export type SearchCurve = { segs: BezierSegment[]; boxes: BBox[]; endpoints: { start: Vec; end: Vec } };
export function searchCurve(finger: Finger): SearchCurve {
	const segs = finger.segments;
	return { segs, boxes: segs.map(bezierBBox), endpoints: segs.length ? { start: segs[0]!.p0, end: segs.at(-1)!.p3 } : { start: { x: 0, y: 0 }, end: { x: 0, y: 0 } } };
}

/** The part of `searchFingerIssues` that looks at a curve alone. */
export function searchCurveSelfIssues({ segs, boxes, endpoints }: SearchCurve, minDistance: number, resolution = minDistance): boolean {
	const n = segs.length;
	// Loops smaller than the margin are slivers below the physical resolution; ignore them.
	for (const seg of segs) {
		const loopSize = cubicSelfIntersectionLoopSize(seg);
		if (loopSize != null && loopSize >= resolution) return true;
	}

	for (let i = 0; i < n - 1; i++) {
		const join = segs[i]!.p3;
		if (hasAdjacentIntersection(segs[i]!, segs[i + 1]!, join, resolution)) return true;
	}

	return segmentsHaveIssues(segs, boxes, endpoints, segs, boxes, endpoints, {
		minDistance,
		endpointTolerance: SELF_ENDPOINT_TOLERANCE,
		proximityEndpointTolerance: SELF_ENDPOINT_TOLERANCE * 2,
		skipAdjacent: true,
		intersectionLoopThreshold: resolution,
		resolution
	});
}

/** The part of `searchFingerIssues` that looks at a curve beside another in
 * its lobe. */
export function searchCurvePairIssues(curve: SearchCurve, other: SearchCurve, minDistance: number): boolean {
	if (!curve.segs.length || !other.segs.length) return false;
	// No endpoint exemption between cuts: a narrow fold-line attachment can
	// leave a strip with no paper holding it, even if both cuts are open.
	return segmentsHaveIssues(curve.segs, curve.boxes, curve.endpoints, other.segs, other.boxes, other.endpoints, {
		minDistance, endpointTolerance: 0, proximityEndpointTolerance: 0
	});
}

/** The places where `findSearchIssues` finds two cuts of one lobe, or two parts of one cut, too near each other: the
 * nearest points of each. Cuts that cross are not among them. */
export function searchIssuePlaces(fingers: Finger[], minDistance: number, resolution = minDistance): [Vec, Vec][] {
	const places: [Vec, Vec][] = [], found = (a: Vec, b: Vec) => void places.push([a, b]);
	const curves = fingers.map(finger => ({ lobe: finger.lobe, curve: searchCurve(finger) }));
	for (const [k, { lobe, curve }] of curves.entries()) {
		const { segs, boxes, endpoints } = curve;
		segmentsHaveIssues(segs, boxes, endpoints, segs, boxes, endpoints, { minDistance, endpointTolerance: SELF_ENDPOINT_TOLERANCE,
			proximityEndpointTolerance: SELF_ENDPOINT_TOLERANCE * 2, skipAdjacent: true, intersectionLoopThreshold: resolution, resolution, found });
		for (const other of curves.slice(k + 1)) if (other.lobe === lobe) segmentsHaveIssues(segs, boxes, endpoints, other.curve.segs, other.curve.boxes,
			other.curve.endpoints, { minDistance, endpointTolerance: 0, proximityEndpointTolerance: 0, found });
	}
	return places;
}

/** Ids of every curve that has an intersection issue with itself or another curve in its lobe. */
export function findSearchIssues(fingers: Finger[], minDistance: number, resolution = minDistance): Set<string> {
	const set = new Set<string>();
	for (const finger of fingers) {
		if (searchFingerIssues(finger, fingers, minDistance, resolution)) set.add(finger.id);
	}
	return set;
}
