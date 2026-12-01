/*
 * A small recording ('JHB2', written by scripts/weave/repack.mjs), read: for the player (film.js) and for the packer itself,
 * which reads its own file back with this very code before it lets it go.
 *
 * The file is 'JHB2', the header's length, then one deflated run of the header (JSON) and the sections it lists.
 *
 * The mesh (`unpackMesh`): the triangles sorted, each told against the one before and its own first corner; the flat sheet
 * (`rest`) and the cuts' offsets (`kd`, `kf`) as whole steps the header gives the sizes of.
 *
 * The frames (`frameReader`): whole numbers on a lattice with its own step for each axis (`q`). A frame is told as its
 * difference from the one before (the first from nothing), and only for the points that moved. A moving point's step is told
 * against what the points before it in a walk over the mesh say it is: the walk goes triangle by triangle, a new point is
 * reached across an edge a-b of a triangle a-b-c already told, and paper that bends smoothly moves it as it moves them, by
 * the weights it has of a, b and c on its flat sheet. What that misses is a small number an axis (-128 says the number is in
 * `big0..2`). Which points move and the misses are written with a range coder (`coded`; the binary one of LZMA) that learns as
 * it goes how likely each is, knowing what the reader knows by then: whether the point moved in the frame before and whether
 * the points it is told from move now; how far those moved on this axis, and what the point's own miss was in the frame
 * before (`codeFrames`, the one routine both the packer and the reader run, so that they cannot disagree).
 */

/**
 * The mesh's sections as the player uses them, onto `hd`: `faces`, `piece`, `sign`, `rest`, `kc`, `kd`, `kf`.
 * @param {{ nv: number, nf: number, mesh: { rest: number, kd: number, kf: number } } & Record<string, any>} hd
 * @param {(name: string) => ArrayBuffer} part
 */
export function unpackMesh(hd, part) {
	const nf = hd.nf, wide = hd.nv > 65535, told = wide ? new Uint32Array(part('faces')) : new Uint16Array(part('faces')), faces = wide ? new Uint32Array(3 * nf) : new Uint16Array(3 * nf);
	for (let t = 0, first = 0; t < nf; t++) {
		first += told[t];
		faces[3 * t] = first; faces[3 * t + 1] = first + told[nf + t]; faces[3 * t + 2] = first + told[2 * nf + t];
	}
	const steps = (/** @type {string} */ name, /** @type {number} */ size) => Float32Array.from(new Int16Array(part(name)), v => v * size);
	hd.faces = faces;
	hd.piece = new Uint8Array(part('piece'));
	hd.sign = new Int8Array(part('sign'));
	hd.rest = steps('rest', hd.mesh.rest);
	hd.kc = new Int8Array(part('kc'));
	hd.kd = steps('kd', hd.mesh.kd);
	hd.kf = steps('kf', hd.mesh.kf);
}

/**
 * The walk over a mesh: `order` (the points in the order they are told), and for each point the three it is told from
 * (`from`, -1 for none) with their weights (`weight`).
 * @param {Uint16Array | Uint32Array} faces
 * @param {number} nv
 * @param {Float32Array} rest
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
			const ax = rest[2 * a], ay = rest[2 * a + 1], ux = rest[2 * b] - ax, uy = rest[2 * b + 1] - ay, vx = rest[2 * c] - ax, vy = rest[2 * c + 1] - ay;
			const px = rest[2 * x] - ax, py = rest[2 * x + 1] - ay, den = ux * vy - uy * vx;
			if (den !== 0) {
				const b1 = (px * vy - py * vx) / den, c1 = (ux * py - uy * px) / den, a1 = 1 - b1 - c1;
				if (Math.abs(a1) < 4 && Math.abs(b1) < 4 && Math.abs(c1) < 4) { wb = b1; wc = c1; }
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
function foretold(step, from, weight, x, axis) {
	const a = from[3 * x], b = from[3 * x + 1], c = from[3 * x + 2];
	if (a < 0) return 0;
	let sum = weight[3 * x] * step[3 * a + axis];
	if (b >= 0) sum += weight[3 * x + 1] * step[3 * b + axis];
	if (c >= 0) sum += weight[3 * x + 2] * step[3 * c + axis];
	return Math.floor(sum + .5);
}

/** How likely a bit is, to start with (of 2048); how many of those a miss's shape takes in each of its settings; the points in a run. */
const EVEN = 1024, SHAPE = 17, RUN = 32;
/** The settings a miss is told in: 3 axes x 7 bands of the neighbours' step x 7 kinds of miss before x 3 sizes of the point's earlier misses. */
const SETTINGS = 3 * 7 * 7 * 3;
const band = (/** @type {number} */ v) => (v === 0 ? 0 : v < 2 ? 1 : v < 4 ? 2 : v < 8 ? 3 : v < 16 ? 4 : v < 32 ? 5 : 6);

/**
 * A reader or a writer of bits: `bit(odds, index, bit)` gives the bit (the writer the one it was handed, the reader the one it
 * found), `direct(count, value)` the same for a number of `count` plain bits.
 * @typedef {{ bit(odds: Uint16Array, index: number, bit: number): number, direct(count: number, value: number): number }} Coder
 */

/**
 * The reading end of the range coder, over `bytes` (the writing end: scripts/weave/rangeWriter.mjs).
 * @param {Uint8Array} bytes
 * @returns {Coder}
 */
export function rangeReader(bytes) {
	let at = 5, range = 0xffffffff, code = ((bytes[1] << 24) | (bytes[2] << 16) | (bytes[3] << 8) | bytes[4]) >>> 0;
	return {
		bit(odds, index) {
			const p = odds[index], bound = (range >>> 11) * p;
			let bit = 0;
			if (code < bound) { range = bound; odds[index] = p + ((2048 - p) >> 5); }
			else { range -= bound; code -= bound; odds[index] = p - (p >> 5); bit = 1; }
			if (range < 0x1000000) { range = (range << 8) >>> 0; code = ((code << 8) | bytes[at++]) >>> 0; }
			return bit;
		},
		direct(count) {
			let value = 0;
			while (count--) {
				range >>>= 1;
				if (code >= range) { code -= range; value = value << 1 | 1; } else value <<= 1;
				if (range < 0x1000000) { range = (range << 8) >>> 0; code = ((code << 8) | bytes[at++]) >>> 0; }
			}
			return value;
		}
	};
}

/**
 * A miss, -127 to 127 or -128 for one told elsewhere: none or some, its sign, then its size one step at a time (plain bits from 16 on).
 * @param {Coder} coder
 * @param {Uint16Array} odds
 * @param {number} setting
 * @param {number} [value] the miss, for a writer
 */
function codeMiss(coder, odds, setting, value) {
	const base = setting * SHAPE, known = value !== undefined ? value : 0;
	if (!coder.bit(odds, base, known !== 0 ? 1 : 0)) return 0;
	const negative = coder.bit(odds, base + 1, known < 0 ? 1 : 0), size = known === -128 ? 128 : Math.abs(known);
	let got = 1;
	while (got < 16 && coder.bit(odds, base + 1 + got, size > got ? 1 : 0)) got++;
	if (got === 16) got += coder.direct(7, size - 16);
	return got === 128 ? -128 : negative ? -got : got;
}

/**
 * The frames, written or read: for each, which points move (a bit for each run of 32 points in the walk's order, then one for
 * each point of a run that has any), and each moving point's misses. A reader fills `plain` (`bits`: a row a frame; `small`:
 * room for every moving point; `big` given); a writer is handed each frame's steps by `truth(k)` (the first frame's from
 * nothing) and fills `plain` as well, `big` too. Gives the number of moving points, all frames together.
 * @param {Coder} coder
 * @param {{ nv: number, order: Uint32Array, from: Int32Array, weight: Float64Array }} mesh
 * @param {number} n the number of frames
 * @param {{ bits: Uint8Array, small: (Int8Array | number[])[], big: (Int32Array | number[])[] }} plain
 * @param {((k: number) => Int32Array) | null} truth
 */
export function codeFrames(coder, { nv, order, from, weight }, n, plain, truth) {
	const row = Math.ceil(nv / 8), per = nv * 3, runs = Math.ceil(nv / RUN);
	const runOdds = new Uint16Array(4).fill(EVEN), pointOdds = new Uint16Array(16).fill(EVEN), missOdds = new Uint16Array(SETTINGS * SHAPE).fill(EVEN);
	// By point: this frame's steps so far, whether it moves in this frame. By its place in the walk: whether it moved in the frame before.
	const step = new Int32Array(per), moves = new Uint8Array(nv), moved = new Uint8Array(nv), runMoved = new Uint8Array(runs);
	// Each point's misses in the frame before (cut off at 3 either way) and in this one, and the points they belong to.
	let before = new Int8Array(per), now = new Int8Array(per), listBefore = new Uint32Array(nv), list = new Uint32Array(nv), countBefore = 0;
	const at = [0, 0, 0], bigAt = [0, 0, 0];
	for (let k = 0; k < n; k++) {
		const want = truth ? truth(k) : null, line = k * row;
		let count = 0, runBefore = 0;
		for (let r = 0; r < runs; r++) {
			const start = r * RUN, end = Math.min(nv, start + RUN);
			let any = 0;
			if (want) for (let i = start; i < end && !any; i++) { const j = 3 * order[i]; if (want[j] || want[j + 1] || want[j + 2]) any = 1; }
			any = coder.bit(runOdds, runMoved[r] * 2 + runBefore, any);
			runMoved[r] = runBefore = any;
			if (!any) { moved.fill(0, start, end); continue; }
			for (let i = start; i < end; i++) {
				const x = order[i], j = 3 * x, a = from[j], b = from[j + 1], c = from[j + 2];
				const bit = coder.bit(pointOdds, moved[i] + (a >= 0 ? moves[a] << 1 : 0) + (b >= 0 ? moves[b] << 2 : 0) + (c >= 0 ? moves[c] << 3 : 0), want && (want[j] || want[j + 1] || want[j + 2]) ? 1 : 0);
				moved[i] = bit;
				if (!bit) continue;
				plain.bits[line + (i >> 3)] |= 1 << (i & 7);
				moves[x] = 1;
				list[count++] = x;
				let earlier = 0;
				for (let axis = 0; axis < 3; axis++) {
					let near = a >= 0 ? Math.abs(step[3 * a + axis]) : 0;
					if (b >= 0) near = Math.max(near, Math.abs(step[3 * b + axis]));
					if (c >= 0) near = Math.max(near, Math.abs(step[3 * c + axis]));
					const told = foretold(step, from, weight, x, axis), was = before[j + axis];
					const setting = ((axis * 7 + band(near)) * 7 + (was >= 0 ? was : 3 - was)) * 3 + (earlier > 2 ? 2 : earlier);
					let miss;
					if (want) {
						miss = want[j + axis] - told;
						if (miss < -127 || miss > 127) { plain.big[axis][bigAt[axis]] = miss; miss = -128; }
					}
					miss = codeMiss(coder, missOdds, setting, miss);
					plain.small[axis][at[axis]++] = miss;
					const whole = miss === -128 ? plain.big[axis][bigAt[axis]++] : miss;
					step[j + axis] = told + whole;
					now[j + axis] = whole > 3 ? 3 : whole < -3 ? -3 : whole;
					earlier = Math.max(earlier, Math.abs(whole));
				}
			}
		}
		for (let i = 0; i < countBefore; i++) { const j = 3 * listBefore[i]; before[j] = before[j + 1] = before[j + 2] = 0; }
		for (let i = 0; i < count; i++) { const x = list[i], j = 3 * x; step[j] = step[j + 1] = step[j + 2] = 0; moves[x] = 0; }
		[before, now, listBefore, list, countBefore] = [now, before, list, listBefore, count];
	}
	return at[0];
}

/**
 * A small recording's frames, read as they are asked for: `pair(k)` puts frame k in `a` and the one after it in `b` (nv x 3 lattice
 * numbers each; the last frame twice at the end). The film is never unpacked whole (a long one is 280 MB that way): which
 * points move and their misses are laid out plain, once, from the coded ones; every `every`-th frame is kept with its place in
 * them, and a frame is reached from the nearest of those, or from the frame before it, which is what playing asks for.
 * `part(name)` gives a section's bytes (an ArrayBuffer of its own); `hd` has the mesh read already (`unpackMesh`).
 * @param {{ nv: number, nframes: number, moves: number, faces: Uint16Array | Uint32Array, rest: Float32Array }} hd
 * @param {(name: string) => ArrayBuffer} part
 * @param {number} [every]
 */
export function frameReader(hd, part, every = 16) {
	const nv = hd.nv, n = hd.nframes, per = nv * 3, row = Math.ceil(nv / 8);
	const { order, from, weight } = walk(hd.faces, nv, hd.rest), big = [0, 1, 2].map(k => new Int32Array(part('big' + k)));
	const bits = new Uint8Array(n * row), small = [0, 1, 2].map(() => new Int8Array(hd.moves));
	codeFrames(rangeReader(new Uint8Array(part('coded'))), { nv, order, from, weight }, n, { bits, small, big }, null);
	const step = new Int32Array(per), moved = new Uint32Array(nv);
	/** A frame (the one before the first is nothing, at -1) and where the plain misses stand after it. @typedef {{ k: number, frame: Uint16Array, at: number[], bigAt: number[] }} Place */
	const copy = (/** @type {Place} */ to, /** @type {Place} */ of) => {
		to.k = of.k; to.frame.set(of.frame);
		for (let axis = 0; axis < 3; axis++) { to.at[axis] = of.at[axis]; to.bigAt[axis] = of.bigAt[axis]; }
	};
	const place = () => ({ k: -1, frame: new Uint16Array(per), at: [0, 0, 0], bigAt: [0, 0, 0] });
	/** The next frame, in place. */
	const advance = (/** @type {Place} */ p) => {
		const line = (p.k + 1) * row, frame = p.frame;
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
	for (let k = 0; k < n; k++) {
		advance(a);
		if (k % every === 0) { const mark = place(); copy(mark, a); marks.push(mark); }
	}
	copy(a, marks[0]);
	copy(b, a);
	if (n > 1) advance(b);
	return {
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
}
