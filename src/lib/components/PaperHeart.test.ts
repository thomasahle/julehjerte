import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import PaperHeart from './PaperHeart.svelte';
import type { Finger, GridSize, HeartPattern, Vec } from '$lib/types/heart';
import { splitBezierAt } from '$lib/geometry/bezierSegments';
import { closestPointOnBezier } from '$lib/geometry/curves';
import { opposite } from '$lib/pattern/rules';
import { fitLines } from '$lib/pattern/tiling';
import { ruleStart } from '$lib/pattern/starts';
import { dragTile, restartedTile, savedPattern, startPanDrag, tileFingers, tileGrid, turnedTile, weaveParityOf } from '$lib/pattern/escherTab';
import { getCenteredRectParams, inferOverlapRect } from '$lib/utils/overlapRect';
import { createDefaultFingers } from '$lib/editor/defaultCuts';
import { cutImages } from '$lib/editor/curveSymmetry';
import { parseHeartFromSVG } from '$lib/utils/svgImport';
// Stjerne as it was drawn until 2026-12-22, its shared nodes a hair apart in the two lobes.
import starSvg from '$lib/utils/fixtures/star-crooked.svg?raw';
import fiveStarSvg from '../../../static/hearts/5star.svg?raw';
import { edgeAlong, nodeRole, pointAlong, runChain, runsOf, runTolerance } from '$lib/editor/hiddenRuns';
import { redCount, sameCuts } from '$lib/editor/cutProblems';
import { knobTile } from '$lib/pattern/examples.test-helpers';
// The Escher tab's panel, which Tegn loads when a heart opens on the tab, loaded ahead.
import '$lib/components/pattern/EscherPanel.svelte';

const cleanup: (() => Promise<void>)[] = [];

beforeEach(() => {
	// jsdom has no SVG layout. Use heart coordinates directly for pointer events;
	// the real component still handles selection, dragging and boundary creation.
	vi.stubGlobal('DOMPoint', class {
		constructor(public x: number, public y: number) {}
		matrixTransform() { return this; }
	});
	Object.defineProperty(SVGElement.prototype, 'getScreenCTM', {
		configurable: true,
		value: () => ({ inverse: () => ({}) })
	});
	vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
});

afterEach(async () => {
	for (const dispose of cleanup.splice(0)) await dispose();
	delete (SVGElement.prototype as unknown as Record<string, unknown>).getScreenCTM;
	vi.unstubAllGlobals();
});

type Opened = { initialFingers: Finger[]; initialGridSize: GridSize; initialWeaveParity: 0 | 1; initialPattern: HeartPattern };

function render(opened?: Partial<Opened> & { initialEscherTab?: boolean }) {
	const target = document.createElement('div');
	document.body.appendChild(target);
	let fingers: Finger[] = [];
	let gridSize: GridSize = { x: 0, y: 0 };
	let isStart = () => false;
	const told: { fingers: Finger[]; settled: boolean }[] = [];
	const component = mount(PaperHeart, {
		target,
		props: {
			lang: 'en',
			...opened,
			onFingersChange(nextFingers, nextGrid, _parity, _pattern, nextIsStart, settled) {
				fingers = nextFingers;
				gridSize = nextGrid;
				isStart = nextIsStart;
				told.push({ fingers: nextFingers, settled });
			}
		}
	});
	flushSync();
	cleanup.push(async () => { await unmount(component); target.remove(); });
	return {
		target,
		svg: target.querySelector<SVGSVGElement>('.canvas-wrapper > svg')!,
		get fingers() { return fingers; },
		get gridSize() { return gridSize; },
		/** Every time the route was told the cuts, and whether a drag was let go by then. */
		told,
		/** Whether the heart is just its Escher type's start, as the route is told. */
		isStart: () => isStart(),
		path(id: string) {
			const index = fingers.findIndex((f) => f.id === id);
			return target.querySelectorAll<SVGPathElement>('path[stroke-opacity="0.001"]')[index]!;
		},
		handles: () => target.querySelectorAll('[data-grab-anchor]'),
		button: (label: string) => target.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!
	};
}

function send(target: Element, type: string, p: Vec, shiftKey = false, pointerType = 'mouse') {
	target.dispatchEvent(new PointerEvent(type, {
		pointerId: 1, pointerType, button: 0, buttons: type === 'pointerup' ? 0 : 1,
		clientX: p.x, clientY: p.y, bubbles: true, shiftKey
	}));
	flushSync();
}

function midpoint(finger: Finger): Vec {
	const { p0, p3 } = finger.segments[0]!;
	return { x: (p0.x + p3.x) / 2, y: (p0.y + p3.y) / 2 };
}

/** The point `t` of the way along a cubic Bézier segment. */
function bezierAt(seg: Finger['segments'][number], t: number): Vec {
	const u = 1 - t;
	return {
		x: u * u * u * seg.p0.x + 3 * u * u * t * seg.p1.x + 3 * u * t * t * seg.p2.x + t * t * t * seg.p3.x,
		y: u * u * u * seg.p0.y + 3 * u * u * t * seg.p1.y + 3 * u * t * t * seg.p2.y + t * t * t * seg.p3.y
	};
}

const edges = [
	{ id: 'L-0', delta: { x: 0, y: 25 }, cut: 'L-1', grid: { x: 3, y: 4 } },
	{ id: 'L-3', delta: { x: 0, y: -25 }, cut: 'L-3', grid: { x: 3, y: 4 } },
	{ id: 'R-0', delta: { x: 25, y: 0 }, cut: 'R-1', grid: { x: 4, y: 3 } },
	{ id: 'R-3', delta: { x: -25, y: 0 }, cut: 'R-3', grid: { x: 4, y: 3 } }
];

describe('outer edges in the designer', () => {
	it.each(edges)('$id has no editable corners, node tools or double-click insertion', ({ id }) => {
		const h = render();
		const original = JSON.stringify(h.fingers);
		const p = midpoint(h.fingers.find((f) => f.id === id)!);
		// Repeated and shift-clicks must all remain whole-edge gestures.
		for (const shift of [false, false, true]) {
			send(h.path(id), 'pointerdown', p, shift);
			send(h.svg, 'pointerup', p);
			expect(h.handles()).toHaveLength(0);
			const tools = h.target.querySelectorAll<HTMLButtonElement>(
				'.edit-controls button, .node-type-controls button, .convert-controls button'
			);
			expect([...tools].every((button) => button.disabled)).toBe(true);
		}
		window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete' }));
		flushSync();
		expect(JSON.stringify(h.fingers)).toBe(original);
	});

	it.each(edges)('$id pulled outward stays where it is, with no Fortryd step', ({ id, delta }) => {
		const h = render();
		const original = JSON.stringify(h.fingers);
		const p = midpoint(h.fingers.find((f) => f.id === id)!);
		const out = { x: p.x - delta.x, y: p.y - delta.y };
		send(h.path(id), 'pointerdown', p);
		send(h.svg, 'pointermove', out);
		send(h.svg, 'pointerup', out);
		expect(JSON.stringify(h.fingers)).toBe(original);
		expect(h.button('Undo').disabled).toBe(true);
	});

	it.each(edges)('$id pulled in a hair, too little for a strip, stays where it is: no red cut, no Fortryd step', ({ id, delta }) => {
		const h = render();
		const original = JSON.stringify(h.fingers);
		const p = midpoint(h.fingers.find((f) => f.id === id)!);
		const end = { x: p.x + delta.x / 25, y: p.y + delta.y / 25 };
		send(h.path(id), 'pointerdown', p);
		send(h.svg, 'pointermove', end);
		send(h.svg, 'pointerup', end);
		expect(JSON.stringify(h.fingers)).toBe(original);
		expect(h.gridSize).toEqual({ x: 3, y: 3 });
		expect(h.button('Undo').disabled).toBe(true);
	});

	it.each(edges)('$id still pulls inward to create an editable cut, with undo and redo', ({ id, delta, cut, grid }) => {
		const h = render();
		const original = JSON.stringify(h.fingers);
		const edge = h.fingers.find((f) => f.id === id)!;
		const p = midpoint(edge);
		const end = { x: p.x + delta.x, y: p.y + delta.y };
		send(h.path(id), 'pointerdown', p);
		send(h.svg, 'pointermove', end);
		expect(h.handles()).toHaveLength(0);
		send(h.svg, 'pointerup', end);
		expect(h.gridSize).toEqual(grid);
		expect(h.fingers).toHaveLength(9);
		const outer = h.fingers.find((f) => f.lobe === edge.lobe &&
			JSON.stringify(f.segments[0]!.p0) === JSON.stringify(edge.segments[0]!.p0));
		expect(outer?.segments[0]!.p3).toEqual(edge.segments[0]!.p3);
		expect(h.handles()).toHaveLength(2);
		const created = JSON.stringify(h.fingers);
		h.button('Undo').click();
		flushSync();
		expect(JSON.stringify(h.fingers)).toBe(original);
		expect(h.handles()).toHaveLength(0);
		h.button('Redo').click();
		flushSync();
		expect(JSON.stringify(h.fingers)).toBe(created);
		// Double-clicking the resulting real cut still inserts a node.
		const at = midpoint(h.fingers.find((f) => f.id === cut)!);
		for (let i = 0; i < 2; i++) {
			send(h.path(cut), 'pointerdown', at);
			send(h.svg, 'pointerup', at);
		}
		expect(h.fingers.find((f) => f.id === cut)!.segments).toHaveLength(2);
		expect(h.handles()).toHaveLength(3);
	});
});

describe('the Escher tab', () => {
	const chosenType = (h: ReturnType<typeof render>) => h.target.querySelector('.rule-templates [data-state="on"]')?.getAttribute('aria-label');
	const pressed = (h: ReturnType<typeof render>, label: string) => h.button(label).getAttribute('aria-pressed') === 'true';
	const chosenTab = (h: ReturnType<typeof render>) => h.target.querySelector('.symmetry-tabs [data-state="on"]')?.textContent?.trim();
	const snapBox = (h: ReturnType<typeof render>) => [...h.target.querySelectorAll('label.checkbox')].some((l) => l.textContent?.includes("Snap to the other lobe's points"));
	const cutsOf = (fingers: Finger[]) => JSON.stringify(fingers.map((f) => [f.id, f.segments]).sort());

	it('always has a type: opened on a heart that is no tile, it draws the cuts as the first type starts, which Fortryd takes back', async () => {
		const h = render({ initialEscherTab: true });
		const original = JSON.stringify(h.fingers);
		await vi.waitFor(() => expect(chosenType(h)).toBe('Moved'));
		expect(chosenTab(h)).toBe('Escher');
		// every type's tooltip says what it does, before it is chosen
		const moved = h.target.querySelector('.rule-templates [data-state="on"]')!.getAttribute('title')!;
		expect(moved.split('\n')).toEqual(['Moved', expect.stringContaining('The white tile is the red one')]);
		expect(cutsOf(h.fingers)).toBe(cutsOf(tileFingers(fitLines(ruleStart(opposite('move', 'move'), 2)))));
		// the lobes share their crossings, which the tile places: no snapping to the other lobe's points
		expect(snapBox(h)).toBe(false);
		h.button('Undo').click();
		flushSync();
		expect(JSON.stringify(h.fingers)).toBe(original);
		expect(chosenTab(h)).toBe('Normal');
		expect(snapBox(h)).toBe(true);
	});

	it.each(['L-0', 'R-4', 'L-4', 'R-0', 'L-2', 'R-1'])('moves the whole pattern when %s is dragged: no strip added or cut moved alone, and the type kept', async (id) => {
		const tile = { ...knobTile(opposite('move', 'move')), cuts: 3 };
		const h = render({ initialFingers: tileFingers(tile), initialGridSize: tileGrid(tile), initialWeaveParity: weaveParityOf(tile), initialPattern: savedPattern(tile) });
		await vi.waitFor(() => expect(chosenType(h)).toBe('Moved'));
		const from = h.fingers.find((f) => f.id === id)!.segments[0]!.p3;
		const delta = { x: 30, y: -12 };
		send(h.path(id), 'pointerdown', from);
		send(h.svg, 'pointermove', { x: from.x + delta.x / 2, y: from.y + delta.y / 2 });
		send(h.svg, 'pointermove', { x: from.x + delta.x, y: from.y + delta.y });
		send(h.svg, 'pointerup', { x: from.x + delta.x, y: from.y + delta.y });
		const moved = dragTile(startPanDrag(tile, from, null), delta, getCenteredRectParams({ x: 4, y: 4 }))!;
		expect(moved.pan).toBeDefined();
		expect(cutsOf(h.fingers)).toBe(cutsOf(tileFingers(moved)));
		expect(h.gridSize).toEqual(tileGrid(moved));
		expect(chosenType(h)).toBe('Moved');
	});

	it.each(['L-2', 'R-1'])('chooses the cut %s when it is clicked: its points show, and nothing moves', async (id) => {
		const tile = { ...knobTile(opposite('move', 'move')), cuts: 3 };
		const h = render({ initialFingers: tileFingers(tile), initialGridSize: tileGrid(tile), initialWeaveParity: weaveParityOf(tile), initialPattern: savedPattern(tile) });
		await vi.waitFor(() => expect(chosenType(h)).toBe('Moved'));
		const opened = JSON.stringify(h.fingers);
		const at = bezierAt(h.fingers.find((f) => f.id === id)!.segments[1]!, 0.5);
		send(h.path(id), 'pointerdown', at);
		send(h.svg, 'pointerup', at);
		expect(h.handles().length).toBeGreaterThan(0);
		expect(JSON.stringify(h.fingers)).toBe(opened);
		expect(h.button('Undo').disabled).toBe(true);
	});

	it("tells the route the cuts it draws as it opens are just its type's start, and not once they are drawn on", async () => {
		const h = render({ initialEscherTab: true });
		await vi.waitFor(() => expect(chosenType(h)).toBe('Moved'));
		expect(h.isStart()).toBe(true);
		// another size of the start is its start too
		const first = cutsOf(h.fingers);
		h.target.querySelector<HTMLButtonElement>('.escher-tab .sizes button:nth-child(2)')!.click();
		flushSync();
		expect(cutsOf(h.fingers)).not.toBe(first);
		expect(h.isStart()).toBe(true);
		const slider = h.target.querySelector<HTMLInputElement>('.pattern-turn input[type="range"]')!;
		slider.value = '5';
		slider.dispatchEvent(new Event('input', { bubbles: true }));
		flushSync();
		slider.dispatchEvent(new Event('change', { bubbles: true }));
		flushSync();
		expect(h.isStart()).toBe(false);
		// nor is a heart in the Normal tab
		h.button('Undo').click();
		h.button('Undo').click();
		h.button('Undo').click();
		flushSync();
		expect(chosenTab(h)).toBe('Normal');
		expect(h.isStart()).toBe(false);
	});

	it('turns the whole pattern with its turn control, which a turn takes one Fortryd step to take back', async () => {
		const tile = { ...knobTile(opposite('move', 'move')), cuts: 3 };
		const h = render({ initialFingers: tileFingers(tile), initialGridSize: tileGrid(tile), initialWeaveParity: weaveParityOf(tile), initialPattern: savedPattern(tile) });
		await vi.waitFor(() => expect(chosenType(h)).toBe('Moved'));
		const opened = JSON.stringify(h.fingers);
		const slider = h.target.querySelector<HTMLInputElement>('.pattern-turn input[type="range"]')!;
		expect(h.target.querySelector('.pattern-turn output')?.textContent).toBe('0°');
		slider.value = '7.5';
		slider.dispatchEvent(new Event('input', { bubbles: true }));
		flushSync();
		slider.dispatchEvent(new Event('change', { bubbles: true }));
		flushSync();
		expect(cutsOf(h.fingers)).toBe(cutsOf(tileFingers(turnedTile(tile, 7.5)!)));
		expect(h.target.querySelector('.pattern-turn output')?.textContent).toBe('7.5°');
		expect(chosenType(h)).toBe('Moved');
		h.button('Undo').click();
		flushSync();
		expect(JSON.stringify(h.fingers)).toBe(opened);
		expect(h.button('Undo').disabled).toBe(true);
	});

	it('stretches the tiles when a black point is dragged along its cut, and the heart gets more strips that way', async () => {
		const tile = { ...knobTile(opposite('move', 'move')), cuts: 3 };
		const h = render({ initialFingers: tileFingers(tile), initialGridSize: tileGrid(tile), initialWeaveParity: weaveParityOf(tile), initialPattern: savedPattern(tile) });
		await vi.waitFor(() => expect(chosenType(h)).toBe('Moved'));
		const anchors = () => {
			const segs = h.fingers.find((f) => f.id === 'L-2')!.segments;
			return [segs[0]!.p0, ...segs.map((s) => s.p3)];
		};
		send(h.path('L-2'), 'pointerdown', anchors()[0]!);
		send(h.svg, 'pointerup', anchors()[0]!);
		// the black points, in Tegn's order along the cut: its crossings, ends and all
		const black = [...h.handles()].map((el, a) => ({ el, a })).filter(({ el }) => el.getAttribute('fill') === '#1e2a25');
		expect(black.length).toBeGreaterThanOrEqual(3);
		// the second one in from the right edge, dragged along the cut towards the middle
		const { el, a } = black[1]!;
		const from = anchors()[a]!;
		const to = { x: from.x - 30, y: from.y };
		send(el, 'pointerdown', from);
		// chosen, it stays black, ringed in yellow: not yellow all through like a node of the curve
		expect(h.handles()[a]!.getAttribute('fill')).toBe('#1e2a25');
		expect(h.target.querySelectorAll('rect[fill="#ffcc00"][pointer-events="none"]')).toHaveLength(1);
		send(h.svg, 'pointermove', { x: from.x - 15, y: from.y });
		send(h.svg, 'pointermove', to);
		send(h.svg, 'pointerup', to);
		expect(h.gridSize.x).toBeGreaterThan(4);
		expect(h.gridSize.y).toBe(4);
		expect(chosenType(h)).toBe('Moved');
	});

	it('opens a heart whose cuts are a tile on the Escher tab, its type chosen, though no tile was saved with it', async () => {
		const tile = fitLines({ ...knobTile(opposite('move', 'mirror')), cuts: 4, pan: { x: 0.3, y: -0.2 } });
		const h = render({ initialFingers: tileFingers(tile), initialGridSize: tileGrid(tile), initialWeaveParity: weaveParityOf(tile) });
		const opened = JSON.stringify(h.fingers);
		await vi.waitFor(() => expect(chosenType(h)).toBe('Moved and mirrored'));
		expect(chosenTab(h)).toBe('Escher');
		// taken up as it is: not one cut changed
		expect(JSON.stringify(h.fingers)).toBe(opened);
	});

	it('adds a node to every copy of a curve double-clicked, though the second click lands on a handle of the curve', async () => {
		const tile = ruleStart(opposite('move', 'move'), 4);
		const h = render({ initialFingers: tileFingers(tile), initialGridSize: tileGrid(tile), initialWeaveParity: weaveParityOf(tile), initialPattern: savedPattern(tile) });
		await vi.waitFor(() => expect(chosenType(h)).toBe('Moved'));
		const counts = () => h.fingers.filter((f) => /^[LR]-[1-4]$/.test(f.id)).map((f) => `${f.id}:${f.segments.length}`);
		expect(counts()).toEqual(['L-1:5', 'L-2:5', 'L-3:5', 'L-4:5', 'R-1:5', 'R-2:5', 'R-3:5', 'R-4:5']);
		// a point on the bent curve of L-2's second stretch
		const seg = h.fingers.find((f) => f.id === 'L-2')!.segments[1]!;
		const at = bezierAt(seg, 0.55);
		send(h.path('L-2'), 'pointerdown', at);
		send(h.svg, 'pointerup', at);
		// the first click selected the cut and showed its handles; the second lands on one
		const handle = h.target.querySelector('circle[style*="cursor: pointer"]')!;
		send(handle, 'pointerdown', at);
		send(h.svg, 'pointerup', at);
		expect(counts()).toEqual(['L-1:10', 'L-2:10', 'L-3:10', 'L-4:10', 'R-1:5', 'R-2:5', 'R-3:5', 'R-4:5']);
		expect(chosenType(h)).toBe('Moved');
		// the node selected is the one added, where it was put: in L-2's second stretch, after the node
		// the first stretch got too
		const nodes = h.fingers.find((f) => f.id === 'L-2')!.segments.map((s) => s.p0);
		const selected = [...h.handles()].findIndex((el) => el.getAttribute('fill') === '#ffcc00');
		expect(selected).toBe(3);
		expect(Math.hypot(nodes[3]!.x - at.x, nodes[3]!.y - at.y)).toBeLessThan(1);
		// the curve is as it was, the node a smooth one on it
		const [before, after] = h.fingers.find((f) => f.id === 'L-2')!.segments.slice(2, 4);
		for (const k of [0.25, 0.5, 0.75]) {
			const p = bezierAt(before!, k);
			const q = bezierAt(seg, 0.55 * k);
			expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeLessThan(1e-3);
			const r = bezierAt(after!, k);
			const w = bezierAt(seg, 0.55 + 0.45 * k);
			expect(Math.hypot(r.x - w.x, r.y - w.y)).toBeLessThan(1e-3);
		}
		expect(pressed(h, 'Smooth node')).toBe(true);
		// a double-click both of whose clicks land on a handle lying on the curve adds a node too
		const onTheCurve = [...h.target.querySelectorAll('circle[data-grab-handle]')].find((c) => {
			const p = { x: Number(c.getAttribute('cx')), y: Number(c.getAttribute('cy')) };
			return h.fingers.find((f) => f.id === 'L-2')!.segments.some((s) => closestPointOnBezier(s, p).distance < 0.5);
		})!;
		const there = { x: Number(onTheCurve.getAttribute('cx')), y: Number(onTheCurve.getAttribute('cy')) };
		for (let i = 0; i < 2; i++) {
			send(onTheCurve, 'pointerdown', there);
			send(h.svg, 'pointerup', there);
		}
		expect(counts()).toEqual(['L-1:15', 'L-2:15', 'L-3:15', 'L-4:15', 'R-1:5', 'R-2:5', 'R-3:5', 'R-4:5']);
	});

	it('turns the node type buttons off for a black point, a corner of the tile, whose handles move apart already', async () => {
		const tile = { ...knobTile(opposite('move', 'move')), cuts: 3 };
		const h = render({ initialFingers: tileFingers(tile), initialGridSize: tileGrid(tile), initialWeaveParity: weaveParityOf(tile), initialPattern: savedPattern(tile) });
		await vi.waitFor(() => expect(chosenType(h)).toBe('Moved'));
		const at = bezierAt(h.fingers.find((f) => f.id === 'L-2')!.segments[1]!, 0.5);
		send(h.path('L-2'), 'pointerdown', at);
		send(h.svg, 'pointerup', at);
		const black = [...h.handles()].find((el) => el.getAttribute('fill') === '#1e2a25')!;
		const p = { x: Number(black.getAttribute('x')) + Number(black.getAttribute('width')) / 2, y: Number(black.getAttribute('y')) + Number(black.getAttribute('height')) / 2 };
		send(black, 'pointerdown', p);
		send(h.svg, 'pointerup', p);
		for (const label of ['Corner node', 'Smooth node', 'Symmetric node', 'Curve node']) {
			expect(h.button(label).disabled).toBe(true);
			expect(h.button(label).getAttribute('aria-pressed')).not.toBe('true');
		}
		// and a node of the curve has them again
		const node = [...h.handles()].find((el) => el.getAttribute('fill') === '#fff')!;
		const q = { x: Number(node.getAttribute('x')) + Number(node.getAttribute('width')) / 2, y: Number(node.getAttribute('y')) + Number(node.getAttribute('height')) / 2 };
		send(node, 'pointerdown', q);
		send(h.svg, 'pointerup', q);
		expect(h.button('Corner node').disabled).toBe(false);
	});

	it('keeps a node made a corner a corner in every copy, though the pattern is then moved, and its handles then move apart', async () => {
		const tile = ruleStart(opposite('move', 'move'), 4);
		const h = render({ initialFingers: tileFingers(tile), initialGridSize: tileGrid(tile), initialWeaveParity: weaveParityOf(tile), initialPattern: savedPattern(tile) });
		await vi.waitFor(() => expect(chosenType(h)).toBe('Moved'));
		// a smooth node added to the bent curve of L-2's second stretch, its handles in line
		const seg = h.fingers.find((f) => f.id === 'L-2')!.segments[1]!;
		const at = bezierAt(seg, 0.5);
		const second = bezierAt(seg, 0.55);
		send(h.path('L-2'), 'pointerdown', at);
		send(h.svg, 'pointerup', at);
		send(h.path('L-2'), 'pointerdown', second);
		send(h.svg, 'pointerup', second);
		expect(pressed(h, 'Smooth node')).toBe(true);
		const selected = () => [...h.handles()].findIndex((el) => el.getAttribute('fill') === '#ffcc00');
		const node = selected();
		h.button('Corner node').click();
		flushSync();
		expect(pressed(h, 'Corner node')).toBe(true);
		// the pattern moved by its edge: every cut made again, the node still a corner, in every copy
		const edge = h.fingers.find((f) => f.id === 'L-0')!.segments[0]!.p3;
		send(h.path('L-0'), 'pointerdown', edge);
		send(h.svg, 'pointermove', { x: edge.x + 6, y: edge.y + 3 });
		send(h.svg, 'pointerup', { x: edge.x + 6, y: edge.y + 3 });
		const types = (id: string) => h.fingers.find((f) => f.id === id)!.nodeTypes ?? {};
		// every left-lobe cut carries the curve: the node is a corner on each
		for (const id of ['L-1', 'L-2', 'L-3']) expect(types(id)[String(node)], id).toBe('corner');
		// chosen again, it is a corner, and one handle dragged leaves the other where it was
		const corner = h.fingers.find((f) => f.id === 'L-2')!.segments;
		send(h.path('L-2'), 'pointerdown', bezierAt(corner[node - 1]!, 0.5));
		send(h.svg, 'pointerup', bezierAt(corner[node - 1]!, 0.5));
		expect(types('L-2')[String(node)]).toBe('corner');
	});

	it('adds a corner to a straight piece, which Smooth node gives handles that a drag keeps in line', async () => {
		const tile = ruleStart(opposite('move', 'move'), 4);
		const h = render({ initialFingers: tileFingers(tile), initialGridSize: tileGrid(tile), initialWeaveParity: weaveParityOf(tile), initialPattern: savedPattern(tile) });
		await vi.waitFor(() => expect(chosenType(h)).toBe('Moved'));
		// L-2's second stretch made straight: its piece is chosen by a click on it
		const seg = () => h.fingers.find((f) => f.id === 'L-2')!.segments[1]!;
		const on = bezierAt(seg(), 0.5);
		send(h.path('L-2'), 'pointerdown', on);
		send(h.svg, 'pointerup', on);
		h.button('Straight segment').click();
		flushSync();
		const near = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y) < 1e-6;
		const straight = seg();
		expect(near(straight.p1, straight.p0) && near(straight.p2, straight.p3)).toBe(true);
		// a double-click on it, away from the first click and from its nodes (a press within 8 px of one
		// takes hold of the node), adds a corner with no handles of its own
		const at = bezierAt(straight, 0.3);
		for (let i = 0; i < 2; i++) {
			send(h.path('L-2'), 'pointerdown', at);
			send(h.svg, 'pointerup', at);
		}
		expect(pressed(h, 'Corner node')).toBe(true);
		// the pieces on either side of the node selected, the one added (every copy of the curve has one)
		const selected = () => [...h.handles()].findIndex((el) => el.getAttribute('fill') === '#ffcc00');
		const around = () => h.fingers.find((f) => f.id === 'L-2')!.segments.slice(selected() - 1, selected() + 1);
		expect(Math.hypot(around()[1]!.p0.x - at.x, around()[1]!.p0.y - at.y)).toBeLessThan(1);
		expect(near(around()[0]!.p2, around()[0]!.p3) && near(around()[1]!.p1, around()[1]!.p0)).toBe(true);
		// Smooth node gives it handles, in line
		h.button('Smooth node').click();
		flushSync();
		const inLine = () => {
			const [a, b] = around();
			const node = b!.p0;
			const u = { x: a!.p2.x - node.x, y: a!.p2.y - node.y };
			const v = { x: b!.p1.x - node.x, y: b!.p1.y - node.y };
			return { lengths: [Math.hypot(u.x, u.y), Math.hypot(v.x, v.y)], cross: (u.x * v.y - u.y * v.x) / (Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y)), dot: u.x * v.x + u.y * v.y };
		};
		expect(Math.min(...inLine().lengths)).toBeGreaterThan(1);
		expect(Math.abs(inLine().cross)).toBeLessThan(1e-6);
		expect(inLine().dot).toBeLessThan(0);
		// and the node dragged off the line stays smooth, its handles still in line
		const node = around()[1]!.p0;
		send(h.handles()[selected()]!, 'pointerdown', node);
		send(h.svg, 'pointermove', { x: node.x + 4, y: node.y - 6 });
		send(h.svg, 'pointerup', { x: node.x + 4, y: node.y - 6 });
		expect(Math.abs(inLine().cross)).toBeLessThan(1e-6);
		expect(pressed(h, 'Smooth node')).toBe(true);
	});

	it('starts the tile over as its type starts, at its size, which Fortryd takes back', async () => {
		const tile = { ...knobTile(opposite('move', 'turn')), cuts: 4 };
		const h = render({ initialFingers: tileFingers(tile), initialGridSize: tileGrid(tile), initialWeaveParity: weaveParityOf(tile), initialPattern: savedPattern(tile) });
		await vi.waitFor(() => expect(chosenType(h)).toBe('Moved and half turn'));
		const knobs = JSON.stringify(h.fingers);
		h.target.querySelector<HTMLButtonElement>('.escher-tab .restart')!.click();
		flushSync();
		expect(cutsOf(h.fingers)).toBe(cutsOf(tileFingers(restartedTile(tile))));
		expect(chosenType(h)).toBe('Moved and half turn');
		h.button('Undo').click();
		flushSync();
		expect(JSON.stringify(h.fingers)).toBe(knobs);
		// on a tile that is its start already, it changes nothing and leaves nothing to undo
		h.button('Redo').click();
		flushSync();
		const started = JSON.stringify(h.fingers);
		h.target.querySelector<HTMLButtonElement>('.escher-tab .restart')!.click();
		flushSync();
		expect(JSON.stringify(h.fingers)).toBe(started);
		h.button('Undo').click();
		flushSync();
		expect(JSON.stringify(h.fingers)).toBe(knobs);
		expect(h.button('Undo').disabled).toBe(true);
	});

	it('drags the same node of a moved pattern on, though the edge cuts more of a curve before it into the cut on the way', async () => {
		// The type's start with a node added in the middle of every piece. Dragging node 10 of R-1 lets
		// the edge show more of the curve before it: from the second step on, the cut made again has
		// the node as node 11.
		const start = ruleStart(opposite('turn', 'move'), 4);
		const noded = { ...start, curves: Object.fromEntries(Object.entries(start.curves).map(([key, curve]) => [key, curve!.flatMap((s) => splitBezierAt(s, 0.5))])) };
		const tile = fitLines({ ...noded, pan: { x: 0.37, y: -0.21 } });
		const h = render({ initialFingers: tileFingers(tile), initialGridSize: tileGrid(tile), initialWeaveParity: weaveParityOf(tile), initialPattern: savedPattern(tile) });
		await vi.waitFor(() => expect(h.target.querySelector('.rule-templates')).not.toBeNull());
		const nodes = () => h.fingers.find((f) => f.id === 'R-1')!.segments.map((s) => s.p0);
		send(h.path('R-1'), 'pointerdown', nodes()[5]!);
		send(h.svg, 'pointerup', nodes()[5]!);
		const from = nodes()[10]!;
		send(h.handles()[10]!, 'pointerdown', from);
		let pointer = from;
		for (let step = 1; step <= 3; step++) {
			pointer = { x: from.x - 1.5 * step, y: from.y + step };
			send(h.svg, 'pointermove', pointer);
			// The dragged node is under the pointer, and still the one selected.
			const at = nodes().findIndex((p) => Math.hypot(p.x - pointer.x, p.y - pointer.y) < 1e-6);
			expect(at, `step ${step}`).toBe(step === 1 ? 10 : 11);
			expect(h.handles()[at]!.getAttribute('fill'), `step ${step}`).toBe('#ffcc00');
		}
		send(h.svg, 'pointerup', pointer);
	});
});

describe('node types', () => {
	it('give a node without handles its handles when it is made smooth', () => {
		// R-1 a straight line without handles
		const cuts = createDefaultFingers({ x: 3, y: 3 }).map((f) => {
			if (f.id !== 'R-1') return f;
			const { p0, p3 } = f.segments[0]!;
			return { ...f, segments: [{ p0, p1: { ...p0 }, p2: { ...p3 }, p3 }] };
		});
		const h = render({ initialFingers: cuts, initialGridSize: { x: 3, y: 3 } });
		const at = midpoint(h.fingers.find((f) => f.id === 'R-1')!);
		for (let i = 0; i < 2; i++) {
			send(h.path('R-1'), 'pointerdown', at);
			send(h.svg, 'pointerup', at);
		}
		const handleLengths = () => {
			const [a, b] = h.fingers.find((f) => f.id === 'R-1')!.segments;
			return [Math.hypot(a!.p2.x - a!.p3.x, a!.p2.y - a!.p3.y), Math.hypot(b!.p1.x - b!.p0.x, b!.p1.y - b!.p0.y)];
		};
		// a node added to a straight cut has no handles
		expect(handleLengths()).toEqual([0, 0]);
		h.button('Smooth node').click();
		flushSync();
		expect(Math.min(...handleLengths())).toBeGreaterThan(1);
	});
});

describe('the symmetry rows', () => {
	const row = (h: ReturnType<typeof render>, name: string, mode: string) =>
		h.target.querySelector<HTMLButtonElement>(`[aria-label="${name}"] [title="${mode}"]`)!;
	const chosen = (h: ReturnType<typeof render>, name: string) => h.target.querySelector(`[aria-label="${name}"] [data-state="on"]`)?.getAttribute('title');

	it('are not turned on where the copies would make a red cut, and say why', () => {
		const first = render();
		// L-1 drawn straight, a unit above the middle: its mirror image in the lobe would lie a unit below
		const middle = (first.fingers.find((f) => f.id === 'L-0')!.segments[0]!.p0.y + first.fingers.find((f) => f.id === 'L-3')!.segments[0]!.p0.y) / 2;
		const cuts = first.fingers.map((f) => {
			if (f.id !== 'L-1') return f;
			const seg = f.segments[0]!;
			const a = { x: seg.p0.x, y: middle - 1 };
			const b = { x: f.segments.at(-1)!.p3.x, y: middle - 1 };
			return { ...f, segments: [{ p0: a, p1: a, p2: b, p3: b }] };
		});
		const h = render({ initialFingers: cuts, initialGridSize: { x: 3, y: 3 } });
		const opened = JSON.stringify(h.fingers);
		row(h, 'Symmetry of the curves in each lobe', 'Mirrored: one side mirrors the other').click();
		flushSync();
		expect(JSON.stringify(h.fingers)).toBe(opened);
		expect(chosen(h, 'Symmetry of the curves in each lobe')).toBe('Free: each shaped on its own');
		expect(h.target.querySelector('.drag-stop')?.textContent).toContain("can't be turned on");
		expect(h.button('Undo').disabled).toBe(true);
	});

	it('are no Fortryd step where the cuts keep to them already', () => {
		const h = render();
		row(h, 'Symmetry of the curves in each lobe', 'Mirrored: one side mirrors the other').click();
		flushSync();
		const once = JSON.stringify(h.fingers);
		const undoable = !h.button('Undo').disabled;
		// the same again: off, and on
		row(h, 'Symmetry of the curves in each lobe', 'Free: each shaped on its own').click();
		flushSync();
		row(h, 'Symmetry of the curves in each lobe', 'Mirrored: one side mirrors the other').click();
		flushSync();
		expect(JSON.stringify(h.fingers)).toBe(once);
		h.button('Undo').click();
		flushSync();
		// one Fortryd step back to before the first time, or none at all where that changed nothing either
		expect(h.button('Undo').disabled).toBe(true);
		expect(undoable || JSON.stringify(h.fingers) === once).toBe(true);
	});

	it('turned on, copy one side of each pair onto the other, in one Fortryd step that takes the row back too', () => {
		const h = render();
		// R-1 bent by a node dragged aside: the lobes no longer mirror each other
		const at = midpoint(h.fingers.find((f) => f.id === 'R-1')!);
		for (let i = 0; i < 2; i++) {
			send(h.path('R-1'), 'pointerdown', at);
			send(h.svg, 'pointerup', at);
		}
		const node = h.fingers.find((f) => f.id === 'R-1')!.segments[1]!.p0;
		send(h.handles()[1]!, 'pointerdown', node);
		send(h.svg, 'pointermove', { x: node.x + 12, y: node.y });
		send(h.svg, 'pointerup', { x: node.x + 12, y: node.y });
		const drawn = JSON.stringify(h.fingers);
		row(h, 'Symmetry between the two lobes', 'Mirrored: one side mirrors the other').click();
		flushSync();
		expect(chosen(h, 'Symmetry between the two lobes')).toBe('Mirrored: one side mirrors the other');
		expect(JSON.stringify(h.fingers)).not.toBe(drawn);
		// the left lobe's cuts copied onto the right's: R-1 is L-1's image, its node gone
		expect(h.fingers.find((f) => f.id === 'R-1')!.segments).toHaveLength(1);
		h.button('Undo').click();
		flushSync();
		expect(JSON.stringify(h.fingers)).toBe(drawn);
		expect(chosen(h, 'Symmetry between the two lobes')).toBe('Free: each shaped on its own');
		h.button('Redo').click();
		flushSync();
		expect(chosen(h, 'Symmetry between the two lobes')).toBe('Mirrored: one side mirrors the other');
		// turned off again: no cut changes
		const mirrored = JSON.stringify(h.fingers);
		row(h, 'Symmetry between the two lobes', 'Free: each shaped on its own').click();
		flushSync();
		expect(JSON.stringify(h.fingers)).toBe(mirrored);
	});

	it("give a node type to the node's copies too", () => {
		const h = render();
		row(h, 'Symmetry between the two lobes', 'Mirrored: one side mirrors the other').click();
		flushSync();
		const at = midpoint(h.fingers.find((f) => f.id === 'R-1')!);
		for (let i = 0; i < 2; i++) {
			send(h.path('R-1'), 'pointerdown', at);
			send(h.svg, 'pointerup', at);
		}
		const withNode = () => h.fingers.filter((f) => f.segments.length === 2);
		expect(withNode().length).toBe(2);
		h.button('Smooth node').click();
		flushSync();
		for (const f of withNode()) {
			expect(f.nodeTypes?.['1'], f.id).toBe('smooth');
			const [a, b] = f.segments as [Finger['segments'][number], Finger['segments'][number]];
			const node = b.p0;
			const u = { x: a.p2.x - node.x, y: a.p2.y - node.y };
			const v = { x: b.p1.x - node.x, y: b.p1.y - node.y };
			expect(Math.min(Math.hypot(u.x, u.y), Math.hypot(v.x, v.y)), f.id).toBeGreaterThan(1);
			expect(Math.abs(u.x * v.y - u.y * v.x) / (Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y)), f.id).toBeLessThan(1e-6);
		}
	});

	it("keep a button's edit to a cut's second half, and make the first half its mirror image", () => {
		const h = render();
		row(h, 'Symmetry of each curve', 'Mirrored: one side mirrors the other').click();
		flushSync();
		const cut = () => h.fingers.find((f) => f.id === 'R-1')!;
		// a double-click adds a node in the middle, and then one near the start adds its mirror image too
		const doubleClick = (at: Vec) => {
			for (let i = 0; i < 2; i++) {
				send(h.path('R-1'), 'pointerdown', at);
				send(h.svg, 'pointerup', at);
			}
		};
		doubleClick(bezierAt(cut().segments[0]!, 0.5));
		send(h.svg, 'pointerdown', { x: 0, y: 0 });
		send(h.svg, 'pointerup', { x: 0, y: 0 });
		doubleClick(bezierAt(cut().segments[0]!, 0.3));
		expect(cut().segments).toHaveLength(4);
		const handles = (k: number) => {
			const s = cut().segments[k]!;
			return [Math.hypot(s.p1.x - s.p0.x, s.p1.y - s.p0.y), Math.hypot(s.p2.x - s.p3.x, s.p2.y - s.p3.y)];
		};
		expect(Math.max(...handles(3))).toBeGreaterThan(1);
		// the last segment, chosen by its two nodes, made straight
		const nodes = () => [cut().segments[0]!.p0, ...cut().segments.map((s) => s.p3)];
		send(h.handles()[3]!, 'pointerdown', nodes()[3]!);
		send(h.svg, 'pointerup', nodes()[3]!);
		send(h.handles()[4]!, 'pointerdown', nodes()[4]!, true);
		send(h.svg, 'pointerup', nodes()[4]!);
		h.button('Straight segment').click();
		flushSync();
		expect(handles(3)).toEqual([0, 0]);
		expect(handles(0)).toEqual([0, 0]);
		// and curved again, the same
		h.button('Curved segment').click();
		flushSync();
		expect(Math.min(...handles(3))).toBeGreaterThan(1);
		expect(handles(0)[0]).toBeCloseTo(handles(3)[1]);
		expect(handles(0)[1]).toBeCloseTo(handles(3)[0]);
	});
});

describe('snapping to the other lobe', () => {
	it("meets a node's own image halfway, on the middle, where the lobes are mirrored, rather than trading places with it", () => {
		const h = render();
		h.target.querySelector<HTMLButtonElement>('[aria-label="Symmetry between the two lobes"] [title="Mirrored: one side mirrors the other"]')!.click();
		flushSync();
		h.target.querySelector<HTMLInputElement>('label[title^="A point you drag lands"] input')!.click();
		flushSync();
		// a node in the middle of L-1, its image added to its mate in the other lobe
		const at = bezierAt(h.fingers.find((f) => f.id === 'L-1')!.segments[0]!, 0.5);
		for (let i = 0; i < 2; i++) {
			send(h.path('L-1'), 'pointerdown', at);
			send(h.svg, 'pointerup', at);
		}
		const node = () => h.fingers.find((f) => f.id === 'L-1')!.segments[1]!.p0;
		const { left, top, width, height } = getCenteredRectParams(h.gridSize);
		// how far a point lies off the middle, the line the mirror keeps
		const off = (p: Vec) => (p.x - left) / width - (p.y - top) / height;
		expect(Math.abs(off(node()))).toBeGreaterThan(0.1);
		const start = node();
		send(h.handles()[1]!, 'pointerdown', start);
		// dragged along, a few pixels from the middle: its image is as near, and the two meet between
		const seen: Vec[] = [];
		for (const k of [0, 1, 2, 3, 4, 5]) {
			const u = 0.45 + k * 0.01;
			const pointer = { x: left + u * width + 3, y: top + u * height - 3 };
			send(h.svg, 'pointermove', pointer);
			seen.push({ ...node() });
		}
		send(h.svg, 'pointerup', seen.at(-1)!);
		for (const p of seen) expect(Math.abs(off(p))).toBeLessThan(1e-6);
		// and each step forward, never back and forth
		for (let k = 1; k < seen.length; k++) expect(seen[k]!.x).toBeGreaterThan(seen[k - 1]!.x);
	});

	it('meets the image it has by all three symmetries together, on the line across, in the star (the node by the heart\'s side corner)', () => {
		const { fingers: star, gridSize, weaveParity } = parseHeartFromSVG(starSvg, 'stjerne.svg')!;
		const h = render({ initialFingers: star, initialGridSize: gridSize, initialWeaveParity: weaveParity });
		h.target.querySelector<HTMLInputElement>('label[title^="A point you drag lands"] input')!.click();
		flushSync();
		const { left, right, top, bottom, width } = getCenteredRectParams(h.gridSize);
		const nodes = (id: string) => h.fingers.find((f) => f.id === id)!.segments.slice(1).map((s) => s.p0);
		const cut = h.fingers.find((f) => f.id === 'L-1')!;
		for (const type of ['pointerdown', 'pointerup']) send(type === 'pointerdown' ? h.path('L-1') : h.svg, type, bezierAt(cut.segments[0]!, 0.5));
		const index = nodes('L-1').findIndex((p) => Math.abs((right - p.x) - (p.y - top)) < 0.02 * width);
		expect(index).toBeGreaterThanOrEqual(0);
		const start = nodes('L-1')[index]!;
		// its image is a hair away, over the line across, and in the other lobe
		const across = (p: Vec): Vec => ({ x: left + bottom - p.y, y: top + right - p.x });
		const nearest = (p: Vec) => Math.min(...h.fingers.filter((f) => f.lobe === 'right').flatMap((f) => nodes(f.id)).map((q) => Math.hypot(q.x - p.x, q.y - p.y)));
		expect(nearest(across(start))).toBeLessThan(0.01);
		expect(nearest(start)).toBeGreaterThan(0.1);
		send(h.handles()[index + 1]!, 'pointerdown', start);
		for (const [dx, dy] of [[0.3, 0.2], [1, 1], [2, 1], [3, 5], [-2, 1]]) {
			send(h.svg, 'pointermove', { x: start.x + dx!, y: start.y + dy! });
			const now = nodes('L-1')[index]!;
			expect(nearest(now)).toBeLessThan(1e-6);
			expect((right - now.x) - (now.y - top)).toBeCloseTo(0, 6);
		}
		send(h.svg, 'pointerup', start);
	});
});

/** Press a segment of one of the three symmetry rows. */
function setRow(h: ReturnType<typeof render>, row: string, mode: 'Mirrored' | 'Turned') {
	h.target.querySelector<HTMLButtonElement>(`[aria-label="${row}"] [title^="${mode}"]`)!.click();
	flushSync();
}
const IN_LOBE = 'Symmetry of the curves in each lobe', BETWEEN = 'Symmetry between the two lobes';

describe('a node double-clicked onto a bent cut', () => {
	/** A 3 × 3 heart, L-1 bent: an S, its own image by a half turn; an arch, its own mirror image; or neither. */
	const withBent = (p2: number) => createDefaultFingers({ x: 3, y: 3 }).map((f) => {
		if (f.id !== 'L-1') return f;
		const seg = structuredClone(f.segments[0]!);
		seg.p1.y = seg.p0.y + 9;
		seg.p2.y = seg.p3.y + p2;
		return { ...f, segments: [seg] };
	});
	const doubleClick = (h: ReturnType<typeof render>, p: Vec) => {
		for (let i = 0; i < 2; i++) {
			send(h.path('L-1'), 'pointerdown', p);
			send(h.svg, 'pointerup', p);
		}
	};
	const cut = (h: ReturnType<typeof render>) => h.fingers.find((f) => f.id === 'L-1')!.segments;
	/** How far the cut `now` strays from the cut `was`, taken as short straight lines. */
	const strays = (now: Finger['segments'], was: Finger['segments']) => {
		const line = was.flatMap((w) => Array.from({ length: 201 }, (_, k) => bezierAt(w, k / 200)));
		const toLine = (p: Vec) => Math.min(...line.slice(1).map((b, k) => {
			const a = line[k]!, x = b.x - a.x, y = b.y - a.y;
			const t = Math.min(1, Math.max(0, ((p.x - a.x) * x + (p.y - a.y) * y) / (x * x + y * y || 1)));
			return Math.hypot(p.x - a.x - t * x, p.y - a.y - t * y);
		}));
		return Math.max(...now.flatMap((s) => [0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => toLine(bezierAt(s, t)))));
	};

	it.each([
		['free', 4, null],
		['turned onto itself', -9, 'Turned'],
		['mirrored onto itself', 9, 'Mirrored']
	] as const)('leaves the curve as it was, again and again: the cut %s', (_, p2, mode) => {
		const h = render({ initialFingers: withBent(p2), initialGridSize: { x: 3, y: 3 } });
		if (mode) setRow(h, 'Symmetry of each curve', mode);
		const was = structuredClone(cut(h));
		expect(Math.abs(was[0]!.p1.y - was[0]!.p0.y)).toBeGreaterThan(5);
		doubleClick(h, bezierAt(was[0]!, 0.5));
		expect(cut(h)).toHaveLength(2);
		expect(strays(cut(h), was)).toBeLessThan(0.01);
		expect(h.button('Smooth node').getAttribute('aria-pressed')).toBe('true');
		// near the middle node too, with a symmetry the node's mate on the other side
		doubleClick(h, bezierAt(cut(h)[0]!, 0.6));
		expect(cut(h)).toHaveLength(mode ? 4 : 3);
		expect(strays(cut(h), was)).toBeLessThan(0.01);
		// deleted again, the node leaves the curve as it was too
		window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete' }));
		flushSync();
		expect(cut(h)).toHaveLength(2);
		expect(strays(cut(h), was)).toBeLessThan(0.01);
	});
});

describe('a cut dragged with "Bend a curve when you drag it" on', () => {
	const option = (h: ReturnType<typeof render>) =>
		[...h.target.querySelectorAll('label.checkbox')].find((l) => l.textContent?.includes('Bend a curve'))?.querySelector('input');

	it('bends where it is held, its ends where they were, in one Fortryd step, and moves whole again with it off', () => {
		const h = render();
		const cut = () => h.fingers.find((f) => f.id === 'L-1')!.segments[0]!;
		const opened = JSON.stringify(h.fingers);
		const was = structuredClone(cut());
		const drag = (by: Vec, t: number) => {
			const from = bezierAt(cut(), t);
			send(h.path('L-1'), 'pointerdown', from);
			for (const part of [0.5, 1]) send(h.svg, 'pointermove', { x: from.x + by.x * part, y: from.y + by.y * part });
			send(h.svg, 'pointerup', { x: from.x + by.x, y: from.y + by.y });
			return { x: from.x + by.x, y: from.y + by.y };
		};
		option(h)!.click();
		flushSync();
		const to = drag({ x: 0, y: -14 }, 0.5);
		expect(cut().p0).toEqual(was.p0);
		expect(cut().p3).toEqual(was.p3);
		expect(closestPointOnBezier(cut(), to).distance).toBeLessThan(0.5);
		h.button('Undo').click();
		flushSync();
		expect(JSON.stringify(h.fingers)).toBe(opened);
		option(h)!.click();
		flushSync();
		// (held elsewhere, clear of the handles: at the same place so soon it would be a double-click)
		drag({ x: 0, y: -14 }, 0.15);
		expect(cut().p0.y).toBeCloseTo(was.p0.y - 14, 3);
	});

	it('stops short of the next cut, and says why', () => {
		const h = render();
		option(h)!.click();
		flushSync();
		const from = bezierAt(h.fingers.find((f) => f.id === 'L-1')!.segments[0]!, 0.5);
		send(h.path('L-1'), 'pointerdown', from);
		send(h.svg, 'pointermove', { x: from.x, y: from.y + 100 });
		expect(h.target.querySelector('.drag-stop')?.textContent).toContain('Stopped');
		send(h.svg, 'pointerup', { x: from.x, y: from.y + 100 });
		const middle = bezierAt(h.fingers.find((f) => f.id === 'L-1')!.segments[0]!, 0.5).y;
		expect(middle).toBeGreaterThan(from.y + 10);
		expect(middle).toBeLessThan(from.y + 80);
	});
});

describe('Shift and Alt held in a drag', () => {
	/** L-1 with a smooth node in its middle, chosen; its default symmetries off unless `within`. */
	const withNode = () => {
		const h = render({ initialFingers: createDefaultFingers({ x: 3, y: 3 }).map((f) => {
			if (f.id !== 'L-1') return f;
			const seg = structuredClone(f.segments[0]!);
			seg.p1.y = seg.p0.y + 9;
			seg.p2.y = seg.p3.y + 4;
			return { ...f, segments: [seg] };
		}), initialGridSize: { x: 3, y: 3 } });
		const at = bezierAt(h.fingers.find((f) => f.id === 'L-1')!.segments[0]!, 0.5);
		for (let i = 0; i < 2; i++) {
			send(h.path('L-1'), 'pointerdown', at);
			send(h.svg, 'pointerup', at);
		}
		return h;
	};
	const cut = (h: ReturnType<typeof render>) => h.fingers.find((f) => f.id === 'L-1')!;
	const grab = (h: ReturnType<typeof render>, p: Vec) => [...h.target.querySelectorAll('[data-grab-anchor], [data-grab-handle]')]
		.find((el) => {
			const of = (name: string) => Number(el.getAttribute(name) ?? 0);
			const at = el.tagName === 'circle' ? { x: of('cx'), y: of('cy') } : { x: of('x') + of('width') / 2, y: of('y') + of('height') / 2 };
			return Math.hypot(at.x - p.x, at.y - p.y) < 0.01;
		})!;
	const move = (h: ReturnType<typeof render>, p: Vec, keys: { shiftKey?: boolean; altKey?: boolean } = {}) => {
		h.svg.dispatchEvent(new PointerEvent('pointermove', { pointerId: 1, pointerType: 'mouse', buttons: 1, clientX: p.x, clientY: p.y, bubbles: true, ...keys }));
		flushSync();
	};
	const key = (type: 'keydown' | 'keyup', name: string, held: { shiftKey?: boolean; altKey?: boolean } = {}) => {
		window.dispatchEvent(new KeyboardEvent(type, { key: name, ...held }));
		flushSync();
	};

	it('Shift keeps a node to a straight line, from the moment it is pressed until it is let go', () => {
		const h = withNode();
		const from = { ...cut(h).segments[1]!.p0 };
		const to = { x: from.x + 9, y: from.y + 2 };
		send(grab(h, from), 'pointerdown', from);
		move(h, to);
		expect(cut(h).segments[1]!.p0.y).toBeCloseTo(from.y + 2, 6);
		key('keydown', 'Shift', { shiftKey: true });
		expect(cut(h).segments[1]!.p0.x).toBeCloseTo(from.x + 9, 6);
		expect(cut(h).segments[1]!.p0.y).toBeCloseTo(from.y, 6);
		move(h, { x: from.x + 6, y: from.y + 5 }, { shiftKey: true });
		expect(cut(h).segments[1]!.p0.x - from.x).toBeCloseTo(5.5, 6);
		expect(cut(h).segments[1]!.p0.y - from.y).toBeCloseTo(5.5, 6);
		key('keyup', 'Shift');
		expect(cut(h).segments[1]!.p0.y).toBeCloseTo(from.y + 5, 6);
		send(h.svg, 'pointerup', to);
	});

	it('Shift stops at the next cut without leaving the line', () => {
		const h = withNode();
		const from = { ...cut(h).segments[1]!.p0 };
		send(grab(h, from), 'pointerdown', from);
		move(h, { x: from.x + 10, y: from.y + 150 }, { shiftKey: true });
		const now = cut(h).segments[1]!.p0;
		expect(now.x).toBeCloseTo(from.x, 6);
		expect(now.y).toBeGreaterThan(from.y + 5);
		expect(now.y).toBeLessThan(from.y + 100);
		send(h.svg, 'pointerup', from);
	});

	it('a Shift-press on the chosen node drags it, and only a click takes it out of the choice', () => {
		const h = withNode();
		const from = { ...cut(h).segments[1]!.p0 };
		const smooth = () => h.button('Smooth node').getAttribute('aria-pressed');
		send(grab(h, from), 'pointerdown', from, true);
		move(h, { x: from.x + 9, y: from.y + 1 }, { shiftKey: true });
		send(h.svg, 'pointerup', from, true);
		expect(cut(h).segments[1]!.p0.x).toBeCloseTo(from.x + 9, 6);
		expect(smooth()).toBe('true');
		const now = { ...cut(h).segments[1]!.p0 };
		send(grab(h, now), 'pointerdown', now, true);
		send(h.svg, 'pointerup', now, true);
		expect(smooth()).toBe('false');
	});

	it('Shift turns a handle to the nearest straight way from its node', () => {
		const h = withNode();
		const { p0, p1 } = structuredClone(cut(h).segments[1]!);
		send(grab(h, p1), 'pointerdown', p1);
		move(h, { x: p1.x, y: p1.y + 1 }, { shiftKey: true });
		const now = cut(h).segments[1]!.p1;
		const angle = Math.atan2(now.y - p0.y, now.x - p0.x) / (Math.PI / 4);
		expect(angle).toBeCloseTo(Math.round(angle), 6);
		send(h.svg, 'pointerup', p1);
	});

	it.each([null, 'Mirrored', 'Turned'] as const)('Alt moves one handle alone and makes its node a corner, in one Fortryd step: each curve %s', (mode) => {
		const h = withNode();
		if (mode) {
			setRow(h, 'Symmetry of each curve', mode);
			// a node on one side, with an image on the other
			const at = bezierAt(cut(h).segments[0]!, 0.5);
			for (let i = 0; i < 2; i++) {
				send(h.path('L-1'), 'pointerdown', at);
				send(h.svg, 'pointerup', at);
			}
		}
		const was = structuredClone(cut(h));
		const n = was.segments.length;
		const { p1 } = was.segments[1]!;
		send(grab(h, p1), 'pointerdown', p1);
		const to = { x: p1.x, y: p1.y - 4 };
		move(h, to, { altKey: true });
		send(h.svg, 'pointerup', to);
		expect(cut(h).segments[1]!.p1.y).toBeCloseTo(to.y, 6);
		expect(cut(h).segments[0]!.p2).toEqual(was.segments[0]!.p2);
		expect(cut(h).nodeTypes?.['1']).toBe('corner');
		expect(cut(h).nodeTypes?.[String(n - 1)]).toBe('corner');
		if (mode) expect(cut(h).nodeTypes?.['2']).toBe(was.nodeTypes?.['2']);
		h.button('Undo').click();
		flushSync();
		expect(cut(h)).toEqual(was);
	});
});

describe('"Keep the picture" on the five-pointed star', () => {
	const design = parseHeartFromSVG(fiveStarSvg, '5star.svg')!;
	const opened = () => {
		const h = render({ initialFingers: design.fingers, initialGridSize: design.gridSize, initialWeaveParity: design.weaveParity });
		[...h.target.querySelectorAll('label.checkbox')].find((l) => l.textContent?.includes('Keep the picture'))!.querySelector('input')!.click();
		flushSync();
		return h;
	};
	const cut = (h: ReturnType<typeof render>, id: string) => h.fingers.find((f) => f.id === id)!;
	const inner = (h: ReturnType<typeof render>) => h.fingers.filter((f) => ![0, f.lobe === 'left' ? h.gridSize.y : h.gridSize.x].includes(Number(f.id.slice(2))));
	const tolerance = (h: ReturnType<typeof render>) => runTolerance(inferOverlapRect(h.fingers, h.gridSize).width);
	/** Node `node` of L-2, where a hidden cut ends. */
	const junction = (h: ReturnType<typeof render>, node = 3) => {
		const all = inner(h);
		const c = cut(h, 'L-2');
		const role = nodeRole(all, c, node, tolerance(h));
		if (role.kind !== 'end') throw new Error('no end');
		return { id: c.id, p: c.segments[node]!.p0, edge: edgeAlong(all, role.run, role.at, tolerance(h))!, other: role.run.b };
	};
	const press = (h: ReturnType<typeof render>, id: string, near: Vec) => {
		// The cut is chosen first, away from the node, which shows its nodes.
		const c = cut(h, id);
		const far = bezierAt(c.segments[c.segments.length - 1]!, 0.5);
		send(h.path(id), 'pointerdown', far);
		send(h.svg, 'pointerup', far);
		const grab = [...h.target.querySelectorAll('rect[data-grab-anchor]')].find((el) => {
			const of = (name: string) => Number(el.getAttribute(name));
			return Math.hypot(of('x') + of('width') / 2 - near.x, of('y') + of('height') / 2 - near.y) < 0.01;
		})!;
		send(grab, 'pointerdown', near);
	};
	const nodesAt = (f: Finger, p: Vec) => f.segments.filter((s) => Math.hypot(s.p3.x - p.x, s.p3.y - p.y) < 0.01).length;

	it('an end of a hidden cut slides along the edge under the pointer, both cuts with it, as one Fortryd step', () => {
		const h = opened();
		const before = JSON.stringify(h.fingers);
		const { id, p, edge, other } = junction(h);
		const to = pointAlong(edge, edge.here - 0.3);
		press(h, id, p);
		// pulled to beside the edge: the node stays on it
		const beside = { x: to.x + (p.y - to.y) * 0.1, y: to.y - (p.x - to.x) * 0.1 };
		send(h.svg, 'pointermove', beside);
		send(h.svg, 'pointerup', beside);
		// on the edge, as far that way as the next cuts let it
		const chosen = [...h.target.querySelectorAll('rect[data-grab-anchor][fill="#ffcc00"]')];
		expect(chosen).toHaveLength(1);
		const now = cut(h, id).segments[Number(chosen[0]!.getAttribute('data-grab-anchor'))]!.p0;
		expect(Math.hypot(now.x - p.x, now.y - p.y)).toBeGreaterThan(3);
		expect(Math.min(...edge.chain.segs.map((s) => closestPointOnBezier(s, now).distance))).toBeLessThan(0.3);
		expect(nodesAt(cut(h, other), now)).toBe(1);
		expect(nodesAt(cut(h, id), p) + nodesAt(cut(h, other), p)).toBeLessThan(2);
		expect(h.button('Corner node').getAttribute('aria-pressed')).toBe('true');
		h.button('Undo').click();
		flushSync();
		expect(JSON.stringify(h.fingers)).toBe(before);
	});

	it('brought back to where it was, the heart is as it was', () => {
		const h = opened();
		const before = h.fingers;
		const { id, p, edge } = junction(h);
		press(h, id, p);
		send(h.svg, 'pointermove', pointAlong(edge, edge.here - 0.3));
		expect(sameCuts(h.fingers, before)).toBe(false);
		send(h.svg, 'pointermove', p);
		send(h.svg, 'pointerup', p);
		expect(sameCuts(h.fingers, before)).toBe(true);
	});

	it('no cut turns red however far the end is pulled, the ones that follow included', () => {
		const h = opened();
		const { id, p, edge } = junction(h);
		press(h, id, p);
		for (const place of [0.2, 0.6, 0.95]) {
			const to = pointAlong(edge, edge.here - place);
			send(h.svg, 'pointermove', to);
			expect(redCount(h.fingers, h.gridSize)).toBe(redCount(design.fingers, design.gridSize));
		}
		send(h.svg, 'pointerup', p);
	});

	it('an end on the mirror between the lobes is held there, and the line says so', () => {
		const h = opened();
		const before = JSON.stringify(h.fingers);
		const { id, p, edge } = junction(h, 6);
		press(h, id, p);
		send(h.svg, 'pointermove', pointAlong(edge, edge.here - 0.3));
		expect(h.target.querySelector('.drag-stop')?.textContent).toContain('the symmetry holds the point');
		send(h.svg, 'pointerup', p);
		expect(JSON.stringify(h.fingers)).toBe(before);
	});

	it('Straight takes the handles from a straight piece that shows, slid or not', () => {
		const h = opened();
		const { id, p, edge } = junction(h);
		const to = pointAlong(edge, edge.here - 0.3);
		press(h, id, p);
		send(h.svg, 'pointermove', to);
		send(h.svg, 'pointerup', to);
		const all = inner(h), tol = tolerance(h), c = cut(h, id);
		const bare = (s: Finger['segments'][number]) => s.p1.x === s.p0.x && s.p1.y === s.p0.y && s.p2.x === s.p3.x && s.p2.y === s.p3.y;
		const shows = (k: number) => !runsOf(all, c, tol).some((r) => k >= r.a0.seg && k < r.a1.seg + r.a1.t);
		const k = c.segments.findIndex((s, k) => shows(k) && !bare(s));
		expect(k).toBeGreaterThanOrEqual(0);
		const mid = bezierAt(c.segments[k]!, 0.5);
		send(h.path(id), 'pointerdown', mid);
		send(h.svg, 'pointerup', mid);
		h.button('Straight segment').click();
		flushSync();
		expect(bare(cut(h, id).segments[k]!)).toBe(true);
		h.button('Undo').click();
		flushSync();
		expect(bare(cut(h, id).segments[k]!)).toBe(false);
	});

	it('a node that shows stays where it is, and the line above the heart says why', () => {
		const h = opened();
		const all = inner(h), tol = tolerance(h);
		const found = all.flatMap((c) => c.segments.flatMap((s, k) => (k > 0 && nodeRole(all, c, k, tol).kind === 'shown' ? [{ id: c.id, p: s.p0 }] : [])))[0]!;
		const before = JSON.stringify(h.fingers);
		press(h, found.id, found.p);
		send(h.svg, 'pointermove', { x: found.p.x + 9, y: found.p.y + 4 });
		expect(h.target.querySelector('.drag-stop')?.textContent).toContain('Keep the picture is on');
		send(h.svg, 'pointerup', { x: found.p.x + 9, y: found.p.y + 4 });
		expect(JSON.stringify(h.fingers)).toBe(before);
		expect(h.button('Undo').disabled).toBe(true);
	});

	it('a hidden piece dragged bends in both cuts, a point put in it moves in both', () => {
		const h = opened();
		const all = inner(h), tol = tolerance(h);
		const { id, other, at } = all.flatMap((c) => runsOf(all, c, tol).flatMap((run) => {
			const chain = runChain(all, run)!;
			const at = bezierAt(chain.segs[0]!, 0.5);
			const rect = getCenteredRectParams(h.gridSize);
			return Math.abs(at.x - rect.left - (at.y - rect.top)) > 20 && Math.hypot(chain.segs[0]!.p0.x - chain.segs[0]!.p3.x, chain.segs[0]!.p0.y - chain.segs[0]!.p3.y) > 40 ? [{ id: c.id, other: run.b, at }] : [];
		}))[0]!;
		const to = { x: at.x + 3, y: at.y + 2 };
		const off = (f: Finger, p: Vec) => Math.min(...f.segments.map((s) => closestPointOnBezier(s, p).distance));
		send(h.path(id), 'pointerdown', at);
		send(h.svg, 'pointermove', to);
		send(h.svg, 'pointerup', to);
		expect(off(cut(h, id), to)).toBeLessThan(0.5);
		expect(off(cut(h, other), to)).toBeLessThan(0.5);
		h.button('Undo').click();
		flushSync();
		// a double-click puts a point in it
		for (let i = 0; i < 2; i++) {
			send(h.path(id), 'pointerdown', at);
			send(h.svg, 'pointerup', at);
		}
		expect(nodesAt(cut(h, id), at)).toBe(1);
		const node = h.target.querySelectorAll('rect[data-grab-anchor][fill="#ffcc00"]');
		expect(node).toHaveLength(1);
		send(node[0]!, 'pointerdown', at);
		send(h.svg, 'pointermove', to);
		send(h.svg, 'pointerup', to);
		expect(nodesAt(cut(h, id), to)).toBe(1);
		expect(nodesAt(cut(h, other), to)).toBe(1);
		// and deleted, it goes from both
		window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete' }));
		flushSync();
		expect(nodesAt(cut(h, id), to)).toBe(0);
		expect(nodesAt(cut(h, other), to)).toBe(0);
	});
});

describe('several symmetries at once', () => {
	/** A 3 × 3 heart, every cut bent its own way. */
	const bent = () => createDefaultFingers({ x: 3, y: 3 }).map((f, i) => {
		if (/-[03]$/.test(f.id)) return f;
		const seg = structuredClone(f.segments[0]!), k = f.lobe === 'left' ? 'y' : 'x';
		seg.p1[k] += 5 + i * 2;
		seg.p2[k] -= 4 + i;
		return { ...f, segments: [seg] };
	});

	it.each((['Mirrored', 'Turned'] as const).flatMap((lobes) => (['Mirrored', 'Turned'] as const).map((lobe) => ({ lobes, lobe }))))(
		'all hold, whichever row is turned on first: lobes $lobes, curves of a lobe $lobe', ({ lobes, lobe }) => {
			const made = [[BETWEEN, IN_LOBE], [IN_LOBE, BETWEEN]].map((order) => {
				const h = render({ initialFingers: bent(), initialGridSize: { x: 3, y: 3 } });
				for (const row of order) setRow(h, row, row === BETWEEN ? lobes : lobe);
				return h.fingers;
			});
			for (const fingers of made) {
				// each cut's image by each row is a cut of the heart
				const rect = getCenteredRectParams({ x: 3, y: 3 });
				for (const f of fingers) {
					const index = Number(f.id.slice(2));
					for (const image of cutImages(rect, f.lobe, index, 3, lobe === 'Turned' ? 'anti' : 'sym', lobes === 'Turned' ? 'anti' : 'sym')) {
						const other = fingers.find((g) => g.id === `${image.lobe === 'left' ? 'L' : 'R'}-${image.index}`)!;
						const { p1 } = image.reversed ? { p1: other.segments[0]!.p2 } : other.segments[0]!;
						const at = image.map(f.segments[0]!.p1);
						expect(Math.hypot(at.x - p1.x, at.y - p1.y)).toBeLessThan(1e-6);
					}
				}
			}
			const at = (fingers: Finger[]) => fingers.flatMap((f) => Object.values(f.segments[0]!).flatMap((p) => [p.x, p.y]));
			at(made[0]!).forEach((v, i) => expect(v).toBeCloseTo(at(made[1]!)[i]!, 6));
		});

	const modes = [null, 'Mirrored', 'Turned'] as const;
	it.each(modes.flatMap((cut) => modes.flatMap((lobe) => modes.slice(1).map((lobes) => ({ cut, lobe, lobes })))))(
		'a snapping node stays put while the pointer does: curve $cut, lobe $lobe, lobes $lobes', ({ cut, lobe, lobes }) => {
			const h = render();
			if (cut) setRow(h, 'Symmetry of each curve', cut);
			if (lobe) setRow(h, IN_LOBE, lobe);
			setRow(h, BETWEEN, lobes!);
			h.target.querySelector<HTMLInputElement>('label[title^="A point you drag lands"] input')!.click();
			flushSync();
			const at = bezierAt(h.fingers.find((f) => f.id === 'L-1')!.segments[0]!, 0.3);
			for (let i = 0; i < 2; i++) {
				send(h.path('L-1'), 'pointerdown', at);
				send(h.svg, 'pointerup', at);
			}
			const nodes = () => h.fingers.find((f) => f.id === 'L-1')!.segments.slice(1).map((s) => s.p0);
			const off = nodes().map((p) => Math.hypot(p.x - at.x, p.y - at.y)), index = off.indexOf(Math.min(...off));
			const start = nodes()[index]!;
			send(h.handles()[index + 1]!, 'pointerdown', start);
			const { left, top, width } = getCenteredRectParams(h.gridSize);
			// along both diagonals, where images are met, a little off them, and past the centre
			for (const u of [0.25, 0.32, 0.4, 0.45]) for (const p of [{ x: u, y: u + 0.02 }, { x: 1 - u, y: u - 0.02 }, { x: 0.5, y: u }]) {
				const pointer = { x: left + p.x * width, y: top + p.y * width };
				send(h.svg, 'pointermove', pointer);
				const once = nodes()[index]!;
				for (let i = 0; i < 3; i++) {
					send(h.svg, 'pointermove', pointer);
					expect(Math.hypot(nodes()[index]!.x - once.x, nodes()[index]!.y - once.y)).toBeLessThan(0.1);
				}
			}
			send(h.svg, 'pointerup', start);
		});
});

describe('the route', () => {
	it("is told a drag's steps unsettled and what it made once, settled, as it is let go, and no step of a press that moves nothing", () => {
		const h = render();
		expect(h.told.map((t) => t.settled)).toEqual([true]);
		// a press on a cut that moves nothing, and a click on the empty canvas: no step of a drag told,
		// and the cuts as they were
		const opened = JSON.stringify(h.fingers);
		const at = midpoint(h.fingers.find((f) => f.id === 'R-1')!);
		send(h.path('R-1'), 'pointerdown', at);
		send(h.svg, 'pointerup', at);
		send(h.svg, 'pointerdown', { x: 0, y: 0 });
		send(h.svg, 'pointerup', { x: 0, y: 0 });
		expect(h.told.every((t) => t.settled && JSON.stringify(t.fingers) === opened)).toBe(true);
		// R-2 dragged in two steps: both told unsettled, and the cut as it was let go, settled
		const told = h.told.length;
		const was = h.fingers.find((f) => f.id === 'R-2')!.segments[0]!;
		const from = bezierAt(was, 0.25);
		send(h.path('R-2'), 'pointerdown', from);
		send(h.svg, 'pointermove', { x: from.x + 4, y: from.y });
		send(h.svg, 'pointermove', { x: from.x + 8, y: from.y });
		send(h.svg, 'pointerup', { x: from.x + 8, y: from.y });
		expect(h.told.slice(told).map((t) => t.settled)).toEqual([false, false, true]);
		expect(h.told.at(-1)!.fingers).toBe(h.fingers);
		expect(h.fingers.find((f) => f.id === 'R-2')!.segments[0]!.p0.x - was.p0.x).toBeCloseTo(8);
		// a button's edit is settled at once
		h.button('Undo').click();
		flushSync();
		expect(h.told.slice(told).map((t) => t.settled)).toEqual([false, false, true, true]);
		expect(JSON.stringify(h.fingers)).toBe(opened);
	});
});

describe('the cut under the pointer', () => {
	it('darkens all along, over the stripes where two cuts share a stroke too', () => {
		const h = render();
		h.path('R-1').dispatchEvent(new PointerEvent('pointerenter'));
		flushSync();
		const dark = [...h.svg.querySelectorAll('path[stroke="#000"][stroke-opacity="0.35"]')];
		expect(dark).toHaveLength(1);
		const overlay = h.svg.querySelector('.shared-cut-overlay')!;
		expect(overlay.compareDocumentPosition(dark[0]!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
		h.path('R-1').dispatchEvent(new PointerEvent('pointerleave'));
		flushSync();
		expect(h.svg.querySelectorAll('path[stroke="#000"][stroke-opacity="0.35"]')).toHaveLength(0);
	});
});

describe('the keys', () => {
	const key = (type: 'keydown' | 'keyup', k: string, shiftKey = false) => {
		window.dispatchEvent(new KeyboardEvent(type, { key: k, shiftKey }));
		flushSync();
	};

	it('move the chosen node a pixel a press with the arrows, ten with Shift, in one Fortryd step, and F and B step from node to node', () => {
		const h = render();
		const at = midpoint(h.fingers.find((f) => f.id === 'R-1')!);
		for (let i = 0; i < 2; i++) {
			send(h.path('R-1'), 'pointerdown', at);
			send(h.svg, 'pointerup', at);
		}
		const node = () => h.fingers.find((f) => f.id === 'R-1')!.segments[1]!.p0;
		const start = node();
		const opened = JSON.stringify(h.fingers);
		for (let i = 0; i < 3; i++) key('keydown', 'ArrowLeft');
		key('keydown', 'ArrowDown', true);
		key('keyup', 'ArrowDown');
		expect(node().x).toBeCloseTo(start.x - 3);
		expect(node().y).toBeCloseTo(start.y + 10);
		h.button('Undo').click();
		flushSync();
		expect(JSON.stringify(h.fingers)).toBe(opened);
		// F and B: the next node and the one before, round the cut
		const chosen = () => [...h.target.querySelectorAll('[data-grab-anchor]')].find((r) => r.getAttribute('fill') === '#ffcc00')?.getAttribute('data-grab-anchor');
		expect(chosen()).toBe('1');
		key('keydown', 'f');
		expect(chosen()).toBe('2');
		key('keydown', 'f');
		expect(chosen()).toBe('0');
		key('keydown', 'B');
		expect(chosen()).toBe('2');
	});
});

describe('a finger', () => {
	it('takes hold of the chosen cut\'s point nearest it, though it touches beside the point, which keeps that distance from it', () => {
		const h = render();
		const at = midpoint(h.fingers.find((f) => f.id === 'R-1')!);
		for (let i = 0; i < 2; i++) {
			send(h.path('R-1'), 'pointerdown', at);
			send(h.svg, 'pointerup', at);
		}
		const node = h.fingers.find((f) => f.id === 'R-1')!.segments[1]!.p0;
		// pressed 9 units beside the node, on the empty paper, and moved 12 down
		const beside = { x: node.x - 9, y: node.y };
		send(h.svg, 'pointerdown', beside, false, 'touch');
		send(h.svg, 'pointermove', { x: beside.x, y: beside.y + 12 }, false, 'touch');
		send(h.svg, 'pointerup', { x: beside.x, y: beside.y + 12 }, false, 'touch');
		const moved = h.fingers.find((f) => f.id === 'R-1')!.segments[1]!.p0;
		expect(moved.x).toBeCloseTo(node.x);
		expect(moved.y).toBeCloseTo(node.y + 12);
	});
});

describe('the Normal tab’s sizes and Start forfra', () => {
	const sizeButton = (h: ReturnType<typeof render>, n: number) =>
		[...h.target.querySelectorAll<HTMLButtonElement>('[aria-label="Strips"] button')].find((b) => b.textContent === `${n} × ${n}`)!;
	const same = (a: Finger[], b: Finger[]) =>
		a.length === b.length &&
		a.every((f, i) => f.id === b[i]!.id && f.segments.length === b[i]!.segments.length && f.segments.every((seg, k) =>
			(['p0', 'p1', 'p2', 'p3'] as const).every((q) => Math.hypot(seg[q].x - b[i]!.segments[k]![q].x, seg[q].y - b[i]!.segments[k]![q].y) < 1e-6)));

	it('draw a plain heart as the plain heart of the size pressed, which Fortryd takes back', () => {
		const h = render();
		const opened = JSON.stringify(h.fingers);
		expect(sizeButton(h, 3).getAttribute('aria-pressed')).toBe('true');
		sizeButton(h, 4).click();
		flushSync();
		expect(h.gridSize).toEqual({ x: 4, y: 4 });
		expect(sizeButton(h, 4).getAttribute('aria-pressed')).toBe('true');
		const plainFour = render({ initialGridSize: { x: 4, y: 4 } });
		expect(same(h.fingers, plainFour.fingers)).toBe(true);
		h.button('Undo').click();
		flushSync();
		expect(JSON.stringify(h.fingers)).toBe(opened);
	});

	it('keep a drawn heart drawn, and Start forfra draws it plain again, once', () => {
		const h = render();
		const plain = JSON.stringify(h.fingers);
		// a node on R-1, dragged aside
		const at = midpoint(h.fingers.find((f) => f.id === 'R-1')!);
		for (let i = 0; i < 2; i++) {
			send(h.path('R-1'), 'pointerdown', at);
			send(h.svg, 'pointerup', at);
		}
		const node = h.fingers.find((f) => f.id === 'R-1')!.segments[1]!.p0;
		send(h.handles()[1]!, 'pointerdown', node);
		send(h.svg, 'pointermove', { x: node.x + 20, y: node.y });
		send(h.svg, 'pointerup', { x: node.x + 20, y: node.y });
		sizeButton(h, 6).click();
		flushSync();
		// 6 strips: R-2 lies where R-1 did, a third of the way across, with its node and bend
		expect(h.gridSize).toEqual({ x: 6, y: 6 });
		const kept = h.fingers.find((f) => f.id === 'R-2')!;
		expect(kept.segments).toHaveLength(2);
		const square = (cut: Finger) => cut.segments[0]!.p0.x;
		expect(kept.segments[1]!.p0.x - square(kept)).toBeGreaterThan(20);
		// Start forfra: plain again, at 6 × 6
		h.target.querySelector<HTMLButtonElement>('.symmetry-panel .restart')!.click();
		flushSync();
		expect(same(h.fingers, render({ initialGridSize: { x: 6, y: 6 } }).fingers)).toBe(true);
		const steps = () => (h.button('Undo').disabled ? 0 : 1);
		// pressed again, nothing to do: no step
		const before = JSON.stringify(h.fingers);
		h.target.querySelector<HTMLButtonElement>('.symmetry-panel .restart')!.click();
		flushSync();
		expect(JSON.stringify(h.fingers)).toBe(before);
		expect(steps()).toBe(1);
		expect(plain).not.toBe(before);
	});
});

describe('a mouse', () => {
	it("takes hold of the chosen cut's node from a press just beside it, and of the cut from one further off", () => {
		const h = render();
		const at = midpoint(h.fingers.find((f) => f.id === 'R-1')!);
		for (let i = 0; i < 2; i++) {
			send(h.path('R-1'), 'pointerdown', at);
			send(h.svg, 'pointerup', at);
		}
		const node = () => h.fingers.find((f) => f.id === 'R-1')!.segments[1]!.p0;
		const start = node();
		// pressed on the cut 5 units from the node, and moved 12 down: the node goes, the cut's ends stay
		const ends = () => {
			const segs = h.fingers.find((f) => f.id === 'R-1')!.segments;
			return [segs[0]!.p0, segs.at(-1)!.p3];
		};
		const endsBefore = JSON.stringify(ends());
		const beside = { x: start.x, y: start.y + 5 };
		send(h.path('R-1'), 'pointerdown', beside);
		send(h.svg, 'pointermove', { x: beside.x, y: beside.y + 12 });
		send(h.svg, 'pointerup', { x: beside.x, y: beside.y + 12 });
		expect(node().y).toBeCloseTo(start.y + 12);
		expect(JSON.stringify(ends())).toBe(endsBefore);
		// 20 units off, on the cut, a press takes the whole cut
		const far = { x: node().x, y: node().y + 20 };
		const onCut = h.fingers.find((f) => f.id === 'R-1')!.segments[0]!;
		const hit = closestPointOnBezier(onCut, far).point;
		send(h.path('R-1'), 'pointerdown', hit);
		send(h.svg, 'pointermove', { x: hit.x + 6, y: hit.y });
		send(h.svg, 'pointerup', { x: hit.x + 6, y: hit.y });
		expect(JSON.stringify(ends())).not.toBe(endsBefore);
	});
});

describe('the red cuts', () => {
	const red = (h: ReturnType<typeof render>) => h.target.querySelectorAll('path[stroke="#ff0000"]').length;
	// The least gap the red cuts allow on the 3 × 3 heart: 1.5 of its 100 units across 225 px.
	const margin = 1.5 * (225 / 100);

	/** A node put in the middle of R-1 by a double-click. */
	function nodeOnR1(h: ReturnType<typeof render>) {
		const at = midpoint(h.fingers.find((f) => f.id === 'R-1')!);
		for (let i = 0; i < 2; i++) {
			send(h.path('R-1'), 'pointerdown', at);
			send(h.svg, 'pointerup', at);
		}
		return h.fingers.find((f) => f.id === 'R-1')!.segments[1]!.p0;
	}

	it('are never made by a drag: a node dragged at the next cut stops short of it by the gap they need, and says why', () => {
		const h = render();
		expect(red(h)).toBe(0);
		const node = nodeOnR1(h);
		const next = h.fingers.find((f) => f.id === 'R-2')!;
		// How far the dragged node is from R-2, which is gently bent.
		const gap = () => {
			const at = h.fingers.find((f) => f.id === 'R-1')!.segments[1]!.p0;
			return Math.min(...next.segments.map((seg) => closestPointOnBezier(seg, at).distance));
		};
		send(h.handles()[1]!, 'pointerdown', node);
		send(h.svg, 'pointermove', { x: next.segments[0]!.p0.x - 1, y: node.y });
		expect(gap()).toBeGreaterThan(margin - 0.05);
		expect(gap()).toBeLessThan(margin + 0.3);
		expect(red(h)).toBe(0);
		expect(h.target.querySelector('.drag-stop')?.textContent).toContain('too thin');
		// and slides along it as the pointer goes on past it
		send(h.svg, 'pointermove', { x: next.segments[0]!.p0.x + 5, y: node.y + 20 });
		const slid = h.fingers.find((f) => f.id === 'R-1')!.segments[1]!.p0;
		expect(Math.abs(slid.y - (node.y + 20))).toBeLessThan(1);
		expect(gap()).toBeGreaterThan(margin - 0.05);
		expect(gap()).toBeLessThan(margin + 0.3);
		send(h.svg, 'pointerup', slid);
		expect(red(h)).toBe(0);
	});

	it('mark a heart too close already at the first move of a drag, which may leave it so, and are right again the moment the drag ends', () => {
		const first = render();
		const node = nodeOnR1(first);
		const next = first.fingers.find((f) => f.id === 'R-2')!.segments[0]!.p0.x;
		// The same heart with R-1's node a pixel short of R-2: no crossing, but far too close.
		const tooClose = first.fingers.map((f) => {
			if (f.id !== 'R-1') return f;
			const [a, b] = f.segments as [Finger['segments'][number], Finger['segments'][number]];
			const delta = { x: next - 1 - node.x, y: 0 };
			const move = (p: Vec) => ({ x: p.x + delta.x, y: p.y + delta.y });
			return { ...f, segments: [{ ...a, p2: move(a.p2), p3: move(a.p3) }, { ...b, p0: move(b.p0), p1: move(b.p1) }] };
		});
		const h = render({ initialFingers: tooClose, initialGridSize: { x: 3, y: 3 } });
		expect(red(h)).toBeGreaterThan(0);
		const close = h.fingers.find((f) => f.id === 'R-1')!.segments[1]!.p0;
		send(h.path('R-1'), 'pointerdown', close);
		send(h.svg, 'pointerup', close);
		// away: right at the first move
		send(h.handles()[1]!, 'pointerdown', close);
		send(h.svg, 'pointermove', node);
		expect(h.fingers.find((f) => f.id === 'R-1')!.segments[1]!.p0.x).toBeCloseTo(node.x);
		expect(red(h)).toBe(0);
		// back as close as it was, which the drag may leave it, and let go: red the moment the drag ends
		send(h.svg, 'pointermove', close);
		send(h.svg, 'pointerup', close);
		expect(h.fingers.find((f) => f.id === 'R-1')!.segments[1]!.p0.x).toBeCloseTo(next - 1);
		expect(red(h)).toBeGreaterThan(0);
		expect(h.target.querySelector('.canvas-notice.warning')?.textContent).toContain('come too close');
		// A drag that begins on a heart this close may not take it closer than that again, after it once left.
		send(h.handles()[1]!, 'pointerdown', close);
		send(h.svg, 'pointermove', node);
		send(h.svg, 'pointerup', node);
		expect(red(h)).toBe(0);
	});
});
