/**
 * The nine pictures of the editor's symmetry rows, on a 44-unit grid.
 *
 * One table, not nine files: they differ only in their path data. In every row the first cut is the
 * same and the second shows what the setting does to it: Fri leaves it free, Spejlet mirrors the first,
 * Drejet turns it. All in one colour, with no mirror lines or centre dots: the owner turned those down.
 * (Until 2026-12-28 they were "Familie A" of docs/redesign/symmetri-ikoner.html, drawn for 28px.)
 */

/** The three rows: within one curve, within one lobe, between the two lobes. */
export type SymmetryIconRow = 'curve' | 'lobe' | 'lobes';

/** The three states of a row, as in the segmented control. */
export type SymmetryIconMode = 'off' | 'sym' | 'anti';

export interface SymmetryIconPath {
	/** SVG path data on the 44-unit grid. */
	d: string;
	/**
	 * The shape the cuts sit in (a lobe, the heart), drawn faint so the cuts —
	 * what the setting is about — are read first.
	 */
	soft?: boolean;
}

/** The lobe of "Kurverne i hver lap": a rounded strip standing on the fold. */
const LOBE_OUTLINE = 'M4 42 V21 A18 18 0 0 1 40 21 V42';

/** The heart of "De to lapper": two lobes over the woven square. */
const HEART_OUTLINE = 'M22 41 L5 24 A12.02 12.02 0 0 1 22 7 A12.02 12.02 0 0 1 39 24 Z';

/** The first cut, the one the second follows in Spejlet and Drejet. */
const CURVE_FIRST_HALF = 'M22 3 C22 7 31 8 31 13 C31 18 22 18 22 22';
const LOBE_FIRST_CUT = 'M16 42 C16 37 10.5 37 10.5 32 C10.5 27 16 27 16 16';
const LOBES_FIRST_CUT = 'M30.5 32.5 C32.61 21.89 24.11 13.39 13.5 15.5';

export const SYMMETRY_ICON_PATHS: Record<
	SymmetryIconRow,
	Record<SymmetryIconMode, SymmetryIconPath[]>
> = {
	// One cut, alone: its other half is free, mirrors the first, or is it turned about the middle.
	curve: {
		off: [{ d: CURVE_FIRST_HALF }, { d: 'M22 22 C22 28 18.5 29 18.5 33 C18.5 37 22 37 22 41' }],
		sym: [{ d: CURVE_FIRST_HALF }, { d: 'M22 41 C22 37 31 36 31 31 C31 26 22 26 22 22' }],
		anti: [{ d: CURVE_FIRST_HALF }, { d: 'M22 41 C22 37 13 36 13 31 C13 26 22 26 22 22' }]
	},
	// One lobe with two cuts: the second is plain, mirrored in the lobe's middle line, or turned about its middle.
	lobe: {
		off: [{ d: LOBE_OUTLINE, soft: true }, { d: LOBE_FIRST_CUT }, { d: 'M28 42 V16' }],
		sym: [{ d: LOBE_OUTLINE, soft: true }, { d: LOBE_FIRST_CUT }, { d: 'M28 42 C28 37 33.5 37 33.5 32 C33.5 27 28 27 28 16' }],
		anti: [{ d: LOBE_OUTLINE, soft: true }, { d: LOBE_FIRST_CUT }, { d: 'M28 16 C28 21 33.5 21 33.5 26 C33.5 31 28 31 28 42' }]
	},
	// Both lobes, a cut of each through the square's middle, as `swapPointBetweenLobes` makes the second:
	// mirrored in the heart's upright line, or in the level one.
	lobes: {
		off: [{ d: HEART_OUTLINE, soft: true }, { d: LOBES_FIRST_CUT }, { d: 'M13.5 32.5 L30.5 15.5' }],
		sym: [
			{ d: HEART_OUTLINE, soft: true },
			{ d: LOBES_FIRST_CUT },
			{ d: 'M13.5 32.5 C11.39 21.89 19.89 13.39 30.5 15.5' }
		],
		anti: [
			{ d: HEART_OUTLINE, soft: true },
			{ d: LOBES_FIRST_CUT },
			{ d: 'M30.5 15.5 C32.61 26.11 24.11 34.61 13.5 32.5' }
		]
	}
};

/** Every row, in the order the panel shows them. */
export const SYMMETRY_ICON_ROWS: SymmetryIconRow[] = ['curve', 'lobe', 'lobes'];

/** Every mode, in the order the segmented control shows them. */
export const SYMMETRY_ICON_MODES: SymmetryIconMode[] = ['off', 'sym', 'anti'];
