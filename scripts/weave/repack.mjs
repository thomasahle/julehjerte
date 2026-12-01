// node scripts/weave/repack.mjs IN.jhb OUT.jhb [--every K | --under BYTES] [--xy STEP] [--z STEP] [--report]
//
// A recording (pack.py's 'JHB1') written small ('JHB2', read by static/weave/unpack.js, which says how): the same film on a coarser
// lattice (a step in plan, a finer one in height, where the layers of paper lie close), only the points that move told, each
// one's step told against its neighbours', all of it through a range coder that knows what the reader knows by then, and the
// mesh on whole steps. --every K keeps every K-th frame (the player draws between frames by a straight line); --under BYTES
// takes the smallest K of 1 2 3 4 6 8 whose file is under that. The file is read back with the player's own code and compared
// with what was meant before it is written. --report writes nothing and prints a line of sizes for every K.
import fs from 'node:fs';
import zlib from 'node:zlib';
import { codeFrames, frameReader, lastFrameCheck, unpackMesh, walk } from '../../static/weave/unpack.js';
import { rangeWriter } from './rangeWriter.mjs';

const args = process.argv.slice(2), opt = (name, fallback) => { const i = args.indexOf(name); if (i < 0) return fallback; const [, v] = args.splice(i, 2); return v; };
const flag = name => { const i = args.indexOf(name); if (i < 0) return false; args.splice(i, 1); return true; };
// 0.0064 of the scene's unit is 0.43 px of a heart drawn 400 px wide (the square's side is 3 units); 0.0016 is an eighth of the gap between two layers.
const XY = Number(opt('--xy', .0064)), Z = Number(opt('--z', .0016)), EVERY = opt('--every'), UNDER = opt('--under'), REPORT = flag('--report');
const [input, output] = args, STEPS = [1, 2, 3, 4, 6, 8];
/** A stored number moves only when the film's is this many steps off, so that paper lying still stays still. */
const BAND = 2;
/** The steps the flat sheet's places, the cuts' offsets and the places along a cut are written in (the scene's units; a share of the cut). */
const MESH = { rest: .0002, kd: .0001, kf: 1 / 8192 };

/** The mesh's sections written small (static/weave/unpack.js, `unpackMesh`, reads them): what goes in the file. */
function meshSections({ hd, sections }) {
	for (const name of ['faces', 'piece', 'sign', 'rest', 'kc', 'kd', 'kf']) if (!sections[name]) throw new Error(`the recording has no ${name}`);
	if (!hd.film) throw new Error('the recording has no film settings');
	const own = name => new Uint8Array(sections[name]).buffer;
	const faces = hd.idx === 2 ? new Uint16Array(own('faces')) : new Uint32Array(own('faces')), nf = faces.length / 3, triangles = [];
	// Each triangle from its lowest corner on, the same way round; the triangles by that corner.
	for (let t = 0; t < nf; t++) { const v = [faces[3 * t], faces[3 * t + 1], faces[3 * t + 2]], k = v.indexOf(Math.min(...v)); triangles.push([v[k], v[(k + 1) % 3], v[(k + 2) % 3]]); }
	triangles.sort((p, q) => p[0] - q[0] || p[1] - q[1] || p[2] - q[2]);
	const told = hd.nv > 65535 ? new Uint32Array(3 * nf) : new Uint16Array(3 * nf);
	triangles.forEach((v, t) => { told[t] = v[0] - (t ? triangles[t - 1][0] : 0); told[nf + t] = v[1] - v[0]; told[2 * nf + t] = v[2] - v[0]; });
	const steps = (name, size) => { const from = new Float32Array(own(name)), to = new Int16Array(from.length);
		from.forEach((v, i) => { const w = Math.round(v / size); if (w < -32768 || w > 32767) throw new Error(`${name} does not fit its steps`); to[i] = w; });
		return Buffer.from(to.buffer); };
	return { faces: Buffer.from(told.buffer), piece: sections.piece, sign: sections.sign, rest: steps('rest', MESH.rest), kc: sections.kc, kd: steps('kd', MESH.kd), kf: steps('kf', MESH.kf) };
}

/** A 'JHB1' recording: its header, its sections' bytes, its frames as scene positions. */
function read(file) {
	const buf = fs.readFileSync(file), magic = buf.toString('latin1', 0, 4);
	if (magic !== 'JHB1') throw new Error(`${file}: ${magic}, not a JHB1 recording`);
	const hl = buf.readUInt32LE(4), hd = JSON.parse(buf.toString('utf8', 8, 8 + hl)), base = 8 + hl;
	const part = name => { const [at, length] = hd.sections[name]; return buf.subarray(base + at, base + at + length); };
	const raw = zlib.inflateSync(part('frames')), per = hd.nv * 3, n = hd.nframes * per, lattice = new Uint16Array(n);
	for (let i = 0; i < per; i++) lattice[i] = raw[i] | raw[n + i] << 8;
	for (let i = per; i < n; i++) lattice[i] = lattice[i - per] + (raw[i] | raw[n + i] << 8);
	const sections = Object.fromEntries(Object.keys(hd.sections).filter(name => name !== 'frames').map(name => [name, Buffer.from(part(name))]));
	return { hd, sections, lattice, bytes: buf.length };
}

/** The film with every `every`-th frame: m frames over the same span, each read off the recording at its own time. */
function frames({ hd, lattice }, every) {
	const per = hd.nv * 3, last = hd.nframes - 1, m = every === 1 ? hd.nframes : Math.ceil(last / every) + 1, P = new Float64Array(m * per);
	for (let j = 0; j < m; j++) {
		const t = m === 1 ? 0 : j * last / (m - 1), i0 = Math.min(last, Math.floor(t)), i1 = Math.min(last, i0 + 1), u = t - i0, a = i0 * per, b = i1 * per;
		for (let k = 0; k < per; k++) P[j * per + k] = hd.min[k % 3] + hd.q * (lattice[a + k] + (lattice[b + k] - lattice[a + k]) * u);
	}
	return { P, m };
}

/** The small recording of `film` with every `every`-th frame: its bytes, and how far its points are from the film's. */
function pack(film, every) {
	const { hd, sections } = film, nv = hd.nv, per = nv * 3, { P, m } = frames(film, every), q = [XY, XY, Z];
	const min = [Infinity, Infinity, Infinity];
	for (let i = 0; i < P.length; i++) if (P[i] < min[i % 3]) min[i % 3] = P[i];
	for (let k = 0; k < 3; k++) min[k] -= q[k];
	const Q = new Int32Array(m * per);
	let off = [0, 0, 0];
	for (let j = 0; j < m; j++)
		for (let k = 0; k < per; k++) {
			const i = j * per + k, exact = Math.round((P[i] - min[k % 3]) / q[k % 3]);
			Q[i] = j && Math.abs(exact - Q[i - per]) < BAND ? Q[i - per] : exact;
			if (Q[i] < 0 || Q[i] > 65535) throw new Error('a position off the lattice');
			off[k % 3] = Math.max(off[k % 3], Math.abs(min[k % 3] + q[k % 3] * Q[i] - P[i]));
		}
	// The mesh as the reader will have it (the triangles in their written order, the flat sheet on its steps): the walk is over that one.
	const packed = meshSections(film), mesh = { nv, nf: hd.nf, mesh: MESH };
	unpackMesh(mesh, name => new Uint8Array(packed[name]).buffer);
	// The frames, through the range coder: the one routine the reader runs too (static/weave/unpack.js). The first frame's steps are from nothing.
	const walked = { nv, ...walk(mesh.faces, nv, mesh.rest) }, step = new Int32Array(per), writer = rangeWriter(), big = [[], [], []];
	const truth = j => { const b = j * per, a = b - per; for (let k = 0; k < per; k++) step[k] = Q[b + k] - (j ? Q[a + k] : 0); return step; };
	const coding = codeFrames(writer, walked, m, { bits: new Uint8Array(m * Math.ceil(nv / 8)), small: [[], [], []], big }, truth);
	let turn = coding.next();
	while (!turn.done) turn = coding.next();
	const moving = turn.value, coded = writer.bytes();
	const body = [], at = {};
	let length = 0;
	const add = (name, bytes) => { const pad = (4 - length % 4) % 4; if (pad) { body.push(Buffer.alloc(pad)); length += pad; } at[name] = [length, bytes.length]; body.push(bytes); length += bytes.length; };
	for (const [name, bytes] of Object.entries(packed)) add(name, bytes);
	add('coded', Buffer.from(coded.buffer));
	for (let k = 0; k < 3; k++) add('big' + k, Buffer.from(Int32Array.from(big[k]).buffer));
	const span = hd.span ?? (hd.nframes - 1) / hd.fps;
	const head = { ...hd, nframes: m, fps: m > 1 ? (m - 1) / span : hd.fps, span, q, min, mesh: MESH, moves: moving, check: lastFrameCheck(Q.subarray((m - 1) * per)), sections: at };
	delete head.idx;
	let json = Buffer.from(JSON.stringify(head));
	json = Buffer.concat([json, Buffer.alloc((4 - json.length % 4) % 4, ' ')]);
	const size = Buffer.alloc(4);
	size.writeUInt32LE(json.length);
	const file = Buffer.concat([Buffer.from('JHB2', 'latin1'), size, zlib.deflateSync(Buffer.concat([json, ...body]), { level: 9 })]);
	return { file, Q, m, off, moving, head, between: every > 1 ? between(film, Q, m, min, q) : null };
}

/** How far the film drawn between the kept frames (a straight line from one to the next, as the player draws) is from the
 * recording's own frames there, in the scene's units: the farthest point, and the distance 999 of 1000 points are within. */
function between({ hd, lattice }, Q, m, min, q) {
	const per = hd.nv * 3, last = hd.nframes - 1, counts = new Uint32Array(4096), cell = .0008;
	let worst = 0, total = 0;
	for (let i = 0; i <= last; i++) {
		const t = i * (m - 1) / last, j0 = Math.min(m - 1, Math.floor(t)), j1 = Math.min(m - 1, j0 + 1), u = t - j0, a = j0 * per, b = j1 * per, at = i * per;
		for (let x = 0; x < per; x += 3) {
			let d2 = 0;
			for (let k = 0; k < 3; k++) { const d = min[k] + q[k] * (Q[a + x + k] + (Q[b + x + k] - Q[a + x + k]) * u) - (hd.min[k] + hd.q * lattice[at + x + k]); d2 += d * d; }
			const d = Math.sqrt(d2);
			if (d > worst) worst = d;
			counts[Math.min(4095, Math.floor(d / cell))]++;
			total++;
		}
	}
	let seen = 0, k = 0;
	while (k < 4095 && seen + counts[k] < total * .999) seen += counts[k++];
	return { worst, most: (k + 1) * cell };
}

/** The file read back as the player reads it: an error unless its frames are the ones meant. */
async function check({ file, Q, m }) {
	const hl = file.readUInt32LE(4), whole = zlib.inflateSync(file.subarray(8)), hd = JSON.parse(whole.toString('utf8', 0, hl));
	const part = name => { const [at, length] = hd.sections[name]; return new Uint8Array(whole.subarray(hl + at, hl + at + length)).buffer; };
	unpackMesh(hd, part);
	if (hd.nframes !== m) throw new Error('read back with another number of frames');
	const back = await frameReader(hd, part), per = hd.nv * 3;
	const same = k => { back.pair(k); const next = Math.min(m - 1, k + 1); for (let i = 0; i < per; i++) if (back.a[i] !== Q[k * per + i] || back.b[i] !== Q[next * per + i]) throw new Error(`read back wrong at frame ${k}`); };
	// As the film plays, frame after frame; then as a visitor drags the film's slider, here and there.
	for (let k = 0; k < m; k++) same(k);
	for (let i = 0, k = 7; i < 200; i++, k = (k * 7919 + 13) % m) same(k);
}

const film = read(input), SQ = film.hd.film?.SQ ?? 3, ZI = film.hd.film?.ZI ?? .012, px = 400 / (2 * SQ);
const told = made => `${made.m} frames, ${made.file.length} bytes; at most ${(Math.hypot(made.off[0], made.off[1]) * px).toFixed(2)} px off in plan (of a 400 px heart), ${(made.off[2] / ZI).toFixed(2)} of the layer gap in height`
	+ (made.between ? `; between kept frames 999 of 1000 points within ${(made.between.most * px).toFixed(1)} px, the farthest ${(made.between.worst * px).toFixed(0)} px` : '');
if (REPORT) {
	const all = []; for (const every of STEPS) { const made = pack(film, every); await check(made); all.push(made); }
	console.log(JSON.stringify({ file: input.split('/').pop(), bytes: film.bytes, nv: film.hd.nv, nframes: film.hd.nframes, fps: film.hd.fps, rest: !!(film.sections.rest && film.hd.film),
		sizes: Object.fromEntries(STEPS.map((every, k) => [every, all[k].file.length])), between: Object.fromEntries(STEPS.map((every, k) => [every, all[k].between && [Number((all[k].between.most * px).toFixed(2)), Number((all[k].between.worst * px).toFixed(1))]])) }));
} else {
	let made;
	for (const every of EVERY ? [Number(EVERY)] : UNDER ? STEPS : [1]) {
		made = pack(film, every);
		if (!UNDER || made.file.length < Number(UNDER)) break;
	}
	await check(made);
	fs.writeFileSync(output, made.file);
	console.log(`${output}: ${film.hd.nframes} frames, ${film.bytes} bytes -> ${told(made)}`);
}
