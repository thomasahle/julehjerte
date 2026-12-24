/**
 * Which folded templates go where on which page of the printer PDF —
 * docs/redesign/DOWNLOAD.md "Printer PDF at a chosen size".
 *
 * The "Hent skabelon" dialog shows page 1 of this plan and says how many pages
 * there are; generateTemplatesPDF in ./template.ts draws the same plan with
 * jsPDF. Keeping the maths here, without jsPDF, is what lets the dialog preview
 * a PDF it has not made and lets the planning be tested on its own.
 */
import type { HeartDesign } from '$lib/types/heart';
import { SITE_DOMAIN } from '$lib/config';
import { heartAddress } from '$lib/data/categories';
import { t, type Language } from '$lib/i18n';
import { heartName } from '$lib/utils/heartName';
import { heartScale } from '$lib/laser/unfold';
import { layoutSheet, type Placement, type SheetSize } from '$lib/laser/sheet';
import { lobesShareTemplate, SHARED_TEMPLATE_LOBE } from '$lib/utils/symmetry';
import { getTemplateData, type TemplateLobe } from '$lib/utils/templateSvg';
import { dedupeMarks, templateMarks, type PlacedMark } from '$lib/utils/orientationMarks';
import { layoutEar, picturePixels, type EarLayout, type MeasureText } from './earLayout';

/**
 * Above each template, on the paper outside its outline: the heart's name
 * (`templateLabel`, 8 pt, baseline 4 mm down), with room before the ear
 * starts. The same band the printer PDF had before round 2 (when the address
 * shared it, at 7 mm), so the label never touches the outline.
 */
export const TEMPLATE_HEADER_MM = 9;
/** The label's baseline, below the top of the header. */
export const TEMPLATE_LABEL_BASELINE_MM = 4;
/** The label's size. */
export const TEMPLATE_LABEL_PT = 8;

/**
 * Kept clear at the foot of every page for the site's name, so a template
 * reaching the bottom margin does not run into it.
 */
export const PAGE_FOOTER_MM = 5;

/** One folded template on paper. */
export interface TemplatePiece {
	design: HeartDesign;
	/** The lobe whose template is drawn. */
	lobe: TemplateLobe;
	/**
	 * Both lobes cut from this one template, so its label carries no
	 * "Venstre"/"Højre". The right lobe's template is drawn then, as the
	 * gallery's PDF has always done.
	 */
	shared: boolean;
	/** Millimetres per template unit; the same for both pieces of a heart. */
	scale: number;
	/** The folded template: its width, and its height from the ear's top to the fold. */
	widthMm: number;
	heightMm: number;
	/** The rounded end's radius: half the width. Its picture and address go inside it (./earLayout.ts). */
	earRadiusMm: number;
	stripWidthMm: number;
	/**
	 * The orientation mark printed on this copy, in template units
	 * ($lib/utils/orientationMarks): ⊗ on the left lobe's piece, × on the
	 * right's, at the corner that meets the other piece at the top of the
	 * heart. None for a heart whose pieces cannot go in the wrong way.
	 */
	marks: PlacedMark[];
}

/**
 * A heart's two templates at a heart width of `widthMm`, left first. Both
 * pieces share one scale (`heartScale`), so on a non-square grid `widthMm` is
 * the wider piece's and the strips of the two still match — as the laser
 * export's pieces do.
 */
export function templatePair(design: HeartDesign, widthMm: number): [TemplatePiece, TemplatePiece] {
	const scale = heartScale(design, widthMm);
	const shared = lobesShareTemplate(design.fingers, design.gridSize);
	// `use`: the lobe this copy is cut for — the printed lobe's own, or for a
	// shared template either lobe, so each copy carries its own lobe's mark.
	const piece = (lobe: TemplateLobe, use: TemplateLobe = lobe): TemplatePiece => {
		const data = getTemplateData(design, lobe);
		const stripsAcross = lobe === 'left' ? design.gridSize.y : design.gridSize.x;
		return {
			design,
			lobe,
			shared,
			scale,
			widthMm: data.templateWidth * scale,
			heightMm: data.templateHeight * scale,
			earRadiusMm: data.earRadius * scale,
			stripWidthMm: (data.templateWidth * scale) / stripsAcross,
			marks: templateMarks(design, lobe, [use], scale)
		};
	};
	if (shared) return [piece(SHARED_TEMPLATE_LOBE, 'left'), piece(SHARED_TEMPLATE_LOBE, 'right')];
	return [piece('left'), piece('right')];
}

/**
 * The templates one heart prints: its two, or one where both pieces are cut
 * from the same template, with the marks of both uses on it as the heart's
 * page shows it (`shownTemplateMarks`; until 2026-12-24 such a heart printed
 * two copies that differed in their marks alone, though the site says
 * "én skabelon til begge sider").
 */
export function printedTemplates(design: HeartDesign, widthMm: number): TemplatePiece[] {
	const pair = templatePair(design, widthMm), [first] = pair;
	return first.shared ? [{ ...first, marks: dedupeMarks(templateMarks(design, first.lobe, ['left', 'right'], first.scale)) }] : pair;
}

/** Every template the PDF prints: `hearts` sets of each design's own (`printedTemplates`), design by design. */
export function templatePieces(designs: readonly HeartDesign[], widthMm: number, hearts: number): TemplatePiece[] {
	const pieces: TemplatePiece[] = [];
	for (const design of designs) {
		const printed = printedTemplates(design, widthMm);
		for (let i = 0; i < hearts; i++) pieces.push(...printed);
	}
	return pieces;
}

/**
 * A template's address, printed in its rounded end. A gallery heart has its own page,
 * which is the shortest way back to exactly this template; a heart the visitor
 * drew has none, so it gets the site. The page is in the PDF's language
 * (`juleflet.dk/en/hjerte/<id>` in English), as the laser file's link is.
 */
export function templateAddress(design: HeartDesign, lang: Language): string {
	return heartAddress(design.id, lang, { absolute: false }) ?? SITE_DOMAIN;
}

/**
 * The template's label, printed above it on the paper: the heart's name in the
 * PDF's language (`heartName`), and
 * for a heart whose two halves differ, which half this is ("Jul (Venstre)").
 */
export function templateLabel(piece: Pick<TemplatePiece, 'design' | 'lobe' | 'shared'>, lang: Language): string {
	// A name of several lines (generated text) prints on one.
	const name = heartName(piece.design, lang).replace(/\r?\n/g, ' / ');
	if (piece.shared) return name;
	return `${name} (${t(piece.lobe === 'left' ? 'lobeLeft' : 'lobeRight', lang)})`;
}

/**
 * What goes inside this template's rounded end: the picture (when it is
 * printed) and the address. The heart's name is printed above the template
 * instead (`templateLabel`), not on the piece. The PDF passes jsPDF's own text measure; the preview makes do with
 * an estimate.
 */
export function templateEar(
	piece: TemplatePiece,
	{ picture, measure, lang }: { picture: boolean; measure?: MeasureText; lang: Language }
): EarLayout {
	return layoutEar({
		widthMm: piece.widthMm,
		heightMm: piece.heightMm,
		earRadiusMm: piece.earRadiusMm,
		picture,
		address: templateAddress(piece.design, lang),
		measure
	});
}

/**
 * The pixel size the heart's picture is rendered at: one rendering per design,
 * sharp enough for the largest template it is printed in. The dialog's preview
 * asks for the same rendering, so what it shows is the PDF's picture.
 */
export function templatePicturePixels(pieces: readonly TemplatePiece[], lang: Language): number {
	// The address can shrink the picture in a narrow ear, so it is the language's.
	const sizes = pieces.map((p) => templateEar(p, { picture: true, lang }).picture?.size ?? 0);
	return picturePixels(Math.max(0, ...sizes));
}

export interface TemplatePageOptions {
	sheet: SheetSize;
	gapMm?: number;
	marginMm?: number;
	headerMm?: number;
	footerMm?: number;
}

export interface TemplatePagePlan {
	/** The page as it is printed: the sheet asked for, or that turned on its side. */
	sheet: SheetSize;
	/**
	 * Per page, where each piece's box goes: `index` into the pieces asked
	 * for, `x`/`y` the box's top-left corner in mm. A box is the template's
	 * width by its height plus the header its label is printed in; the
	 * template itself starts `headerMm` below `y`.
	 */
	pages: Placement[][];
	/** False when one template is too big for an empty page: then there are no pages at all. */
	fits: boolean;
}

/**
 * The pieces in order, on as many pages as they need: each page is the laser
 * sheet's row layout (`layoutSheet`, 5 mm gap and margin) over what is left,
 * on the page less its footer. The sheet is turned on its side where that
 * takes fewer pages: two templates 124 mm wide lie side by side on an A4.
 */
export function planTemplatePages(
	pieces: ReadonlyArray<{ widthMm: number; heightMm: number }>,
	options: TemplatePageOptions
): TemplatePagePlan {
	const upright = planUpright(pieces, options);
	if (upright.fits && upright.pages.length < 2) return upright;
	const onSide = planUpright(pieces, { ...options, sheet: turned(options.sheet) });
	return onSide.fits && (!upright.fits || onSide.pages.length < upright.pages.length) ? onSide : upright;
}

const turned = ({ widthMm, heightMm }: SheetSize): SheetSize => ({ widthMm: heightMm, heightMm: widthMm });

function planUpright(
	pieces: ReadonlyArray<{ widthMm: number; heightMm: number }>,
	{ sheet, gapMm = 5, marginMm = 5, headerMm = TEMPLATE_HEADER_MM, footerMm = PAGE_FOOTER_MM }: TemplatePageOptions
): TemplatePagePlan {
	const boxes = pieces.map((p) => ({ widthMm: p.widthMm, heightMm: p.heightMm + headerMm }));
	const area: SheetSize = { widthMm: sheet.widthMm, heightMm: sheet.heightMm - footerMm };
	const pages: Placement[][] = [];
	let start = 0;
	while (start < boxes.length) {
		const layout = layoutSheet(boxes.slice(start), { sheet: area, gapMm, marginMm });
		// Nothing fits on an empty page: more pages would not help.
		if (layout.fitted === 0) return { sheet, pages: [], fits: false };
		pages.push(layout.placements.map((p) => ({ ...p, index: p.index + start })));
		start += layout.fitted;
	}
	return { sheet, pages, fits: true };
}

/** The dialog's sizes: Stor, Mellem and Lille. */
export const SIZES = ['large', 'medium', 'small'] as const;
export type Size = (typeof SIZES)[number];
/**
 * Each size is the widest template of which so many would go on the sheet
 * (each prints once): folded for the printer, opened out, twice as long, for
 * the laser, whose sheet is not turned.
 */
export const SIZE_COUNTS: Record<'printer' | 'laser', Record<Size, number>> = {
	printer: { large: 2, medium: 4, small: 9 },
	laser: { large: 2, medium: 3, small: 8 }
};

/** Places for one template on a sheet, in rows from the top left; `heightMm` without the header above each. */
export interface TemplateGrid {
	sheet: SheetSize;
	places: { x: number; y: number }[];
	widthMm: number;
	heightMm: number;
}

/** As many places as a sheet has for the largest template of `designs` at a heart width of `widthMm`. */
export function templateGrid(designs: readonly HeartDesign[], sheet: SheetSize, widthMm: number, mode: 'printer' | 'laser'): TemplateGrid {
	const pieces = templatePieces(designs, widthMm, 1), printer = mode === 'printer';
	const w = Math.max(...pieces.map((p) => p.widthMm)), h = Math.max(...pieces.map((p) => p.heightMm)) * (printer ? 1 : 2);
	const header = printer ? TEMPLATE_HEADER_MM : 0, footer = printer ? PAGE_FOOTER_MM : 0;
	const along = (room: number, piece: number) => Math.max(0, Math.floor((room - 10 + 5 + 1e-9) / (piece + 5)));
	const on = (s: SheetSize): TemplateGrid => {
		const across = along(s.widthMm, w), down = along(s.heightMm - footer, h + header);
		const places = Array.from({ length: across * down }, (_, i) => ({
			x: 5 + (i % across) * (w + 5),
			y: 5 + header + Math.floor(i / across) * (h + header + 5)
		}));
		return { sheet: s, places, widthMm: w, heightMm: h };
	};
	const upright = on(sheet);
	if (!printer) return upright;
	const onSide = on(turned(sheet));
	return onSide.places.length > upright.places.length ? onSide : upright;
}

/**
 * The widest whole millimetre from `minMm` to `maxMm` at which `count`
 * templates go on one sheet: on an A4 of a square heart 124 mm for two folded
 * ones (the page on its side), 86 for four and 54 for nine; opened out 95 for
 * two, 63 for three and 46 for eight. Null where not even `minMm` does.
 */
export function widthForCount(designs: readonly HeartDesign[], sheet: SheetSize, count: number, minMm: number, maxMm: number,
	mode: 'printer' | 'laser' = 'printer'): number | null {
	for (let width = maxMm; width >= minMm; width--)
		if (templateGrid(designs, sheet, width, mode).places.length >= count) return width;
	return null;
}

/**
 * The woven heart's size, laid flat with its point down: a woven rectangle of
 * the two templates' widths standing on its corner, with half a disc on each
 * of its upper sides.
 */
export function heartSize(design: HeartDesign, widthMm: number): { widthMm: number; heightMm: number } {
	const [a, b] = templatePair(design, widthMm).map((p) => p.widthMm) as [number, number];
	const rise = Math.SQRT1_2;
	return { widthMm: ((a + b) * (1 + rise)) / 2, heightMm: (a + b) * rise + (Math.max(a, b) * (1 - rise)) / 2 };
}

/** The control line at the foot of every page: its length, to hold a ruler against, and its place. */
export const RULER_MM = 50;
export const RULER_X_MM = 10;
/** The line, above the page's foot. */
export const RULER_UP_MM = 5;
/** Whether the page has room for it beside the site's name. */
export const hasRuler = (sheet: SheetSize): boolean => sheet.widthMm >= 160;
