/**
 * Small moves of a construction's straight cuts that keep its weave: a switch
 * (where one paper's outline gives way to the other's and a shared cut leaves,
 * a point of an A edge, a B edge and an AB one) slid along its outline, the
 * edges it passes changing paper; a shared cut bent, or its bend moved,
 * across its course, or straightened, or laid along a circle the picture shows
 * elsewhere. Each returns the edges anew, or nothing where the move
 * does not fit (a switch slid past another, or off its outline's end); the
 * construction's own checks (`compile`, the cut audit, the editor's) judge the
 * rest.
 */
import type { Edge, Point } from './geometry';

/** Each point's name, written once: a move keeps most of a construction's points. */
const names = new WeakMap<Point, string>();
const key = (p: Point) => {
	let name = names.get(p);
	if (name === undefined) names.set(p, name = `${p[0].toFixed(6)},${p[1].toFixed(6)}`);
	return name;
};
// Two points with one name: told from the numbers first, the names only of points that near (a name is text made of both numbers).
const same = (p: Point, q: Point) => p === q || (Math.abs(p[0] - q[0]) < 2e-6 && Math.abs(p[1] - q[1]) < 2e-6 && key(p) === key(q));
const length = (e: Edge) => Math.hypot(e.to[0] - e.from[0], e.to[1] - e.from[1]);

/** The edges at each point: found once for a list of edges, which no move here changes (each returns a new list). */
const incident = new WeakMap<Edge[], Map<string, number[]>>();
function incidence(edges: Edge[]): Map<string, number[]> {
	let at = incident.get(edges);
	if (at) return at;
	at = new Map<string, number[]>();
	edges.forEach((e, i) => {
		for (const p of [e.from, e.to]) {
			const k = key(p);
			if (!at!.has(k)) at!.set(k, []);
			at!.get(k)!.push(i);
		}
	});
	incident.set(edges, at);
	return at;
}

/** Whether the edges at a point make a switch: an outline edge of each paper and a shared cut. With `frames`,
 * one of a frame's own lines of each paper and a shared cut make one too (never an outline and a frame's line). */
function isSwitch(edges: Edge[], ids: number[], frames = false) {
	if (ids.length !== 3) return false;
	const kinds = ids.map(i => edges[i]!.family).sort().join(' ');
	if (kinds !== 'A AB B') return false;
	return ids.filter(i => edges[i]!.kind === 'outline').length === 2 || (frames && ids.filter(i => edges[i]!.kind === 'frame').length === 2);
}

/** The switches of a construction's edges (with `frames`, those on a frame's own lines too). */
export function switchesOf(edges: Edge[], frames = false): Point[] {
	const at = incidence(edges), found: Point[] = [];
	for (const [, ids] of at) if (isSwitch(edges, ids, frames)) {
		const e = edges[ids.find(i => edges[i]!.family === 'AB')!]!;
		found.push(at.get(key(e.from)) === ids ? e.from : e.to);
	}
	return found;
}

/** The shared cuts' straight pieces, as their ends. */
export function sharedPieces(edges: Edge[]): [Point, Point][] {
	return edges.filter(e => e.family === 'AB').map(e => [e.from, e.to]);
}

/** How near a point of the outline a slide ends on it (see `slideSwitch`): the names of points tell them apart to this. */
const ON_VERTEX = 1e-6;

/**
 * The switch at `at` slid `by` along its outline: towards its A edge where
 * `by` is positive (the A outline it passes becomes B), towards its B edge
 * where negative. Along that paper's outline only through points where it
 * runs on alone (two edges of it, nothing else), so never past another switch
 * or a corner where cuts meet. With `frames`, a switch on one of a frame's own
 * lines slides along that line likewise, and stays on it.
 */
export function slideSwitch(edges: Edge[], at: Point, by: number, frames = false): Edge[] | undefined {
	const near = incidence(edges), ids = near.get(key(at));
	if (!ids || !isSwitch(edges, ids, frames) || !by) return;
	const towards = by > 0 ? 'A' : 'B', other = by > 0 ? 'B' : 'A';
	const out = edges.map(e => ({ ...e }));
	const shared = ids.find(i => edges[i]!.family === 'AB')!;
	let left = Math.abs(by), point = at, edge = ids.find(i => edges[i]!.family === towards)!;
	for (;;) {
		const e = edges[edge]!, far = same(e.from, point) ? e.to : e.from, l = length(e);
		if (left < ON_VERTEX && point !== at) {
			// The slide ends on a point of the outline (one an earlier slide left): the switch is put on it. (An edge
			// of no length made there instead left the point no switch, and the cut's end was lost.)
			const s = out[shared]!;
			out[shared] = same(s.from, at) ? { ...s, from: point } : { ...s, to: point };
			return out;
		}
		if (l > left + ON_VERTEX) {
			// The new switch on this edge: the stretch behind it changes paper.
			const t = left / l, p: Point = [point[0] + (far[0] - point[0]) * t, point[1] + (far[1] - point[1]) * t];
			out[edge] = { from: p, to: far, family: towards, kind: e.kind };
			out.push({ from: point, to: p, family: other, kind: e.kind });
			const s = out[shared]!;
			out[shared] = same(s.from, at) ? { ...s, from: p } : { ...s, to: p };
			return out;
		}
		// Past this edge: it changes paper, if its paper runs on alone beyond it.
		const next = near.get(key(far))!.filter(i => i !== edge);
		if (next.length !== 1 || edges[next[0]!]!.family !== towards || edges[next[0]!]!.kind !== e.kind) return;
		out[edge] = { ...e, family: other };
		left -= l;
		point = far;
		edge = next[0]!;
	}
}

/** The least turn, in degrees, that makes a vertex of an outline a corner (see `slideToCorner`). */
const CORNER_TURN = 30;

/**
 * The switch at `at` slid along the outline of paper `towards` to that
 * outline's next corner (where it turns by more than CORNER_TURN: a blob's
 * corner on a board, a motif's tip or notch), and put on it: the outline it
 * passes changes paper, as in `slideSwitch`, so the other paper's line, which
 * came along it to the switch, now cuts it on to the corner, and `towards`'
 * line runs from the corner straight on into the shared cut, where it turned
 * back on itself at the switch. With the edges, the corner. None where the
 * outline meets another cut before a corner, or runs farther than `reach`.
 * A frame's own lines are outlines here: on a board the switch slides along
 * the circle to where it meets a line of the grid.
 */
export function slideToCorner(edges: Edge[], at: Point, towards: 'A' | 'B', reach = Infinity): { edges: Edge[]; to: Point } | undefined {
	const near = incidence(edges), ids = near.get(key(at));
	// A switch on the motif's outline or on the frame's own lines (a board's circle).
	if (!ids || ids.length !== 3 || ids.map(i => edges[i]!.family).sort().join(' ') !== 'A AB B') return;
	const other = towards === 'A' ? 'B' : 'A', out = edges.map(e => ({ ...e }));
	const shared = ids.find(i => edges[i]!.family === 'AB')!;
	let gone = 0, point = at, edge = ids.find(i => edges[i]!.family === towards)!;
	for (;;) {
		const e = edges[edge]!, far = same(e.from, point) ? e.to : e.from;
		gone += length(e);
		if (gone > reach) return;
		const next = near.get(key(far))!.filter(i => i !== edge);
		if (next.length !== 1 || edges[next[0]!]!.family !== towards) return;
		out[edge] = { ...e, family: other };
		const n = edges[next[0]!]!, on = same(n.from, far) ? n.to : n.from;
		const u = [far[0] - point[0], far[1] - point[1]], v = [on[0] - far[0], on[1] - far[1]];
		const turn = Math.abs(Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1])) * 180 / Math.PI;
		if (turn > CORNER_TURN) {
			const s = out[shared]!;
			out[shared] = same(s.from, at) ? { ...s, from: far } : { ...s, to: far };
			return { edges: out, to: far };
		}
		point = far;
		edge = next[0]!;
	}
}

/**
 * The switch at `at` slid along its outline to the point nearest `target`
 * (the cut's other end: the cut is then as short as its end's outline lets
 * it be, and meets it squarely), no farther than `reach` either way and
 * only where the outline runs on alone, as in `slideSwitch`; put on a vertex
 * of the outline where that is the nearest point. With the edges, the point.
 * None where the switch is nearest as it is. With `frames`, an end on one
 * of a frame's own lines (a board's circle) slides along that line likewise,
 * and stays on it.
 */
export function slideNearest(edges: Edge[], at: Point, target: Point, reach = Infinity, frames = false): { edges: Edge[]; to: Point } | undefined {
	const near = incidence(edges), ids = near.get(key(at));
	if (!ids || ids.length !== 3 || ids.map(i => edges[i]!.family).sort().join(' ') !== 'A AB B') return;
	const lines = ids.filter(i => edges[i]!.family !== 'AB').map(i => edges[i]!.kind);
	// On the motif's outline, or on a frame's line: not where one meets the other.
	if (lines[0] !== lines[1] || (!frames && lines[0] !== 'outline')) return;
	const apart = (p: Point) => Math.hypot(p[0] - target[0], p[1] - target[1]);
	// Each way along: the edges passed whole, then the edge the nearest point lies on and how far along it.
	let best: { d: number; towards: 'A' | 'B'; passed: number[]; edge: number; from: Point; t: number } | undefined, least = apart(at) - 1e-6;
	for (const towards of ['A', 'B'] as const) {
		const passed: number[] = [];
		let gone = 0, point = at, edge = ids.find(i => edges[i]!.family === towards)!;
		for (;;) {
			const e = edges[edge]!, far = same(e.from, point) ? e.to : e.from, l = length(e);
			const next = near.get(key(far))!.filter(i => i !== edge), on = next.length === 1 && edges[next[0]!]!.family === towards && edges[next[0]!]!.kind === e.kind;
			// On this edge, short of its end where the outline does not run on alone beyond it.
			const most = Math.min(on ? 1 : 1 - 1e-3, (reach - gone) / l);
			const t = Math.max(0, Math.min(most, ((target[0] - point[0]) * (far[0] - point[0]) + (target[1] - point[1]) * (far[1] - point[1])) / (l * l)));
			const d = apart([point[0] + (far[0] - point[0]) * t, point[1] + (far[1] - point[1]) * t]);
			if (t > 0 && d < least) { least = d; best = { d, towards, passed: [...passed], edge, from: point, t }; }
			gone += l;
			if (gone >= reach || !on) break;
			passed.push(edge);
			point = far;
			edge = next[0]!;
		}
	}
	if (!best) return;
	const other = best.towards === 'A' ? 'B' : 'A', out = edges.map(e => ({ ...e })), shared = ids.find(i => edges[i]!.family === 'AB')!;
	for (const i of best.passed) out[i] = { ...out[i]!, family: other };
	const e = edges[best.edge]!, far = same(e.from, best.from) ? e.to : e.from;
	let to: Point;
	if (best.t > 1 - 1e-9) {
		// On the edge's far vertex: the whole edge changes paper.
		out[best.edge] = { ...e, family: other };
		to = far;
	} else {
		to = [best.from[0] + (far[0] - best.from[0]) * best.t, best.from[1] + (far[1] - best.from[1]) * best.t];
		out[best.edge] = { from: to, to: far, family: best.towards, kind: e.kind };
		out.push({ from: best.from, to, family: other, kind: e.kind });
	}
	const s = out[shared]!;
	out[shared] = same(s.from, at) ? { ...s, from: to } : { ...s, to };
	return { edges: out, to };
}

/** Whether a shared cut's end at `at` lies off a corner: a switch where the outline it leaves runs straight
 * on (turning by CORNER_TURN at most), so both papers' lines turn there, one into the cut and one out of
 * it, where on a corner one of them would run on. */
export function offCorner(edges: Edge[], at: Point): boolean {
	const ids = incidence(edges).get(key(at));
	if (!ids || ids.length !== 3 || ids.map(i => edges[i]!.family).sort().join(' ') !== 'A AB B') return false;
	const far = (family: Edge['family']) => { const e = edges[ids.find(i => edges[i]!.family === family)!]!; return same(e.from, at) ? e.to : e.from; };
	const a = far('A'), b = far('B'), u = [at[0] - a[0], at[1] - a[1]], v = [b[0] - at[0], b[1] - at[1]];
	return Math.abs(Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1])) * 180 / Math.PI <= CORNER_TURN;
}

/** How many ends of a construction's shared cuts lie off a corner (see `offCorner`). */
export function endsOffCorners(edges: Edge[]): number {
	return sharedCuts(edges).reduce((sum, points) => sum + Number(offCorner(edges, points[0]!)) + Number(offCorner(edges, points[points.length - 1]!)), 0);
}

/** A construction's shared cuts, each from end to end through its bends (two
 * shared pieces meeting and nothing else): its points in order. */
export function sharedCuts(edges: Edge[]): Point[][] {
	const near = incidence(edges), bend = (p: Point) => { const ids = near.get(key(p))!; return ids.length === 2 && ids.every(i => edges[i]!.family === 'AB'); };
	const used = new Set<number>(), cuts: Point[][] = [];
	edges.forEach((first, i) => {
		if (first.family !== 'AB' || used.has(i)) return;
		// From this piece both ways to the cut's ends.
		const walk = (at: Point): Point[] => {
			const points = [at];
			let last = i, here = at;
			while (bend(here)) {
				const next = near.get(key(here))!.find(j => j !== last)!;
				if (used.has(next)) break;
				used.add(next);
				const e = edges[next]!;
				here = same(e.from, here) ? e.to : e.from;
				points.push(here);
				last = next;
			}
			return points;
		};
		used.add(i);
		cuts.push([...walk(first.from).reverse(), ...walk(first.to)]);
	});
	return cuts;
}

/**
 * Two shared cuts (see `sharedCuts`) taken out together, where they join the same two outlines side by side: at
 * each outline the stretch between their ends, which one paper cut, is given to the other, so that each paper's
 * line runs straight on where it turned into a cut. The picture stays as it was: it shows a visible cut whichever
 * paper cuts it. None where an outline has other cuts between the two ends, or only these two ends at all (one
 * paper would then cut all round it, and the piece fall out). A frame's own lines are outlines here, as in
 * `slideToCorner`. Whether every strip is still whole is for the builder's checks.
 */
export function withoutPair(edges: Edge[], first: Point[], second: Point[]): Edge[] | undefined {
	const near = incidence(edges);
	// Where a line of each paper and a shared cut meet, and nothing else: on the motif's outline or on the frame's own lines.
	const end = (p: Point) => { const ids = near.get(key(p)); return ids?.length === 3 && ids.map(i => edges[i]!.family).sort().join(' ') === 'A AB B' ? ids : undefined; };
	// The outline from the cut's end `from` to the cut's end `to`, where it runs on alone between them: its edges and the paper that cuts them.
	const between = (from: Point, to: Point): { passed: number[]; family: 'A' | 'B' } | undefined => {
		const ids = end(from);
		if (!ids || !end(to)) return;
		const found: { passed: number[]; family: 'A' | 'B' }[] = [];
		for (const towards of ['A', 'B'] as const) {
			const passed: number[] = [];
			let point = from, edge = ids.find(i => edges[i]!.family === towards)!;
			for (;;) {
				const e = edges[edge]!, far = same(e.from, point) ? e.to : e.from;
				passed.push(edge);
				if (same(far, to)) {
					found.push({ passed, family: towards });
					break;
				}
				const next = near.get(key(far))!.filter(i => i !== edge);
				if (next.length !== 1 || edges[next[0]!]!.family !== towards) break;
				point = far;
				edge = next[0]!;
			}
		}
		return found.length === 1 ? found[0] : undefined;
	};
	const piece = (e: Edge, points: Point[]) => e.family === 'AB' && points.some((p, k) => k + 1 < points.length
		&& ((same(e.from, p) && same(e.to, points[k + 1]!)) || (same(e.to, p) && same(e.from, points[k + 1]!))));
	const [a, b] = [first[0]!, first[first.length - 1]!], [c, d] = [second[0]!, second[second.length - 1]!];
	for (const [p, q, r, t] of [[a, c, b, d], [a, d, b, c]]) {
		const one = between(p!, q!), other = between(r!, t!);
		if (!one || !other || one.passed.some(i => other.passed.includes(i))) continue;
		const given = new Map<number, 'A' | 'B'>();
		for (const stretch of [one, other]) for (const i of stretch.passed) given.set(i, stretch.family === 'A' ? 'B' : 'A');
		return edges.map((e, i) => given.has(i) ? { ...e, family: given.get(i)! } : e).filter(e => !piece(e, first) && !piece(e, second));
	}
	return undefined;
}

/** How many closed rings a paper's lines make (its own and the shared cuts): paper cut all round falls out. */
function rings(edges: Edge[]): number {
	let count = 0;
	for (const family of ['A', 'B'] as const) {
		const at = new Map<string, string[]>();
		for (const e of edges) if (e.family === family || e.family === 'AB') for (const [p, q] of [[e.from, e.to], [e.to, e.from]] as const) {
			if (!at.has(key(p))) at.set(key(p), []);
			at.get(key(p))!.push(key(q));
		}
		const seen = new Set<string>();
		for (const first of at.keys()) {
			if (seen.has(first)) continue;
			// The lines joined to this point: a ring where every point of them has two lines and no more.
			let ring = true;
			const stack = [first];
			seen.add(first);
			while (stack.length) {
				const k = stack.pop()!, next = at.get(k)!;
				if (next.length !== 2) ring = false;
				for (const n of next) if (!seen.has(n)) { seen.add(n); stack.push(n); }
			}
			if (ring) count++;
		}
	}
	return count;
}

/**
 * A shared cut (see `sharedCuts`) taken out, where both its ends lie on one outline: along the outline from one end
 * to the other each stretch is given to the other paper, past other cuts' ends too (there the papers trade places,
 * as before), so that each paper's line, which crossed over by the cut, runs on along the outline instead. The
 * picture stays as it was: it shows a visible cut whichever paper cuts it. Both ways round the outline, the shorter
 * first; none where the outline meets other lines before the cut's other end, or where a paper would then cut all
 * round a piece. Whether every strip is still whole is for the builder's checks.
 */
export function withoutCut(edges: Edge[], cut: Point[]): Edge[][] {
	const near = incidence(edges), from = cut[0]!, to = cut[cut.length - 1]!;
	const end = (p: Point) => { const ids = near.get(key(p)); return ids?.length === 3 && ids.map(i => edges[i]!.family).sort().join(' ') === 'A AB B' ? ids : undefined; };
	const ids = end(from);
	if (!ids || !end(to) || same(from, to)) return [];
	const ways: { passed: Set<number>; length: number }[] = [];
	for (const towards of ['A', 'B'] as const) {
		const passed = new Set<number>();
		let point = from, edge = ids.find(i => edges[i]!.family === towards)!, gone = 0;
		for (let n = 0; n <= edges.length; n++) {
			const e = edges[edge]!, far = same(e.from, point) ? e.to : e.from;
			passed.add(edge);
			gone += length(e);
			if (same(far, to)) {
				ways.push({ passed, length: gone });
				break;
			}
			if (same(far, from)) break;
			// On along the outline: where it runs on alone, or past another cut's end, where the other paper takes over.
			const all = near.get(key(far))!, next = all.filter(i => i !== edge && edges[i]!.family !== 'AB');
			if (next.length !== 1 || !(end(far) || (all.length === 2 && edges[next[0]!]!.family === e.family))) break;
			point = far;
			edge = next[0]!;
		}
	}
	const piece = (e: Edge) => e.family === 'AB' && cut.some((p, k) => k + 1 < cut.length
		&& ((same(e.from, p) && same(e.to, cut[k + 1]!)) || (same(e.to, p) && same(e.from, cut[k + 1]!))));
	const before = rings(edges);
	return ways.sort((x, y) => x.length - y.length)
		.map(way => edges.map((e, i): Edge => way.passed.has(i) ? { ...e, family: e.family === 'A' ? 'B' : 'A' } : e).filter(e => !piece(e)))
		.filter(out => rings(out) <= before);
}

/** The shared cut through `points` (see `sharedCuts`) drawn anew, straight
 * from `from` to `to`: its pieces gone, one in their place. */
export function redrawShared(edges: Edge[], points: Point[], from: Point, to: Point): Edge[] | undefined {
	if (same(from, to)) return;
	const piece = (e: Edge) => e.family === 'AB' && points.some((p, k) => k + 1 < points.length
		&& ((same(e.from, p) && same(e.to, points[k + 1]!)) || (same(e.to, p) && same(e.from, points[k + 1]!))));
	const first = edges.find(piece);
	return first && [...edges.filter(e => !piece(e)), { ...first, from, to }];
}

/**
 * The shared cut's straight piece from `from` to `to` bent `by` to its left
 * (a new point at its middle, moved across it); where `from` is already a bend
 * of it (two shared pieces meeting and nothing else), that bend moved instead.
 */
export function bendShared(edges: Edge[], from: Point, to: Point, by: number): Edge[] | undefined {
	const i = edges.findIndex(e => e.family === 'AB' && ((same(e.from, from) && same(e.to, to)) || (same(e.from, to) && same(e.to, from))));
	if (i < 0 || !by) return;
	const d = [to[0] - from[0], to[1] - from[1]], l = Math.hypot(d[0], d[1]);
	if (!l) return;
	const n: Point = [-d[1] / l * by, d[0] / l * by];
	const bend = incidence(edges).get(key(from))!;
	if (bend.length === 2 && bend.every(j => edges[j]!.family === 'AB')) {
		const p: Point = [from[0] + n[0], from[1] + n[1]];
		return edges.map(e => e.family !== 'AB' ? e : same(e.from, from) ? { ...e, from: p } : same(e.to, from) ? { ...e, to: p } : e);
	}
	const mid: Point = [(from[0] + to[0]) / 2 + n[0], (from[1] + to[1]) / 2 + n[1]], e = edges[i]!;
	return [...edges.slice(0, i), { ...e, to: mid, from: e.from }, { ...e, from: mid, to: e.to }, ...edges.slice(i + 1)];
}

/** The bend of a shared cut at `at` (two shared pieces meeting and nothing
 * else) straightened: one piece between their far ends. */
export function straightenShared(edges: Edge[], at: Point): Edge[] | undefined {
	const ids = incidence(edges).get(key(at));
	if (!ids || ids.length !== 2 || !ids.every(i => edges[i]!.family === 'AB')) return;
	const [a, b] = ids.map(i => edges[i]!) as [Edge, Edge];
	const from = same(a.to, at) ? a.from : a.to, to = same(b.from, at) ? b.to : b.from;
	if (same(from, to)) return;
	return [...edges.filter((_, i) => i !== ids[0] && i !== ids[1]), { ...a, from, to }];
}

/** How near the circle, in the sheet's units, a shared piece's ends lie to be laid along it (see `followArc`). */
const ON_CIRCLE = .05;

/** The shared cut's straight piece from `from` to `to`, both ends on the
 * circle about `centre` of `radius`, laid along the circle between them the
 * shorter way round, in pieces of at most `step` radians: a hidden cut along a
 * stretch of a line the picture shows elsewhere, which looks better than one
 * across it. */
export function followArc(edges: Edge[], from: Point, to: Point, centre: Point, radius: number, step = Math.PI / 60): Edge[] | undefined {
	const i = edges.findIndex(e => e.family === 'AB' && ((same(e.from, from) && same(e.to, to)) || (same(e.from, to) && same(e.to, from))));
	if (i < 0) return;
	const e = edges[i]!, angle = (p: Point) => Math.atan2(p[1] - centre[1], p[0] - centre[0]);
	if ([e.from, e.to].some(p => Math.abs(Math.hypot(p[0] - centre[0], p[1] - centre[1]) - radius) > ON_CIRCLE)) return;
	const a = angle(e.from);
	let d = angle(e.to) - a;
	while (d > Math.PI) d -= 2 * Math.PI;
	while (d < -Math.PI) d += 2 * Math.PI;
	const n = Math.ceil(Math.abs(d) / step);
	if (n < 2) return;
	const points: Point[] = [e.from, ...Array.from({ length: n - 1 }, (_, k): Point => {
		const t = a + d * (k + 1) / n;
		return [centre[0] + radius * Math.cos(t), centre[1] + radius * Math.sin(t)];
	}), e.to];
	return [...edges.slice(0, i), ...points.slice(1).map((p, k) => ({ ...e, from: points[k]!, to: p })), ...edges.slice(i + 1)];
}
