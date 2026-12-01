import { describe, it, expect } from 'vitest';
import { linkOf } from './fixtures/link';
import { slow } from './slow.test-helpers';
import { generate } from './generate';
import { type Font, type Ring, FRAMES, FIGURE_STYLES } from './geometry';
import { defaults, frameGap, readGeneratorState, normalizeText } from './state';
import { FIGURE_TEMPLATES, RETIRED_STYLES, templateVariants } from './templates';
import { matchingMotifs, motifGroups, motifLabel, motifSource } from './catalog';
import { gridClearance, gridClearanceScale } from '$lib/geometry/clearance';
import { intersectionMarginPx } from '$lib/editor/curveIssues';
import { findSearchIssues } from './searchClearance';
import { inferOverlapRect } from '$lib/utils/overlapRect';
import {
	normalizeHeartDesign,
	serializeHeartDesign,
	serializeHeartToSVG
} from '$lib/utils/heartDesign';
import { parseHeartFromSVG } from '$lib/utils/svgImport';
import catalog from '../../../static/generator/catalog.json';
import featured from '../../../static/generator/featured.json';
import tree from '../../../static/generator/motifs/tree.json';
// The gift as it was drawn until December 2026, its bow two open loops over a hairline slit: nested contours and a hair of paper, which these tests are about.
import gift from './fixtures/gift-open-bow.json';
import candle from '../../../static/generator/motifs/tb-candle.json';
import stars from '../../../static/generator/motifs/tb-stars.json';
import tablerTree from '../../../static/generator/motifs/tb-christmas-tree.json';
import { shippedFont } from './fonts.test-helpers';

const nunito = await shippedFont('nunito');
const motifFiles = import.meta.glob<{ contours: Ring[] }>('/static/generator/motifs/*.json');
const colors = { left: '#fffdf5', right: '#b72f2b' };
const font = nunito as unknown as Font;

describe('longer and multiline text', () => {
	for (const text of [
		'jule',
		'man',
		'juleman',
		'JULE\nMAND',
		'GLÆDELIG\nJUL',
		'ANNA\nBO',
		'A\nB\nO'
	])
		slow(`constructs ${JSON.stringify(text)} with open, adequately spaced cuts`, () => {
			const { design } = generate({
				mode: 'text',
				name: text,
				text,
				font,
				colors
			});
			expect(design.gridSize.x).toBeGreaterThanOrEqual(3);
			expect(design).not.toHaveProperty('rightCutouts');
			const margin = intersectionMarginPx(
				inferOverlapRect(design.fingers, design.gridSize),
				gridClearanceScale(design.gridSize.x, design.gridSize.y)
			);
			expect(findSearchIssues(design.fingers, margin).size).toBe(0);
		});
	for (const textFrame of FRAMES)
		(textFrame === 'circle' ? slow : it)(`supports two rows in the ${textFrame} frame`, () => {
			const { design } = generate({
				mode: 'text',
				name: 'JULE\nMAND',
				text: 'JULE\nMAND',
				textFrame,
				font,
				colors
			});
			expect(design.gridSize).toEqual({ x: 7, y: 7 });
		});
	slow('keeps line breaks through saved designs and SVG', () => {
		const { design } = generate({
			mode: 'text',
			name: 'JULE\nMAND',
			text: 'JULE\nMAND',
			font,
			colors
		});
		for (const restored of [
			normalizeHeartDesign(serializeHeartDesign(design)),
			parseHeartFromSVG(serializeHeartToSVG(design))
		]) {
			expect(restored?.name).toBe('JULE\nMAND');
		}
	});
	it('preserves multiline links, accents and sensible input limits', () => {
		const text = 'GLÆDELIG\r\nJUL';
		expect(
			readGeneratorState(
				linkOf({ text })
			).text
		).toBe('GLÆDELIG\nJUL');
		expect(normalizeText('12345678901\nA\nB\nC\nD\nE\nF')).toBe('1234567890\nA\nB\nC\nD\nE');
	});
});

describe('grid-aware spacing', () => {
	it('allows denser grids to use finer cuts without selecting a print size', () => {
		expect(gridClearance(2)).toBe(1.5);
		expect(gridClearance(6)).toBe(1);
		expect(intersectionMarginPx({ width: 100, height: 100 }, gridClearanceScale(2))).toBe(1.5);
		expect(intersectionMarginPx({ width: 100, height: 100 }, gridClearanceScale(6))).toBe(1);
	});
});

describe('figures and complete templates', () => {
	for (const [name, contours] of [
		['Gave', gift.contours],
		['Stearinlys', candle.contours],
		['Stjerner', stars.contours],
		['Juletræ', tablerTree.contours]
	] as const)
		(name === 'Gave' || name === 'Juletræ' ? slow : it)(`weaves ${name} without cutouts`, () => {
			const { design } = generate({
				mode: 'figure',
				name,
				contours: contours as Ring[],
				colors
			});
			expect(design).not.toHaveProperty('rightCutouts');
			expect(design.gridSize.x).toBeGreaterThanOrEqual(name === 'Gave' ? 5 : 3);
		});
	it('adds a circular sunburst with extra open strips around the figure', () => {
		const { design } = generate({
			mode: 'figure',
			name: 'Tree',
			contours: tree.contours as Ring[],
			style: 'sunburst',
			colors
		});
		expect(design.gridSize).toEqual({ x: 5, y: 5 });
	});
	it('offers each figure frame once and opens links to the removed centre shapes and plain circle', () => {
		// Three rows of three: the easy frames, the harder circles, the hard alternatives.
		expect(FIGURE_TEMPLATES.map((t) => t.style)).toEqual(['rays', 'wedges', 'fitted', 'board', 'sunburst', 'layers', 'corners', 'motifs', 'strips']);
		expect(RETIRED_STYLES).toEqual(['silhouette', 'squares', 'check']);
		expect([...FIGURE_TEMPLATES.map((t) => t.style), ...RETIRED_STYLES].sort()).toEqual([...FIGURE_STYLES].sort());
		const link = (value: object) => linkOf(value);
		const state = { ...defaults, mode: 'figure' as const, style: 'check' as const };
		const text = { ...defaults, mode: 'text' as const, textFrame: 'circle' as const };
		for (const frame of ['diamond', 'hexagon', 'oval', 'rounded', 'scalloped']) {
			expect(readGeneratorState(link({ ...state, frame }))).toEqual(state);
			expect(readGeneratorState(link({ ...text, textFrame: frame }))).toEqual(text);
		}
		// A frame no longer offered opens from its link (above), though the picker has no button for it.
		expect(templateVariants(state).find((t) => t.id === 'circle-check')).toBeUndefined();
		const offered = { ...state, style: 'sunburst' as const };
		expect(templateVariants(offered).find((t) => t.id === 'circle-sunburst')?.state).toEqual(offered);
		// The circle with a plain edge mostly repeated the rays or the checks.
		expect(readGeneratorState(link({ ...state, style: 'plain' })).style).toBe('rays');
	});
	it('lists its figures from a file of their own, the same as the catalogue has them', () => {
		// static/generator/featured.json (scripts/generator/featured.mjs): what the page shows before the catalogue is there.
		expect(featured).toEqual(motifGroups(catalog).flatMap((g) => g.items));
		expect(motifGroups(featured as typeof catalog)).toEqual(motifGroups(catalog));
	});

	it('starts with Christmas motifs, animals and shapes, and searches the full set', () => {
		const groups = motifGroups(catalog);
		expect(groups.map((g) => g.group)).toEqual(['jul', 'dyr', 'form']);
		const shown = groups.flatMap((g) => g.items);
		expect(shown.length).toBeGreaterThan(40);
		for (const item of shown) {
			expect(motifFiles[`/static/generator/motifs/${item.id}.json`]).toBeDefined();
			// Every figure on show has a Danish name, not its set's English one.
			if (item.package !== 'juleflet') expect(motifLabel(item, 'da')).not.toBe(item.name);
		}
		expect(shown.some((i) => /^(ph|tb)-/.test(i.id))).toBe(false);
		expect(groups[1].items.some((i) => i.id === 'pin-cat')).toBe(true);
		expect(motifLabel(catalog.find((i) => i.id === 'tb-bow')!, 'da')).toBe('Bue og pil');
		expect(motifLabel(catalog.find((i) => i.id === 'pin-reindeer')!, 'da')).toBe('Rensdyr');
		expect(motifLabel(catalog.find((i) => i.id === 'pin-reindeer')!, 'en')).toBe('Reindeer');
		expect(motifLabel(catalog.find((i) => i.id === 'christmas-angel')!, 'en')).toBe('Christmas angel');
		expect(motifLabel(catalog.find((i) => i.id === 'mc-moon-stars')!, 'en')).toBe('Moon and stars');
		// Our own tree is the Christmas tree, as its Danish name says; an icon set's tree is a tree.
		expect(motifLabel(catalog.find((i) => i.id === 'tree')!, 'en')).toBe('Christmas tree');
		expect(motifLabel(catalog.find((i) => i.id === 'ph-tree')!, 'en')).toBe('Tree');
		expect(motifLabel(catalog.find((i) => i.id === 'ph-tree')!, 'da')).toBe('Træ');
		expect(motifLabel(catalog.find((i) => i.id === 'tree')!, 'da')).toBe('Juletræ');
		// Where the licence asks for a credit, the tooltip names the author.
		expect(motifSource(catalog.find((i) => i.id === 'gi-swan')!)).toBe('Lorc, Game Icons');
		expect(motifSource(catalog.find((i) => i.id === 'star')!)).toBe('Juleflet');
		// A search lists the figures on show first, then the large sets.
		expect(matchingMotifs(catalog, 'kat')[0].id).toBe('pin-cat');
		expect(matchingMotifs(catalog, 'kat').some((i) => i.id === 'ph-cat')).toBe(true);
		expect(matchingMotifs(catalog, 'dyr').length).toBeGreaterThanOrEqual(groups[1].items.length);
		expect(matchingMotifs(catalog, 'airplay').length).toBeGreaterThan(0);
		// The best matches lead: the ear, never the bear or the heart before it.
		const ids = (q: string) => matchingMotifs(catalog, q).map((i) => i.id);
		expect(ids('ear').slice(0, 2)).toEqual(['ph-ear', 'ph-ear-slash']);
		expect(ids('ear')).toContain('pin-bear');
		// A whole word comes before a word's start, and that before letters inside one.
		const rain = ['ph-cloud-rain', 'ph-rainbow', 'ph-train'].map((id) => ids('rain').indexOf(id));
		expect(rain[0]).toBeGreaterThanOrEqual(0);
		expect(rain).toEqual([...rain].sort((a, b) => a - b));
		// The large sets are found in Danish too, and a one-word name is shown in it.
		expect(ids('øre')[0]).toMatch(/-ear$/);
		expect(ids('cykel')).toContain('ph-bicycle');
		expect(motifLabel(catalog.find((i) => i.id === 'ph-ear')!, 'da')).toBe('Øre');
		expect(
			matchingMotifs(catalog, 'tabler juletræ').some(
				(i) => i.id === 'tb-christmas-tree'
			)
		).toBe(true);
	});
	const state = { ...defaults, mode: 'figure' as const };
	for (const item of motifGroups(catalog).flatMap((g) => g.items))
		slow(`weaves the ${item.id} figure on show in the default frame`, async () => {
			const { contours } = await motifFiles[`/static/generator/motifs/${item.id}.json`]();
			const request = { mode: 'figure' as const, name: item.id, contours, colors, style: state.style, frame: state.frame, frameSize: state.frameSize, scale: state.scale / 100, gap: frameGap(state) };
			expect(() => generate(request)).not.toThrow();
		}, 60000);
});
