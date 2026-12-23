import { describe, it, expect } from 'vitest';
import { chooseRecipe, isTopology, recipeEdges, recipeOutline, ringCorners, type MotifRecipe, type RecipeChord, type RecipeFile } from './recipes';
import { islandOn, motifFit, motifRings, nestingOf, topologyConstruction, topologyOf } from './topologyRecipes';
import { boardOutline } from './boardOutline';
import { constructionOf, fromTopology, generate, generateDrawn, knownOf, spurless, storedHearts } from './generate';
import { sharedCuts, withoutCut } from './cutMoves';
import { betterCuts, cutHooks, cutMeasures } from './cutQuality';
import { narrowestNecks, surelyBetter, templateScore } from './templateScore';
import { picture } from './picture';
import { lobesShareTemplate } from '$lib/utils/symmetry';
import { paperFaults, thinnestNeck } from '$lib/geometry/paperNecks';
import { slow } from './slow.test-helpers';
import type { Point, Ring } from './geometry';
import heart from '../../../static/generator/motifs/heart.json';
import star from '../../../static/generator/motifs/star.json';
import diamond from '../../../static/generator/motifs/diamond.json';
import tree from '../../../static/generator/motifs/tree.json';
import nisse from '../../../static/generator/motifs/nisse.json';
import wreath from '../../../static/generator/motifs/mc-wreath.json';
import circleMotif from '../../../static/generator/motifs/circle.json';
import cow from '../../../static/generator/motifs/hi-cow.json';
import house from '../../../static/generator/motifs/house.json';
import bird from '../../../static/generator/motifs/mdi-bird.json';
import candyCane from '../../../static/generator/motifs/mdi-candy-cane.json';
import sleigh from '../../../static/generator/motifs/fa-sleigh.json';
import polarStar from '../../../static/generator/motifs/gi-polar-star.json';
import heartSolves from '../../../scripts/generator/solves/heart.board.json';
import nisseSolves from '../../../scripts/generator/solves/nisse.board.json';
import circleSolves from '../../../scripts/generator/solves/circle.board-5.sym.json';
import starRays from '../../../scripts/generator/solves/star.rays.json';
import board from '../../../static/generator/recipes/board.json';
import rays from '../../../static/generator/recipes/rays.json';
import catalog from '../../../static/generator/catalog.json';

const square = (x: number, y: number, size: number): Ring => [[x, y], [x + size, y], [x + size, y + size], [x, y + size]];
const circle = (c: Point, r: number, n = 64): Ring => Array.from({ length: n }, (_, i): Point =>
	[c[0] + r * Math.cos(2 * Math.PI * i / n), c[1] + r * Math.sin(2 * Math.PI * i / n)]);

describe('stored recipes', () => {
	it('names a ring\'s corners by their turn, and where another ring meets it', () => {
		const ring = circle([50, 50], 20);
		expect(ringCorners([square(10, 10, 20)])).toEqual([[0, 1, 2, 3]]);
		// A circle has no corner: it is measured from its first vertex.
		expect(ringCorners([ring])).toEqual([[0]]);
		// Where a check's corner lies on the circle, it is the circle's only corner.
		expect(ringCorners([ring, [ring[16], [ring[16][0] + 10, ring[16][1]], [ring[16][0] + 10, ring[16][1] + 10]]])[0]).toEqual([16]);
	});

	it('draws a stretch along a ring between its places, and a hidden cut once for both papers', () => {
		const rings = [square(20, 20, 60)], o = recipeOutline(rings);
		const recipe: MotifRecipe = {
			style: 'board', steps: [70], gap: 3, sig: [4],
			// From the first corner a third of the way along, the long way round
			// to half way along the third side; a hidden cut across.
			A: [[{ v: 0, a: { r: 0, k: 0, u: 1 / 3 }, b: { r: 0, k: 2, u: .5 }, f: false },
				{ h: [{ r: 0, k: 2, u: .5 }, { r: 0, k: 0, u: 1 / 3 }], bends: [[.5, .25]] }]],
			B: [[{ h: [{ r: 0, k: 0, u: 1 / 3 }, { r: 0, k: 2, u: .5 }], bends: [[.5, -.25]] }]]
		};
		const edges = recipeEdges(recipe, o), outline = edges.filter(e => e.kind === 'outline');
		// Against the ring's order: down the left side, along the bottom.
		expect(outline.map(e => [e.from, e.to])).toEqual([[[40, 20], [20, 20]], [[20, 20], [20, 80]], [[20, 80], [50, 80]]]);
		expect(outline.every(e => e.family === 'A')).toBe(true);
		// The hidden cut is drawn once, through its bend, both papers'.
		const hidden = edges.filter(e => e.kind === 'shared');
		expect(hidden.map(e => e.family)).toEqual(['AB', 'AB']);
		expect(hidden[0].from).toEqual([50, 80]);
		expect(hidden[1].to).toEqual([40, 20]);
	});

	it('draws a hidden cut only its own line\'s paper cuts in that family alone, once for each family', () => {
		const rings = [square(20, 20, 60)], o = recipeOutline(rings);
		// The same two places joined in each paper alone (a line of each crossing to the motif where the
		// other paper covers it), and two others once for both.
		const one: RecipeChord = { h: [{ r: 0, k: 0, u: .5 }, { r: 0, k: 2, u: .5 }], bends: [], one: true };
		const recipe: MotifRecipe = {
			style: 'board', steps: [70], gap: 3, sig: [4],
			A: [[one], [{ h: [{ r: 0, k: 1, u: .5 }, { r: 0, k: 3, u: .5 }], bends: [] }]],
			B: [[one], [{ h: [{ r: 0, k: 3, u: .5 }, { r: 0, k: 1, u: .5 }], bends: [] }]]
		};
		const edges = recipeEdges(recipe, o);
		expect(edges.filter(e => e.kind === 'frame').map(e => [e.family, e.from, e.to])).toEqual([['A', [50, 20], [50, 80]], ['B', [50, 20], [50, 80]]]);
		expect(edges.filter(e => e.kind === 'shared').map(e => [e.family, e.from, e.to])).toEqual([['AB', [80, 50], [20, 50]]]);
	});

	it('draws a place where two rings cross at a vertex of neither at their crossing, for both stretches', () => {
		// The first square's right side crosses the second's bottom at (60, 30).
		const rings = [square(0, 0, 60), square(30, 30, 60)], o = recipeOutline(rings);
		// Named on the first ring, half way up its right side (corners 1 and 2:
		// (60, 0) and (60, 60)), slightly off the crossing; the other ring as x.
		const place = { r: 0, k: 1, u: .499, x: 1 };
		const recipe: MotifRecipe = {
			style: 'board', steps: [70], gap: 3, sig: [4, 4],
			A: [[{ v: 0, a: { r: 0, k: 1, u: 0 }, b: place, f: true }, { v: 1, a: place, b: { r: 1, k: 1, u: 0 }, f: true }]],
			B: []
		};
		const edges = recipeEdges(recipe, o);
		expect(edges[0].to).toEqual([60, 30]);
		expect(edges[1].from).toEqual([60, 30]);
		expect(edges.at(-1)!.to).toEqual([90, 30]);
	});

	it('keeps a featured motif whole on a board circle up to one size, past the touching circle', () => {
		// Divided from a size of the slider past 70%, on a board the slider offers, or kept whole throughout (101).
		const ids = new Set(catalog.map(item => item.id)), whole = (board as unknown as RecipeFile).whole ?? {};
		expect(Object.keys(whole).length).toBeGreaterThan(0);
		for (const [id, from] of Object.entries(whole)) {
			expect(ids.has(id), id).toBe(true);
			for (const [strips, percent] of Object.entries(from)) {
				expect([3, 5, 7, 9], `${id} ${strips}`).toContain(Number(strips));
				expect(Number.isInteger(percent) && percent > 71 && percent <= 101, `${id} ${strips}: ${percent}`).toBe(true);
			}
		}
	});

	it('is only chosen at the sizes and space it was checked at, on its own outline', () => {
		const o = recipeOutline([square(20, 20, 60)]);
		const recipe: MotifRecipe = { style: 'board', strips: 5, steps: [71, 72], gap: 3, sig: [4], A: [], B: [] };
		expect(chooseRecipe([recipe], 'board', 5, .72, 3, o)).toBe(recipe);
		expect(chooseRecipe([recipe], 'board', 5, .73, 3, o)).toBeUndefined();
		expect(chooseRecipe([recipe], 'board', 5, .72, 4, o)).toBeUndefined();
		expect(chooseRecipe([recipe], 'board', 7, .72, 3, o)).toBeUndefined();
		expect(chooseRecipe([recipe], 'rays', undefined, .72, 3, o)).toBeUndefined();
		expect(chooseRecipe([{ ...recipe, sig: [5] }], 'board', 5, .72, 3, o)).toBeUndefined();
	});

	it('reads how a motif\'s rings nest, and orders them alike for every motif nesting alike', () => {
		const outer = square(0, 0, 60), hole = [...square(10, 10, 10)].reverse(), other = square(40, 10, 10), apart = square(80, 80, 10);
		expect(nestingOf([outer])).toBe('()');
		expect(nestingOf([hole, outer])).toBe('(())');
		expect(nestingOf([outer, hole, other, apart])).toBe('(()())()');
		// Outer rings first, each followed by those inside it, every one running with positive area.
		const rings = motifRings([hole, apart, outer]);
		expect(rings.map(r => r.from)).toEqual([2, 0, 1]);
		expect(rings[1].turned).toBe(true);
		expect(rings[1].ring).toEqual(square(10, 10, 10));
	});

	it('finds a motif an island where the board\'s rings cancel round it, not where it crosses the outline', () => {
		// A check and its part inside the circle cancel even–odd: the circle's inside is one colour.
		const check = square(20, 20, 60);
		expect(islandOn([check, check], [square(30, 30, 10)])).toBe(true);
		expect(islandOn([check], [square(30, 30, 10)])).toBe(true);
		expect(islandOn([check], [square(70, 40, 20)])).toBe(false);
	});

	it('draws one motif\'s solve as its topology\'s on another motif nesting alike', () => {
		const colors = { left: '#ffffff', right: '#b91313' };
		const request = (contours: Ring[], scale: number) => ({ mode: 'figure' as const, name: 'Motif', contours, colors, style: 'board' as const, frame: 'circle' as const, frameSize: 70, scale, gap: 3 });
		const solve = (heartSolves as { recipes: MotifRecipe[] }).recipes.find(r => r.strips === 5 && r.steps.includes(60))!;
		const shown = picture(request(heart.contours as Ring[], .6), solve.known)!, topology = topologyOf(solve, shown)!;
		// One outline, its places named by their order round it; the board's as before.
		expect(topology.motif).toBe('()');
		expect(topology.places).toHaveLength(1);
		// Its board is the board's outline as the picture shows it.
		expect(topology.outline).toBe(boardOutline(shown.rings.slice(0, shown.motif)).sig);
		// The star's tips take the places the heart's dip and lobes had.
		const made = storedHearts(request(star.contours as Ring[], .6), [{ ...topology, steps: [60] }], true);
		expect(made).toHaveLength(1);
		expect(made[0].hardToCut).toBeUndefined();
	});

	it('draws a solve in the rays as its topology\'s on another motif, the frame\'s corners its board', () => {
		const colors = { left: '#ffffff', right: '#b91313' };
		const request = (contours: Ring[], scale: number) => ({ mode: 'figure' as const, name: 'Motif', contours, colors, style: 'rays' as const, frame: 'circle' as const, frameSize: 70, scale, gap: 3 });
		const solve = (starRays as { recipes: MotifRecipe[] }).recipes.find(r => r.steps.includes(72))!;
		const shown = picture(request(star.contours as Ring[], .72), solve.known)!, topology = topologyOf(solve, shown)!;
		// The four corners the frame's cuts turn over come first, then the motif, an island in its circle.
		expect(shown.motif).toBe(4);
		expect(topology.motif).toBe('()');
		expect(topology.outline).toBe(boardOutline(shown.rings.slice(0, 4)).sig);
		// The star's solve draws on the heart.
		const made = storedHearts(request(heart.contours as Ring[], .72), [{ ...topology, steps: [72] }], true);
		expect(made).toHaveLength(1);
		expect(made[0].hardToCut).toBeUndefined();
	});

	it('draws a motif\'s own solve at a size it was solved for without the generator\'s own heart', () => {
		const colors = { left: '#ffffff', right: '#b91313' }, recipes = (rays as unknown as RecipeFile).recipes;
		// The wreath in the rays at 90%: its own heart takes twenty seconds, its solve a fraction of one.
		const asked = { mode: 'figure' as const, name: 'Motif', contours: wreath.contours as Ring[], colors, style: 'rays' as const, frame: 'circle' as const, frameSize: 70, scale: .9, gap: 3 };
		const held = recipes.filter(isTopology).find(r => r.solved?.includes(90) && motifFit(r, picture(asked)!) < .005)!;
		expect(held.held).toBe(true);
		expect(generate({ ...asked, recipes: [held] }).hardToCut).toBeUndefined();
	});

	it('keeps a symmetric solve symmetric on another motif its own mirror image', () => {
		const colors = { left: '#ffffff', right: '#b91313' };
		const request = (contours: Ring[], scale: number) => ({ mode: 'figure' as const, name: 'Motif', contours, colors, style: 'board' as const, frame: 'circle' as const, frameSize: 70, scale, gap: 3 });
		const solve = (heartSolves as { recipes: MotifRecipe[] }).recipes.find(r => r.strips === 5 && r.steps.includes(60))!;
		const topology = topologyOf(solve, picture(request(heart.contours as Ring[], .6), solve.known)!)!;
		// The heart's places, made short on the tree, in mirror pairs: one template for both lobes.
		const made = storedHearts(request(tree.contours as Ring[], .6), [{ ...topology, steps: [60] }], true)[0];
		expect(lobesShareTemplate(made.design.fingers, made.design.gridSize)).toBe(true);
	});

	it('holds a solve\'s places where its cut runs on in the line of an outline side', () => {
		const solve = (nisseSolves as { recipes: MotifRecipe[] }).recipes.find(r => r.strips === 5 && r.steps.includes(87))!;
		const colors = { left: '#ffffff', right: '#b91313' };
		const shown = picture({ mode: 'figure', name: 'Motif', contours: nisse.contours as Ring[], colors, style: 'board', frame: 'circle', frameSize: 70, scale: .87, gap: 3 }, solve.known)!;
		// A cut between two corners of the nisse goes on from a side ending at one:
		// held, the topology recipe draws every piece the solve drew.
		const key = (e: { family?: string; from: Point; to: Point }) => `${e.family}:${[e.from, e.to].map(q => q.map(v => v.toFixed(3)).join(',')).sort().join('>')}`;
		const held = topologyConstruction({ ...topologyOf(solve, shown)!, held: true }, shown)!.edges;
		expect(new Set(held.map(key))).toEqual(new Set(recipeEdges(solve, recipeOutline(shown.rings)).map(key)));
	});

	it('takes its topology\'s stored cuts only where they beat the generator\'s own heart', () => {
		const colors = { left: '#ffffff', right: '#b91313' }, recipes = (board as unknown as RecipeFile).recipes;
		const request = (contours: Ring[], scale: number) => ({ mode: 'figure' as const, name: 'Motif', contours, colors, style: 'board' as const, frame: 'circle' as const, frameSize: 70, scale, gap: 3 });
		// The star at 60% on five strips: one of its topology's recipes, with fewer sharp tips.
		const asked = request(star.contours as Ring[], .6), own = generate(asked), made = generate({ ...asked, recipes });
		const rings = picture(asked)!.rings;
		expect(made.design.fingers).not.toEqual(own.design.fingers);
		expect(betterCuts(cutMeasures(made.design, rings), cutMeasures(own.design, rings))).toBe(true);
	});

	it('keeps the generator\'s own heart where, finished, its templates are surely the better', () => {
		// The diamond at 60% on five strips: the stored cuts turn less by the measures' count, which comes before
		// length, so they are the firmer; the generator's own are shorter and leave necks twice as wide, and no
		// weighing of the score's terms makes the stored ones better.
		const colors = { left: '#ffffff', right: '#b91313' }, recipes = (board as unknown as RecipeFile).recipes;
		const asked = { mode: 'figure' as const, name: 'Diamond', contours: diamond.contours as Ring[], colors, style: 'board' as const, frame: 'circle' as const, frameSize: 70, scale: .6, gap: 3 };
		const own = generate(asked), made = generate({ ...asked, recipes }), stored = fromTopology({ ...asked, recipes }, own)!;
		expect(stored).toBeDefined();
		expect(surelyBetter(made.design, stored.design)).toBe(true);
		expect(surelyBetter(stored.design, made.design)).toBe(false);
		expect(templateScore(made.design).terms.hidden).toBeLessThan(templateScore(stored.design).terms.hidden - 3);
		expect(paperFaults(made.design)).toEqual({ weak: 0, loose: 0 });
	});

	it('takes a cut its straight way is blocked round the motif', () => {
		const colors = { left: '#ffffff', right: '#b91313' };
		const request = (contours: Ring[]) => ({ mode: 'figure' as const, name: 'Motif', contours, colors, style: 'board' as const, frame: 'circle' as const, frameSize: 70, scale: .77, gap: 3 });
		const solve = (nisseSolves as { recipes: MotifRecipe[] }).recipes.find(r => r.strips === 5 && r.steps.includes(77))!;
		const topology = { ...topologyOf(solve, picture(request(nisse.contours as Ring[]), solve.known)!)!, steps: [77] };
		// The nisse's cuts on the tree at 77%: one finds no straight way past its branches.
		expect(storedHearts(request(tree.contours as Ring[]), [topology], true, 1, solve.known)).toHaveLength(1);
	});

	it('places a cut where the board meets the circle as the solve did, the generator judging its paper', () => {
		const colors = { left: '#ffffff', right: '#b91313' };
		const request = (contours: Ring[]) => ({ mode: 'figure' as const, name: 'Motif', contours, colors, style: 'board' as const, frame: 'circle' as const, frameSize: 70, scale: .86, gap: 3 });
		const solve = (circleSolves as { recipes: MotifRecipe[] }).recipes.find(r => r.strips === 5 && r.steps.includes(86))!;
		const topology = { ...topologyOf(solve, picture(request(circleMotif.contours as Ring[]), solve.known)!)!, steps: [86] };
		// The circle's cuts at 86% end in the narrow corners between it, the
		// board's circle and its lines, nearer the outline than the gap.
		for (const motif of [circleMotif, star]) expect(storedHearts(request(motif.contours as Ring[]), [topology], true, 1, solve.known)).toHaveLength(1);
	});

	it('refines a recipe drawn on another motif where its paper may tear, moving its cuts', () => {
		const colors = { left: '#ffffff', right: '#b91313' };
		const request = (contours: Ring[]) => ({ mode: 'figure' as const, name: 'Motif', contours, colors, style: 'board' as const, frame: 'circle' as const, frameSize: 70, scale: .71, gap: 3 });
		const solve = (heartSolves as { recipes: MotifRecipe[] }).recipes.find(r => r.strips === 5 && r.steps[0] === 71)!;
		const topology = { ...topologyOf(solve, picture(request(heart.contours as Ring[]), solve.known)!)!, steps: [71] };
		// The heart's cuts on the star at 71% leave slivers of paper by the board's lines.
		const on = request(star.contours as Ring[]), rings = picture(on, {})!.rings;
		const [plain] = storedHearts(on, [topology], true, 1, {}), made = fromTopology({ ...on, recipes: [topology] })!;
		expect(cutMeasures(made.design, rings)[0]).toBeLessThan(cutMeasures(plain.design, rings)[0]);
	});

	slow('draws a board heart\'s hidden cuts straight from the corners of the squares, not from the middle of their sides', () => {
		// The star on five strips at 88% with 9% of air: its own heart's cuts to the edge squares left the middle of
		// each square's arc and ran through a bend; from the corner where the arc meets the square's line each is
		// shorter, and that paper's line runs on into it where it turned back on itself.
		const asked = { mode: 'figure' as const, name: 'Star', contours: star.contours as Ring[], colors: { left: '#ffffff', right: '#b91313' }, style: 'board' as const, frame: 'circle' as const, frameSize: 70, scale: .88, gap: 9, recipes: (board as unknown as RecipeFile).recipes };
		const heart = generate(asked), cuts = sharedCuts(constructionOf(heart.design)!.edges);
		const corner = (p: Point) => [20, 40, 60, 80].some(v => Math.abs(p[0] - v) < 1e-6 || Math.abs(p[1] - v) < 1e-6) && Math.abs(Math.hypot(p[0] - 50, p[1] - 50) - 44) < .3;
		const fromCorner = cuts.filter(cut => cut.length > 1 && Math.hypot(cut[0][0] - cut[cut.length - 1][0], cut[0][1] - cut[cut.length - 1][1]) > 8 && [cut[0], cut[cut.length - 1]].some(corner));
		expect(fromCorner.length).toBeGreaterThanOrEqual(6);
		for (const cut of fromCorner) expect(cut).toHaveLength(2);
		expect(heart.hardToCut).toBeUndefined();
		expect(paperFaults(heart.design).weak).toBe(0);
	}, 60000);

	slow('refines the house on five strips at 99% until no paper tears where its recipe\'s cuts left two necks', () => {
		const asked = { mode: 'figure' as const, name: 'House', contours: house.contours as Ring[], colors: { left: '#ffffff', right: '#b91313' }, style: 'board' as const, frame: 'circle' as const, frameSize: 70, scale: .99, gap: 3 };
		const own = generate(asked), made = generate({ ...asked, recipes: (board as unknown as RecipeFile).recipes });
		expect(cutMeasures(made.design, picture(spurless(asked), knownOf(own, .99))!.rings)[0]).toBe(0);
	}, 20000);

	slow('tidies the bird on three strips at 63% by its narrowest necks', () => {
		const asked = { mode: 'figure' as const, name: 'Bird', contours: bird.contours as Ring[], colors: { left: '#ffffff', right: '#b91313' }, style: 'board' as const, frame: 'circle' as const, frameSize: 70, scale: .63, gap: 3, board: 3 };
		// Tidied by its thinnest neck alone, it hung by 2.1 mm; by its narrowest three, by 4.8 mm, its cuts 5 units longer of 581.
		// The pass that shortens the hidden cuts may since narrow a neck above 2 mm where the weights say the shorter
		// cuts are worth it: it hangs by 4.0 mm.
		expect(thinnestNeck(generate({ ...asked, recipes: (board as unknown as RecipeFile).recipes }).design)).toBeGreaterThan(3.5);
	});

	slow('takes out the hidden cuts a candy cane on five strips at 80% can do without', () => {
		const asked = { mode: 'figure' as const, name: 'Candy cane', contours: candyCane.contours as Ring[], colors: { left: '#ffffff', right: '#b91313' }, style: 'board' as const, frame: 'circle' as const, frameSize: 70, scale: .8, gap: 3 };
		// It had sixteen, two of them with both ends on one outline: ways round for both papers' lines, which may as
		// well follow the outline (`withoutCut`).
		const { design } = generate({ ...asked, recipes: (board as unknown as RecipeFile).recipes }), edges = constructionOf(design)!.edges, cuts = sharedCuts(edges);
		expect(cuts.length).toBeLessThan(16);
		expect(cuts.filter(cut => withoutCut(edges, cut).length)).toHaveLength(0);
		expect(paperFaults(design).weak).toBe(0);
	}, 60000);

	slow('gives every hidden cut of a candy cane on five strips at 88% its turn: none slants across a gap it could cross squarely', () => {
		const asked = { mode: 'figure' as const, name: 'Candy cane', contours: candyCane.contours as Ring[], colors: { left: '#ffffff', right: '#b91313' }, style: 'board' as const, frame: 'circle' as const, frameSize: 70, scale: .88, gap: 3 };
		// The cut from the board's circle at (89.0, 70.7) ran 8.5 units to the cane across a gap of 3: four cuts had a
		// heart drawn each, and it was the fifth. With an end slid along the circle it is 3.9, and the heart's hidden
		// cuts 203 hundredths of the side for 241, four hooked ends for none.
		const { design } = generate({ ...asked, recipes: (board as unknown as RecipeFile).recipes }), cuts = sharedCuts(constructionOf(design)!.edges);
		const from = cuts.filter(cut => [cut[0], cut[cut.length - 1]].some(p => Math.hypot(p[0] - 91, p[1] - 65) < 7));
		expect(from.length).toBeGreaterThan(0);
		for (const cut of from) expect(Math.hypot(cut[0][0] - cut[cut.length - 1][0], cut[0][1] - cut[cut.length - 1][1])).toBeLessThan(6);
		expect(templateScore(design).terms.hidden).toBeLessThan(215);
		expect(cutHooks(design)).toBe(0);
		expect(paperFaults(design).weak).toBe(0);
	}, 60000);

	slow('slides an end of a hidden cut away along its outline where paper hangs by under 2 mm beside it', () => {
		// The heart on five strips at 94%: by the top of each lobe two hidden cuts ended 3 units apart on the heart's
		// outline, the tongue of paper between them 1.7 mm wide, a piece hanging by it on either template. With one
		// end slid along the outline nothing hangs by under 2 mm (what is left, 2.3 mm, is the circle by the paper's edge).
		const asked = { mode: 'figure' as const, name: 'Heart', contours: heart.contours as Ring[], colors: { left: '#ffffff', right: '#b91313' }, style: 'board' as const, frame: 'circle' as const, frameSize: 70, scale: .94, gap: 3 };
		const { design } = generate({ ...asked, recipes: (board as unknown as RecipeFile).recipes });
		expect(paperFaults(design).weak).toBe(0);
		expect(thinnestNeck(design)).toBeGreaterThanOrEqual(2);
		expect(lobesShareTemplate(design.fingers, design.gridSize)).toBe(true);
	}, 60000);

	slow('goes on sliding such an end where the paper holds but is narrow: a sleigh on five strips at 80%', () => {
		// Its narrowest neck was 2.7 mm on one template and 3.1 on the other, each beside an end of a hidden cut.
		const asked = { mode: 'figure' as const, name: 'Sleigh', contours: sleigh.contours as Ring[], colors: { left: '#ffffff', right: '#b91313' }, style: 'board' as const, frame: 'circle' as const, frameSize: 70, scale: .8, gap: 3 };
		const { design } = generate({ ...asked, recipes: (board as unknown as RecipeFile).recipes });
		expect(narrowestNecks(design)[0]).toBeGreaterThan(3.2);
		expect(paperFaults(design).weak).toBe(0);
		expect(cutHooks(design)).toBe(0);
	}, 60000);

	slow('ends a bent hidden cut on a corner and keeps the bends on its way there: a wreath on seven strips at 94%', () => {
		// A hidden cut ran down the channel between the bow's round end and the circle, 2.6 mm wide, to the circle
		// below it: paper 1.1 mm wide beside it on either template, and no straight cut from its other end clear of
		// the bow. Ended on the circle's corner above the channel it keeps one bend, and nothing hangs by under 2 mm.
		const asked = { mode: 'figure' as const, name: 'Wreath', contours: wreath.contours as Ring[], colors: { left: '#ffffff', right: '#b91313' }, style: 'board' as const, board: 7, frame: 'circle' as const, frameSize: 70, gap: 3, recipes: (board as unknown as RecipeFile).recipes };
		const { layout } = generate({ ...asked, scale: .7 }), { design } = generate({ ...asked, scale: .94, layout });
		expect(paperFaults(design).weak).toBe(0);
		expect(narrowestNecks(design)[0]).toBeGreaterThan(2);
		const corner = sharedCuts(constructionOf(design)!.edges).find(cut => [cut[0], cut[cut.length - 1]].some(p => Math.hypot(p[0] - 94.3, p[1] - 71.4) < .5));
		expect(corner?.length).toBe(3);
	}, 120000);

	slow('makes the finished heart of a symmetric figure its own mirror image where that costs no paper: one template', () => {
		// A polar star on seven strips at 80%: the heart needed two templates, a hooked end on one. One half and its
		// image, joined along the heart's middle, hold as well (no piece under 2 mm) with no hooked end.
		const asked = { mode: 'figure' as const, name: 'Polar star', contours: polarStar.contours as Ring[], colors: { left: '#ffffff', right: '#b91313' }, style: 'board' as const, board: 7, frame: 'circle' as const, frameSize: 70, scale: .8, gap: 3 };
		const { design } = generate({ ...asked, recipes: (board as unknown as RecipeFile).recipes });
		expect(lobesShareTemplate(design.fingers, design.gridSize)).toBe(true);
		expect(paperFaults(design).weak).toBe(0);
		expect(cutHooks(design)).toBe(0);
	}, 120000);

	slow('joins the halves of such a heart by a hidden cut along the middle: a heart in two rings at 70%', () => {
		// Each sheet's line around the heart ended on the middle at its notch and at its point; the cut between them
		// lies in both sheets, 34 hundredths of the side more hidden cut for one template.
		const { design } = generate({ mode: 'figure', name: 'Heart', contours: heart.contours as Ring[], colors: { left: '#ffffff', right: '#b91313' }, style: 'layers', frame: 'circle', frameSize: 70, scale: .7, gap: 3 });
		expect(lobesShareTemplate(design.fingers, design.gridSize)).toBe(true);
		expect(paperFaults(design).weak).toBe(0);
		const along = sharedCuts(constructionOf(design)!.edges).filter(cut => cut.every(p => Math.abs(p[0] - p[1]) < .1));
		expect(along.length).toBeGreaterThan(0);
	}, 60000);

	slow('finishes a pair\'s recipe hard to cut where the generator\'s heart is, shown where that cuts better', () => {
		// The cow on seven strips at 45%: no recipe of its pair finishes clean, the generator's heart is
		// hard to cut with five places the paper may tear, a recipe's hard to cut as narrow with none.
		const asked = { mode: 'figure' as const, name: 'Cow', contours: cow.contours as Ring[], colors: { left: '#ffffff', right: '#b91313' }, style: 'board' as const, board: 7, frame: 'circle' as const, frameSize: 70, scale: .45, gap: 3 };
		const own = generateDrawn(asked), made = generateDrawn({ ...asked, recipes: (board as unknown as RecipeFile).recipes });
		const rings = picture(spurless(asked), knownOf(own, .45))!.rings;
		expect(own.hardToCut && made.hardToCut).toBeTruthy();
		expect(cutMeasures(own.design, rings)[0]).toBe(5);
		expect(cutMeasures(made.design, rings)[0]).toBe(0);
	});

});
