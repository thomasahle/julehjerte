import { describe, expect, it } from 'vitest';
import { FIT, codeFrames, frameReader, lastFrameCheck, rangeReader, unpackMesh, walk } from '../../../static/weave/unpack.js';
import { rangeWriter } from '../../../scripts/weave/rangeWriter.mjs';

/**
 * A small recording's frames ('JHB2'), written here as scripts/weave/repack.mjs writes them and read
 * with the player's reader (static/weave/unpack.js).
 */
function written(faces: Uint16Array, nv: number, rest: Float32Array, frames: number[][]) {
	const per = nv * 3, mesh = { nv, ...walk(faces, nv, rest) }, writer = rangeWriter(), big: number[][] = [[], [], []], step = new Int32Array(per);
	const truth = (k: number) => { for (let i = 0; i < per; i++) step[i] = frames[k][i] - (k ? frames[k - 1][i] : 0); return step; };
	const small: number[][] = [[], [], []];
	const coding = codeFrames(writer, mesh, frames.length, { bits: new Uint8Array(frames.length * Math.ceil(nv / 8)), small, big }, truth);
	let turn = coding.next();
	while (!turn.done) turn = coding.next();
	const moves = turn.value;
	const coded = writer.bytes(), parts: Record<string, ArrayBuffer> = { coded: coded.buffer as ArrayBuffer };
	for (let k = 0; k < 3; k++) parts['big' + k] = Int32Array.from(big[k]).buffer;
	return { hd: { nv, nframes: frames.length, moves, check: lastFrameCheck(frames[frames.length - 1]), faces, rest }, part: (name: string) => parts[name], small, big, bytes: coded.length };
}

// A strip of paper two squares wide and six long, each square two triangles, and a triangle of its own beside it.
function strip() {
	const at = (i: number, j: number) => i * 3 + j, faces: number[] = [], rest: number[] = [];
	for (let i = 0; i < 7; i++) for (let j = 0; j < 3; j++) rest.push(i * .1, j * .1 + (i % 2 ? .013 : 0));
	for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) faces.push(at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1));
	rest.push(2, 2, 2.1, 2, 2, 2.1);
	faces.push(21, 22, 23);
	return { faces: Uint16Array.from(faces), nv: 24, rest: Float32Array.from(rest) };
}

/** Every frame of a written recording, read in order. */
async function read(hd: Parameters<typeof frameReader>[0], part: (name: string) => ArrayBuffer): Promise<number[]> {
	const reader = await frameReader(hd, part, 4), all: number[] = [];
	for (let k = 0; k < hd.nframes; k++) { reader.pair(k); all.push(...reader.a); }
	return all;
}

/** The same whole numbers every run. */
function dice(seed: number) {
	return () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
}

describe('a small recording', () => {
	it('walks every point once, each told from points told before it', () => {
		const { faces, nv, rest } = strip(), { order, from } = walk(faces, nv, rest), place = new Map([...order].map((x, i) => [x, i]));
		expect(place.size).toBe(nv);
		for (let x = 0; x < nv; x++) for (let k = 0; k < FIT; k++) if (from[FIT * x + k] >= 0) expect(place.get(from[FIT * x + k])!).toBeLessThan(place.get(x)!);
		// Three points start the strip and three the lone triangle with fewer than three to be told from; every other has three or more.
		expect([...Array(nv).keys()].filter(x => from[FIT * x + 2] < 0)).toHaveLength(6);
		// Far enough into the strip a point is told from more than its triangle, by weights that add up to one.
		const wide = [...Array(nv).keys()].filter(x => from[FIT * x + 3] >= 0), { weight } = walk(faces, nv, rest);
		expect(wide.length).toBeGreaterThan(10);
		for (const x of wide) expect([...weight.subarray(FIT * x, FIT * x + FIT)].reduce((sum, w) => sum + w, 0)).toBeCloseTo(1, 4);
	});

	it('reads back the frames that were written: still points, a frame where nothing moves, a long jump', async () => {
		const { faces, nv, rest } = strip(), roll = dice(7), per = nv * 3;
		const frames = [Array.from({ length: per }, () => 20000 + Math.floor(roll() * 20000))];
		for (let j = 1; j < 40; j++) frames.push(frames[j - 1].map((value, k) => {
			const x = Math.floor(k / 3);
			if (j % 5 === 0 || (x + j) % 4 === 0) return value;                      // a frame where nothing moves; points that stay
			if (j === 17 && x === 9) return value + (k % 3 ? -9000 : 9000);            // a jump too long for a small number
			return value + Math.floor(roll() * 9) - 4 + (k % 3 === 0 ? j % 7 : 0);
		}));
		const { hd, part, big } = written(faces, nv, rest, frames);
		expect(big.flat().length).toBeGreaterThan(3);
		expect(await read(hd, part)).toEqual(frames.flat());
	});

	it('gives any frame and the one after it, whatever was asked for before', async () => {
		const { faces, nv, rest } = strip(), roll = dice(11), per = nv * 3;
		const frames = [Array.from({ length: per }, () => 100 + Math.floor(roll() * 60000))];
		for (let j = 1; j < 50; j++) frames.push(frames[j - 1].map((value, k) => ((Math.floor(k / 3) * 5 + j) % 3 ? (value + Math.floor(roll() * 400) - 200 + 65536) % 65536 : value)));
		const { hd, part } = written(faces, nv, rest, frames), reader = await frameReader(hd, part, 8);
		// Played, stepped back, dragged far, the last frame (its own neighbour), and the first again.
		for (const k of [0, 1, 2, 3, 2, 40, 41, 17, 16, 49, 48, 49, 0, 33, 9, 8, 7, 49, 0]) {
			reader.pair(k);
			expect([...reader.a]).toEqual(frames[k]);
			expect([...reader.b]).toEqual(frames[Math.min(49, k + 1)]);
		}
	});

	it('tells flat paper, and paper that bends as one, from its first points', async () => {
		// The first frame is the strip lying flat, the second every point moved by one plane's step over its flat place:
		// the points told across a triangle miss by a rounding at most, in both.
		const { faces, nv, rest } = strip(), first: number[] = [];
		for (let x = 0; x < nv; x++) first.push(Math.round(30000 + 900 * rest[2 * x]), Math.round(20000 + 900 * rest[2 * x + 1]), 500);
		const next = first.map((value, k) => { const x = Math.floor(k / 3); return x < 21 ? value + Math.round(40 + 300 * rest[2 * x] - 200 * rest[2 * x + 1]) : value; });
		const { hd, part, small } = written(faces, nv, rest, [first, next]);
		const starts = 6 * 3;           // the points not told across a triangle, on three axes
		expect(small.flat().filter(miss => Math.abs(miss) > 1).length).toBeLessThanOrEqual(2 * starts);
		expect(await read(hd, part)).toEqual([...first, ...next]);
	});

	it('refuses a recording that does not end as it was written', async () => {
		const { faces, nv, rest } = strip(), per = nv * 3, frames = [Array.from({ length: per }, (_, k) => 500 + k), Array.from({ length: per }, (_, k) => 507 + 2 * k)];
		const { hd, part } = written(faces, nv, rest, frames);
		await expect(frameReader({ ...hd, check: hd.check + 1 }, part)).rejects.toThrow(/not read as it was written/);
		// A flat sheet moved a hair: other weights, another film.
		const moved = Float32Array.from(rest, (v, i) => (i === 20 ? v + .03 : v));
		await expect(frameReader({ ...hd, rest: moved }, part)).rejects.toThrow(/not read as it was written/);
	});

	it('lays a recording out a little at a time, giving the page its turn', async () => {
		const { faces, nv, rest } = strip(), roll = dice(5), per = nv * 3, frames = [Array.from({ length: per }, () => 1000 + Math.floor(roll() * 5000))];
		for (let j = 1; j < 400; j++) frames.push(frames[j - 1].map(value => value + Math.floor(roll() * 5) - 2));
		const { hd, part } = written(faces, nv, rest, frames);
		let turns = 0;
		const timer = setInterval(() => turns++, 0), reader = await frameReader(hd, part, 16, 0);
		clearInterval(timer);
		expect(turns).toBeGreaterThan(3);
		reader.pair(399);
		expect([...reader.a]).toEqual(frames[399]);
	});

	it('writes what it has learnt to expect in little room', async () => {
		// A hundred frames in which one end of the strip creeps by a step: far under a byte a moving point.
		const { faces, nv, rest } = strip(), per = nv * 3, frames = [Array.from({ length: per }, (_, k) => 1000 + 13 * Math.floor(k / 3))];
		for (let j = 1; j < 100; j++) frames.push(frames[j - 1].map((value, k) => (Math.floor(k / 3) < 9 && k % 3 === 0 ? value + 1 : value)));
		const { hd, part, bytes } = written(faces, nv, rest, frames);
		expect(await read(hd, part)).toEqual(frames.flat());
		expect(bytes).toBeLessThan(400);
	});

	it('reads the range coder\'s bits back, likely and unlikely ones and plain numbers', () => {
		const writer = rangeWriter(), roll = dice(3), odds = new Uint16Array(4).fill(1024), sent: number[] = [];
		for (let i = 0; i < 5000; i++) { const bit = roll() < (i % 4 === 0 ? .5 : .03) ? 1 : 0; sent.push(bit); writer.bit(odds, i % 4, bit); if (i % 97 === 0) { const value = Math.floor(roll() * 128); sent.push(value); writer.direct(7, value); } }
		const reader = rangeReader(writer.bytes()), back = new Uint16Array(4).fill(1024), got: number[] = [];
		for (let i = 0; i < 5000; i++) { got.push(reader.bit(back, i % 4, 0)); if (i % 97 === 0) got.push(reader.direct(7, 0)); }
		expect(got).toEqual(sent);
	});

	it('unpacks the mesh: triangles from their differences, the flat sheet from its steps', () => {
		const nf = 3, told = Uint16Array.from([2, 0, 5, 1, 4, 2, 3, 1, 9]);        // first corners 2 2 7; then each one's second and third from its first
		const hd: Parameters<typeof unpackMesh>[0] = { nv: 20, nf, mesh: { rest: .5, kd: .25, kf: .125 } };
		const parts: Record<string, ArrayBuffer> = { faces: told.buffer, piece: new Uint8Array(20).buffer, sign: new Int8Array(20).buffer, kc: new Int8Array(20).buffer,
			rest: Int16Array.from([2, -3]).buffer, kd: Int16Array.from([4]).buffer, kf: Int16Array.from([8]).buffer };
		unpackMesh(hd, name => parts[name]);
		expect([...hd.faces]).toEqual([2, 3, 5, 2, 6, 3, 7, 9, 16]);
		expect([[...hd.rest], [...hd.kd], [...hd.kf]]).toEqual([[1, -1.5], [1], [1]]);
	});
});
