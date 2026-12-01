import { describe, expect, it } from 'vitest';
import { foretold, frameReader, walk } from '../../../static/weave/unpack.js';

/**
 * A small recording's frames ('JHB2'), written here as scripts/weave/repack.mjs writes them and read
 * with the player's reader (static/weave/unpack.js).
 */
function written(faces: Uint16Array, nv: number, rest: Float32Array | null, frames: number[][]) {
	const per = nv * 3, row = Math.ceil(nv / 8), { order, from, weight } = walk(faces, nv, rest);
	const bits = new Uint8Array((frames.length - 1) * row), small: number[][] = [[], [], []], big: number[][] = [[], [], []];
	for (let j = 1; j < frames.length; j++) {
		const step = Int32Array.from(frames[j], (value, k) => value - frames[j - 1][k]);
		for (let i = 0; i < nv; i++) {
			const x = order[i];
			if (!step[3 * x] && !step[3 * x + 1] && !step[3 * x + 2]) continue;
			bits[(j - 1) * row + (i >> 3)] |= 1 << (i & 7);
			for (let axis = 0; axis < 3; axis++) {
				const miss = step[3 * x + axis] - foretold(step, from, weight, x, axis);
				if (miss > -128 && miss < 128) small[axis].push(miss);
				else { small[axis].push(-128); big[axis].push(miss); }
			}
		}
	}
	const parts: Record<string, ArrayBuffer> = { first: Uint16Array.from(frames[0]).buffer, bits: bits.buffer };
	for (let k = 0; k < 3; k++) { parts['small' + k] = Int8Array.from(small[k]).buffer; parts['big' + k] = Int16Array.from(big[k]).buffer; }
	return { hd: { nv, nframes: frames.length, faces, rest }, part: (name: string) => parts[name], per, sent: small.reduce((sum, list) => sum + list.length, 0) };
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
function read(hd: Parameters<typeof frameReader>[0], part: (name: string) => ArrayBuffer): number[] {
	const reader = frameReader(hd, part, 4), all: number[] = [];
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
		for (let x = 0; x < nv; x++) for (let k = 0; k < 3; k++) if (from[3 * x + k] >= 0) expect(place.get(from[3 * x + k])!).toBeLessThan(place.get(x)!);
		// Two points start the strip and three the lone triangle; every other is told across a whole triangle.
		expect([...Array(nv).keys()].filter(x => from[3 * x + 2] < 0)).toHaveLength(6);
	});

	it('reads back the frames that were written: still points, a frame where nothing moves, a long jump', () => {
		const { faces, nv, rest } = strip(), roll = dice(7), per = nv * 3;
		const frames = [Array.from({ length: per }, () => 20000 + Math.floor(roll() * 20000))];
		for (let j = 1; j < 40; j++) frames.push(frames[j - 1].map((value, k) => {
			const x = Math.floor(k / 3);
			if (j % 5 === 0 || (x + j) % 4 === 0) return value;                      // a frame where nothing moves; points that stay
			if (j === 17 && x === 9) return value + (k % 3 ? -9000 : 9000);            // a jump too long for one byte
			return value + Math.floor(roll() * 9) - 4 + (k % 3 === 0 ? j % 7 : 0);
		}));
		const { hd, part } = written(faces, nv, rest, frames);
		expect(read(hd, part)).toEqual(frames.flat());
	});

	it('gives any frame and the one after it, whatever was asked for before', () => {
		const { faces, nv, rest } = strip(), roll = dice(11), per = nv * 3;
		const frames = [Array.from({ length: per }, () => 100 + Math.floor(roll() * 60000))];
		for (let j = 1; j < 50; j++) frames.push(frames[j - 1].map((value, k) => ((Math.floor(k / 3) * 5 + j) % 3 ? (value + Math.floor(roll() * 400) - 200 + 65536) % 65536 : value)));
		const { hd, part } = written(faces, nv, rest, frames), reader = frameReader(hd, part, 8);
		// Played, stepped back, dragged far, the last frame (its own neighbour), and the first again.
		for (const k of [0, 1, 2, 3, 2, 40, 41, 17, 16, 49, 48, 49, 0, 33, 9, 8, 7, 49, 0]) {
			reader.pair(k);
			expect([...reader.a]).toEqual(frames[k]);
			expect([...reader.b]).toEqual(frames[Math.min(49, k + 1)]);
		}
	});

	it('tells a strip that bends as one from its first three points', () => {
		// Every point moved by the same plane's step over its flat place: the points told across a triangle miss by a rounding at most.
		const { faces, nv, rest } = strip(), per = nv * 3, first = Array.from({ length: per }, () => 30000);
		const next = first.map((value, k) => { const x = Math.floor(k / 3); return x < 21 ? value + Math.round(40 + 300 * rest[2 * x] - 200 * rest[2 * x + 1]) : value; });
		const { hd, part } = written(faces, nv, rest, [first, next]);
		const misses = [0, 1, 2].flatMap(k => [...new Int8Array(part('small' + k))]);
		expect(misses.filter(miss => Math.abs(miss) > 1).length).toBeLessThanOrEqual(9);       // the first three points, on three axes
		expect(read(hd, part)).toEqual([...first, ...next]);
	});

	it('walks a mesh without a flat sheet by carrying each triangle over', () => {
		const { faces, nv } = strip(), { weight, from } = walk(faces, nv, null);
		for (let x = 0; x < nv; x++) if (from[3 * x + 2] >= 0) expect([weight[3 * x], weight[3 * x + 1], weight[3 * x + 2]]).toEqual([1, 1, -1]);
	});
});
