/**
 * The hidden cuts of a heart, and edits of them that leave its picture as it is.
 *
 * Where a cut of the one lobe runs along a cut of the other, both papers change there and the picture
 * does not: a hidden run (`HiddenRun`). At its ends the two cuts part, each going on along the edge of a
 * figure. A run may go any other way between its ends, as long as both cuts take it (`replaceRun`); and
 * an end may slide along the figures' edge, one cut taking over from the other the piece of the edge the
 * end passes. With symmetries on, a run's images change with it (`runChanged`).
 *
 * `fingers` is a heart's inner cuts throughout: the outer edges of the square show wherever they run.
 */
import type { Finger, NodeType, Vec } from '$lib/types/heart';
import { bezierPathBBox, closestPointOnBezier } from '$lib/geometry/curves';
import { bezierPoint } from '$lib/geometry/cubic';
import { cloneSegments, reverseSegments, splitBezierAt, updateFingerSegments, type BezierSegment } from '$lib/geometry/bezierSegments';
import { mergeSegments } from '$lib/geometry/mergeSegments';
import { vecAdd, vecDist, vecLerp, vecScale, vecSub } from '$lib/geometry/vec';
import { insertNodeInFinger } from './commands';
import { getAnchorNodeType, isHandleCollapsed } from './nodes';

/** A stretch of a cut: its pieces, and the type of each of its nodes, one more than the pieces. */
export type Chain = { segs: BezierSegment[]; types: NodeType[] };

/** Where the two cuts meet: segment `seg` of a cut, `t` along it; at a node, the segment after it at 0 (the last one's end at 1). */
type Place = { seg: number; t: number };

/** A run cut `a` and cut `b` (of the other lobe) share, from place to place in each; `flipped` where `b` takes it the other way (its places still in `b`'s own order). */
export type HiddenRun = { a: string; b: string; a0: Place; a1: Place; b0: Place; b1: Place; flipped: boolean };

/** Two cuts this near each other run together: a part of the woven square's width. */
export const runTolerance = (squareWidth: number) => squareWidth / 400;

/** `Place` as the number of a node, or null between two. */
const nodeOf = ({ seg, t }: Place): number | null => (t === 0 ? seg : t === 1 ? seg + 1 : null);

const chainOf = (finger: Finger, from: number, to: number): Chain => ({
	segs: cloneSegments(finger.segments.slice(from, to)),
	types: Array.from({ length: to - from + 1 }, (_, k) => getAnchorNodeType(finger, from + k))
});
const reversedChain = ({ segs, types }: Chain): Chain => ({ segs: reverseSegments(segs), types: [...types].reverse() });
const start = (chain: Chain): Vec => chain.segs[0]!.p0;
const end = (chain: Chain): Vec => chain.segs[chain.segs.length - 1]!.p3;

/** The place on `seg` nearest `p`, found closely: `closestPointOnBezier` alone is off by some tenths of a unit. */
function nearestOn(seg: BezierSegment, p: Vec): { t: number; distance: number } {
	const about = closestPointOnBezier(seg, p).t;
	let lo = Math.max(0, about - 0.05);
	let hi = Math.min(1, about + 0.05);
	for (let i = 0; i < 32; i++) {
		const a = lo + (hi - lo) / 3;
		const b = hi - (hi - lo) / 3;
		if (vecDist(bezierPoint(seg, a), p) <= vecDist(bezierPoint(seg, b), p)) hi = b;
		else lo = a;
	}
	const t = lo < 1e-6 ? 0 : hi > 1 - 1e-6 ? 1 : (lo + hi) / 2;
	return { t, distance: vecDist(bezierPoint(seg, t), p) };
}

const boxes = new WeakMap<BezierSegment, ReturnType<typeof bezierPathBBox>>();
function boxOf(seg: BezierSegment) {
	let box = boxes.get(seg);
	if (!box) boxes.set(seg, (box = bezierPathBBox([seg])));
	return box;
}
const boxHas = (seg: BezierSegment, p: Vec, slack: number) => {
	const b = boxOf(seg);
	return p.x >= b.x - slack && p.x <= b.x + b.width + slack && p.y >= b.y - slack && p.y <= b.y + b.height + slack;
};

type Piece = { seg: number; t0: number; t1: number; from: Vec; to: Vec };

/** `cut`'s segments, broken where a node of `other` lies on them. */
function brokenAt(cut: BezierSegment[], other: BezierSegment[], tol: number): Piece[] {
	const nodes = other.length ? [other[0]!.p0, ...other.map((s) => s.p3)] : [];
	return cut.flatMap((seg, k) => {
		const ts = nodes
			.filter((p) => boxHas(seg, p, tol) && vecDist(p, seg.p0) > tol && vecDist(p, seg.p3) > tol)
			.map((p) => nearestOn(seg, p))
			.filter(({ distance, t }) => distance <= tol && t > 0 && t < 1)
			.map(({ t }) => t)
			.sort((a, b) => a - b);
		const at = [0, ...ts, 1];
		return at.slice(1).map((t1, i) => ({ seg: k, t0: at[i]!, t1, from: bezierPoint(seg, at[i]!), to: bezierPoint(seg, t1) }));
	});
}

const found = new WeakMap<Finger, WeakMap<Finger, HiddenRun[]>>();

/** The runs cuts `a` and `b` share, in the order `a` takes them. */
export function runsBetween(a: Finger, b: Finger, tol: number): HiddenRun[] {
	let ofA = found.get(a);
	if (!ofA) found.set(a, (ofA = new WeakMap()));
	let runs = ofA.get(b);
	if (!runs) ofA.set(b, (runs = findRuns(a, b, tol)));
	return runs;
}

function findRuns(a: Finger, b: Finger, tol: number): HiddenRun[] {
	const as = brokenAt(a.segments, b.segments, tol);
	const bs = brokenAt(b.segments, a.segments, tol);
	const along = (p: Piece, q: Piece) =>
		[0.25, 0.5, 0.75].every((u) => nearestOn(b.segments[q.seg]!, bezierPoint(a.segments[p.seg]!, p.t0 + (p.t1 - p.t0) * u)).distance <= tol);
	const near = 2 * tol;
	const twin = (p: Piece): { j: number; flipped: boolean } | null => {
		for (let j = 0; j < bs.length; j++) {
			const q = bs[j]!;
			const same = vecDist(p.from, q.from) <= near && vecDist(p.to, q.to) <= near;
			const turned = !same && vecDist(p.from, q.to) <= near && vecDist(p.to, q.from) <= near;
			if ((same || turned) && along(p, q)) return { j, flipped: turned };
		}
		return null;
	};
	const before = (p: Piece): Place => (p.t0 === 0 ? { seg: p.seg, t: 0 } : { seg: p.seg, t: p.t0 });
	const after = (p: Piece): Place => ({ seg: p.seg, t: p.t1 });
	const runs: HiddenRun[] = [];
	let last: { j: number; flipped: boolean } | null = null;
	for (const p of as) {
		const t = twin(p);
		if (t) {
			const q = bs[t.j]!;
			const run = runs[runs.length - 1];
			if (run && last && last.flipped === t.flipped && t.j === last.j + (t.flipped ? -1 : 1)) {
				run.a1 = after(p);
				if (t.flipped) run.b0 = before(q);
				else run.b1 = after(q);
			} else runs.push({ a: a.id, b: b.id, a0: before(p), a1: after(p), b0: before(q), b1: after(q), flipped: t.flipped });
		}
		last = t;
	}
	// Where two cuts part at a narrow angle they keep within `tol` for a stub: no run.
	return runs.filter((run) => {
		const from = bezierPoint(a.segments[run.a0.seg]!, run.a0.t);
		return run.a1.seg > run.a0.seg || vecDist(from, bezierPoint(a.segments[run.a1.seg]!, run.a1.t)) > 4 * tol;
	});
}

/** The hidden runs of `cut`, `a` in each. */
export function runsOf(fingers: Finger[], cut: Finger, tol: number): HiddenRun[] {
	return fingers.filter((f) => f.lobe !== cut.lobe).flatMap((other) => runsBetween(cut, other, tol));
}

/** `fingers` with a node in both cuts at each end of each run, where one lacks it. The curves are the same; so is the array, where nothing lacked. */
export function withRunNodes(fingers: Finger[], tol: number): Finger[] {
	const missing = new Map<string, Place[]>();
	const need = (id: string, place: Place) => {
		if (nodeOf(place) === null) missing.set(id, [...(missing.get(id) ?? []), place]);
	};
	for (const cut of fingers) {
		if (cut.lobe !== 'left') continue;
		for (const run of runsOf(fingers, cut, tol)) {
			need(run.a, run.a0);
			need(run.a, run.a1);
			need(run.b, run.b0);
			need(run.b, run.b1);
		}
	}
	if (!missing.size) return fingers;
	return fingers.map((finger) => {
		let out = finger;
		// Each by where it is: a straight piece without handles is paced anew by the node put in it.
		for (const p of (missing.get(finger.id) ?? []).map(({ seg, t }) => bezierPoint(finger.segments[seg]!, t))) {
			const place = placeOn({ segs: out.segments, types: [] }, p, tol);
			if (!place || place.t <= 0 || place.t >= 1) continue;
			out = insertNodeInFinger(out, place.seg, place.t)?.finger ?? out;
		}
		return out;
	});
}

/** A run's ends as node numbers in its two cuts; null where a cut has no node there (see `withRunNodes`). */
function nodesOf(run: HiddenRun) {
	const [a0, a1, b0, b1] = [nodeOf(run.a0), nodeOf(run.a1), nodeOf(run.b0), nodeOf(run.b1)];
	return a0 === null || a1 === null || b0 === null || b1 === null ? null : { a0, a1, b0, b1 };
}

/** The run as cut `a` takes it; its ends are corners, whatever the cut's own nodes there are. */
export function runChain(fingers: Finger[], run: HiddenRun): Chain | null {
	const nodes = nodesOf(run);
	const cut = fingers.find((f) => f.id === run.a);
	if (!nodes || !cut) return null;
	const chain = chainOf(cut, nodes.a0, nodes.a1);
	chain.types[0] = chain.types[chain.types.length - 1] = 'corner';
	return chain;
}

/** A piece's end `key` moved to `to`: a straight piece stays straight, a bent one takes the handle there along. */
export function withEndAt(seg: BezierSegment, key: 'p0' | 'p3', to: Vec): BezierSegment {
	const moved = { ...seg, [key]: { ...to } };
	const bare = isHandleCollapsed(seg.p1, seg.p0) && isHandleCollapsed(seg.p2, seg.p3);
	if (bare) return { ...moved, p1: { ...moved.p0 }, p2: { ...moved.p3 } };
	const even = vecDist(seg.p1, vecLerp(seg.p0, seg.p3, 1 / 3)) <= 0.05 && vecDist(seg.p2, vecLerp(seg.p0, seg.p3, 2 / 3)) <= 0.05;
	if (even) return { ...moved, p1: vecLerp(moved.p0, moved.p3, 1 / 3), p2: vecLerp(moved.p0, moved.p3, 2 / 3) };
	const by = vecSub(to, seg[key]);
	return key === 'p0' ? { ...moved, p1: vecAdd(seg.p1, by) } : { ...moved, p2: vecAdd(seg.p2, by) };
}

/** What each cut does past an end of a run, outwards from it. */
type Outward = { a: Chain; b: Chain };

function outwardAt(a: Finger, b: Finger, run: HiddenRun, at: 'start' | 'end'): Outward | null {
	const nodes = nodesOf(run);
	if (!nodes) return null;
	const before = (f: Finger, k: number) => reversedChain(chainOf(f, 0, k));
	const after = (f: Finger, k: number) => chainOf(f, k, f.segments.length);
	return {
		a: at === 'start' ? before(a, nodes.a0) : after(a, nodes.a1),
		b: (at === 'start') !== run.flipped ? before(b, nodes.b0) : after(b, nodes.b1)
	};
}

/** Where on `chain` the point `p` lies, within `slack` of it, or null. */
function placeOn(chain: Chain, p: Vec, slack: number): (Place & { distance: number }) | null {
	let best: (Place & { distance: number }) | null = null;
	chain.segs.forEach((seg, k) => {
		if (!boxHas(seg, p, slack)) return;
		const { t, distance } = nearestOn(seg, p);
		if (distance <= slack && (!best || distance < best.distance)) best = { seg: k, t, distance };
	});
	return best;
}

/** `chain` cut in two at `place`; the node made there is a corner. */
function cutAt(chain: Chain, { seg: k, t }: Place): [Chain, Chain] {
	const n = chain.segs.length;
	const node = t <= 0 ? k : t >= 1 ? k + 1 : null;
	if (node !== null) {
		return [
			{ segs: chain.segs.slice(0, node), types: chain.types.slice(0, node + 1) },
			{ segs: chain.segs.slice(node, n), types: chain.types.slice(node) }
		];
	}
	const [near, far] = splitBezierAt(chain.segs[k]!, t);
	return [
		{ segs: [...chain.segs.slice(0, k), near], types: [...chain.types.slice(0, k + 1), 'corner'] },
		{ segs: [far, ...chain.segs.slice(k + 1)], types: ['corner', ...chain.types.slice(k + 1)] }
	];
}

/** The two stretches joined, the first ending where the second begins; as one piece there, where that is the same curve (to `slack`). */
function joined(first: Chain, second: Chain, slack = 0): Chain {
	if (!first.segs.length) return second;
	if (!second.segs.length) return first;
	const before = first.segs[first.segs.length - 1]!;
	// (The two cuts of a hidden run may be a hair apart: the second starts where the first ends, to the last digit.)
	const next = { ...second.segs[0]!, p0: { ...before.p3 } };
	if (slack > 0) {
		const one = mergeSegments(before, next);
		const same = [before, next].every((seg) => [0, 0.25, 0.5, 0.75, 1].every((t) => nearestOn(one, bezierPoint(seg, t)).distance <= slack));
		if (same) return { segs: [...first.segs.slice(0, -1), one, ...second.segs.slice(1)], types: [...first.types.slice(0, -1), ...second.types.slice(1)] };
	}
	return { segs: [...first.segs, next, ...second.segs.slice(1)], types: [...first.types.slice(0, -1), 'corner', ...second.types.slice(1)] };
}

/** How near, in units, two places are one. */
const SAME = 1e-3;

/**
 * The two cuts past an end of a run that has moved to `to`, a place on the edge one of them follows: that
 * one now leaves the run there, and the other takes the edge from there to where the end was.
 */
function slid({ a, b }: Outward, from: Vec, to: Vec, tol: number, slack: number): (Outward & { at: Vec }) | null {
	// (Its image in a half of the heart a hair off may move a hair where it stays.)
	if (vecDist(from, to) <= tol) return { a, b, at: from };
	const [onA, onB] = [placeOn(a, to, slack), placeOn(b, to, slack)];
	const place = onA && (!onB || onA.distance <= onB.distance) ? onA : onB;
	if (!place) return null;
	const [passed, rest] = cutAt(place === onA ? a : b, place);
	if (!passed.segs.length || !rest.segs.length) return null;
	const longer = joined(reversedChain(passed), place === onA ? b : a, tol / 4);
	return place === onA ? { a: rest, b: longer, at: start(rest) } : { a: longer, b: rest, at: start(rest) };
}

function fingerFrom(finger: Finger, chain: Chain): Finger {
	const nodeTypes = Object.fromEntries(chain.types.flatMap((type, k) => (type === 'corner' ? [] : [[String(k), type]])));
	return { ...updateFingerSegments(finger, cloneSegments(chain.segs)), nodeTypes: Object.keys(nodeTypes).length ? nodeTypes : undefined };
}

/** The two cuts of `run` (`a` as the run has it, then `b`), both taking `to` instead; null where an end of it is on neither's edge, to `slack`. */
export function replaceRun(fingers: Finger[], run: HiddenRun, to: Chain, tol: number, slack = tol): [Finger, Finger] | null {
	const [a, b] = [run.a, run.b].map((id) => fingers.find((f) => f.id === id));
	const was = runChain(fingers, run);
	if (!a || !b || !was || !to.segs.length) return null;
	const out = (['start', 'end'] as const).map((at) => {
		const beyond = outwardAt(a, b, run, at);
		const here = at === 'start' ? start : end;
		return beyond && slid(beyond, here(was), here(to), tol, slack);
	});
	const [first, last] = out;
	if (!first || !last) return null;
	const segs = cloneSegments(to.segs);
	segs[0] = withEndAt(segs[0]!, 'p0', first.at);
	segs[segs.length - 1] = withEndAt(segs[segs.length - 1]!, 'p3', last.at);
	const middle: Chain = { segs, types: to.types };
	const whole = (from: Chain, on: Chain, mid: Chain) => joined(joined(reversedChain(from), mid), on);
	return [
		fingerFrom(a, whole(first.a, last.a, middle)),
		fingerFrom(b, run.flipped ? whole(last.b, first.b, reversedChain(middle)) : whole(first.b, last.b, middle))
	];
}

/** The symmetries that are on: where a cut's own puts a point (null for none), and the cuts that follow it. */
export type RunSymmetry = {
	own: (cut: Finger) => ((p: Vec) => Vec) | null;
	images: (cut: Finger) => { id: string; map: (p: Vec) => Vec }[];
};

/** A run of cut `cut` going from one way to another; `path`: the symmetries that took it there from the run edited, each its own inverse. */
type Change = { cut: string; from: Chain; to: Chain; path: ((p: Vec) => Vec)[] };

const mapped = (chain: Chain, map: (p: Vec) => Vec): Chain => ({
	segs: chain.segs.map((s) => ({ p0: map(s.p0), p1: map(s.p1), p2: map(s.p2), p3: map(s.p3) })),
	types: chain.types
});
const controls = (chain: Chain): Vec[] => chain.segs.flatMap((s) => [s.p0, s.p1, s.p2, s.p3]);
/** Whether two chains run between the same two points, and which way round; the middle told by a point halfway. */
function sameWay(a: Chain, b: Chain, tol: number): 'same' | 'turned' | null {
	const near = 2 * tol;
	const way = vecDist(start(a), start(b)) <= near && vecDist(end(a), end(b)) <= near ? 'same' : vecDist(start(a), end(b)) <= near && vecDist(end(a), start(b)) <= near ? 'turned' : null;
	if (!way) return null;
	const mid = bezierPoint(a.segs[Math.floor(a.segs.length / 2)]!, 0.5);
	return b.segs.some((seg) => boxHas(seg, mid, tol) && nearestOn(seg, mid).distance <= tol) ? way : null;
}

/**
 * How far off a symmetry's image of a run its counterpart may lie, in `runTolerance`s: 1 mm in a woven square of 80,
 * as far as the editor lets a heart be off a symmetry and still finds it.
 */
const IMAGE_SLACK = 5;

/** `chain`, a new way for the run that lies along `from`, as one for a run along `onto` near by: moved by as much, not to the same place. */
function carriedOver(chain: Chain, from: Chain, onto: Chain): Chain {
	const [p, f, g] = [controls(chain), controls(from), controls(onto)];
	const last = p.length - 1;
	const [d0, d1] = [vecSub(g[0]!, f[0]!), vecSub(g[g.length - 1]!, f[f.length - 1]!)];
	// Point for point; a way of more or fewer nodes takes the ends' shift, blended between them.
	const at = p.map((v, k) => vecAdd(v, p.length === f.length && f.length === g.length ? vecSub(g[k]!, f[k]!) : vecLerp(d0, d1, k / last)));
	return { segs: chain.segs.map((_, k) => ({ p0: at[4 * k]!, p1: at[4 * k + 1]!, p2: at[4 * k + 2]!, p3: at[4 * k + 3]! })), types: chain.types };
}

/**
 * How far two changes of one run are from being one: the most a point goes another way. (Where it goes to is not
 * asked: the halves of a mirrored heart may be a hair apart.) Of a run given or relieved of nodes, where its points are.
 */
function apartBy(a: Change, b: Change): number {
	const [p, q] = [controls(a.to), controls(b.to)];
	if (p.length !== q.length) return Infinity;
	const [f, g] = [controls(a.from), controls(b.from)];
	if (f.length !== p.length || g.length !== q.length) return Math.max(...controls(carriedOver(b.to, b.from, a.from)).map((v, k) => vecDist(v, p[k]!)));
	return Math.max(...p.map((v, k) => vecDist(vecSub(v, f[k]!), vecSub(q[k]!, g[k]!))));
}

/** A change and its own image, by a symmetry that keeps the run where it is, as one change; null where there is none. */
function together(from: Chain, one: Chain, two: Chain, itsFrom: Chain): Chain | null {
	if (one.segs.length !== from.segs.length || two.segs.length !== from.segs.length || itsFrom.segs.length !== from.segs.length) return null;
	const [f, p, q, g] = [controls(from), controls(one), controls(two), controls(itsFrom)];
	const still = (v: Vec) => Math.hypot(v.x, v.y) <= SAME;
	const moves = f.map((was, k) => [vecSub(p[k]!, was), vecSub(q[k]!, g[k]!)] as const);
	// An end on the mirror stays: anywhere else on the edge it would be two.
	for (const [d, e] of [moves[0]!, moves[moves.length - 1]!]) if (!still(d) && !still(e)) return null;
	const at = f.map((was, k) => {
		const [d, e] = moves[k]!;
		return vecAdd(was, still(d) ? e : still(e) ? d : vecScale(vecAdd(d, e), 0.5));
	});
	return { segs: from.segs.map((_, k) => ({ p0: at[4 * k]!, p1: at[4 * k + 1]!, p2: at[4 * k + 2]!, p3: at[4 * k + 3]! })), types: one.types };
}

/**
 * The cuts that change as cut `cut`'s run `run` goes the way `to` takes, by id: its two cuts, and those
 * the symmetries make follow, each with the cut hidden behind it. Null where that cannot be done and
 * leave the picture as it is: an end off the figures' edge, or a symmetry's image of the run that no cut
 * of the other lobe hides behind, or whose end a symmetry holds.
 */
export function runChanged(fingers: Finger[], run: HiddenRun, to: Chain, symmetry: RunSymmetry, tol: number): Map<string, Finger> | null {
	const from = runChain(fingers, run);
	if (!from) return null;
	const oriented = (chain: Chain, way: 'same' | 'turned') => (way === 'same' ? chain : reversedChain(chain));
	const slack = IMAGE_SLACK * tol;
	/** Whether two chains are one run, or a run and its image. */
	const alike = (a: Chain, b: Chain) => sameWay(a, b, slack / 2);
	/** The run of `cut` nearest `chain`, and its own chain, told the way `chain` runs. */
	const runLike = (cut: Finger, chain: Chain, among: Finger[]) => {
		let best: { run: HiddenRun; way: 'same' | 'turned'; its: Chain; off: number } | null = null;
		for (const run of runsOf(among, cut, tol)) {
			const own = runChain(among, run);
			const way = own && alike(own, chain);
			if (!way) continue;
			const its = oriented(own, way);
			const off = vecDist(start(its), start(chain)) + vecDist(end(its), end(chain));
			if (!best || off < best.off) best = { run, way, its, off };
		}
		return best;
	};

	let root = to;
	for (let round = 0; round < 6; round++) {
		const changes: Change[] = [{ cut: run.a, from, to: root, path: [] }];
		let again: Chain | null = null;
		search: for (let k = 0; k < changes.length; k++) {
			let change = changes[k]!;
			const cut = fingers.find((f) => f.id === change.cut);
			const like = cut && runLike(cut, change.from, fingers);
			if (!cut || !like) return null;
			// (A node put on one cut is not yet on those that hide behind its images: there it is where the image has it.)
			const its = like.its.segs.length === change.from.segs.length ? like.its : carriedOver(change.from, change.from, like.its);
			change = changes[k] = { ...change, from: its, to: carriedOver(change.to, change.from, its) };
			const other = fingers.find((f) => f.id === like.run.b)!;
			for (const c of [cut, other]) {
				const own = symmetry.own(c);
				for (const image of [...(own ? [{ id: c.id, map: own }] : []), ...symmetry.images(c)]) {
					const next: Change = { cut: image.id, from: mapped(change.from, image.map), to: mapped(change.to, image.map), path: [...change.path, image.map] };
					let known = false;
					for (const had of changes) {
						const way = alike(had.from, next.from);
						if (!way) continue;
						known = true;
						const image = oriented(next.to, way);
						const off = apartBy(had, { ...next, from: oriented(next.from, way), to: image });
						// Brought together once, they may still be a hair off, as the heart is.
						if (off <= 10 * SAME || (round > 0 && off <= 2 * tol)) break;
						// Two images that go two ways: seen from the run edited, its change and one more of itself.
						const back = (chain: Chain) => had.path.reduceRight((c, map) => mapped(c, map), chain);
						again = together(from, root, back(image), back(oriented(next.from, way)));
						if (!again) return null;
						break search;
					}
					if (!known) changes.push(next);
				}
			}
		}
		if (again) {
			root = again;
			continue;
		}

		let now = fingers;
		const changed = new Map<string, Finger>();
		for (const change of changes) {
			const like = runLike(now.find((f) => f.id === change.cut)!, change.from, now);
			const pair = like && replaceRun(now, like.run, oriented(change.to, like.way), tol, change === changes[0] ? tol : slack);
			if (!pair) return null;
			for (const f of pair) changed.set(f.id, f);
			now = now.map((f) => changed.get(f.id) ?? f);
		}
		return changed;
	}
	return null;
}

/** What node `node` of a cut is to the picture: inside a hidden run, at an end of one, or a part of what shows. */
export type NodeRole = { kind: 'inside'; run: HiddenRun } | { kind: 'end'; run: HiddenRun; at: 'start' | 'end' } | { kind: 'shown' };

export function nodeRole(fingers: Finger[], cut: Finger, node: number, tol: number): NodeRole {
	for (const run of runsOf(fingers, cut, tol)) {
		const nodes = nodesOf(run);
		if (!nodes || node < nodes.a0 || node > nodes.a1) continue;
		if (node === nodes.a0) return { kind: 'end', run, at: 'start' };
		if (node === nodes.a1) return { kind: 'end', run, at: 'end' };
		return { kind: 'inside', run };
	}
	return { kind: 'shown' };
}

/** Whether two pieces draw the same line, their ends the same, however their handles lie on it: no point of either further than `slack` from the other. */
function sameLine(p: BezierSegment, q: BezierSegment, slack: number): boolean {
	if (vecDist(p.p0, q.p0) > 1e-6 || vecDist(p.p3, q.p3) > 1e-6) return false;
	const on = (a: BezierSegment, b: BezierSegment) => {
		for (let i = 1; i < 12; i++) if (nearestOn(b, bezierPoint(a, i / 12)).distance > slack) return false;
		return true;
	};
	return on(p, q) && on(q, p);
}

/**
 * `fingers` with piece `k` of cut `id`, which shows, given the handles of `to` (null: its own), and the node at its
 * start the type `type` (undefined: its own); the symmetry's images of it follow where they draw the same line with them.
 */
function withShown(fingers: Finger[], id: string, k: number, to: BezierSegment | null, type: NodeType | undefined, symmetry: RunSymmetry, tol: number): Finger[] {
	let now = fingers;
	const seen = new Set([`${id} ${k}`]);
	const todo = [{ id, k, was: fingers.find((f) => f.id === id)!.segments[k]!, to, turned: false }];
	for (let i = 0; i < todo.length; i++) {
		const at = todo[i]!;
		const finger = now.find((f) => f.id === at.id)!;
		const segments = cloneSegments(finger.segments);
		if (at.to) segments[at.k] = at.to;
		const nodeTypes = { ...finger.nodeTypes };
		if (type) {
			const node = String(at.turned ? at.k + 1 : at.k);
			if (type === 'corner') delete nodeTypes[node];
			else nodeTypes[node] = type;
		}
		const next = { ...updateFingerSegments(finger, segments), nodeTypes: Object.keys(nodeTypes).length ? nodeTypes : undefined };
		now = now.map((f) => (f.id === at.id ? next : f));
		const own = symmetry.own(finger);
		for (const image of [...(own ? [{ id: at.id, map: own }] : []), ...symmetry.images(finger)]) {
			const cut = fingers.find((f) => f.id === image.id);
			const mapped = (seg: BezierSegment): BezierSegment => ({ p0: image.map(seg.p0), p1: image.map(seg.p1), p2: image.map(seg.p2), p3: image.map(seg.p3) });
			const line = mapped(at.was);
			for (const [m, seg] of (cut?.segments ?? []).entries()) {
				const same = vecDist(seg.p0, line.p0) <= 2 * tol && vecDist(seg.p3, line.p3) <= 2 * tol;
				if (!same && !(vecDist(seg.p0, line.p3) <= 2 * tol && vecDist(seg.p3, line.p0) <= 2 * tol)) continue;
				if (seen.has(`${image.id} ${m}`)) break;
				seen.add(`${image.id} ${m}`);
				let its: BezierSegment | null = null;
				if (at.to) {
					const like = same ? mapped(at.to) : reverseSegments([mapped(at.to)])[0]!;
					// By its own ends: the halves of a mirrored heart may be a hair apart.
					its = { p0: seg.p0, p1: vecAdd(seg.p0, vecSub(like.p1, like.p0)), p2: vecAdd(seg.p3, vecSub(like.p2, like.p3)), p3: seg.p3 };
					if (!sameLine(seg, its, tol / 10)) break;
				}
				todo.push({ id: image.id, k: m, was: seg, to: its, turned: same ? at.turned : !at.turned });
				break;
			}
		}
	}
	return now;
}

/**
 * The cuts changed as `edited` changes one of them (`cut`), its nodes the same in number and place but for
 * those inside its hidden runs: as `runChanged` has it. Null where it changes a line that shows;
 * its handles may change where they draw the same line (a straight piece's taken away, say).
 * `run`: the one run edited, for an edit that adds or takes away nodes in it.
 */
export function editKept(fingers: Finger[], cut: Finger, edited: Finger, symmetry: RunSymmetry, tol: number, run?: HiddenRun): Map<string, Finger> | null {
	const grown = edited.segments.length - cut.segments.length;
	if (grown && !run) return null;
	const same = (p: BezierSegment, q: BezierSegment) => (['p0', 'p1', 'p2', 'p3'] as const).every((k) => vecDist(p[k], q[k]) <= 1e-6);
	const runs = (run ? [run] : runsOf(fingers, cut, tol)).flatMap((r) => {
		const nodes = nodesOf(r);
		return nodes ? [{ run: r, ...nodes }] : [];
	});
	let now = fingers;
	const inRun = (k: number) => runs.some(({ a0, a1 }) => k >= a0 && k < a1);
	for (let k = 0; k < cut.segments.length; k++) {
		if (inRun(k)) continue;
		const after = grown && k >= runs[0]!.a1 ? k + grown : k;
		const [was, to] = [cut.segments[k]!, edited.segments[after]!];
		const handles = !same(was, to);
		if (handles && (grown || !sameLine(was, to, tol / 10))) return null;
		const type = getAnchorNodeType(edited, after);
		const typed = !grown && k > 0 && !inRun(k - 1) && type !== getAnchorNodeType(cut, k);
		if (handles || typed) now = withShown(now, cut.id, k, handles ? to : null, typed ? type : undefined, symmetry, tol);
	}
	const changed = new Map<string, Finger>();
	for (const [i, f] of now.entries()) if (f !== fingers[i]) changed.set(f.id, f);
	for (const { run: r, a0, a1 } of runs) {
		const was = runChain(fingers, r)!;
		const to = chainOf(edited, a0, a1 + grown);
		to.types[0] = to.types[to.types.length - 1] = 'corner';
		if (to.segs.length === was.segs.length && to.segs.every((s, k) => same(s, was.segs[k]!)) && to.types.every((t, k) => t === was.types[k])) continue;
		// The run as it is by now: an image of one edited before may have changed it with that one already.
		const here = now.find((f) => f.id === cut.id)!;
		const still = runsOf(now, here, tol).find((x) => {
			const its = runChain(now, x);
			return its && sameWay(its, was, tol) === 'same';
		});
		if (!still) continue;
		const next = runChanged(now, still, to, symmetry, tol);
		if (!next) return null;
		for (const [id, f] of next) changed.set(id, f);
		now = now.map((f) => next.get(f.id) ?? f);
	}
	return changed;
}

/** The figures' edge an end of a run may slide along, from where cut `a` leaves it to where `b` does, and where on it the end is now (a node). */
export type EdgeAlong = { chain: Chain; here: number };

/** The edge past end `at` of `run`, each way as far as the cut that follows it shows. */
export function edgeAlong(fingers: Finger[], run: HiddenRun, at: 'start' | 'end', tol: number): EdgeAlong | null {
	const a = fingers.find((f) => f.id === run.a);
	const b = fingers.find((f) => f.id === run.b);
	const beyond = a && b && outwardAt(a, b, run, at);
	if (!beyond) return null;
	/** `chain`, up to where cut `f` next hides. */
	const shown = (f: Finger, chain: Chain): Chain => {
		const ends = runsOf(fingers, f, tol).flatMap((r) => {
			const its = runChain(fingers, r);
			return its ? [start(its), end(its)] : [];
		});
		const stop = chain.segs.findIndex((s) => ends.some((p) => vecDist(p, s.p3) <= tol));
		return stop < 0 ? chain : { segs: chain.segs.slice(0, stop + 1), types: chain.types.slice(0, stop + 2) };
	};
	const [onA, onB] = [shown(a, beyond.a), shown(b, beyond.b)];
	const back = reversedChain(onA);
	return { chain: { segs: [...back.segs, ...onB.segs], types: [...back.types.slice(0, -1), 'corner', ...onB.types.slice(1)] }, here: onA.segs.length };
}

/** The place on `edge` nearest `p`, as a number: the segment's, and how far along it; on a node where it is within `slack` of one. */
export function placeAlong({ chain }: EdgeAlong, p: Vec, slack: number): number | null {
	let best: { at: number; distance: number } | null = null;
	chain.segs.forEach((seg, k) => {
		const { t, distance } = nearestOn(seg, p);
		if (!best || distance < best.distance) best = { at: k + t, distance };
	});
	if (best === null) return null;
	const at = (best as { at: number }).at;
	const node = Math.round(at);
	return vecDist(pointAlong({ chain, here: 0 }, at), pointAlong({ chain, here: 0 }, node)) <= slack ? node : at;
}

/** The point at `place` of `edge` (`placeAlong`). */
export function pointAlong({ chain }: EdgeAlong, place: number): Vec {
	const k = Math.min(chain.segs.length - 1, Math.max(0, Math.floor(place)));
	return bezierPoint(chain.segs[k]!, Math.min(1, Math.max(0, place - k)));
}

/** `run` with its end `at` moved to `to`. */
export function withRunEndAt(chain: Chain, at: 'start' | 'end', to: Vec): Chain {
	const segs = cloneSegments(chain.segs);
	const k = at === 'start' ? 0 : segs.length - 1;
	segs[k] = withEndAt(segs[k]!, at === 'start' ? 'p0' : 'p3', to);
	return { segs, types: chain.types };
}
