/*
 * The frames of a small recording ('JHB2', written by scripts/weave/repack.mjs), read: for the player (film.js) and for the
 * packer itself, which reads its own file back with this very code before it lets it go.
 *
 * A frame is told as its difference from the one before, and only for the points that moved (`bits`: one bit a point, in the
 * walk's order). A moving point's step is told against what the points before it in the walk say it is: the walk goes over the
 * mesh triangle by triangle, a new point is reached across an edge a-b of a triangle a-b-c already told, and paper that bends
 * smoothly moves it as it moves them, by the weights it has of a, b and c on its flat sheet (`rest`). What that misses is one
 * byte an axis (`small0..2`; -128 says the number is in `big0..2`, two bytes). Whole numbers throughout, on a lattice with
 * its own step for each axis (`q`), so the reading is exact.
 */

/**
 * The walk over a mesh: `order` (the points in the order they are told), and for each point the three it is told from
 * (`from`, -1 for none) with their weights (`weight`).
 * @param {Uint16Array | Uint32Array} faces
 * @param {number} nv
 * @param {Float32Array | null | undefined} rest
 */
export function walk(faces, nv, rest) {
	const nf = faces.length / 3, /** @type {Map<number, number[]>} */ sides = new Map(), seen = new Uint8Array(nv), done = new Uint8Array(nf);
	const order = new Uint32Array(nv), from = new Int32Array(nv * 3).fill(-1), weight = new Float64Array(nv * 3);
	const side = (/** @type {number} */ u, /** @type {number} */ v) => (u < v ? u * nv + v : v * nv + u);
	for (let t = 0; t < nf; t++)
		for (let i = 0; i < 3; i++) {
			const k = side(faces[3 * t + i], faces[3 * t + (i + 1) % 3]), list = sides.get(k);
			if (list) list.push(t);
			else sides.set(k, [t]);
		}
	let told = 0;
	const tell = (/** @type {number} */ x, /** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ c) => {
		if (seen[x]) return;
		seen[x] = 1;
		order[told++] = x;
		from[3 * x] = a; from[3 * x + 1] = b; from[3 * x + 2] = c;
		if (c >= 0) {
			// x = wa a + wb b + wc c on the flat sheet; a plain a + b - c where the sheet does not say (or says something wild).
			let wb = 1, wc = -1;
			if (rest) {
				const ax = rest[2 * a], ay = rest[2 * a + 1], ux = rest[2 * b] - ax, uy = rest[2 * b + 1] - ay, vx = rest[2 * c] - ax, vy = rest[2 * c + 1] - ay;
				const px = rest[2 * x] - ax, py = rest[2 * x + 1] - ay, den = ux * vy - uy * vx;
				if (den !== 0) {
					const b1 = (px * vy - py * vx) / den, c1 = (ux * py - uy * px) / den, a1 = 1 - b1 - c1;
					if (Math.abs(a1) < 4 && Math.abs(b1) < 4 && Math.abs(c1) < 4) { wb = b1; wc = c1; }
				}
			}
			weight[3 * x] = 1 - wb - wc; weight[3 * x + 1] = wb; weight[3 * x + 2] = wc;
		} else if (b >= 0) weight[3 * x] = weight[3 * x + 1] = .5;
		else if (a >= 0) weight[3 * x] = 1;
	};
	const queue = new Uint32Array(nf);
	for (let t0 = 0; t0 < nf; t0++) {
		if (done[t0]) continue;
		const a = faces[3 * t0], b = faces[3 * t0 + 1], c = faces[3 * t0 + 2];
		tell(a, -1, -1, -1); tell(b, a, -1, -1); tell(c, a, b, -1);
		done[t0] = 1;
		let head = 0, tail = 0;
		queue[tail++] = t0;
		while (head < tail) {
			const t = queue[head++];
			for (let i = 0; i < 3; i++) {
				const u = faces[3 * t + i], v = faces[3 * t + (i + 1) % 3], w = faces[3 * t + (i + 2) % 3];
				for (const t2 of sides.get(side(u, v)) ?? []) {
					if (done[t2]) continue;
					done[t2] = 1;
					queue[tail++] = t2;
					for (let j = 0; j < 3; j++) { const x = faces[3 * t2 + j]; if (x !== u && x !== v) tell(x, u, v, w); }
				}
			}
		}
	}
	for (let x = 0; x < nv; x++) tell(x, -1, -1, -1);
	return { order, from, weight };
}

/**
 * What the points before it say a point's step is, on one axis: `step` holds this frame's steps so far (none for a point that stays).
 * @param {Int32Array} step
 * @param {Int32Array} from
 * @param {Float64Array} weight
 * @param {number} x
 * @param {number} axis
 */
export function foretold(step, from, weight, x, axis) {
	const a = from[3 * x], b = from[3 * x + 1], c = from[3 * x + 2];
	if (a < 0) return 0;
	let sum = weight[3 * x] * step[3 * a + axis];
	if (b >= 0) sum += weight[3 * x + 1] * step[3 * b + axis];
	if (c >= 0) sum += weight[3 * x + 2] * step[3 * c + axis];
	return Math.floor(sum + .5);
}

/**
 * A small recording's frames, read as they are asked for: `pair(k)` puts frame k in `a` and the one after it in `b` (nv x 3 lattice
 * numbers each; the last frame twice at the end). The film is never unpacked whole (a long one is 280 MB that way): every
 * `every`-th frame is kept with its place in the streams, and a frame is reached from the nearest of those, or from the frame
 * before it, which is what playing asks for. `part(name)` gives a section's bytes (an ArrayBuffer of its own); `hd` has the mesh
 * (`faces`, `rest`) read already.
 * @param {{ nv: number, nframes: number, faces: Uint16Array | Uint32Array, rest?: Float32Array | null }} hd
 * @param {(name: string) => ArrayBuffer} part
 * @param {number} [every]
 */
export function frameReader(hd, part, every = 16) {
	const nv = hd.nv, n = hd.nframes, per = nv * 3, row = Math.ceil(nv / 8);
	const bits = new Uint8Array(part('bits')), { order, from, weight } = walk(hd.faces, nv, hd.rest);
	const small = [0, 1, 2].map(k => new Int8Array(part('small' + k))), big = [0, 1, 2].map(k => new Int16Array(part('big' + k)));
	const step = new Int32Array(per), moved = new Uint32Array(nv);
	/** A frame and where the streams stand after it. @typedef {{ k: number, frame: Uint16Array, at: number[], bigAt: number[] }} Place */
	const copy = (/** @type {Place} */ to, /** @type {Place} */ of) => {
		to.k = of.k; to.frame.set(of.frame);
		for (let axis = 0; axis < 3; axis++) { to.at[axis] = of.at[axis]; to.bigAt[axis] = of.bigAt[axis]; }
	};
	const place = () => ({ k: 0, frame: new Uint16Array(per), at: [0, 0, 0], bigAt: [0, 0, 0] });
	/** The next frame, in place. */
	const advance = (/** @type {Place} */ p) => {
		const line = p.k * row, frame = p.frame;
		let count = 0;
		for (let i = 0; i < nv; i++) {
			if (!(bits[line + (i >> 3)] >> (i & 7) & 1)) continue;
			const x = order[i];
			moved[count++] = x;
			for (let axis = 0; axis < 3; axis++) {
				let miss = small[axis][p.at[axis]++];
				if (miss === -128) miss = big[axis][p.bigAt[axis]++];
				step[3 * x + axis] = foretold(step, from, weight, x, axis) + miss;
			}
		}
		for (let i = 0; i < count; i++) {
			const j = 3 * moved[i];
			frame[j] += step[j]; frame[j + 1] += step[j + 1]; frame[j + 2] += step[j + 2];
			step[j] = step[j + 1] = step[j + 2] = 0;
		}
		p.k++;
	};
	const a = place(), b = place(), marks = [];
	a.frame.set(new Uint16Array(part('first')));
	for (let k = 0; k < n; k++) {
		if (k % every === 0) { const mark = place(); copy(mark, a); marks.push(mark); }
		if (k < n - 1) advance(a);
	}
	copy(a, marks[0]);
	copy(b, a);
	if (n > 1) advance(b);
	const reader = {
		a: a.frame,
		b: b.frame,
		/** @param {number} k */
		pair(k) {
			k = Math.max(0, Math.min(n - 1, Math.floor(k)));
			if (a.k !== k) {
				if (b.k === k) copy(a, b);
				else {
					if (k < a.k || k - a.k > every) copy(a, marks[Math.floor(k / every)]);
					while (a.k < k) advance(a);
				}
			}
			const next = Math.min(n - 1, k + 1);
			if (b.k !== next) {
				copy(b, a);
				if (next > k) advance(b);
			}
		}
	};
	return reader;
}
