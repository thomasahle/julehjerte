import type { Finger, LobeId, Vec } from '$lib/types/heart';
import { vecDist } from '$lib/geometry/vec';

/**
 * Snap-to-opposite-lobe anchor points (GitHub issue #2): while an anchor is dragged it can
 * snap to the nearest anchor of any curve in the other lobe so matching curves line up.
 */

/** Snap radius in heart units (the overlap square is 100 x 100). */
export const SNAP_OPPOSITE_UNITS = 12;

/** The snap radius in editor pixels for an overlap rectangle of the given size. */
export function snapOppositeRadiusPx(overlap: { width: number; height: number }): number {
	return (SNAP_OPPOSITE_UNITS * (overlap.width + overlap.height)) / 200;
}

export function oppositeLobe(lobe: LobeId): LobeId {
	return lobe === 'left' ? 'right' : 'left';
}

/** Every anchor (segment start and end point) of the curves in `lobe`. */
export function lobeAnchors(fingers: Finger[], lobe: LobeId): Vec[] {
	const anchors: Vec[] = [];
	for (const finger of fingers) {
		if (finger.lobe !== lobe) continue;
		const segs = finger.segments;
		if (!segs.length) continue;
		anchors.push(segs[0]!.p0);
		for (const seg of segs) anchors.push(seg.p3);
	}
	return anchors;
}

/**
 * The anchor of any curve in the lobe opposite to `lobe` that is nearest to `pos`, or null when
 * none is within `threshold`. `pos`, the anchors and `threshold` must share one coordinate
 * system (the editor's internal pixels, i.e. the same as a drag position).
 */
export function findNearestOppositeAnchor(fingers: Finger[], lobe: LobeId, pos: Vec, threshold: number): Vec | null {
	let best: Vec | null = null;
	let bestDist = threshold;
	for (const anchor of lobeAnchors(fingers, oppositeLobe(lobe))) {
		const d = vecDist(anchor, pos);
		if (d <= bestDist) {
			bestDist = d;
			best = { x: anchor.x, y: anchor.y };
		}
	}
	return best;
}

/** How the symmetries move other anchors along with a dragged one. */
export type AnchorImages = {
	/** Where the dragged anchor lies now, before this move. */
	from: Vec;
	/** Each map from a point to an image of it in the other lobe that follows it. */
	maps: ((p: Vec) => Vec)[];
	/** The map the anchor is its own image by, if it is one: the middle anchor of a mirrored cut. */
	own?: (p: Vec) => Vec;
};

/** Images nearer than this (px) are one point. */
const SAME_POINT = 1e-7;
/** How near (px) an anchor lies to where the dragged one's image should be to be that image: a saved heart's points are rounded. */
const IMAGE_SLOP = 0.5;

/**
 * The point nearest `pos` that all of `maps` leave where it is, or null where there is none. The
 * maps are mirrorings and half or quarter turns: the images of `pos` by all of them, over and over,
 * are at most eight, and the middle of those is that point. Together two may also be a glide,
 * which leaves no point in place: there the images never end.
 */
function meetingPoint(pos: Vec, maps: ((p: Vec) => Vec)[]): Vec | null {
	const images = [pos];
	for (let i = 0; i < images.length; i++) {
		for (const map of maps) {
			const image = map(images[i]!);
			if (images.some((p) => vecDist(p, image) < SAME_POINT)) continue;
			if (images.length === 8) return null;
			images.push(image);
		}
	}
	return {
		x: images.reduce((sum, p) => sum + p.x, 0) / images.length,
		y: images.reduce((sum, p) => sum + p.y, 0) / images.length
	};
}

/**
 * Where an anchor dragged to `pos` snaps: to the nearest anchor of the other lobe (see
 * `findNearestOppositeAnchor`), or, with symmetries on, to where it meets an image of its own.
 * An image moves as the anchor does: snapped to where the image was, the two would trade places
 * on every move. So the images are never targets themselves; within half of `threshold` of the
 * point where the anchor and an image are one, it snaps there.
 */
export function snapAnchorTarget(fingers: Finger[], lobe: LobeId, pos: Vec, threshold: number, images?: AnchorImages): Vec | null {
	if (!images) return findNearestOppositeAnchor(fingers, lobe, pos, threshold);
	const { from, maps, own } = images;
	const following = maps.map((map) => map(from));
	const candidates = lobeAnchors(fingers, oppositeLobe(lobe))
		.filter((anchor) => vecDist(anchor, pos) <= threshold && !following.some((image) => vecDist(image, anchor) < IMAGE_SLOP));
	for (const map of maps) {
		const meeting = meetingPoint(pos, own ? [map, own] : [map]);
		if (meeting && vecDist(meeting, pos) <= threshold / 2) candidates.push(meeting);
	}
	let best: Vec | null = null;
	for (const c of candidates) if (!best || vecDist(c, pos) < vecDist(best, pos)) best = c;
	return best && { x: best.x, y: best.y };
}
