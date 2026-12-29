import { expect, it } from 'vitest';
import { slow } from './slow.test-helpers';
import { generateFittedFigure } from './fitted';
import { generate } from './generate';
import { area, fourPortMotif, uprightToSheet, type Ring } from './geometry';
import { normalizeContours } from './contours';
import { cutTipCounts } from './cutQuality';
import { gridClearanceScale } from '$lib/geometry/clearance';
import { inferOverlapRect } from '$lib/utils/overlapRect';
import { intersectionMarginPx } from '$lib/editor/curveIssues';
import { findSearchIssues } from './searchClearance';
import { normalizeHeartDesign, serializeHeartDesign, serializeHeartToSVG } from '$lib/utils/heartDesign';
import { parseHeartFromSVG } from '$lib/utils/svgImport';
import { rasterizeDesign } from '$lib/paint/rasterize';
import moonStars from '../../../static/generator/motifs/ph-moon-stars.json';
import rabbit from '../../../static/generator/motifs/ph-rabbit.json';
import butterfly from '../../../static/generator/motifs/tb-butterfly.json';
import snow from '../../../static/generator/motifs/snow.json';
import sailboat from '../../../static/generator/motifs/ph-sailboat.json';

it('changes fitted attachments without moving the silhouette or adding a surrounding shape', () => {
	const rings = normalizeContours(moonStars.contours as Ring[]);
	const c = generateFittedFigure(rings, 70, .7, { angleOffsets: [.15, -.15, .15, -.15] });
	const expected = rings.map(r => r.map(([x, y]) => uprightToSheet([x * 49, y * 49])));
	for (const [r, ring] of c.artwork.entries()) for (const [i, point] of ring.entries())
		for (const axis of [0, 1]) expect(point[axis]).toBeCloseTo(expected[r][i][axis], 12);
	expect(c.domain.slice(1)).toEqual(c.artwork);
	for (const gate of c.domain[0]) expect(c.artwork.flat()).toContainEqual(gate);
});

it('leaves space for fitted shared joins without moving either sailboat part', () => {
	const rings = normalizeContours(sailboat.contours as Ring[]);
	const c = generateFittedFigure(rings, 70, .7, { padding: 2 });
	const expected = rings.map(r => r.map(([x, y]) => uprightToSheet([x * 49, y * 49])));
	for (const [r, ring] of c.artwork.entries()) for (const [i, point] of ring.entries())
		for (const axis of [0, 1]) expect(point[axis]).toBeCloseTo(expected[r][i][axis], 12);
	expect(c.domain.slice(1)).toEqual(c.artwork);
	for (const gate of c.domain[0]) expect(c.artwork.flat()).not.toContainEqual(gate);
	expect(c.geometry.A_overlap_paths).toHaveLength(4);
	expect(c.geometry.B_overlap_paths).toHaveLength(4);
});

for (const [name, motif, tips, strips] of [
	// The rabbit's and butterfly's symmetric gates (3779dfb8) left fewer
	// sharp tips than their 3 and 6; bending clean shared cuts (9ed49ff1)
	// fewer still on the butterfly, and leaving out its outline's hairline
	// spurs (2cb12d17) none.
	['moon and stars', moonStars, [0, 1], 5], ['rabbit', rabbit, [0, 0], 5],
	['butterfly', butterfly, [0, 0], 5], ['snowflake', snow, [0, 7], 4],
	['sailboat', sailboat, [0, 0], 5]
] as const) slow(`fits the grid to ${name} and retains its cuts through both exports`, () => {
	const { design } = generate({ mode: 'figure', name, contours: motif.contours as Ring[], style: 'fitted',
		colors: { left: '#fffdf5', right: '#b72f2b' } });
	expect(design.gridSize).toEqual({ x: strips, y: strips });
	expect(cutTipCounts(design)).toEqual(tips);
	if (name === 'sailboat') expect(findSearchIssues(design.fingers,
		intersectionMarginPx(inferOverlapRect(design.fingers, design.gridSize), gridClearanceScale(strips)) * 1.1).size).toBe(0);
	const original = rasterizeDesign(design, 240).data;
	for (const restored of [normalizeHeartDesign(serializeHeartDesign(design)), parseHeartFromSVG(serializeHeartToSVG(design))]) {
		expect(restored).not.toBeNull();
		expect(restored!.fingers).toHaveLength(design.fingers.length);
		expect(restored).not.toHaveProperty('leftCutouts');
		expect(restored).not.toHaveProperty('rightCutouts');
		const rect = inferOverlapRect(restored!.fingers, restored!.gridSize);
		expect(findSearchIssues(restored!.fingers,
			intersectionMarginPx(rect, gridClearanceScale(strips, strips))).size).toBe(0);
		expect(rasterizeDesign(restored!, 240).data).toEqual(original);
	}
}, 20000);

// Two triangles touching at a corner.
const corner: Ring[] = [[[-.25, .18], [-.32, .44], [-.5, .12]], [[.32, .44], [-.32, .44], [0, .25]]];
// The next way is tried then; a crash ended them all.
it('gives up an attempt with a gate on an island\'s centre, rather than crashing', () => {
	const attempt = () => generateFittedFigure(corner, 70, .7, { route: (...args) => {
		const [root] = [...args[1]].sort((a, b) => Math.abs(area(a)) - Math.abs(area(b)));
		args[7] = { ...args[7], practical: true, compound: true, nested: true, around: true, legs: true, walled: true, root };
		return fourPortMotif(...args);
	} });
	expect(attempt).toThrow('No open four-port construction');
});
// As the page asks: every reading of the point is tried, twice the 5 s a test has on the build's machine.
slow('weaves two triangles touching at a corner', () => {
	const { hardToCut } = generate({ mode: 'figure', name: 'corner', contours: corner, style: 'fitted', frame: 'circle', scale: .7, gap: 3,
		colors: { left: '#fffdf5', right: '#b72f2b' } });
	expect(hardToCut).toBeUndefined();
});
