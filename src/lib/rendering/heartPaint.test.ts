import { describe, expect, it } from 'vitest';
import { Resvg } from '@resvg/resvg-js';
import catalog from '$lib/data/heart-designs.json';
import type { HeartDesign } from '$lib/types/heart';
import { reverseSegments, splitBezierAt } from '$lib/geometry/bezierSegments';
import { heartPaintPaths, paintsAsChord } from './heartPaint';
import { computeWeaveData } from './svgWeave';
import { renderHeartSvgMarkup } from './heartSvg';

const classic = catalog['classic-3x3'] as HeartDesign;
const weaveOf = (d: HeartDesign) => computeWeaveData(d.fingers, d.gridSize, d.weaveParity ?? 0);
const paintOf = (d: HeartDesign) => heartPaintPaths(d.fingers, weaveOf(d));

/** A path with its straight cubics written as lines, as the joined path writes them: resvg steps along a cubic and
 * along a line differently, by a sixteenth of a pixel here and there, which is not what these tests are about. */
function withLines(path: string, side: number) {
	const tokens = path.match(/[MLCZ]|-?\d+(?:\.\d+)?(?:e-?\d+)?/g) ?? [], out: string[] = [];
	let at = { x: 0, y: 0 };
	for (let i = 0; i < tokens.length;) {
		const command = tokens[i]!, n = command === 'C' ? 6 : command === 'Z' ? 0 : 2, v = tokens.slice(i + 1, i + 1 + n).map(Number);
		const end = n ? { x: v[n - 2]!, y: v[n - 1]! } : at;
		if (command === 'C' && paintsAsChord(at, { x: v[0]!, y: v[1]! }, { x: v[2]!, y: v[3]! }, end, side)) out.push('L', ...tokens.slice(i + 5, i + 7));
		else out.push(...tokens.slice(i, i + 1 + n));
		at = end; i += 1 + n;
	}
	return out.join(' ');
}

function overlapPixels(d: HeartDesign, joined: boolean) {
	const weave = weaveOf(d), o = weave.overlap;
	const path = joined ? paintOf(d).right : withLines([...weave.rightOnTopStrips, ...weave.leftOnTopStrips].map(s => s.pathData).join(' '), Math.max(o.width, o.height));
	// These SVGs contain only shapes; avoid scanning installed fonts per render.
	return new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${o.left} ${o.top} ${o.width} ${o.height}"><rect x="${o.left}" y="${o.top}" width="${o.width}" height="${o.height}" fill="white"/><path d="${path}" fill="black" fill-rule="evenodd"/></svg>`, { fitTo: { mode: 'width', value: 384 }, font: { loadSystemFonts: false } }).render().pixels;
}

function expectSameWeave(d: HeartDesign) {
	expect(paintOf(d).joined).toBe(true);
	const before = overlapPixels(d, false), after = overlapPixels(d, true);
	const height = before.length / 4 / 384;
	let difference = 0, stablePixelDrift = 0;
	for (let i = 0; i < before.length; i += 4) {
		const delta = Math.abs(before[i]! - after[i]!);
		difference += delta;
		if (delta <= 1) continue;
		const x = (i / 4) % 384, y = Math.floor(i / 4 / 384);
		if (x === 0 || y === 0 || x === 383 || y === height - 1) continue;
		let uniform = before[i] === 0 || before[i] === 255;
		for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
			if (before[i + 4 * (dy * 384 + dx)] !== before[i]) uniform = false;
		}
		if (uniform) stablePixelDrift = Math.max(stablePixelDrift, delta);
	}
	// Extending the path's bounds changes resvg's curve tessellation slightly.
	// Permit subpixel edge antialiasing, but no drift in uniform regions; also
	// bound total coverage change to 0.05% of the overlap, including its border.
	expect(stablePixelDrift).toBe(0);
	expect(difference / (255 * before.length / 4)).toBeLessThan(0.0005);
}

describe('continuous lobe and weave fills', () => {
	for (const [id, raw] of Object.entries(catalog)) {
		it(`preserves both weave phases of ${id}`, () => {
			for (const weaveParity of [0, 1] as const) expectSameWeave({ ...raw, weaveParity } as HeartDesign);
		});
	}

	it('writes a straight cut as a line and leaves a curved one a curve', () => {
		// The classic heart's cuts are straight cubics; the page carries one such path for every card.
		expect(paintOf(classic).right).not.toContain('C');
		const curved = structuredClone(classic), bent = curved.fingers[1]!.segments[0]!;
		bent.p1 = { x: bent.p1.x + 20, y: bent.p1.y + 20 };
		expect(paintOf(curved).right.match(/C/g)).toHaveLength(1);
		const a = { x: 0, y: 0 }, b = { x: 300, y: 0 };
		expect(paintsAsChord(a, { x: 100, y: 0 }, { x: 200, y: .002 }, b, 300)).toBe(true);
		expect(paintsAsChord(a, { x: 100, y: 0 }, { x: 200, y: .01 }, b, 300)).toBe(false);
		// A handle past the end makes the curve run on and turn back: not the chord.
		expect(paintsAsChord(a, { x: 100, y: 0 }, { x: 320, y: 0 }, b, 300)).toBe(false);
	});

	it('handles reversed, subdivided boundaries and rectangular overlaps without changing cuts', () => {
		const d = structuredClone(classic);
		for (const finger of d.fingers) {
			finger.segments = reverseSegments(finger.segments.flatMap(s => splitBezierAt(s, 0.37)));
			finger.segments = finger.segments.map(s => {
				const scale = (p: { x: number; y: number }) => ({ x: 300 + (p.x - 300) * 0.7, y: p.y });
				return { p0: scale(s.p0), p1: scale(s.p1), p2: scale(s.p2), p3: scale(s.p3) };
			});
		}
		const original = JSON.stringify(d);
		expectSameWeave(d);
		expect(JSON.stringify(d)).toBe(original);
	});

	it('clips an unfinished curve geometrically when it leaves the overlap', () => {
		const d = structuredClone(classic), o = weaveOf(d).overlap;
		d.fingers[0]!.segments[0]!.p1.y = o.top - 100;
		expectSameWeave(d);
		expect(renderHeartSvgMarkup(d, { left: 'white', right: 'red' })).not.toContain('clip-path=');
	});

	it('preserves the weave if the top boundary is curved or missing', () => {
		const d = structuredClone(classic), o = weaveOf(d).overlap;
		const top = d.fingers.find(f => f.lobe === 'left' && f.segments[0]!.p0.y === o.top)!;
		top.segments[0]!.p1.y += 1;
		expectSameWeave(d);
		d.fingers = d.fingers.filter(f => f !== top);
		expectSameWeave(d);
	});

	it('uses the joined contour in exported previews, with an optional outline', () => {
		const d = structuredClone(classic), paint = paintOf(d);
		const svg = renderHeartSvgMarkup(d, { left: '#ffff00', right: '#003366' }, { outline: { color: '#123456' } });
		expect(svg).toContain(`d="${paint.right}" fill="#003366" fill-rule="evenodd"`);
		expect(svg).not.toContain('clip-path=');
		expect(svg).toContain('stroke="#123456"');
	});
});
