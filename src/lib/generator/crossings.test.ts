import { describe, expect, it } from 'vitest';
import { readingsApart, tracedApart } from './crossings';
import { ringContacts } from './contours';
import { area, type Ring } from './geometry';

const total = (rings: Ring[], x: number, y: number) => rings.reduce((n, ring) => {
	ring.forEach((a, i) => {
		const b = ring[(i + 1) % ring.length];
		if (a[1] > y !== b[1] > y && x < a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0])) n ^= 1;
	});
	return n;
}, 0);
const a: Ring = [[0, 0], [2, 0], [2, 2], [0, 2]], b: Ring = [[1, 1], [3, 1], [3, 3], [1, 3]];

describe('outlines traced apart where they meet', () => {
	it('keeps the picture of two squares that cross, whichever way each point is read', () => {
		for (const joined of [[true, true], [true, false], [false, true], [false, false]]) {
			const { rings, contacts, crowded } = tracedApart([a, b], .001, joined);
			expect(contacts).toHaveLength(2);
			expect(crowded).toBe(false);
			expect(ringContacts(rings)).toEqual([]);
			for (const [x, y, colour] of [[.5, .5, 1], [1.5, 1.5, 0], [2.5, 2.5, 1], [2.5, .5, 0], [1.99, .98, 1], [2.01, 1.02, 1], [2.02, .99, 0], [1.98, 1.01, 0]] as const)
				expect(total(rings, x, y), `${joined}: ${x},${y}`).toBe(colour);
		}
	});
	it('holds the filled parts together where asked, and parts them otherwise', () => {
		// One piece round a hole, or two pieces.
		const count = (joined: boolean[]) => tracedApart([a, b], .001, joined).rings.map(ring => Math.round(Math.abs(area(ring)))).sort();
		expect(count([true, true])).toEqual([1, 7]);
		expect(count([false, false])).toEqual([3, 3]);
		// By no more than a hair at the point itself.
		expect(total(tracedApart([a, b], .001, [true, true]).rings, 2, 1)).toBe(1);
		expect(total(tracedApart([a, b], .001, [false, false]).rings, 2, 1)).toBe(0);
	});
	it('traces one ring that touches itself at a corner', () => {
		const ring: Ring = [[0, 0], [1, 0], [1, 1], [2, 1], [2, 2], [1, 2], [1, 1], [0, 1]];
		expect(tracedApart([ring], .001, [true]).rings).toHaveLength(1);
		expect(tracedApart([ring], .001, [false]).rings).toHaveLength(2);
	});
	it('offers every point joined, then each in turn parted, and nothing where three outlines pass a point', () => {
		expect(readingsApart([a, b], .001)).toHaveLength(3);
		expect(readingsApart([a, [[5, 5], [6, 5], [6, 6], [5, 6]]], .001)).toEqual([]);
		const blade = (turn: number): Ring => [[0, 0], ...[turn, turn + 1].map((t): [number, number] => [Math.cos(t), Math.sin(t)])];
		expect(tracedApart([blade(0), blade(2), blade(4)], .001).crowded).toBe(true);
		expect(readingsApart([blade(0), blade(2), blade(4)], .001)).toEqual([]);
	});
});
