import { ambientSwitch, switchesOn } from './ambient';
import { createExactCurveFitter } from '$lib/inverse/curveFitCache';
import { simplifyCubicChain } from '$lib/inverse/simplifyCurves';
import { generateLayeredFigure } from './layers';
import { CORNER_GAP, generateCornerChecks, hasThreeCounterLanes, type CornerOptions } from './cornerChecks';
import { generateFittedFigure, mirrorMean, mirrorSymmetric, type GateTies } from './fitted';
import { sunburstBorder as borderedSunburst } from './sunburst';
import { generateTextGrid, roomOf, squareCellScale, type TextGridOptions } from './textGrid';
import { NO_WHOLE_STRIPS, STRIPS, crowdedHiddenCutsSetAside, placeMotif, slidePlace, stripFigures, untouch, withCrowdedHiddenCuts } from './stripFigure';
import { awayFrom, eased, hardSpots, placementOf, pushesFor, tightSpots, type Push, type Spot } from './easeOutline';
import { BOARD_STRIPS, MOTIF, boardPlacement, boardRadius, boardScale, boardSetting, boardSteps, enclosedAlong, motifChoices, squareChoices, type BoardStyle } from './boardMotif';
import { TEXT_LAST_STRIPS, TEXT_STRIPS, isTextFigure, textFigureRequest } from './textFigure';
import { CIRCLE_STYLES, fillSquare, fitCircle, inOneField, withNarrowCrown, crowdsCrown } from './frameFit';
import { isTopology, outlineFor, recipeConstruction, recipesAt, type Recipe, type TopologyRecipe } from './recipes';
import { FALLBACK_WORK, MIRROR_NEAR, hiddenCuts, motifFit, movedEnd, nestingOf, topologyConstruction } from './topologyRecipes';
import { blobsOf, carryTopology } from './topologyTransfer';
import { alongEdge, boardOutline } from './boardOutline';
import { bendShared, endsOffCorners, followArc, offCorner, redrawShared, sharedCuts, sharedPieces, slideNearest, slideSwitch, slideToCorner, straightenShared, switchesOf, withoutCut, withoutPair } from './cutMoves';
import { picture, type Known } from './picture';
import { isRefusal, refusal, unlessRefused } from './refusal';
export { fillSquare, fitCircle } from './frameFit';
import { generateBranchedText, hasOverlappingTextBranches, fittedBranchedTextFill } from './branchedText';
import { CORNER_INSETS, generateCheckeredGrid, checkeredGridCache, checkeredLayouts, printCornerInsets, withStraightChecks } from './checkeredGrid';
import { generateMixedCheckeredGrid, mixedCheckeredGridCache } from './mixedCheckeredGrid';
import { betterCuts, cutHooks, cutMeasures, cutTipCounts, cutTipPoints, fewerCutTips, middleNeedleBases, middleNeedles } from './cutQuality';
import { NECK_FREE, PIECE_MM, SECOND_TEMPLATE, faultsOf, narrowestNecks, surelyBetter, tearsNoMore, templateScore } from './templateScore';
import { ownImageOfHalf, ownImageOfRings } from './ownImage';
import { trickyLetters } from './trickyLetters';
import { normalizeContours, closedAtContacts, withoutSpurs } from './contours';
import { readingsApart } from './crossings';
import { gridClearance, gridClearanceScale } from '$lib/geometry/clearance';
import { generatePanelFigure, backgroundJunctions, holdsOnly, mirrorImageOf, mirrorOnly, squareJunctions, withMirrorImage } from './panels';
import { generateComponentFigure } from './components';
import { generateComponentLanes } from './componentLanes';
import { rerouteSharedCuts, rerouteFrameCuts } from './sharedCuts';
import { curveSharedCuts, curveSharpSharedTips } from './curvedCuts';
import {
	convertValidatedCutGeometry,
	CutGeometryError,
	type CutGeometry
} from '$lib/inverse/toHeartDesign';
import type { HeartColors, HeartDesign, LobeId, Vec } from '$lib/types/heart';
import { inferOverlapRect } from '$lib/utils/overlapRect';
import { lobesDrawnAlike, lobesShareTemplate, mapPointBetweenLobes, mirroredLobes } from '$lib/utils/symmetry';
import { holdingWidth, paperFaults, paperHolds, PAPER_NECK_MM, PRINT_WIDTH_MM, thinnestNeck, type Spared, type WeakPiece } from '$lib/geometry/paperNecks';
import { intersectionMarginPx } from '$lib/editor/curveIssues';
import { findSearchIssues, searchFingerIssues } from './searchClearance';
import { rasterizeDesign } from '$lib/paint/rasterize';
import {
	forest,
	area,
	ConstructionError,
	CompilationError,
	generateFigure,
	generateFourPortFigure,
	compile,
	spreadPorts,
	near,
	fourPortMotif,
	nestedFourPortMotif,
	originalFourPortMotif,
	balancedFourPortMotif,
	bentFourPortMotif,
	touchingFourPortMotif,
	withVisibleIslands,
	visibleIslandsSetAside,
	withExactArcs,
	arcSlipsSeen,
	withNearestIslands,
	withCounterWays,
	withChannels,
	withRemaking,
	islandsAtExtremesSeen,
	islandPortsSince,
	forgetIslandPorts,
	hasCounterContact,
	generateCheckedText,
	inside,
	distance,
	mix,
	sub,
	dot,
	cross,
	frameRing,
	boardFill,
	boardLines,
	boardPanels,
	boardRangeLines,
	boardRangePattern,
	boardRanges,
	boardWholeFill,
	boardWholePattern,
	boardWholeRadius,
	type Ring,
	type Frame,
	type FigureStyle,
	type OpenFrame,
	FITTED,
	WEDGES,
	SILHOUETTE,
	textPanel,
	type TextFrame,
	type Font,
	type Point,
	type Edge,
	textLines
} from './geometry';
export type GeneratorRequest = {
	mode: 'figure' | 'text';
	name: string;
	colors: HeartColors;
	contours?: Ring[];
	font?: Font;
	text?: string;
	frame?: Frame;
	frameSize?: number;
	scale?: number;
	/** The sunburst's circle as a share of its frame, four fifths unless its
	 * crown narrows (see `fitCircle`). */
	crown?: number;
	/** Hidden cuts found once for the motif's pictures (see `recipes`). */
	recipes?: readonly Recipe[];
	/** On a board circle past the touching circle: the motif kept whole with the
	 * grid's colours flipped, where that can be built, though it could be
	 * divided (asked for up to the size its recipe file's `whole` gives). */
	keepWhole?: boolean;
	style?: FigureStyle;
	textFrame?: TextFrame;
	/** How far the legs of a frame without a centre panel stop short of the
	 * motif (the wedges' tips, the silhouette's corner checks), when not the
	 * frame's own gap. */
	gap?: number;
	/** Letter cells fitted to their letters instead of square ones. */
	fittedCells?: boolean;
	/** The letters, or a motif standing in for one on a board, at this
	 * multiple of the frame's own size: the visitor's size setting. */
	letterScale?: number;
	/** For the small motifs and equal squares: the choice their default size
	 * made, which every other size keeps (see `withLayout`). */
	layout?: BoardLayout;
	/** The strips per side of the board a construction must lie on. */
	board?: number;
	/** For the small motifs of a motif that is its own mirror image: the
	 * checkerboard is woven mirrored too, where that cuts as well (one template
	 * for both lobes, see `checkeredLayouts`). */
	mirrorCells?: boolean;
	/** For the figure in the checks: how far down the heart's middle the
	 * visitor put the motif, and how far across it; otherwise its default
	 * size chooses, on the middle. */
	place?: number;
	side?: number;
	/** For woven text: the room around each letter in its cell, as a fraction
	 * of the letters' height (see `roomOf`); otherwise the frame's own. */
	room?: number;
};
/** The room a text asks around each letter in its cell (see `roomOf`): the
 * visitor's, else the airy or woven frame's own. */
const textRoom = (request: GeneratorRequest) => request.room ?? request.textFrame === 'air';
/** The request's text in cells in its frame (`generateTextGrid`): the cells
 * and letter size it asks for, laid out and joined as `layout` says besides. */
const textGridOf = (request: GeneratorRequest, layout: TextGridOptions = {}) =>
	generateTextGrid(request.text ?? '', request.font!, textRoom(request), textPanel(request.textFrame ?? 'woven'),
		{ fittedCells: request.fittedCells, letterScale: request.letterScale, ...layout });
/** The choice a motif on a board (small motifs, equal squares) made at its
 * default size: which of its `frameAlternatives`, on a board of how many
 * strips per side. */
export type BoardLayout = { alternative: number; board: number };
export type GeneratorResult = {
	design: HeartDesign;
	recipe: 'silhouette' | 'nested' | 'letters';
	/** The weave and picture are valid, but some paper is narrower than the
	 * usual cutting clearance. Shown with a warning naming the letters that
	 * cause it (none for figures), instead of being refused. `spacing` is the
	 * fraction of the clearance that every cut still keeps. */
	hardToCut?: { letters: string[]; spacing: number };
	/** For the small motifs and equal squares: the choice this heart's size
	 * kept, its default size's (see `withLayout`). */
	layout?: BoardLayout;
	/** For the figure in the checks: how far down the heart's middle the
	 * motif lies. */
	place?: number;
	/** The size the motif was built at, where the frame could not build the
	 * one asked for: a little smaller in the figure in the checks, where its
	 * strips could not all be whole; 70% on a board circle that cannot take a
	 * larger circle around this motif. */
	scale?: number;
	/** On a board circle over the corner squares: whether the motif sits on
	 * its smallest enclosing circle's centre rather than its box's. */
	enclosed?: boolean;
	/** On a board circle past the touching circle: the motif is kept whole,
	 * as it cannot be divided in four or `keepWhole` asked for it, the circle
	 * keeping the colour it has below (see `generate`). */
	whole?: boolean;
	/** On a board circle that covers the board's middle lines whole: the
	 * strips its squares show, the heart leaving those lines out (see
	 * `boardRanges`). */
	board?: number;
	/** How it was made, where not its frame's first way, for whoever asks why
	 * a heart looks as it does (the page reads none of it): the switches on
	 * as its cuts were finished (see `ambientSwitch`), and what the tier of
	 * its frame's recipes that built it turns on (see `Tier`), where the
	 * heart is made straight from that tier's cuts: a later retry that draws
	 * its own names none. */
	via?: { switches?: string[]; tier?: Tier };
};
/** A tier of a frame's recipes: what it turns on of the frame's options, the
 * first way turning on none. */
export type Tier = Record<string, boolean | number | undefined>;
/** A heart with the tier that built it (see `GeneratorResult.via`). */
function builtBy(heart: GeneratorResult, tier: Tier = {}): GeneratorResult {
	const on = Object.fromEntries(Object.entries(tier).filter(([, value]) => value !== undefined && value !== false));
	return Object.keys(on).length ? { ...heart, via: { ...heart.via, tier: on } } : heart;
}
/** The tier that built each construction kept unfinished (see
 * `RecipeContext`), for the hard-to-cut heart made of it. */
const tiersOf = new WeakMap<object, Tier>();
/** A construction made of another's cuts: built by the same tier. */
function madeOf<T extends object>(from: object, construction: T): T {
	const tier = tiersOf.get(from);
	if (tier) tiersOf.set(construction, tier);
	return construction;
}
/** Symmetric gates for a motif that is its own mirror image, after its own
 * (see `fittedGates`): those on the heart's middle further out or meeting the
 * motif on the middle itself, those beside it on the upper of two tied tips
 * rather than between them, then turned alike, towards or away from the
 * middle. */
type SymmetricGates = { ties?: GateTies; angles?: [number, number, number, number]; axisGap?: number; onMiddle?: boolean };
const SYMMETRIC_GATES: SymmetricGates[] = [
	{ axisGap: 2 }, { axisGap: 4 }, { onMiddle: true }, { ties: 'mirror' }, { ties: 'mirror', axisGap: 3 },
	...[.15, -.15, .3, -.3].flatMap(turn => (['mirror', true] as const).map(ties => ({ ties, angles: [0, turn, 0, -turn] as [number, number, number, number] })))
];
/** The pieces of `contours` but the largest, those most of `gates` meet
 * first (each the one it lies on or nearest), then the larger: an open
 * frame's other bases, for when its gates hold other pieces than its
 * largest (see `generateUsingRecipes`). */
function otherBases(contours: Ring[], gates: Point[]): Ring[] {
	const pieces = forest(contours).map(node => node.ring);
	const gap = (gate: Point, ring: Ring) => Math.min(...ring.map((p, i) => pointDistance(gate, p, ring[(i + 1) % ring.length])));
	const met = new Map(pieces.map(ring => [ring, gates.filter(gate => pieces.every(other => gap(gate, ring) <= gap(gate, other))).length]));
	const size = (ring: Ring) => Math.abs(area(ring));
	return pieces.sort((a, b) => size(b) - size(a)).slice(1).sort((a, b) => met.get(b)! - met.get(a)! || size(b) - size(a));
}
/** The frame without a centre panel that a figure request selects, if any. */
function openFrame(request: GeneratorRequest): OpenFrame | undefined {
	if (request.mode !== 'figure') return;
	return request.style === 'fitted' ? { ...FITTED, gap: request.gap ?? FITTED.gap } : request.style === 'wedges' ? { ...WEDGES, gap: request.gap ?? WEDGES.gap }
		: request.style === 'silhouette' ? { ...SILHOUETTE, gap: request.gap ?? SILHOUETTE.gap } : undefined;
}
/** Paper a hard-to-cut result keeps, as fractions of the grid clearance, from
 * widest to narrowest. Cuts on one sheet never cross or touch at any of them. */
export const HARD_TO_CUT_SPACINGS = [.1, .03, .01] as const;
function pointDistance(p: Point, a: Point, b: Point) {
	const d = sub(b, a),
		t = Math.max(
			0,
			Math.min(1, dot(sub(p, a), d) / Math.max(1e-20, dot(d, d)))
		);
	return distance(p, mix(a, b, t));
}
function linesCross(a: Point, b: Point, c: Point, d: Point) {
	const u = sub(b, a),
		v = sub(d, c),
		det = cross(u, v);
	if (Math.abs(det) < 1e-9)
		return (
			Math.min(
				pointDistance(a, c, d),
				pointDistance(b, c, d),
				pointDistance(c, a, b),
				pointDistance(d, a, b)
			) < 1e-7
		);
	const t = cross(sub(c, a), v) / det,
		s = cross(sub(c, a), u) / det;
	return t >= 0 && t <= 1 && s >= 0 && s <= 1;
}
const CUTS_CROSS = 'Cut paths intersect';
/** Validate the actual polygon cuts, not just their graph endpoints. */
function audit(edges: Edge[]) {
	// Repeated letters produce many distant segments. Sweep their bounding
	// boxes before the exact intersection test; validation stays identical.
	const sorted = edges.map(edge => ({
		edge, minX: Math.min(edge.from[0], edge.to[0]), maxX: Math.max(edge.from[0], edge.to[0]),
		minY: Math.min(edge.from[1], edge.to[1]), maxY: Math.max(edge.from[1], edge.to[1])
	})).sort((a, b) => a.minX - b.minX);
	for (let i = 0; i < sorted.length; i++)
		for (let j = i + 1; j < sorted.length; j++) {
			const u = sorted[i], v = sorted[j];
			if (v.minX > u.maxX + 1e-7) break;
			if (v.minY > u.maxY + 1e-7 || u.minY > v.maxY + 1e-7) continue;
			const a = u.edge, b = v.edge;
			if (a.family !== b.family && a.family !== 'AB' && b.family !== 'AB') continue;
			if (
				[a.from, a.to].some((p) =>
					[b.from, b.to].some((q) => distance(p, q) < 1e-7)
				)
			)
				continue;
			if (linesCross(a.from, a.to, b.from, b.to))
				throw new ConstructionError('topology', CUTS_CROSS);
		}
}
/** A conservative precheck for the straight contour construction. Final fitting
 * moves outlines by at most 0.025 units, so a sub-0.5 gap cannot become a 1.5
 * unit strip. Ignore nearby bends of the same path: only a remote return can
 * pinch paper. Checking these lines directly avoids repeated cubic fits. */
function hasSeverePinch(g: CutGeometry, factor = 1, { fixedOnly = false }: { fixedOnly?: boolean } = {}): boolean {
	const uses = new Map<string, number>();
	if (fixedOnly) for (const path of [...g.A_overlap_paths, ...g.B_overlap_paths])
		for (const ref of path) uses.set(ref.curve, (uses.get(ref.curve) ?? 0) + 1);
	const project = (p: Point, a: Point, b: Point) => {
		const d = sub(b, a);
		return Math.max(
			0,
			Math.min(1, dot(sub(p, a), d) / Math.max(1e-20, dot(d, d)))
		);
	};
	for (const family of [g.A_overlap_paths, g.B_overlap_paths]) {
		const paths = family.map((path) => {
			let length = 0;
			return path.map((ref) => {
				const p = g.curves[ref.curve].control_points as Ring;
				const a = p[ref.reverse ? 3 : 0],
					b = p[ref.reverse ? 0 : 3];
				const segment = { a, b, start: length, length: distance(a, b), fixed: (uses.get(ref.curve) ?? 1) === 1 };
				length += segment.length;
				return segment;
			});
		});
		// Every segment by the least x of its box, so that a pair further
		// apart across than a pinch is passed over without a look: the pairs
		// looked at, and the answer, are those of every pair.
		const sorted = paths.flatMap((path, i) => path.map((segment, m) => ({
			segment, i, m, minX: Math.min(segment.a[0], segment.b[0]), maxX: Math.max(segment.a[0], segment.b[0])
		}))).sort((p, q) => p.minX - q.minX);
		for (let x = 0; x < sorted.length; x++)
			for (let y = x + 1; y < sorted.length && sorted[y].minX < sorted[x].maxX + 0.5 * factor; y++) {
				// A pair once, the earlier along its path first.
				let first = sorted[x], second = sorted[y];
				if (first.i > second.i || first.i === second.i && first.m > second.m) [first, second] = [second, first];
				if (first.i === second.i && second.m < first.m + 2) continue;
				const a = paths[first.i], u = first.segment, v = second.segment;
				if (fixedOnly && (!u.fixed || !v.fixed)) continue;
				if (
					Math.max(u.a[1], u.b[1]) + 0.5 * factor <= Math.min(v.a[1], v.b[1]) ||
					Math.max(v.a[1], v.b[1]) + 0.5 * factor <= Math.min(u.a[1], u.b[1])
				)
					continue;
				const pairs = [
					[0, project(u.a, v.a, v.b)],
					[1, project(u.b, v.a, v.b)],
					[project(v.a, u.a, u.b), 0],
					[project(v.b, u.a, u.b), 1]
				];
				for (const [t, s] of pairs) {
					const p = mix(u.a, u.b, t),
						q = mix(v.a, v.b, s);
					if (distance(p, q) >= 0.5 * factor) continue;
					if (first.i === second.i) {
						const along = v.start + s * v.length - u.start - t * u.length;
						if (
							along < 3 * factor ||
							[a[0].a, a.at(-1)!.b].some(
								(end) =>
									distance(p, end) < factor || distance(q, end) < factor
							)
						)
							continue;
					}
					return true;
				}
			}
	}
	return false;
}
function cutParity(g: CutGeometry, p: Point) {
	let value = (g.A_overlap_paths.length % 2) ^ (g.B_overlap_paths.length % 2);
	for (const [family, paths] of [
		g.A_overlap_paths,
		g.B_overlap_paths
	].entries())
		for (const path of paths) {
			const ring: Ring = [[0, 0]];
			for (const ref of path) {
				const points = g.curves[ref.curve].control_points as Ring;
				const from = ref.reverse ? points[3] : points[0],
					to = ref.reverse ? points[0] : points[3];
				if (ring.length === 1) ring.push(from);
				ring.push(to);
			}
			ring.push(family === 0 ? [0, 100] : [100, 0]);
			if (inside(p, ring)) value ^= 1;
		}
	return value;
}
function orientForeground(g: CutGeometry, artwork: Ring[]) {
	// Pick a point immediately inside an original filled boundary, then choose
	// the colour phase algebraically. No fitting or optimisation is involved.
	for (const r of artwork)
		for (let i = 0; i < r.length; i++) {
			const a = r[i],
				b = r[(i + 1) % r.length],
				m = mix(a, b, 0.5),
				d = sub(b, a),
				len = distance(a, b);
			if (len < 0.02) continue;
			const p: Point = [
				m[0] - (d[1] / len) * 0.005,
				m[1] + (d[0] / len) * 0.005
			];
			if (artwork.reduce((n, ring) => n ^ Number(inside(p, ring)), 0)) {
				g.phase = (1 ^ cutParity(g, p)) as 0 | 1;
				return;
			}
		}
	throw new ConstructionError('empty', 'No filled area');
}
function fidelity(
	design: HeartDesign,
	artwork: Ring[],
	domain: Ring[],
	edges: Edge[],
	background: Ring[] = []
) {
	const n = 160,
		mask = rasterizeDesign(design, n).data;
	// Repeated text has many contours; only nearby letters can contain a sample.
	const bounds = artwork.map((ring) => ({
		ring,
		minX: Math.min(...ring.map((p) => p[0])),
		maxX: Math.max(...ring.map((p) => p[0])),
		minY: Math.min(...ring.map((p) => p[1])),
		maxY: Math.max(...ring.map((p) => p[1]))
	}));
	for (let y = 0; y < n; y++)
		for (let x = 0; x < n; x++) {
			const p: Point = [((x + 0.5) * 100) / n, ((y + 0.5) * 100) / n];
			if (
				!domain.some((r) => inside(p, r)) ||
				background.some((r) => inside(p, r))
			)
				continue;
			const desired = bounds.reduce(
				(a, b) => a ^ Number(
					p[0] >= b.minX && p[0] <= b.maxX &&
					p[1] >= b.minY && p[1] <= b.maxY && inside(p, b.ring)
				), 0
			);
			if (desired === mask[y * n + x]) continue;
			// The converter fits smooth cubics to flattened font outlines. Differences
			// are allowed only within 0.2 mm of that boundary, never within a letter,
			// hole, dot or empty area. Shared cuts have no visible boundary to excuse.
			const close = [...artwork, ...domain].some((r) =>
				r.some((a, i) => pointDistance(p, a, r[(i + 1) % r.length]) < 0.2)
			);
			const onShared = edges.some(
				(e) => e.family === 'AB' && pointDistance(p, e.from, e.to) < 1e-7
			);
			if (!close && !onShared)
				throw new ConstructionError(
					'topology',
					`Converted template does not reproduce the artwork: ${p} wanted ${desired} got ${mask[y * n + x]} phase ${design.weaveParity}`
				);
		}
}
type Construction = ReturnType<typeof generateFigure> & {
	domain?: Ring[];
	background?: Ring[];
	overlapAspectRatio?: number;
	/** The strips it has where a circle on the chosen board covers its
	 * middle lines whole and leaves them out (see `boardRanges`). */
	strips?: number;
};

/** The whole sheet, the domain of a picture that fills it (a board's). */
const SHEET: Ring = [[0, 0], [100, 0], [100, 100], [0, 100]];

/** A figure's request with its motif's hairline spurs gone, as the generator
 * draws it (see `withoutSpurs`). */
export const spurless = (request: GeneratorRequest): GeneratorRequest =>
	request.mode === 'figure' && !request.font && request.contours ? { ...request, contours: withoutSpurs(request.contours) } : request;

/** The hearts stored recipes draw on the request's picture, where they fit
 * its outline and cut cleanly (see `recipes`), up to `count`: a motif's own
 * on the picture it was solved on, the generator's own as it told it; with
 * `topology`, a topology's on the picture `known` tells (the generator's own
 * heart's, see `fromTopology`), its motif's hairline spurs gone as the
 * generator draws it: each placed straight first, then on a board those that
 * drew no heart so going round the motif (see `topologyConstruction`), so
 * that one drawn only so takes no place another drew straight (in the rays,
 * over ten motifs at every sixth size, going round drew no better heart and
 * made the wreath's 4 s slower). A board's heart says what its picture shows as the
 * board circle's own does: the motif on its enclosing circle over the corner
 * squares, and the strips where it leaves the middle lines out. */
export const storedHearts = (request: GeneratorRequest, recipes = request.recipes, topology = false, count = 1, known: Known = {}): GeneratorResult[] =>
	storedDrawings(request, recipes, { topology, count, known }).map(drawn => drawn.heart);

/** A stored recipe's heart (see `storedHearts`): the topology recipe it drew
 * (`of`), whether its places were found straight, and where they fell (see
 * `topologyConstruction`). */
type Drawing = { heart: GeneratorResult; of?: TopologyRecipe; straight: boolean; places?: Point[][]; construction?: ReturnType<typeof recipeConstruction> };

/** A construction a stored recipe drew, finished as the page shows its heart. */
function finishedStored(request: GeneratorRequest, construction: ReturnType<typeof recipeConstruction>, strips: number | undefined): GeneratorResult {
	const heart = finishConstruction(request, { ...construction, ...request.style === 'board' ? { domain: [SHEET] } : {} }, 'nested');
	return request.style === 'board' ? { ...heart, enclosed: true, ...heart.design.gridSize.x !== strips && { board: strips } } : heart;
}

/** See `storedHearts`. Those whose cuts a recipe placed but that do not finish
 * clean (paper too narrow) go to `unfinished` (see `harderStored`). With
 * `ownOnly`, only the recipes solved on this very motif. */
function storedDrawings(request: GeneratorRequest, recipes = request.recipes,
	{ topology = false, count = 1, known = {}, unfinished, ownOnly = false }: { topology?: boolean; count?: number; known?: Known; unfinished?: Construction[]; ownOnly?: boolean } = {}): Drawing[] {
	if (request.mode !== 'figure' || !recipes?.length) return [];
	// The board the generator builds: the board circle's five strips where the visitor chose none.
	const strips = request.style === 'board' ? request.board ?? BOARD_STRIPS.board.initial : request.board;
	const hearts: Drawing[] = [], listed = recipesAt(recipes, request.style ?? 'rays', strips, request.scale ?? .7, request.gap ?? 3);
	// Each construction, and the recipe it draws where a later one may draw it again.
	const constructions: { construct: () => (ReturnType<typeof recipeConstruction> & { places?: Point[][] }) | undefined; of?: TopologyRecipe; straight?: boolean }[] = [], drew = new Set<TopologyRecipe>();
	if (topology) {
		const shown = picture(spurless(request), known);
		if (!shown?.rings.length || shown.motif === undefined) return [];
		// Those listed at this size, and a pair's (see `frame`) carried to this
		// board's outline wherever the picture is of its pair.
		const board = shown.rings.slice(0, shown.motif), nesting = nestingOf(shown.rings.slice(shown.motif));
		const framed = recipes.filter((r): r is TopologyRecipe => isTopology(r) && !!r.frame && r.style === request.style && r.motif === nesting);
		const blobs = framed.length ? blobsOf(board).sig : undefined;
		const carried = framed.filter(r => r.frame!.blobs === blobs).map(r => {
			const c = carryTopology(r, r.frame!, board);
			return c && r.extra ? { ...c, extra: true } : c;
		}).filter((r): r is TopologyRecipe => !!r);
		const mine = [...listed.filter(isTopology), ...carried];
		if (!mine.length) return [];
		const o = boardOutline(board);
		// A topology's recipe solved on this very motif (its places lie on its
		// outline) first, the one solved for this size first of those: it draws
		// the solve itself.
		const step = Math.round((request.scale ?? .7) * 100);
		const own = mine.filter(recipe => motifFit(recipe, shown) < SOLVED_ON)
			.sort((a, b) => Number(!a.solved?.includes(step)) - Number(!b.solved?.includes(step)));
		const ordered = ownOnly ? own : [...own, ...mine.filter(recipe => !own.includes(recipe))];
		for (const recipe of ordered) constructions.push({ construct: () => topologyConstruction(recipe, shown, o, false), of: recipe, straight: true });
		// Those going round the motif share one allowance of work (FALLBACK_WORK).
		const work = { left: FALLBACK_WORK };
		if (request.style === 'board') for (const recipe of ordered) constructions.push({ construct: () => drew.has(recipe) ? undefined : topologyConstruction(recipe, shown, o, 'only', work), of: recipe });
	} else for (const recipe of listed) if (!isTopology(recipe)) constructions.push({ construct: () => {
		const shown = picture(request, recipe.known), o = shown?.rings.length ? outlineFor(recipe, shown) : undefined;
		return o && recipeConstruction(recipe, o);
	} });
	// A pair's extra recipes drawn besides the others, `count` of those first
	// as without them, then up to as many of these.
	const firsts = constructions.filter(c => !c.of?.extra), extras = constructions.filter(c => c.of?.extra);
	let drawnFirst = 0;
	for (const { construct, of, straight } of [...firsts, ...extras]) {
		if (of?.extra ? hearts.length - drawnFirst >= count : drawnFirst >= count) continue;
		let construction: ReturnType<typeof construct>;
		try {
			construction = construct();
			if (!construction) continue;
			hearts.push({ heart: finishedStored(request, construction, strips), of, straight: !!straight, places: construction.places, construction });
			if (of) drew.add(of);
			if (!of?.extra) drawnFirst++;
		} catch (error) {
			refusal(error);
			if (construction && unfinished) unfinished.push({ ...construction, ...request.style === 'board' ? { domain: [SHEET] } : {} });
		}
	}
	return hearts;
}

/** The heart a motif's own stored recipe draws on the request's picture, where
 * one fits its outline and cuts cleanly (see `recipes`). */
export const fromStoredRecipe = (request: GeneratorRequest, recipes = request.recipes): GeneratorResult | undefined => storedHearts(request, recipes)[0];

/** How many of its topology's stored recipes a heart is drawn with, the best
 * kept (see `fromTopology`). */
const TOPOLOGY_TRIES = 3;
/** How near its outline, as a share of its size, a recipe's places lie on the
 * motif it was solved on (see `motifFit`). */
const SOLVED_ON = .005;

/** The best heart its topology's stored recipes draw where one held on this
 * very motif is drawn at a size it was solved for (`solved`): topology.mjs
 * lists it there only where it beats the generator's own heart, and so does
 * any that beats it, so the page draws them without making that one (the
 * wreath's in the rays takes twenty seconds), with the next `TOPOLOGY_TRIES`
 * less one compared (see `fromTopology`); off a board, whose circle that
 * heart tells the picture. */
function fromSolve(request: GeneratorRequest): GeneratorResult | undefined {
	const step = Math.round((request.scale ?? .7) * 100), shown = request.style === 'board' ? undefined : picture(spurless(request), {});
	if (shown?.motif === undefined) return;
	const recipes = request.recipes?.filter(isTopology) ?? [], solved = recipes.filter(recipe => recipe.solved?.includes(step) && motifFit(recipe, shown) < SOLVED_ON);
	const [held] = solved.length ? storedHearts(request, solved, true) : [];
	if (!held || held.hardToCut) return;
	const others = storedHearts(request, recipes.filter(recipe => !solved.includes(recipe)), true, TOPOLOGY_TRIES - 1).filter(heart => !heart.hardToCut);
	const measured = [held, ...others].map(heart => ({ heart, m: cutMeasures(heart.design, shown.rings) }));
	return improveSharedConnections(measured.reduce((a, b) => betterCuts(b.m, a.m) ? b : a).heart, { keepTemplate: true });
}

/** What the generator's own heart tells its picture (see `Known`), as the page
 * takes it at the size `asked`. */
export const knownOf = (own: GeneratorResult, asked: number): Known => ({
	place: own.place, board: own.board ?? own.design.gridSize.x,
	circle: own.scale !== undefined ? own.scale < asked ? own.scale : 'large' : undefined,
	enclosed: asked > .85 ? !!own.enclosed : undefined, whole: asked > .7 ? !!own.whole : undefined
});

/** The best heart its topology's stored recipes draw (see `recipes`) on the
 * picture of the generator's own heart `own` (the motif kept whole, or on a
 * larger circle, where it keeps one), the first `TOPOLOGY_TRIES` that cut
 * cleanly compared, where it is better than `own` (see `betterCuts`), or
 * that is hard to cut, or there is none. It tells the page the picture as
 * `own` does. */
export function fromTopology(request: GeneratorRequest, own?: GeneratorResult): GeneratorResult | undefined {
	const stored = storedAgainst(request, own);
	return stored?.firmer ? stored.heart : undefined;
}

/** The best heart the stored recipes draw on `own`'s picture (see `fromTopology`), and whether it is the one to
 * keep by `firmerCuts`: also where it is not, for `generate` to look at the two as they are finished. */
function storedAgainst(request: GeneratorRequest, own?: GeneratorResult): { heart: GeneratorResult; firmer: boolean } | undefined {
	const known = own ? knownOf(own, request.scale ?? .7) : {}, unfinished: Construction[] = [];
	const recipes = request.recipes ?? [], usual = recipes.filter(r => !(isTopology(r) && r.extra)), extras = recipes.filter(r => isTopology(r) && r.extra);
	const firsts = storedDrawings(request, usual, { topology: true, count: TOPOLOGY_TRIES, known, unfinished }).filter(({ heart }) => !heart.hardToCut);
	const shown = picture(spurless(request), known), measure = (heart: GeneratorResult) => cutMeasures(heart.design, shown!.rings);
	// A pair's extra recipes, each a motif's own solve (see `pairs.mjs`), for that motif alone, where its others'
	// best heart tears or needs two templates.
	const wanting = shown && extras.length && !firsts.some(d => { const m = measure(d.heart); return !m[0] && !m[1]; });
	const drawn = [...firsts, ...wanting ? storedDrawings(request, extras, { topology: true, count: TOPOLOGY_TRIES, known, ownOnly: true }).filter(({ heart }) => !heart.hardToCut) : []];
	if (!drawn.length) {
		const harder = own?.hardToCut ? harderStored(request, own, unfinished, known) : undefined;
		return harder && { heart: harder, firmer: true };
	}
	// The best heart drawn (as its cuts are, before any refining) refined, by its
	// hidden cuts' ends, then its construction's cuts; and where a pair's extra
	// recipes are drawn, the best of theirs too: an extra one
	// looking better drawn may refine less far than one of the pair's first
	// (the candy on five strips at 81%, holding at 90 mm from the first, 170 mm
	// from an extra), so the page's heart without them stays one to choose from.
	// Refining compares hearts before their connections are bent, which may
	// rank them otherwise: the refined heart is kept only if still better bent.
	const measured = drawn.map(d => ({ ...d, m: measure(d.heart) }));
	const bestOf = (list: typeof measured) => list.length ? [list.reduce((a, b) => betterCuts(b.m, a.m) ? b : a)] : [];
	// The extra one only where drawn it already tears less or shares a template the other does not: refining costs seconds.
	const [first] = bestOf(measured.filter(d => !d.of?.extra)), [extra] = bestOf(measured.filter(d => d.of?.extra));
	const told = (heart: GeneratorResult) => own ? { ...heart, scale: own.scale, enclosed: own.enclosed, whole: own.whole, board: own.board ?? heart.board } : heart;
	// Shown on the way, before it is refined, where it already cuts better than the generator's heart.
	const drawnFirst = first && improveSharedConnections(first.heart, { keepTemplate: true });
	if (drawnFirst && (!own || own.hardToCut || firmerCuts(drawnFirst.design, measure(drawnFirst), own.design, measure(own)))) progress(told(drawnFirst));
	const promising = extra && (!first || extra.m[0] < first.m[0] || (extra.m[0] === first.m[0] && extra.m[1] < first.m[1]));
	const unbent = [...new Set([...first ? [first] : [], ...promising ? [extra!] : []].flatMap(first => {
		const ended = endsRefined(request, first, shown!);
		return [first.heart, ended.heart, refined(request, ended, shown!).heart];
	}))];
	const best = unbent.map(heart => improveSharedConnections(heart, { keepTemplate: true })).reduce((a, b) => firmerCuts(b.design, measure(b), a.design, measure(a)) ? b : a);
	// Its lobes mirror images but for a hair (a cut split once more on one side), cut from one template where
	// that is no worse (see `mirroredLobes`): the gingerbread man on five strips at 100%.
	const mirrored = mirroredLobes(best.design.fingers, SHARED_NEAR), sharing = mirrored && { ...best, design: { ...best.design, fingers: mirrored } };
	const heart = sharing && betterCuts(measure(sharing), measure(best)) ? sharing : best;
	if (!own) return { heart, firmer: true };
	return { heart: told(heart), firmer: !!own.hardToCut || firmerCuts(heart.design, measure(heart), own.design, measure(own)) };
}

/** Where the generator's own heart is hard to cut and no recipe's finishes
 * clean: the recipes' cuts on the picture finished as hard to cut, the
 * generator's way (see `hardToCutResult`), shown where that is no harder to
 * cut (as wide a spacing kept, no more narrow strips) and its cuts are better
 * (`betterCuts`): a cow on seven strips at 45% from five places the paper may
 * tear to none. */
function harderStored(request: GeneratorRequest, own: GeneratorResult, unfinished: Construction[], known: Known): GeneratorResult | undefined {
	if (request.style !== 'board' || !unfinished.length) return;
	const heart = hardToCutResult(request, unfinished.map(construction => ({ construction, recipe: 'nested' as const })), sharedFits);
	if (!heart) return;
	const strips = request.board ?? BOARD_STRIPS.board.initial, rings = picture(spurless(request), known)!.rings;
	const told = { ...heart, enclosed: own.enclosed, scale: own.scale, whole: own.whole, board: own.board ?? (heart.design.gridSize.x !== strips ? strips : undefined) };
	if (!heart.hardToCut) return told;
	const a = hardness(heart), b = hardness(own);
	return a.spacing >= b.spacing && a.narrow <= b.narrow && betterCuts(cutMeasures(heart.design, rings), cutMeasures(own.design, rings)) ? told : undefined;
}

/** How hard a heart is to cut, as `hardToCutResult` ranks: the spacing kept
 * (see `HARD_TO_CUT_SPACINGS`), and how many strips are narrower than the
 * clearance. */
function hardness(result: GeneratorResult) {
	const { design } = result, full = intersectionMarginPx(inferOverlapRect(design.fingers, design.gridSize), gridClearanceScale(design.gridSize.x, design.gridSize.y));
	return { spacing: result.hardToCut?.spacing ?? 1, narrow: findSearchIssues(design.fingers, full).size };
}

/** How many hearts refining a recipe's heart by its hidden cuts' ends draws
 * at most, and the moves, in the sheet's units along its edge, an end makes
 * (see `endsRefined`). */
const ENDS_DRAWS = 12, ENDS_STEPS = [1.5, -1.5, 3, -3];
/** How many hearts refining a recipe's heart on its construction's cuts draws
 * at most since its last firmer one, and in all, and in how many places at
 * most its paper may tear for that; then tidying it, since its last tidier
 * one, and in all (see `refined`). */
const REFINE_DRAWS = 12, REFINE_MOST = 32, REFINE_FEW = 5, TIDY_DRAWS = 6, TIDY_MOST = 16;
/** The steps, in the sheet's units along its outline, a switch slides in
 * refining, and how near where its paper may tear (a weak piece, or the neck
 * it hangs by) a cut must be to be moved, here and in `endsRefined`. */
const REFINE_STEPS = [.5, -.5, 1.5, -1.5, 3, -3], REFINE_NEAR = 10;
/** How far, in the sheet's units, refining bends a shared cut across its course (see `refined`). */
const REFINE_BENDS = [.5, -.5, 1.5, -1.5];
/** How sharp a shared cut's bend, in degrees, tidying straightens (see `refined`). */
const TIDY_BEND = 10;
/** The widest print `holdingWidth` looks at by default, and its steps. */
const HOLDING_MOST = 200, HOLDING_STEP = 10;
/** How much wider, in millimetres on a template printed PRINT_WIDTH_MM wide,
 * the thinnest neck a heart's paper hangs by must be to be firmer, and how
 * much longer its cuts may then be; past NECK_ENOUGH a neck is wide enough
 * (see `necksOf`). */
const NECK_STEP = .25, NECK_LONGER = 1.02, NECK_ENOUGH = 2 * PAPER_NECK_MM;
/** How near the board circle, in the sheet's units, a shared piece's ends lie
 * for tidying to lay it along the circle, and how much longer the cuts may
 * then be (see `refined`). */
const ARC_NEAR = .05, ARC_LONGER = 1.03;
/** How many more hidden turns a wider neck may cost (see `widerNeck`): the star's
 * top on five strips at 100%, 1.18 mm → 2.68 mm for two. */
const NECK_TURNS = 2;

/** The narrowest print at which a heart's paper holds, as the design page
 * offers it (see `holdingWidth`; past its widest, one step wider). */
const holdingWidths = new WeakMap<HeartDesign, number>();
function holdsAt(design: HeartDesign): number {
	if (!holdingWidths.has(design)) holdingWidths.set(design, holdingWidth(design) ?? HOLDING_MOST + HOLDING_STEP);
	return holdingWidths.get(design)!;
}

/** How far apart, as a share of the square, a heart's lobes may lie from
 * mirror images to be cut from one template (see `mirroredLobes`). */
const SHARED_NEAR = .01;

/** How many of a heart's narrowest necks are looked at (the star's top tip
 * on five strips: its two needles' holds and four by the circle about as
 * narrow), how far about one found, in millimetres, the next is looked for,
 * and how far about a needle its symmetry cuts no piece is (whose paper
 * stays thin a while: an 18° point is 2.5 mm wide 8 mm in) (see `necksOf`). */
const NECKS = 6, NECK_APART = 3, MIDDLE_APART = 8;
/** How many of them a move with better cuts must keep about as wide: the later
 * ones, each found with the paper about those before cut away, are too rough a
 * measure to refuse a move (all six held, the penguin on seven strips at 75%
 * kept 58 hidden turns of the 34 straightening takes it to). */
const NECKS_HELD = 3;

/** The NECKS narrowest necks a heart's paper hangs by printed PRINT_WIDTH_MM
 * wide (see `thinnestNeck`), narrowest first, each NECK_ENOUGH at most, and
 * the places of those narrower: each next one found with the paper about those
 * before left out, as about the needles its symmetry cuts, whose points no
 * move widens (see `middleNeedles`); how wide those needles are held counts
 * as a neck instead (see `middleNeedleBases`: the star's top tip, held where
 * the cuts leave its flanks). Around a star's tip several necks are thin:
 * a move that widens one but the narrowest still counts. */
type Necks = {
	mm: number[]; at: WeakPiece[]; spared: Spared[];
	// Those found and not yet ranked: each lobe's next thinnest neck (looked for again only on the lobe
	// one was taken from, the paper about it left out there alone), those done, and the needles' holds.
	next: Partial<Record<LobeId, { mm: number; at?: WeakPiece }>>; done: Set<LobeId>; bases: (WeakPiece & { mm: number })[];
};
const necks = new WeakMap<HeartDesign, Necks>(), LOBES = ['left', 'right'] as const;
/** The `k`-th narrowest neck (see above), found when first asked for. */
function neckAt(design: HeartDesign, k: number): number {
	let found = necks.get(design);
	if (!found) necks.set(design, found = {
		mm: [], at: [], spared: middleNeedles(design).map(p => ({ ...p, mm: MIDDLE_APART, kept: true })), next: {}, done: new Set(),
		bases: middleNeedleBases(design).filter(b => b.mm < NECK_ENOUGH).sort((a, b) => a.mm - b.mm)
	});
	while (found.mm.length <= k) {
		for (const lobe of LOBES) if (!found.next[lobe] && !found.done.has(lobe)) {
			const here: WeakPiece[] = [], w = Math.min(thinnestNeck(design, { at: here, spared: found.spared, sparedMm: NECK_APART, lobes: [lobe] }), NECK_ENOUGH);
			found.next[lobe] = { mm: w, at: w < NECK_ENOUGH ? here[0] : undefined };
			if (w >= NECK_ENOUGH || !here.length) found.done.add(lobe);
		}
		const lobe = LOBES.filter(l => found.next[l]).sort((a, b) => found.next[a]!.mm - found.next[b]!.mm)[0];
		const base = found.bases[0], neck = lobe && found.next[lobe];
		if (!base && !neck) break;
		if (base && (!neck || base.mm < neck.mm)) {
			found.bases.shift();
			found.mm.push(Math.max(base.mm, found.mm.at(-1) ?? 0));
			found.at.push(base);
		} else {
			found.next[lobe!] = undefined;
			// None narrower than the one before: with the paper about that one cut away, a way round it may
			// be narrower than any it had (see `thinnestNeck`).
			found.mm.push(Math.max(neck!.mm, found.mm.at(-1) ?? 0));
			if (neck!.at) {
				found.at.push(neck!.at);
				found.spared.push(neck!.at);
			}
		}
	}
	return found.mm[k] ?? NECK_ENOUGH;
}
function necksOf(design: HeartDesign): { mm: number[]; at: WeakPiece[] } {
	const mm = Array.from({ length: NECKS }, (_, k) => neckAt(design, k));
	return { mm, at: necks.get(design)!.at };
}

/** Whether `a`'s narrowest necks (see `necksOf`) are wider than `b`'s: the
 * first that differs by NECK_STEP wider, each next looked for only while they
 * are as wide; or, none differing that much, wider by twice that all told (a
 * neck that widens past others as narrow leaves each place in the order a
 * little wider: the star's top tip held 0.4 mm wider where four more are as
 * narrow as it was); and whether none is that much narrower. Of the `count`
 * narrowest. */
const neckWider = (a: HeartDesign, b: HeartDesign, count = NECKS) => {
	let wider = 0;
	for (let k = 0; k < count; k++) {
		const x = neckAt(a, k), y = neckAt(b, k);
		if (Math.abs(x - y) >= NECK_STEP) return x > y;
		wider += x - y;
	}
	return wider >= 2 * NECK_STEP;
};
const neckAsWide = (a: HeartDesign, b: HeartDesign) => Array.from({ length: NECKS_HELD }, (_, k) => k).every(k => neckAt(a, k) > neckAt(b, k) - NECK_STEP);

/** Whether cuts measured `a` (see `cutMeasures`) on `designA` are firmer than
 * `b`'s: better (`betterCuts`), or, as torn as each other, holding at a
 * narrower print, and not sharper or much busier; or, holding as well,
 * hanging by wider narrowest necks (`necksOf`), and no sharper, no busier and
 * hardly longer. */
export function firmerCuts(designA: HeartDesign, a: readonly number[], designB: HeartDesign, b: readonly number[]): boolean {
	if (a[0] !== b[0] || a[1] !== b[1]) return betterCuts(a, b);
	if (a[0]) {
		const ha = holdsAt(designA), hb = holdsAt(designB);
		if (ha !== hb) return ha < hb && a[2] <= b[2] && a[3] <= 1.25 * b[3] + 2 && a[4] <= 1.05 * b[4];
	}
	if (widerNeck(designA, a, designB, b)) return true;
	return !widerNeck(designB, b, designA, a) && betterCuts(a, b);
}

/** Whether cuts measured `a` on `designA` hang by wider narrowest necks than
 * `b`'s (see `neckWider`, `firmerCuts`), and are no sharper, hardly busier
 * and hardly longer. While paper may tear only its narrowest neck counts:
 * small gains on later ones led the dog on seven strips at 75% off the neck
 * that tears, its moves spent with a place left. */
const widerNeck = (designA: HeartDesign, a: readonly number[], designB: HeartDesign, b: readonly number[]) =>
	a[2] <= b[2] && a[3] <= b[3] + NECK_TURNS && a[4] <= NECK_LONGER * b[4] && neckWider(designA, designB, a[0] ? 1 : NECKS);

/** Pieces of paper a heart notes (see `paperNecks`), in its picture's units. */
function inPicture(design: HeartDesign, pieces: WeakPiece[]): Point[] {
	const rect = inferOverlapRect(design.fingers, design.gridSize);
	return pieces.map(({ x, y }): Point => [(x - rect.left) / rect.width * 100, (y - rect.top) / rect.height * 100]);
}

/** Where a heart's paper may tear (see `paperFaults`), in its picture's units:
 * each weak piece, or, `byNecks`, the neck it hangs by (the piece itself
 * where none is found). */
function weakPoints(design: HeartDesign, byNecks: boolean): Point[] {
	const where: WeakPiece[] = [], necks: (WeakPiece & { mm: number })[] = [];
	paperFaults(design, byNecks ? { where, necks } : { where });
	return inPicture(design, necks.length ? necks : where);
}

/** Where a heart's narrowest necks are (see `necksOf`), in its picture's units, those narrower than NECK_ENOUGH. */
function neckPoints(design: HeartDesign): Point[] {
	return inPicture(design, necksOf(design).at);
}

/**
 * A board heart a topology recipe drew straight, refined by its hidden cuts'
 * ends: while its paper may tear, an end of the hidden cut nearest where is
 * moved a step along its edge of the board (see `movedEnd`) or its ring of the
 * motif, its mirror image's too where the lobes share a template, then those
 * of the next nearest, and the first move whose heart has better cuts is kept
 * (see `betterCuts`), up to ENDS_DRAWS hearts drawn, each its recipe drawn
 * anew. One recipe for a topology so fits each motif and size of it, its cuts'
 * ends taken from another motif's solve leaving a sliver of paper by a line,
 * the paper's edge or the motif.
 */
function endsRefined<T extends Drawing & { m: number[] }>(request: GeneratorRequest, drawn: T, shown: { rings: Ring[]; motif?: number }): T {
	if (request.style !== 'board' || !drawn.of || !drawn.straight || !drawn.places || !drawn.m[0] || shown.motif === undefined) return drawn;
	const o = boardOutline(shown.rings.slice(0, shown.motif)), strips = request.board ?? BOARD_STRIPS.board.initial;
	const draw = (recipe: TopologyRecipe, moves: Map<string, number>) => {
		try {
			const construction = topologyConstruction(recipe, shown, o, false, undefined, moves);
			if (!construction) return;
			const heart = finishedStored(request, construction, strips);
			return heart.hardToCut ? undefined : { heart, places: construction.places, construction, m: cutMeasures(heart.design, shown.rings) };
		} catch (error) {
			refusal(error);
		}
	};
	type End = { e: number; t: number } | { m: number; i: number };
	let best = { ...drawn, places: drawn.places, moves: new Map<string, number>() }, draws = 0;
	// A point `by` units along an edge from `t` of the way along it; where an end lies.
	const edgeAt = (e: number, t: number, by = 0) => alongEdge(o.edges[e], t + by / o.edges[e].cum[o.edges[e].cum.length - 1]);
	const at = (end: End): Point => 'e' in end ? edgeAt(end.e, end.t) : best.places[end.m][end.i];
	const near = (p: Point, q: Point) => Math.hypot(p[0] - q[0], p[1] - q[1]) < MIRROR_NEAR;
	// The recipe and the places' moves with an end moved `by` along its edge or ring.
	const move = (step: { recipe: TopologyRecipe; moves: Map<string, number> } | undefined, end: End, by: number) => {
		if (!step) return;
		if ('m' in end) {
			const key = `${end.m},${end.i}`;
			return { recipe: step.recipe, moves: new Map(step.moves).set(key, (step.moves.get(key) ?? 0) + by) };
		}
		const recipe = movedEnd(step.recipe, o, end.e, end.t, by);
		return recipe && { recipe, moves: step.moves };
	};
	while (best.m[0] && draws < ENDS_DRAWS) {
		const weak = weakPoints(best.heart.design, false), cuts = hiddenCuts(best.of!, o, best.places);
		const ends = cuts.flatMap(cut => cut.ends);
		const mirror = (end: End) => {
			const p = at(end), q: Point = [p[1], p[0]];
			return near(p, q) ? null : ends.find(other => near(at(other), q));
		};
		const shared = !best.m[1];
		const nearest = cuts.map(cut => ({ ...cut, d: Math.min(...weak.map(w => pointDistance(w, cut.a, cut.b))) }))
			.filter(cut => cut.d < REFINE_NEAR).sort((a, b) => a.d - b.d);
		let better: typeof best | undefined;
		search: for (const cut of nearest) for (const end of cut.ends) {
			const partner = shared ? mirror(end) : undefined;
			// One a lobe's template shares with the other's moves with its image or not at all.
			if (shared && !partner) continue;
			for (const by of ENDS_STEPS) {
				let step = move({ recipe: best.of!, moves: best.moves }, end, by);
				// Its image the mirrored way: along its edge as it goes, round a ring against its order.
				if (partner && step) {
					let sign = -1;
					if ('e' in end && 'e' in partner) {
						const p = edgeAt(end.e, end.t, by), off = (k: number) => { const q = edgeAt(partner.e, partner.t, k * by); return Math.hypot(q[0] - p[1], q[1] - p[0]); };
						sign = off(1) < off(-1) ? 1 : -1;
					}
					step = move(step, partner, sign * by);
				}
				if (!step) continue;
				if (draws++ >= ENDS_DRAWS) break search;
				const next = draw(step.recipe, step.moves);
				if (next && betterCuts(next.m, best.m)) { better = { ...best, ...next, of: step.recipe, moves: step.moves }; break search; }
			}
		}
		if (!better) break;
		best = better;
	}
	return best;
}

/** A move of a construction's cuts (see `cutMoves`). */
type CutMove = { kind: 'slide'; at: Point; by: number } | { kind: 'bend'; from: Point; to: Point; by: number } | { kind: 'straighten'; at: Point }
	| { kind: 'arc'; from: Point; to: Point };

/**
 * A board heart a topology recipe drew straight (and `endsRefined`), refined
 * on its construction's own cuts: while its paper may tear (in REFINE_FEW
 * places at most: where it tears in more, a move frees too little of it to pay
 * for its draws), a switch by the neck a weak piece hangs by (the nearest
 * first) is slid a step along its outline, then a shared cut there is bent
 * across its course (see `cutMoves`), its mirror image's too where the lobes
 * share a template, and the first move whose heart, its shared
 * connections bent as shown, is firmer is kept (see `firmerCuts`: better cuts,
 * or as torn holding at a narrower print) and tried again first; up to
 * REFINE_DRAWS hearts drawn since the last firmer paper, REFINE_MOST in all,
 * each the construction finished anew. One recipe for a topology so fits each
 * motif and size of it, its cuts' ends taken from another motif's solve
 * leaving a sliver of paper by a line, the paper's edge or the motif: the star
 * on five strips at 100%, where cuts meet an inner corner, from paper holding
 * at a 130 mm print to 90 mm. Then tidied the same way, as firm as it is: its
 * shared cuts' sharp bends straightened, and the switches and shared cuts by
 * its thinnest neck moved, where that widens the neck with cuts no busier, or
 * makes the cuts better by as wide a neck; TIDY_DRAWS hearts since the last
 * tidier, TIDY_MOST in all.
 */
function refined<T extends Drawing & { m: number[] }>(request: GeneratorRequest, drawn: T, shown: { rings: Ring[]; motif?: number; circle?: number }): T {
	if (request.style !== 'board' || !drawn.construction || !drawn.straight || drawn.m[0] > REFINE_FEW || shown.motif === undefined) return drawn;
	const strips = request.board ?? BOARD_STRIPS.board.initial;
	const draw = (edges: Edge[]) => {
		try {
			const construction = { ...drawn.construction!, edges, geometry: compile(edges) };
			const unbent = finishedStored(request, construction, strips);
			if (unbent.hardToCut) return;
			// Judged as it is shown, its shared connections bent (see `fromTopology`).
			const heart = improveSharedConnections(unbent, { keepTemplate: true });
			return { unbent, heart, m: cutMeasures(heart.design, shown.rings) };
		} catch (error) {
			refusal(error);
		}
	};
	type Drawn = { heart: GeneratorResult; m: number[] };
	// As `firmerCuts`, against the best so far: whether a heart holds where the
	// best does not (at its holding width less a step), one look at its paper,
	// and where it may only be as firm, at the best's own.
	const firmer = (a: Drawn, b: Drawn) => {
		if (a.m[0] !== b.m[0] || a.m[1] !== b.m[1] || !a.m[0]) return betterCuts(a.m, b.m);
		const hb = holdsAt(b.heart.design), holds = (widthMm: number) => paperHolds(a.heart.design, { widthMm });
		if (hb > PRINT_WIDTH_MM + HOLDING_STEP && holds(hb - HOLDING_STEP)) return a.m[2] <= b.m[2] && a.m[3] <= 1.25 * b.m[3] + 2 && a.m[4] <= 1.05 * b.m[4];
		return betterCuts(a.m, b.m) && holds(Math.min(hb, HOLDING_MOST));
	};
	// Tidier, as firm: by a wider thinnest neck (see `widerNeck`), or with
	// better cuts by necks about as wide as the best's, its narrowest about as
	// wide as tidying began with too (about as wide each time, it would narrow
	// by steps); where
	// its paper may tear, holding where the best holds (one look at its paper
	// there, then the narrowest print it holds at, as the page finds it).
	const tidier = (a: Drawn, b: Drawn) => {
		if (a.m[0] !== b.m[0] || a.m[1] !== b.m[1]) return betterCuts(a.m, b.m);
		const tidy = widerNeck(a.heart.design, a.m, b.heart.design, b.m)
			|| (neckAsWide(a.heart.design, b.heart.design) && neckAt(a.heart.design, 0) > neckAt(tidiedFrom!.heart.design, 0) - NECK_STEP && betterCuts(a.m, b.m));
		if (!tidy || !a.m[0]) return tidy;
		const hb = holdsAt(b.heart.design);
		return hb > HOLDING_MOST || (paperHolds(a.heart.design, { widthMm: hb }) && holdsAt(a.heart.design) <= hb);
	};
	// Along the circle, as firm: as torn, holding as well, no neck narrower, no
	// sharper or busier, and hardly longer (an arc a little longer than its chord).
	const aligned = (a: Drawn, b: Drawn) => a.m[0] === b.m[0] && a.m[1] === b.m[1] && a.m[2] <= b.m[2] && a.m[3] <= b.m[3]
		&& a.m[4] <= ARC_LONGER * b.m[4] && neckAsWide(a.heart.design, b.heart.design)
		&& (!a.m[0] || holdsAt(a.heart.design) <= holdsAt(b.heart.design));
	// Laid along the board circle, the arc where the picture shows none of it (see `followArc`).
	const colour = (p: Point) => shown.rings.reduce((v, ring) => v ^ Number(inside(p, ring)), 0);
	const onCircle = (p: Point) => shown.circle !== undefined && Math.abs(Math.hypot(p[0] - 50, p[1] - 50) - shown.circle) < ARC_NEAR;
	const arcHidden = (a: Point, b: Point) => {
		const t0 = Math.atan2(a[1] - 50, a[0] - 50);
		let d = Math.atan2(b[1] - 50, b[0] - 50) - t0;
		while (d > Math.PI) d -= 2 * Math.PI;
		while (d < -Math.PI) d += 2 * Math.PI;
		return [.2, .4, .6, .8].every(k => {
			const t = t0 + d * k, at = (r: number): Point => [50 + r * Math.cos(t), 50 + r * Math.sin(t)];
			return colour(at(shown.circle! - .2)) === colour(at(shown.circle! + .2));
		});
	};
	const apply = (edges: Edge[] | undefined, move: CutMove) => edges && (move.kind === 'slide' ? slideSwitch(edges, move.at, move.by)
		: move.kind === 'bend' ? bendShared(edges, move.from, move.to, move.by) : move.kind === 'arc' ? followArc(edges, move.from, move.to, [50, 50], shown.circle!)
		: straightenShared(edges, move.at));
	const flip = (p: Point): Point => [p[1], p[0]];
	// A move's mirror image: the papers trade places, and left is right; at the points of `edges`
	// nearest the images, within MIRROR_NEAR (lobes that share a template are mirror images that near).
	const mirrored = (move: CutMove, edges: Edge[]): CutMove => {
		const points = edges.flatMap(e => [e.from, e.to]);
		const image = (p: Point): Point => {
			const q = flip(p);
			let nearest = q, d = MIRROR_NEAR;
			for (const r of points) {
				const e = Math.hypot(r[0] - q[0], r[1] - q[1]);
				if (e < d) { d = e; nearest = r; }
			}
			return nearest;
		};
		return move.kind === 'slide' ? { ...move, at: image(move.at), by: -move.by }
			: move.kind === 'bend' ? { ...move, from: image(move.from), to: image(move.to), by: -move.by }
			: move.kind === 'arc' ? { ...move, from: image(move.from), to: image(move.to) } : { ...move, at: image(move.at) };
	};
	const onDiagonal = (move: CutMove) => (move.kind === 'slide' || move.kind === 'straighten') && Math.abs(move.at[0] - move.at[1]) < MIRROR_NEAR;
	const named = (move: CutMove) => move.kind === 'bend' || move.kind === 'arc' ? `${move.kind[0]}${[...move.from, ...move.to].map(v => v.toFixed(3))}:${move.kind === 'bend' ? move.by : ''}`
		: `${move.kind[0]}${move.at.map(v => v.toFixed(3))}:${move.kind === 'slide' ? move.by : ''}`;
	// Where a move leaves what it moved: the switch or bend it newly makes.
	const made = (before: Edge[], after: Edge[], move: CutMove): Point | undefined => {
		const points = (edges: Edge[]) => move.kind === 'slide' ? switchesOf(edges) : sharedPieces(edges).flat();
		const had = new Set(points(before).map(p => p.join(',')));
		return points(after).find(p => !had.has(p.join(',')));
	};
	const bent = improveSharedConnections(drawn.heart, { keepTemplate: true });
	let best = { ...drawn, unbent: drawn.heart, heart: bent, m: cutMeasures(bent.design, shown.rings), edges: drawn.construction.edges }, draws = 0, since = 0;
	// Firmer first, while the paper may tear; then tidier.
	let firm = !!best.m[0];
	// The last move that helped, tried again first; and the moves that drew nothing, not again (nor,
	// tidying, a bend straightened or a cut laid along the circle that was not kept).
	let last: CutMove | undefined, tidiedFrom: typeof best | undefined = firm ? undefined : best;
	const failed = new Set<string>();
	for (;;) {
		if (firm ? !best.m[0] || since >= REFINE_DRAWS || draws >= REFINE_MOST : since >= TIDY_DRAWS || draws >= TIDY_MOST) {
			if (!firm) break;
			firm = false; since = draws = 0; last = undefined; tidiedFrom = best;
			continue;
		}
		const near = firm ? weakPoints(best.heart.design, true) : neckPoints(best.heart.design), shared = !best.m[1];
		// Tidying, by the narrowest neck first, then the next: each move ranked by the first of them it is near.
		const reach = (p: Point) => {
			if (firm) return Math.min(...near.map(w => Math.hypot(p[0] - w[0], p[1] - w[1])));
			const k = near.findIndex(w => Math.hypot(p[0] - w[0], p[1] - w[1]) < REFINE_NEAR);
			return k < 0 ? Infinity : k * REFINE_NEAR + Math.hypot(p[0] - near[k]![0], p[1] - near[k]![1]);
		};
		// The switches by the necks slid, nearest first; then the shared cuts there bent (a bend made
		// at a straight piece's middle, a bend it has moved). Tidying first straightens the sharpest bends.
		const slides: { move: CutMove; d: number }[] = [], bends: { move: CutMove; d: number }[] = [], straight: { move: CutMove; d: number }[] = [];
		for (const at of switchesOf(best.edges)) {
			const d = reach(at);
			if (firm ? d < REFINE_NEAR : d < Infinity) for (const by of REFINE_STEPS) slides.push({ move: { kind: 'slide', at, by }, d });
		}
		const pieces = sharedPieces(best.edges), ends = pieces.flat().map(p => p.join(',')), isBend = (p: Point) => ends.indexOf(p.join(',')) !== ends.lastIndexOf(p.join(','));
		for (const [a, b] of pieces) {
			const k = firm ? 0 : near.findIndex(w => pointDistance(w, a, b) < REFINE_NEAR);
			const d = firm ? Math.min(...near.map(w => pointDistance(w, a, b))) : k < 0 ? Infinity : k * REFINE_NEAR + pointDistance(near[k]!, a, b);
			if (firm ? d >= REFINE_NEAR : k < 0) continue;
			for (const by of REFINE_BENDS) {
				if (isBend(a) || !isBend(b)) bends.push({ move: { kind: 'bend', from: a, to: b, by }, d });
				if (isBend(b)) bends.push({ move: { kind: 'bend', from: b, to: a, by }, d });
			}
		}
		// Tidying first lays shared pieces across the board circle's hidden stretches along it, the longest first.
		const arcs: { move: CutMove; d: number }[] = [];
		if (!firm) for (const [a, b] of pieces) {
			const mid: Point = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
			if (onCircle(a) && onCircle(b) && !onCircle(mid) && arcHidden(a, b)) arcs.push({ move: { kind: 'arc', from: a, to: b }, d: -Math.hypot(b[0] - a[0], b[1] - a[1]) });
		}
		if (!firm) for (const key of new Set(ends.filter((k, i) => ends.indexOf(k) !== i))) {
			// A bend's two pieces, from the far end of one through it to the far end of the other.
			const [[a, b], [, c]] = pieces.filter(piece => piece.some(p => p.join(',') === key)).map(piece => piece[0].join(',') === key ? [piece[0], piece[1]] : [piece[1], piece[0]]) as [Point, Point][];
			const turn = Math.abs(Math.atan2((a[0] - b[0]) * (c[1] - a[1]) - (a[1] - b[1]) * (c[0] - a[0]), (a[0] - b[0]) * (c[0] - a[0]) + (a[1] - b[1]) * (c[1] - a[1]))) * 180 / Math.PI;
			if (turn > TIDY_BEND) straight.push({ move: { kind: 'straighten', at: a }, d: -turn });
		}
		const moves = [...last ? [last] : [], ...[arcs, straight, slides, bends].flatMap(list => list.sort((x, y) => x.d - y.d).map(({ move }) => move))];
		let better: typeof best | undefined, moved: CutMove | undefined;
		for (const move of moves) {
			if (failed.has(named(move)) || (shared && onDiagonal(move))) continue;
			let edges = apply(best.edges, move);
			// One a lobe's template shares with the other's moves with its image or not at all.
			if (edges && shared) edges = apply(edges, mirrored(move, edges));
			if (!edges) continue;
			if (since++ >= (firm ? REFINE_DRAWS : TIDY_DRAWS) || draws++ >= (firm ? REFINE_MOST : TIDY_MOST)) break;
			const next = draw(edges);
			if (!next) { failed.add(named(move)); continue; }
			const kept = firm ? firmer(next, best) : move.kind === 'arc' ? aligned(next, best) : tidier(next, best);
			if (!kept && !firm && (move.kind === 'straighten' || move.kind === 'arc')) failed.add(named(move));
			if (kept) {
				better = { ...best, ...next, edges };
				const p = move.kind === 'straighten' || move.kind === 'arc' ? undefined : made(best.edges, edges, move);
				moved = p && (move.kind === 'slide' ? { ...move, at: p } : move.kind === 'bend' ? { ...move, from: p } : undefined);
				break;
			}
		}
		if (!better) {
			if (!firm) break;
			firm = false; since = draws = 0; last = undefined; tidiedFrom = best;
			continue;
		}
		// Only firmer paper buys more draws, not a sharp tip or turn less.
		if (!firm || better.m[0] < best.m[0] || holdsAt(better.heart.design) < holdsAt(best.heart.design)) since = 0;
		best = better;
		last = moved;
	}
	return { ...best, heart: best.unbent };
}

/** How many hearts are drawn at most to shorten one's hidden cuts, and how many of them not kept (see `shortened`). */
const SHORTEN_DRAWS = 6, SHORTEN_FAILS = 3, WEIGHED_FAILS = 2;
/** What a cut drawn anew alone must promise, in the sheet's units, to be drawn by weight (see `shortened`): a heart
 * drawn is most of the pass's time, and less than this is seldom kept once the rest of the heart is weighed. */
const WEIGHED_GAIN = 2;
/** How far along its outline, in the sheet's units, a hidden cut's end is slid to a corner (see `shortened`). */
const SHORTEN_REACH = 30;
/** The least a hidden cut drawn anew must gain, in the sheet's units (see `shortened`). */
const SHORTEN_GAIN = 1;
/** What a bend of a hidden cut counts as, in the sheet's units of length (see `shortened`). */
const BEND_COST = 1;
/** Under how many degrees between an outline and the hidden cut leaving it a paper's line turns back on
 * itself there, and what each degree under it counts as, in the sheet's units of length (see `shortened`). */
const HAIRPIN = 60, HAIRPIN_COST = .25;
/** How far along the motif's outline, in the sheet's units, a hidden cut's end is slid to the point nearest its other end (see `shortened`). */
const SHORTEN_NEAR = 15;
/** How near another cut a hidden cut drawn anew may pass, in the sheet's units, and how far from its own ends that is asked (see `shortened`). */
const SHORTEN_CLEAR = 1.2, SHORTEN_CLEAR_ENDS = 2.5;
/** What a hidden cut's end off a corner of the outline it leaves counts as, in the sheet's units of length:
 * both papers' lines turn there, where on a corner one runs on (see `shortened`, `offCorner`). */
const OFF_CORNER_COST = 2;
/** How near the heart's middle a point lies on it, and how far along its outline an end of a hidden cut beside the middle is slid onto it, where a heart's cuts are made their own mirror image (see `shortened`). */
const OWN_ON = .05, OWN_REACH = 8;
/** How near a narrow neck, in the sheet's units, an end of a hidden cut is slid away from it for the paper's sake, by how much either way and how many hearts are drawn anew at most in a row without one kept (where a piece hangs by under 2 mm; where none does), up to which width of the neck in millimetres, and how many hearts are drawn in all (see `shortened`). WIDEN_SAME: how far apart two narrow places are told apart; WIDEN_REACH: how near a new narrow place the end of another cut is slid as well. */
const WIDEN_NEAR = 2.5, WIDEN_STEPS = [1.5, -1.5, 3, -3], WIDEN_FAILS = 4, WIDER_STEPS = [1.5, -1.5], WIDER_FAILS = 2, WIDE_ENOUGH = 2 * PAPER_NECK_MM, WIDEN_DRAWS = 24, WIDEN_SAME = .5, WIDEN_REACH = 4;
/** What two necks' widths, in millimetres, differ by without the paper check telling them apart: a cell of its grid. */
const NECK_TOLD = .2;
/** How many hearts are drawn anew at most to go on from the heart chosen, one cut at a time, and how many in a row not kept (see `shortened`). */
const ONWARD_DRAWS = 8, ONWARD_FAILS = 3;
/** How many hearts are drawn at most with hidden cuts taken out (see `shortened`), and how many of them not kept. */
const FEWER_DRAWS = 6, FEWER_FAILS = 2;
/** By how much a heart drawn anew must weigh less to be kept (see `shortened`): what measuring the same cuts twice may differ by. */
const LIGHTER = .5;

/** What a finished heart weighs (see `shortened`): its templates' score, a second template, and its hidden cuts' ends off corners. */
const heartWeight = (design: HeartDesign) => templateScore(design).score + SECOND_TEMPLATE * Number(!lobesShareTemplate(design.fingers, design.gridSize))
	+ OFF_CORNER_COST * endsOffCorners(constructionOf(design)?.edges ?? []);

/**
 * A figure's heart, or a text's, with its hidden cuts drawn shorter and straighter, where
 * that cuts no worse: each hidden cut straight from end to end, where it ran
 * through bends, and each of its ends put on the next corner of the outline
 * it ends on (on a board the corner of a square where the circle meets its
 * line; a tip or notch of the motif) where that is nearer its other end or meets the
 * outline less sharply, or on the point of the motif's outline nearest its
 * other end. An end in the middle of a side makes one paper's line
 * come along the side and turn back into the cut; from the corner that line
 * runs straight on. An end on the heart's middle line stays there, and
 * where the lobes share a template a cut is drawn anew only with its mirror
 * image, the mirrored way (the lobes could not share it else). Every cut's
 * best such drawing is tried at once; then, on that heart where it is kept
 * and on the first where it cuts worse or cannot be built, one cut at a
 * time, the most gained first, up to SHORTEN_DRAWS hearts drawn or
 * SHORTEN_FAILS of them not kept (the star's cuts across its lower arms on
 * the board at 88%: left slanted by the round that put the others on
 * corners, each hooked where it met the arm's side at 35°, then put square
 * to it; what is tried after a kept round may hook no end more, see
 * `cutHooks`, nor narrow the thinnest neck).
 *
 * That is done two ways for a figure's heart, and the better heart of the two kept. One keeps a heart where no
 * paper tears that held (`tearsNoMore`: no piece more hanging by under 2 mm, and under 2 mm no neck narrower) and it
 * weighs less: its templates' score (`templateScore`: the hidden cuts' length, their turning, sharp tips, necks under
 * NECK_FREE) with a second template counted as SECOND_TEMPLATE and an end off a corner as OFF_CORNER_COST. A neck of
 * 4 mm may so be 2.4 mm for cuts 15 units shorter, and two more sharp tips are worth 10 units: what pairs of
 * templates judged by eye on 2026-11-25 and 2026-12-01 say (scripts/generator/preferences). The other, the only one
 * for a text's heart, keeps a heart only where no measure of it is worse at all: no neck narrower (nor either lobe's
 * thinnest under 2 mm, unless the heart's thinnest gets wider), no second template, no more tips or turns, and its
 * cuts shorter. Of the two the heart by weight is kept where it tears nowhere the other holds and weighs less or
 * has a fault less. Then hidden cuts the heart can do without are taken out (`fewer` below), and from that heart
 * every cut still worth drawing anew gets a turn of its own (`onward` below); last, where paper hangs by a narrow
 * neck beside an end of a hidden cut, that end is slid away along its outline (`widened` below). (A step drew the hidden cuts of
 * a nearly symmetric heart as each other's mirror images, for one template; its hearts had thinner paper and were
 * judged no better on 2026-12-02, and it was taken out.)
 */
function shortened(request: GeneratorRequest, heart: GeneratorResult): GeneratorResult {
	const construction = constructionOf(heart.design);
	// A text's heart too, in the frames whose picture is known before the cuts are (Helt ind til teksten on equal
	// checks, Tern, Cirkel med dobbelt bort): the letters' hidden cuts are its motifs'.
	if (!construction || heart.hardToCut) return heart;
	const shown = picture(spurless(request), knownOf(heart, request.scale ?? .7));
	// A heart on a finer board than its frame's usual one has no picture: in the two circle frames its hidden
	// cuts are then those both papers cut alike (see `cutMeasures`).
	// (Such a heart in another frame only has its cuts made their own mirror image, below: nothing there asks the picture.)
	const unseen = !shown?.rings.length && request.style !== 'rays' && request.style !== 'check';
	const rings = shown?.rings.length ? shown.rings : undefined;
	// The request the heart was built to: its frame moved out for the air about the motif is another size,
	// and a heart drawn anew is checked inside that frame (every one drawn to the request's own was refused).
	const madeAs = madeFrom.get(heart.design)?.request ?? request;
	type Drawn = { heart: GeneratorResult; m: number[]; edges: Edge[] };
	// The picture a heart drawn anew is held to: the heart's own, or that made its own mirror image (see `asOwnImage`).
	let artwork = construction.artwork;
	const paper = faultsOf;
	const drawOnce = (edges: Edge[]): Drawn | undefined => {
		try {
			// The outline's runs between the cuts' ends are mostly those already fitted: the heart's own fits serve.
			// What says the heart was kept only as its paper holds is left off: a heart drawn anew is held to more below.
			const unbent: GeneratorResult = { ...heart, ...finishConstruction(madeAs, { ...construction, artwork, edges, geometry: compile(edges), holdsOnly: undefined, mirrorOnly: undefined } as Construction, heart.recipe, undefined, sharedFits) };
			const bent = improveSharedConnections(unbent, { keepTemplate: true });
			return { heart: bent, m: cutMeasures(bent.design, rings, paper(bent.design)), edges };
		} catch (error) {
			refusal(error);
		}
	};
	// The same cuts are asked for by both ways below: drawn once, and checked once (`quick`).
	const drawnAs = new Map<string, Drawn | undefined>(), checkedAs = new Map<string, boolean>();
	const named = (edges: Edge[]) => edges.map(e => `${e.family}${e.kind[0]}${e.from[0]},${e.from[1]},${e.to[0]},${e.to[1]}`).join(';');
	const draw = (edges: Edge[]) => {
		// (The same cuts on the picture made its own mirror image are another heart.)
		const key = artwork === construction.artwork ? named(edges) : `own ${named(edges)}`;
		if (!drawnAs.has(key)) drawnAs.set(key, drawOnce(edges));
		return drawnAs.get(key);
	};
	// The measures first, which are at hand; then each fault by itself (the measures add needles to weak places, and
	// a needle less must not pay for a weak place more), the template shared to the millimetre, and the necks. The
	// thinnest neck is no narrower at all where it would be under PAPER_NECK_MM: paper that may tear is not made to
	// tear sooner for a shorter cut. Nor is either lobe's own thinnest, unless the heart's thinnest gets wider (a
	// pig in Tern i spidserne at 50% kept its thinnest neck of 1.5 mm on one template while the other's went from
	// 2.8 mm to 1.9; a penguin in Små motiver at 70% went from 1.2 and 2.1 mm to 1.4 on both, and may).
	const thinnest = new WeakMap<HeartDesign, number[]>(), necks = (design: HeartDesign) => {
		if (!thinnest.has(design)) thinnest.set(design, (['left', 'right'] as const).map(lobe => thinnestNeck(design, { lobes: [lobe] })));
		return thinnest.get(design)!;
	};
	const neck = (design: HeartDesign) => Math.min(...necks(design));
	const necksHold = (a: HeartDesign, b: HeartDesign) => neck(a) >= Math.min(neck(b), PAPER_NECK_MM) - 1e-9
		&& (neck(a) > neck(b) + 1e-9 || necks(a).every((mm, k) => mm >= Math.min(necks(b)[k]!, PAPER_NECK_MM) - 1e-9));
	const faulty = new WeakMap<HeartDesign, number[]>(), faults = (design: HeartDesign) => {
		if (!faulty.has(design))
			faulty.set(design, [paper(design).weak, paper(design).loose, ...cutTipCounts(design), Number(!lobesShareTemplate(design.fingers, design.gridSize))]);
		return faulty.get(design)!;
	};
	const off = (edges: Edge[]) => OFF_CORNER_COST * endsOffCorners(edges);
	const noWorse = (a: Drawn, b: Drawn) => a.m[0] <= b.m[0] && a.m[1] <= b.m[1] && a.m[2] <= b.m[2] && a.m[3] <= b.m[3] && a.m[4] + off(a.edges) < b.m[4] + off(b.edges)
		&& (!a.heart.hardToCut || !!b.heart.hardToCut) && faults(a.heart.design).every((count, k) => count <= faults(b.heart.design)[k])
		&& neckAsWide(a.heart.design, b.heart.design) && necksHold(a.heart.design, b.heart.design);
	// What a heart weighs: its templates' score (`templateScore`), a second template, and its hidden cuts' ends off corners.
	const weights = new WeakMap<HeartDesign, number>(), weight = (d: Drawn) => {
		const design = d.heart.design;
		if (!weights.has(design)) weights.set(design, templateScore(design).score + SECOND_TEMPLATE * Number(!lobesShareTemplate(design.fingers, design.gridSize)));
		return weights.get(design)! + off(d.edges);
	};
	const tearsLess = (a: Drawn, b: Drawn) => (!a.heart.hardToCut || !!b.heart.hardToCut) && tearsNoMore(a.heart.design, b.heart.design);
	// Whether a heart's lobes share a template.
	const sharing = new WeakMap<HeartDesign, boolean>(), shares = (d: Drawn) => {
		const design = d.heart.design;
		if (!sharing.has(design)) sharing.set(design, lobesShareTemplate(design.fingers, design.gridSize));
		return sharing.get(design)!;
	};
	const lighter = (a: Drawn, b: Drawn) => tearsLess(a, b) && weight(a) < weight(b) - LIGHTER;
	const at = (p: Point) => `${p[0].toFixed(6)},${p[1].toFixed(6)}`, apart = (p: Point, q: Point) => Math.hypot(p[0] - q[0], p[1] - q[1]);
	// Two points named alike: told from the numbers first, the names only of points that near.
	const sameAt = (p: Point, q: Point) => p === q || (Math.abs(p[0] - q[0]) < 2e-6 && Math.abs(p[1] - q[1]) < 2e-6 && at(p) === at(q));
	const onAxis = (p: Point) => Math.abs(p[0] - p[1]) < MIRROR_NEAR, flip = (p: Point): Point => [p[1], p[0]];
	// What a cut's end costs where a paper's line turns back on itself into it: the edges at `p`, the cut leaving towards `to`.
	const hairpin = (edges: Edge[], p: Point, to: Point) => {
		let cost = 0;
		for (const e of edges) {
			if (e.family === 'AB' || (!sameAt(e.from, p) && !sameAt(e.to, p))) continue;
			const far = sameAt(e.from, p) ? e.to : e.from, u = [far[0] - p[0], far[1] - p[1]], v = [to[0] - p[0], to[1] - p[1]];
			const angle = Math.abs(Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1])) * 180 / Math.PI;
			if (angle < HAIRPIN) cost += (HAIRPIN - angle) * HAIRPIN_COST;
		}
		return cost;
	};
	// How an end is moved: to the next corner of that paper's outline, along the motif's outline to the point
	// nearest the cut's other end, or not.
	// (Or by so many units along its outline, see `widened` below.)
	type Slide = 'A' | 'B' | 'near' | number | undefined;
	const image = (slide: Slide): Slide => slide === 'A' ? 'B' : slide === 'B' ? 'A' : typeof slide === 'number' ? -slide : slide;
	// A cut's end slid `by` along its outline (see `slideSwitch`): the edges, and where it went.
	// (`lined`: an end on a frame's own line slides along that line likewise, and stays on it; `widened`'s only.)
	let lined = false;
	const slidBy = (edges: Edge[], p: Point, by: number) => {
		const moved = slideSwitch(edges, p, by, lined), had = new Set(switchesOf(edges, lined).map(at)), to = moved && switchesOf(moved, lined).find(q => !had.has(at(q)));
		return moved && to ? { edges: moved, to } : undefined;
	};
	type Option = { ends: [Point, Point]; slides: [Slide, Slide]; gain: number; shorter: number; legs?: boolean };
	// A cut (its points) drawn straight, each end moved or left: the edges, and its ends. The ends put on
	// corners first; one put nearest the other is then nearest where that one went.
	// (`framed`: an end on a frame's own line may be put nearest the other along that line too; the last step's only.)
	let framed = false;
	// (`legs`: a cut with bends keeps them, but for those next to an end that was moved, which go while the cut runs
	// clear from the bend before to that end: a cut that winds round the motif cannot be drawn straight.)
	const redrawn = (edges: Edge[], points: Point[], slides: Option['slides'], legs = false) => {
		let pts = points;
		for (const near of [false, true]) for (const k of [0, 1] as const) {
			const slide = slides[k], p = k ? pts[pts.length - 1] : pts[0];
			if (!slide || (slide === 'near') !== near) continue;
			// An end on the heart's middle line stays on it.
			if (onAxis(p)) return;
			const slid = slide === 'near' ? slideNearest(edges, p, k ? pts[0] : pts[pts.length - 1], SHORTEN_NEAR, framed)
				: typeof slide === 'number' ? slidBy(edges, p, slide) : slideToCorner(edges, p, slide, SHORTEN_REACH);
			if (!slid) return;
			edges = slid.edges;
			pts = k ? [...pts.slice(0, -1), slid.to] : [slid.to, ...pts.slice(1)];
		}
		const ends: [Point, Point] = [pts[0], pts[pts.length - 1]];
		if (!legs || pts.length === 2) {
			const out = redrawShared(edges, pts, ...ends);
			return out && { edges: out, ends, path: ends as Point[] };
		}
		const piece = (e: Edge) => e.family === 'AB' && pts.some((p, k) => k + 1 < pts.length && ((sameAt(e.from, p) && sameAt(e.to, pts[k + 1])) || (sameAt(e.to, p) && sameAt(e.from, pts[k + 1]))));
		const model = edges.find(piece);
		if (!model) return;
		const rest = edges.filter(e => !piece(e)), along = (path: Point[]) => [...rest, ...path.slice(1).map((p, k): Edge => ({ ...model, from: path[k], to: p }))];
		// The moved end's leg from each bend in turn (the bends past it dropped): the shortest cut whose leg runs clear.
		const cost = (path: Point[]) => path.slice(1).reduce((sum, p, k) => sum + apart(path[k], p), 0) + (path.length - 2) * BEND_COST;
		let path = pts;
		for (const k of [0, 1] as const) {
			if (!slides[k] || path.length < 3) continue;
			let best: Point[] | undefined;
			for (let m = 1; m <= path.length - 2; m++) {
				const less = k ? [...path.slice(0, m + 1), path[path.length - 1]] : [path[0], ...path.slice(path.length - 1 - m)], n = less.length - 1;
				if (clear(along(less), ...(k ? [less[n - 1], less[n]] : [less[0], less[1]]) as [Point, Point]) && (!best || cost(less) < cost(best))) best = less;
			}
			if (!best) return;
			path = best;
		}
		return { edges: along(path), ends, path };
	};
	// Whether a cut from `p` to `q` keeps clear of the other edges: across none, and past its first and last
	// SHORTEN_CLEAR_ENDS not within SHORTEN_CLEAR of one it does not end on (paper as narrow would tear, or
	// the heart not build at all).
	const clear = (edges: Edge[], p: Point, q: Point) => {
		const l = apart(p, q), reach = l / 2 + SHORTEN_CLEAR, mid: Point = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
		const others = edges.filter(e => pointDistance(mid, e.from, e.to) < reach && ![e.from, e.to].some(r => sameAt(r, p) || sameAt(r, q)));
		if (others.some(e => linesCross(p, q, e.from, e.to))) return false;
		for (let d = SHORTEN_CLEAR_ENDS; d <= l - SHORTEN_CLEAR_ENDS; d += 1) {
			const x: Point = [p[0] + (q[0] - p[0]) * d / l, p[1] + (q[1] - p[1]) * d / l];
			if (others.some(e => pointDistance(x, e.from, e.to) < SHORTEN_CLEAR)) return false;
		}
		return true;
	};
	// The checks a heart's building begins with, which cost little: its cuts compile, cross nowhere and pinch no paper.
	const quickOnce = (edges: Edge[]) => {
		try {
			const geometry = compile(edges);
			audit(edges);
			return !hasSeverePinch(geometry, gridClearanceScale(geometry.A_overlap_paths.length + 1, geometry.B_overlap_paths.length + 1));
		} catch (error) {
			refusal(error);
			return false;
		}
	};
	const quick = (edges: Edge[]) => {
		const key = named(edges);
		if (!checkedAs.has(key)) checkedAs.set(key, quickOnce(edges));
		return checkedAs.get(key)!;
	};
	const slides: Slide[] = [undefined, 'A', 'B', 'near'];
	// Each cut worth drawing anew, with the ways to, the most gained first: by its length, its bends and the
	// turns back at its ends.
	type Cut = { points: Point[]; ways: Option[] };
	const cutsOf = (edges: Edge[], legs = false): Cut[] => sharedCuts(edges).flatMap(points => {
		const last = points.length - 1, length = points.slice(1).reduce((sum, p, k) => sum + apart(points[k], p), 0);
		if (length < SHORTEN_GAIN) return [];
		const plain = length + (points.length - 2) * BEND_COST + hairpin(edges, points[0], points[1]) + hairpin(edges, points[last], points[last - 1]);
		const off = Number(offCorner(edges, points[0])) + Number(offCorner(edges, points[last]));
		const way = (pair: [Slide, Slide], legs = false): Option | undefined => {
			const made = redrawn(edges, points, pair, legs);
			if (!made) return;
			const path = made.path, n = path.length - 1, [p, q] = made.ends;
			// With its bends: the legs to the ends that were moved run clear (the others are as they were); straight, the whole cut does.
			if (legs ? n === 1 || (!!pair[0] && !clear(made.edges, path[0], path[1])) || (!!pair[1] && !clear(made.edges, path[n - 1], path[n])) : !clear(made.edges, p, q)) return;
			const shorter = plain - path.slice(1).reduce((sum, x, k) => sum + apart(path[k], x), 0) - (n - 1) * BEND_COST - hairpin(made.edges, p, path[1]) - hairpin(made.edges, q, path[n - 1]);
			return { ends: made.ends, slides: pair, legs, shorter, gain: shorter + OFF_CORNER_COST * (off - Number(offCorner(made.edges, p)) - Number(offCorner(made.edges, q))) };
		};
		// Straight from end to end, or (`legs`) with its bends kept, for a cut that has any.
		const worth = (options: (Option | undefined)[]) => options.filter((option): option is Option => !!option && option.gain >= SHORTEN_GAIN).sort((x, y) => y.gain - x.gain);
		const kept = !legs ? worth(slides.flatMap(a => slides.map(b => points.length === 2 && !a && !b ? undefined : way([a, b]))))
			: points.length > 2 ? worth(slides.flatMap(a => slides.map(b => a || b ? way([a, b], true) : undefined))) : [];
		return kept.length ? [{ points, ways: kept }] : [];
	});
	// A cut's best way that passes the builder's quick checks (those that do not are dropped); `plain`: its best
	// that only straightens it and puts ends on corners.
	const wayOf = (edges: Edge[], cut: Cut, plain = false) => {
		for (let k = 0; k < cut.ways.length;) {
			const way = cut.ways[k];
			if (plain && way.slides.includes('near')) k++;
			else if (quick(redrawn(edges, cut.points, way.slides, way.legs)!.edges)) return way;
			else cut.ways.splice(k, 1);
		}
	};
	const cutName = (points: Point[]) => [at(points[0]), at(points[points.length - 1])].sort().join('|');
	// The edges with a cut drawn anew one way, and, where the lobes share a template, its mirror image's the
	// mirrored way (the papers trade places); the cuts drawn. None where the image cannot be drawn so too: one
	// alone would cost the shared template.
	const applied = (edges: Edge[], points: Point[], way: Option, shared: boolean): { edges: Edge[]; cuts: string[] } | undefined => {
		const made = redrawn(edges, points, way.slides, way.legs);
		if (!made) return;
		if (!shared) return { edges: made.edges, cuts: [cutName(points)] };
		const [a, b] = [points[0], points[points.length - 1]];
		// A cut its own mirror image: drawn alike at both ends, or not at all.
		if (apart(a, flip(b)) < MIRROR_NEAR) return way.slides[0] === image(way.slides[1]) ? { edges: made.edges, cuts: [cutName(points)] } : undefined;
		const partner = sharedCuts(made.edges).find(other => [other[0], other[other.length - 1]].every(p => apart(p, flip(a)) < MIRROR_NEAR || apart(p, flip(b)) < MIRROR_NEAR));
		if (!partner) return;
		const mirrored: Option['slides'] = apart(partner[0], flip(a)) < MIRROR_NEAR ? [image(way.slides[0]), image(way.slides[1])] : [image(way.slides[1]), image(way.slides[0])];
		const both = redrawn(made.edges, partner, mirrored, way.legs);
		return both && { edges: both.edges, cuts: [cutName(points), cutName(partner)] };
	};
	const given: Drawn = { heart, m: cutMeasures(heart.design, rings, paper(heart.design)), edges: construction.edges };
	// One template, where the picture is its own mirror image and the heart needs two: its cuts made their own
	// image from either half (see `ownImageOfHalf`), and the lighter heart of the two kept where its lobes then
	// share a template and its paper holds as well (`asGood`): nothing tears that held, no needle more, no end
	// of a hidden cut more hooked, and the heart's narrowest neck no narrower than the paper check tells apart
	// (under NECK_FREE: one template for thinner paper was judged no gain on 2026-12-02).
	const asGood = (next: Drawn, from: Drawn) => tearsLess(next, from) && cutTipCounts(next.heart.design)[0] <= cutTipCounts(from.heart.design)[0]
		&& cutHooks(next.heart.design) <= cutHooks(from.heart.design)
		&& (narrowestNecks(next.heart.design)[0] ?? Infinity) >= Math.min(narrowestNecks(from.heart.design)[0] ?? Infinity, NECK_FREE) - NECK_TOLD;
	const asOwnImage = (from: Drawn, finish?: (d: Drawn) => Drawn): Drawn => {
		if (request.mode !== 'figure' || shares(from)) return from;
		artwork = construction.artwork;
		const holds = (next: Drawn) => asGood(next, from);
		// A hidden cut from the middle to an outline beside it (a frame's gate above a heart, joined to it a little to
		// one side of its notch): that end slid along the outline onto the middle first, where the outline meets it
		// within OWN_REACH; the cut then lies along the middle, its own image.
		let middled = from.edges;
		for (const cut of sharedCuts(from.edges)) {
			const ends = [cut[0], cut[cut.length - 1]], k = ends.findIndex(p => Math.abs(p[0] - p[1]) >= OWN_ON);
			if (cut.length !== 2 || k < 0 || Math.abs(ends[1 - k][0] - ends[1 - k][1]) >= OWN_ON) continue;
			const q = ends[k], meets: Point[] = [];
			for (const e of middled) {
				if (e.family === 'AB') continue;
				const [a, b] = [e.from[0] - e.from[1], e.to[0] - e.to[1]];
				if (Math.abs(a) < OWN_ON) meets.push(e.from);
				else if (Math.abs(b) < OWN_ON) meets.push(e.to);
				else if (a * b < 0) meets.push([e.from[0] + a / (a - b) * (e.to[0] - e.from[0]), e.from[1] + a / (a - b) * (e.to[1] - e.from[1])]);
			}
			for (const target of meets.filter(p => apart(p, q) < OWN_REACH).sort((x, y) => apart(x, q) - apart(y, q))) {
				const slid = slideNearest(middled, q, target, OWN_REACH, true);
				if (!slid || apart(slid.to, target) > OWN_ON) continue;
				middled = slid.edges;
				break;
			}
		}
		// The picture goes with the cuts: the half kept and its image (a holly's two leaves differ by half a
		// millimetre printed, which nobody cuts, and the picture is checked to a fifth of one).
		const drawn = artwork;
		let best: Drawn | undefined, shown = drawn;
		for (const side of [1, -1] as const) {
			const edges = [false, true].map(spokes => ownImageOfHalf(middled, side, spokes)).find(made => made && quick(made));
			if (!edges) continue;
			artwork = ownImageOfRings(drawn, side);
			oneFit = true;
			let next: Drawn | undefined;
			try {
				next = draw(edges);
			} finally {
				oneFit = false;
			}
			// Finished before it is judged, where it does not hold as drawn (see the last step).
			if (next && finish && shares(next) && !holds(next)) {
				const more = finish(next);
				if (shares(more) && holds(more)) next = more;
			}
			if (next && shares(next) && holds(next) && (!best || weight(next) < weight(best))) [best, shown] = [next, artwork];
			// One that cannot be drawn is not tried from the other half: that heart is this one's mirror image
			// but for the hidden cuts, and a heart refused is the dearest to draw.
			if (!next) break;
		}
		artwork = best ? shown : drawn;
		return best ?? from;
	};
	if (unseen) return asOwnImage(given).heart;
	// The heart the cuts are drawn anew from, and its cuts worth drawing anew, found once; each way there drops
	// from its own list what it could not keep.
	const start = given, first = cutsOf(start.edges);
	// The cuts drawn anew one way: `weighed`, a heart is kept where it weighs less (`lighter`), else where no measure
	// of it is worse (`noWorse`).
	const pass = (weighed: boolean): Drawn => {
		const kept = weighed ? lighter : noWorse;
		let best = start, draws = 0, fails = 0;
		let unhooked = false, held = 0;
		let cuts = first.map(cut => ({ points: cut.points, ways: [...cut.ways] }));
		const ranked = (plain = false) => cuts.map(cut => ({ cut, way: wayOf(best.edges, cut, plain) }))
			.filter((x): x is { cut: Cut; way: Option } => !!x.way).sort((x, y) => y.way.gain - x.way.gain);
		// All at once, the most gained first, each with its image: every cut's best way, then, where that heart
		// is not kept, every cut's best plain way (an end put nearest the other may land by a corner of the motif).
		for (const plain of [false, true]) {
			const done = new Set<string>();
			let all = best.edges, bold = false;
			for (const { cut, way } of ranked(plain)) {
				if (done.has(cutName(cut.points))) continue;
				const made = applied(all, cut.points, way, !best.m[1]);
				if (!made || !quick(made.edges)) continue;
				all = made.edges;
				bold ||= way.slides.includes('near');
				for (const name of made.cuts) done.add(name);
			}
			if (!done.size) return start;
			const whole = draw(all);
			draws++;
			if (whole && kept(whole, best)) {
				// Kept: the ways it left out (an end put nearest the other, where the plain ways were drawn) are tried on
				// it one at a time. By the measures they are kept where they also hook no end of a hidden cut more (see
				// `cutHooks`: an end slid along the moon's inner curve on three strips at 90% made its cut 10 units
				// shorter and left the circle's corner at a slant, bent into a hook there) and leave its thinnest neck as
				// wide; by weight a hooked end is a sharp turn and a neck its width, and they are weighed with the rest.
				best = whole;
				cuts = cutsOf(best.edges);
				unhooked = true;
				held = neck(best.heart.design);
				break;
			}
			if (!bold) break;
		}
		// One at a time, the most gained first, until SHORTEN_FAILS were drawn and not kept; a way not kept is dropped.
		// (By weight it is given up one failure sooner: it is the second way there, and a heart drawn is most of the pass's time.)
		while (draws < SHORTEN_DRAWS && fails < (weighed ? WEIGHED_FAILS : SHORTEN_FAILS)) {
			// Ways that only put an end on a corner are drawn with the others at once, above: not a heart each.
			const top = ranked().find(({ way }) => way.shorter >= (weighed ? WEIGHED_GAIN : SHORTEN_GAIN));
			if (!top) break;
			const made = applied(best.edges, top.cut.points, top.way, !best.m[1]), next = made && draw(made.edges);
			if (made) draws++;
			// By the measures, after a kept round a way must also hook no end more, and leave the thinnest neck as wide
			// as that round did, however wide: necks are held only up to NECK_ENOUGH, and a bird on three strips at 63%,
			// tidied to hang by 4.8 mm, went to 4.0 for cuts a little shorter.
			if (next && kept(next, best) && (weighed || !unhooked || (cutHooks(next.heart.design) <= cutHooks(best.heart.design) && neck(next.heart.design) > held - NECK_STEP))) {
				best = next;
				cuts = cutsOf(best.edges);
			} else {
				top.cut.ways.shift();
				if (made) fails++;
			}
		}
		return best;
	};
	// Whether each paper's lines are the other's mirror image, and the shared cuts their own, within `near`.
	const mirrored = (edges: Edge[], near = MIRROR_NEAR) => edges.every(e => {
		const mid = flip([(e.from[0] + e.to[0]) / 2, (e.from[1] + e.to[1]) / 2]), other = e.family === 'A' ? 'B' : e.family === 'B' ? 'A' : 'AB';
		return edges.some(o => o.family === other && pointDistance(mid, o.from, o.to) < near);
	});
	// Fewer hidden cuts. One with both its ends on the same outline is a way round for both papers' lines, which may
	// as well follow the outline (see `withoutCut`; a candy cane in the circle on a board at 80% had two such among
	// its sixteen), and two that join the same two outlines side by side can go together (see `withoutPair`). With
	// them go their mirror images where the lobes share a template. The longest first; kept where the heart is
	// lighter; up to FEWER_DRAWS hearts drawn, and no more once FEWER_FAILS of them were not kept.
	const fewer = (from: Drawn): Drawn => {
		const tried = new Set<string>(), ends = (points: Point[]): [Point, Point] => [points[0], points[points.length - 1]];
		const lengthOf = (points: Point[]) => points.slice(1).reduce((sum, p, k) => sum + apart(points[k], p), 0);
		const imageOf = (cuts: Point[][], cut: Point[]) => cuts.find(other => {
			const [p, q] = ends(cut).map(flip), [r, t] = ends(other);
			return Math.min(Math.max(apart(p, r), apart(q, t)), Math.max(apart(p, t), apart(q, r))) < MIRROR_NEAR;
		});
		const checked = (made: Edge[] | undefined) => made && quick(made) ? made : undefined;
		// Kept where the heart is lighter, and never at the cost of the template its lobes share: which way round a cut
		// is taken out is this step's own choice, and no reason for a second template (small stars on four strips at
		// 70% were 141 lighter with two).
		const kept = (drawn: Drawn | undefined, best: Drawn): drawn is Drawn => !!drawn && lighter(drawn, best)
			&& (!lobesShareTemplate(best.heart.design.fingers, best.heart.design.gridSize) || lobesShareTemplate(drawn.heart.design.fingers, drawn.heart.design.gridSize));
		// The edges without one cut, and without its image where the lobes share a template (none left where it is its own).
		const single = (edges: Edge[], cut: Point[], shared: boolean): Edge[] | undefined => {
			// Where the lobes share a template, only so that each paper's lines stay the other's mirror image (within
			// two units: a heart drawn a unit off its image is woven as the mean of the two).
			for (const made of withoutCut(edges, cut)) {
				const image = shared ? imageOf(sharedCuts(made), cut) : undefined;
				if (!image) { if ((!shared || mirrored(made, 2 * MIRROR_NEAR)) && checked(made)) return made; continue; }
				for (const both of withoutCut(made, image)) if (mirrored(both, 2 * MIRROR_NEAR) && checked(both)) return both;
			}
		};
		const pair = (edges: Edge[], one: Point[], other: Point[], shared: boolean): Edge[] | undefined => {
			const made = withoutPair(edges, one, other);
			if (!made || !shared) return checked(made);
			// The two cuts' images among those left go with them: none left where the two are each other's images or their own.
			const left = sharedCuts(made), a = imageOf(left, one), b = imageOf(left, other);
			if (!a && !b) return checked(made);
			return checked(a && b && a !== b ? withoutPair(made, a, b) : undefined);
		};
		let best = from, draws = 0, fails = 0;
		// Every cut that can go alone, at once: one heart drawn where several can.
		{
			const shared = lobesShareTemplate(best.heart.design.fingers, best.heart.design.gridSize);
			let all = best.edges, gone = 0;
			for (const cut of sharedCuts(best.edges).sort((x, y) => lengthOf(y) - lengthOf(x))) {
				// One taken out with its image, or as the image of one before it, is no longer there.
				if (!sharedCuts(all).some(left => cutName(left) === cutName(cut))) continue;
				const made = single(all, cut, shared);
				if (made) { all = made; gone++; }
			}
			if (gone > 1) {
				const drawn = draw(all);
				draws++;
				if (kept(drawn, best)) best = drawn;
				else fails++;
			}
		}
		for (;;) {
			const cuts = sharedCuts(best.edges).sort((x, y) => lengthOf(y) - lengthOf(x)), shared = lobesShareTemplate(best.heart.design.fingers, best.heart.design.gridSize);
			const options: (() => Edge[] | undefined)[] = [];
			for (const cut of cuts) if (!tried.has(cutName(cut))) options.push(() => (tried.add(cutName(cut)), single(best.edges, cut, shared)));
			for (let i = 0; i < cuts.length; i++) for (let j = i + 1; j < cuts.length; j++) {
				const name = [cutName(cuts[i]), cutName(cuts[j])].sort().join('&');
				if (!tried.has(name)) options.push(() => (tried.add(name), pair(best.edges, cuts[i], cuts[j], shared)));
			}
			let next: Drawn | undefined;
			for (const option of options) {
				const made = option();
				if (!made) continue;
				const drawn = draw(made);
				draws++;
				if (kept(drawn, best)) next = drawn;
				else fails++;
				if (next || draws >= FEWER_DRAWS || fails >= FEWER_FAILS) break;
			}
			if (!next) return best;
			best = next;
			if (draws >= FEWER_DRAWS || fails >= FEWER_FAILS) return best;
		}
	};
	// Two ways there, since each keeps the first heart that is better and so may miss a better one further on: by
	// the measures (first: its hearts are then drawn as they always were, whatever the other draws) and by weight.
	// The one by weight is kept before the measures' own where it tears nowhere that one holds and either weighs
	// less or has a fault less (a piece hanging by under 2 mm, loose paper, a needle); a neck under 2 mm a little
	// wider is in the weight, and does not by itself pay for longer cuts. (A third way, by weight one cut at a time
	// from the start, found a better heart in 70 of 1,666 for nearly the time of another pass: left out.)
	const better = (a: Drawn, b: Drawn) => a !== b && tearsLess(a, b)
		&& (weight(a) < weight(b) - LIGHTER || [0, 1, 2].some(k => faults(a.heart.design)[k] < faults(b.heart.design)[k]));
	// On from the heart chosen, one cut at a time, the most gained first: every cut with a way still worth drawing
	// gets its turn, which the two ways there, each with a few hearts to draw, do not see to (a candy cane on five
	// strips at 88% kept a cut of 8.5 units slanting across a gap of 3: four cuts had a heart each, and it was the
	// fifth). Here an end on a frame's own line may slide along it as one on the motif's outline does (that cut's
	// end lay on the board's circle); in the ways there such ends had cuts tried that tore, in the others' turns.
	// Kept by weight, and only where no end of a hidden cut more is hooked (see `cutHooks`: a bell in Små motiver at
	// 90% had cuts 74 units shorter for fourteen hooked ends where it had six); up to ONWARD_DRAWS hearts drawn
	// anew, and no more once ONWARD_FAILS in a row were not kept (a heart drawn before costs nothing, and counts as
	// none). A way not kept is not tried again from a later heart.
	// `legs`: the ways that keep a cut's bends instead. A cut that winds round the motif cannot be drawn straight,
	// and may still end on a corner by a short leg from one of its bends (a wreath on seven strips at 94% ran a cut
	// down a channel 2.6 mm wide between its bow and the circle, the paper 1.1 mm beside it, where the circle's
	// corner lay just above the channel). Kept as the straight ways are, and only where no lobe's narrowest neck
	// gets narrower than the check tells apart and no piece more hangs by under 2 mm.
	const onward = (from: Drawn, legs = false): Drawn => {
		framed = true;
		const dropped = new Set<string>(), wayName = (cut: Cut, way: Option) => `${cutName(cut.points)} ${way.slides} ${way.legs ? 'legs' : ''}`;
		let best = from;
		const necks = (d: Drawn) => narrowestNecks(d.heart.design).map(n => Math.min(n, WIDE_ENOUGH));
		const asWide = (a: Drawn, b: Drawn) => { const [x, y] = [necks(a), necks(b)]; return y.every((n, k) => (x[k] ?? WIDE_ENOUGH) >= n - NECK_TOLD) && x.length <= y.length; };
		const left = (edges: Edge[]) => cutsOf(edges, legs).map(cut => ({ points: cut.points, ways: cut.ways.filter(way => !dropped.has(wayName(cut, way))) }));
		let cuts = left(best.edges), fails = 0;
		for (let draws = 0; draws < ONWARD_DRAWS && fails < ONWARD_FAILS;) {
			const top = cuts.map(cut => ({ cut, way: wayOf(best.edges, cut) })).filter((x): x is { cut: Cut; way: Option } => !!x.way)
				.sort((x, y) => y.way.gain - x.way.gain).find(({ way }) => way.shorter >= WEIGHED_GAIN);
			if (!top) break;
			const made = applied(best.edges, top.cut.points, top.way, !best.m[1]), before = drawnAs.size, next = made && draw(made.edges), anew = drawnAs.size > before;
			if (anew) draws++;
			if (next && lighter(next, best) && cutHooks(next.heart.design) <= cutHooks(best.heart.design) && (!legs || (asWide(next, best) && paper(next.heart.design).weak <= paper(best.heart.design).weak))) {
				best = next;
				cuts = left(best.edges);
				fails = 0;
			} else {
				dropped.add(wayName(top.cut, top.way));
				top.cut.ways.shift();
				if (anew) fails++;
			}
		}
		framed = false;
		return best;
	};
	// Wider paper last. Two hidden cuts that end a few units apart on one outline leave a tongue of paper between
	// them, and no step before this moves an end for the paper's sake once the cuts are short (a heart on five
	// strips at 94% hung two pieces by 1.7 mm so). Where a piece hangs by under 2 mm, or the heart's narrowest neck
	// is under WIDE_ENOUGH, an end of a hidden cut within WIDEN_NEAR of that place is slid a step along its outline,
	// away from the place (of 242 hearts drawn with ends slid either way, 114 were kept, 106 of them slid away),
	// with its image where the lobes share a template. Kept where nothing more tears, no end more is hooked, no
	// template more is needed, and either a piece fewer hangs by under 2 mm or the narrowest neck is wider than the
	// check tells apart and the heart no heavier; then on from that heart, the paper wider still, until no such end
	// is left, WIDEN_FAILS hearts in a row were drawn anew and not kept, or WIDEN_DRAWS in all. Where nothing hangs
	// by under 2 mm it is given up sooner (WIDER_FAILS) and slid the shorter step only (WIDER_STEPS): of 163 such
	// hearts drawn over 139 hearts' making, none slid 3 units was kept, and 28 of the 31 kept were the first drawn
	// after the last one kept. (The same thrift where pieces hang by under 2 mm left 17 of 78 of them hanging.)
	// An end on a frame's own line (a board's circle, a line of its grid) slides along that line as one on the
	// motif's outline does (`lined`): the cuts stored for a board end there, and none of them could be moved (a
	// circle on seven strips at 80% hung eight pieces by 1.98 mm between such ends, and has none with them slid,
	// its narrowest neck 2.3 mm). Of 1,666 hearts 28 end otherwise for it: pieces under 2 mm 102 → 36 over them (10 of 19
	// hearts left with none, no heart with more), the narrowest neck wider on 16, hooked ends 22 → 15. Two trade:
	// an owl on seven strips at 80% loses its six pieces on two templates, where it had them on one, and a dove on
	// five at 100% has one lobe's neck 2.7 → 2.3 mm for a hooked end fewer.
	const widened = (from: Drawn): Drawn => {
		let best = from, draws = 0, fails = 0;
		lined = true;
		const tried = new Set<string>();
		// Whether the lobes' narrowest necks are wider, the narrower lobe's first: by more than the check tells apart, and up to WIDE_ENOUGH.
		const wider = (a: Drawn, b: Drawn) => {
			const [x, y] = [a, b].map(d => narrowestNecks(d.heart.design));
			for (let k = 0; k < Math.max(x.length, y.length); k++) {
				const d = Math.min(x[k] ?? Infinity, WIDE_ENOUGH) - Math.min(y[k] ?? Infinity, WIDE_ENOUGH);
				if (Math.abs(d) > NECK_TOLD) return d > 0;
			}
			return false;
		};
		const firmer = (a: Drawn, b: Drawn) => tearsLess(a, b) && cutHooks(a.heart.design) <= cutHooks(b.heart.design) && (shares(a) || !shares(b))
			&& (paper(a.heart.design).weak < paper(b.heart.design).weak || (wider(a, b) && weight(a) <= weight(b)));
		// On to a heart firmer than the one at hand, and never back to one gone on from: pieces count before necks,
		// so each of two hearts may be the firmer of the other, and the search must end.
		const left = new Set<Drawn>(), onTo = (next: Drawn | undefined) => {
			if (!next || left.has(next) || !firmer(next, best)) return false;
			left.add(best);
			best = next;
			fails = 0;
			return true;
		};
		// Where the paper is narrow: the necks of the pieces under 2 mm, else each lobe's narrowest under WIDE_ENOUGH.
		const placesOf = (design: HeartDesign) => {
			const weak = weakPoints(design, true);
			if (weak.length) return weak;
			const found: WeakPiece[] = [];
			for (const lobe of LOBES) {
				const here: WeakPiece[] = [];
				if (thinnestNeck(design, { lobes: [lobe], pieceMm: PIECE_MM, at: here }) < WIDE_ENOUGH) found.push(...here);
			}
			return inPicture(design, found);
		};
		type End = { points: Point[]; k: 0 | 1; p: Point };
		const endsOf = (edges: Edge[]): End[] => sharedCuts(edges).flatMap(points => ([0, 1] as const).map(k => ({ points, k, p: k ? points[points.length - 1] : points[0] })));
		// A heart's edges with an end of a hidden cut slid `by`: with its image's where the lobes share a template,
		// and both ends of a cut that is its own image, alike.
		const slideEnd = (d: Drawn, end: End, by: number) => {
			const shared = !d.m[1], own = shared && apart(end.points[0], flip(end.points[end.points.length - 1])) < MIRROR_NEAR;
			const slides: Option['slides'] = own ? (end.k ? [image(by), by] : [by, image(by)]) : end.k ? [undefined, by] : [by, undefined];
			return applied(d.edges, end.points, { ends: [end.points[0], end.points[end.points.length - 1]], slides, gain: 0, shorter: 0 }, shared);
		};
		// Where a heart's paper is narrow that `places` did not tell of: a slide that was not kept moved the narrow place there.
		const freshOf = (next: Drawn, places: Point[]) => placesOf(next.heart.design).filter(place => places.every(old => apart(place, old) > WIDEN_SAME));
		// Such a heart with the end of another hidden cut nearest its new narrow places (within WIDEN_REACH) slid away
		// from them as well: a candy cane in a sunburst at 50% keeps a neck of 2.3 mm whichever end moves alone, and
		// has 3.5 mm with two moved.
		const withNeighbour = (next: Drawn, moved: Point, fresh: Point[]): Drawn | undefined => {
			const off = (p: Point) => Math.min(...fresh.map(place => apart(p, place)));
			const end = endsOf(next.edges).filter(end => !onAxis(end.p) && apart(end.p, moved) > MIRROR_NEAR && apart(end.p, flip(moved)) > MIRROR_NEAR)
				.map(end => ({ ...end, d: off(end.p) })).filter(end => end.d < WIDEN_REACH).sort((x, y) => x.d - y.d)[0];
			if (!end) return;
			for (const by of WIDER_STEPS) {
				const slid = slidBy(next.edges, end.p, by);
				if (!slid || off(slid.to) <= end.d) continue;
				const made = slideEnd(next, end, by);
				if (!made || !quick(made.edges)) continue;
				const before = drawnAs.size, both = draw(made.edges);
				if (drawnAs.size > before) draws++;
				if (both) return both;
			}
		};
		search: while (draws < WIDEN_DRAWS) {
			const places = placesOf(best.heart.design), weak = paper(best.heart.design).weak > 0, most = weak ? WIDEN_FAILS : WIDER_FAILS;
			if (!places.length || fails >= most) break;
			const away = (p: Point) => Math.min(...places.map(place => apart(p, place)));
			const ends = endsOf(best.edges).map(end => ({ ...end, d: away(end.p) })).filter(end => end.d < WIDEN_NEAR && !onAxis(end.p)).sort((x, y) => x.d - y.d);
			// The slides not kept that only moved the narrow place: each end, its slide, the heart drawn and its new narrow places.
			const moved: { end: End; by: number; next: Drawn; to: Point; fresh: Point[] }[] = [];
			whole: {
				for (const end of ends) for (const by of weak ? WIDEN_STEPS : WIDER_STEPS) {
					const name = `${cutName(end.points)} ${end.k} ${by}`;
					if (tried.has(name)) continue;
					tried.add(name);
					const slid = slidBy(best.edges, end.p, by);
					if (!slid || away(slid.to) <= end.d) continue;
					const made = slideEnd(best, end, by);
					if (!made || !quick(made.edges)) continue;
					const before = drawnAs.size, next = draw(made.edges), anew = drawnAs.size > before;
					if (anew) draws++;
					if (onTo(next)) continue search;
					const fresh = next ? freshOf(next, places) : [];
					if (next && fresh.length) moved.push({ end, by, next, to: slid.to, fresh });
					if (anew) fails++;
					if (draws >= WIDEN_DRAWS || fails >= most) break whole;
				}
				// Then a bend of a hidden cut, one of whose two pieces passes within WIDEN_NEAR of such a place: the bend
				// moved across that piece, away from the place (with its image where the lobes share a template).
				const beside = (a: Point, b: Point) => Math.min(...places.map(place => pointDistance(place, a, b)));
				const bends = sharedCuts(best.edges).flatMap(points => points.slice(1, -1).flatMap((bend, i) => [points[i], points[i + 2]].map(other => ({ bend, other, d: beside(bend, other) }))))
					.filter(piece => piece.d < WIDEN_NEAR && !onAxis(piece.bend)).sort((x, y) => x.d - y.d);
				for (const { bend, other, d } of bends) for (const by of weak ? WIDEN_STEPS : WIDER_STEPS) {
					const name = `bend ${at(bend)} ${at(other)} ${by}`;
					if (tried.has(name)) continue;
					tried.add(name);
					const l = apart(bend, other), to: Point = [bend[0] - (other[1] - bend[1]) / l * by, bend[1] + (other[0] - bend[0]) / l * by];
					if (beside(to, other) <= d) continue;
					let edges = bendShared(best.edges, bend, other, by);
					if (edges && shares(best)) {
						const points = edges.flatMap(e => [e.from, e.to]), image = (p: Point) => points.find(q => apart(q, [p[1], p[0]]) < MIRROR_NEAR);
						const [from, far] = [image(bend), image(other)];
						edges = from && far ? bendShared(edges, from, far, -by) : undefined;
					}
					if (!edges || !quick(edges)) continue;
					const before = drawnAs.size, next = draw(edges), anew = drawnAs.size > before;
					if (anew) draws++;
					if (onTo(next)) continue search;
					if (anew) fails++;
					if (draws >= WIDEN_DRAWS || fails >= most) break whole;
				}
			}
			// Last, where no slide and no bend was kept, the slides that only moved the narrow place: half the slide,
			// then the whole with the next cut's end. (A polar star on seven strips at 80%: the end beside a tab of 1.7 mm
			// slid 1.5 units up its arc leaves 1.6 mm against the next cut; slid half of that, both have 2.0 mm.) Only
			// then: tried as soon as a slide was not kept, they took the turn of the next end's whole slide, and a fish
			// in Stråler at 70%, a sleigh and a bear on a board at 80% ended with necks 0.3 to 0.7 mm narrower than without.
			// From a heart kept so, every end has its turn again: one whose whole slide was not kept before is otherwise
			// never asked for its half (a church in Kiler at 70% stopped at 2.8 mm where its second end's half gives 3.4).
			// Of 1,666 hearts 74 end otherwise for it, their pieces under 2 mm 45 → 30 and the narrowest neck wider on 52;
			// of the 266 hearts drawn so in their making 93 were kept, 76 of them of the first slide that was not.
			for (const { end, by, next, to, fresh } of moved) {
				const halved = `${cutName(end.points)} ${end.k} ${by / 2}`;
				if (draws < WIDEN_DRAWS && !tried.has(halved)) {
					tried.add(halved);
					const less = slideEnd(best, end, by / 2), had = drawnAs.size, half = less && quick(less.edges) ? draw(less.edges) : undefined;
					if (drawnAs.size > had) draws++;
					if (onTo(half)) { tried.clear(); continue search; }
				}
				const both = draws < WIDEN_DRAWS ? withNeighbour(next, to, fresh) : undefined;
				if (onTo(both)) { tried.clear(); continue search; }
			}
			break;
		}
		lined = false;
		return best;
	};
	// A text's heart is left at the first way there: the weights were judged on figures, and the rest measured on them.
	if (request.mode !== 'figure') return pass(false).heart;
	// The ways that keep a cut's bends come last, from the heart finished without them, and the paper is widened
	// once more after any kept: tried before the widening they sent it another way, and hearts ended with a neck
	// narrower than without (a cow on five strips at 80%, a dove on seven at 94%). With the bends `widened` moves,
	// 69 of 1,666 hearts change for 1% of the time: pieces under 2 mm 221 → 199 over them (8 of 33 hearts left
	// with none), no narrowest neck narrower and 35 wider, hooked ends 46 → 35.
	const wider = (from: Drawn): Drawn => {
		const straight = widened(from), bent = onward(straight, true);
		return bent === straight ? straight : widened(bent);
	};
	const measured = pass(false), together = pass(true);
	const plain = wider(onward(fewer(better(together, measured) ? together : measured)));
	if (shares(plain)) return plain.heart;
	// One template last, where that heart needs two and its picture is its own mirror image: the finished heart's
	// cuts made their own image, held to that heart (`asGood`), and the paper widened once more. (Made its own
	// image from the start, a polar star on seven strips at 80% ended with four pieces hanging by under 2 mm where
	// the heart of two templates had none. And the cuts as given made their own image where the finished heart's
	// could not be, then finished anew, gave one heart of 77 its one template, a flower in Tern i spidserne at
	// 50%, for a second finishing wherever it was tried: a house on nine strips took 20 s for 12, refused.)
	// A mirror image that shares its template and does not hold to that heart as first drawn is widened before
	// it is judged: the finished heart's paper was widened and its image's not yet, so every end the widening
	// had slid stood against it (an owl on seven strips at 80% lost its one template to a slid end). Over 1,666
	// hearts 21 more are of one template (12 owls, each for two sharp tips more where a cut along the middle
	// meets its outline, 7 penguins and 2 churches), none with a piece more hanging by under 2 mm, a needle or
	// a hooked end more; six penguins' narrowest necks are 0.03 to 0.13 mm narrower, the narrowest of them
	// 2.84 mm. For 0.8% of the time (a penguin's 1.6 s became 4.5 s).
	const late = asOwnImage(plain, wider);
	if (late === plain) return plain.heart;
	const wide = wider(late);
	return (shares(wide) && asGood(wide, plain) ? wide : late).heart;
}

/** A sunburst's border round its circle's figure (see `borderedSunburst`), and round the figure's mirror
 * image where it can be made as one (see `mirrorImageOf`). */
const sunburstBorder = <T extends { edges: Edge[]; artwork: Ring[] }>(inner: T, size: number, crown?: number) =>
	withMirrorImage(borderedSunburst(inner, size, crown), inner, mirrored => borderedSunburst(mirrored, size, crown));
/** How far apart, in the square's hundredths, the hidden cuts that meet a hole meet it where a mirror image
 * is made again for its paper (see `finishConstruction`): the paper's width and a little. */
const HOLE_APART = 1.2 * PAPER_NECK_MM / PRINT_WIDTH_MM * 100;
/** How many mirror images in a row a heart's making finishes without one whose paper holds (see `finishConstruction`). */
const MIRROR_TRIES = 16;
let mirrorTries = 0;
/** A construction finished (see `finishConstructionOnce`). One that can also be made as its own mirror image
 * (see `mirrorImageOf`: a panel figure of a motif that is) is finished so first, its lobes sharing a
 * template; where its paper tears, that image again with the hidden cuts that meet a hole further apart,
 * kept where it tears less. The mirror image is kept where its paper holds, or tears no more than the
 * construction as it is, with as many tips. A figure that could not be made before (`holdsOnly`) is
 * refused where its paper tears: the frame's next ways come as they did. */
function finishConstruction(request: GeneratorRequest, r: Construction, recipe: GeneratorResult['recipe'],
	geometry = r.geometry, curveFitter?: ReturnType<typeof createExactCurveFitter>, spacing = 1): GeneratorResult {
	// As it is and as exported: a frame may return either.
	const tears = (heart: GeneratorResult) => Math.max(paperTears(heart.design), paperTears(exported(heart).design));
	// A figure that could not be made before is kept only where its paper holds (see `holdsOnly`).
	const held = (heart: GeneratorResult) => {
		if (!holdsOnly(r)) return heart;
		if (tears(heart)) {
			mirrorTries++;
			throw new ConstructionError('topology', 'Its paper tears');
		}
		mirrorTries = 0;
		return heart;
	};
	// Nor more of those than of mirror images (see MIRROR_TRIES).
	if (holdsOnly(r) && mirrorTries >= MIRROR_TRIES) throw new ConstructionError('topology', 'Its paper tears');
	if (geometry !== r.geometry || request.mode !== 'figure') return held(finishConstructionOnce(request, r, recipe, geometry, curveFitter, spacing));
	const own = mirrorOnly(r);
	const finished = (construction: Construction | undefined) => construction && unlessRefused(() => finishConstructionOnce(request, construction, recipe, construction.geometry, curveFitter, spacing));
	// A heart's first few mirror images only (MIRROR_TRIES that did not hold): a motif no panels take apart
	// well has dozens tried, each finished at the cost of the construction itself (the wreath in the rays
	// at 70% took half a minute, for twelve seconds).
	const tried = <T,>(heart: T) => { mirrorTries++; return heart; };
	let mirrored = own ? finishConstructionOnce(request, r, recipe, geometry, curveFitter, spacing)
		: mirrorTries < MIRROR_TRIES ? tried(finished(unlessRefused(() => mirrorImageOf(r)))) : undefined;
	if (mirrored && tears(mirrored) && mirrorTries < MIRROR_TRIES) {
		const apart = tried(finished(unlessRefused(() => mirrorImageOf(r, HOLE_APART))));
		if (apart && tears(apart) < tears(mirrored)) mirrored = apart;
	}
	if (mirrored && !tears(mirrored)) {
		mirrorTries = 0;
		return mirrored;
	}
	if (own) return held(mirrored!);
	const made = finishConstructionOnce(request, r, recipe, geometry, curveFitter, spacing);
	if (!mirrored || tears(mirrored) > tears(made)) return held(made);
	// With as many tips: a frame that ranks its ways by their tips ranks the mirror image as it did this.
	const [ours, theirs] = [cutTipCounts(mirrored.design), cutTipCounts(made.design)];
	return held(fewerCutTips(ours, theirs) || fewerCutTips(theirs, ours) ? made : mirrored);
}
/** Set while a heart is drawn that is given up where its first fit does not pass (see `shortened`: a heart's cuts
 * made their own mirror image; one refused after all three fits costs as much as three hearts). */
let oneFit = false;
function finishConstructionOnce(request: GeneratorRequest, r: Construction, recipe: GeneratorResult['recipe'],
	geometry = r.geometry, curveFitter?: ReturnType<typeof createExactCurveFitter>, spacing = 1): GeneratorResult {
	const curved = geometry !== r.geometry;
	if (request.board && r.geometry.A_overlap_paths.length + 1 !== (r.strips ?? request.board))
		throw new ConstructionError('topology', 'Not the board the default size chose');
	// The polygon prechecks describe the original straight cuts. A curved retry
	// is checked on its actual cubics by the complete converter below.
	if (!curved) audit(r.edges);
	const resolutionScale = gridClearanceScale(
		r.geometry.A_overlap_paths.length + 1,
		r.geometry.B_overlap_paths.length + 1
	), clearanceScale = resolutionScale * spacing;
	// Avoid expensive curve fitting when cuts already leave a severe sliver,
	// which no fit can widen (a text's cut doubling back past a letter's
	// stroke: Anna in Nunito's first layout, three fits and 650 ms to refuse).
	if (!curved && spacing === 1 && hasSeverePinch(r.geometry, clearanceScale))
		throw new ConstructionError(
			'clearance',
			'The original cuts have a severe pinch'
		);
	orientForeground(geometry, r.artwork);
	const { design } = convertValidatedCutGeometry(geometry, {
		name: request.name,
		colors: request.colors,
		tolerance: 0.025,
		curveFitter,
		reuseTranslatedFits: curved || request.mode === 'text' &&
			request.textFrame === 'checkered',
		clearanceScale,
		resolutionScale,
		overlapAspectRatio: r.overlapAspectRatio,
		// The picture is checked against the artwork below.
		verifyFidelity: false,
		// Paper as the generator judges it (see `searchClearance`), and the
		// fits it was tuned with: one finer fit, then the exact cuts.
		issues: searchFingerIssues,
		refinements: oneFit ? [1] : [1, .4, 0]
	});
	const domain = r.domain ?? [
		frameRing(request.frame ?? 'circle', request.frameSize ?? 70)
	];
	fidelity(design, r.artwork, domain, r.edges, r.background);
	if (!curved && spacing === 1) madeFrom.set(design, { request, construction: r, curveFitter });
	if (!curved) builtFrom.set(design, r);
	const switches = switchesOn();
	if (switches.length) return { design, recipe, via: { switches } };
	return { design, recipe };
}

/** What each clean design was finished from, to make it again with its
 * hidden cuts moved (see `withSpreadPorts`). */
const madeFrom = new WeakMap<HeartDesign, { request: GeneratorRequest; construction: Construction; curveFitter?: ReturnType<typeof createExactCurveFitter> }>();

/** The straight cuts each heart was finished from, hard to cut or not, before
 * their curves were fitted: its edges and its own copy of the motif (see
 * `constructionOf`). */
const builtFrom = new WeakMap<HeartDesign, Construction>();

/** The cuts a heart was built from, as edges on its motif's rings and the
 * board's lines: to store a heart of the generator's as a recipe
 * (scripts/generator/recipes.mjs). None for a heart whose shared cuts were
 * curved to build it. */
export const constructionOf = (design: HeartDesign): Construction | undefined => builtFrom.get(design);

/** Improve only the selected construction, once. Shared curves meet the artwork
 * across its outline rather than forming a narrow point along it. Keep the
 * original whenever bending fails full-sheet checks or does not improve the
 * actual exported cuts: all at once, else tip by tip (a polar star in the
 * rays from twelve sharp tips to six). Visible outlines, strip count and
 * connections stay fixed. With `keepTemplate`, lobes sharing one template
 * (see `lobesDrawnAlike`) go on sharing it: each tip is bent with its
 * mirror image in the other lobe. */
function improveSharedConnections(result: GeneratorResult, { keepTemplate = false }: { keepTemplate?: boolean } = {}): GeneratorResult {
	const shared = keepTemplate && lobesDrawnAlike(result.design.fingers, result.design.gridSize);
	const rect = inferOverlapRect(result.design.fingers, result.design.gridSize);
	const design = bentWhere(result.design, design => !findSearchIssues(design.fingers, intersectionMarginPx(
		inferOverlapRect(design.fingers, design.gridSize), gridClearanceScale(design.gridSize.x, design.gridSize.y))).size &&
		(!shared || lobesDrawnAlike(design.fingers, design.gridSize)),
	shared ? p => mapPointBetweenLobes({ minX: rect.left, minY: rect.top, size: rect.width }, p) : undefined);
	// Endpoints, visible curves and strip connections are unchanged. Each moved
	// curve is still exactly coincident on both sheets, preserving the weave.
	const made = design && madeFrom.get(result.design);
	if (made) madeFrom.set(design, made);
	const built = design && builtFrom.get(result.design);
	if (built) builtFrom.set(design, built);
	return design ? { ...result, design } : result;
}

/** A figure hard to cut, bent at its sharp tips of paper as a clean one is
 * (see `improveSharedConnections`) where that leaves its narrowest paper no
 * narrower and brings no other cut too near: all at once, else tip by tip.
 * Still hard to cut, with fewer sharp tips (a hedgehog in the checks at 70%
 * from four needles to none; a nisse on seven strips at 80% from five to
 * one). */
function improveHardConnections(result: GeneratorResult): GeneratorResult {
	const original = result.design, full = intersectionMarginPx(inferOverlapRect(original.fingers, original.gridSize),
		gridClearanceScale(original.gridSize.x, original.gridSize.y));
	// The narrowest paper, as a fraction of the clearance, to a 64th: below
	// that a bend is not measured, so not made.
	let low = 0, high = 1;
	for (let step = 0; step < 6; step++) {
		const middle = (low + high) / 2;
		if (findSearchIssues(original.fingers, full * middle, full).size) high = middle;
		else low = middle;
	}
	if (!low) return result;
	const flagged = findSearchIssues(original.fingers, full);
	const design = bentWhere(original, design => !findSearchIssues(design.fingers, full * low, full).size &&
		![...findSearchIssues(design.fingers, full)].some(id => !flagged.has(id)));
	const built = design && builtFrom.get(original);
	if (built) builtFrom.set(design, built);
	return design ? { ...result, design } : result;
}

/** How near (in the design's pixels) a sharp tip lies to another's mirror
 * image in the other lobe to be bent with it (see `bentWhere`), as near as
 * lobes sharing a template may differ (see `lobesDrawnAlike`). */
const MIRROR_TIP = 5;

/** The design bent at its sharp tips of paper where `kept` keeps it: all at
 * once, else tip by tip, each kept bend building on the last; a tip with its
 * mirror image in the other lobe where `mirror` maps one lobe to the other. */
function bentWhere(original: HeartDesign, kept: (design: HeartDesign) => boolean, mirror?: (p: Vec) => Vec): HeartDesign | undefined {
	const all = bentAtTips(original);
	if (all && kept(all)) return all;
	let design = original;
	for (const tip of cutTipPoints(original)) {
		const twin = mirror?.(tip);
		const bent = bentAtTips(design, point => Math.hypot(point.x - tip.x, point.y - tip.y) < 1e-7 ||
			!!twin && Math.hypot(point.x - twin.x, point.y - twin.y) < MIRROR_TIP);
		if (bent && kept(bent)) design = bent;
	}
	return design === original ? undefined : design;
}

/** The design bent at its sharp tips of paper (those `only` keeps), where that
 * leaves fewer and every point on the sheet. */
function bentAtTips(original: HeartDesign, only?: (point: { x: number; y: number }) => boolean): HeartDesign | undefined {
	const design = curveSharpSharedTips(original, only);
	if (!design || !fewerCutTips(cutTipCounts(design), cutTipCounts(original))) return;
	const rect = inferOverlapRect(design.fingers, design.gridSize);
	for (const finger of design.fingers) for (const segment of finger.segments)
		for (const p of [segment.p0, segment.p1, segment.p2, segment.p3])
			if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || p.x < rect.left || p.x > rect.right ||
				p.y < rect.top || p.y > rect.bottom) return;
	return design;
}

const tearing = new WeakMap<HeartDesign, number>();

/** How many pieces tear off the heart's templates printed at the download's
 * default width, or come loose ($lib/geometry/paperNecks). */
function paperTears(design: HeartDesign): number {
	let tears = tearing.get(design);
	if (tears === undefined) {
		const { weak, loose } = paperFaults(design);
		tearing.set(design, tears = weak + loose);
	}
	return tears;
}

const exportedResults = new WeakMap<GeneratorResult, GeneratorResult>();

/** The result as exported (`improveSharedConnections`), worked out once. */
function exported(result: GeneratorResult): GeneratorResult {
	let out = exportedResults.get(result);
	if (!out) {
		exportedResults.set(result, out = improveSharedConnections(result));
		exportedResults.set(out, out);
	}
	return out;
}

/** Whether `a` cuts better than `b`, both as exported: fewer needle-thin
 * paper tips, then fewer sharp tips, then fewer pieces that tear at print
 * size (`paperTears`). Tips first, as the search always ranked them: a heart
 * mended in its paper may not gain a tip (Nunito ANNA's keep none). With
 * `paperFirst`, the pieces that tear come first. */
function cutsBetter(a: GeneratorResult, b: GeneratorResult, { paperFirst = false }: { paperFirst?: boolean } = {}): boolean {
	const x = exported(a).design, y = exported(b).design, [ta, tb] = [cutTipCounts(x), cutTipCounts(y)];
	const [pa, pb] = [paperTears(x), paperTears(y)];
	if (paperFirst && pa !== pb) return pa < pb;
	if (ta[0] !== tb[0]) return ta[0] < tb[0];
	if (ta[1] !== tb[1]) return ta[1] < tb[1];
	return pa < pb;
}

// A motif's connections kept at least a paper's width from the cuts beside
// them, as on the board (see `PAPER_NECK_MM`).
const paperRoute: typeof fourPortMotif = (edges, contours, gates, angles, margin, ...rest) =>
	fourPortMotif(edges, contours, gates, angles, Math.max(margin ?? 0, PAPER_NECK_MM / PRINT_WIDTH_MM * 100), ...rest);

/** Of the first few results that finish on as many strips as the first, the
 * one whose paper holds best, then with the fewest tips (`cutsBetter`),
 * stopping at one that holds with no sharp tip: for constructions that differ
 * only in their hidden cuts. */
function bestOfFirst(results: Iterable<GeneratorResult>, count = 4, asReturned = false): GeneratorResult | undefined {
	let best: GeneratorResult | undefined, first: GeneratorResult | undefined, working = 0;
	// Text hearts mend their tips their own way (`improveTextPanelTips`): theirs
	// are compared as they are.
	const shown = (result: GeneratorResult) => asReturned ? result : exported(result);
	const better = (a: GeneratorResult, b: GeneratorResult) => {
		const [x, y] = [shown(a).design, shown(b).design], [pa, pb] = [paperTears(x), paperTears(y)];
		if (pa !== pb) return pa < pb;
		return fewerCutTips(cutTipCounts(x), cutTipCounts(y));
	};
	for (const result of results) {
		first ??= result;
		if (result.design.gridSize.x !== first.design.gridSize.x || result.design.gridSize.y !== first.design.gridSize.y) continue;
		if (!best || better(result, best)) best = result;
		if (!paperTears(shown(best).design) && !cutTipCounts(shown(best).design)[1] || ++working === count) break;
	}
	return best;
}

const BOARD_FRAMES: string[] = ['squares', 'motifs'];
/** The choice each motif's default size made, per frame (see `withLayout`). */
const layouts = new Map<string, BoardLayout | undefined>();
/** A motif on a board (small motifs, equal squares) keeps, at every size, the
 * choice its default size made: there it fills a square or several, so another
 * board, or a motif larger in its square, would make it jump in size as the
 * slider moves. The page passes the choice when it has the default size's
 * heart; otherwise it is made here. */
function withLayout(request: GeneratorRequest): GeneratorRequest {
	if (request.mode !== 'figure' || !BOARD_FRAMES.includes(request.style ?? '') || request.layout || boardScale(request) === 1)
		return request;
	const key = `${request.style} ${request.board ?? ''} ${JSON.stringify(request.contours ?? [])}`;
	if (!layouts.has(key)) {
		const layout = unlessRefused(() => generate({ ...request, scale: .7 }).layout);
		if (layouts.size > 64) layouts.clear();
		layouts.set(key, layout);
	}
	return { ...request, layout: layouts.get(key) };
}

/** Set while a board's choice is made from a motif's catalogue outline,
 * spurs and all (see `generate`). */
let keepSpurs = false;
function catalogueLayout(request: GeneratorRequest): BoardLayout | undefined {
	const key = `${request.style} ${request.board ?? ''} ${JSON.stringify(request.contours ?? [])}`;
	if (!layouts.has(key)) {
		let layout: BoardLayout | undefined;
		keepSpurs = true;
		try {
			layout = generate({ ...request, scale: .7 }).layout;
		} catch (error) {
			refusal(error);
		} finally {
			keepSpurs = false;
		}
		if (layouts.size > 64) layouts.clear();
		layouts.set(key, layout);
	}
	return layouts.get(key);
}

/** How many hearts are being made, one inside another (a board's choice at
 * its default size, a text's outline as a figure). */
let making = 0;
/** Who hears of each heart found on the way while one is made (the page's
 * worker, to show it while the cuts are refined), and when. */
let progressListener: ((heart: GeneratorResult, finished: boolean) => void) | undefined;
/** `finished`: the heart is one `generate` may return as it is, its cuts as good as this way makes them, and can
 * be taken while another is made to be judged against it (see `straightOrTurned`). */
export function onProgress(listener?: (heart: GeneratorResult, finished: boolean) => void) {
	progressListener = listener;
}
const progress = (heart: GeneratorResult | undefined, finished = false) => {
	if (heart && making === 1 && !unheard.on) progressListener?.(heart, finished);
};
/** A heart's tries that are made once are free again. */
function freshTries() {
	forgetIslandPorts();
	mirrorTries = 0;
	triedExactly = false;
}
/** On while a heart is made that may not be kept: none found on its way is shown (see `straightOrTurned`). */
const unheard = ambientSwitch();
/** The heart for a request. A figure's that is hard to cut is made again with
 * its outline eased aside where its cuts lack room (see `figureEased`). */
export function generate(request: GeneratorRequest): GeneratorResult {
	if (!making) resorted = undefined;
	const made = generateDrawn(request);
	return making || !made.hardToCut ? made : figureEased(request, made);
}
/** On while a hard heart is made again with its figure eased aside: only at its size and on its board, as that is
 * all that would be kept, so without the smaller sizes and any last resort but the hard heart's own, which take the
 * longest. */
const easing = ambientSwitch();
/** A hard-to-cut heart of one figure in a frame, its figure's outline eased
 * aside (see `easedAside`) and the whole heart made again, on the same board
 * and as large; the figure in the checks was eased while it was made. The
 * hard heart can be taken meanwhile. */
function figureEased(request: GeneratorRequest, made: GeneratorResult): GeneratorResult {
	if (request.mode !== 'figure' || request.font || !request.contours || ['strips', ...BOARD_FRAMES].includes(request.style ?? '')) return made;
	const known = knownOf(made, request.scale ?? .7), drawn = spurless(request), contours = normalizeContours(drawn.contours ?? []);
	// A motif that needed a finer board than the frame's own lies where it would on that.
	const rings = unlessRefused(() => picture(drawn, known) ?? picture(drawn, { ...known, board: undefined }))?.rings, placement = rings && placementOf(contours, rings);
	if (!placement) return made;
	const placed = contours.map(ring => ring.map(placement.to)), before = rasterizeDesign(made.design, FRAME_CELLS).data;
	const at = (k: number) => (k + .5) * 100 / FRAME_CELLS, around = Array.from(before, (_, i) => awayFrom(placed, [at(i % FRAME_CELLS), at(Math.floor(i / FRAME_CELLS))]));
	/** Cells about the figure unlike their mirror image across the heart's middle. */
	const lopsided = (cells: typeof before) => cells.reduce((n, cell, i) => n + +(around[i] && cell !== cells[i % FRAME_CELLS * FRAME_CELLS + Math.floor(i / FRAME_CELLS)]), 0);
	// The frame stays as it is. One fitted to the motif would else jump (the bands about a cow), or lose its symmetry
	// (the wedges about a wreath): a leg of it may go to the outline's next tip, but leaves the frame no more lopsided.
	const fitted = request.style === 'fitted' || request.style === 'wedges', skew = fitted ? lopsided(before) : 0;
	const frameMoved = (heart: GeneratorResult) => {
		const after = rasterizeDesign(heart.design, FRAME_CELLS).data, moved = after.reduce((n, cell, i) => n + +(around[i] && cell !== before[i]), 0);
		return moved > FRAME_MOVED && !(fitted && moved <= LEG_MOVED && lopsided(after) <= skew + FRAME_MOVED);
	};
	// With the last resort the hard heart needed, from the start.
	const resort = resorted, again = (build: () => GeneratorResult) => easing.during(() => unheard.during(() => resort === undefined ? build() : allowingLastResort(resort, build)));
	const same = (heart: GeneratorResult) => heart.design.gridSize.x === made.design.gridSize.x && heart.scale === made.scale && !heart.enclosed === !made.enclosed && !heart.whole === !made.whole;
	return easedAside(made, placed, mirroredMotif(contours), false, heart => { if (!unheard.on) progressListener?.(heart, true); }, rounds => {
		const heart = again(() => generateDrawn({ ...request, contours: eased(placed, rounds).map(ring => ring.map(placement.back)) }));
		if (!same(heart) || frameMoved(heart)) throw new ConstructionError('topology', 'Eased aside it takes another board, size or frame');
		return heart;
	});
}
/** The picture is compared on this many cells a side (see `figureEased`), and the frame has moved where more
 * of them than this change away from the figure; LEG_MOVED, a twentieth of them all, where a leg of a frame
 * fitted to the motif went to another tip. */
const FRAME_CELLS = 240, FRAME_MOVED = 100, LEG_MOVED = 2900;
/** The heart for a request, its figure's outline as drawn (see `figureEased`). */
export function generateDrawn(request: GeneratorRequest): GeneratorResult {
	// A picture solved once by the exact-outline search keeps the cuts found
	// for it, where they cut cleanly at this size (see `recipes`); every other
	// heart is built as below, and a topology's stored cuts drawn on it where
	// they are better.
	if (!making) {
		const stored = fromStoredRecipe(request) ?? fromSolve(request);
		if (stored) return stored;
		freshTries();
		fits = createExactCurveFitter(FITS_KEPT);
	}
	making++;
	try {
		if (making > 1) return withMirrorMean(request);
		if (!request.recipes?.some(isTopology)) return (request.mode === 'figure' ? request.style === 'motifs' : request.textFrame === 'checkered') ? straightOrTurned(request) : shortened(request, withMirrorMean(request));
		let own: GeneratorResult | undefined, failure: unknown;
		try {
			own = generateTried(request);
			progress(own);
		} catch (error) {
			refusal(error);
			failure = error;
		}
		const stored = storedAgainst(request, own), heart = stored?.firmer ? stored.heart : own;
		if (!heart) throw failure;
		const finished = shortened(request, heart), other = stored && own && (stored.firmer ? own : stored.heart);
		if (!other || other.hardToCut || finished.hardToCut) return finished;
		// The one `firmerCuts` set aside, finished too: kept where its templates are better however the score's
		// terms are weighed (see `surelyBetter`): `firmerCuts` compares the two before this pass, which shortens
		// one more than the other (a dove on five strips at 80%: its own cuts 241 hundredths of hidden cut, the
		// stored ones then 202), and counts turns before length (a diamond and a heart at 60% kept the longer
		// cuts for turns that both were then rid of).
		// Or, since the weights are known (see `shortened`), where it tears nowhere the first holds and weighs less:
		// a flower on five strips at 100% kept two templates for cuts 5 units shorter than the other's one. Or where
		// fewer pieces of it hang by under 2 mm or come loose, at no needle more, no second template the first does
		// without, and a narrowest neck no narrower than the paper check tells apart (NECK_TOLD): the moon and stars
		// on five strips at 94% kept twelve pieces hanging by under 2 mm, the narrowest by 1.2, where the other
		// heart had eight, the narrowest by 1.1. (A needle fewer alone is not worth a star's one template.)
		const otherFinished = shortened(request, other);
		return betterFinished(otherFinished.design, finished.design) ? otherFinished : finished;
	} finally {
		if (!--making) fits = undefined;
	}
}
/** Whether finished heart `a` is the better of two of one picture (see `generate`): surely, or lighter, or with
 * fewer pieces that may tear. */
function betterFinished(a: HeartDesign, b: HeartDesign): boolean {
	const faults = (d: HeartDesign) => [faultsOf(d).weak, faultsOf(d).loose], [fa, fb] = [faults(a), faults(b)];
	const shares = (d: HeartDesign) => lobesShareTemplate(d.fingers, d.gridSize);
	const fewer = fa.every((n, k) => n <= fb[k]!) && fa.some((n, k) => n < fb[k]!) && cutTipCounts(a)[0] <= cutTipCounts(b)[0]
		&& (shares(a) || !shares(b)) && (narrowestNecks(a)[0] ?? Infinity) >= (narrowestNecks(b)[0] ?? Infinity) - NECK_TOLD;
	const lighter = !!constructionOf(a) && !!constructionOf(b) && tearsNoMore(a, b) && heartWeight(a) < heartWeight(b) - LIGHTER;
	return fewer || lighter || surelyBetter(a, b);
}
/** Small motifs, and a text in the checkered frame, made twice: as always, each square's connections turning
 * one way round its junction, and with the plain squares between the motifs or letters cut straight across their
 * corners (`withStraightChecks`). The second is kept where it is the better heart of the two on the same board
 * (`betterFinished`), never one that is hard to cut for one that is not, nor one with a sharp tip more (Nunito
 * ANNA would take two for its six hooked ends); the first is shown meanwhile, and a heart refused the first way
 * is made the second.
 *
 * Neither way is the better for every picture. Over the frame's 147 hearts of the survey (49 figures at 50, 70
 * and 90%) the straight cuts are kept in 99, give the same heart in 10 and are not the better in 38 (the rabbit
 * at 70%: 16 pieces hanging by under 2 mm where the turned cuts leave 4). In all, none refused: hidden cuts'
 * hooked ends 486 → 209, needles 1,047 → 665, sharp tips 1,928 → 1,486, pieces hanging by under 2 mm 728 → 629,
 * hearts of one template 13 → 21, hard to cut 73 → 70; two narrowest necks are narrower, by 0.16 mm at the most
 * (the mitten at 70%: 2.44 → 2.28 mm, its hooked ends 6 → 4). Two take hooked ends for their needles (the bell
 * at 50%: 8 for 24, and one template; the mouse at 70%: 4 for 28), both hard to cut before and not after. The
 * two are one picture, the same motifs on the same squares: at most 3% of it differs (the squirrel at 90%, its
 * copies a little off their places in their squares), in the other 146 at most 0.2%. Making takes 1.6 times as
 * long at the median (4.2 → 7.3 s).
 *
 * Texts, 13 in each of the nine fonts: 88 of 117 change, none refused, none on another board; hooked ends 648 →
 * 430, needles 197 → 110, sharp tips 265 → 199, pieces hanging by under 2 mm 520 → 423, hard to cut 22 → 20.
 * Three take hooked ends for their needles or narrow paper (Kalam Hej: 3 for 5 needles and 3 pieces under 2 mm;
 * Kalam EMMA: 16 for 14, its narrowest neck 1.18 → 1.55 mm; Alfa Slab MOR: 4 for 4 needles), and one narrowest
 * neck is narrower (Righteous MOR: 2.44 → 2.28 mm). The letters may differ a little in size, as they do between
 * a text's other choices: at most 1.6% of the picture (Righteous Åse). 1.3 → 2.4 s at the median. */
function straightOrTurned(request: GeneratorRequest): GeneratorResult {
	const made = () => shortened(request, withMirrorMean(request));
	let turned: GeneratorResult | undefined, failure: unknown;
	try {
		turned = made();
		progress(turned, true);
	} catch (error) {
		refusal(error);
		failure = error;
	}
	// The second heart's once-a-heart tries are fresh, as the first's were.
	freshTries();
	// On the board the first chose, where the request names none: another board is another picture.
	const again: GeneratorRequest = turned?.layout && !request.layout ? { ...request, layout: turned.layout } : request;
	// Unheard on its way: the page shows the first until the second is judged against it.
	let straight: GeneratorResult | undefined;
	try {
		straight = unheard.during(() => withStraightChecks(() => shortened(again, withMirrorMean(again))));
	} catch (error) {
		refusal(error);
	}
	if (!turned || !straight) {
		if (turned ?? straight) return (turned ?? straight)!;
		throw failure;
	}
	const [a, b] = [straight.design, turned.design];
	const sameBoard = a.gridSize.x === b.gridSize.x && a.gridSize.y === b.gridSize.y;
	return sameBoard && (!straight.hardToCut || !!turned.hardToCut) && cutTipCounts(a)[1] <= cutTipCounts(b)[1] && betterFinished(a, b) ? straight : turned;
}

/** The curve fits of the heart being made, shared by every way and size it is
 * made (see `generateOnceMade`): its alternatives and last resorts fit the same
 * outline runs again, the elephant in the sunburst three of four times. Each
 * holds a few thousand characters; the most recently used are kept, until the
 * heart is made (its design keeps only `sharedFits`, see `madeFrom`). */
let fits: ReturnType<typeof createExactCurveFitter> | undefined;
const FITS_KEPT = 1024;
const sharedFits: ReturnType<typeof createExactCurveFitter> = (segments, tolerance) => {
	if (!fits || segments.length <= 1) return (fits ?? simplifyCubicChain)(segments, tolerance);
	// A run and its mirror image across the heart's middle (x and y traded: the other lobe's, where the lobes
	// share a template) are fitted once, as whichever of the two starts nearer the y axis: the fit of the image is
	// the image of the fit to the last bit (the fitter treats the axes alike), and half a symmetric heart's runs
	// are images of the other half's.
	const flip = (p: Vec): Vec => ({ x: p.y, y: p.x });
	const flipped = (chain: typeof segments) => chain.map(s => ({ p0: flip(s.p0), p1: flip(s.p1), p2: flip(s.p2), p3: flip(s.p3) }));
	let across = false;
	order: for (const s of segments) for (const p of [s.p0, s.p1, s.p2, s.p3]) if (p.x !== p.y) { across = p.x > p.y; break order; }
	return across ? flipped(fits(flipped(segments), tolerance)) : fits(segments, tolerance);
};
/** Small motifs of a motif drawn a hair off its own mirror image are made as
 * that image's mean too (see `mirrorMean`), and the heart the page ranks
 * better kept (`betterCuts`, each on its own picture): woven so, the motif
 * may be cut from one template, its lobes alike (the star, a unit of 89 off;
 * an orange slice, a fifty-thousandth). The motif as drawn is made as before. */
function withMirrorMean(request: GeneratorRequest): GeneratorResult {
	const given = request.mode === 'figure' && request.style === 'motifs' && request.contours ? normalizeContours(request.contours) : undefined;
	const mean = given && mirrorMean(given);
	if (!given || !mean || mean === given) return generateTried(request);
	let own: GeneratorResult | undefined, meant: GeneratorResult | undefined, failure: unknown;
	try {
		own = generateTried(request);
	} catch (error) {
		refusal(error);
		failure = error;
	}
	try {
		meant = generateTried({ ...request, contours: mean });
	} catch (error) {
		refusal(error);
	}
	if (!own || !meant) {
		if (own ?? meant) return (own ?? meant)!;
		throw failure;
	}
	const measured = (heart: GeneratorResult, contours: Ring[]) =>
		cutMeasures(heart.design, picture(spurless({ ...request, contours }), knownOf(heart, request.scale ?? .7))?.rings ?? []);
	return betterCuts(measured(meant, mean), measured(own, given)) ? meant : own;
}
function generateTried(request: GeneratorRequest): GeneratorResult {
	// A motif's hairline spurs go (see `withoutSpurs`); a text's letters keep
	// their glyphs. On a board the motif keeps the choice its catalogue
	// outline makes at the default size: without them an earlier choice can
	// build there that is hard to cut larger (three horses for two).
	if (request.mode === 'figure' && !request.font && request.contours && !keepSpurs) {
		const asked = request, trimmed = (contours: Ring[]): GeneratorRequest => {
			if (contours === asked.contours) return asked;
			const layout = BOARD_FRAMES.includes(asked.style ?? '') && !asked.layout ? catalogueLayout(asked) : undefined;
			return { ...asked, ...layout ? { layout } : {}, contours };
		};
		const freed = trimmed(withoutSpurs(request.contours)), drawn = trimmed(withoutSpurs(request.contours, true));
		// A motif its outlining left slivers in is made without them, which
		// is shown on the way, and as drawn, the better kept (`betterCuts`,
		// on the picture without them), as drawn where neither is: made
		// without, the award builds in the open frames, the blender's 44 in
		// every frame, each in a tenth of the time.
		if (freed.contours!.length < drawn.contours!.length) {
			let without: GeneratorResult | undefined, own: GeneratorResult | undefined, failure: unknown;
			try {
				without = generateMade(freed, asked.contours);
				progress(without);
			} catch (error) {
				refusal(error);
			}
			// As drawn it is made as before, its once-a-heart tries fresh, and
			// refused not made again up its channels: that one only makes sure
			// no heart is worse than before (the Dribbble logo in Tern i
			// spidserne took twice as long).
			forgetIslandPorts();
			triedExactly = false;
			try {
				own = generateTrimmed(drawn);
			} catch (error) {
				refusal(error);
				failure = error;
			}
			if (!own || !without) {
				if (own ?? without) return (own ?? without)!;
				throw failure;
			}
			const measured = (heart: GeneratorResult) =>
				cutMeasures(heart.design, picture(freed, knownOf(heart, asked.scale ?? .7))?.rings ?? []);
			return betterCuts(measured(without), measured(own)) ? without : own;
		}
		return generateMade(freed, asked.contours);
	}
	return generateMade(request);
}
/** A heart made from the motif as `generateTried` trimmed it. One refused,
 * hard to cut or kept smaller is made again, once, where it is the heart asked
 * for (not one made on the way, a board's default size): with outlines that
 * cross or touch, first with those traced apart by a hair, each point as sharp
 * as drawn (see `readingsApart`; traced on `drawn`, the outlines with their
 * spurs, which can lie where they meet: the CodePen logo). One refused so too: of several pieces, up the
 * channels between them (see `withChannelWays`), and last, joined by a
 * millimetre of paper where they touch (see `closedAtContacts`: the radiation
 * sign's three blades). */
function generateMade(request: GeneratorRequest, drawn = request.contours ?? []): GeneratorResult {
	let own: GeneratorResult | undefined, failure: unknown;
	try {
		own = generateTrimmed(request);
	} catch (error) {
		refusal(error);
		failure = error;
	}
	// A heart larger than asked, a hair fitted to its squares, counts as the size asked.
	const asked = request.scale ?? .7, size = (r: GeneratorResult) => Math.min(asked, r.scale ?? asked), clean = (r?: GeneratorResult) => !!r && !r.hardToCut && size(r) >= asked - 1e-9;
	const answer = () => {
		if (own) return own;
		throw failure;
	};
	if (clean(own) || remaking || easing.on || making > 1 || request.mode !== 'figure') return answer();
	// Shown while the point is made sharp: a graduation cap among the rays had nothing to show for half a minute.
	progress(own);
	const contours = request.contours ?? [], pieces = forest(normalizeContours(contours)), span = (request.frameSize ?? 70) * asked;
	const again = (build: () => GeneratorResult) => {
		remaking = true;
		try {
			return withRemaking(build);
		} catch (error) {
			refusal(error);
		} finally {
			remaking = false;
		}
	};
	const pieced = pieces.length > 1 || pieces.some(piece => piece.children.length);
	let hard = own, best: GeneratorResult | undefined, tight: (() => GeneratorResult) | undefined;
	const better = (made: GeneratorResult) => {
		if (own && (size(made) < size(own) - 1e-9 || !own.hardToCut && size(made) <= size(own) + 1e-9)) return;
		if (!best || size(made) > size(best) + 1e-9 || size(made) >= size(best) - 1e-9 && fewerCutTips(cutTipCounts(made.design), cutTipCounts(best.design))) best = made;
	};
	// The figure in the checks has its touching outlines parted already (see `untouch`): again here took minutes, for one heart of five.
	const ways = (request.style === 'strips' ? [] : readingsApart(drawn, HAIR / span))
		.map((reading): GeneratorRequest => ({ ...request, contours: request.font ? reading() : withoutSpurs(reading()) }));
	// Each reading is looked for on the board asked for alone before any widely: one that cannot be woven took a graduation
	// cap seconds to give up, five and a half minutes as a small motif, where a later one was made in half a second. A
	// small motif takes the first that cuts cleanly (every reading and way took a beetle 24 minutes).
	const small = request.style === 'motifs';
	for (const traced of ways) {
		const made = again(() => easing.during(() => generateTrimmed(traced)));
		if (made && !made.hardToCut) better(made);
		if (best && size(best) >= asked - 1e-9 && (small || !cutTipCounts(best.design)[0])) return best;
	}
	for (const traced of ways) {
		const made = again(() => generateTrimmed(traced)) ?? (pieced && !small ? again(() => withChannelWays(() => generateTrimmed(traced))) : undefined);
		if (!made) continue;
		if (made.hardToCut) {
			if (!hard) progress(hard = made);
			tight ??= () => figureEased(traced, made);
		} else better(made);
		// One with a needle only where no other reading does without.
		if (best && size(best) >= asked - 1e-9 && (small || !cutTipCounts(best.design)[0])) return best;
	}
	// The first of them that is hard to cut, its outline eased aside (the two triangles of a fast-forward sign).
	const freed = tight && again(tight);
	// With a needle it was the point itself that gave way (the head of the podcast logo's figure).
	if (freed && !freed.hardToCut && !cutTipCounts(freed.design)[0]) better(freed);
	if (best) return best;
	if (own) return own;
	const last = pieced ? again(() => withChannelWays(() => generateTrimmed(request))) : undefined;
	if (last && !last.hardToCut) return last;
	const closed = closedAtContacts(contours, 1.25 / span), joined = closed === contours ? undefined : again(() => generateTrimmed({ ...request, contours: closed }));
	// All hard: with paper where it touches before a part hung by a point.
	own = joined && !joined.hardToCut ? joined : last ?? joined ?? hard;
	return answer();
}
/** How far apart outlines that touch are traced (see `readingsApart`), in millimetres. */
const HAIR = .01;
/** Whether a refused heart is being made again (see `generateMade`). */
let remaking = false;
function generateTrimmed(request: GeneratorRequest): GeneratorResult {
	// A heart refused, hard to cut or with a needle is made again its first
	// way where a second try applies to how it was made (see `SECOND_TRIES`),
	// and that one kept where it cuts cleanly at no smaller size with fewer
	// sharp tips; one made with its retries too where it is hard to cut at no
	// smaller size, no harder, with fewer sharp tips.
	const before = SECOND_TRIES.map(([, seen]) => seen());
	let result: GeneratorResult | undefined, failure: unknown;
	// Only what this making finds counts below: the request may be made again another way (see `generateMade`).
	narrowedBefore.delete(request);
	try {
		result = generateAsAsked(request);
	} catch (error) {
		refusal(error);
		failure = error;
	}
	const made = SECOND_TRIES.map(([, seen]) => seen());
	const size = (r: GeneratorResult) => r.scale ?? request.scale ?? .7;
	for (const [k, [again, , applies, hard]] of SECOND_TRIES.entries()) {
		if (made[k] === before[k] || result && !result.hardToCut && !cutTipCounts(result.design)[0] ||
			!applies(result, before[k])) continue;
		quickAgain = true;
		madeAgain = false;
		retriesAgain = hard(result);
		try {
			const other = again(() => generateAsAsked(request));
			// Fewer tips only where its paper holds as well printed.
			const fewer = () => fewerCutTips(cutTipCounts(other.design), cutTipCounts(result!.design)) &&
				paperTears(exported(other).design) <= paperTears(exported(result!).design);
			if (!result || size(other) >= size(result) && (!other.hardToCut ? result.hardToCut || fewer()
				: result.hardToCut && other.hardToCut.spacing >= result.hardToCut.spacing && fewer())) result = other;
		} catch (error) {
			refusal(error);
		} finally {
			quickAgain = false;
			retriesAgain = false;
		}
	}
	// A sunburst refused, hard to cut or kept smaller where its motif crowds
	// the circle is made again with its crown narrowed, the circle up to nine
	// tenths of the frame: kept where that is larger, or as large and clean
	// (a flower at 88% whose petals met the circle), its paper holding as well
	// printed (a church at 84% hard to cut, not clean with two weak places).
	const asked = request.scale ?? .7;
	if ((!result || result.hardToCut || size(result) < asked - 1e-9) && request.mode === 'figure' && crowdsCrown(request) && !(result && narrowedAtSize.has(result.design))) try {
		atSizeOnly = true;
		// Made so already, before the sizes below were looked for (see `generateAtSizeOrSmaller`): what it gave
		// then, a heart drawn smaller or none, is what it gives now, and it is not made a second time.
		const made = narrowedBefore.has(request) ? { heart: narrowedBefore.get(request) } : undefined;
		if (made && !made.heart) throw new ConstructionError('topology', 'No narrowed crown at this size');
		const other = made?.heart ?? withNarrowCrown(() => generateAsAsked(request));
		if (!result || size(other) > size(result) + 1e-9 || result.hardToCut && !other.hardToCut && size(other) >= size(result) - 1e-9 &&
			paperTears(exported(other).design) <= paperTears(exported(result).design)) result = other;
	} catch (error) {
		refusal(error);
	} finally {
		atSizeOnly = false;
	}
	if (result) return result;
	throw failure;
}
/** The ways a heart is made again, each with how often the way it was first
 * made needed it, whether it applies to the heart that came out, and whether
 * it is made with its retries, hard to cut if need be: exact outline indices
 * where a bridge's index slipped (see `withExactArcs`; a bauble hard →
 * clean), with its retries for a heart hard to cut with a needle (the wreath
 * at 70% in the rays, two needles → none), unless the heart was made so
 * already (see `generateOnceMade`), and hidden islands entered where they come
 * nearest, for a clean heart with a sharp tip where one was entered at its
 * extremes (see `withNearestIslands`; tried for any heart with a needle it
 * cost half again in the small motifs, mostly for nothing). */
const SECOND_TRIES: [<T>(build: () => T) => T, () => number, (result: GeneratorResult | undefined, from: number) => boolean,
	(result: GeneratorResult | undefined) => boolean][] = [
	[withExactArcs, arcSlipsSeen, result => !result || !madeExactly.has(result.design),
		result => !!result?.hardToCut && cutTipCounts(result.design)[0] > 0],
	[withNearestIslands, islandsAtExtremesSeen, (result, from) => !!result && !result.hardToCut && tipAtIslandPort(result, from), () => false]
];
/** The hearts made again with exact outline indices where nothing else could
 * be finished (see `generateOnceMade`), and whether the heart being made has
 * been so already. */
const madeExactly = new WeakSet<HeartDesign>();
let triedExactly = false;
/** Whether a sharp tip of the heart lies at a port where an island was
 * entered at its extremes since `from`. */
function tipAtIslandPort(result: GeneratorResult, from: number): boolean {
	const ports = islandPortsSince(from);
	if (!ports.length) return false;
	const rect = inferOverlapRect(result.design.fingers, result.design.gridSize);
	return cutTipPoints(result.design).some(({ x, y }) => {
		const p: Point = [(x - rect.left) / rect.width * 100, (y - rect.top) / rect.height * 100];
		return ports.some(q => distance(p, q) < .5);
	});
}
/** The hearts made with the crown narrowed at the size asked before any smaller size was looked for (see
 * `generateAtSizeOrSmaller`): not made so again. */
const narrowedAtSize = new WeakSet<HeartDesign>();
/** What the narrowed crown gave at the size asked where it did not reach that size, by the request: a heart drawn
 * smaller, or none where it was refused. */
const narrowedBefore = new WeakMap<GeneratorRequest, GeneratorResult | undefined>();
/** Set while a sunburst is made again with its crown narrowed (see
 * `generate`): at its own size only, the sizes below having been tried so
 * already (see `generateAtSizeOrSmaller`). */
let atSizeOnly = false;
/** Set while a heart is made again (see `SECOND_TRIES`): its first way
 * only, at its own size, without retries (unless `retriesAgain`), last
 * resorts or a smaller size, so that a heart it cannot improve costs one
 * construction more (a wreath hard in the wedges had cost four). */
let quickAgain = false, madeAgain = false, retriesAgain = false;

function generateAsAsked(request: GeneratorRequest): GeneratorResult {
	if (request.mode === 'text' && isTextFigure(request.textFrame)) return generateTextFigure(request);
	try {
		return generateAtSizeOrSmaller(request);
	} catch (error) {
		// A frame on a board that cannot weave the motif on the strips asked
		// for, at any size, shows it on the nearest that can (the finer of two),
		// as the page then says.
		const range = request.mode === 'figure' ? BOARD_STRIPS[request.style as BoardStyle] : undefined;
		if (!range || easing.on || !isRefusal(error)) throw error;
		const asked = request.board ?? range.initial, boards: number[] = [];
		for (let n = range.min; n <= range.max; n += range.step) if (n !== asked) boards.push(n);
		boards.sort((a, b) => Math.abs(a - asked) - Math.abs(b - asked) || b - a);
		for (const board of boards) try {
			return generateAtSizeOrSmaller({ ...request, board });
		} catch (otherError) {
			refusal(otherError);
		}
		throw error;
	}
}

/** The size of the heart shown while the largest that can be is looked for (see `generateAtSizeOrSmaller`). */
const SHOWN_MEANWHILE = .8;
/** A heart at the size asked for, else above the default size the largest
 * that can be below, of a few sizes and the whole percents just above the
 * largest of them that can (see `generate`). */
function generateAtSizeOrSmaller(request: GeneratorRequest): GeneratorResult {
	const scale = request.scale ?? .7, sunburst = request.mode === 'figure' && request.style === 'sunburst';
	// A sunburst made without the space asked for draws its motif at four
	// fifths of the size asked (see `frameAlternatives`): a larger one below,
	// with the space, comes first (the gift asked 90% was drawn at 72%).
	let drawnSmaller: GeneratorResult | undefined, failure: unknown;
	try {
		const result = generateAtSizeOrLastResort(request);
		if (!sunburst || (result.scale ?? scale) >= scale - 1e-9) return result;
		drawnSmaller = result;
	} catch (error) {
		refusal(error);
		failure = error;
	}
	if (scale <= .7 || request.mode === 'figure' && request.style === 'board' || quickAgain || atSizeOnly || easing.on) {
		if (drawnSmaller) return drawnSmaller;
		throw failure;
	}
	// What follows makes the heart at size after size, and each size that cannot be runs every last resort before it
	// gives up: minutes, for a star at 100% in the sunburst. A heart had on the way is shown meanwhile (see `progress`).
	progress(drawnSmaller);
	// Far above the default size the first smaller one that can be may be minutes away: until then one is shown at
	// SHOWN_MEANWHILE, which is quickly made. It is only shown: the search below goes as without it, the tries
	// made once a heart free again.
	if (scale > .85 + 1e-9 && (drawnSmaller?.scale ?? 0) < SHOWN_MEANWHILE - 1e-9 && making === 1 && progressListener) {
		const [exactly, tries] = [triedExactly, mirrorTries], sized = { ...request, scale: SHOWN_MEANWHILE };
		const shown = unlessRefused(() => sunburst ? keepingSpace(() => generateAtSizeOrLastResort(sized)) : generateAtSizeOrLastResort(sized));
		if (shown) progress({ ...shown, scale: shown.scale ?? SHOWN_MEANWHILE });
		[triedExactly, mirrorTries] = [exactly, tries];
	}
	// A motif that crowds the circle is first made with the crown narrowed at the size asked: `generateTrimmed` makes
	// it so in the end and keeps that over any smaller size, so where it can be, the sizes below need not be looked
	// for (a santa hat at 90%: 225 s of which 170 went to sizes then set aside). Where it cannot be, the exact retry
	// it may have used is free again for the sizes below, as it was.
	if (request.mode === 'figure' && crowdsCrown(request)) {
		const exactly = triedExactly;
		try {
			const narrowed = withNarrowCrown(() => generateAtSizeOrLastResort(request));
			if ((narrowed.scale ?? scale) >= scale - 1e-9) {
				narrowedAtSize.add(narrowed.design);
				return narrowed;
			}
			narrowedBefore.set(request, narrowed);
		} catch (error) {
			refusal(error);
			narrowedBefore.set(request, undefined);
		}
		triedExactly = exactly;
	}
	// Above the default size a frame takes a motif larger than its
	// constructions were first made for. Where nothing at all can be built at
	// that size, the motif keeps the largest size below that can be, of a fixed
	// few (so neighbouring sizes keep alike), down to the default size, rather
	// than refusing, and says so. The circle on a board keeps its own (see
	// `generateUsingRecipes`). A sunburst whose motif crowds the circle at one
	// of those sizes is made there with its crown narrowed too, as at the size
	// asked (see `generate`), else a larger size asked keeps a smaller one (the
	// gift asked 94% had 94% so, asked 96% only 92%).
	const at = (size: number) => {
		const sized = { ...request, scale: size };
		const ways = [() => generateAtSizeOrLastResort(sized)];
		if (request.mode === 'figure' && crowdsCrown(sized)) ways.push(() => withNarrowCrown(() => generateAtSizeOrLastResort(sized)));
		for (const way of ways) try {
			const result = way();
			return { ...result, scale: result.scale ?? size };
		} catch (smallerError) {
			refusal(smallerError);
		}
	};
	const largestAbove = (floor: number) => {
		let above = scale;
		for (const size of [.97, .94, .91, .88, .85, .8, .75, .7].filter(size => size < scale - 1e-9 && size > floor + 1e-9)) {
			const result = at(size);
			if (!result) {
				above = size;
				continue;
			}
			// Then the slider's whole percents above it, short of the one above
			// that cannot be, while they can be: else a larger size asked would
			// keep a smaller one (a mouse in the corners asked 97% had kept 94%,
			// where 96% can be). One that can is quickly built; one that cannot
			// runs the last resorts, so the first ends the search.
			let largest = result;
			progress(largest);
			for (let percent = Math.round(size * 100) + 1; percent < Math.ceil(above * 100 - 1e-9); percent++) {
				const larger = at(percent / 100);
				if (!larger) break;
				largest = larger;
				progress(largest);
			}
			return largest;
		}
	};
	// A sunburst looks with the space kept first, larger than the one drawn
	// smaller, and only where nothing keeps it at any of those sizes without.
	const kept = sunburst ? keepingSpace(() => largestAbove(drawnSmaller?.scale ?? 0)) : largestAbove(0);
	if (kept) return kept;
	if (drawnSmaller) return drawnSmaller;
	const any = sunburst ? largestAbove(0) : undefined;
	if (any) return any;
	throw failure;
}
/** Set while a sunburst's size ladder keeps the space around the motif (see
 * `generateAtSizeOrSmaller`): its circle does not then keep the frame's own
 * size at a smaller size (see `frameAlternatives`). */
const spaceKept = ambientSwitch('spaceKept');
const keepingSpace = spaceKept.during;

/** A text in a frame that is a figure frame (see `textFigure`). The letters
 * in the checks keep the strips the visitor chose, hard to cut if need be;
 * otherwise, or where those can build nothing at all, they take the first
 * board that cuts cleanly, else the one that keeps the most of the cutting
 * clearance, else a finer board than the visitor can choose. */
function generateTextFigure(request: GeneratorRequest): GeneratorResult {
	const figure = textFigureRequest(request);
	if (figure.style !== 'strips') return generateAsAsked(figure);
	const asked = figure.board, boards = asked ? [asked, ...TEXT_STRIPS.filter(n => n !== asked)] : TEXT_STRIPS;
	let hard: GeneratorResult | undefined, last: unknown;
	for (const board of boards) try {
		const result = generateAtSizeOrSmaller({ ...figure, board });
		if (!result.hardToCut || board === asked) return result;
		if (!hard || result.hardToCut.spacing > hard.hardToCut!.spacing) hard = result;
	} catch (error) {
		refusal(error);
		last ??= error;
	}
	if (hard) return hard;
	// A long word no board up to six strips can weave whole may still weave on
	// a finer one: there, rather than refused (KÆRLIGHED in Kalam on eight).
	for (const board of TEXT_LAST_STRIPS) try {
		return generateAtSizeOrSmaller({ ...figure, board });
	} catch (error) {
		refusal(error);
	}
	throw last;
}

/** Whether the board circle, and a text cell, reach the pieces of a motif or
 * letter every way they can (see `generateUsingRecipes`), and how many of
 * several pieces they could not build at their size without: only a request
 * refused without them tries again with them, so every heart built without
 * them keeps its cuts. */
const everyWay = ambientSwitch('everyWay');
let everyWayPassed = 0;
const everyWaySetAside = () => everyWayPassed;
const withEveryWay = everyWay.during;
/** Whether lanes holding no part of the motif move past the parts reaching
 * across them, and a sunburst's lanes keep inside its border (see
 * `generateComponentLanes`), and how many lane constructions failed for
 * crossing those: only a request refused without them tries again with them,
 * so every heart built without them keeps its cuts. */
const passingLanes = ambientSwitch('passingLanes');
let passingLanesFailed = 0;
/** Whether a motif of several pieces, refused every other way, hard to cut
 * too, is made again with its islands reached up the channels between them
 * (see `withChannels`), and only so (see `generateMade`): every heart built
 * without it keeps its cuts and its time. As a last resort before the
 * hard-to-cut ones it gave a suitcase in Kiler a sharp tip more, and a
 * rectangle among ten dots, hard in Strålekrans, twice its twenty minutes. */
const channelWays = ambientSwitch('channelWays');
const withChannelWays = channelWays.during;
const passingLanesSetAside = () => passingLanesFailed;
const withPassingLanes = passingLanes.during;
/** Constructions set aside where a clean one might follow, each with how
 * many it set aside so far: islands entered along visible spokes where
 * nothing else routes (see `withVisibleIslands`), in the checks hidden cuts
 * that come too close (see `withCrowdedHiddenCuts`), on the board circle
 * every way of reaching a motif's pieces (see `withEveryWay`), and lanes run
 * through parts of the motif they do not hold (see `withPassingLanes`). */
const LAST_RESORTS = [[withVisibleIslands, visibleIslandsSetAside], [withCrowdedHiddenCuts, crowdedHiddenCutsSetAside], [withEveryWay, everyWaySetAside], [withPassingLanes, passingLanesSetAside]] as const;
/** The last resorts allowed while a heart is made (see `allowingLastResort`). */
const allowed = LAST_RESORTS.map(() => false);
/** The last resort the latest heart was made with, if any (see `figureEased`). */
let resorted: number | undefined;
function allowingLastResort<T>(k: number, build: () => T): T {
	const before = allowed[k];
	allowed[k] = true;
	try {
		return LAST_RESORTS[k][0](build);
	} finally {
		allowed[k] = before;
	}
}
/** The alternatives that failed at the size being made (see
 * `generateAtSizeOrLastResort`), each with the last resorts allowed then and
 * those it set a construction aside for. Allowed besides only last resorts
 * it set nothing aside for, an alternative made the same way (`kind`: with
 * its retries or without, an equal square's first try being the same
 * request without) fails the same way again: it is not made again (a swan
 * refused in the wedges was made seven times a size, three of them so). */
type Failed = { allowed: boolean[]; setAside: boolean[]; error: unknown };
let failedAtSize: Map<string, Failed[]> | undefined;
function alternativeOnce(request: GeneratorRequest, kind: string, build: () => GeneratorResult): { result: GeneratorResult } | Failed {
	const key = kind + JSON.stringify(request, (name, value) => name === 'contours' || name === 'font' ? undefined : value);
	const known = failedAtSize?.get(key)?.find(failed => failed.allowed.every((then, k) => then ? allowed[k] : !allowed[k] || !failed.setAside[k]));
	if (known) return known;
	const before = LAST_RESORTS.map(([, setAside]) => setAside());
	try {
		return { result: build() };
	} catch (error) {
		refusal(error);
		const failed = { allowed: [...allowed], setAside: LAST_RESORTS.map(([, setAside], k) => setAside() !== before[k]), error };
		if (failedAtSize) failedAtSize.set(key, [...failedAtSize.get(key) ?? [], failed]);
		return failed;
	}
}
/** A heart for the request at its own size, else one with a construction
 * set aside while making it (see `LAST_RESORTS`), hard to cut rather than
 * refused. */
function generateAtSizeOrLastResort(request: GeneratorRequest): GeneratorResult {
	const before = LAST_RESORTS.map(([, setAside]) => setAside()), outer = failedAtSize;
	failedAtSize = new Map();
	try {
		return generateAtSize(request);
	} catch (error) {
		if (!isRefusal(error) || quickAgain || easing.on) throw error;
		for (const [k, [, setAside]] of LAST_RESORTS.entries()) {
			if (setAside() === before[k]) continue;
			const made = unlessRefused(() => allowingLastResort(k, () => generateAtSize(request)));
			if (!made) continue;
			resorted = k;
			return made;
		}
		throw error;
	} finally {
		failedAtSize = outer;
	}
}

/** A heart for the request at its own size (see `generate`). */
function generateAtSize(request: GeneratorRequest): GeneratorResult {
	if (request.mode === 'figure' && request.style === 'strips') return generateStrips(request);
	request = withLayout(request);
	const alternatives = frameAlternatives(request);
	if (alternatives.length === 1) return generateOnce(alternatives[0].request);
	// A figure names no letters, only that its paper is narrow, unless it is
	// a text's outline. A motif on a board records the choice its default size
	// made.
	const named = (result: GeneratorResult, alternative: number): GeneratorResult => ({
		...result,
		// A motif drawn smaller than asked says so (see `frameAlternatives`).
		...alternatives[alternative].smaller ? { scale: (request.scale ?? .7) * alternatives[alternative].smaller! } : {},
		...request.mode === 'figure' && BOARD_FRAMES.includes(request.style ?? '')
			? { layout: request.layout ?? { alternative, board: result.design.gridSize.x } } : {},
		...result.hardToCut && request.mode === 'figure' && !request.font ? { hardToCut: { ...result.hardToCut, letters: [] } } : {}
	});
	// Prefer a clean alternative to a hard-to-cut earlier one. Only when none
	// is clean is the first hard-to-cut alternative finished; only when none
	// is even that are they tried again with the constructions set aside on
	// the way (see `LAST_RESORTS`), keeping the strips, space and cells asked
	// for, hard to cut if need be; and only then are the last resorts tried,
	// which change those.
	let last: unknown;
	// Which last resorts each alternative set a construction aside for: one
	// that set none aside fails the same way again.
	const setAsideBy = new Map<number, boolean[]>();
	const preferred = (again?: number): GeneratorResult => {
		const hard: [number, () => GeneratorResult | undefined][] = [];
		for (const [index, { request: alternative, retries, lastResort }] of alternatives.entries()) {
			if (lastResort || again !== undefined && !setAsideBy.get(index)?.[again]) continue;
			// Identical small motifs gain little from other junctions; a
			// smaller board is the better next choice.
			const tried = alternativeOnce(alternative, `preferred ${retries}`, () => generateOnce(alternative, { deferHard: finish => hard.push([index, finish]), variants: 1, retries }));
			if ('result' in tried) return named(tried.result, index);
			last = tried.error;
			if (again === undefined) setAsideBy.set(index, tried.setAside);
		}
		for (const [index, finish] of hard) {
			const result = finish();
			if (result) return named(result, index);
		}
		throw last ?? new ConstructionError('topology', 'No alternative');
	};
	const made = unlessRefused(() => preferred());
	if (made) return made;
	if (easing.on) throw last ?? new ConstructionError('topology', 'No alternative');
	for (const k of LAST_RESORTS.keys()) {
		if (![...setAsideBy.values()].some(aside => aside[k])) continue;
		const made = unlessRefused(() => allowingLastResort(k, () => preferred(k)));
		if (!made) continue;
		resorted = k;
		return made;
	}
	for (const [index, { request: alternative, lastResort }] of alternatives.entries()) {
		if (!lastResort) continue;
		const tried = alternativeOnce(alternative, 'last', () => generateOnce(alternative));
		if ('result' in tried) return named(tried.result, index);
		last = tried.error;
	}
	throw last;
}

/** Where each motif's default size placed it in the checks (see `generateStrips`). */
const stripShifts = new Map<string, number>();
/** The figure in the checks (see `stripFigures`): the board's squares swap
 * colour inside the motif, at the size the visitor sets. The motif keeps, at
 * every size, the place on the board its default size chose, so that it
 * only grows with the slider: cut cleanly if it can be there, else as hard to
 * cut. Where it cannot be built there at all it moves, as little as it can.
 * The default size too starts from that place, chosen before anything is
 * made: a heart must not depend on what was made before it. */
function generateStrips(request: GeneratorRequest): GeneratorResult {
	const contours = normalizeContours(request.contours ?? []);
	if (!contours.length) throw new ConstructionError('empty', 'No contour');
	request = { ...request, contours };
	const scale = request.scale ?? .7, strips = request.board ?? STRIPS, key = strips + JSON.stringify(contours);
	if (request.place === undefined && !stripShifts.has(key)) {
		const chosen = stripFigures(contours, strips, .7).next().value;
		if (stripShifts.size > 64) stripShifts.clear();
		if (chosen) stripShifts.set(key, chosen.shift);
	}
	// At some sizes of an intricate motif no sheets keep every strip whole at
	// its place, a snowflake's arms crossing the lines just so, or a crown's
	// fine points on a small board. There the motif moves to the nearest place
	// where it keeps that size, else keeps its place at the nearest size it can
	// have there, of the slider's whole percents towards the default size,
	// which has it: the slider waits only where neither is had, and never turns
	// back (a larger size asked never keeps a smaller one).
	const at = (size: number) => Math.round(size * 1e6) / 1e6;
	// The place the visitor chose, kept as it is; else the default size's,
	// slid towards where the motif fits largest above that size.
	const chosen = request.place ?? stripShifts.get(key), kept = chosen !== undefined;
	const placeAt = (size: number) => request.place ?? (chosen === undefined ? undefined : slidePlace(contours, size, chosen));
	const towards: number[] = [];
	if (scale > .7) for (let percent = Math.ceil(scale * 100 - 1e-9) - 1; percent >= 70; percent--) towards.push(percent / 100);
	else if (scale < .7) for (let percent = Math.floor(scale * 100 + 1e-9) + 1; percent <= 70; percent++) towards.push(percent / 100);
	else towards.push(.6);
	let last: unknown;
	const curveFitter = createExactCurveFitter(), moved = new Set<number>();
	const tried = (size: number, where: Parameters<typeof stripFigures>[5]) => {
		try {
			return stripsEased(request, at(size), where, curveFitter, placeAt(at(size)));
		} catch (error) {
			refusal(error);
			last ??= error;
			// Where nothing at all could be built there, which is quickly known,
			// the nearest place where the motif keeps its size; where cuts there
			// failed to finish, those are the place's answer: the clearest such.
			if (where === 'alone' && error.message === NO_WHOLE_STRIPS) return tried(size, 'nearby');
			if (where === 'alone' && !moved.has(size)) {
				moved.add(size);
				return tried(size, 'full');
			}
		}
	};
	// The nearest size the place can have, or a place near it can where the
	// motif keeps that size; only where none is found at any size, the nearest
	// size the motif can have anywhere, there smaller if it must.
	if (kept) for (const size of [scale, ...towards]) {
		const result = tried(size, 'alone');
		if (result) return result;
	}
	for (const size of [scale, ...towards]) {
		const result = tried(size, kept ? 'elsewhere' : 'first');
		if (result) return result;
	}
	throw last;
}

/** The figure in the checks (see `stripsAt`), its outline then eased aside
 * where the cuts lack room (see `easedAside`), and a little further where
 * paper hangs by less than holds it. Of 294 hearts (49 figures at six sizes)
 * on four strips 219 were hard to cut, now 49. A text's letters keep their shapes. */
function stripsEased(request: GeneratorRequest, scale: number,
	where: Parameters<typeof stripFigures>[5], curveFitter: ReturnType<typeof createExactCurveFitter>,
	keep: number | undefined): GeneratorResult {
	const made = stripsAt(request, scale, where, curveFitter, keep), { place } = made;
	if (request.font || place === undefined) return made;
	const contours = untouch(request.contours!), side = request.side ?? 0;
	return easedAside(made, placeMotif(contours, scale, place, 0, side), !side && mirroredMotif(contours), true, progress,
		rounds => stripsAt(request, scale, 'alone', curveFitter, place, rounds));
}
/** Whether the motif is its own mirror image across its own middle. */
function mirroredMotif(contours: Ring[]): boolean {
	const xs = contours.flat().map(p => p[0]), cx = (Math.min(...xs) + Math.max(...xs)) / 2;
	return mirrorSymmetric(contours.map(ring => ring.map(([x, y]): Point => [x - cx, y])));
}

/** A heart made again with its motif's outline, `placed` on the sheet, eased
 * aside where its cuts lack room (see `pushesFor`), in rounds that each judge
 * the heart made with the last: until it is no longer hard to cut, then, for
 * `paper`, a little further where pieces still hang by less than holds them.
 * The heart as it was is `shown` meanwhile, and kept where nothing better
 * comes of it. */
function easedAside(made: GeneratorResult, placed: Ring[], mirrored: boolean, paper: boolean,
	shown: (heart: GeneratorResult) => void, make: (rounds: Push[][]) => GeneratorResult): GeneratorResult {
	type Find = (design: HeartDesign, room: number) => Spot[];
	type Eased = { heart: GeneratorResult; rounds: Push[][]; tight: number; weak: number; loose: number };
	const { x, y } = made.design.gridSize, room = gridClearance(x, y);
	const judged = (heart: GeneratorResult, rounds: Push[][], find: Find): Eased => {
		const { weak, loose } = paperFaults(heart.design);
		return { heart, rounds, tight: find(heart.design, room).length, weak, loose };
	};
	let best = judged(made, [], tightSpots);
	const done = () => !best.heart.hardToCut && (!paper || !best.weak && !best.loose);
	if (done()) return made;
	shown(made);
	const better = (a: Eased, b: Eased) => {
		const [hard, was] = [a.heart.hardToCut, b.heart.hardToCut], holds = a.weak <= b.weak && a.loose <= b.loose;
		// Clean for hard, but not for more weak paper than the tight spots it opened (a candy cane had 11 for 4).
		if (!hard && was) return paper || a.weak + a.loose <= b.weak + b.loose + b.tight;
		return hard ? !!was && hard.spacing >= was.spacing && a.tight < b.tight && holds : holds && a.weak + a.loose < b.weak + b.loose;
	};
	/** From `best`, the spots found by `find` nearer than `room` pushed apart. */
	const ease = (find: Find, room: number, most: number, enough: () => boolean) => {
		let now = best;
		for (let round = 0, idle = 0; round < most && idle < EASE_IDLE && !enough(); round++) {
			const pushes = pushesFor(find(now.heart.design, room), eased(placed, now.rounds), room, mirrored);
			if (!pushes.length) return;
			let next: Eased | undefined;
			// Where the whole pushes leave nothing that can be built, half of each.
			for (const share of [1, .5]) {
				const rounds = [...now.rounds, pushes.map((push): Push => ({ ...push, by: [push.by[0] * share, push.by[1] * share] }))];
				const heart = unlessRefused(() => make(rounds));
				if (!heart) continue;
				next = judged(heart, rounds, find);
				break;
			}
			if (!next) return;
			idle = next.tight < now.tight ? 0 : idle + 1;
			now = next;
			if (better(now, best)) [best, idle] = [now, 0];
		}
	};
	const free = () => !best.heart.hardToCut;
	if (!free()) ease(tightSpots, room, EASE_ROUNDS, free);
	if (!free()) {
		// Afresh, opening only the places that make it hard to cut: fewer pushes, that get less in each other's way.
		const first = best;
		best = judged(made, [], hardSpots);
		ease(hardSpots, room, EASE_ROUNDS, free);
		best = free() ? judged(best.heart, best.rounds, tightSpots) : first;
	}
	if (paper && free()) ease(tightSpots, Math.max(room, EASE_PAPER), EASE_ROUNDS / 2, done);
	return best.heart;
}
/** Rounds of easing at most, and those in a row that open nothing. */
const EASE_ROUNDS = 6, EASE_IDLE = 3;
/** Paper this wide between two cuts holds a piece, in hundredths of the square
 * (`PAPER_NECK_MM` on an 80 mm heart, and a little). */
const EASE_PAPER = 2.7;

/** The figure in the checks at `scale` (see `generateStrips`), at the places
 * `stripFigures` tries around the one its default size chose, its outline
 * eased by `rounds` of pushes (see `eased`). */
function stripsAt(request: GeneratorRequest, scale: number,
	where: Parameters<typeof stripFigures>[5], curveFitter: ReturnType<typeof createExactCurveFitter>,
	keep: number | undefined, rounds?: Push[][]): GeneratorResult {
	const contours = request.contours!;
	let shift: number | undefined;
	const named = (result: GeneratorResult): GeneratorResult => ({
		...result, place: shift, scale, ...result.hardToCut && !request.font ? { hardToCut: { ...result.hardToCut, letters: [] } } : {}
	});
	let rejected: Parameters<typeof hardToCutResult>[1] = [], places = 0;
	let last: unknown = new ConstructionError('topology', NO_WHOLE_STRIPS);
	for (const construction of stripFigures(contours, request.board ?? STRIPS, scale, 4000, keep, where, request.side ?? 0, rounds)) {
		if (construction.shift !== shift) {
			// Nothing at the last place finished cleanly: as hard to cut, if it
			// can be, before the next place.
			const hard = hardToCutResult(request, rejected, curveFitter);
			if (hard) return named(hard);
			if (++places > 4) break;
			[shift, rejected] = [construction.shift, []];
		}
		try {
			return named(finishConstruction(request, construction, 'nested', undefined, curveFitter));
		} catch (error) {
			refusal(error);
			last = error;
			rejected.push({ construction, recipe: 'nested' });
		}
	}
	const hard = hardToCutResult(request, rejected, curveFitter);
	if (!hard) throw last;
	return named(hard);
}


/** Square text cells are worth letters this much of their fitted size. */
const SQUARE_CELL_SCALE = .85;

/** The requests a frame tries in turn. Small motifs move to smaller boards;
 * wedges move nearer the motif, until they touch it; text fits its cells.
 * An alternative without `retries` is tried with the standard recipes only;
 * a last resort only when no other alternative gives even a hard-to-cut heart. */
function frameAlternatives(request: GeneratorRequest): { request: GeneratorRequest; retries: boolean; lastResort?: boolean; smaller?: number }[] {
	if (request.mode !== 'figure') {
		const frame = request.textFrame ?? 'woven';
		if (frame === 'checkered' || !request.font) return [{ request, retries: true }];
		// The visitor's choice of cells comes first. The other kind remains
		// rather than refusing.
		if (request.fittedCells !== undefined) return [{ request, retries: true },
			{ request: { ...request, fittedCells: !request.fittedCells }, retries: true, lastResort: true }];
		// Otherwise square cells keep the checks square, unless they would make
		// the letters much smaller than cells fitted to them; narrow letters
		// then start with fitted cells. Square cells with every recipe remain,
		// rather than refusing.
		const square = { request, retries: false }, fitted = { request: { ...request, fittedCells: true }, retries: true };
		return [...squareCellScale(request.text ?? '', request.font, textRoom(request)) >= SQUARE_CELL_SCALE
			? [square, fitted] : [fitted, square], { request, retries: true, lastResort: true }];
	}
	if (request.style === 'motifs' || request.style === 'squares') {
		const contours = normalizeContours(request.contours ?? []);
		if (!contours.length) throw new ConstructionError('empty', 'No contour');
		const font: Font = { glyphs: { [MOTIF]: { advance: 1, contours }, ' ': { advance: 1, contours: [] } } }, letterScale = boardScale(request);
		// The motif is the letter of a text frame on a board (see
		// `motifChoices`, `squareChoices`). Small motifs: the most copies on
		// the checkerboard that cut. Equal squares: the one letter of the
		// woven text frame with square cells, in the centre square. Strips the
		// visitor chose are kept, hard to cut if need be; others only where
		// they can build nothing at all.
		const board = request.style === 'squares' ? squareChoices(request.board) : motifChoices(request.board);
		// A motif that is its own mirror image may be woven so (see `mirrorCells`).
		const xs = contours.flat().map(p => p[0]), cx = (Math.min(...xs) + Math.max(...xs)) / 2;
		const mirrorCells = request.style === 'motifs' && mirrorSymmetric(contours.map(ring => ring.map(([x, y]): Point => [x - cx, y])));
		type Choice = { request: GeneratorRequest; retries: boolean; lastResort?: boolean };
		const choicesAt = (letterScale: number): Choice[] => board.map(({ text, board, retries, lastResort, larger = 1, air, fitted, alone }) => ({
			retries, lastResort, request: { mode: 'text', name: request.name, colors: request.colors, text, font, letterScale: Math.min(request.style === 'squares' || alone ? 1.1 : Infinity, letterScale * larger),
				...request.style === 'squares' || alone ? { textFrame: air ? 'air' : 'woven', fittedCells: !!fitted, board: fitted ? undefined : board } : { textFrame: 'checkered', board, ...mirrorCells && { mirrorCells } } }
		}));
		const choices = choicesAt(letterScale), layout = request.layout, chosen = layout && choices[layout.alternative];
		if (!layout || !chosen) return choices;
		// Other sizes keep the default size's choice, on its board. Larger than
		// that can be cut there, the motif keeps the default size's own size;
		// the rest remain rather than refusing.
		const kept = (choice: Choice): Choice => ({ ...choice, request: { ...choice.request, board: layout.board } });
		const own = choicesAt(1)[layout.alternative];
		return [{ ...kept(chosen), retries: true, lastResort: false },
			...(chosen.request.letterScale ?? 1) > (own.request.letterScale ?? 1) ? [{ ...kept(own), retries: true, lastResort: true }] : [],
			...choices.filter(choice => choice !== chosen).map(choice => ({ ...choice, lastResort: true }))];
	}
	// The frame keeps the space asked for, cut cleanly or else as hard to cut,
	// so it only moves one way with the slider. Only where nothing at all can
	// be finished there do the legs of a frame without a centre panel move
	// nearer the motif, until they touch it, a circle move out, and then keep
	// the frame's own size, and the checked tips, which come nearest at no
	// space, move away from the motif.
	const style = request.style ?? 'rays';
	if (style === 'corners') {
		const gap = request.gap ?? CORNER_GAP;
		return [...new Set([gap, Math.max(gap, 3), Math.max(gap, 6)])].map((gap, i) => ({ request: { ...request, gap }, retries: true, lastResort: i > 0 }));
	}
	if (style === 'wedges' || request.gap && ['silhouette', 'fitted'].includes(style)) {
		const gap = request.gap ?? WEDGES.gap;
		return [...new Set([gap, gap / 2, 0])].map((gap, i) => ({ request: fillSquare({ ...request, gap }), retries: true, lastResort: i > 0 }));
	}
	// Without the space, the circle keeps the frame's own size and the motif
	// fills it as it did before there was a space to set: the sunburst's, its
	// circle four fifths of its frame, at four fifths of the size asked, which
	// the heart says (`smaller`), and not while its size ladder keeps the space
	// (see `generateAtSizeOrSmaller`).
	if (request.gap !== undefined && CIRCLE_STYLES.includes(style)) {
		const spaced = [request.gap, request.gap + 4].map((gap, i) => ({ request: fitCircle({ ...request, gap }), retries: true, lastResort: i > 0 }));
		if (style === 'sunburst' && spaceKept.on) return spaced;
		return [...spaced, { request: { ...request, gap: undefined }, retries: true, lastResort: true, ...style === 'sunburst' ? { smaller: .8 } : {} }];
	}
	return [{ request: fillSquare(request), retries: true }];
}

/** How one way of making a heart is tried (see `generateOnce`). */
type OnceOptions = { deferHard?: (finish: () => GeneratorResult | undefined) => void; variants?: number; retries?: boolean };
/** Retry completed constructions after all established recipes fail.
 * Moving coincident cuts preserves the artwork and graph endpoints; the entire
 * result must pass the same topology, spacing and fidelity checks again.
 * `deferHard` takes the hard-to-cut fallback instead of running it, and a
 * checkerboard tries at most `variants` choices of junctions. Without
 * `retries`, only recipes that keep text cells square run, and no
 * hard-to-cut result is made. */
function generateOnce(request: GeneratorRequest, { deferHard, variants = Infinity, retries = true }: OnceOptions = {}): GeneratorResult {
	if (quickAgain) {
		if (madeAgain) throw new ConstructionError('topology', 'Made again its first way only');
		madeAgain = true;
	}
	const result = generateOnceMade(request, { deferHard: quickAgain ? undefined : deferHard, variants, retries: retries && (!quickAgain || retriesAgain) });
	// A clean figure's shared cuts that meet the motif in a sharp tip of paper
	// bend to cross it instead, however it was made (a retry's too: a candy
	// cane's nested construction in the rays); the board circle's do as it
	// keeps them.
	return request.mode === 'figure' && request.style !== 'board' && !result.hardToCut ? withSpreadPorts(result) : result;
}
function generateOnceMade(request: GeneratorRequest, { deferHard, variants = Infinity, retries = true }: OnceOptions = {}): GeneratorResult {
	const curveFitter = fits ? sharedFits : createExactCurveFitter();
	const counterLanes = request.mode === 'figure' && request.style === 'corners' &&
		hasThreeCounterLanes(normalizeContours(request.contours ?? []));
	if (counterLanes) {
		const result = retryCornerLanes(request, curveFitter);
		if (result) return result;
	}
	const frame = request.textFrame ?? 'woven';
	const overlappingBranches = request.mode === 'text' && request.font &&
		frame !== 'woven' && frame !== 'air' && frame !== 'checkered' &&
		hasOverlappingTextBranches(request.text ?? '', request.font);
	if (overlappingBranches) {
		// Rectangular panels repeatedly clip these overlapping ends. Use their
		// actual branch topology first, so iteration need not exhaust that work.
		const result = retryBranchedText(request, curveFitter);
		if (result) return result;
	}
	const rejected: { construction: Construction; recipe: GeneratorResult['recipe'] }[] = [];
	const slips = arcSlipsSeen();
	try {
		const result = generateUsingRecipes(request,
			(construction, recipe) => rejected.push({ construction, recipe }), curveFitter, variants, retries);
		// A figure bends its shared cuts at sharp tips once made (see
		// `generateOnce`). The checkerboard improves its shared connections
		// as it compares sizes.
		if (request.mode === 'figure') return result;
		return request.textFrame === 'checkered' ? result : improveTextPanelTips(request, result, curveFitter);
	} catch (error) {
		refusal(error);
		if (!retries) throw error;
		const curvedCandidates = [...rejected];
		for (const { construction, recipe } of request.mode === 'figure' ? rejected : []) {
			const margin = 1.5 * gridClearanceScale(
				construction.geometry.A_overlap_paths.length + 1,
				construction.geometry.B_overlap_paths.length + 1
			);
			const edges = rerouteSharedCuts(construction.edges, margin);
			if (edges === construction.edges) continue;
			let retry: Construction | undefined;
			try {
				retry = madeOf(construction, { ...construction, edges, geometry: compile(edges) });
				return builtBy(finishConstruction(request, retry, recipe, undefined, curveFitter), tiersOf.get(retry));
			} catch (retryError) {
				refusal(retryError);
				if (retry) curvedCandidates.push({ construction: retry, recipe });
			}
		}
		if (request.mode === 'figure' && request.style === 'sunburst') {
			// The outer sunburst adds two strips to each sheet. Use the final
			// five-strip clearance when rerouting the medallion, then check the
			// entire heart as usual. Earlier valid layouts return unchanged.
			let retry: Construction | undefined;
			try {
				const size = request.frameSize ?? 70;
				const construction = generateFourPortFigure(normalizeContours(request.contours ?? []),
					'circle', size * (request.crown ?? .8), request.scale ?? .7, 'rays', fourPortMotif, 2);
				retry = sunburstBorder(construction, size, request.crown);
				return finishConstruction(request, retry, 'nested', undefined, curveFitter);
			} catch (retryError) {
				refusal(retryError);
				if (retry) curvedCandidates.push({ construction: retry, recipe: 'nested' });
			}
		}
		// Preserve every established successful layout. Only a completed but
		// rejected construction needs a different shape for its shared cuts.
		const seen = new Set<string>();
		for (const { construction, recipe } of curvedCandidates) {
			const key = JSON.stringify(construction.geometry);
			if (seen.has(key)) continue;
			seen.add(key);
			// Shared curves cannot widen a severe gap between two unchanged
			// outline sections. Their fitting allowance is much smaller than the
			// missing clearance, even at the densest supported grid.
			const scale = gridClearanceScale(construction.geometry.A_overlap_paths.length + 1,
				construction.geometry.B_overlap_paths.length + 1);
			if (hasSeverePinch(construction.geometry, scale, { fixedOnly: true })) continue;
			const geometry = curveSharedCuts(construction.geometry);
			if (!geometry) continue;
			const curved = unlessRefused(() => finishConstruction(request, construction, recipe, geometry, curveFitter));
			if (curved) return builtBy(curved, tiersOf.get(construction));
		}
		const panels = retryPanelLayouts(request, curveFitter);
		if (panels) return improveTextPanelTips(request, panels, curveFitter);
		const fitted = retryFittedSupports(request, curveFitter);
		if (fitted) return fitted;
		if (request.mode === 'figure' && request.style === 'layers') {
			// A level seam can graze a toe or arm and leave a tiny fragment.
			// Tilt the internal partition, keeping both outer bands and the
			// motif unchanged. Validate spacing after restoring its coordinates.
			const rings = normalizeContours(request.contours ?? []);
			for (const shear of [-.2, .2]) try {
				const construction = generateLayeredFigure(rings, request.frameSize, request.scale,
					{ columns: 2, rows: 2, filled: false, adaptive: true, shear });
				return improveSharedConnections(finishConstruction(request, construction, 'nested', undefined, curveFitter));
			} catch (retryError) {
				refusal(retryError);
			}
		}
		// Frames without a centre panel try their own retries before lanes.
		const lanes = openFrame(request) ? undefined : retryComponentLanes(request, curveFitter, curvedCandidates);
		if (lanes) return lanes;
		const islands = retryFigureIslandPorts(request, curveFitter);
		if (islands) return islands;
		const contacts = retryWideComponentContacts(request, curveFitter);
		if (contacts) return contacts;
		if (request.mode === 'figure' && request.style === 'layers') try {
			// Small counters can have no open approach from uniform panels.
			// Split through their centres and attach the clipped components at
			// the shared seam. This final bounded retry leaves earlier layouts
			// and their generation time unchanged.
			const construction = generateLayeredFigure(normalizeContours(request.contours ?? []),
				request.frameSize, request.scale, { columns: 2, rows: 2, filled: true, counterSeams: true });
			return improveSharedConnections(finishConstruction(request, construction, 'nested', undefined, curveFitter));
		} catch (retryError) {
			refusal(retryError);
		}
		const sunburstPanels = retrySunburstPanels(request, curveFitter);
		if (sunburstPanels) return sunburstPanels;
		const sunburstComponents = retrySunburstComponents(request, curveFitter);
		if (sunburstComponents) return sunburstComponents;
		const fittedComponents = retryFittedComponentEnvelope(request, curveFitter);
		if (fittedComponents) return fittedComponents;
		const fittedGates = retryFittedGateClearance(request, curveFitter);
		if (fittedGates) return fittedGates;
		const openLanes = openFrame(request) ? retryComponentLanes(request, curveFitter, curvedCandidates) : undefined;
		if (openLanes) return openLanes;
		const chainContacts = retryChainContacts(request, curveFitter);
		if (chainContacts) return chainContacts;
		const cornerLanes = counterLanes ? undefined : retryCornerLanes(request, curveFitter);
		if (cornerLanes) return cornerLanes;
		const closePanels: Construction[] = [];
		const textPanels = retryTextPanelIslands(request, curveFitter, closePanels);
		if (textPanels) return textPanels;
		const branches = overlappingBranches ? undefined : retryBranchedText(request, curveFitter);
		if (branches) return branches;
		const widerConnections = retryPanelReserve(request, closePanels, curveFitter);
		if (widerConnections) return widerConnections;
		const guardedPanels = retryGuardedPanels(request, curveFitter);
		if (guardedPanels) return guardedPanels;
		const bentLegs = retryBentCornerLegs(request, curveFitter);
		if (bentLegs) return bentLegs;
		// Where a bridge's index slipped (see `withExactArcs`), the outline
		// folded back over it can leave no candidate that finishes at all: the
		// heart is then made again with exact indices, hard to cut if need be,
		// before anything farther from what was asked (the wreath at 85% in the
		// rays, whose every candidate crossed such a fold, had its lanes run
		// through it instead). Once a heart, where nothing first finished (as a
		// rule at the size and gap asked for): a swan refused had tried it at
		// every smaller size and gap, for a quarter again of its time.
		const slipped = arcSlipsSeen() !== slips;
		const exactly = () => {
			if (triedExactly) return;
			triedExactly = true;
			try {
				const made = withExactArcs(() => generateOnce(request, { variants, retries }));
				madeExactly.add(made.design);
				return made;
			} catch (exactError) {
				refusal(exactError);
			}
		};
		const finishHard = () => hardToCutResult(request, [...curvedCandidates,
			...closePanels.map(construction => ({ construction, recipe: 'letters' as const }))], curveFitter) ??
			(slipped ? exactly() : undefined);
		if (deferHard) {
			deferHard(finishHard);
			throw error;
		}
		const hardToCut = finishHard();
		if (hardToCut) return hardToCut;
		throw error;
	}
}

/** A clean figure as exported (`improveSharedConnections`); where its paper
 * tears printed, made again with the hidden cuts that meet an outline nearer
 * each other than a paper's width moved apart along it (see `spreadPorts`):
 * all at once, else one by one (a few), each kept where the heart is still
 * clean and its paper holds better, building on the last. The owl at 50% in
 * the rays: the cuts into an eye's outer ring and on to its inner ring met it
 * two units apart, and the other sheet's band between the rings hung there. */
function withSpreadPorts(result: GeneratorResult): GeneratorResult {
	const shown = exported(result), made = madeFrom.get(result.design);
	if (!made || !paperTears(shown.design)) return shown;
	const all = spreadPorts(made.construction.edges, PORT_GAP);
	if (!all) return shown;
	const finished = (edges: Edge[]) => unlessRefused(() => finishConstruction(made.request,
		{ ...made.construction, edges, geometry: compile(edges) }, result.recipe, undefined, made.curveFitter));
	let best = result, edges = made.construction.edges;
	const whole = finished(all.edges);
	if (whole && cutsBetter(whole, best, { paperFirst: true })) best = whole;
	else for (const port of all.ports.slice(0, SPREAD_ONE_BY_ONE)) {
		const one = spreadPorts(edges, PORT_GAP, p => near(p, port)), next = one && finished(one.edges);
		if (next && cutsBetter(next, best, { paperFirst: true })) {
			best = next;
			edges = one.edges;
		}
	}
	return best === result ? shown : { ...shown, design: exported(best).design };
}
/** How far apart hidden cuts that meet an outline are moved (see
 * `spreadPorts`): a paper's width and a fifth, as the paper check measures
 * the neck between them on a grid (moved a paper's width apart, half as many
 * hearts held better; half a width more, no more did). */
const PORT_GAP = PAPER_NECK_MM / PRINT_WIDTH_MM * 100 * 1.2;
/** The most ports moved one by one (see `withSpreadPorts`): those that helped
 * were among the first three. */
const SPREAD_ONE_BY_ONE = 8;

/** Fine serifs and narrow gaps can need more paper than the clearance allows,
 * even with exact outlines and every established construction. Rather than
 * refusing, keep a completed construction whose weave and picture are valid and
 * whose cuts stay apart, and flag it as hard to cut, naming the letters beside
 * its narrow paper. Prefer the widest spacing kept, then the fewest strips with
 * narrow paper, then the paper that holds best printed, then the fewest sharp
 * tips. Clean results never get here. */
function hardToCutResult(request: GeneratorRequest,
	candidates: { construction: Construction; recipe: GeneratorResult['recipe'] }[],
	curveFitter: ReturnType<typeof createExactCurveFitter>): GeneratorResult | undefined {
	type Choice = { result: GeneratorResult; construction: Construction; recipe: GeneratorResult['recipe']; spacing: number; narrow: number; tears: number; tips: [number, number] };
	let best: Choice | undefined;
	const seen = new Set<string>(), lowest = HARD_TO_CUT_SPACINGS.at(-1)!;
	const choice = (construction: Construction, recipe: GeneratorResult['recipe'], tier = tiersOf.get(construction)): Choice | undefined => {
		try {
			// Finish once at the narrowest spacing, then record the widest one kept.
			const result = builtBy(finishConstruction(request, construction, recipe, undefined, curveFitter, lowest), tier),
				{ design } = result, rect = inferOverlapRect(design.fingers, design.gridSize),
				full = intersectionMarginPx(rect, gridClearanceScale(design.gridSize.x, design.gridSize.y)),
				narrow = findSearchIssues(design.fingers, full).size,
				spacing = narrow ? HARD_TO_CUT_SPACINGS.find(fraction => fraction === lowest ||
					!findSearchIssues(design.fingers, full * fraction, full).size)! : 1,
				tips = cutTipCounts(design), tears = paperTears(exported(result).design);
			return { result, construction, recipe, spacing, narrow, tears, tips };
		} catch (error) {
			refusal(error);
		}
	};
	for (const { construction, recipe } of candidates) {
		const key = JSON.stringify(construction.edges);
		if (seen.has(key)) continue;
		seen.add(key);
		const made = choice(construction, recipe);
		if (made && (!best || made.spacing > best.spacing || made.spacing === best.spacing && (made.narrow < best.narrow ||
			made.narrow === best.narrow && (made.tears < best.tears || made.tears === best.tears && fewerCutTips(made.tips, best.tips)))))
			best = made;
	}
	// A figure whose paper tears printed, with the hidden cuts that meet an
	// outline nearer each other than a paper's width moved apart (see
	// `spreadPorts`), as a clean one's are (see `withSpreadPorts`): kept where
	// it is no harder to cut and its paper holds better.
	if (best?.tears && request.mode === 'figure') {
		let kept: Choice = best;
		const all = spreadPorts(kept.construction.edges, PORT_GAP);
		const better = (next: Choice | undefined): next is Choice => !!next && next.spacing >= kept.spacing &&
			next.narrow <= kept.narrow && next.tears < kept.tears;
		const spread = (edges: Edge[]) => choice({ ...kept.construction, edges, geometry: compile(edges) }, kept.recipe, kept.result.via?.tier);
		const whole = all && spread(all.edges);
		if (better(whole)) kept = whole;
		else if (all) for (const port of all.ports.slice(0, SPREAD_ONE_BY_ONE)) {
			const one = spreadPorts(kept.construction.edges, PORT_GAP, p => near(p, port)), next = one && spread(one.edges);
			if (better(next)) kept = next;
		}
		best = kept;
	}
	if (!best?.narrow) return best?.result;
	const { construction, spacing } = best, letters = request.font
		? trickyLetters(construction, request.text ?? '', request.font, 1.5 * gridClearanceScale(
			construction.geometry.A_overlap_paths.length + 1, construction.geometry.B_overlap_paths.length + 1))
		: [];
	const result = { ...best.result, hardToCut: { letters, spacing } };
	return request.mode === 'figure' && !request.font ? improveHardConnections(result) : result;
}

/** A single connected figure need not weave through one long central lane.
 * Divide it among the existing three lanes, preserving both checked corners
 * and cancelling the artificial seams. Usually a final fallback; three
 * separate counters across the lanes try this construction first. */
function retryCornerLanes(request: GeneratorRequest, curveFitter: ReturnType<typeof createExactCurveFitter>): GeneratorResult | undefined {
	if (request.mode !== 'figure' || request.style !== 'corners') return;
	const rings = normalizeContours(request.contours ?? []);
	if (forest(rings).length !== 1) return;
	let best: GeneratorResult | undefined;
	for (const [split, routing] of [[.25, 'separated'], [1 / 3, 'chain']] as const) {
		let construction: Construction;
		try {
			construction = generateCornerChecks(rings, request.frameSize, request.scale, { routing, fitBorder: true, laneSplit: split, gap: request.gap });
		} catch (error) {
			refusal(error);
			continue;
		}
		for (const fraction of [0, .2, .4]) try {
			const geometry = fraction ? curveSharedCuts(construction.geometry, undefined, fraction) : construction.geometry;
			if (!geometry) continue;
			const result = improveSharedConnections(finishConstruction(request, construction, 'silhouette', geometry, curveFitter));
			const margin = intersectionMarginPx(inferOverlapRect(result.design.fingers, result.design.gridSize),
				gridClearanceScale(result.design.gridSize.x, result.design.gridSize.y));
			if (findSearchIssues(result.design.fingers, margin * 1.1).size) continue;
			const tips = cutTipCounts(result.design);
			if (!best || fewerCutTips(tips, cutTipCounts(best.design))) best = result;
			if (!tips[1]) return best;
		} catch (error) {
			refusal(error);
		}
	}
	return best;
}

/** The checked tips' layouts: routing in the lanes, outside routes fitted
 * into the border, bent approaches to the motif. */
const CORNER_LAYOUTS = [
	['chain', false, false], ['practical', false, false], ['separated', false, false],
	['practical', true, false], ['separated', true, false],
	['practical', false, true], ['separated', false, true],
	['practical', true, true], ['separated', true, true]
] as const;

/** A side lane's straight leg to a checked tip can pass too near the motif (a
 * full-size star's lower tips reach across it): the layouts again with such
 * legs bent out past it, before the heart is called hard to cut. */
function retryBentCornerLegs(request: GeneratorRequest, curveFitter: ReturnType<typeof createExactCurveFitter>): GeneratorResult | undefined {
	if (request.mode !== 'figure' || request.style !== 'corners') return;
	for (const [routing, fitBorder, bentSpokes] of CORNER_LAYOUTS) try {
		const construction = generateCornerChecks(request.contours ?? [], request.frameSize, request.scale,
			{ routing, fitBorder, bentSpokes, gap: request.gap, bendLegs: true });
		if (!construction.bentLegs || routing === 'separated' && !construction.separated || fitBorder && !construction.borderAdjusted) continue;
		return improveSharedConnections(finishConstruction(request, construction, 'silhouette', undefined, curveFitter));
	} catch (error) {
		refusal(error);
	}
}

/** A near contact can pinch even when both component outlines are individually
 * smooth. Join at the closest points and assign their facing arcs to different
 * sheets. Existing successful corner layouts return before this fallback. */
function retryChainContacts(request: GeneratorRequest, curveFitter: ReturnType<typeof createExactCurveFitter>): GeneratorResult | undefined {
	if (request.mode !== 'figure' || request.style !== 'corners') return;
	const rings = normalizeContours(request.contours ?? []), count = forest(rings).length;
	if (count < 2 || count > 8) return;
	let best: GeneratorResult | undefined;
	for (const tilt of [-.08, .08]) for (const invert of [false, true]) try {
		const construction = generateCornerChecks(rings, request.frameSize, request.scale,
			{ routing: 'chain', fitBorder: true, contacts: { tilt, invert }, gap: request.gap });
		let candidate: GeneratorResult;
		try {
			candidate = finishConstruction(request, construction, 'silhouette', undefined, curveFitter);
		} catch (error) {
			refusal(error);
			const geometry = curveSharedCuts(construction.geometry);
			if (!geometry) continue;
			candidate = finishConstruction(request, construction, 'silhouette', geometry, curveFitter);
		}
		const result = improveSharedConnections(candidate), design = result.design,
			margin = intersectionMarginPx(inferOverlapRect(design.fingers, design.gridSize),
				gridClearanceScale(design.gridSize.x, design.gridSize.y));
		if (findSearchIssues(design.fingers, margin * 1.1).size) continue;
		const tips = cutTipCounts(design);
		if (!best || fewerCutTips(tips, cutTipCounts(best.design))) best = result;
		if (!tips[1]) return best;
	} catch (error) {
		refusal(error);
	}
	return best;
}

/** A convex-envelope gate can itself sit too close to an adjacent island.
 * Move the invisible joins outward by the actual grid clearance, without
 * adding a frame outline or moving the motif. Curved shared cuts then have
 * room to meet the silhouette normally. Earlier successful layouts stay fixed. */
function retryFittedComponentEnvelope(request: GeneratorRequest, curveFitter: ReturnType<typeof createExactCurveFitter>): GeneratorResult | undefined {
	const open = openFrame(request);
	if (!open) return;
	const rings = normalizeContours(request.contours ?? []), count = forest(rings).length;
	if (count < 2 || count > 8) return;
	let best: GeneratorResult | undefined;
	for (const padding of [2, 3]) for (const columns of [4, 3, 2] as const)
	for (const route of [fourPortMotif, balancedFourPortMotif]) {
		let construction: Construction;
		try {
			construction = generateComponentFigure(rings, open, request.frameSize, request.scale,
				{ style: 'check', route, columns, wideContacts: true, envelopePadding: padding });
		} catch (error) {
			refusal(error);
			continue;
		}
		for (const handleFraction of [.1, .2]) try {
			const geometry = curveSharedCuts(construction.geometry, undefined, handleFraction);
			if (!geometry) continue;
			const result = improveSharedConnections(finishConstruction(request, construction, 'silhouette', geometry, curveFitter));
			const margin = intersectionMarginPx(inferOverlapRect(result.design.fingers, result.design.gridSize),
				gridClearanceScale(result.design.gridSize.x, result.design.gridSize.y));
			if (findSearchIssues(result.design.fingers, margin * 1.1).size) continue;
			const tips = cutTipCounts(result.design);
			if (!best || fewerCutTips(tips, cutTipCounts(best.design))) best = result;
			if (!tips[0] && !tips[1]) return best;
		} catch (error) {
			refusal(error);
		}
	}
	return best;
}

/** A gate directly on the main outline can force a connection to a detached
 * part to double back to the same point. Start just outside the silhouette so
 * its invisible approach can reach a different outline point. Keep five strips
 * on each sheet, and retain all earlier successful layouts. */
function retryFittedGateClearance(request: GeneratorRequest, curveFitter: ReturnType<typeof createExactCurveFitter>): GeneratorResult | undefined {
	const open = openFrame(request);
	if (!open) return;
	const rings = normalizeContours(request.contours ?? []), count = forest(rings).length;
	if (count < 2 || count > 8) return;
	let best: GeneratorResult | undefined;
	const symmetric = mirrorSymmetric(rings);
	for (const balanced of symmetric ? [true, false] : [false]) for (const padding of [2, 3]) try {
		if (!balanced && symmetric && best) return best;
		const construction = generateFittedFigure(rings, request.frameSize, request.scale,
			{ padding, open, symmetric: balanced });
		const result = improveSharedConnections(finishConstruction(request, construction, 'silhouette', undefined, curveFitter));
		const margin = intersectionMarginPx(inferOverlapRect(result.design.fingers, result.design.gridSize),
			gridClearanceScale(result.design.gridSize.x, result.design.gridSize.y));
		if (findSearchIssues(result.design.fingers, margin * 1.1).size) continue;
		const tips = cutTipCounts(result.design);
		if (!best || fewerCutTips(tips, cutTipCounts(best.design))) best = result;
		if (!tips[1]) return best;
	} catch (error) {
		refusal(error);
	}
	return best;
}

/** Wide component grids can send a frame lead through the outer circle. Route
 * those leads around their own sheet's border while retaining both circular
 * outlines, the motif and every paper-edge endpoint. */
function retrySunburstComponents(request: GeneratorRequest, curveFitter: ReturnType<typeof createExactCurveFitter>): GeneratorResult | undefined {
	if (request.mode !== 'figure' || request.style !== 'sunburst') return;
	const rings = normalizeContours(request.contours ?? []), count = forest(rings).length;
	if (count < 2 || count > 8) return;
	const size = request.frameSize ?? 70;
	let best: GeneratorResult | undefined;
	for (const columns of [4, 3, 2] as const) for (const route of [fourPortMotif, balancedFourPortMotif]) try {
		const inner = generateComponentFigure(rings, 'circle', size * (request.crown ?? .8), request.scale ?? .7,
			{ style: 'check', route, columns, extraStrips: 2, wideContacts: true, spread: false }), outer = sunburstBorder(inner, size, request.crown);
		const margin = gridClearance(outer.geometry.A_overlap_paths.length + 1,
			outer.geometry.B_overlap_paths.length + 1);
		const leads = inner.edges.filter(e => e.kind === 'frame' &&
			[e.from, e.to].some(p => p.some(v => v === 0 || v === 100)));
		const edges = rerouteFrameCuts(outer.edges, margin * 1.2, leads);
		const construction = { ...outer, edges, geometry: compile(edges) };
		const result = improveSharedConnections(finishConstruction(request, construction, 'nested', undefined, curveFitter));
		const actualMargin = intersectionMarginPx(inferOverlapRect(result.design.fingers, result.design.gridSize),
			gridClearanceScale(result.design.gridSize.x, result.design.gridSize.y));
		if (findSearchIssues(result.design.fingers, actualMargin * 1.1).size) continue;
		const tips = cutTipCounts(result.design);
		if (!best || fewerCutTips(tips, cutTipCounts(best.design))) best = result;
		if (!tips[0] && !tips[1]) return best;
	} catch (error) {
		refusal(error);
	}
	return best;
}

/** Slanted panel projections can graze the outer sunburst's diagonal corners.
 * Axial projections clear those corners while retaining both circles and the
 * motif. Keep this after existing layouts so working designs stay unchanged. */
function retrySunburstPanels(request: GeneratorRequest, curveFitter: ReturnType<typeof createExactCurveFitter>): GeneratorResult | undefined {
	if (request.mode !== 'figure' || request.style !== 'sunburst') return;
	const rings = normalizeContours(request.contours ?? []), size = request.frameSize ?? 70;
	let best: GeneratorResult | undefined;
	for (const [columns, rows] of [[2, 1], [1, 2]]) try {
		const route: typeof fourPortMotif = (...args) => {
			// The outer band adds two actual strips to each panel grid.
			args[4] = gridClearance(columns + rows + 3);
			return fourPortMotif(...args);
		};
		// 'check' selects axial frame projections; sunburstBorder supplies
		// the same outer circular rays, without changing either circle.
		const inner = generatePanelFigure(rings, 'circle', size * (request.crown ?? .8), request.scale ?? .7,
			{ columns, style: 'check', rows, route, attachments: 'components' });
		const result = improveSharedConnections(finishConstruction(request, sunburstBorder(inner, size, request.crown),
			'nested', undefined, curveFitter)), design = result.design;
		const margin = intersectionMarginPx(inferOverlapRect(design.fingers, design.gridSize),
			gridClearanceScale(design.gridSize.x, design.gridSize.y));
		if (findSearchIssues(design.fingers, margin * 1.1).size) continue;
		const tips = cutTipCounts(design);
		if (!best || fewerCutTips(tips, cutTipCounts(best.design))) best = result;
		if (!tips[1]) return best;
	} catch (error) {
		refusal(error);
	}
	return best;
}

/** Clipping an accent or serif can leave a separate piece owning a panel gate.
 * Follow that piece from its actual seam, with the panel's alternating phase.
 * A smaller inter-letter gap also leaves more room for the unchanged strokes.
 * Earlier successful layouts return before these bounded alternatives. */
function retryTextPanelIslands(request: GeneratorRequest, curveFitter: ReturnType<typeof createExactCurveFitter>, closePanels: Construction[]): GeneratorResult | undefined {
	const frame = request.textFrame ?? 'woven', text = request.text ?? '', font = request.font;
	if (request.mode !== 'text' || !font || !text.trim() || frame === 'checkered') return;
	const lines = textLines(text),
		letters = Math.max(...lines.map(line => [...line].length)),
		shape = textPanel(frame);
	for (const frameFill of shape ? [.88, .94] : [.88]) {
		let best: GeneratorResult | undefined;
		for (const padding of [.16, .12]) for (const [columns, slices] of [[1, 2], [2, 1]]) {
			if (columns * letters + slices * lines.length + 1 > 20) continue;
			try {
				const construction = textGridOf(request, {
					padding, frameFill, columns, slices, spread: true, filled: true, adaptivePanels: true,
					guardSeams: true, practical: true, compound: true, boundaryIslands: true
				});
				let candidate: GeneratorResult;
				try {
					candidate = finishConstruction(request, construction, 'letters', undefined, curveFitter);
				} catch (error) {
					refusal(error);
					const geometry = curveSharedCuts(construction.geometry);
					if (!geometry) continue;
					candidate = finishConstruction(request, construction, 'letters', geometry, curveFitter);
				}
				const result = improveSharedConnections(candidate), design = result.design;
				const margin = intersectionMarginPx(inferOverlapRect(design.fingers, design.gridSize),
					gridClearanceScale(design.gridSize.x, design.gridSize.y));
				if (findSearchIssues(design.fingers, margin * 1.1).size) {
					closePanels.push(construction);
					continue;
				}
				const tips = cutTipCounts(design);
				if (!best || fewerCutTips(tips, cutTipCounts(best.design))) best = result;
				if (!tips[1]) return best;
			} catch (error) {
				refusal(error);
			}
		}
		// Keep the established fit when any of its layouts works. Only a
		// refused frame gets slightly larger letters inside the same boundary;
		// validate its outside connections with the same clearance reserve.
		if (best) return best;
	}
}

/** A layout can pass nominal spacing while missing its clearance reserve.
 * Curved approaches are useful here too, even though conversion did not throw.
 * Keep these completed panels until every established layout has failed, then
 * widen only their coincident connections. Earlier successes stay unchanged. */
function retryPanelReserve(request: GeneratorRequest, candidates: Construction[], curveFitter: ReturnType<typeof createExactCurveFitter>): GeneratorResult | undefined {
	const seen = new Set<string>();
	let best: GeneratorResult | undefined;
	for (const construction of candidates) {
		const key = JSON.stringify(construction.geometry);
		if (seen.has(key)) continue;
		seen.add(key);
		for (const fraction of [.2, .4]) try {
			const geometry = curveSharedCuts(construction.geometry, undefined, fraction);
			if (!geometry) continue;
			const result = improveSharedConnections(finishConstruction(request, construction, 'letters', geometry, curveFitter)),
				design = result.design, margin = intersectionMarginPx(inferOverlapRect(design.fingers, design.gridSize),
					gridClearanceScale(design.gridSize.x, design.gridSize.y));
			if (findSearchIssues(design.fingers, margin * 1.1).size) continue;
			const tips = cutTipCounts(design);
			if (!best || fewerCutTips(tips, cutTipCounts(best.design))) best = result;
			if (!tips[1]) return best;
		} catch (error) {
			refusal(error);
		}
	}
	return best;
}

/** After the established layouts fail, move blocked attachments away from
 * clipped seams along the original outline. Keep the seam gates themselves
 * fixed and validate the complete joined sheets, including a spacing reserve. */
function retryGuardedPanels(request: GeneratorRequest, curveFitter: ReturnType<typeof createExactCurveFitter>): GeneratorResult | undefined {
	const frame = request.textFrame ?? 'woven', text = request.text ?? '', font = request.font;
	if (request.mode !== 'text' || !font || !text.trim() || frame === 'checkered') return;
	const lines = textLines(text),
		letters = Math.max(...lines.map(line => [...line].length)),
		shape = textPanel(frame);
	let best: GeneratorResult | undefined;
	for (const frameFill of shape ? [.88, .94] : [.88])
		for (const padding of [.16, .12]) for (const [columns, slices] of [[1, 2], [2, 1]]) {
			if (columns * letters + slices * lines.length + 1 > 20) continue;
			let construction: Construction;
			try {
				construction = textGridOf(request, {
					padding, frameFill, columns, slices, spread: true, filled: true, adaptivePanels: true,
					guardSeams: true, practical: true, compound: true, boundaryIslands: true,
					contourApproaches: true, guardedAttachments: true
				});
			} catch (error) {
				refusal(error);
				continue;
			}
			for (const fraction of [0, .2, .4]) try {
				const geometry = fraction ? curveSharedCuts(construction.geometry, undefined, fraction) : construction.geometry;
				if (!geometry) continue;
				const result = improveSharedConnections(finishConstruction(request, construction, 'letters', geometry, curveFitter)),
					design = result.design, margin = intersectionMarginPx(inferOverlapRect(design.fingers, design.gridSize),
						gridClearanceScale(design.gridSize.x, design.gridSize.y));
				if (findSearchIssues(design.fingers, margin * 1.1).size) continue;
				const tips = cutTipCounts(design);
				if (!best || fewerCutTips(tips, cutTipCounts(best.design))) best = result;
				if (!tips[1]) return best;
			} catch (error) {
				refusal(error);
			}
		}
	return best;
}

/** Overlapping serif ends need independent branches rather than tighter clips.
 * Other topology uses these bounded alternatives only as a final fallback. */
function retryBranchedText(request: GeneratorRequest, curveFitter: ReturnType<typeof createExactCurveFitter>): GeneratorResult | undefined {
	const frame = textPanel(request.textFrame ?? 'woven'), text = request.text ?? '', font = request.font;
	if (request.mode !== 'text' || !font || !text.trim() || /\s/.test(text) || !frame) return;
	let best: GeneratorResult | undefined;
	for (const splitFraction of [.55, .48, .62]) for (const practical of [false, true]) try {
		const construction = generateBranchedText(text, font, frame, splitFraction, practical);
		let candidate: GeneratorResult;
		try {
			candidate = finishConstruction(request, construction, 'letters', undefined, curveFitter);
		} catch (error) {
			refusal(error);
			const geometry = curveSharedCuts(construction.geometry);
			if (!geometry) continue;
			candidate = finishConstruction(request, construction, 'letters', geometry, curveFitter);
		}
		const result = improveSharedConnections(candidate), design = result.design,
			margin = intersectionMarginPx(inferOverlapRect(design.fingers, design.gridSize),
				gridClearanceScale(design.gridSize.x, design.gridSize.y));
		if (findSearchIssues(design.fingers, margin * 1.1).size) continue;
		const tips = cutTipCounts(design);
		if (!best || fewerCutTips(tips, cutTipCounts(best.design))) best = result;
		if (!tips[1]) return best;
	} catch (error) {
		refusal(error);
	}
	if (best || !hasOverlappingTextBranches(text, font)) return best;
	// A neighbouring V-shaped stroke needs aligned columns and higher row
	// junctions. Retain the separate serif branches, give the unchanged letters
	// more of the frame, and require room around the complete joined cuts.
	for (const mode of ['aligned', 'guarded', 'fitted'] as const) {
		const guardedJunctions = mode !== 'aligned',
			fittedFill = mode === 'fitted' ? fittedBranchedTextFill(text, font, frame) : undefined,
			fills = mode === 'fitted' ? fittedFill === undefined ? [] : [fittedFill] : [.9, .84];
		// A narrowing fork needs its last horizontal junction higher up. Its
		// vertical divider follows the common air gap instead of shaving a
		// serif, and extra attachments keep clear of the stitched boundaries.
		const profiles = guardedJunctions ? [[.2, .35], [.15, .3]] as const : [[.2, .4], [.25, .45]] as const;
		for (const frameFill of fills) for (const rows of profiles) {
			let construction: Construction;
			try {
				construction = generateBranchedText(text, font, frame, .55, true, rows, frameFill, guardedJunctions);
			} catch (error) {
				refusal(error);
				continue;
			}
			for (const fraction of [0, .2, .4]) try {
				const geometry = fraction ? curveSharedCuts(construction.geometry, undefined, fraction) : construction.geometry;
				if (!geometry) continue;
				const result = improveSharedConnections(finishConstruction(request, construction, 'letters', geometry, curveFitter)),
					design = result.design, margin = intersectionMarginPx(inferOverlapRect(design.fingers, design.gridSize),
						gridClearanceScale(design.gridSize.x, design.gridSize.y));
				if (findSearchIssues(design.fingers, margin * 1.1).size) continue;
				const tips = cutTipCounts(design);
				if (!best || fewerCutTips(tips, cutTipCounts(best.design))) best = result;
				if (!tips[1]) return best;
			} catch (error) {
				refusal(error);
			}
		}
		if (best) return best;
	}
	return best;
}

/** Separate islands need room around their shared gate, not just the shortest
 * distance between their outlines. Preserve existing designs and try wider
 * contacts only after their established constructions have failed. */
function retryWideComponentContacts(request: GeneratorRequest, curveFitter: ReturnType<typeof createExactCurveFitter>): GeneratorResult | undefined {
	if (!inOneField(request)) return;
	const rings = normalizeContours(request.contours ?? []), count = forest(rings).length;
	if (count < 2 || count > 8) return;
	const size = request.frameSize ?? 70, scale = request.scale ?? .7,
		sunburst = request.style === 'sunburst', open = openFrame(request),
		frame = open ?? (sunburst ? 'circle' : (request.frame ?? 'circle')),
		style = request.style === 'fitted' || request.style === 'wedges' || request.style === 'silhouette' ? 'check'
			: request.style === 'sunburst' ? 'rays' : (request.style ?? 'rays');
	let best: GeneratorResult | undefined;
	for (const columns of [4, 3, 2] as const) for (const route of [fourPortMotif, balancedFourPortMotif]) try {
		const inner = generateComponentFigure(rings, frame, sunburst ? size * (request.crown ?? .8) : size,
			scale, { style, route, columns, extraStrips: sunburst ? 2 : 0, wideContacts: true });
		const construction = sunburst ? sunburstBorder(inner, size, request.crown) : inner;
		const result = improveSharedConnections(finishConstruction(request, construction,
			open ? 'silhouette' : 'nested', undefined, curveFitter));
		const margin = intersectionMarginPx(inferOverlapRect(result.design.fingers, result.design.gridSize),
			gridClearanceScale(result.design.gridSize.x, result.design.gridSize.y));
		if (findSearchIssues(result.design.fingers, margin * 1.1).size) continue;
		const tips = cutTipCounts(result.design);
		if (!best || fewerCutTips(tips, cutTipCounts(best.design))) best = result;
		if (!tips[0] && !tips[1]) return best;
	} catch (error) {
		refusal(error);
	}
	return best;
}

/** A disconnected part need not use its nearest gate. Another attachment can
 * keep its approach clear of the main silhouette, retaining the same frame. */
function retryFigureIslandPorts(request: GeneratorRequest, curveFitter: ReturnType<typeof createExactCurveFitter>): GeneratorResult | undefined {
	if (!inOneField(request)) return;
	const rings = normalizeContours(request.contours ?? []);
	if (forest(rings).length < 2) return;
	const size = request.frameSize ?? 70, scale = request.scale ?? .7,
		style = request.style ?? 'rays', sunburst = style === 'sunburst';
	let best: GeneratorResult | undefined;
	// A motif that is its own mirror image tries its symmetric gates first.
	const symmetric = mirrorSymmetric(rings);
	for (const balanced of symmetric ? [true, false] : [false])
	for (const islandRank of [1, 2, 3]) for (const practical of [false, true]) try {
		if (!balanced && symmetric && best) return best;
		const route: typeof fourPortMotif = (...args) => {
			args[7] = { ...args[7], islandRank, practical };
			return fourPortMotif(...args);
		};
		const inner = style === 'fitted' || style === 'wedges' || style === 'silhouette'
			? generateFittedFigure(rings, size, scale, { route, open: openFrame(request), symmetric: balanced })
			: generateFourPortFigure(rings, sunburst ? 'circle' : request.frame,
				sunburst ? size * (request.crown ?? .8) : size, scale, sunburst ? 'rays' : style, route, sunburst ? 2 : 0);
		const construction = sunburst ? sunburstBorder(inner, size, request.crown) : inner;
		const result = improveSharedConnections(finishConstruction(request, construction,
			style === 'fitted' || style === 'wedges' || style === 'silhouette' ? 'silhouette' : 'nested', undefined, curveFitter));
		const rect = inferOverlapRect(result.design.fingers, result.design.gridSize),
			margin = intersectionMarginPx(rect, gridClearanceScale(result.design.gridSize.x, result.design.gridSize.y));
		if (findSearchIssues(result.design.fingers, margin * 1.1).size) continue;
		const tips = cutTipCounts(result.design);
		if (!best || fewerCutTips(tips, cutTipCounts(best.design))) best = result;
		if (!tips[0] && !tips[1]) return best;
	} catch (error) {
		refusal(error);
	}
	return best;
}

/** A fixed diagonal can land on a narrow shoulder or give two components the
 * same attachment. Try nearby support directions on the unchanged silhouette;
 * keep the valid construction with the fewest sharp paper tips. */
function retryFittedSupports(request: GeneratorRequest, curveFitter: ReturnType<typeof createExactCurveFitter>): GeneratorResult | undefined {
	const open = openFrame(request);
	if (!open) return;
	const rings = normalizeContours(request.contours ?? []), seen = new Set<string>();
	let best: GeneratorResult | undefined;
	// A motif that is its own mirror image turns the gates beside its middle
	// alike first, with tied tips sharing their gates (see `SYMMETRIC_GATES`).
	if (mirrorSymmetric(rings)) for (const { ties = true, angles, axisGap, onMiddle } of SYMMETRIC_GATES) try {
		const construction = generateFittedFigure(rings, request.frameSize, request.scale, { angleOffsets: angles, open, symmetric: ties, axisGap, onMiddle });
		const key = JSON.stringify(construction.geometry);
		if (seen.has(key)) continue;
		seen.add(key);
		const result = improveSharedConnections(finishConstruction(request, construction, 'silhouette', undefined, curveFitter));
		if (!best || fewerCutTips(cutTipCounts(result.design), cutTipCounts(best.design))) best = result;
		if (!cutTipCounts(best.design)[0]) return best;
	} catch (error) {
		refusal(error);
	}
	if (best) return best;
	for (const offset of [.15, -.15, .3, -.3])
	for (const signs of [[1, 1, 1, 1], [1, -1, 1, -1], [1, -1, -1, 1], [1, 1, -1, -1]]) try {
		const angles = signs.map(sign => sign * offset) as [number, number, number, number];
		const construction = generateFittedFigure(rings, request.frameSize, request.scale, { angleOffsets: angles, open, symmetric: false });
		// Several directions may select the same vertices and complete cuts.
		const key = JSON.stringify(construction.geometry);
		if (seen.has(key)) continue;
		seen.add(key);
		const result = improveSharedConnections(finishConstruction(request, construction, 'silhouette', undefined, curveFitter));
		const tips = cutTipCounts(result.design);
		if (!best || fewerCutTips(tips, cutTipCounts(best.design))) best = result;
		if (tips[0] === 0 && tips[1] === 0) return best;
	} catch (error) {
		refusal(error);
	}
	if (best) return best;
	// Divide a deeply concave silhouette into two rows. Adjust only its outer
	// contacts: both neighbours still agree on the original internal seam. A
	// motif that is its own mirror image turns them alike first.
	const symmetric = mirrorSymmetric(rings);
	for (const offsets of [...symmetric ? [.15, -.15].map(turn => [0, turn, 0, -turn]) : [],
		...[.15, -.15].map(turn => [turn, turn, turn, turn])] as [number, number, number, number][]) try {
		if (symmetric && best && offsets[0] === offsets[1]) break;
		const construction = generatePanelFigure(rings, open, request.frameSize ?? 70,
			request.scale ?? .7, { columns: 1, style: 'check', rows: 2, angleOffsets: offsets });
		const result = improveSharedConnections(finishConstruction(request, construction, 'silhouette', undefined, curveFitter));
		if (!best || fewerCutTips(cutTipCounts(result.design), cutTipCounts(best.design))) best = result;
	} catch (error) {
		refusal(error);
	}
	return best;
}

/** Keep islands in parallel lanes when a rectangular cell grid cannot connect
 * them cleanly. A clearance reserve keeps long shared approaches away from the
 * neighbouring paper after curve fitting and rounding. */
function retryComponentLanes(request: GeneratorRequest, curveFitter: ReturnType<typeof createExactCurveFitter>,
	rejected: { construction: Construction; recipe: GeneratorResult['recipe'] }[] = []): GeneratorResult | undefined {
	if (!inOneField(request)) return;
	const rings = normalizeContours(request.contours ?? []), size = request.frameSize ?? 70,
		sunburst = request.style === 'sunburst', open = openFrame(request),
		frame = open ?? (sunburst ? 'circle' : (request.frame ?? 'circle')),
		style = request.style === 'rays' || request.style === 'check' ? request.style
			: sunburst ? 'rays' : 'check';
	let best: GeneratorResult | undefined;
	// Lanes without a centre panel always end above and below the motif.
	// A completed construction that fails its checks stays a hard-to-cut candidate.
	const recipe = open ? 'silhouette' : 'nested';
	// Passing lanes an open frame cannot cut are left out (see `generateComponentLanes`).
	for (const [aligned, drop] of open ? passingLanes.on ? [[true, false], [true, true]] : [[true, false]] : [[false, false], [true, false]]) {
		let passes = false;
		try {
			const inner = generateComponentLanes(rings, frame, sunburst ? size * (request.crown ?? .8) : size,
				request.scale, style, aligned, sunburst ? 2 : 0, passingLanes.on, drop);
			passes = inner.passes;
			// Passing lanes that pass nothing were made already, but in a sunburst.
			if (passingLanes.on && !passes && !sunburst) continue;
			const construction = sunburst ? sunburstBorder(inner, size, request.crown) : inner;
			rejected.push({ construction, recipe });
			const result = improveSharedConnections(finishConstruction(request, construction, recipe, undefined, curveFitter));
			const rect = inferOverlapRect(result.design.fingers, result.design.gridSize),
				margin = intersectionMarginPx(rect, gridClearanceScale(result.design.gridSize.x, result.design.gridSize.y));
			if (findSearchIssues(result.design.fingers, margin * 1.1).size) continue;
			const tips = cutTipCounts(result.design);
			if (!best || fewerCutTips(tips, cutTipCounts(best.design))) best = result;
			if (tips[0] === 0 && tips[1] === 0) return best;
		} catch (error) {
			refusal(error);
			// A lane run through the motif crosses its outline, or one round a
			// sunburst's corner its border (see `withPassingLanes`).
			if ((passes || sunburst) && !passingLanes.on && error.message === CUTS_CROSS) passingLanesFailed++;
		}
	}
	return best;
}

/** A divided serif can pass spacing checks but still leave sharp paper tips.
 * Try one alternate attachment fan, preserving the visible text and frame.
 * Keep it only when it removes tips, adds no strips and retains the reserve. */
function improveTextPanelTips(request: GeneratorRequest, original: GeneratorResult,
	curveFitter: ReturnType<typeof createExactCurveFitter>): GeneratorResult {
	const frame = request.textFrame ?? 'woven', text = request.text ?? '', font = request.font;
	if (request.mode !== 'text' || !font || !cutTipCounts(original.design)[1] ||
		frame === 'checkered') return original;
	const lines = textLines(text);
	const strips = 2 * Math.max(...lines.map(line => [...line].length)) + 3 * lines.length + 1;
	if (strips > Math.min(20, original.design.gridSize.x, original.design.gridSize.y)) return original;
	try {
		const construction = textGridOf(request, {
			columns: 2, slices: 3, spread: true, filled: true, inkPanels: true,
			guardSeams: true, practical: true, compound: true, balanced: true,
			boundaryIslands: true, contourApproaches: true
		});
		const result = improveSharedConnections(finishConstruction(request, construction, 'letters', undefined, curveFitter)),
			design = result.design;
		if (design.gridSize.x > original.design.gridSize.x || design.gridSize.y > original.design.gridSize.y ||
			!fewerCutTips(cutTipCounts(design), cutTipCounts(original.design))) return original;
		const margin = intersectionMarginPx(inferOverlapRect(design.fingers, design.gridSize),
			gridClearanceScale(design.gridSize.x, design.gridSize.y));
		if (findSearchIssues(design.fingers, margin * 1.1).size) return original;
		// An earlier recipe may have used different letter spacing or frame
		// projections. Optimising its cuts must also retain its composition.
		const before = rasterizeDesign(original.design, 240).data, after = rasterizeDesign(design, 240).data;
		if (after.reduce((sum, pixel, i) => sum + Number(pixel !== before[i]), 0) / after.length <= .002)
			return result;
	} catch (error) {
		refusal(error);
	}
	return original;
}

/** Keep successful layouts and their latency unchanged. These bounded panel
 * alternatives run only after the established straight and curved routes fail. */
function retryPanelLayouts(request: GeneratorRequest, curveFitter?: ReturnType<typeof createExactCurveFitter>): GeneratorResult | undefined {
	const recipes: Array<() => Construction> = [];
	let recipe: GeneratorResult['recipe'] = 'letters';
	if (request.mode === 'text') {
		const frame = request.textFrame ?? 'woven', text = request.text ?? '', font = request.font;
		if (!font || !text.trim() || frame === 'checkered') return;
		const lines = textLines(text);
		if (2 * Math.max(...lines.map(line => [...line].length)) + 3 * lines.length + 1 > 20) return;
		for (const adaptivePanels of [false, true]) recipes.push(() =>
			textGridOf(request, {
				columns: 2, slices: 3, filled: true, spread: true,
				practical: true, compound: true, guardSeams: true, adaptivePanels
			}));
	} else {
		const rings = normalizeContours(request.contours ?? []), size = request.frameSize ?? 70, scale = request.scale ?? .7;
		if (request.style === 'layers') {
			recipe = 'nested';
			recipes.push(() => generateLayeredFigure(rings, size, scale,
				{ columns: 2, rows: 1, filled: true, adaptive: true }));
		} else if (!inOneField(request)) return;
		else if (request.style === 'fitted' || request.style === 'wedges' || request.style === 'silhouette') {
			recipe = 'silhouette';
			recipes.push(() => generatePanelFigure(rings, openFrame(request), size, scale,
				{ columns: 2, style: 'check', rows: 1, attachments: 'ray', adaptive: true }));
		} else {
			const sunburst = request.style === 'sunburst', shape = sunburst ? 'circle' : (request.frame ?? 'circle'),
				style = request.style === 'sunburst' ? 'rays' : (request.style ?? 'rays');
			recipe = rings.length === 1 ? 'silhouette' : 'nested';
			recipes.push(() => {
				const result = generatePanelFigure(rings, shape, sunburst ? size * (request.crown ?? .8) : size,
					scale, { columns: 1, style, rows: 2, spread: true, attachments: 'ray' });
				return sunburst ? sunburstBorder(result, size, request.crown) : result;
			});
		}
	}
	for (const construct of recipes) {
		let result: Construction | undefined;
		try {
			result = construct();
			return finishConstruction(request, result, recipe, undefined, curveFitter);
		} catch (error) {
			refusal(error);
		}
		if (!result) continue;
		const geometry = curveSharedCuts(result.geometry);
		if (!geometry) continue;
		const curved = unlessRefused(() => finishConstruction(request, result, recipe, geometry, curveFitter));
		if (curved) return curved;
	}
}

/** What the frames' recipes share for one request: how a construction is
 * finished into a heart (a refused one kept for `onRejected`, unless `keep`
 * is off), and how much of the search the caller asked for. */
type RecipeContext = {
	finish: (construction: Construction, recipe: GeneratorResult['recipe'], options?: { keep?: boolean; tier?: Tier }) => GeneratorResult;
	onRejected: (construction: Construction, recipe: GeneratorResult['recipe']) => void;
	curveFitter: ReturnType<typeof createExactCurveFitter>;
	variants: number;
	allRecipes: boolean;
};
function generateUsingRecipes(request: GeneratorRequest,
	onRejected: (construction: Construction, recipe: GeneratorResult['recipe']) => void,
	curveFitter: ReturnType<typeof createExactCurveFitter>, variants = Infinity, allRecipes = true): GeneratorResult {
	if (request.mode === 'figure') {
		const contours = normalizeContours(request.contours ?? []);
		if (!contours.length) throw new ConstructionError('empty', 'No contour');
		request = { ...request, contours };
	}
	const finish = (construction: Construction, recipe: GeneratorResult['recipe'], { keep = true, tier }: { keep?: boolean; tier?: Tier } = {}) => {
		try { return builtBy(finishConstruction(request, construction, recipe, undefined, curveFitter), tier); }
		catch (error) {
			refusal(error);
			if (keep && tier) tiersOf.set(construction, tier);
			if (keep) onRejected(construction, recipe);
			throw error;
		}
	};
	const context: RecipeContext = { finish, onRejected, curveFitter, variants, allRecipes };
	if (request.mode === 'text') return textRecipes(request, context);
	if (request.style === 'layers') return layerRecipes(request, context);
	if (request.style === 'board') return boardRecipes(request, context);
	if (request.style === 'corners') return cornerRecipes(request, context);
	const open = openFrame(request);
	return open ? openRecipes(request, open, context) : cellRecipes(request, context);
}
/** A text, in the frame its request names. */
function textRecipes(request: GeneratorRequest, { finish, variants, allRecipes }: RecipeContext): GeneratorResult {
	if (!request.font) throw new ConstructionError('empty', 'No font');
	const frame = request.textFrame ?? 'woven';
	if (frame === 'checkered') {
		const text = request.text ?? '', font = request.font;
		// The first junctions usually work. When their letters leave narrow
		// paper, the next choices attach the letters at other square corners.
		// Layouts on a smaller board, through neighbouring junctions, come
		// before the next board's layouts, which follow as the fallback.
		const layouts = checkeredLayouts(text);
		const checkered = (variant: number, fill: number, cache: ReturnType<typeof checkeredGridCache>,
			mixed: ReturnType<typeof mixedCheckeredGridCache>, finish: (construction: Construction, recipe: GeneratorResult['recipe']) => GeneratorResult,
			corners: [number, number]): GeneratorResult => {
			// Of the working cuts, the one that cuts best (`cutsBetter`).
			let best: GeneratorResult | undefined;
			let bestInset = .35;
			let rawTips: [number, number] | undefined;
			let crowded = false;
			let last: unknown;
			// Keep the established layout (including the detached-accent fallback),
			// then try slightly wider connections only when they improve its cuts.
			const small = [...text.normalize('NFC').replace(/\s/g, '')].length <= 2;
			for (const inset of small ? [.35, .25, .4, .46] : [.35, .4, .46]) {
				if (inset === .25 && best) continue;
				// This is a quality improvement for working cuts. Unsupported
				// topology should still return promptly instead of trying it twice.
				if (inset >= .4 && !best) break;
				try {
					const construction = generateCheckeredGrid(text, font, fill, inset, { cache, variant, corners, onCrowded: () => { crowded = true; } });
					const tips = cutTipCounts(construction.geometry);
					// Reject worse candidates before the more expensive curve fitting,
					// unless the best so far tears: wider connections can leave the
					// letters' bridges too narrow, and narrower ones fix that.
					if (rawTips && best && !paperTears(exported(best).design) && !fewerCutTips(tips, rawTips)) continue;
					const candidate = finish(construction, 'letters');
					if (!best || cutsBetter(candidate, best)) {
						best = candidate;
						bestInset = inset;
						rawTips = tips;
					}
					if (best && !paperTears(exported(best).design) && !cutTipCounts(best.design)[1]) break;
				} catch (error) {
					refusal(error);
					if (error instanceof ConstructionError && ['empty', 'character'].includes(error.code)) throw error;
					last = error;
				}
			}
			if (best) {
				if (rawTips?.[1] && cutTipCounts(best.design)[1]) try {
					const construction = generateCheckeredGrid(text, font, fill, bestInset, { cache, variant, corners, optimize: true });
					// Skip fitting unchanged or worse combinations. A local improvement
					// still has to pass every full-sheet check and cut better.
					if (fewerCutTips(cutTipCounts(construction.geometry), rawTips)) {
						const candidate = finish(construction, 'letters');
						if (cutsBetter(candidate, best)) best = candidate;
					}
				} catch (error) {
					refusal(error);
				}
				let bestTips = cutTipCounts(exported(best).design);
				// A further chord can split the narrow notch of a solid letter such
				// as N. Reuse cached cells, then try one wider pair of grid contacts.
				// The original remains available if the joined cuts lose clearance.
				if (bestTips[1]) for (const inset of [bestInset, .2]) {
					try {
						const construction = generateCheckeredGrid(text, font, fill, inset,
							{ cache, variant, corners, optimize: true, relieve: true });
						const candidate = finish(construction, 'letters');
						const rounded = exported(candidate).design, tips = cutTipCounts(rounded);
						if (cutsBetter(candidate, best)) {
							const rect = inferOverlapRect(rounded.fingers, rounded.gridSize);
							const margin = intersectionMarginPx(rect, gridClearanceScale(rounded.gridSize.x, rounded.gridSize.y));
							// A smaller tip count alone can hide a new thin neck. Leave a
							// clearance reserve for the additional cuts on both sheets.
							if (!findSearchIssues(rounded.fingers, margin * 1.1).size) { best = candidate; bestTips = tips; }
						}
						if (!bestTips[1]) break;
					} catch (error) {
						refusal(error);
					}
				}
				return best;
			}
			if (crowded) for (const inset of small ? [.35, .25] : [.35]) {
				try {
					return finish(generateCheckeredGrid(text, font, fill, inset, { cache, variant, corners, balanced: true }), 'letters');
				} catch (error) {
					refusal(error);
					last = error;
				}
			}
			for (const inset of small ? [.35, .25] : [.35]) {
				let repaired = false;
				try {
					const construction = generateCheckeredGrid(text, font, fill, inset, {
						cache, variant, corners, repair: true, onRepair: () => { repaired = true; }
					});
					// All local cells can be clear while their joined paths fail.
					// An unchanged construction does not need another global fit.
					if (repaired) return finish(construction, 'letters');
				} catch (error) {
					refusal(error);
					last = error;
				}
			}
			// Keep the existing successful cuts: a four-port layout can be more
			// intricate. Add connections only after the two-port repairs fail.
			// Individual stroke ends can separate several legs that a single
			// support point leaves on the same paper. Reuse clear earlier cells.
			for (const strokeTips of [false, true]) for (const balanced of [false, true]) {
				try {
					return finish(generateMixedCheckeredGrid(text, font, { cache: mixed, previous: cache, variant, balanced, strokeTips, fill, corners }), 'letters');
				} catch (error) {
					refusal(error);
					last = error;
				}
			}
			throw last;
		};
		// Every letter has the size of the text's widest. When no layout weaves
		// cleanly, the first may have all of them a little larger, as on the
		// regular board, before a hard-to-cut heart: narrow letters then keep
		// wider details. Only the standard size leaves its rejected cuts to
		// that fallback. A result with narrow paper tips is compared with the
		// first layout 5% larger, which can route a letter that shrank to
		// match a wider one without them (Nunito ANNA's N).
		const caches = new Map<number, [ReturnType<typeof checkeredGridCache>, ReturnType<typeof mixedCheckeredGridCache>]>();
		// Small motifs on the board have the visitor's size, which these larger
		// retries and comparisons would override, at the cost of every pattern
		// they try; typed letters have none.
		const standard = .82 * (request.letterScale ?? 1), sized = request.letterScale !== undefined;
		const attempt = (variant: number, fill: number, corners: [number, number]) => {
			if (!caches.has(fill)) caches.set(fill, [checkeredGridCache(), mixedCheckeredGridCache()]);
			const [cache, mixed] = caches.get(fill)!;
			return checkered(variant, fill, cache, mixed, fill === standard ? finish
				: (construction, recipe) => finish(construction, recipe, { keep: false }), corners);
		};
		// The first layout and size that weaves, with CORNER_INSETS or, with
		// `board`, corner cuts as large as paper printed at the download's width
		// asks for (`printCornerInsets`) on layouts of that board only.
		const search = (board?: number): GeneratorResult => {
			const corners = board ? printCornerInsets(board) : CORNER_INSETS;
			let last: unknown = new ConstructionError('clearance', 'No layout on this board');
			for (const fill of sized ? [standard] : [standard, standard * 1.05, standard * 1.1])
				for (let variant = 0; variant < Math.min(fill === standard ? variants : 1, layouts.length); variant++) {
					if (board && layouts[variant].matrix.length !== board) continue;
					try {
						// Compared as exported, after their shared connections are improved.
						const result = exported(attempt(variant, fill, corners));
						if (!sized && cutTipCounts(result.design)[1]) try {
							const larger = exported(attempt(0, standard * 1.05, corners));
							if (cutsBetter(larger, result)) return larger;
						} catch (error) {
							refusal(error);
						}
						return result;
					} catch (error) {
						refusal(error);
						if (error instanceof ConstructionError && ['empty', 'character'].includes(error.code)) throw error;
						last = error;
					}
				}
			throw last;
		};
		// Where that heart's paper tears at print size, larger corner cuts on
		// its board, in any of its layouts and sizes, and the better of the two
		// (`cutsBetter`): never another board, and never worse.
		// A text that is its own mirror image across the heart's middle (the
		// small copies of a motif that is) is also made mirrored, its layouts'
		// junctions and cells their own mirror images (see `checkeredLayouts`):
		// one template for both lobes, kept where its paper tears no more, as
		// the page ranks hearts (`betterCuts`: pieces hanging by too little paper
		// and needles first, the needles its symmetry cuts on the middle only
		// sharp tips, see `cutMeasures`: a star there has its top tip cut down
		// its middle). Of its layouts and connections, the one that tears
		// least and then cuts best, ending at one that holds with no tip, or at
		// a layout that builds none (of 283 such searches, on 2–8 strips, no
		// later layout built one that was kept). As above, its larger corner cuts
		// only where its paper tears without them: its letters on the middle
		// crowd the junctions beside them. Three hearts across the middle of
		// three strips: two templates → one.
		const mirrored = (made: GeneratorResult): GeneratorResult => {
			const design = exported(made).design, board = design.gridSize.x;
			if (!request.mirrorCells || lobesDrawnAlike(design.fingers, design.gridSize)) return made;
			const cache = caches.get(standard)?.[0] ?? checkeredGridCache();
			const clean = (result: GeneratorResult) => !paperTears(result.design) && !cutTipCounts(result.design).some(Boolean);
			const torn = (design: HeartDesign) => paperTears(design) + cutTipCounts(design)[0] - middleNeedles(design).length;
			const better = (a: GeneratorResult, b: GeneratorResult) => torn(a.design) !== torn(b.design) ? torn(a.design) < torn(b.design) : cutsBetter(a, b);
			let best: GeneratorResult | undefined, bestAt: { variant: number; inset: number; corners: [number, number] } | undefined;
			const tryCorners = (corners: [number, number]) => {
				for (const [variant, layout] of checkeredLayouts(text, true).entries()) {
					if (layout.matrix.length !== board) continue;
					let built = false, close = false;
					for (const inset of [.35, .25, .4]) {
						// Narrower contacts than those whose cuts come too close come closer still.
						if (inset === .25 && close) continue;
						try {
							const candidate = exported(finish(generateCheckeredGrid(text, font, standard, inset, { variant, mirror: true, corners, cache }), 'letters', { keep: false }));
							if (!lobesDrawnAlike(candidate.design.fingers, candidate.design.gridSize)) continue;
							built = true;
							if (!best || better(candidate, best)) { best = candidate; bestAt = { variant, inset, corners }; }
							if (clean(best)) return;
						} catch (error) {
							refusal(error);
							close ||= error instanceof CutGeometryError;
						}
					}
					// The next layouts rarely build what one has not.
					if (!built) return;
				}
			};
			tryCorners(CORNER_INSETS);
			const print = printCornerInsets(board);
			if (best && paperTears(best.design) && print[0] !== CORNER_INSETS[0]) tryCorners(print);
			// Its sharp tips, as the plain search's: each cell's connections the
			// fewest tips of those built, then those tips relieved.
			if (best && bestAt && cutTipCounts(best.design)[1]) for (const relieve of [false, true]) try {
				const candidate = exported(finish(generateCheckeredGrid(text, font, standard, bestAt.inset, { ...bestAt, mirror: true, cache, optimize: true, relieve }), 'letters', { keep: false }));
				if (!lobesDrawnAlike(candidate.design.fingers, candidate.design.gridSize) || !better(candidate, best)) continue;
				const rect = inferOverlapRect(candidate.design.fingers, candidate.design.gridSize);
				const margin = intersectionMarginPx(rect, gridClearanceScale(candidate.design.gridSize.x, candidate.design.gridSize.y));
				if (!findSearchIssues(candidate.design.fingers, margin * 1.1).size) best = candidate;
			} catch (error) {
				refusal(error);
			}
			return best && torn(best.design) <= torn(design) ? best : made;
		};
		const plain = search();
		const board = plain.design.gridSize.x;
		if (!paperTears(plain.design) || printCornerInsets(board)[0] === CORNER_INSETS[0]) return mirrored(plain);
		try {
			const print = search(board);
			return mirrored(cutsBetter(print, plain) ? print : plain);
		} catch (error) {
			refusal(error);
			return mirrored(plain);
		}
	}
	const text = request.text ?? '';
	const font = request.font;
	const shape = textPanel(frame);
	const size = request.letterScale ?? 1;
	const recipes: Array<() => ReturnType<typeof generateTextGrid> | ReturnType<typeof generateCheckedText> | undefined> = text.includes('\n') ? [] : [
		() => generateCheckedText(text, font, textRoom(request), shape, request.fittedCells, size)
	];
	recipes.push(() => generateTextGrid(text, font, textRoom(request), shape, { fittedCells: request.fittedCells, letterScale: size }));
	// On the regular board the cells cannot grow, but a letter can be a
	// little larger inside its cell; its connections then meet it elsewhere.
	// A figure keeps the size the visitor asked for (see `frameAlternatives`).
	const regularGrid = !request.fittedCells && (frame === 'woven' || frame === 'air');
	// How a recipe shows the letters, where it differs from as asked.
	const looks = new Map<(typeof recipes)[number], string>();
	if (regularGrid && request.letterScale === undefined) for (const letterScale of [1.05 * size, 1.1 * size]) {
		recipes.push(text.includes('\n')
			? () => generateTextGrid(text, font, textRoom(request), shape, { letterScale })
			: () => generateCheckedText(text, font, textRoom(request), shape, false, letterScale));
		looks.set(recipes.at(-1)!, `larger ${letterScale}`);
	}
	// Give difficult counters/shoulders more room, and spread the projections
	// around the frame. The requested font, frame and text are retained.
	// Text with that much room already has it, and no decorative frame. On
	// the regular board more room makes a letter smaller in its cell, so a
	// figure there keeps the size asked for instead.
	if (roomOf(textRoom(request)) < .5 && !(regularGrid && request.letterScale !== undefined)) {
		recipes.push(() => generateTextGrid(text, font, false, shape, { fittedCells: request.fittedCells, letterScale: request.letterScale,
			padding: .5,
			spread: true
		}));
		looks.set(recipes.at(-1)!, 'padded');
	}
	// A quick attempt keeps every cell square and skips the slow attachment
	// searches: panels that split letters unevenly, moved gates and bent
	// spokes follow, for fitted cells, when it fails. Square cells on the
	// regular checkerboard never take them: they would make uneven squares.
	const fittedOnly = new Set<(typeof recipes)[number]>();
	for (const [columns, slices] of [[2, 1], [1, 2], [2, 2], [1, 3]]) {
		const recipe = () => textGridOf(request, { columns, slices, spread: true });
		recipes.push(recipe);
		if (columns !== slices) fittedOnly.add(recipe);
	}
	let usedCompound = false;
	let crowded = false;
	recipes.push(() => textGridOf(request, {
		spread: true, practical: true, compound: true, onCompound: () => { usedCompound = true; }, onCrowded: () => { crowded = true; }
	}));
	// A locally improved route can still conflict with a neighbouring cell.
	// Retain the established recipe, but only rerun it if a chord changed.
	recipes.push(() => usedCompound
		? textGridOf(request, { spread: true, practical: true, onCrowded: () => { crowded = true; } })
		: undefined);
	recipes.push(() => crowded ? textGridOf(request, {
		spread: true, practical: true, compound: true, balanced: true
	}) : undefined);
	let gateCrowded = false;
	const adaptGates = (balanced = false) => {
		let moved = false;
		const result = textGridOf(request, {
			spread: true, practical: true, compound: true, balanced, adaptGates: true,
			onGateChange: () => { moved = true; }, onCrowded: () => { gateCrowded = true; }
		});
		// The unchanged recipe has already failed its full-sheet check.
		return moved ? result : undefined;
	};
	const searches = [() => adaptGates(), () => gateCrowded ? adaptGates(true) : undefined];
	recipes.push(...searches);
	for (const search of searches) fittedOnly.add(search);
	for (const columns of [1, 2]) recipes.push(() => {
		if (!allRecipes || regularGrid) return undefined;
		let moved = false;
		const result = textGridOf(request, {
			columns, slices: 3, spread: true, filled: true, onSeamChange: () => { moved = true; }
		});
		// The one-column layout was already tried with centred contacts.
		return columns > 1 || moved ? result : undefined;
	});
	// A deeper grid divides the ink itself, retaining the ordinary margin
	// outside it. Count the resulting strips before attempting construction.
	const lines = textLines(text),
		letters = Math.max(...lines.map(line => [...line].length));
	if (2 * letters + 5 * lines.length + 1 <= 20 && allRecipes && !regularGrid)
		recipes.push(() => textGridOf(request, {
			columns: 2, slices: 5, spread: true, filled: true, inkPanels: true
		}));
	// A serif can need a more square approach than a straight shared spoke.
	// Try bent connections only after the established constructions fail.
	for (const padding of roomOf(textRoom(request)) >= .5 ? [undefined] : [undefined, .5]) {
		let bentCrowded = false;
		for (const balanced of [false, true]) {
			const bent = () => !balanced || bentCrowded
				? textGridOf(request, {
					padding, spread: true, practical: true, compound: true, adaptGates: true,
					bentSpokes: true, balanced, onCrowded: () => { bentCrowded = true; }
				}) : undefined;
			recipes.push(bent);
			fittedOnly.add(bent);
			if (padding) looks.set(bent, 'padded');
		}
	}
	// A letter or motif of several pieces is reached every way the board
	// circle's are (see `withEveryWay`): a refused one tries again so, and
	// last with its islands reached round its pieces and up the channels
	// between them, as in the open frames (see `withChannelWays`: the
	// lasso's loop).
	const pieced = [...new Set(text.replace(/\s/g, ''))].some(char => forest(font.glyphs[char]?.contours ?? []).length > 1);
	const tiers = new Map<(typeof recipes)[number], Tier>();
	const tiered = (tier: Tier, recipe: (typeof recipes)[number]) => { recipes.push(recipe); tiers.set(recipe, tier); };
	if (everyWay.on && pieced) for (const around of [false, true])
		tiered({ around }, () => textGridOf(request, {
			spread: true, practical: true, compound: true, nested: true, bases: true, around }));
	if (channelWays.on && pieced)
		tiered({ around: true, legs: true, channeled: true }, () => withChannels(() => textGridOf(request, {
			spread: true, practical: true, compound: true, nested: true, bases: true, around: true, legs: true })));
	let last: unknown;
	// The recipes differ in how the letters' cuts spread over panels and
	// route to their gates, unseen: of a text's first few, the best paper.
	// A motif in the board frames' cells (sized by `letterScale`) compares
	// its first three: its several choices each make more.
	const tried = allRecipes && !regularGrid ? recipes : recipes.filter(recipe => !fittedOnly.has(recipe));
	// Only those that show the letters as the first to finish does.
	let look: string | undefined;
	const best = bestOfFirst((function* () {
		for (const construct of tried) {
			if (look !== undefined && (looks.get(construct) ?? '') !== look) continue;
			try {
				const result = construct();
				if (result) {
					const done = finish(result, 'letters', { tier: tiers.get(construct) });
					look ??= looks.get(construct) ?? '';
					yield done;
				}
			}
			catch (error) {
				refusal(error);
				if (error instanceof ConstructionError && ['empty', 'character'].includes(error.code)) throw error;
				last = error;
			}
		}
	})(), request.letterScale === undefined ? 4 : 3, true);
	if (best) return best;
	if (!everyWay.on && pieced) everyWayPassed++;
	throw last;
}
/** A figure in the circle with a double border. */
function layerRecipes(request: GeneratorRequest, { finish, curveFitter }: RecipeContext): GeneratorResult {
	const layouts = [undefined, ...[false, true].flatMap(filled =>
		[[1, 2], [2, 1], [2, 2], [3, 2]].map(([columns, rows]) => ({ columns, rows, filled })))];
	// The panels divide the motif unseen: of the first few, the best paper.
	const best = bestOfFirst((function* () {
		for (const panels of layouts) {
			try {
				yield finish(generateLayeredFigure(request.contours ?? [], request.frameSize, request.scale, panels), 'nested');
			} catch (error) {
				refusal(error);
			}
		}
	})());
	// Where its paper tears printed, the panels again with the motif's
	// connections a paper's width off; kept only where they hold better.
	if (best && paperTears(exported(best).design)) {
		const again = bestOfFirst((function* () {
			for (const panels of layouts) try {
				yield finish(generateLayeredFigure(request.contours ?? [], request.frameSize, request.scale, panels, paperRoute), 'nested', { keep: false });
			} catch (error) {
				refusal(error);
			}
		})());
		if (again && cutsBetter(again, best, { paperFirst: true })) return again;
	}
	if (best) return best;
	try {
		// A motif inside the medallion can have counters whose attachments
		// cannot alternate along a straight chain. Reconnect those counters
		// around either attachment while retaining the seven-strip layout.
		const construction = generateLayeredFigure(request.contours ?? [], request.frameSize,
			request.scale, undefined, nestedFourPortMotif);
		try {
			return finish(construction, 'nested');
		} catch (error) {
			refusal(error);
			// Preserve these connections with curved approaches before the
			// global retry replaces them with new straight segments.
			const geometry = curveSharedCuts(construction.geometry);
			if (!geometry) throw error;
			return finishConstruction(request, construction, 'nested', geometry, curveFitter);
		}
	} catch (error) {
		refusal(error);
		// A motif of several pieces, or with counters, the medallion's
		// counters then, may still be reached another way (see
		// `withEveryWay`): round the other counters (`bays`); where that
		// finishes none, with the cuts between a counter's own counters
		// round inside it too (see `withCounterWays`): the graph's four
		// nodes, by its arms and hub; and last up the channels between them
		// (see `withChannelWays`: the lasso's rope).
		const pieces = forest(request.contours ?? []), pieced = pieces.length > 1 || pieces.some(piece => piece.children.length);
		if (pieced && (everyWay.on || channelWays.on)) for (const way of channelWays.on ? [withChannels] : [undefined, withCounterWays]) try {
			const route = () => generateLayeredFigure(request.contours ?? [], request.frameSize, request.scale, undefined, (...args) => {
				args[7] = { ...args[7], practical: true, compound: true, nested: true, bays: true };
				return fourPortMotif(...args);
			});
			return finish(way ? way(route) : route(), 'nested', { tier: { channeled: way === withChannels, counterWays: way === withCounterWays } });
		} catch (everyError) {
			refusal(everyError);
		}
		if (pieced && !everyWay.on) everyWayPassed++;
		throw error;
	}
}
/** A figure in the circle on a board of equally large squares. */
function boardRecipes(request: GeneratorRequest, { finish, onRejected, curveFitter, variants, allRecipes }: RecipeContext): GeneratorResult {
	// The circle on a regular board of five strips, every square outside it
	// equally large, at the radii the board allows (`boardRanges`). Up to the
	// circle touching the outer ring of squares, the outer lines cross the
	// paper whole or follow the circle, and the undivided motif meets the
	// middle lines like a letter in the circle frame. Reaching into the outer
	// ring, like the gallery's santa, the circle meets every line, and the
	// motif, divided like a letter into four panels, meets the lines' ends in
	// pairs. The panels meet at its centre, or else at a point of background
	// near it, so their seams cross its paper but not each other. On finer
	// boards a larger circle reaches a third line a side, which follows it
	// (see `boardLegs`).
	const contours = normalizeContours(request.contours ?? []);
	const font: Font = { glyphs: { [MOTIF]: { advance: 1, contours } } };
	const xs = contours.flat().map(p => p[0]), ys = contours.flat().map(p => p[1]);
	const middle: Point = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
	const box = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
	const gap = request.gap ?? 3, compound = { practical: true, compound: true };
	// The size setting sizes the circle (see `boardRadius`); the motif fills
	// the circle up to the space asked for.
	// The board's strips, five unless the visitor chose (see `boardRanges`).
	const strips = request.board ?? 5, ranges = boardRanges(strips), panels = (range: readonly [number, number]) => boardPanels(range, strips);
	const [small, large, past] = ranges, { radius, range } = boardRadius(request.scale ?? .7, strips);
	// The motif sits on its box's centre, or over the corner squares, where
	// it cuts cleanly so in the largest circle, on its smallest enclosing
	// circle's, which lets it fill the circle further (see below).
	type Placement = { centre: Point; reach: number; enclosed?: boolean };
	const boxed: Placement = { centre: middle, reach: Math.max(...contours.flat().map(p => distance(p, middle))) / box };
	// The slower compound routing only where the panels meet at the centre.
	const background = backgroundJunctions(contours);
	let squared: Point[] | undefined;
	// Panels holding separate pieces of the motif (an animal's legs) join
	// them like a letter's dots and islands. These come after every other
	// division, so a motif that divides without them keeps its cuts.
	const islands = { ...compound, boundaryIslands: true, contourApproaches: true, guardedAttachments: true, filled: true, guardSeams: true };
	// A seam through a corner of the outline, or nearly (a star's tip
	// straight above its centre), cannot be built, or halves the tip into
	// slivers: at the size itself, after every other division, it is tried
	// a fiftieth of the motif beside the corner, either way. A last resort,
	// it decides nothing below (whether the motif is divided, where it
	// sits).
	const near = .02 * box, corners = contours.flat();
	const beside = (centre: Point, junction: Point): Point[] => ([0, 1] as const).flatMap(axis => {
		const at = centre[axis] + junction[axis], corner = corners.reduce((best, p) => Math.abs(p[axis] - at) < Math.abs(best - at) ? p[axis] : best, Infinity);
		if (Math.abs(corner - at) >= near) return [];
		return [-1, 1].map(side => corner + side * near - centre[axis])
			.filter(moved => corners.every(p => Math.abs(p[axis] - centre[axis] - moved) >= near / 2))
			.map((moved): Point => axis ? [junction[0], moved] : [moved, junction[1]]);
	});
	// Every way of reaching the motif's pieces, after every other way, as a
	// last resort (see `withEveryWay`): the gates' spokes meet each other
	// piece in turn (of three in a row, the middle one), islands in a
	// ring's hole are reached round either attachment, and a motif kept
	// whole has spokes go round the pieces in their way (a back card hiding
	// the front one from two gates). Made again when refused, last, the
	// islands are reached round the pieces and up the channels between
	// them, as in the open frames (see `withChannelWays`): a steam engine's
	// rod and wheel in the bay of its disc, open only up a slit.
	const pieces = forest(contours), rest = (layouts: object[]) => everyWay.on ? [layouts.map(layout => ({ ...compound, nested: true, bases: true, ...layout }))]
		: channelWays.on ? [layouts.map(layout => ({ ...compound, nested: true, bases: true, around: true, legs: true, ...layout }))] : [];
	const layouts = (range: readonly [number, number], { centre }: Placement, whole = false, atSize = false) => {
		if (whole || panels(range) === 1) return [[{}, compound], ...rest([{}, ...pieces.length > 1 ? [{ around: true }] : []])];
		const junctions = background.map((p): Point => [p[0] - centre[0], p[1] - centre[1]]);
		const moved = atSize ? [[0, 0] as Point, ...junctions].flatMap(junction => beside(centre, junction)) : [];
		return [[{ columns: 2, slices: 2 }, { ...compound, columns: 2, slices: 2 }, ...junctions.map(junction => ({ columns: 2, slices: 2, junction }))],
			[undefined, ...junctions].map(junction => ({ ...islands, columns: 2, slices: 2, ...junction && { junction } })),
			...moved.length ? [moved.map(junction => ({ columns: 2, slices: 2, junction }))] : [],
			// A seam through the motif's farthest point in a panel's direction
			// (a star's point on its axis) can meet that panel's gate there;
			// with the seams guarded, the gate keeps off it. Only at the size
			// itself, after the others, so no heart cut without them changes.
			...atSize ? [[undefined, ...junctions, ...moved].map(junction => ({ columns: 2, slices: 2, guardSeams: true, ...junction && { junction } }))] : [],
			// Then through the points of its background where the seams cross
			// its outline most nearly square (a dove's wing otherwise meets one
			// almost along it), with the seams guarded or not.
			...atSize ? [(squared ??= squareJunctions(contours)).map((p): Point => [p[0] - centre[0], p[1] - centre[1]])
				.flatMap(junction => [{ columns: 2, slices: 2, junction }, { columns: 2, slices: 2, guardSeams: true, junction }])] : [],
			...rest([undefined, ...junctions].map(junction => ({ columns: 2, slices: 2, ...junction && { junction } })))];
	};
	// A circle wider than the paper leaves the motif no more room than the paper.
	const fills = (radius: number, { reach }: Placement, factor = 1, space = gap, whole = false) =>
		((whole ? boardWholeFill : boardFill)(radius, strips) - Math.max(space, 1.5)) * factor / reach / box;
	// Only the invisible partition varies: where four panels meet, the
	// routing, and the padding of the motif's cell, which gives its
	// connections room: the usual, else little. (Gates the circle passes
	// inside of move in, see `generateTextGrid`.)
	// Where the circle covers the middle lines whole, only the outer ones
	// remain (see `boardRanges`).
	const sizes = (range: readonly [number, number], radius: number, placement = boxed, given?: number, whole = false, atSize = false) => {
		const scale = given ?? fills(radius, placement, 1, gap, whole);
		// A motif kept whole keeps every line (see `WHOLE_PATTERNS`).
		const lines = whole ? boardLines(strips) : boardRangeLines(range, strips), covered = lines.length < boardLines(strips).length;
		const completion = whole ? boardWholePattern(radius, strips) : boardRangePattern(range);
		return layouts(range, placement, whole, atSize).flatMap(list => [.22, .05].flatMap(padding =>
			list.map(layout => ({ radius, scale, layout: { padding, ...layout, ...placement.enclosed && { centre: placement.centre }, ...covered && { lines }, ...completion && { completion } } }))));
	};
	const build = ({ radius, scale, layout }: ReturnType<typeof sizes>[number]): Construction => {
		const grid = () => generateTextGrid(MOTIF, font, false, 'circle', { ...layout, board: strips, circle: 2 * radius, scale });
		const construction = 'legs' in layout ? withChannels(grid) : grid();
		audit(construction.edges);
		return layout.lines ? { ...construction, strips: 2 * layout.lines.length + 1 } : construction;
	};
	// Whether the motif can be built this way at all is decided once, at
	// sizes of the range's own: one that cannot be kept whole, or divided in
	// four at both, takes the other construction at its size nearest the
	// touching circle, whatever the slider. Its shape decides, not the
	// space asked for: more than the usual would leave it too small there.
	// Where the circle covers the middle lines, the motif is divided at its
	// size there, more than twice that in the touching ring on finer boards.
	const home = (range: readonly [number, number]) => panels(range) === 1 ? small
		: boardRangeLines(range, strips).length < boardLines(strips).length || boardRangePattern(range) ? range : large ?? small;
	const references = (range: readonly [number, number]) => {
		const [low, high] = home(range);
		return home(range) === small ? [Math.round((low + high) / 2)] : [.25, .75].map(t => Math.round(low + t * (high - low)));
	};
	const buildable = (range: readonly [number, number]) => references(range)
		.every(reference => sizes(home(range), reference, boxed, fills(reference, boxed, 1, Math.min(gap, 3))).some(attempt => {
			try {
				build(attempt);
				return true;
			} catch (error) {
				if (!(error instanceof ConstructionError)) throw error;
				return false;
			}
		}));
	// One that cannot be divided in four is kept whole in the touching ring
	// too, the outer lines following the circle while the other sheet's
	// middle lines cross them to the motif, out to the corner junctions,
	// and there past them; else it keeps the touching circle.
	const wholeBuildable = () => !!large && references(large).every(reference =>
		sizes(large, reference, boxed, fills(reference, boxed, 1, Math.min(gap, 3)), true).some(attempt => {
			try {
				build(attempt);
				return true;
			} catch (error) {
				if (!(error instanceof ConstructionError)) throw error;
				return false;
			}
		}));
	// Where the middle lines are left out, it is divided only if it is in
	// every range further out too, so it does not shrink back.
	const covered = boardRangeLines(range, strips).length < boardLines(strips).length || !!boardRangePattern(range);
	const keptWhole = !!request.keepWhole && !!large && range !== small && wholeBuildable();
	const divided = !keptWhole && (!large || (covered ? ranges.slice(ranges.indexOf(range)).reverse().every(buildable) : buildable(range)));
	const whole = keptWhole || (!divided && range !== small && wholeBuildable());
	const [mode, size] = divided ? [range, radius] : range === small ? [large, large[0] + .6]
		: whole ? [large, boardWholeRadius(radius, strips)] : [small, small[1]];
	// Over the corner squares, whether the motif sits on its enclosing
	// circle is decided once, in the largest circle, so it only grows with
	// the setting: there a deer's antler and hooves reach equally far, but a
	// star's five tips all come close to the circle's connections.
	// It moves there over the sizes from 85%, so it does not jump; on finer
	// boards the circle short of the next lines out decides.
	const enclosed: Placement = { ...boardPlacement(contours), enclosed: true };
	// Out past the paper's edges, where the middle lines are left out, the
	// largest circle there decides.
	const deciding = home(mode) === mode ? mode : past;
	const placement = ranges.indexOf(mode) > 1 && enclosedAlong(request.scale ?? .7) > 0 && sizes(deciding, deciding[1], enclosed).some(attempt => {
		try {
			finish(build(attempt), 'nested', { keep: false });
			return true;
		} catch (error) {
			refusal(error);
			return false;
		}
	}) ? { ...boardPlacement(contours, enclosedAlong(request.scale ?? .7)), enclosed: true } : boxed;
	// The size setting the other construction's circle stands for, and
	// whether the motif sits on its enclosing circle, for the picture.
	// A clean heart's shared cuts that meet the motif in a sharp tip of
	// paper bend to cross it instead, where that leaves fewer such tips and
	// every strip as wide (see `improveSharedConnections`).
	const kept = (cut: GeneratorResult): GeneratorResult => {
		const result = cut.hardToCut ? cut : improveSharedConnections(cut);
		return {
			...size === radius && (mode === range || whole) ? result : { ...result, scale: boardSetting(size, strips) },
			...placement.enclosed && { enclosed: true },
			...whole && { whole: true },
			...result.design.gridSize.x !== strips && { board: strips }
		};
	};
	// The circle and the motif keep the sizes the setting gives them, so
	// both only grow with it: cut cleanly if they can be, else as hard to
	// cut. Only where nothing at all can be finished at those sizes does the
	// motif shrink a little, and then the circle grow a little.
	const nearby = [size + 1.5, size + 3].map(other => Math.min(mode[1], other))
		.filter(other => other - size > .5 && boardLines(strips).every(line => Math.abs(other - line) > .1));
	// Of the first few working cuts, the one whose paper holds best, then
	// with the fewest tips (`cutsBetter`): the attempts differ only in the
	// invisible partition, so the picture stays. Tips first would leave the
	// star at 73% on five strips needing a print 170 mm wide rather than 140.
	let last: unknown;
	for (const attempts of [sizes(mode, size, placement, undefined, whole, true), [.85, .7].flatMap(factor => sizes(mode, size, placement, fills(size, placement, factor, gap, whole), whole, true)),
		nearby.flatMap(other => sizes(mode, other, placement, undefined, whole, true))]) {
		const rejected: Parameters<typeof hardToCutResult>[1] = [];
		let best: GeneratorResult | undefined, rawTips: [number, number] | undefined;
		// Where the best of them tears, those that worked again with the
		// motif's connections kept as far from it as paper holds printed;
		// where it still does, with the circle's legs meeting the motif a
		// third or two thirds of the way out from it rather than halfway.
		const worked: typeof attempts = [];
		const again = (pass: number) => pass === 1
			? worked.map(({ layout, ...attempt }) => ({ ...attempt, layout: { ...layout, margin: PAPER_NECK_MM / PRINT_WIDTH_MM * 100 } }))
			: worked.flatMap(({ layout, ...attempt }) => [.3, .7].map(gate => ({ ...attempt, layout: { ...layout, gate } })));
		// The gates move on five strips only: on finer boards, where most
		// tear printed whatever they do, that bought little for its time.
		for (const pass of strips === 5 ? [0, 1, 2] : [0, 1]) {
			if (pass && (!best || !paperTears(exported(best).design))) break;
			let working = 0;
			for (const attempt of pass ? again(pass) : attempts) try {
				const construction = build(attempt);
				// Worse tips before the curve fitting are skipped, unless the
				// best so far tears.
				const tips = cutTipCounts(construction.geometry);
				if (rawTips && best && !paperTears(exported(best).design) && !fewerCutTips(tips, rawTips)) continue;
				rejected.push({ construction, recipe: 'nested' });
				const candidate = finish(construction, 'nested');
				if (!pass) worked.push(attempt);
				if (!best || cutsBetter(candidate, best, { paperFirst: true })) [best, rawTips] = [candidate, tips];
				if (!paperTears(exported(best).design) && !cutTipCounts(exported(best).design)[1] || ++working === 4) break;
			} catch (error) {
				refusal(error);
				last = error;
			}
		}
		// Where it still has a needle, those that worked again with the cuts
		// that would meet the circle's gates at a slant stepping in to them
		// straight (see `boardLegs`); kept only where they cut better.
		const stepped = worked.map(({ layout, ...attempt }) => ({ ...attempt, layout: { ...layout, stepIn: true } }));
		if (best && cutTipCounts(exported(best).design)[0]) for (const attempt of stepped) try {
			const candidate = finish(build(attempt), 'nested');
			if (cutsBetter(candidate, best, { paperFirst: true })) best = candidate;
		} catch (error) {
			refusal(error);
		}
		if (best) return kept(best);
		const hard = hardToCutResult(request, rejected, curveFitter);
		// Shared cuts meeting the motif's outline in a narrow point can bend
		// to cross it instead (see `curveSharedCuts`), where only that keeps
		// the heart from being hard to cut: in the first few constructions
		// tried, where it nearly always does if it can.
		if (hard?.hardToCut) for (const { construction, recipe } of rejected.slice(0, 4)) {
			const geometry = curveSharedCuts(construction.geometry);
			if (!geometry) continue;
			const curved = unlessRefused(() => kept(finishConstruction(request, construction, recipe, geometry, curveFitter)));
			if (curved) return curved;
		}
		if (hard) return kept(hard);
	}
	// A motif of several pieces, or with islands in its holes, may still
	// be reached another way (see `withEveryWay`).
	if (!everyWay.on && (pieces.length > 1 || pieces.some(piece => piece.children.some(hole => hole.children.length)))) everyWayPassed++;
	// Over the corner squares, a motif that cannot be built at all at its
	// size keeps the largest circle short of them, at 85% on five strips, and
	// so on past each junction further out; with more space than usual, one
	// divided in four that fits nowhere in its circle keeps the touching
	// circle, as one that cannot be divided does.
	const smaller = (scale: number) => {
		const result = generateUsingRecipes({ ...request, scale }, onRejected, curveFitter, variants, allRecipes);
		return { ...result, scale: result.scale ?? scale };
	};
	try {
		const at = ranges.indexOf(mode);
		if (at > 1) return smaller(boardSteps(strips)[at - 2][1] / 100);
		// Not from the touching circle itself: that asked for the same heart again, without end (the santa hat
		// at 70% with 9% of air never came). It is left to the ways that follow, as any heart not built here.
		if (mode === large && range !== small && (gap > 3 || whole)) return smaller(.7);
	} catch (error) {
		if (!isRefusal(error) || strips === 5) throw error;
		last = error;
	}
	// A motif that cannot be built at all on the strips the visitor chose
	// (on three, one that must be divided) is shown on the frame's own five,
	// as the page then says.
	if (strips !== 5) return generateUsingRecipes({ ...request, board: undefined }, onRejected, curveFitter, variants, allRecipes);
	throw last;
}
/** A figure with checks in the heart's corners. */
function cornerRecipes(request: GeneratorRequest, { finish }: RecipeContext): GeneratorResult {
	let last: unknown;
	// The layouts route the lanes unseen: of the first few, the best paper.
	// One fitting the border narrows the outer strips, a picture of its
	// own: only where none of the others finish.
	const fitted = new Set<GeneratorResult>();
	const layouts = (tier: Pick<CornerOptions, 'routeMargin' | 'avoid' | 'wholeLanes' | 'stepped' | 'everyWay' | 'walled' | 'nested'> & { border?: boolean } = {}) => bestOfFirst((function* () {
		const { routeMargin = 0, avoid = false, border, wholeLanes = false, stepped = false, everyWay: ways = false, walled = false, nested = false } = tier;
		let finished = false;
		for (const [routing, fitBorder, bentSpokes] of CORNER_LAYOUTS) for (const holdLegs of [true, false]) {
			if (fitBorder && finished) return;
			if (border !== undefined && fitBorder !== border) continue;
			// Every way, the practical routes only, with straight spokes (a
			// chain takes no other way).
			if (ways && (routing !== 'practical' || bentSpokes)) continue;
			try {
				const result = generateCornerChecks(request.contours ?? [], request.frameSize, request.scale, {
					routing, fitBorder, bentSpokes, gap: request.gap, bendLegs: routeMargin > 0, holdLegs, routeMargin, avoid,
					wholeLanes, stepped, everyWay: ways, walled, nested
				});
				// Keep the established frame and skip another fit when moving
				// separate components did not change any lane or connection.
				if (routing === 'separated' && !result.separated || fitBorder && !result.borderAdjusted) continue;
				const done = finish(result, 'silhouette', { keep: !routeMargin, tier });
				finished = true;
				if (fitBorder) fitted.add(done);
				yield done;
			} catch (error) {
				refusal(error);
				if (!routeMargin) last = error;
			}
		}
	})());
	// The lanes' routes passing the other lanes' parts of the motif only
	// where none of the plain ones finish (the elephant).
	let best = layouts(), avoided = false, stepped = false;
	if (!best) [best, avoided] = [layouts({ avoid: true }), true];
	// Where none of those finish either, the side lanes reach the parts of
	// the motif in them one at a time (the polar star's wedges, a straight
	// link between two of which crosses its point).
	if (!best) [best, avoided, stepped] = [layouts({ stepped: true }), false, true];
	// A motif of several pieces, or with counters, may still be reached
	// every way (see `withEveryWay`): the swan's wing in the bay of its
	// body, its eye across its head.
	const pieces = forest(request.contours ?? []), pieced = pieces.length > 1 || pieces.some(piece => piece.children.length);
	let ways = false, walled = false, counter = false, channeled = false;
	if (!best && pieced && everyWay.on) [best, stepped, ways] = [layouts({ everyWay: true }), false, true];
	// Where that finishes none either, a lane's spokes that the motif's
	// other parts wall off from its largest go round them too (the
	// stethoscope, the motorcycle).
	if (!best && pieced && everyWay.on) [best, walled] = [layouts({ everyWay: true, walled: true }), true];
	// Where none finish yet, the cuts between the motif's counters go
	// round inside it too (see `withCounterWays`): the graph's nodes.
	if (!best && pieced && everyWay.on) [best, counter] = [withCounterWays(() => layouts({ everyWay: true, walled: true })), true];
	// And last up the channels between its pieces (see `withChannelWays`),
	// a counter's counters reached round either attachment (the teardrop
	// in the threads logo's @).
	if (!best && pieced && channelWays.on) [best, channeled] = [withChannels(() => layouts({ everyWay: true, walled: true, nested: true })), true];
	if (!best && pieced && !everyWay.on) everyWayPassed++;
	// Where its paper tears printed, the layouts with the same border again
	// with the motif's connections, and the side lanes' legs, a paper's
	// width off, kept where they hold better; where that still tears, with
	// an empty side lane's whole line bent too (a mitten's thumb against
	// it), which elsewhere can bend into another part (a bird's wing).
	if (best && paperTears(exported(best).design)) {
		const paper = PAPER_NECK_MM / PRINT_WIDTH_MM * 100, border = fitted.has(best);
		for (const wholeLanes of [false, true]) {
			if (wholeLanes && !paperTears(exported(best).design)) break;
			const retry = () => layouts({ routeMargin: paper, avoid: avoided, border, wholeLanes, stepped, everyWay: ways, walled, nested: channeled });
			const again = counter ? withCounterWays(retry) : channeled ? withChannels(retry) : retry();
			if (again && cutsBetter(again, best, { paperFirst: true })) best = again;
		}
	}
	if (best) return best;
	throw last;
}
/** A figure in a frame without a centre panel (see `openFrame`). */
function openRecipes(request: GeneratorRequest, open: OpenFrame, { finish }: RecipeContext): GeneratorResult {
	// How each finished heart was made, to make it again a paper's width off.
	const made = new Map<GeneratorResult, (route: typeof fourPortMotif) => Construction>();
	const single = (symmetric: GateTies, angles?: [number, number, number, number], axisGap = 0, onMiddle = false) => {
		const construct = (route: typeof fourPortMotif) => generateFittedFigure(request.contours ?? [], request.frameSize, request.scale,
			{ route, angleOffsets: angles, open, symmetric, axisGap, onMiddle });
		for (const route of [fourPortMotif, originalFourPortMotif]) {
			let constructed = false;
			try {
				const construction = construct(route);
				constructed = true;
				const result = finish(construction, 'silhouette');
				made.set(result, construct);
				return result;
			}
			catch (error) {
				refusal(error);
				if (!constructed && !(error instanceof CompilationError)) break;
			}
		}
	};
	// Where its paper tears printed, the same gates with the motif's
	// connections a paper's width off; kept only where they hold better.
	const held = (result: GeneratorResult) => {
		const construct = made.get(result);
		if (!construct || !paperTears(exported(result).design)) return result;
		try {
			const again = finish(construct(paperRoute), 'silhouette', { keep: false });
			return cutsBetter(again, result, { paperFirst: true }) ? again : result;
		} catch (error) {
			refusal(error);
			return result;
		}
	};
	// Symmetric gates come first, kept only without needle-sharp paper.
	// A motif that is its own mirror image keeps symmetric gates wherever
	// any finish: those on the heart's middle further out, or those beside
	// it turned alike, with the fewest needle-sharp tips. Otherwise every
	// construction uses the motif's own extreme points.
	const balanced = single(true);
	if (balanced && !cutTipCounts(balanced.design)[0]) return held(balanced);
	if (mirrorSymmetric(normalizeContours(request.contours ?? []))) {
		let best = balanced;
		for (const { ties = true, angles, axisGap, onMiddle } of SYMMETRIC_GATES) {
			const result = single(ties, angles, axisGap, onMiddle);
			if (result && (!best || fewerCutTips(cutTipCounts(result.design), cutTipCounts(best.design)))) best = result;
			if (best && !cutTipCounts(best.design)[0]) break;
		}
		if (best) return held(best);
	}
	const extreme = single(false);
	if (extreme) return held(extreme);
	for (const [columns, rows] of [[2, 1], [2, 2], [3, 1], [3, 2], [3, 3], [4, 2]]) {
		try {
			return finish(generatePanelFigure(request.contours ?? [], open, request.frameSize ?? 70, request.scale ?? .7, { columns, style: 'check', rows }), 'silhouette');
		} catch (error) {
			refusal(error);
		}
	}
	try {
		return finish(generatePanelFigure(request.contours ?? [], open, request.frameSize ?? 70, request.scale ?? .7, { columns: 3, style: 'check', rows: 1, adaptive: true }), 'silhouette');
	} catch (error) {
		refusal(error);
		for (const columns of [2, 3, 4] as const) {
			try {
				return finish(generateComponentFigure(request.contours ?? [], open, request.frameSize,
					request.scale, { style: 'check', columns }), 'silhouette');
			} catch (retryError) {
				refusal(retryError);
			}
		}
		// A motif of several pieces, or with islands in its holes, may still
		// be reached another way, as in the rays (see `withEveryWay`), and,
		// the legs only meeting the motif, round its pieces anywhere short
		// of them (`legs`); where that finishes none, with the spokes the
		// other pieces wall off from the largest round them too (`walled`:
		// the note's pencil inside its chevron), and last with the gates a
		// clearance off the motif, where one on a piece walls off the way
		// round it (the chevron in Tæt om figuren); and last up the channels
		// between its pieces (see `withChannelWays`: the lasso's rope), its
		// gates on the motif and, in Tæt om figuren, a clearance off it.
		const pieces = forest(request.contours ?? []), pieced = pieces.length > 1 || pieces.some(piece => piece.children.some(hole => hole.children.length));
		// Made again when refused, the base is also each other piece in
		// turn, three at most, those most gates meet first: the
		// microphone's holder, whose stem and tips hold three of Tæt om
		// figuren's gates; the second of a stack's three chevrons. Last, each
		// gate takes the islands on round to the next, one way round or the
		// other (see `sweep`): a signal's ring of dashes, four under gates.
		const tiers: { walled?: boolean; padding?: number; channeled?: boolean; based?: number; sweep?: 1 | -1 }[] = channelWays.on
			? [{ walled: true, channeled: true }, { walled: true, padding: 1, channeled: true },
				{ walled: true, based: 0 }, { walled: true, based: 1 }, { walled: true, based: 2 }, { sweep: 1 }, { sweep: -1 }]
			: [{}, { walled: true }, { walled: true, padding: 1 }];
		if (pieced && (everyWay.on || channelWays.on)) for (const tier of tiers) try {
			const { walled = false, padding = 0, channeled = false, based = -1, sweep } = tier;
			const construct = () => generateFittedFigure(request.contours ?? [], request.frameSize, request.scale, { route: (...args) => {
				const root = based < 0 ? undefined : otherBases(args[1], args[2])[based];
				if (based >= 0 && !root) throw new ConstructionError('topology', 'No other piece for a base');
				args[7] = { ...args[7], practical: true, compound: true, nested: true, around: true, legs: true, walled, ...root ? { root } : {}, ...sweep ? { sweep } : {} };
				return fourPortMotif(...args);
			}, padding, open, symmetric: true });
			return finish(channeled ? withChannels(construct) : construct(), 'silhouette', { tier });
		} catch (everyError) {
			refusal(everyError);
		}
		if (pieced && !everyWay.on) everyWayPassed++;
		throw error;
	}
}
/** A figure in a panel of its own: among the rays or the checks, or in the
 * sunburst. */
function cellRecipes(request: GeneratorRequest, { finish }: RecipeContext): GeneratorResult {
	const sunburst = request.style === 'sunburst';
	const outerSize = request.frameSize ?? 70;
	const rings = request.contours ?? [],
		shape = sunburst ? 'circle' : (request.frame ?? 'circle'),
		size = sunburst ? outerSize * (request.crown ?? .8) : outerSize,
		scale = request.scale ?? 0.7,
		style = sunburst
			? 'rays'
			: ((request.style as 'rays' | 'check') ?? 'rays');
	// Spread complex artwork over a larger grid before considering a single cell.
	// Each routing variant is attempted once; invalid recipes never become exports.
	// A sunburst is its circle's construction with the border round it.
	const bordered = <T extends { edges: Edge[]; artwork: Ring[] }>(construction: T) =>
		sunburst ? sunburstBorder(construction, outerSize, request.crown) : construction;
	const kind: GeneratorResult['recipe'] = rings.length === 1 ? 'silhouette' : 'nested';
	const baseFigure = () => generateFigure(rings, shape, size, scale, style);
	const recipes: ((route: typeof fourPortMotif) => ReturnType<typeof generateFigure>)[] =
		rings.length > 1
			? [
					(route) => generatePanelFigure(rings, shape, size, scale, { columns: 2, style, rows: 1, route }),
					(route) => generatePanelFigure(rings, shape, size, scale, { columns: 2, style, rows: 2, route }),
					(route) => generateFourPortFigure(rings, shape, size, scale, style, route),
					baseFigure
				]
			: [
					baseFigure,
					(route) => generateFourPortFigure(rings, shape, size, scale, style, route)
				];
	// Concave silhouettes also benefit from several cells: a snowflake or an
	// animal can have no holes and still need more than four attachment points.
	// Keep the chosen frame and the exact artwork when distributing its cuts.
	recipes.push(
		(route) => generatePanelFigure(rings, shape, size, scale, { columns: 3, style, rows: 1, route }),
		(route) => generatePanelFigure(rings, shape, size, scale, { columns: 3, style, rows: 2, route }),
		(route) => generatePanelFigure(rings, shape, size, scale, { columns: 3, style, rows: 3, route }),
		(route) => generatePanelFigure(rings, shape, size, scale, { columns: 2, style, rows: 2, spread: true, route })
	);
	for (const [columns, rows] of [[4, 1], [5, 1], [4, 2], [2, 4], [5, 2], [4, 3], [3, 4], [4, 4]])
		recipes.push((route) => generatePanelFigure(rings, shape, size, scale, { columns, style, rows, spread: true, route }));
	const errors: Error[] = [];
	// A local construction failure cannot improve by disabling its extra route.
	// Retry only pieces that existed but failed joining or full-sheet validation.
	const retryOriginal = new Set<(typeof recipes)[number]>();
	// Only failed designs reach the wider attachment pass. Bound that extra
	// work to the initial panel/four-port layouts; keep the exact chosen frame.
	const balancedRecipes = recipes.slice(0, 4).filter(recipe => recipe !== baseFigure);
	// Of the first few that finish, the best paper (`bestOfFirst`): they differ
	// only in how the motif's cuts spread over its panels, so the picture stays.
	let best = bestOfFirst((function* () {
		for (const route of [fourPortMotif, originalFourPortMotif, balancedFourPortMotif])
		for (const construct of route === balancedFourPortMotif ? balancedRecipes : recipes) {
			if (route === originalFourPortMotif && (!retryOriginal.has(construct) || construct === baseFigure)) continue;
			let constructed = false;
			try {
				const construction = construct(route);
				constructed = true;
				yield finish(
					bordered(construction),
					kind
				);
			} catch (e) {
				refusal(e);
				if (constructed || e instanceof CompilationError) retryOriginal.add(construct);
				errors.push(e);
			}
		}
	})());
	// Where its paper tears printed, the recipes again with the motif's
	// connections kept a paper's width from the cuts beside them, as on the
	// board (see `PAPER_NECK_MM`); kept only where they hold better.
	if (best && paperTears(exported(best).design)) {
		const again = bestOfFirst((function* () {
			for (const construct of recipes) try {
				const construction = construct(paperRoute);
				yield finish(bordered(construction), kind, { keep: false });
			} catch (e) {
				refusal(e);
			}
		})());
		if (again && again.design.gridSize.x === best.design.gridSize.x && cutsBetter(again, best, { paperFirst: true })) best = again;
	}
	if (best) return best;
	// A uniform seam can graze a motif's tip. Shift one modest three-panel layout
	// within its cells before refusing the figure, keeping its exact outline.
	try {
		const construction = generatePanelFigure(rings, shape, size, scale, { columns: 3, style, rows: 1, adaptive: true });
		return finish(bordered(construction), kind);
	} catch (error) {
		refusal(error);
		errors.push(error);
	}
	if (hasCounterContact(rings)) for (const construct of balancedRecipes) {
		try {
			const construction = construct(touchingFourPortMotif);
			return finish(bordered(construction), 'nested');
		} catch (error) {
			refusal(error);
			errors.push(error);
		}
	}
	// A seam midpoint can sit in a counter or next to a narrow arm. Both
	// neighbours instead use the same widest filled interval of that seam.
	for (const [columns, rows, spread] of [[2, 2, false], [5, 2, true]] as const) {
		try {
			const construction = generatePanelFigure(rings, shape, size, scale, { columns, style, rows, spread, attachments: 'filled' });
			return finish(bordered(construction), kind);
		} catch (error) {
			refusal(error);
			errors.push(error);
		}
	}
	// A short outward approach can avoid a narrow shoulder. Keep this last so
	// all previously successful layouts retain their established cuts.
	for (const construct of balancedRecipes) {
		try {
			const construction = construct(bentFourPortMotif);
			return finish(bordered(construction), kind);
		} catch (error) {
			refusal(error);
			errors.push(error);
		}
	}
	// More columns give a row of separate islands its own clear connections.
	// Split the larger bodies below them to complete the grid, retaining the
	// earlier two-column recipe before these wider alternatives.
	for (const columns of [2, 3, 4] as const) {
		try {
			const construction = generateComponentFigure(rings, shape, size, scale,
				{ style, columns, extraStrips: sunburst && columns > 2 ? 2 : 0 });
			return finish(bordered(construction), 'nested');
		} catch (error) {
			refusal(error);
			errors.push(error);
		}
	}
	// A motif of several pieces, or with islands in its holes, may still be
	// reached the ways the board circle's are (see `withEveryWay`): a refused
	// one tries again so, on the first layouts; then with its islands reached
	// round its pieces as in the open frames (`legs`): the trolley's box in
	// the bay of its frame, the head in the user icon's ring; and last up the
	// channels between them too (see `withChannelWays`: the lasso's rope).
	const pieces = forest(rings), pieced = pieces.length > 1 || pieces.some(piece => piece.children.some(hole => hole.children.length));
	// Made again when refused, the base is also each other piece in turn, as
	// in the open frames (see `otherBases`).
	const tiers: { around?: boolean; legs?: boolean; channeled?: boolean; based?: number }[] = channelWays.on
		? [{ around: true, legs: true, channeled: true }, { around: true, legs: true, based: 0 }, { around: true, legs: true, based: 1 }, { around: true, legs: true, based: 2 }]
		: [{}, { around: true }, { around: true, legs: true }];
	if (pieced && (everyWay.on || channelWays.on)) for (const tier of tiers) for (const construct of balancedRecipes) {
		try {
			const { around = false, legs = false, channeled = false, based = -1 } = tier;
			const route = () => construct((...args) => {
				const root = based < 0 ? undefined : otherBases(args[1], args[2])[based];
				if (based >= 0 && !root) throw new ConstructionError('topology', 'No other piece for a base');
				args[7] = { ...args[7], practical: true, compound: true, nested: true, around, ...legs ? { legs } : {}, ...root ? { root } : {} };
				return fourPortMotif(...args);
			});
			const construction = channeled ? withChannels(route) : route();
			return finish(bordered(construction), kind, { tier });
		} catch (error) {
			refusal(error);
			errors.push(error);
		}
	}
	if (pieced && !everyWay.on) everyWayPassed++;
	const last = errors.at(-1)!;
	throw new ConstructionError(
		last instanceof ConstructionError ? last.code : 'clearance',
		errors.map((e) => e.message).join('; ')
	);
}
