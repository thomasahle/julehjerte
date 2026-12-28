import { describe, expect, it } from 'vitest';
import type { Finger, Vec } from '$lib/types/heart';
import { bezierPoint } from '$lib/geometry/cubic';
import { inferOverlapRect } from '$lib/utils/overlapRect';
import { parseHeartFromSVG } from '$lib/utils/svgImport';
import { insertNodeInFinger } from './commands';
import { applyDeltaToAnchorsInSegments, cutImages, withinCurveMatePoint } from './curveSymmetry';
import { edgeAlong, editKept, nodeRole, placeAlong, pointAlong, runChain, runChanged, runsOf, runTolerance, withRunEndAt, withRunNodes, type RunSymmetry } from './hiddenRuns';

const files = import.meta.glob('../../../static/hearts/*.svg', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const open = (name: string) => {
	const design = parseHeartFromSVG(files[`../../../static/hearts/${name}.svg`]!, `${name}.svg`)!;
	const rect = inferOverlapRect(design.fingers, design.gridSize);
	const tol = runTolerance(rect.width);
	const given = design.fingers.filter((f) => !f.id.includes('edge'));
	return { fingers: withRunNodes(given, tol), rect, tol, given };
};
const FREE: RunSymmetry = { own: () => null, images: () => [] };

/** The picture on a grid of points of the square: at each, which paper is on top. */
function picture(fingers: Finger[], { left, top, width }: { left: number; top: number; width: number }, n = 120): string {
	const flips = new Uint8Array(n * n);
	const step = width / n;
	for (const f of fingers) {
		// Along the cut and across it, in points of the grid: the left lobe's cuts run across the square, the right's up it.
		const isLeft = f.lobe === 'left';
		const line = f.segments
			.flatMap((s) => Array.from({ length: 16 }, (_, k) => bezierPoint(s, k / 16)))
			.concat(f.segments[f.segments.length - 1]!.p3)
			.map((p) => (isLeft ? [(p.x - left) / step - 0.71, (p.y - top) / step - 0.33] : [(p.y - top) / step - 0.33, (p.x - left) / step - 0.71]) as [number, number]);
		for (let k = 1; k < line.length; k++) {
			const [a, b] = line[k - 1]![0] < line[k]![0] ? [line[k - 1]!, line[k]!] : [line[k]!, line[k - 1]!];
			for (let u = Math.max(0, Math.ceil(a[0])); u < b[0] && u < n; u++) {
				const v = a[1] + ((u - a[0]) / (b[0] - a[0])) * (b[1] - a[1]);
				for (let w = Math.max(0, Math.ceil(v)); w < n; w++) flips[isLeft ? w * n + u : u * n + w]! ^= 1;
			}
		}
	}
	return flips.join('');
}
const changedCount = (a: string, b: string) => [...a].filter((c, k) => c !== b[k]).length;
const apply = (fingers: Finger[], changed: Map<string, Finger>) => fingers.map((f) => changed.get(f.id) ?? f);
const whole = (fingers: Finger[]) => fingers.every((f) => f.segments.every((s, k) => k === 0 || (f.segments[k - 1]!.p3.x === s.p0.x && f.segments[k - 1]!.p3.y === s.p0.y)));

describe('the hidden runs of a heart', () => {
	it('are found in the star, with a node at every end, and putting nodes there changes no picture', () => {
		const { fingers, given, rect, tol } = open('5star');
		const runs = fingers.filter((f) => f.lobe === 'left').flatMap((f) => runsOf(fingers, f, tol));
		expect(runs.length).toBeGreaterThan(5);
		for (const run of runs) expect(runChain(fingers, run)).not.toBeNull();
		expect(picture(fingers, rect)).toBe(picture(given, rect));
	});

	it('are none in a plain heart', () => {
		const { fingers, tol } = open('classic-3x3');
		expect(fingers.flatMap((f) => runsOf(fingers, f, tol))).toEqual([]);
	});

	it.each(['5star', 'simple-5star', 'david4', 'flower', 'fisk', 'hjertekrans', 'mor-og-barn'])('%s: every end slides along the edge either way, past corners, and the picture stays', (name) => {
		const { fingers, rect, tol } = open(name);
		const was = picture(fingers, rect);
		let moved = 0;
		const all = fingers.flatMap((cut) => runsOf(fingers, cut, tol).map((run) => ({ cut, run })));
		// A dozen of them, spread over the heart.
		for (const { cut, run } of all.filter((_, k) => k % Math.ceil(all.length / 12) === 0)) for (const at of ['start', 'end'] as const) {
			const chain = runChain(fingers, run)!;
			const edge = edgeAlong(fingers, run, at, tol)!;
			const n = edge.chain.segs.length;
			for (const place of [edge.here + 0.4, edge.here - 0.4, edge.here + 1.5, edge.here - 1.5]) {
				if (place <= 0 || place >= n) continue;
				const next = runChanged(fingers, run, withRunEndAt(chain, at, pointAlong(edge, place)), FREE, tol);
				expect(next, `${cut.id} ${at} ${place}`).not.toBeNull();
				expect([...next!.keys()].sort()).toEqual([run.a, run.b].sort());
				const now = apply(fingers, next!);
				expect(whole(now)).toBe(true);
				// (a point on the edge itself may fall to either side)
				expect(changedCount(picture(now, rect), was)).toBeLessThanOrEqual(6);
				moved++;
			}
		}
		expect(moved).toBeGreaterThan(0);
	});

	it('keeps to the edge as closely as the pointer is near it, and to a corner near one', () => {
		const { fingers, tol } = open('5star');
		const cut = fingers.find((f) => runsOf(fingers, f, tol).some((r) => (edgeAlong(fingers, r, 'start', tol)?.chain.segs.length ?? 0) > 2))!;
		const run = runsOf(fingers, cut, tol).find((r) => (edgeAlong(fingers, r, 'start', tol)?.chain.segs.length ?? 0) > 2)!;
		const edge = edgeAlong(fingers, run, 'start', tol)!;
		const p = pointAlong(edge, 1.3);
		expect(placeAlong(edge, p, 1e-6)).toBeCloseTo(1.3, 3);
		const corner = pointAlong(edge, 1);
		expect(placeAlong(edge, { x: corner.x + 0.5, y: corner.y + 0.5 }, 3)).toBe(1);
	});
});

it('nodes for several runs along one straight piece each land where the run ends', () => {
	const line = (a: Vec, b: Vec) => ({ p0: a, p1: a, p2: b, p3: b });
	const long: Finger = { id: 'L-1', lobe: 'left', segments: [line({ x: 100, y: 50 }, { x: 0, y: 50 })] };
	const steps: Finger = {
		id: 'R-1', lobe: 'right',
		segments: [[90, 100], [90, 50], [70, 50], [70, 40], [40, 40], [40, 50], [20, 50], [20, 0]].map(([x, y]) => ({ x: x!, y: y! })).flatMap((p, k, all) => (k ? [line(all[k - 1]!, p)] : []))
	};
	const [cut] = withRunNodes([long, steps], 0.25);
	expect(cut!.segments.map((s) => Math.round(s.p3.x * 100) / 100)).toEqual([90, 70, 40, 20, 0]);
	expect(runsOf([cut!, steps], cut!, 0.25)).toHaveLength(2);
});

describe('a cut edited with the picture kept', () => {
	/** A run of the star's with its cut, and the cut with that run bent in the middle. */
	const bentRun = () => {
		const heart = open('5star');
		const { fingers, tol } = heart;
		for (const cut of fingers) for (const run of runsOf(fingers, cut, tol)) {
			const chain = runChain(fingers, run)!;
			const k = cut.segments.findIndex((s) => s.p0.x === chain.segs[0]!.p0.x && s.p0.y === chain.segs[0]!.p0.y);
			const edited = { ...cut, segments: cut.segments.map((s, i) => (i === k ? { ...s, p1: { x: s.p1.x + 5, y: s.p1.y + 3 } } : s)) };
			return { ...heart, cut, run, k, edited };
		}
		throw new Error('no run');
	};

	it('takes the hidden cut of the other lobe along', () => {
		const { fingers, rect, tol, cut, run, edited } = bentRun();
		const next = editKept(fingers, cut, edited, FREE, tol)!;
		expect([...next.keys()].sort()).toEqual([run.a, run.b].sort());
		const now = apply(fingers, next);
		expect(changedCount(picture(now, rect), picture(fingers, rect))).toBeLessThanOrEqual(6);
		const chain = runsOf(now, now.find((f) => f.id === cut.id)!, tol).map((r) => runChain(now, r)!);
		expect(chain.some((c) => c.segs.some((s) => s.p1.x === edited.segments.find((e, i) => e !== cut.segments[i])!.p1.x))).toBe(true);
	});

	it('lets a straight piece that shows lose its handles, and its image with it', () => {
		const { fingers, rect, tol } = open('5star');
		const swap = (p: Vec): Vec => ({ x: rect.left + p.y - rect.top, y: rect.top + p.x - rect.left });
		const twin = (c: Finger) => {
			const p = swap(c.segments[0]!.p0);
			const off = (f: Finger) => Math.hypot(f.segments[0]!.p0.x - p.x, f.segments[0]!.p0.y - p.y);
			return fingers.filter((f) => f.lobe !== c.lobe).sort((f, g) => off(f) - off(g))[0]!;
		};
		const mirror: RunSymmetry = { own: () => null, images: (c) => [{ id: twin(c).id, map: swap }] };
		const cut = fingers.find((c) => c.segments.some((_, k) => k > 0 && nodeRole(fingers, c, k, tol).kind === 'shown'))!;
		const k = cut.segments.findIndex((_, k) => k > 0 && nodeRole(fingers, cut, k, tol).kind === 'shown');
		const shaped = (by: (s: Finger['segments'][number]) => Finger['segments'][number], from = cut) => ({ ...from, segments: from.segments.map((s, i) => (i === k ? by(s) : s)) });
		const third = (a: Vec, b: Vec) => ({ x: a.x + (b.x - a.x) / 3, y: a.y + (b.y - a.y) / 3 });
		const bare = (f: Finger) => f.segments.filter((s) => s.p1.x === s.p0.x && s.p1.y === s.p0.y && s.p2.x === s.p3.x && s.p2.y === s.p3.y).length;
		const curved = editKept(fingers, cut, shaped((s) => ({ ...s, p1: third(s.p0, s.p3), p2: third(s.p3, s.p0) })), mirror, tol)!;
		const now = apply(fingers, curved);
		const its = now.find((f) => f.id === cut.id)!;
		const straight = editKept(now, its, shaped((s) => ({ ...s, p1: s.p0, p2: s.p3 }), its), mirror, tol)!;
		expect([...straight.keys()].sort()).toEqual([cut.id, twin(cut).id].sort());
		for (const [id, f] of straight) expect(bare(f)).toBe(bare(now.find((g) => g.id === id)!) + 1);
		expect(changedCount(picture(apply(now, straight), rect), picture(fingers, rect))).toBe(0);
		// bent, it would show
		expect(editKept(fingers, cut, shaped((s) => ({ ...s, p1: { x: s.p1.x + 4, y: s.p1.y + 9 } })), mirror, tol)).toBeNull();
	});

	it('refuses a change of what shows', () => {
		const { fingers, tol, cut } = bentRun();
		const node = cut.segments.findIndex((_, k) => k > 0 && nodeRole(fingers, cut, k, tol).kind === 'shown');
		expect(node).toBeGreaterThan(0);
		const move = (p: Vec) => ({ x: p.x + 4, y: p.y });
		const edited = { ...cut, segments: cut.segments.map((s, i) => (i === node ? { ...s, p0: move(s.p0) } : i === node - 1 ? { ...s, p3: move(s.p3) } : s)) };
		expect(editKept(fingers, cut, edited, FREE, tol)).toBeNull();
	});
});

describe('with a symmetry on', () => {
	it('the image of the run changes too, and a point on the mirror stays on it', () => {
		const { fingers, rect, tol } = open('5star');
		const swap = (p: Vec): Vec => ({ x: rect.left + p.y - rect.top, y: rect.top + p.x - rect.left });
		const twinOf = (cut: Finger) => {
			const from = swap(cut.segments[0]!.p0);
			const off = (f: Finger) => Math.hypot(f.segments[0]!.p0.x - from.x, f.segments[0]!.p0.y - from.y);
			return fingers.filter((f) => f.lobe !== cut.lobe).sort((f, g) => off(f) - off(g))[0]!.id;
		};
		const mirrored: RunSymmetry = { own: () => null, images: (cut) => [{ id: twinOf(cut), map: swap }] };
		const was = picture(fingers, rect);
		let pairs = 0, held = 0;
		const nodes = (f: Finger) => f.segments.length;
		const lopsided = fingers.filter((f) => nodes(f) !== nodes(fingers.find((g) => g.id === mirrored.images(f)[0]!.id)!)).map((f) => f.id);
		expect(lopsided).toEqual([]);
		for (const cut of fingers) for (const run of runsOf(fingers, cut, tol)) for (const at of ['start', 'end'] as const) {
			const chain = runChain(fingers, run)!;
			const edge = edgeAlong(fingers, run, at, tol)!;
			if (edge.here + 0.3 >= edge.chain.segs.length) continue;
			const j = pointAlong(edge, edge.here);
			const image = swap(j);
			const onMirror = Math.hypot(image.x - j.x, image.y - j.y) < tol;
			const next = runChanged(fingers, run, withRunEndAt(chain, at, pointAlong(edge, edge.here + 0.3)), mirrored, tol);
			if (onMirror) {
				expect(next).toBeNull();
				held++;
				continue;
			}
			expect(next, `${cut.id} ${at}`).not.toBeNull();
			const now = apply(fingers, next!);
			expect(changedCount(picture(now, rect), was)).toBeLessThanOrEqual(12);
			for (const f of now) {
				const twin = now.find((g) => g.id === mirrored.images(f)[0]!.id)!;
				expect(f.segments.length).toBe(twin.segments.length);
				f.segments.forEach((s, k) => {
					const m = swap(s.p3);
					expect(Math.hypot(m.x - twin.segments[k]!.p3.x, m.y - twin.segments[k]!.p3.y)).toBeLessThan(0.05);
				});
			}
			pairs++;
		}
		expect(pairs).toBeGreaterThan(0);
		expect(held).toBeGreaterThan(0);
	});

	/** Khatam's turns: of each cut on itself, and of each lobe's cuts onto one another. Its two halves are a hair (0.6 mm) apart. */
	function khatam() {
		const { fingers: raw, rect, tol } = open('khatam');
		const lobes = (['left', 'right'] as const).map((lobe) => {
			const across = (f: Finger) => (lobe === 'left' ? f.segments[0]!.p0.y : f.segments[0]!.p0.x);
			return raw.filter((f) => f.lobe === lobe).sort((f, g) => across(f) - across(g));
		});
		const turns: RunSymmetry = {
			own: (cut) => (p) => withinCurveMatePoint(cut.segments, p, true),
			images: (cut) => {
				const lobe = lobes.find((l) => l.includes(raw.find((f) => f.id === cut.id)!))!;
				const index = lobe.findIndex((f) => f.id === cut.id) + 1;
				return cutImages(rect, cut.lobe, index, lobe.length + 1, 'anti', 'off').map((i) => ({ id: lobe[i.index - 1]!.id, map: i.map }));
			}
		};
		return { fingers: raw, rect, tol, turns, cut: lobes[0]![0]! };
	}

	it('finds the images in a heart a hair off its symmetry', () => {
		const { fingers, rect, tol, turns, cut } = khatam();
		const run = runsOf(fingers, cut, tol)[0]!;
		const edge = edgeAlong(fingers, run, 'start', tol)!;
		const by = edge.here + 0.3 < edge.chain.segs.length ? 0.3 : -0.3;
		const next = runChanged(fingers, run, withRunEndAt(runChain(fingers, run)!, 'start', pointAlong(edge, edge.here + by)), turns, tol);
		expect(next?.size).toBe(4);
		expect(changedCount(picture(apply(fingers, next!), rect), picture(fingers, rect))).toBeLessThanOrEqual(12);
	});

	it('takes a node put on one cut along to those that hide behind its images', () => {
		const { fingers: before, rect, tol, turns, cut: plain } = khatam();
		const k = runsOf(before, plain, tol)[0]!.a0.seg;
		const cut = insertNodeInFinger(plain, k, 0.5)!.finger;
		const fingers = before.map((f) => (f.id === cut.id ? cut : f));
		const segments = structuredClone(cut.segments);
		applyDeltaToAnchorsInSegments(rect, cut, segments, [k + 1], { x: 3, y: 2 });
		const next = editKept(fingers, cut, { ...cut, segments }, turns, tol);
		expect(next?.size).toBe(4);
		for (const [id, f] of next!) if (id !== cut.id) expect(f.segments.length).toBeGreaterThan(fingers.find((g) => g.id === id)!.segments.length);
		expect(changedCount(picture(apply(fingers, next!), rect), picture(fingers, rect))).toBeLessThanOrEqual(12);
	});
});
