/** A cut's nodes and their handles: which handles a node has, and its type. */
import type { Finger, NodeType, Vec } from '$lib/types/heart';
import type { BezierSegment } from '$lib/geometry/bezierSegments';
import { normalize, vecAdd, vecDist, vecScale, vecSub } from '$lib/geometry/vec';

/** A handle this near its node counts as no handle. */
const HANDLE_COLLAPSE_EPS = 0.25;

/** Whether a handle lies on its node, which is how a node without that handle is stored. */
export function isHandleCollapsed(handle: Vec, anchor: Vec): boolean {
	return vecDist(handle, anchor) <= HANDLE_COLLAPSE_EPS;
}

/**
 * The handles node `anchorIdx` of `segs` lacks, added in place: along the curve through the node, a
 * third of the way to the node on that side; at an end of the cut, towards the next node.
 */
export function addMissingHandles(segs: BezierSegment[], anchorIdx: number) {
	const n = segs.length;
	if (anchorIdx <= 0) {
		const seg = segs[0]!;
		if (isHandleCollapsed(seg.p1, seg.p0)) {
			const dir = normalize(vecSub(seg.p3, seg.p0));
			const len = vecDist(seg.p0, seg.p3) / 3;
			seg.p1 = vecAdd(seg.p0, vecScale(dir, len));
		}
		return;
	}
	if (anchorIdx >= n) {
		const seg = segs[n - 1]!;
		if (isHandleCollapsed(seg.p2, seg.p3)) {
			const dir = normalize(vecSub(seg.p0, seg.p3));
			const len = vecDist(seg.p0, seg.p3) / 3;
			seg.p2 = vecAdd(seg.p3, vecScale(dir, len));
		}
		return;
	}

	const prev = segs[anchorIdx - 1]!;
	const next = segs[anchorIdx]!;
	const anchor = next.p0;

	const inChord = normalize(vecSub(anchor, prev.p0));
	const outChord = normalize(vecSub(next.p3, anchor));
	const dir = normalize(vecAdd(inChord, outChord));
	if (!(dir.x || dir.y)) return;

	if (isHandleCollapsed(prev.p2, anchor)) {
		const len = vecDist(prev.p0, anchor) / 3;
		prev.p2 = vecAdd(anchor, vecScale(dir, -len));
	}
	if (isHandleCollapsed(next.p1, anchor)) {
		const len = vecDist(anchor, next.p3) / 3;
		next.p1 = vecAdd(anchor, vecScale(dir, len));
	}
}

/** A node's type; one never given a type is a corner. */
export function getAnchorNodeType(finger: Finger, anchorIdx: number): NodeType {
	return finger.nodeTypes?.[String(anchorIdx)] ?? 'corner';
}

/**
 * After handle `key` of segment `segmentIndex` moved: the handle on the other side of its node, in
 * place, in line with it where the node is smooth, and as long as it too where it is symmetric. A
 * corner, an end of the cut and a missing handle leave it as it is.
 */
export function keepNodeInLine(finger: Finger, segs: BezierSegment[], segmentIndex: number, key: 'p1' | 'p2') {
	const anchorIdx = key === 'p1' ? segmentIndex : segmentIndex + 1;
	if (anchorIdx <= 0 || anchorIdx >= segs.length) return;
	const type = getAnchorNodeType(finger, anchorIdx);
	if (type === 'corner') return;
	const seg = segs[segmentIndex]!;
	const anchor = key === 'p1' ? seg.p0 : seg.p3;
	const other = key === 'p1' ? segs[segmentIndex - 1]! : segs[segmentIndex + 1]!;
	const otherKey = key === 'p1' ? 'p2' : 'p1';
	if (isHandleCollapsed(seg[key], anchor) || isHandleCollapsed(other[otherKey], anchor)) return;
	const v = vecSub(seg[key], anchor);
	other[otherKey] =
		type === 'symmetric'
			? { x: anchor.x - v.x, y: anchor.y - v.y }
			: vecAdd(anchor, vecScale(normalize(v), -vecDist(other[otherKey], anchor)));
}
