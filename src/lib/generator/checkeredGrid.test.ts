import { describe, it, expect } from 'vitest';
import { linkOf } from './fixtures/link';
import { slow } from './slow.test-helpers';
import { generate, onProgress, type GeneratorResult } from './generate';
import { CORNER_INSETS, generateCheckeredGrid, checkeredGridCache, checkeredLayout, checkeredLayouts, checkeredMatrix, printCornerInsets, withStraightChecks } from './checkeredGrid';
import { defaults, readGeneratorState } from './state';
import { geometryKey } from './cache';
import { templateVariants } from './templates';
import { usableMotif, type Edge, type Font, type Ring } from './geometry';
import { normalizeContours } from './contours';
import { lobesShareTemplate } from '$lib/utils/symmetry';
import heartMotif from '../../../static/generator/motifs/heart.json';
import { rasterizeDesign } from '$lib/paint/rasterize';
import { normalizeHeartDesign, serializeHeartDesign, serializeHeartToSVG } from '$lib/utils/heartDesign';
import { parseHeartFromSVG } from '$lib/utils/svgImport';
import { intersectionMarginPx } from '$lib/editor/curveIssues';
import { findSearchIssues } from './searchClearance';
import { gridClearance, gridClearanceScale } from '$lib/geometry/clearance';
import { inferOverlapRect } from '$lib/utils/overlapRect';
import { cutHooks, cutTipCounts } from './cutQuality';
import { PAPER_NECK_MM, PRINT_WIDTH_MM, paperFaults } from '$lib/geometry/paperNecks';
import { shippedFont } from './fonts.test-helpers';

const [nunito, breeserif, oswald, kalam, cinzel, righteous] = await Promise.all(['nunito', 'breeserif', 'oswald', 'kalam', 'cinzel', 'righteous'].map(shippedFont));

const font = nunito as unknown as Font;
const fonts = { nunito, breeserif, oswald, kalam, cinzel, righteous };
const colors = { left: '#fffdf5', right: '#b72f2b' };
const make = (text: string) => generate({ mode: 'text', name: text, text, font, colors, textFrame: 'checkered' }).design;
const rows = (text: string) => checkeredMatrix(text).map(row => row.map(char => char ?? '.').join(''));
// The board as the heart shows it: one string per horizontal row of the diamond, left to right.
const diamond = (text: string) => {
	const matrix = checkeredMatrix(text), n = matrix.length;
	return Array.from({ length: 2 * n - 1 }, (_, v) => Array.from({ length: n - Math.abs(n - 1 - v) }, (_, i) => {
		const row = Math.min(v, n - 1) - i;
		return matrix[row][v - row] ?? '.';
	}).join(''));
};

describe('typed letters on alternating squares', () => {
	it('reads each typed line across the heart, on the smallest board that fits', () => {
		expect(diamond('abc')).toEqual(['.', '..', 'abc', '..', '.']);
		expect(diamond('abc\nde')).toEqual(['.', '..', 'abc', 'de', '.']);
		// A line that cannot be centred on its row sits half a square to the left.
		expect(diamond('abc\ndef')).toEqual(['.', '..', '...', 'abc.', 'def', '..', '.']);
		expect(diamond('a\nbc\nd')).toEqual(['a', 'bc', 'd']);
		expect(diamond('ANNA')).toEqual(['.', '..', '...', 'ANNA', '...', '..', '.']);
		expect(diamond('GOD JUL')[6]).toBe('GOD.JUL');
		// A decomposed Å is one character, like the composed one. Alone, it
		// takes the top square rather than sitting beside the centre.
		expect(diamond('A\u030A')).toEqual(['\u00C5', '..', '.']);
		// Every square of a board can carry a letter, the tips included.
		expect(diamond('J\nUL\nJUL\nUL\nJ')).toEqual(['J', 'UL', 'JUL', 'UL', 'J']);
		expect(diamond('JUL\nul\nb')).toEqual(['.', '..', 'JUL', 'ul', 'b']);
		expect(diamond('J\nJU\nJUL')).toEqual(['J', 'JU', 'JUL', '..', '.']);
		// Lines that can fill their rows pack into a tip of the diamond.
		expect(diamond('J\nJU\nJUL\nJULE')).toEqual(['J', 'JU', 'JUL', 'JULE', '...', '..', '.']);
	});

	it('connects each letter through one junction at its corner, apart from other junctions where the board allows', () => {
		const neighbours = (text: string) => {
			const { matrix, groups, letterGroup } = checkeredLayout(text);
			for (const [row, line] of matrix.entries()) for (const [col, char] of line.entries())
				if (char !== undefined) expect(groups[letterGroup.get(`${row},${col}`)!].cells).toContainEqual([row, col]);
			return groups.flatMap((a, i) => groups.slice(i + 1).filter(b => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1)).length;
		};
		for (const text of ['abc', 'abc\nde', 'abc\ndef', 'JULE\nMAND', 'GOD JUL', 'ABCDEFGHIJ\nABCDEFGHIJ\nABCDEFGHIJ', 'J\nJU\nJUL\nJULE\nJUL\nJU\nJ'])
			expect(neighbours(text)).toBe(0);
		// On 3×3 the four junctions are the corners of the centre square, and
		// each tip square touches only one of them. Neighbouring junctions keep
		// their connections in their own halves of the edge they share.
		expect(neighbours('J\nUL\nJUL\nUL\nJ')).toBe(4);
		expect(neighbours('JUL\nul\nb')).toBe(2);
		// The 4×4 board without neighbouring junctions remains, after them.
		expect(checkeredLayouts('JUL\nul\nb').map(layout => layout.matrix.length)).toEqual([3, 3, 3, 4, 4, 4]);
	});

	slow('weaves full 3×3 boards through neighbouring junctions in every font', () => {
		for (const [fontId, other] of Object.entries(fonts)) for (const text of ['J\nUL\nJUL\nUL\nJ', 'JUL\nJU\nL']) {
			const result = generate({ mode: 'text', name: text, text, font: other as unknown as Font, colors, textFrame: 'checkered' });
			expect(result.design.gridSize, `${fontId} ${text}`).toEqual({ x: 3, y: 3 });
			expect(result.hardToCut, `${fontId} ${text}`).toBeUndefined();
			const rect = inferOverlapRect(result.design.fingers, result.design.gridSize);
			expect(findSearchIssues(result.design.fingers, intersectionMarginPx(rect, gridClearanceScale(3))).size).toBe(0);
		}
	}, 60000);

	it('draws every letter of a text at one size, so a narrow I stays as tall as its neighbours', () => {
		const { artwork } = generateCheckeredGrid('PHILIP', font), cell = 100 / checkeredLayout('PHILIP').matrix.length;
		const onGrid = (v: number) => Math.abs(v / cell - Math.round(v / cell)) < 1e-9;
		// Upright heights, along the diagonal the heart shows as vertical, per lettered square.
		const letters = new Map<string, number[]>();
		for (const ring of artwork.filter(ring => !ring.every(([x, y]) => onGrid(x) && onGrid(y)))) {
			const [cx, cy] = ring.reduce(([a, b], [x, y]) => [a + x / ring.length, b + y / ring.length], [0, 0]);
			const key = `${Math.floor(cx / cell)},${Math.floor(cy / cell)}`;
			letters.set(key, [...letters.get(key) ?? [], ...ring.map(([x, y]) => (x + y) * Math.SQRT1_2)]);
		}
		const heights = [...letters.values()].map(u => Math.max(...u) - Math.min(...u));
		expect(heights).toHaveLength(6);
		for (const height of heights) expect(height / heights[0]).toBeCloseTo(1, 1);
	});

	// Slow since a text in this frame is made twice (see `straightOrTurned`): 16 s on the build machine.
	slow('weaves the letters in their squares and leaves the other squares plain', () => {
		const design = make('ANNA');
		expect(design.gridSize).toEqual({ x: 4, y: 4 });
		const mask = rasterizeDesign(design, 400).data;
		const sample = (x: number, y: number) => mask[Math.floor(y * 4) * 400 + Math.floor(x * 4)];
		for (const [row, line] of rows('ANNA').entries())
			for (const [col, char] of [...line].entries()) {
				const x = (col + .5) * 25, y = (row + .5) * 25, background = (row + col) % 2;
				expect(sample(col * 25 + 1, row * 25 + 1)).toBe(background);
				// N's diagonal crosses the centre; A's counter stays background paper.
				expect(sample(x, y)).toBe(Number(char === 'N') ^ background);
				if (char === 'A') expect(sample(x + 2.5, y + 2.5)).toBe(1 ^ background);
				if (char === '.') expect(sample(x + 5, y - 5)).toBe(background);
			}
	}, 20000);

	it('reuses clear letters while moving only the connections that need repair', () => {
		const cache = checkeredGridCache();
		generateCheckeredGrid('jul\nulj\nlju', font, .82, .35, { cache });
		const completed = new Map([...cache].filter(([, piece]) => usableMotif(piece.edges, piece.gates, gridClearance(4))));
		expect(completed.size).toBeGreaterThan(0);
		generateCheckeredGrid('jul\nulj\nlju', font, .82, .35, { cache, repair: true });
		for (const [key, piece] of completed) expect(cache.get(key)).toBe(piece);
		for (const [, piece] of [...cache].filter(([key]) => key.endsWith(':repair'))) {
			expect(piece.usable).toBe(true);
			expect(piece.insets[0]).toBeLessThan(.5);
			expect(piece.insets[1]).toBeGreaterThan(.5);
		}
	}, 20000);

	it('grows the corner cuts until the square after one keeps a 2 mm neck at 80 mm, as far as the edge allows', () => {
		// The neck between the next square's connection (0, a) and the cut from (a, 0) to (0, b), in units of the 100-unit square.
		const neck = ([a, b]: [number, number], n: number) => (b - a) * a / Math.hypot(a, b) * 100 / n;
		const wanted = PAPER_NECK_MM / PRINT_WIDTH_MM * 100;
		expect(neck(CORNER_INSETS, 3)).toBeLessThan(wanted);
		expect(neck(printCornerInsets(3), 3)).toBeCloseTo(wanted);
		// Large squares need no more than the cuts made for them.
		expect(printCornerInsets(2)).toEqual(CORNER_INSETS);
		// Small squares cannot have it: the cut stops at four tenths of the edge.
		expect(printCornerInsets(8)[1]).toBeCloseTo(.4);
	});

	slow('holds the letters by 2 mm of paper at 80 mm on the board the text asked for, where the corner cuts tore it', () => {
		// The owner's JUL diamond: every connection 1.6–1.9 mm wide with the smaller corner cuts.
		const { design } = generate({ mode: 'text', name: 'JUL', text: 'J\nUU\nLLL\nJJ\nU', font: righteous as unknown as Font, colors, textFrame: 'checkered' });
		expect(design.gridSize).toEqual({ x: 3, y: 3 });
		expect(paperFaults(design)).toEqual({ weak: 0, loose: 0 });
	}, 20000);

	slow('keeps ANNA free of narrow paper tips', () => {
		// Also with its plain squares cut straight, which would take six hooked ends for two sharp tips.
		expect(cutTipCounts(make('ANNA'))).toEqual([0, 0]);
	}, 20000);

	slow('cuts a text\'s plain squares straight where the heart is the better for it', () => {
		// JUL: five hooked ends as always made, three with the plain squares cut straight; nothing else differs.
		const made = generate({ mode: 'text', name: 'JUL', text: 'JUL', font, colors, textFrame: 'checkered' });
		expect(made.via?.switches).toContain('straightChecks');
		expect(cutHooks(made.design)).toBe(3);
		expect(paperFaults(made.design)).toEqual({ weak: 0, loose: 0 });
		expect(cutTipCounts(made.design)).toEqual([0, 0]);
	}, 20000);

	for (const [text, n] of [['ANNA', 4], ['JUL', 3], ['O', 2], ['anna', 4], ['SØREN', 5], ['M&M', 3],
		['Å', 2], ['abc\nde', 3], ['JULE\nMAND', 5], ['GOD JUL', 7], ['J\nUL\nJUL\nUL\nJ', 3],
		['JUL\nJUL\nJUL\nJUL\nJUL\nJUL', 6]] as const)
		slow(`preserves ${JSON.stringify(text)} and its checkerboard through JSON and SVG`, () => {
			const design = make(text), original = rasterizeDesign(design, 160).data;
			expect(design.gridSize).toEqual({ x: n, y: n });
			for (const restored of [normalizeHeartDesign(serializeHeartDesign(design)), parseHeartFromSVG(serializeHeartToSVG(design))]) {
				expect(restored?.fingers.length).toBe(design.fingers.length);
				expect(restored).not.toHaveProperty('rightCutouts');
				expect(restored).not.toHaveProperty('leftCutouts');
				const rect = inferOverlapRect(restored!.fingers, restored!.gridSize);
				expect(rect.width).toBeCloseTo(rect.height);
				const margin = intersectionMarginPx(rect, gridClearanceScale(n));
				expect(findSearchIssues(restored!.fingers, margin).size).toBe(0);
				const actual = rasterizeDesign(restored!, 160).data;
				expect(actual.reduce((sum, v, i) => sum + Number(v !== original[i]), 0) / actual.length).toBeLessThan(.002);
			}
		}, 20000);

	it('is a distinct shareable frame and opens links to the former repeating frames', () => {
		const state = { ...defaults, mode: 'text' as const, textFrame: 'checkered' as const };
		const link = (value: object) => linkOf(value);
		expect(readGeneratorState(link(state))).toEqual(state);
		expect(readGeneratorState(link({ ...state, textFrame: 'repeat-check' }))).toEqual(state);
		expect(readGeneratorState(link({ ...state, textFrame: 'repeat' })).textFrame).toBe(defaults.textFrame);
		expect(templateVariants(state).find(v => v.id === 'checkered')?.state).toEqual(state);
		expect(templateVariants(state).map(v => v.id)).not.toContain('repeat');
		expect(geometryKey(state)).not.toBe(geometryKey({ ...state, textFrame: 'woven' }));
	});

	it('refuses empty text and missing characters before building cuts', () => {
		expect(() => make(' ')).toThrow(/Empty text/);
		expect(() => make('♥')).toThrow();
	});
});

describe('small motifs woven mirrored', () => {
	// The heart is its own mirror image: the small motifs' text '***' lays three
	// across the middle of three strips, the middle one on the heart's middle.
	const motif = { glyphs: { '*': { advance: 1, contours: normalizeContours(heartMotif.contours as Ring[]) }, ' ': { advance: 1, contours: [] } } } as unknown as Font;
	const key = (e: Edge) => `${[e.from, e.to].map(p => p.map(x => x.toFixed(4)).join(',')).sort().join(';')}:${e.family}`;
	const image = (e: Edge): Edge => ({ ...e, from: [e.from[1], e.from[0]], to: [e.to[1], e.to[0]], family: ({ A: 'B', B: 'A', AB: 'AB' } as const)[e.family] });

	it('cuts the motif on the middle down its middle, so every cut is its own mirror image with the sheets swapped', () => {
		const { edges } = generateCheckeredGrid('***', motif, .82, .35, { mirror: true, corners: printCornerInsets(3) });
		expect(new Set(edges.map(e => key(image(e))))).toEqual(new Set(edges.map(key)));
		// Both sheets cut the middle heart from its dip to its tip, inside its square.
		const down = edges.filter(e => e.family === 'AB' && [e.from, e.to].every(p => Math.abs(p[0] - p[1]) < 1e-9));
		expect(down).toHaveLength(1);
		for (const p of [down[0].from, down[0].to]) {
			expect(p[0]).toBeGreaterThan(100 / 3);
			expect(p[0]).toBeLessThan(200 / 3);
		}
	});

	slow('makes one template for both lobes of three hearts across three strips, its paper holding', () => {
		const { design } = generate({ mode: 'figure', name: 'Heart', contours: heartMotif.contours as Ring[], colors, style: 'motifs', scale: .79, board: 3 });
		expect(lobesShareTemplate(design.fingers, design.gridSize)).toBe(true);
		expect(paperFaults(design)).toEqual({ weak: 0, loose: 0 });
		expect(cutTipCounts(design)).toEqual([0, 0]);
	}, 20000);
});

describe('small motifs with the plain squares cut straight', () => {
	const motif = { glyphs: { '*': { advance: 1, contours: normalizeContours(heartMotif.contours as Ring[]) }, ' ': { advance: 1, contours: [] } } } as unknown as Font;
	// A hidden cut running as far along one line of the board as along the other.
	const across = (edges: Edge[]) => edges.filter(e => e.family === 'AB' && Math.abs(Math.abs(e.from[0] - e.to[0]) - Math.abs(e.from[1] - e.to[1])) < 1e-9);

	it('cuts a plain square between two motifs straight across its corner at the junction, where asked', () => {
		// Three motifs up the board of three strips; the junction at (2, 1) has a motif on every other square.
		expect(across(generateCheckeredGrid('***', motif).edges)).toHaveLength(0);
		const { edges } = withStraightChecks(() => generateCheckeredGrid('***', motif));
		const cell = 100 / 3, reach = .35 * cell;
		const cuts = across(edges).map(e => [e.from, e.to].map(p => p.map(v => Math.round(v * 100) / 100)).sort((a, b) => a[0] - b[0]));
		expect(cuts).toHaveLength(2);
		// Each from one line through the junction to the other, as far from the junction on both.
		for (const [from, to] of cuts) {
			const onLines = [from, to].map(p => [Math.abs(p[0] - 2 * cell) < .01, Math.abs(p[1] - cell) < .01]);
			expect(onLines.flat().filter(Boolean)).toHaveLength(2);
			for (const p of [from, to]) expect(Math.hypot(p[0] - 2 * cell, p[1] - cell)).toBeCloseTo(reach, 1);
		}
		// The two motifs there connect further out on both their edges, past the plain squares' cuts.
		const ends = edges.filter(e => e.kind === 'shared').flatMap(e => [e.from, e.to])
			.filter(p => (Math.abs(p[0] - 2 * cell) < .01) !== (Math.abs(p[1] - cell) < .01) && Math.abs(Math.hypot(p[0] - 2 * cell, p[1] - cell) - .65 * cell) < .01);
		expect(new Set(ends.map(p => p.map(v => v.toFixed(2)).join())).size).toBe(4);
	});

	slow('keeps the straight cuts where the heart is the better for them, on the board it had', () => {
		// Hearts at 90%: eight hooked ends and two templates as always made; none and one with the plain squares cut straight.
		const told: GeneratorResult[] = [], taken: boolean[] = [];
		onProgress((heart, finished) => { told.push(heart); taken.push(finished); });
		let made: GeneratorResult;
		try {
			made = generate({ mode: 'figure', name: 'Heart', contours: heartMotif.contours as Ring[], colors, style: 'motifs', scale: .9 });
		} finally {
			onProgress();
		}
		const { design } = made;
		expect(made.via?.switches).toContain('straightChecks');
		expect(cutHooks(design)).toBe(0);
		expect(lobesShareTemplate(design.fingers, design.gridSize)).toBe(true);
		expect(paperFaults(design)).toEqual({ weak: 0, loose: 0 });
		// Shown on the way: the heart as always made, on the same board, and nothing of the second before it is kept.
		expect(told.length).toBeGreaterThan(0);
		for (const heart of told) expect(heart.via?.switches ?? []).not.toContain('straightChecks');
		// That heart can be taken while the second is made (the page's buttons), those before it not.
		expect(taken.at(-1)).toBe(true);
		expect(taken.slice(0, -1)).not.toContain(true);
		const first = told.at(-1)!.design;
		expect(first.gridSize).toEqual(design.gridSize);
		expect(cutHooks(first)).toBe(8);
		expect(lobesShareTemplate(first.fingers, first.gridSize)).toBe(false);
	}, 30000);
});
