/**
 * A cut bent by dragging the curve itself: the piece between two nodes follows the pointer where it
 * was taken hold of, its ends stay, and its two handles move as little as that takes.
 */
import type { Finger, Vec } from '$lib/types/heart';
import type { SymmetryMode } from '$lib/paint/symmetry';
import { closestPointOnBezier } from '$lib/geometry/curves';
import { cloneSegments, updateFingerSegments, type BezierSegment } from '$lib/geometry/bezierSegments';
import { dot, normalize, vecAdd, vecLerp, vecScale, vecSub } from '$lib/geometry/vec';
import { applyWithinCurveSymmetryForControlInSegments } from './curveSymmetry';
import { getAnchorNodeType, isHandleCollapsed, keepNodeInLine } from './nodes';

/** Where a cut was taken hold of: the segment, and how far along it. */
export type Grip = { segment: number; t: number };

/** Nearer an end than this the curve hardly follows its handles: they would have to move far. */
const NEAREST_END = 0.15;

/** A straight piece without handles gets them a third of the way in, the line as it was. */
function withHandles(seg: BezierSegment): BezierSegment {
	if (!isHandleCollapsed(seg.p1, seg.p0) || !isHandleCollapsed(seg.p2, seg.p3)) return seg;
	return { ...seg, p1: vecLerp(seg.p0, seg.p3, 1 / 3), p2: vecLerp(seg.p0, seg.p3, 2 / 3) };
}

/** Segment `segment` of a cut, taken hold of at `p`. */
export function gripAt(segments: BezierSegment[], segment: number, p: Vec): Grip {
	const { t } = closestPointOnBezier(withHandles(segments[segment]!), p);
	return { segment, t: Math.min(1 - NEAREST_END, Math.max(NEAREST_END, t)) };
}

/**
 * `finger` with the curve moved by `delta` where `grip` holds it. The nodes beside the piece keep
 * their types: past a smooth one the next piece's handle turns too. With the cut's own symmetry on
 * (`within`), its other half follows.
 */
export function bent(finger: Finger, { segment: k, t }: Grip, delta: Vec, within: SymmetryMode): Finger {
	const segs = cloneSegments(finger.segments);
	const seg = Object.assign(segs[k]!, withHandles(segs[k]!));
	const n = segs.length;
	const mate = n - 1 - k;
	const chord = normalize(vecSub(segs[n - 1]!.p3, segs[0]!.p0));
	// How much each handle moves the curve where it is held.
	const b1 = 3 * (1 - t) ** 2 * t;
	const b2 = 3 * (1 - t) * t * t;

	if (within !== 'off' && mate === k) {
		// The piece is its own image: the second handle moves as the image of the first, so along
		// the cut (and across it too when it is turned) the two pull against each other.
		const along = vecScale(chord, dot(delta, chord));
		const across = vecSub(delta, along);
		const same = 1 / (b1 + b2);
		const against = opposed(b1 - b2);
		seg.p1 = vecAdd(seg.p1, vecAdd(vecScale(along, against), vecScale(across, within === 'anti' ? against : same)));
		applyWithinCurveSymmetryForControlInSegments(segs, k, 'p1', within === 'anti');
	} else {
		const both = b1 * b1 + b2 * b2;
		/** A smooth node in the middle of a mirrored cut keeps its handles along the cut. */
		const level = (anchor: number, by: Vec) =>
			within === 'sym' && anchor * 2 === n && getAnchorNodeType(finger, anchor) !== 'corner' ? vecScale(chord, dot(by, chord)) : by;
		seg.p1 = vecAdd(seg.p1, level(k, vecScale(delta, b1 / both)));
		seg.p2 = vecAdd(seg.p2, level(k + 1, vecScale(delta, b2 / both)));
	}

	keepNodeInLine(finger, segs, k, 'p1');
	keepNodeInLine(finger, segs, k, 'p2');
	if (within !== 'off') {
		const anti = within === 'anti';
		if (k > 0 && k - 1 !== mate) applyWithinCurveSymmetryForControlInSegments(segs, k - 1, 'p2', anti);
		if (k < n - 1 && k + 1 !== mate) applyWithinCurveSymmetryForControlInSegments(segs, k + 1, 'p1', anti);
		if (mate !== k) {
			applyWithinCurveSymmetryForControlInSegments(segs, k, 'p1', anti);
			applyWithinCurveSymmetryForControlInSegments(segs, k, 'p2', anti);
		}
	}
	return updateFingerSegments(finger, segs);
}

/** 1 / `by`, but falling to 0 with it near the middle, which two opposed handles cannot move. */
function opposed(by: number): number {
	const LEAST = 0.1;
	return by / Math.max(by * by, LEAST * LEAST);
}
