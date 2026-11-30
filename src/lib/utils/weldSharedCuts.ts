/**
 * A hand-drawn heart's shared cuts made one: where two cuts run along each
 * other a hair apart (the same hidden cut drawn once in each paper, or twice
 * in one, with numbers that differ in the second or third decimal), both get
 * the mean of the two, to the last digit. The heart's picture cancels a cut
 * that both papers make only where the numbers are the same; a hair between
 * them shows as a thin line of the other colour.
 *
 * Whole segments are matched, end to end: two cubics between the same two
 * points (within `tolerance`), running within `tolerance` of each other all
 * the way, in either direction. The mean, and not one of the two, keeps a
 * heart whose papers mirror each other mirrored.
 *
 * Where the two papers break the same straight cut at different places, the
 * pieces have no twins: there a straight piece that runs along a longer
 * straight piece of another cut, within `tolerance`, gets its ends put on
 * that piece's line.
 *
 * A segment shorter than MIN_LENGTH tolerances is left alone: among pieces
 * that short a neighbour is as near as a twin. The pieces next to a moved
 * one follow its ends, so every cut stays whole.
 */
import type { BezierSegment, Finger, Vec } from '$lib/types/heart';

const MIN_LENGTH = 4, SAMPLES = 12, ROUNDS = 6;
/** How far off its chord, in tolerances, a piece's handles may lie for the piece to be straight. */
const STRAIGHT = .01;

const at = (s: BezierSegment, t: number): Vec => {
	const u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
	return { x: a * s.p0.x + b * s.p1.x + c * s.p2.x + d * s.p3.x, y: a * s.p0.y + b * s.p1.y + c * s.p2.y + d * s.p3.y };
};
const apart = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y);
const reversed = (s: BezierSegment): BezierSegment => ({ p0: s.p3, p1: s.p2, p2: s.p1, p3: s.p0 });
const same = (a: BezierSegment, b: BezierSegment) => (['p0', 'p1', 'p2', 'p3'] as const).every(k => a[k].x === b[k].x && a[k].y === b[k].y);

const toSegment = (p: Vec, a: Vec, b: Vec) => {
	const dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l)) : 0;
	return Math.hypot(a.x + t * dx - p.x, a.y + t * dy - p.y);
};
const sampled = (s: BezierSegment) => Array.from({ length: SAMPLES + 1 }, (_, k) => at(s, k / SAMPLES));

/** How far apart two segments run: the farthest a point of either lies from the other, however each is paced by its
 * handles (a straight piece may have them at its ends or at its thirds). */
function gap(a: BezierSegment, b: BezierSegment): number {
	const pa = sampled(a), pb = sampled(b);
	const from = (points: Vec[], line: Vec[]) => Math.max(...points.map(p => Math.min(...line.slice(1).map((q, k) => toSegment(p, line[k]!, q)))));
	return Math.max(from(pa, pb), from(pb, pa));
}

/** One round of welding, on the fingers themselves; whether anything moved. */
function weldOnce(fingers: Finger[], tolerance: number, round: (value: number) => number): boolean {
	const all = fingers.flatMap((finger, f) => finger.segments.map(segment => ({ f, segment })))
		.filter(({ segment }) => apart(segment.p0, segment.p3) >= MIN_LENGTH * tolerance);
	const moved = new Set<BezierSegment>();
	const put = (segment: BezierSegment, to: BezierSegment) => {
		if (same(segment, to)) return;
		moved.add(segment);
		for (const key of ['p0', 'p1', 'p2', 'p3'] as const) segment[key] = { ...to[key] };
	};

	// Twins: each segment with the ones it runs along, and whether the other way round.
	const group = all.map((_, i) => i), flipped = all.map(() => false);
	const find = (i: number): number => group[i] === i ? i : find(group[i]!);
	for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
		const a = all[i]!, b = all[j]!;
		if (a.f === b.f) continue;
		const forward = apart(a.segment.p0, b.segment.p0) <= tolerance && apart(a.segment.p3, b.segment.p3) <= tolerance;
		const backward = !forward && apart(a.segment.p0, b.segment.p3) <= tolerance && apart(a.segment.p3, b.segment.p0) <= tolerance;
		if (!forward && !backward) continue;
		if (gap(a.segment, b.segment) > tolerance) continue;
		const ra = find(i), rb = find(j);
		if (ra === rb) continue;
		// Directions are kept against each group's first segment.
		const turn = flipped[i] !== flipped[j] !== backward;
		if (turn) for (let m = 0; m < all.length; m++) if (find(m) === rb) flipped[m] = !flipped[m];
		group[rb] = ra;
	}
	const members = new Map<number, number[]>();
	for (let i = 0; i < all.length; i++) { const root = find(i), list = members.get(root) ?? []; list.push(i); members.set(root, list); }
	for (const list of members.values()) {
		if (list.length < 2) continue;
		const turned = list.map(i => flipped[i] ? reversed(all[i]!.segment) : all[i]!.segment);
		if (turned.every(s => same(s, turned[0]!))) continue;
		const mean = (key: 'p0' | 'p1' | 'p2' | 'p3'): Vec => ({
			x: round(turned.reduce((sum, s) => sum + s[key].x, 0) / turned.length),
			y: round(turned.reduce((sum, s) => sum + s[key].y, 0) / turned.length)
		});
		const welded: BezierSegment = { p0: mean('p0'), p1: mean('p1'), p2: mean('p2'), p3: mean('p3') };
		for (const i of list) put(all[i]!.segment, flipped[i] ? reversed(welded) : welded);
	}

	// A straight piece along a longer straight piece of another cut: its ends onto that piece's line.
	const isStraight = (s: BezierSegment) => Math.max(toSegment(s.p1, s.p0, s.p3), toSegment(s.p2, s.p0, s.p3)) <= STRAIGHT * tolerance;
	const straight = all.filter(({ segment }) => isStraight(segment)).map(piece => ({ ...piece, length: apart(piece.segment.p0, piece.segment.p3) }));
	for (const piece of straight) {
		let along: typeof piece | undefined;
		for (const other of straight) {
			if (other.f === piece.f || other.length <= piece.length || (along && other.length <= along.length)) continue;
			if (Math.max(toSegment(piece.segment.p0, other.segment.p0, other.segment.p3), toSegment(piece.segment.p3, other.segment.p0, other.segment.p3)) <= tolerance) along = other;
		}
		if (!along) continue;
		const a = along.segment.p0, b = along.segment.p3, dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy;
		const onLine = (p: Vec): Vec => { const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / l; return { x: round(a.x + t * dx), y: round(a.y + t * dy) }; };
		const p0 = onLine(piece.segment.p0), p3 = onLine(piece.segment.p3);
		// Already on it, to the last digit kept: nothing to move.
		if (apart(p0, piece.segment.p0) === 0 && apart(p3, piece.segment.p3) === 0) continue;
		put(piece.segment, { p0, p1: { x: round(p0.x + (p3.x - p0.x) / 3), y: round(p0.y + (p3.y - p0.y) / 3) }, p2: { x: round(p0.x + 2 * (p3.x - p0.x) / 3), y: round(p0.y + 2 * (p3.y - p0.y) / 3) }, p3 });
	}

	// A cut stays whole: the piece next to a moved one begins or ends where that one now does.
	for (const finger of fingers) for (let k = 1; k < finger.segments.length; k++) {
		const before = finger.segments[k - 1]!, after = finger.segments[k]!;
		if (before.p3.x === after.p0.x && before.p3.y === after.p0.y) continue;
		if (moved.has(after) && !moved.has(before)) before.p3 = { ...after.p0 };
		else if (moved.has(before) && !moved.has(after)) after.p0 = { ...before.p3 };
		else if (moved.has(before) && moved.has(after)) {
			const joint = { x: round((before.p3.x + after.p0.x) / 2), y: round((before.p3.y + after.p0.y) / 2) };
			before.p3 = { ...joint }; after.p0 = { ...joint };
		}
	}
	return moved.size > 0;
}

/**
 * The fingers with their shared cuts welded (see the module's comment), and how many segments have other numbers for it.
 * `round` writes a coordinate as the heart's file stores it, so that the welded numbers are the stored ones.
 */
export function weldSharedCuts(fingers: Finger[], tolerance: number, round: (value: number) => number = v => v): { fingers: Finger[]; welded: number } {
	const out = fingers.map(finger => ({ ...finger, segments: finger.segments.map(s => ({ p0: { ...s.p0 }, p1: { ...s.p1 }, p2: { ...s.p2 }, p3: { ...s.p3 } })) }));
	// A piece that followed its neighbour may have left its own twin: again, until nothing moves.
	for (let k = 0; k < ROUNDS && weldOnce(out, tolerance, round); k++);
	let welded = 0;
	fingers.forEach((finger, f) => finger.segments.forEach((segment, k) => { if (!same(segment, out[f]!.segments[k]!)) welded++; }));
	return welded ? { fingers: out, welded } : { fingers, welded };
}
