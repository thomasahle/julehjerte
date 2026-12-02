/**
 * One number for how good a heart's templates are, as a weighted sum of terms
 * (lower is better), for any heart: a generated figure or text, or a gallery
 * design. Nothing here knows how the heart was made: it reads the two lobes'
 * cuts alone.
 *
 * - `thin`: the narrowest neck of paper a piece hangs by on each lobe's
 *   template (`thinnestNeck`), as log(NECK_FREE / its width), none past
 *   NECK_FREE: halving a neck costs the same wherever it started. A piece is
 *   what the paper check calls one, paper PIECE_MM wide somewhere: slivers
 *   and points narrower than that hold nothing up, and have no neck.
 * - `hidden`: the length of the hidden cuts, where both lobes cut the same
 *   line and the picture shows none, in hundredths of the square's side.
 * - `winding`: how much longer a cut is than the straight line between its
 *   ends (length / chord - 1), as the mean over the cuts of both lobes, the
 *   square's sides among them: a heart of straight cuts has none, one whose
 *   cuts are half as long again .5. Between two templates of one picture it
 *   moves with `hidden` (a hidden cut is a detour of two cuts); it tells
 *   hearts of different pictures apart by how hard they are to cut.
 * - `tips`: sharp tips at joins of the cuts, a needle as NEEDLE of them.
 * - `turns`: how far the hidden cuts turn in all, in quarter turns.
 *
 * The weights (see WEIGHTS) are fitted to pairs of templates judged by eye;
 * the terms are returned too, so that hearts can be compared term by term.
 */
import type { BezierSegment, Finger, HeartDesign, LobeId, Vec } from '$lib/types/heart';
import { PAPER_NECK_MM, PRINT_WIDTH_MM, paperFaults, thinnestNeck } from '$lib/geometry/paperNecks';
import { lobesShareTemplate } from '$lib/utils/symmetry';
import { inferOverlapRect } from '$lib/utils/overlapRect';
import { cutHooks, cutTipCounts } from './cutQuality';

/** The width, in millimetres on the printed template, from which a neck costs nothing. */
export const NECK_FREE = 4.5;
/** How wide, in millimetres, paper is somewhere for it to be a piece that hangs by a neck: as the paper check has it (`paperFaults`). */
export const PIECE_MM = PAPER_NECK_MM + .2;
/** What a needle counts as, in sharp tips. */
const NEEDLE = 3;
/** How near, in hundredths of the square's side, the two lobes' cuts lie where they are one hidden cut. */
const SHARED = .15;
/** The step, in hundredths of the square's side, the cuts are walked in. */
const STEP = .5;

export type TemplateTerms = { thin: number; hidden: number; winding: number; tips: number; turns: number };
/**
 * What each term weighs: a hundredth of the square's side of hidden cut is one. `thin`, NECK_FREE and `tips` are what
 * the judged pairs of 2026-11-25 ask for (necks past 4.5 mm were worth nothing against shorter cuts); those pairs do
 * not tell `winding`'s and `turns`' weights from others near them. They agree with eleven of the twelve; the twelfth
 * (a shorter cut with one weak place, judged no better) asks for a cost of its own for a neck under the paper's 2 mm.
 */
export const WEIGHTS: TemplateTerms = { thin: 20, hidden: 1, winding: 50, tips: 5, turns: 3 };
/**
 * What a second template weighs, where the two lobes cannot share one: in the pairs judged on 2026-12-01 a heart 26
 * units shorter was not worth it, one 52 shorter with a wider neck was.
 */
export const SECOND_TEMPLATE = 60;

export type TemplateScore = {
	score: number;
	terms: TemplateTerms;
	/** Each lobe's narrowest neck, in millimetres, narrowest first. */
	necks: number[];
	/** Each cut's length over the straight line between its ends, less one: the left lobe's cuts, then the right's. */
	cuts: number[];
};

type Point = [number, number];

/** A cut as points STEP apart, in hundredths of the square's side. */
function walked(segments: BezierSegment[], unit: (p: Vec) => Point): Point[] {
	const out: Point[] = [];
	for (const s of segments) {
		const chord = Math.hypot(...unit(s.p3).map((v, k) => v - unit(s.p0)[k])), control = [s.p0, s.p1, s.p2, s.p3].map(unit);
		const length = Math.max(chord, control.slice(1).reduce((sum, p, k) => sum + Math.hypot(p[0] - control[k][0], p[1] - control[k][1]), 0));
		const n = Math.max(1, Math.ceil(length / STEP));
		for (let k = out.length ? 1 : 0; k <= n; k++) {
			const t = k / n, u = 1 - t;
			out.push([0, 1].map(c => u * u * u * control[0][c] + 3 * u * u * t * control[1][c] + 3 * u * t * t * control[2][c] + t * t * t * control[3][c]) as Point);
		}
	}
	return out;
}

const toSegment = (p: Point, a: Point, b: Point) => {
	const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)) : 0;
	return Math.hypot(a[0] + t * dx - p[0], a[1] + t * dy - p[1]);
};

const necksKnown = new WeakMap<HeartDesign, number[]>();
/** The narrowest neck a piece of each lobe's paper hangs by, narrowest first; a lobe where no piece hangs by a neck has none.
 * Kept for the design: a heart compared with another is measured for the tears and again for the score. */
export function narrowestNecks(design: HeartDesign): number[] {
	let necks = necksKnown.get(design);
	if (!necks) necksKnown.set(design, necks = (['left', 'right'] as const).map(lobe => thinnestNeck(design, { lobes: [lobe], pieceMm: PIECE_MM })).filter(Number.isFinite).sort((a, b) => a - b));
	return necks;
}

/** Each lobe's cuts walked, in hundredths of the square's side. */
function walkedCuts(design: HeartDesign): Record<LobeId, Point[][]> {
	const rect = inferOverlapRect(design.fingers, design.gridSize), side = Math.max(rect.width, rect.height);
	const unit = (p: Vec): Point => [(p.x - rect.left) / side * 100, (p.y - rect.top) / side * 100];
	const cuts = (lobe: LobeId) => design.fingers.filter((f: Finger) => f.lobe === lobe).map(f => walked(f.segments, unit)).filter(points => points.length > 1);
	return { left: cuts('left'), right: cuts('right') };
}

/** A walked cut's length over the straight line between its ends, less one; none for a cut with no chord to speak of. */
function excess(points: Point[]): number {
	const a = points[0], b = points[points.length - 1], chord = Math.hypot(b[0] - a[0], b[1] - a[1]);
	const length = points.slice(1).reduce((sum, p, k) => sum + Math.hypot(p[0] - points[k][0], p[1] - points[k][1]), 0);
	return chord > 1 ? Math.max(0, length / chord - 1) : 0;
}

/** How much longer each cut is than the straight line between its ends (length / chord - 1): the left lobe's cuts, then the right's. */
export function cutExcesses(design: HeartDesign): number[] {
	const lobes = walkedCuts(design);
	return [...lobes.left, ...lobes.right].map(excess);
}

/** A heart's templates scored (see the module's comment). */
export function templateScore(design: HeartDesign, weights: TemplateTerms = WEIGHTS): TemplateScore {
	const lobes = walkedCuts(design);

	// Hidden cuts: the left lobe's cuts where the right lobe cuts the same line; their length and turning.
	const other = lobes.right.flatMap(points => points.slice(1).map((q, k): [Point, Point] => [points[k], q]));
	const cell = 4, grid = new Map<string, [Point, Point][]>();
	for (const piece of other) {
		const [x0, x1] = [Math.min(piece[0][0], piece[1][0]), Math.max(piece[0][0], piece[1][0])].map(v => Math.floor(v / cell));
		const [y0, y1] = [Math.min(piece[0][1], piece[1][1]), Math.max(piece[0][1], piece[1][1])].map(v => Math.floor(v / cell));
		for (let x = x0 - 1; x <= x1 + 1; x++) for (let y = y0 - 1; y <= y1 + 1; y++) {
			const key = `${x},${y}`;
			if (!grid.has(key)) grid.set(key, []);
			grid.get(key)!.push(piece);
		}
	}
	const shared = (p: Point) => (grid.get(`${Math.floor(p[0] / cell)},${Math.floor(p[1] / cell)}`) ?? []).some(([a, b]) => toSegment(p, a, b) < SHARED);
	let hidden = 0, turning = 0;
	for (const points of lobes.left) {
		const on = points.map(shared);
		let last: number | undefined;
		for (let k = 1; k < points.length; k++) {
			if (!on[k] || !on[k - 1]) { last = undefined; continue; }
			const d = [points[k][0] - points[k - 1][0], points[k][1] - points[k - 1][1]], l = Math.hypot(d[0], d[1]);
			if (!l) continue;
			hidden += l;
			const heading = Math.atan2(d[1], d[0]);
			if (last !== undefined) {
				let turn = Math.abs(heading - last);
				if (turn > Math.PI) turn = 2 * Math.PI - turn;
				turning += turn;
			}
			last = heading;
		}
	}

	const necks = narrowestNecks(design), excesses = [...lobes.left, ...lobes.right].map(excess);
	const [needles, sharp] = cutTipCounts(design);
	const terms: TemplateTerms = {
		thin: necks.reduce((sum, mm) => sum + Math.max(0, Math.log(NECK_FREE / Math.max(mm, .05))), 0),
		hidden,
		winding: excesses.length ? excesses.reduce((sum, e) => sum + e, 0) / excesses.length : 0,
		tips: sharp + NEEDLE * needles,
		turns: turning / (Math.PI / 2)
	};
	const score = (Object.keys(terms) as (keyof TemplateTerms)[]).reduce((sum, key) => sum + weights[key] * terms[key], 0);
	return { score, terms, necks, cuts: excesses };
}

/** By how much, in hundredths of the square's side, a heart's hidden cuts are shorter for it to be surely better. */
const SURELY = 3;
/** How much more a term may be and count as no more: what measuring the same cuts twice may differ by. */
const AS_MUCH: TemplateTerms = { thin: .02, hidden: 0, winding: .005, tips: 0, turns: .05 };

const faultsKnown = new WeakMap<HeartDesign, ReturnType<typeof paperFaults>>();
/** Where a heart's paper may tear (`paperFaults`), kept for the design: a heart is compared with several others. */
export function faultsOf(design: HeartDesign) {
	let faults = faultsKnown.get(design);
	if (!faults) faultsKnown.set(design, faults = paperFaults(design));
	return faults;
}

/** Whether heart `a`'s templates tear nowhere `b`'s hold: no more pieces hanging by under the paper's 2 mm, no more
 * paper loose, no more needles, and where either's narrowest neck is under 2 mm, `a`'s no narrower. */
export function tearsNoMore(a: HeartDesign, b: HeartDesign): boolean {
	const faultsA = faultsOf(a), faultsB = faultsOf(b);
	if (faultsA.weak > faultsB.weak || faultsA.loose > faultsB.loose || cutTipCounts(a)[0] > cutTipCounts(b)[0]) return false;
	const neckA = narrowestNecks(a)[0] ?? Infinity, neckB = narrowestNecks(b)[0] ?? Infinity;
	return Math.min(neckA, neckB) >= PAPER_NECK_MM || neckA >= neckB;
}

/**
 * Whether heart `a`'s templates are better than `b`'s however the terms are weighed: no term is more than `b`'s
 * (nor is a second template needed where `b` has one, nor a hidden cut's end hooked that was not, see `cutHooks`),
 * the hidden cuts are shorter by SURELY at the least, and nothing tears that held (see `tearsNoMore`). Two hearts of one picture are meant. Where one term is less and
 * another more, the weights decide, and neither heart is surely the better.
 */
export function surelyBetter(a: HeartDesign, b: HeartDesign): boolean {
	if (!tearsNoMore(a, b)) return false;
	if (!lobesShareTemplate(a.fingers, a.gridSize) && lobesShareTemplate(b.fingers, b.gridSize) || cutHooks(a) > cutHooks(b)) return false;
	const termsA = templateScore(a).terms, termsB = templateScore(b).terms;
	return (Object.keys(termsA) as (keyof TemplateTerms)[]).every(term => termsA[term] <= termsB[term] + AS_MUCH[term]) && termsA.hidden <= termsB.hidden - SURELY;
}

/** The print width the necks are measured at. */
export const SCORED_AT_MM = PRINT_WIDTH_MM;
