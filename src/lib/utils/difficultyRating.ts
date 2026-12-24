import type { Finger, HeartDesign, Vec } from '$lib/types/heart';
import { bezierPointByPowers } from '$lib/geometry/cubic';
import { CENTER, STRIP_WIDTH } from '$lib/constants';
import { LEVELS, type DifficultyLevel } from '$lib/utils/difficulty';
import { lobesShareTemplate } from '$lib/utils/symmetry';

/**
 * How hard a heart is to make: roughly the work of cutting it and of weaving
 * it, in minutes for a practised hand and a heart whose square is 80 mm. The
 * minutes are not timed on people; what counts is one heart against another.
 *
 * It asks only what the cuts look like, never how many curves they are drawn
 * with. The weights were fitted to 72 pairs of gallery hearts of which a
 * weaver said which was the harder (22 Dec 2026): it agrees with 52 of the 57
 * that were not called equal, and foretells 49 of them when fitted without them.
 */
interface DifficultyResult {
	level: DifficultyLevel;
	/** Cutting and weaving together. */
	score: number;
	cutting: number;
	weaving: number;
}

/** The score where each level but the first begins, in LEVELS' order. */
const LEVEL_STARTS = [1.83, 2.87, 4.59, 9.66];

/** The woven square's side in mm, and the points along it at which a strip's width is taken. */
const SIDE = 80;
const ACROSS = 161;
/** mm between the points a cut is measured at. */
const STEP = 0.25;
/** A turn of more than this within about 1.5 mm is a corner: the scissors stop and turn. */
const CORNER = (28 * Math.PI) / 180;
/** Bends of a smaller radius than this slow the scissors (by the cube root: the power law of drawing movements). */
const FREE_RADIUS = 20;
/** Strips narrower than this ask for care. */
const FREE_WIDTH = 6;
/** Paper narrower than this between two cuts, or within a cut's own hook, is a finger: it bends, and tears. */
const FINGER_WIDTH = 10;
/** A wider place shorter than this, in mm, does not part a finger in two. */
const FINGER_GAP = 1.5;
/** Two different templates are cut one by one; two alike can be cut together. */
const TWO_TEMPLATES = 1.87;
/** A curve of a smaller radius than this, in mm, is tight: the paper is turned under the scissors bit by bit. */
const TIGHT_RADIUS = 5;
/** A strip this much too wide for its crossing, in mm, is folded to go through, and then more is no harder. */
const FOLDED = 15;
/** Two cuts whose shapes differ by less than this all along, in mm, are the same cut again. */
const SAME_CUT = 1.5;

/** Much of the same detail counts for less than its sum: `amount` as it is at `usual`, by the power 0.7 around it. */
const eased = (amount: number, usual: number) => usual * (amount / usual) ** 0.7;

const mean = (values: ArrayLike<number>) => {
	let sum = 0;
	for (let i = 0; i < values.length; i++) sum += values[i]!;
	return sum / values.length;
};

/** A cut in mm: `along` its strips and `across` them, at even steps. */
interface Cut {
	along: number[];
	across: number[];
	step: number;
}

function measureCut(finger: Finger, toMm: (p: Vec) => Vec): Cut | null {
	const points: Vec[] = [];
	for (const seg of finger.segments) {
		const reach = [seg.p1, seg.p2, seg.p3].reduce(
			(sum, p, i) => {
				const from = [seg.p0, seg.p1, seg.p2][i]!;
				return sum + Math.abs(p.x - from.x) + Math.abs(p.y - from.y);
			},
			0
		);
		const n = Math.min(4000, Math.max(8, Math.ceil(reach)));
		for (let i = points.length ? 1 : 0; i <= n; i++) points.push(toMm(bezierPointByPowers(seg, i / n)));
	}
	if (points.length < 2) return null;
	const at = [0];
	for (let i = 1; i < points.length; i++) {
		at.push(at[i - 1]! + Math.hypot(points[i]!.x - points[i - 1]!.x, points[i]!.y - points[i - 1]!.y));
	}
	const length = at[at.length - 1]!;
	if (!(length > STEP) || !Number.isFinite(length)) return null;
	const n = Math.max(2, Math.round(length / STEP));
	const along: number[] = [];
	const across: number[] = [];
	const left = finger.lobe === 'left';
	for (let i = 0, k = 0; i <= n; i++) {
		const s = (length * i) / n;
		while (k < at.length - 2 && at[k + 1]! < s) k++;
		const t = Math.min(1, (s - at[k]!) / (at[k + 1]! - at[k]! || 1));
		const x = points[k]!.x + t * (points[k + 1]!.x - points[k]!.x);
		const y = points[k]!.y + t * (points[k + 1]!.y - points[k]!.y);
		along.push(left ? x : y);
		across.push(left ? y : x);
	}
	return { along, across, step: length / n };
}

/** Quarter turns at the corners of a cut, the extra mm its bends are worth, and the mm of it that curve tightly. */
function turning({ along, across, step }: Cut): { corners: number; bends: number; tight: number } {
	const reach = Math.max(1, Math.round(0.75 / step));
	const n = along.length;
	const heading: number[] = [];
	for (let i = 0; i < n - 1; i++) {
		let a = Math.atan2(across[i + 1]! - across[i]!, along[i + 1]! - along[i]!);
		if (i) a += 2 * Math.PI * Math.round((heading[i - 1]! - a) / (2 * Math.PI));
		heading.push(a);
	}
	const turn = along.map((_, i) =>
		Math.abs(heading[Math.min(n - 2, i + reach)]! - heading[Math.max(0, i - reach)]!)
	);
	const inCorner = new Uint8Array(n);
	let corners = 0;
	for (;;) {
		let sharpest = -1;
		for (let i = 0; i < n; i++) {
			if (!inCorner[i] && turn[i]! >= CORNER && (sharpest < 0 || turn[i]! > turn[sharpest]!)) sharpest = i;
		}
		if (sharpest < 0) break;
		corners += Math.min(turn[sharpest]!, Math.PI) / (Math.PI / 2);
		inCorner.fill(1, Math.max(0, sharpest - 2 * reach), sharpest + 2 * reach + 1);
	}
	let bends = 0;
	let tight = 0;
	for (let i = 0; i < n; i++) {
		if (inCorner[i]) continue;
		const curvature = turn[i]! / (2 * reach * step);
		// Half counted at the limit, so that a radius near it tips nothing.
		tight += step * Math.min(1, Math.max(0, 2 * (curvature * TIGHT_RADIUS - 0.75)));
		bends += (Math.cbrt(Math.max(1, FREE_RADIUS * curvature)) - 1) * step;
	}
	return { corners, bends, tight };
}

/** How many of the cuts have a shape of their own; one turned or mirrored is the same cut again. */
function differentCuts(cuts: Cut[]): number {
	const POINTS = 60;
	const kinds: number[][] = [];
	for (const { along, across } of cuts) {
		const middle = mean(across);
		const forth = along[along.length - 1]! >= along[0]!;
		const shape = Array.from({ length: POINTS }, (_, k) => {
			const at = ((forth ? k : POINTS - 1 - k) / (POINTS - 1)) * (across.length - 1);
			const i = Math.min(across.length - 2, Math.floor(at));
			return across[i]! + (at - i) * (across[i + 1]! - across[i]!) - middle;
		});
		const same = (kind: number[]) =>
			[1, -1].some((side) =>
				[false, true].some((turned) => shape.every((v, k) => Math.abs(v - side * kind[turned ? POINTS - 1 - k : k]!) < SAME_CUT))
			);
		if (!kinds.some(same)) kinds.push(shape);
	}
	return kinds.length;
}

/** How far a cut runs back the way it came, in mm: a strip with a hook is threaded round, not pulled through. */
function backwards({ along }: Cut): number {
	const n = along.length;
	const at = along[n - 1]! > along[0]! ? along : [...along].reverse();
	let furthest = at[0]!;
	let back = 0;
	for (let i = 1; i < n; i++) {
		furthest = Math.max(furthest, at[i]!);
		if (at[i]! < at[i - 1]! && furthest - at[i]! > 1) back += at[i - 1]! - at[i]!;
	}
	return back;
}

/** The narrow places between a cut and its neighbour: those a good deal narrower than the strip mostly is. */
function necks(cut: Cut, neighbour: Cut): number {
	const widths = cut.along.map((x, i) => {
		let nearest = Infinity;
		for (let j = 0; j < neighbour.along.length; j += 2) {
			const dx = x - neighbour.along[j]!;
			const dy = cut.across[i]! - neighbour.across[j]!;
			nearest = Math.min(nearest, dx * dx + dy * dy);
		}
		return Math.sqrt(nearest);
	});
	const sorted = [...widths].sort((a, b) => a - b);
	const usual = (sorted[(sorted.length - 1) >> 1]! + sorted[sorted.length >> 1]!) / 2;
	let sum = 0;
	for (const w of widths) if (w < 0.75 * usual) sum += Math.max(0, FREE_WIDTH / Math.max(w, 0.8) - 1);
	return (sum * cut.step) / 2;
}

/**
 * The most slender finger of paper along a cut: its length over its width, so
 * that one twice as long, or half as wide, counts double.
 *
 * The paper's width at a point of the cut is the diameter of the largest disc
 * in the paper that touches the cut there. `sides` are the edges of the paper
 * across from the cut, below it and above it; the cut itself is one too, round
 * a hook. Only a disc held from opposite sides counts, not one in a corner,
 * and only paper a good deal narrower than it mostly is along the cut.
 */
function slenderest(cut: Cut, sides: [Cut, Cut]): number {
	const { along, across, step } = cut;
	const n = along.length;
	let most = 0;
	sides.forEach((side, s) => {
		const sign = s === 0 ? -1 : 1;
		const edges = [cut, side];
		const widths: number[] = [];
		for (let i = 0; i < n; i += 2) {
			const a = Math.max(0, i - 1);
			const b = Math.min(n - 1, i + 1);
			// Across the cut, into the paper on this side of it.
			const forth = along[n - 1]! >= along[0]! ? sign : -sign;
			const dx = along[b]! - along[a]!;
			const dy = across[b]! - across[a]!;
			const size = Math.hypot(dx, dy) || 1;
			const nx = (-dy / size) * forth;
			const ny = (dx / size) * forth;
			let width = Infinity;
			let reach = 0;
			for (const edge of edges) {
				for (let j = 0; j < edge.along.length; j += 2) {
					const x = edge.along[j]! - along[i]!;
					const y = edge.across[j]! - across[i]!;
					const into = x * nx + y * ny;
					const square = x * x + y * y;
					if (into > 1e-6 && square > 0.5 && square < width * into) {
						width = square / into;
						reach = square;
					}
				}
			}
			if (Number.isFinite(width) && Math.sqrt(reach) > 0.85 * width) widths.push(width);
			else widths.push(Infinity);
		}
		const sorted = widths.filter(Number.isFinite).sort((a, b) => a - b);
		const usual = sorted[sorted.length >> 1] ?? 0;
		let finger = 0;
		let gap = 0;
		for (const w of widths) {
			if (w < FINGER_WIDTH && w < 0.75 * usual) {
				finger += (2 * step) / Math.max(w, 0.8);
				gap = 0;
				most = Math.max(most, finger);
			} else if ((gap += 2 * step) > FINGER_GAP) finger = 0;
		}
	});
	return most;
}

/** The side of the square as an edge of the paper. */
const sideAt = (y: number): Cut => {
	const n = Math.round(SIDE / STEP);
	return { along: Array.from({ length: n + 1 }, (_, i) => i * STEP), across: new Array<number>(n + 1).fill(y), step: STEP };
};

interface Strip {
	from: Float64Array;
	to: Float64Array;
}

/** The edges of a half's strips along their length, from the round end (0) to the fold. */
function stripsOf(cuts: Cut[]): Strip[] {
	const edge = (value: number) => new Float64Array(ACROSS).fill(value);
	const strips: Strip[] = Array.from({ length: cuts.length + 1 }, () => ({ from: edge(0), to: edge(SIDE) }));
	cuts.forEach((cut, i) => {
		const low = edge(Infinity);
		const high = edge(-Infinity);
		cut.along.forEach((x, k) => {
			const at = Math.min(ACROSS - 1, Math.max(0, Math.round((x / SIDE) * (ACROSS - 1))));
			low[at] = Math.min(low[at]!, cut.across[k]!);
			high[at] = Math.max(high[at]!, cut.across[k]!);
		});
		// Where the cut has no point (it stops short of the edge, or steps over), between its nearest ones.
		for (const values of [low, high]) {
			let last = -1;
			for (let k = 0; k <= ACROSS; k++) {
				if (k < ACROSS && !Number.isFinite(values[k]!)) continue;
				for (let gap = last + 1; gap < k; gap++) {
					if (last < 0) values[gap] = values[k]!;
					else if (k === ACROSS) values[gap] = values[last]!;
					else values[gap] = values[last]! + ((values[k]! - values[last]!) * (gap - last)) / (k - last);
				}
				last = k;
			}
		}
		strips[i]!.to = high;
		strips[i + 1]!.from = low;
	});
	return strips;
}

/**
 * How tightly the strips `through` go between the strips of the other half, in
 * mm over all crossings: a strip's widest place still to come, less its width
 * where it crosses.
 */
function squeeze(through: Strip[], other: Strip[]): number {
	const index = (mm: number) => (mm / SIDE) * (ACROSS - 1);
	const clamp = (i: number, low: number, high: number) => Math.min(high, Math.max(low, i));
	let sum = 0;
	for (const strip of through) {
		const width = strip.to.map((to, k) => to - strip.from[k]!);
		const toCome = width.slice();
		for (let k = ACROSS - 2; k >= 0; k--) toCome[k] = Math.max(toCome[k]!, toCome[k + 1]!);
		const middle = clamp(Math.round(index((mean(strip.from) + mean(strip.to)) / 2)), 0, ACROSS - 1);
		for (const crossed of other) {
			const start = clamp(Math.trunc(index(crossed.from[middle]!)), 0, ACROSS - 2);
			const end = clamp(Math.ceil(index(crossed.to[middle]!)), start + 1, ACROSS - 1);
			let room = Infinity;
			for (let k = start; k <= end; k++) room = Math.min(room, width[k]!);
			sum += Math.min(FOLDED, Math.max(0, toCome[start]! - room));
		}
	}
	return sum;
}

export function calculateDifficulty(design: HeartDesign): DifficultyResult {
	const { gridSize, fingers } = design;
	const mm = SIDE / (Math.max(gridSize.x, gridSize.y) * STRIP_WIDTH);
	const corner = { x: CENTER.x - (gridSize.x * STRIP_WIDTH) / 2, y: CENTER.y - (gridSize.y * STRIP_WIDTH) / 2 };
	const toMm = (p: Vec) => ({ x: (p.x - corner.x) * mm, y: (p.y - corner.y) * mm });
	const halves = (['left', 'right'] as const).map((lobe) =>
		fingers
			.filter((finger) => finger.lobe === lobe)
			.map((finger) => measureCut(finger, toMm))
			// A line along the square's edge is no cut.
			.filter((cut): cut is Cut => cut !== null && Math.max(...cut.across) >= 0.8 && Math.min(...cut.across) <= SIDE - 0.8)
			.sort((a, b) => mean(a.across) - mean(b.across))
	);

	let length = 0;
	let corners = 0;
	let bends = 0;
	let curls = 0;
	let hooks = 0;
	let narrow = 0;
	let finger = 0;
	for (const cuts of halves) {
		cuts.forEach((cut, i) => {
			length += cut.step * (cut.along.length - 1);
			const turns = turning(cut);
			corners += turns.corners;
			bends += turns.bends;
			curls += turns.tight;
			hooks += backwards(cut);
			for (const neighbour of [cuts[i - 1], cuts[i + 1]]) if (neighbour) narrow += necks(cut, neighbour);
			finger = Math.max(finger, slenderest(cut, [cuts[i - 1] ?? sideAt(0), cuts[i + 1] ?? sideAt(SIDE)]));
		});
	}
	const [left, right] = halves.map(stripsOf) as [Strip[], Strip[]];
	const tight = squeeze(left, right) + squeeze(right, left);

	// Seconds.
	const alike = lobesShareTemplate(fingers, gridSize);
	const all = halves.flat();
	// A cut like the last goes faster than a new one, and tight curves slow the whole of the cutting.
	const pace = (1 + curls / 5) ** 0.18 * (all.length ? differentCuts(all) / all.length : 1) ** 0.19;
	const cutting =
		(0.05 * length + 3.3 * eased(corners, 25) + 0.26 * eased(bends, 40) + 0.32 * eased(narrow, 25)) *
		(alike ? 1 : TWO_TEMPLATES) *
		pace;
	const weaving =
		9.8 +
		1.8 * left.length * right.length +
		0.136 * eased(tight, 350) +
		0.63 * eased(narrow, 25) +
		2.5 * eased(hooks, 20) +
		3 * finger;
	const score = (cutting + weaving) / 60;
	return {
		level: LEVELS[LEVEL_STARTS.filter((start) => score >= start).length]!,
		score,
		cutting: cutting / 60,
		weaving: weaving / 60
	};
}
