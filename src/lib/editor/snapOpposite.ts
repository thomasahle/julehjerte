import type { Finger, LobeId, Vec } from '$lib/types/heart';
import { getAnchorPositions } from '$lib/editor/curveSymmetry';
import { vecDist } from '$lib/geometry/vec';

/**
 * Snap-to-opposite-lobe anchor points (GitHub issue #2): while an anchor is dragged it can
 * snap to the nearest anchor of any curve in the other lobe so matching curves line up.
 */

/** Snap radius in heart units (the overlap square is 100 x 100). */
export const SNAP_OPPOSITE_UNITS = 12;
/** The most the snap radius is on the screen, in pixels: zoomed in, a point can be placed close to another. */
export const SNAP_OPPOSITE_SCREEN_PX = 40;

/** The snap radius in editor pixels for an overlap rectangle of the given size, `unitsPerPixel` of them to a pixel of the screen. */
export function snapOppositeRadiusPx(overlap: { width: number; height: number }, unitsPerPixel: number): number {
	return Math.min((SNAP_OPPOSITE_UNITS * (overlap.width + overlap.height)) / 200, SNAP_OPPOSITE_SCREEN_PX * unitsPerPixel);
}

/** An image of a dragged anchor that follows it: anchor number `anchor` of cut `fingerId`, always at `map` of where the dragged one is. */
export type AnchorImage = { fingerId: string; anchor: number; map: (p: Vec) => Vec };

/** Images nearer than this (px) are one point. */
const SAME_POINT = 1e-7;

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
 * Where an anchor of `lobe` dragged to `pos` snaps, or null: to the nearest anchor of any curve in
 * the other lobe within `threshold`. `pos`, the anchors and `threshold` share one coordinate
 * system (the editor's internal pixels, i.e. the same as a drag position).
 *
 * With symmetries on, `images` are the anchors of the other lobe that follow this one. Snapped to
 * where an image was, the two would trade places on every move, so the images are no targets;
 * within half of `threshold` of where the anchor and an image are one point, it snaps there.
 * `own` is the map the anchor is its own image by, if it is one: the middle anchor of a mirrored cut.
 */
export function snapAnchorTarget(fingers: Finger[], lobe: LobeId, pos: Vec, threshold: number, images: AnchorImage[] = [], own?: (p: Vec) => Vec): Vec | null {
	let best: Vec | null = null;
	let bestDist = threshold;
	const offer = (point: Vec, within = threshold) => {
		const d = vecDist(point, pos);
		if (d > within || d > bestDist) return;
		bestDist = d;
		best = { x: point.x, y: point.y };
	};
	for (const finger of fingers) {
		if (finger.lobe === lobe) continue;
		getAnchorPositions(finger.segments).forEach((point, anchor) => {
			if (!images.some((image) => image.fingerId === finger.id && image.anchor === anchor)) offer(point);
		});
	}
	for (const { map } of images) {
		const meeting = meetingPoint(pos, own ? [map, own] : [map]);
		if (meeting) offer(meeting, threshold / 2);
	}
	return best;
}
