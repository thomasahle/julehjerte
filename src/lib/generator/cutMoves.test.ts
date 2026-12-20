import { describe, expect, it } from 'vitest';
import { bendShared, followArc, redrawShared, sharedCuts, sharedPieces, slideNearest, slideSwitch, slideToCorner, straightenShared, switchesOf, withoutCut, withoutPair } from './cutMoves';
import type { Edge, Point } from './geometry';

// A square ring cut by one shared cut from its top side to its bottom side: on
// each side A's outline gives way to B's at the cut, a switch at each end.
const outline = (from: Point, to: Point, family: 'A' | 'B'): Edge => ({ from, to, family, kind: 'outline' });
const edges: Edge[] = [
	outline([0, 0], [5, 0], 'A'), outline([5, 0], [10, 0], 'B'),
	outline([10, 0], [10, 10], 'B'),
	outline([10, 10], [5, 10], 'B'), outline([5, 10], [0, 10], 'A'),
	outline([0, 10], [0, 0], 'A'),
	{ from: [5, 0], to: [5, 10], family: 'AB', kind: 'shared' }
];
const at = (es: Edge[], family: string) => es.filter(e => e.family === family).reduce((s, e) => s + Math.hypot(e.to[0] - e.from[0], e.to[1] - e.from[1]), 0);

describe('moves of a construction\'s cuts', () => {
	it('finds the switches, where an outline of each paper meets a shared cut', () => {
		expect(switchesOf(edges).map(p => p.join(',')).sort()).toEqual(['5,0', '5,10']);
		expect(sharedPieces(edges)).toEqual([[[5, 0], [5, 10]]]);
	});

	it('slides a switch along its outline, the outline it passes changing paper', () => {
		const slid = slideSwitch(edges, [5, 0], 2)!;
		// Towards its A edge: two units of A outline become B, and the shared cut leaves from (3, 0).
		expect(at(slid, 'A')).toBeCloseTo(at(edges, 'A') - 2);
		expect(at(slid, 'B')).toBeCloseTo(at(edges, 'B') + 2);
		expect(switchesOf(slid).map(p => p.join(',')).sort()).toEqual(['3,0', '5,10']);
		// On past the ring's corner, where A's outline runs on alone: (0, 0) to (0, 1).
		expect(switchesOf(slideSwitch(edges, [5, 0], 6)!).map(p => p.join(',')).sort()).toEqual(['0,1', '5,10']);
		// Not past the other switch, nor off a point that is none.
		expect(slideSwitch(edges, [5, 0], 30)).toBeUndefined();
		expect(slideSwitch(edges, [0, 0], 1)).toBeUndefined();
	});

	it('puts a switch slid exactly onto a point of its outline on that point', () => {
		// Onto the ring's corner, and back onto the point an earlier slide left: a switch there each time (an edge of
		// no length made at the point left it none, and the next slide of that end had nothing to move).
		const corner = slideSwitch(edges, [5, 0], 5)!;
		expect(switchesOf(corner).map(p => p.join(',')).sort()).toEqual(['0,0', '5,10']);
		expect(corner.every(e => e.from[0] !== e.to[0] || e.from[1] !== e.to[1])).toBe(true);
		const back = slideSwitch(slideSwitch(edges, [5, 0], 2)!, [3, 0], -2)!;
		expect(switchesOf(back).map(p => p.join(',')).sort()).toEqual(['5,0', '5,10']);
		expect(at(back, 'A')).toBeCloseTo(at(edges, 'A'));
		expect(slideSwitch(back, [5, 0], 2)).toBeDefined();
	});

	it('bends a shared cut across its course at its middle, then moves the bend', () => {
		const bent = bendShared(edges, [5, 0], [5, 10], 1)!;
		expect(sharedPieces(bent).flat().map(p => p.join(','))).toContain('4,5');
		// The bend moved a unit to the left of the piece it starts (towards (5, 10)): two pieces still.
		const moved = bendShared(bent, [4, 5], [5, 10], 1)!, pieces = sharedPieces(moved);
		expect(pieces).toHaveLength(2);
		const bend = pieces.flat().find(p => p[1] > 0 && p[1] < 10)!;
		expect(Math.hypot(bend[0] - 4, bend[1] - 5)).toBeCloseTo(1);
		expect(bend[0]).toBeLessThan(4);
		expect(switchesOf(moved)).toHaveLength(2);
	});

	it('straightens a bend of a shared cut, and nothing else', () => {
		const bent = bendShared(edges, [5, 0], [5, 10], 1)!;
		expect(sharedPieces(straightenShared(bent, [4, 5])!)).toEqual([[[5, 0], [5, 10]]]);
		expect(straightenShared(edges, [5, 0])).toBeUndefined();
	});

	it('lays a shared piece between two points of a circle along the circle, the shorter way round', () => {
		// A chord of the circle about (50, 50) of radius 40, a quarter of it apart.
		const chord: Edge[] = [{ from: [90, 50], to: [50, 90], family: 'AB', kind: 'shared' }];
		const arc = followArc(chord, [90, 50], [50, 90], [50, 50], 40)!;
		expect(arc.length).toBeGreaterThan(10);
		expect(arc[0]!.from).toEqual([90, 50]);
		expect(arc.at(-1)!.to).toEqual([50, 90]);
		for (const e of arc) expect(Math.hypot(e.to[0] - 50, e.to[1] - 50)).toBeCloseTo(40, 9);
		expect(arc.every(e => e.family === 'AB' && e.to[0] >= 50 && e.to[1] >= 50)).toBe(true);
		// Not where an end is off the circle.
		expect(followArc(chord, [90, 50], [50, 90], [50, 50], 30)).toBeUndefined();
	});

	it('slides a switch to the next corner of a paper\'s outline, that paper\'s line then running on into the cut', () => {
		// Towards B along the top side: its corner at (10, 0). B's line, which came down the right side, along the
		// top and back into the cut, now turns into the cut at the corner; A cuts the whole top side.
		const { edges: slid, to } = slideToCorner(edges, [5, 0], 'B')!;
		expect(to).toEqual([10, 0]);
		expect(at(slid, 'A')).toBeCloseTo(at(edges, 'A') + 5);
		expect(at(slid, 'B')).toBeCloseTo(at(edges, 'B') - 5);
		expect(sharedPieces(slid)).toEqual([[[10, 0], [5, 10]]]);
		// Towards A: the corner at (0, 0). Not farther than its reach, nor from a point that is no switch.
		expect(slideToCorner(edges, [5, 0], 'A')!.to).toEqual([0, 0]);
		expect(slideToCorner(edges, [5, 0], 'A', 4)).toBeUndefined();
		expect(slideToCorner(edges, [0, 0], 'A')).toBeUndefined();
		// On a frame's own lines too (a board's circle and grid), and through vertices that are no corners.
		const frame = edges.map((e): Edge => e.family === 'AB' ? e : { ...e, kind: 'frame' });
		const split = [...frame.filter(e => !(e.from[0] === 5 && e.to[0] === 10 && e.from[1] === 0)), { from: [5, 0], to: [8, 0], family: 'B', kind: 'frame' }, { from: [8, 0], to: [10, 0], family: 'B', kind: 'frame' }] as Edge[];
		expect(slideToCorner(split, [5, 0], 'B')!.to).toEqual([10, 0]);
		// None where the outline meets another cut before a corner: a second cut leaving the top side at (8, 0).
		const met: Edge[] = [...edges.filter(e => !(e.family === 'B' && e.from[0] === 5 && e.from[1] === 0)),
			outline([5, 0], [8, 0], 'B'), outline([8, 0], [10, 0], 'B'), { from: [8, 0], to: [8, -3], family: 'AB', kind: 'shared' }];
		expect(slideToCorner(met, [5, 0], 'B')).toBeUndefined();
	});

	it('follows a shared cut through its bends, and draws it anew straight between two points', () => {
		const bent = bendShared(edges, [5, 0], [5, 10], 1)!, [cut] = sharedCuts(bent);
		expect(sharedCuts(bent)).toHaveLength(1);
		expect([cut[0], cut[cut.length - 1]].map(p => p.join(',')).sort()).toEqual(['5,0', '5,10']);
		expect(cut).toHaveLength(3);
		const straight = redrawShared(bent, cut, cut[0], cut[cut.length - 1])!;
		expect(sharedPieces(straight)).toHaveLength(1);
		expect(straight).toHaveLength(edges.length);
		expect(redrawShared(bent, cut, cut[0], cut[0])).toBeUndefined();
	});

	it('takes out a shared cut with both its ends on one outline, the outline between them changing paper', () => {
		// A square ring that a shared cut reaches from the left and one from the right, and a third cut across it from
		// its top side to its bottom side: both papers' lines cross over by that one, and can follow the ring instead.
		const shared = (from: Point, to: Point): Edge => ({ from, to, family: 'AB', kind: 'shared' });
		const ring: Edge[] = [
			outline([0, 0], [5, 0], 'A'), outline([5, 0], [10, 0], 'B'), outline([10, 0], [10, 5], 'B'), outline([10, 5], [10, 10], 'A'),
			outline([10, 10], [5, 10], 'A'), outline([5, 10], [0, 10], 'B'), outline([0, 10], [0, 5], 'B'), outline([0, 5], [0, 0], 'A'),
			shared([5, 0], [5, 10]), shared([-5, 5], [0, 5]), shared([10, 5], [15, 5])
		];
		const across = sharedCuts(ring).find(cut => cut[0]![0] === 5)!, ways = withoutCut(ring, across);
		// Either way round the ring, each as long as the other.
		expect(ways).toHaveLength(2);
		for (const way of ways) {
			expect(sharedCuts(way)).toHaveLength(2);
			// The cut's ends are no switches now: each paper's line runs on there. The other cuts' ends still are.
			expect(switchesOf(way).map(p => p.join(',')).sort()).toEqual(['0,5', '10,5']);
			// Half the ring changed paper, a stretch of each paper's: as much of each as before.
			expect(at(way, 'A')).toBeCloseTo(at(ring, 'A'));
			expect(at(way, 'B')).toBeCloseTo(at(ring, 'B'));
			expect(way.filter((e, i) => e.family !== 'AB' && e.family !== ring[i]!.family)).toHaveLength(4);
		}
		// Not a cut that ends on another outline, or on none.
		expect(withoutCut(ring, sharedCuts(ring).find(cut => cut.some(p => p[0] === -5))!)).toEqual([]);
	});

	it('takes out two shared cuts that join the same two outlines side by side', () => {
		// Two lines and two cuts between them: between the cuts each line is the other paper's.
		const shared = (from: Point, to: Point): Edge => ({ from, to, family: 'AB', kind: 'shared' });
		const lines: Edge[] = [
			outline([0, 0], [10, 0], 'A'), outline([10, 0], [20, 0], 'B'), outline([20, 0], [30, 0], 'A'),
			outline([0, 10], [10, 10], 'B'), outline([10, 10], [20, 10], 'A'), outline([20, 10], [30, 10], 'B'),
			shared([10, 0], [10, 10]), shared([20, 0], [20, 10])
		];
		const [one, other] = sharedCuts(lines), out = withoutPair(lines, one!, other!)!;
		expect(out.filter(e => e.family === 'AB')).toHaveLength(0);
		expect(out.filter(e => e.from[1] === 0).map(e => e.family)).toEqual(['A', 'A', 'A']);
		expect(out.filter(e => e.from[1] === 10).map(e => e.family)).toEqual(['B', 'B', 'B']);
		expect(switchesOf(out)).toHaveLength(0);
		// Not two cuts with another cut's end between theirs.
		const between: Edge[] = [...lines.filter(e => !(e.from[0] === 10 && e.to[0] === 20 && e.from[1] === 0)), outline([10, 0], [15, 0], 'B'), outline([15, 0], [20, 0], 'A'), shared([15, 0], [15, -5])];
		const [a, b] = sharedCuts(between).filter(cut => cut.every(p => p[1] >= 0));
		expect(withoutPair(between, a!, b!)).toBeUndefined();
	});

	it('slides a switch on a frame\'s own line along that line where asked, and leaves the line a frame\'s', () => {
		// A frame's line that one paper cuts to (4, 0) and the other from there on, and a shared cut from there to (8, 5).
		const frame = (from: Point, to: Point, family: 'A' | 'B'): Edge => ({ from, to, family, kind: 'frame' });
		const line: Edge[] = [frame([0, 0], [4, 0], 'A'), frame([4, 0], [10, 0], 'B'), { from: [4, 0], to: [8, 5], family: 'AB', kind: 'shared' }];
		expect(switchesOf(line)).toEqual([]);
		expect(switchesOf(line, true)).toEqual([[4, 0]]);
		expect(slideSwitch(line, [4, 0], -2)).toBeUndefined();
		// Towards its B edge: two units of B's line become A's, and the cut leaves from (6, 0).
		const slid = slideSwitch(line, [4, 0], -2, true)!;
		expect(at(slid, 'A')).toBeCloseTo(6);
		expect(at(slid, 'B')).toBeCloseTo(4);
		expect(switchesOf(slid, true).map(p => p.join(','))).toEqual(['6,0']);
		expect(slid.filter(e => e.family !== 'AB').every(e => e.kind === 'frame')).toBe(true);
		// Not off the frame's line onto the motif's outline, and not an end where the two meet.
		const on: Edge[] = [frame([0, 0], [4, 0], 'A'), frame([4, 0], [6, 0], 'B'), outline([6, 0], [10, 0], 'B'), { from: [4, 0], to: [8, 5], family: 'AB', kind: 'shared' }];
		expect(slideSwitch(on, [4, 0], -1, true)).toBeDefined();
		expect(slideSwitch(on, [4, 0], -3, true)).toBeUndefined();
		const mixed: Edge[] = [outline([0, 0], [4, 0], 'A'), frame([4, 0], [10, 0], 'B'), { from: [4, 0], to: [8, 5], family: 'AB', kind: 'shared' }];
		expect(slideSwitch(mixed, [4, 0], -2, true)).toBeUndefined();
	});

	it('slides a cut\'s end along a frame\'s own line to the point nearest its other end where asked, and leaves the line a frame\'s', () => {
		// A frame's line that one paper cuts to (4, 0) and the other from there on, and a shared cut from there to (8, 5).
		const frame = (from: Point, to: Point, family: 'A' | 'B'): Edge => ({ from, to, family, kind: 'frame' });
		const line: Edge[] = [frame([0, 0], [4, 0], 'A'), frame([4, 0], [10, 0], 'B'), { from: [4, 0], to: [8, 5], family: 'AB', kind: 'shared' }];
		expect(slideNearest(line, [4, 0], [8, 5])).toBeUndefined();
		const slid = slideNearest(line, [4, 0], [8, 5], Infinity, true)!;
		expect(slid.to[0]).toBeCloseTo(8);
		expect(slid.to[1]).toBeCloseTo(0);
		// Straight across now: A cuts the line as far as the cut's new end.
		expect(at(slid.edges, 'A')).toBeCloseTo(8);
		expect(at(slid.edges, 'B')).toBeCloseTo(2);
		expect(slid.edges.filter(e => e.family !== 'AB').every(e => e.kind === 'frame')).toBe(true);
		// Not an end where the motif's outline meets a frame's line.
		const mixed: Edge[] = [outline([0, 0], [4, 0], 'A'), frame([4, 0], [10, 0], 'B'), { from: [4, 0], to: [8, 5], family: 'AB', kind: 'shared' }];
		expect(slideNearest(mixed, [4, 0], [8, 5], Infinity, true)).toBeUndefined();
	});
});
