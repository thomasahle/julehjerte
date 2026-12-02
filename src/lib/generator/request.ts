import type { Language } from '$lib/i18n';
import { DEFAULT_COLORS_HEX } from '$lib/stores/colors';
import { BOARD_STRIPS } from './boardMotif';
import { geometryKey } from './cache';
import { motifLabel } from './catalog';
import { isIconId } from './iconId';
import { isUploadId } from './uploadedFigure';
import { iconContours } from './iconSearch';
import type { BoardLayout, GeneratorRequest } from './generate';
import type { Font, Ring } from './geometry';
import type { Recipe, RecipeFile } from './recipes';
import { BOARD_STYLES, defaults, fittedCells, frameGap, stripCount, stripPlace, stripSide, textRoom, type GeneratorState } from './state';

/** Where the generator page's request finds what it needs besides the page's state. */
export type RequestSources = {
	/** A JSON file of the site's under /generator/ (`motifs/star.json`, `recipes/index.json`). */
	asset: <T>(path: string) => Promise<T>;
	/** The glyphs of the text's characters in the font. */
	font: (font: string, text: string) => Promise<Font>;
	/** The hearts made so far, by `geometryKey`. */
	made: { get(key: string): { layout?: BoardLayout } | undefined };
	/** The contours of a figure from the open icon sets (`mdi:cat`); the page's own search and fetch if none is given. */
	icon?: (id: string) => Promise<Ring[]>;
	/** The text's font is about to be read: the page starts the generator's worker meanwhile. */
	readingFont?: () => void;
};

/** A recipe file as it is fetched where its frames are said once (scripts/generator/slim-recipes.mjs): each
 * recipe names its frame by its number among `frames`. */
type SlimRecipeFile = Omit<RecipeFile, 'recipes'> & { frames: unknown[]; recipes: (Omit<Recipe, 'frame'> & { frame?: number })[] };

/** The recipe file a slim one stands for: each recipe with its frame itself again. Made once for a slim file. */
export function wholeRecipes(slim: SlimRecipeFile): RecipeFile {
	let whole = wholeOf.get(slim);
	if (!whole) {
		const { frames, recipes, ...file } = slim;
		whole = { ...file, recipes: recipes.map((recipe) => (recipe.frame === undefined ? recipe : { ...recipe, frame: frames[recipe.frame] })) as Recipe[] };
		wholeOf.set(slim, whole);
	}
	return whole;
}
const wholeOf = new WeakMap<SlimRecipeFile, RecipeFile>();

/** A frame's stored recipes (see `recipes`), where the index lists any: fetched slim where the index says there
 * is such a file, a third smaller as sent, else, or where that fails (a server that did not build it), whole. */
async function recipeFile(style: string, asset: RequestSources['asset']): Promise<RecipeFile | undefined> {
	const index = await asset<{ files: string[]; slim?: string[] }>('recipes/index.json').catch(() => ({ files: [] as string[], slim: undefined }));
	if (!index.files.includes(style)) return;
	if (index.slim?.includes(style)) {
		const slim = await asset<SlimRecipeFile>(`recipes/${style}.slim.json`).catch(() => undefined);
		if (slim?.frames) return wholeRecipes(slim);
	}
	return asset<RecipeFile>(`recipes/${style}.json`).catch(() => undefined);
}

/** The hidden cuts found once for a frame's topologies (see `recipes`),
 * where the index lists any. */
async function storedRecipes(style: string, asset: RequestSources['asset']) {
	const recipes = (await recipeFile(style, asset))?.recipes;
	return recipes?.length ? recipes : undefined;
}

/** On a board circle, the size from which a featured motif is divided,
 * kept whole below it past the touching circle (see `RecipeFile`). */
async function dividedFrom(style: string, motif: string, board: number, asset: RequestSources['asset']) {
	if (style !== 'board') return;
	return (await recipeFile(style, asset))?.whole?.[motif]?.[board];
}

/** The generator's request for the page's state. */
export async function generatorRequest(
	snapshot: GeneratorState,
	lang: Language,
	{ asset, font, made, readingFont, icon }: RequestSources
): Promise<GeneratorRequest> {
	const request: GeneratorRequest = {
		mode: snapshot.mode as 'figure' | 'text',
		name:
			snapshot.mode === 'text'
				? snapshot.text
				: isUploadId(snapshot.motif)
					? (lang === 'da' ? 'Egen figur' : 'Own figure')
					: motifLabel(
						{ id: snapshot.motif, name: snapshot.motif, art: '', box: 24 },
						lang
					),
		// Geometry is colour independent; only the preview reads the header's colour preference.
		colors: DEFAULT_COLORS_HEX,
		text: snapshot.text,
		frame: snapshot.frame,
		frameSize: snapshot.frameSize,
		scale: snapshot.scale / 100,
		style: snapshot.style,
		textFrame: snapshot.textFrame,
		fittedCells: fittedCells(snapshot),
		gap: frameGap(snapshot),
		board: stripCount(snapshot),
		place: stripPlace(snapshot),
		side: stripSide(snapshot),
		room: textRoom(snapshot)
	};
	// A motif on a board keeps the choice its default size made.
	if (snapshot.mode === 'figure' && BOARD_STYLES.includes(snapshot.style))
		request.layout = made.get(geometryKey({ ...snapshot, scale: defaults.scale }))?.layout;
	if (snapshot.mode === 'text') {
		readingFont?.();
		request.font = await font(snapshot.font, snapshot.text);
	} else {
		request.contours = isIconId(snapshot.motif)
			? await (icon ?? iconContours)(snapshot.motif)
			: (await asset<{ contours: Ring[] }>(`motifs/${snapshot.motif}.json`)).contours;
		request.recipes = await storedRecipes(snapshot.style, asset);
		const from = await dividedFrom(snapshot.style, snapshot.motif, stripCount(snapshot) ?? BOARD_STRIPS.board.initial, asset);
		if (from !== undefined && snapshot.scale > 70 && snapshot.scale < from) request.keepWhole = true;
	}
	return request;
}

/** The request for one frame's thumbnail, the page's request in that frame. */
export function variantRequest(request: GeneratorRequest, state: GeneratorState): GeneratorRequest {
	return {
		...request,
		frame: state.frame,
		style: state.style,
		textFrame: state.textFrame,
		fittedCells: fittedCells(state),
		gap: frameGap(state),
		board: stripCount(state),
		place: stripPlace(state),
		side: stripSide(state),
		room: textRoom(state)
	};
}
