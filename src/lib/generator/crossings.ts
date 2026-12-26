import { type Ring, type Point, cross, sub, mix, distance, area } from './geometry';

/** The even-odd outlines of `rings` traced as rings that nowhere cross or
 * touch, each contact drawn as it is. Where outlines meet in a point the
 * colours swap all round it, and it can be read two ways: the filled parts
 * hold together there and the empty corners end, or the other way round.
 * `joined` says which for each contact in the order found (the first way where
 * it says nothing). The two corners that end are moved `by` apart, a hair
 * nobody sees: the woven point is as sharp as drawn, and where the two
 * outlines passing it are cut in different sheets neither sheet is narrow.
 * `crowded` where three outlines or more pass one point (the three blades of
 * a radiation sign): two of them are cut in the same sheet, which has no
 * paper there. */
export function tracedApart(rings: Ring[], by: number, joined: boolean[] = []): { rings: Ring[]; contacts: Point[]; crowded: boolean } {
	const NEAR = 1e-7, vertices: Point[] = [];
	const buckets = new Map<string, number[]>();
	const vertex = (p: Point): number => {
		const x = Math.round(p[0] / NEAR), y = Math.round(p[1] / NEAR);
		for (let i = x - 1; i <= x + 1; i++) for (let j = y - 1; j <= y + 1; j++)
			for (const k of buckets.get(`${i},${j}`) ?? []) if (distance(vertices[k], p) <= NEAR) return k;
		const key = `${x},${y}`;
		buckets.set(key, [...buckets.get(key) ?? [], vertices.length]);
		return vertices.push(p) - 1;
	};
	const sides = rings.flatMap(ring => ring.map((a, i) => ({ a, b: ring[(i + 1) % ring.length], at: [0, 1] })))
		.filter(({ a, b }) => distance(a, b) > NEAR);
	for (let i = 0; i < sides.length; i++) for (let j = i + 1; j < sides.length; j++) {
		const { a, b } = sides[i], { a: c, b: d } = sides[j];
		if (Math.max(a[0], b[0]) < Math.min(c[0], d[0]) - NEAR || Math.max(c[0], d[0]) < Math.min(a[0], b[0]) - NEAR ||
			Math.max(a[1], b[1]) < Math.min(c[1], d[1]) - NEAR || Math.max(c[1], d[1]) < Math.min(a[1], b[1]) - NEAR) continue;
		const touch = (p: Point, u: Point, v: Point, at: number[]) => {
			const e = sub(v, u), t = ((p[0] - u[0]) * e[0] + (p[1] - u[1]) * e[1]) / (e[0] ** 2 + e[1] ** 2);
			if (t > 0 && t < 1 && distance(p, mix(u, v, t)) <= NEAR) at.push(t);
		};
		touch(a, c, d, sides[j].at); touch(b, c, d, sides[j].at);
		touch(c, a, b, sides[i].at); touch(d, a, b, sides[i].at);
		const u = sub(b, a), v = sub(d, c), det = cross(u, v);
		if (Math.abs(det) < 1e-15) continue;
		const t = cross(sub(c, a), v) / det, s = cross(sub(c, a), u) / det;
		if (t > 0 && t < 1 && s > 0 && s < 1) { sides[i].at.push(t); sides[j].at.push(s); }
	}
	// The sides between contacts, a stretch drawn twice cancelling.
	const edges = new Set<string>();
	for (const { a, b, at } of sides) {
		const run = [...new Set(at.sort((x, y) => x - y).map(t => vertex(t === 0 ? a : t === 1 ? b : mix(a, b, t))))];
		for (let k = 1; k < run.length; k++) {
			const key = run[k - 1] < run[k] ? `${run[k - 1]},${run[k]}` : `${run[k]},${run[k - 1]}`;
			if (!edges.delete(key)) edges.add(key);
		}
	}
	const around: number[][] = vertices.map(() => []);
	for (const key of edges) {
		const [u, v] = key.split(',').map(Number);
		around[u].push(v);
		around[v].push(u);
	}
	const filled = (p: Point) => rings.reduce((n, ring) => {
		for (let i = 0; i < ring.length; i++) {
			const [a, b] = [ring[i], ring[(i + 1) % ring.length]];
			if (a[1] > p[1] !== b[1] > p[1] && p[0] < a[0] + (p[1] - a[1]) / (b[1] - a[1]) * (b[0] - a[0])) n ^= 1;
		}
		return n;
	}, 0) === 1;
	// What each vertex is passed by: the vertex come from, the one gone to, and where it is drawn.
	const next = new Map<string, { to: number; at: Point }>(), contacts: Point[] = [];
	let crowded = false;
	for (const [k, list] of around.entries()) {
		const p = vertices[k];
		if (list.length === 2) {
			next.set(`${list[0]},${k}`, { to: list[1], at: p });
			next.set(`${list[1]},${k}`, { to: list[0], at: p });
			continue;
		}
		if (!list.length) continue;
		const angle = (v: number) => Math.atan2(vertices[v][1] - p[1], vertices[v][0] - p[0]);
		const order = [...list].sort((u, v) => angle(u) - angle(v)), n = order.length;
		const reach = Math.min(...order.map(v => distance(vertices[v], p)));
		const middle = (i: number) => {
			const from = angle(order[i]), turn = ((angle(order[(i + 1) % n]) - from) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
			return { turn, way: [Math.cos(from + turn / 2), Math.sin(from + turn / 2)] as Point };
		};
		const first = middle(0).way, ends = joined[contacts.length] ?? true;
		// The corners that end are the empty ones where the filled parts hold together.
		const start = filled([p[0] + first[0] * reach * 1e-3, p[1] + first[1] * reach * 1e-3]) === ends ? 1 : 0;
		contacts.push(p);
		crowded ||= n > 4;
		for (let i = start; i < n; i += 2) {
			const u = order[i], v = order[(i + 1) % n], { way } = middle(i);
			const at: Point = [p[0] + way[0] * by / 2, p[1] + way[1] * by / 2];
			next.set(`${u},${k}`, { to: v, at });
			next.set(`${v},${k}`, { to: u, at });
		}
	}
	const traced: Ring[] = [], seen = new Set<string>();
	for (const key of edges) {
		let [from, to] = key.split(',').map(Number);
		if (seen.has(`${from},${to}`) || seen.has(`${to},${from}`)) continue;
		const ring: Ring = [];
		while (!seen.has(`${from},${to}`)) {
			seen.add(`${from},${to}`);
			const step = next.get(`${from},${to}`)!;
			ring.push(step.at);
			[from, to] = [to, step.to];
		}
		if (ring.length > 2 && area(ring) !== 0) traced.push(area(ring) < 0 ? ring.reverse() : ring);
	}
	return { rings: traced, contacts, crowded };
}

/** The outlines of `rings` traced apart (see `tracedApart`) in the ways worth
 * making a heart of, as rings each: the filled parts holding together at
 * every contact, then at every contact but one. None where nothing touches or
 * a point is crowded. */
export function readingsApart(rings: Ring[], by: number): (() => Ring[])[] {
	const { rings: first, contacts, crowded } = tracedApart(rings, by);
	if (!contacts.length || crowded) return [];
	return [() => first, ...contacts.slice(0, 6).map((_, k) => () => tracedApart(rings, by, contacts.map((_, i) => i !== k)).rings)];
}
