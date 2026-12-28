import type { BezierSegment, Vec } from '$lib/types/heart';
import { bezierPoint, cubicAt } from './cubic';
import { dot, normalize, vecAdd, vecDist, vecScale, vecSub } from './vec';

/** Points of the old curve the new one is fitted to, on each of the two segments. */
const SAMPLES = 24;
/** Rounds of fitting, each with the points' places along the curve found again. */
const ROUNDS = 24;
/** A handle this near its node, in the heart's units, has no direction. */
const NO_HANDLE = 1e-6;

/**
 * The one segment nearest the curve of `a` and `b`, which meet in a node to be taken away. Its ends
 * keep their directions, so a smooth node there stays smooth; an end without a handle stays without
 * one, so two straight segments become a straight one. A segment split in two (`splitBezierAt`)
 * comes back as it was.
 */
export function mergeSegments(a: BezierSegment, b: BezierSegment): BezierSegment {
	const p0 = a.p0;
	const p3 = b.p3;
	const node = a.p3;
	const out = vecSub(a.p1, p0);
	const back = vecSub(b.p2, p3);
	const u = vecDist(a.p1, p0) > NO_HANDLE ? normalize(out) : { x: 0, y: 0 };
	const v = vecDist(b.p2, p3) > NO_HANDLE ? normalize(back) : { x: 0, y: 0 };

	// Where along the new segment the node was: a split's handles at the node tell it exactly.
	const before = vecDist(a.p2, node);
	const after = vecDist(b.p1, node);
	const [la, lb] = before > NO_HANDLE && after > NO_HANDLE ? [before, after] : [vecDist(p0, node), vecDist(node, p3)];
	const t = la + lb > 0 ? Math.min(0.95, Math.max(0.05, la / (la + lb))) : 0.5;

	const points: { at: Vec; s: number }[] = [];
	for (let k = 1; k <= SAMPLES; k++) {
		points.push({ at: bezierPoint(a, k / SAMPLES), s: (t * k) / SAMPLES });
		if (k < SAMPLES) points.push({ at: bezierPoint(b, k / SAMPLES), s: t + ((1 - t) * k) / SAMPLES });
	}

	const made = (lengths: [number, number]): BezierSegment => ({
		p0: { ...p0 },
		p1: vecAdd(p0, vecScale(u, lengths[0])),
		p2: vecAdd(p3, vecScale(v, lengths[1])),
		p3: { ...p3 }
	});
	const missed = (seg: BezierSegment) => points.reduce((sum, { at, s }) => sum + vecDist(bezierPoint(seg, s), at) ** 2, 0);

	// The split undone: exact for a segment split at `t`, and a fair start for any other.
	let best = made([vecDist(a.p1, p0) / t, vecDist(b.p2, p3) / (1 - t)]);
	let bestMiss = missed(best);
	for (let round = 0; round < ROUNDS && bestMiss > 1e-12; round++) {
		const lengths = handleLengths(points, p0, p3, u, v);
		if (!lengths) break;
		const next = made(lengths);
		for (const point of points) point.s = nearer(next, point.at, point.s);
		const miss = missed(next);
		if (miss < bestMiss) {
			best = next;
			bestMiss = miss;
		}
	}
	return best;
}

/** The lengths of the two handles, along `u` and `v`, by least squares; null when they cannot be told or turn round. */
function handleLengths(points: { at: Vec; s: number }[], p0: Vec, p3: Vec, u: Vec, v: Vec): [number, number] | null {
	let uu = 0, uv = 0, vv = 0, ur = 0, vr = 0;
	for (const { at, s } of points) {
		const b1 = 3 * (1 - s) ** 2 * s;
		const b2 = 3 * (1 - s) * s * s;
		const rest = vecSub(at, { x: cubicAt(p0.x, p0.x, p3.x, p3.x, s), y: cubicAt(p0.y, p0.y, p3.y, p3.y, s) });
		uu += b1 * b1 * dot(u, u);
		uv += b1 * b2 * dot(u, v);
		vv += b2 * b2 * dot(v, v);
		ur += b1 * dot(u, rest);
		vr += b2 * dot(v, rest);
	}
	const det = uu * vv - uv * uv;
	const lengths: [number, number] =
		det > 1e-9 * uu * vv ? [(ur * vv - vr * uv) / det, (vr * uu - ur * uv) / det] : uu > 0 && !vv ? [ur / uu, 0] : vv > 0 && !uu ? [0, vr / vv] : [-1, -1];
	return lengths[0] < 0 || lengths[1] < 0 ? null : lengths;
}

/** A place along `seg` nearer `p` than `s`, by one step of Newton's method on the distance. */
function nearer(seg: BezierSegment, p: Vec, s: number): number {
	const w = 1 - s;
	const { p0, p1, p2, p3 } = seg;
	const off = vecSub(bezierPoint(seg, s), p);
	const d1 = (k: 'x' | 'y') => 3 * (w * w * (p1[k] - p0[k]) + 2 * w * s * (p2[k] - p1[k]) + s * s * (p3[k] - p2[k]));
	const d2 = (k: 'x' | 'y') => 6 * (w * (p2[k] - 2 * p1[k] + p0[k]) + s * (p3[k] - 2 * p2[k] + p1[k]));
	const way = { x: d1('x'), y: d1('y') };
	const slope = dot(way, way) + dot(off, { x: d2('x'), y: d2('y') });
	if (!(slope > 0)) return s;
	return Math.min(1, Math.max(0, s - dot(off, way) / slope));
}
