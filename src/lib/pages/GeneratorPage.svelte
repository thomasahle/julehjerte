<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { GeometryCache, geometryKey } from '$lib/generator/cache';
	import { FIGURE_TEMPLATES, TEXT_TEMPLATES, templateVariants } from '$lib/generator/templates';
	import {
		motifGroups,
		motifLabel,
		motifSource,
		matchingMotifs,
		type CatalogItem,
		type MotifGroup
	} from '$lib/generator/catalog';
	import { findIcons, iconCredit, iconItem, iconSetUrl } from '$lib/generator/iconSearch';
	import { isIconId } from '$lib/generator/iconId';
	import { isUploadId, keepUpload, uploadOutline, UPLOAD_LIMIT } from '$lib/generator/uploadedFigure';
	import { contourArt } from '$lib/generator/iconOutline';
	import {
		DEFAULT_COLORS,
		DEFAULT_COLORS_HEX,
		getColors,
		subscribeColors,
		type HeartColors
	} from '$lib/stores/colors';
	import { toHexColors } from '$lib/utils/heartColors';
	import { base } from '$app/paths';
	import { goto, replaceState } from '$app/navigation';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import GeneratorFrameIcon from '$lib/components/GeneratorFrameIcon.svelte';
	import TemplatePreview from '$lib/components/TemplatePreview.svelte';
	import { lobesShareTemplate } from '$lib/utils/symmetry';
	import DifficultyDots from '$lib/components/DifficultyDots.svelte';
	import { calculateDifficulty } from '$lib/utils/difficulty';
	import { printsOneTemplate } from '$lib/utils/orientationMarks';
	import DesignStart, { type StartArt } from '$lib/components/DesignStart.svelte';
	import { t, type Language, type TranslationKey } from '$lib/i18n';
	import { href, editorHref, generatorHref, homeAnchorHref, otherLanguage, type GeneratorMode } from '$lib/i18n/routes';
	import { noteSaved } from '$lib/editor/savedNotice.svelte';
	import { makeHeartAnchorId } from '$lib/utils/heartAnchors';
	import { pageTitle } from '$lib/seo';
	import { computeHeartViewBoxFromOverlap, renderHeartSvgMarkup, renderPictureSvgMarkup } from '$lib/rendering/heartSvg';
	import { picture, type Picture } from '$lib/generator/picture';
	import { handoffToDraw } from '$lib/editor/handoff';
	import { saveUserDesign } from '$lib/stores/collection';
	import { createJobQueue } from '$lib/generator/jobQueue';
	import { generatorRequest, variantRequest } from '$lib/generator/request';
	import { defaults, generatorLink, readGeneratorAddress, normalizeText, TEXT_LINES, TEXT_LINE_LENGTH, type GeneratorState, stripCount, ROOM_RANGE, CELL_FRAMES, largestScale, SPACED_STYLES } from '$lib/generator/state';
	import { clampPlace } from '$lib/generator/stripFigure';
	import { BOARD_STRIPS, boardStage, type BoardStyle } from '$lib/generator/boardMotif';
	import { isTextFigure } from '$lib/generator/textFigure';
	import {
		SHIPPED,
		familyName,
		fontSample,
		googleFontChoice,
		isGoogleFont,
		loadPreview,
		matchingFamilies,
		previewFamily,
		type GoogleFamily
	} from '$lib/generator/googleFonts';
	import { textFont } from '$lib/generator/fontLoader';
	import type {
		GeneratorResult,
		GeneratorRequest
	} from '$lib/generator/generate';
	import type { Ring } from '$lib/generator/geometry';
	import type { PaperReport } from '$lib/geometry/paperNecks';
	import type { HeartDesign } from '$lib/types/heart';
	import {
		DownloadIcon,
		PencilIcon,
		SaveIcon
	} from '$lib/components/icons';
	import { Search as SearchIcon, Upload as UploadIcon } from '@lucide/svelte';
	/** `mode`: the page's own address makes a figure or a text (`/design/figure/`), not the start. */
	let { lang, art, mode: pageMode }: { lang: Language; art: StartArt; mode?: GeneratorMode } = $props();
	const fonts = [
		['nunito', 'generatorFontNunito'],
		['breeserif', 'generatorFontBree'],
		['oswald', 'generatorFontOswald'],
		['kalam', 'generatorFontHandwriting'],
		['cinzel', 'generatorFontCinzel'],
		['righteous', 'generatorFontRighteous'],
		['josefinsans', 'generatorFontJosefin'],
		['alfaslabone', 'generatorFontSlab'],
		['bungee', 'generatorFontBlock']
	] as const;
	/** The templates shown below the heart: one where the two lobes share it. */
	const SHARED_LOBES = ['left'] as const, BOTH_LOBES = ['left', 'right'] as const;

	// The page's address only says where it starts; from there `config` follows the visitor.
	// svelte-ignore state_referenced_locally
	let config = $state<GeneratorState>({ ...defaults, ...(pageMode ? { mode: pageMode } : {}) });
	let mounted = $state(false),
		catalog = $state<CatalogItem[]>([]),
		// Whether `catalog` is the whole catalogue, not only the listed figures: only then has a search found nothing.
		catalogWhole = $state(false),
		// Whether the whole catalogue has been asked for (see the effect that fetches it).
		wholeWanted = $state(false),
		motifList = $state<HTMLDivElement>(), settingsPanel = $state<HTMLElement>(),
		query = $state(''),
		limit = $state(24),
		retry = $state(0);
	// What the open icon sets have for the search, beyond the site's own figures.
	let found = $state<CatalogItem[]>([]),
		finding = $state(false),
		foundLimit = $state(24);
	// The font search over Google Fonts, and the last family chosen there,
	// which keeps a button beside the fonts we ship.
	let fontQuery = $state(''),
		fontLimit = $state(8),
		googleIndex = $state<GoogleFamily[] | null>(null),
		indexError = $state(false),
		googleChoice = $state<string | null>(null),
		googleSample = $state<{ d: string; viewBox: string } | null>(null);
	const cache = new GeometryCache();
	type Failure = { error: string; character?: string };
	type Thumbnail = { result?: GeneratorResult; failure?: Failure; sketch?: Ring[] };
	let thumbnails = $state<Record<string, Thumbnail>>({});
	const borderNames: Record<GeneratorState['style'], TranslationKey> = {
		rays: 'generatorRays',
		wedges: 'generatorWedges',
		silhouette: 'generatorSilhouette',
		motifs: 'generatorMotifs',
		squares: 'generatorSquareCells',
		board: 'generatorSquareCells',
		check: 'generatorCheck',
		sunburst: 'generatorSunburst',
		fitted: 'generatorFitted',
		corners: 'generatorCorners',
		layers: 'generatorLayers',
		strips: 'generatorStrips'
	};
	const borderLabel = (style: GeneratorState['style']) => t(borderNames[style], lang);
	const textFrameNames: Record<GeneratorState['textFrame'], TranslationKey> = {
		woven: 'generatorDense',
		air: 'generatorAir',
		checkered: 'generatorCheckered',
		circle: 'generatorCircle',
		strips: 'generatorTextStrips',
		layers: 'generatorLayers'
	};
	const cellNames: Record<GeneratorState['cells'], TranslationKey> = {
		square: 'generatorSquareCells',
		letters: 'generatorLetterCells'
	};
	const GROUP_TITLES: Record<MotifGroup, TranslationKey> = {
		jul: 'generatorChristmasChoices',
		dyr: 'generatorAnimals',
		form: 'generatorShapes'
	};
	/** Frames drawn around a round centre panel name the circle first. */
	const circled = (style: GeneratorState['style']) =>
		style === 'rays' || style === 'check' || style === 'sunburst' || style === 'board';

	const failures = new GeometryCache<Failure>();
	/** A frame's name as the picker shows it, the circle first. */
	const frameName = (style: GeneratorState['style']) =>
		circled(style) ? `${t('generatorCircle', lang)} · ${borderLabel(style)}` : borderLabel(style);
	/** What went wrong, for a figure in the frame it cannot be made in, or a
	 * text in a figure frame. */
	const errorText = (failure: Failure, style?: GeneratorState['style'], textFrame?: GeneratorState['textFrame']) => {
		if (style && failure.error !== 'empty') return t('generatorFrameError', lang, { frame: frameName(style) });
		if (isTextFigure(textFrame) && failure.error !== 'empty' && failure.error !== 'character')
			return t('generatorTextFrameError', lang, { frame: t(textFrameNames[textFrame], lang) });
		const key: TranslationKey =
			failure.error === 'topology'
				? 'generatorTopologyError'
				: failure.error === 'empty'
					? 'generatorEmptyError'
					: failure.error === 'character'
						? 'generatorCharacterError'
						: 'generatorClearanceError';
		return t(key, lang, { char: failure.character ?? '' });
	};
	const hardToCutText = (letters: string[]) =>
		letters.length
			? t('generatorHardToCutLetters', lang, {
					letters: new Intl.ListFormat(lang, { type: 'conjunction' }).format(
						letters.map((letter) => `“${letter}”`)
					)
				})
			: t('generatorHardToCut', lang);
	/** What tears off the heart's templates at the width they print (see `paper`). */
	const paperText = (report: PaperReport) => {
		const simpler = t(config.mode === 'figure' ? 'generatorPaperSimplerFigure' : 'generatorPaperSimplerText', lang);
		return report.faults.loose
			? `${t('generatorPaperLoose', lang)} ${simpler}`
			: t('generatorPaperThin', lang, { width: String(report.widthMm) }) + (report.holdsMm ? '' : ` ${simpler}`);
	};
	let displayed = $state<GeneratorResult | null>(null);
	// How hard the heart shown is to make, measured as the gallery's hearts are.
	let difficulty = $derived(displayed ? calculateDifficulty(displayed.design).level : null);
	let result = $state<GeneratorResult | null>(null),
		busy = $state(false),
		refining = $state(false),
		error = $state(''),
		notice = $state(''),
		downloadBusy = $state(false),
		loadError = $state(false);
	let colors = $state<HeartColors>({ ...DEFAULT_COLORS });
	/** The heart's picture, drawn at once while its cuts are found (see
	 * `$lib/generator/picture`); frames without one keep the last heart. */
	let sketch = $state<Picture | null>(null);
	let preview = $derived(
		busy && sketch
			? renderPictureSvgMarkup(sketch.rings, colors, { idPrefix: 'generated-sketch' })
			: displayed
				? renderHeartSvgMarkup(displayed.design, colors, {
						idPrefix: 'generated-preview'
					})
				: ''
	);
	/** Before there is a text, or while the first picture loads, a plain heart
	 * stands in: the lobes and an empty middle where the weave will go. */
	let blankHeart = $derived(renderPictureSvgMarkup([], colors, { idPrefix: 'generated-blank' }));
	let emptyText = $derived(config.mode === 'text' && !config.text.trim());
	const EXAMPLE_TEXTS = ['ANNA', 'JUL', 'JULE\nMAND'];
	/** The figure in the checks moves up and down the heart's middle when
	 * dragged. A picture's square is 100 units wide, and so is every heart's
	 * in the same framing; on screen the middle is vertical. */
	let draggable = $derived(config.mode === 'figure' && config.style === 'strips');
	/** The strips the frame on a board offers, if it is one, and the strips of
	 * the heart shown for these settings. The letters in the checks offer the
	 * figure in the checks' strips. */
	let boardStrips = $derived(config.mode === 'figure' && config.style in BOARD_STRIPS ? BOARD_STRIPS[config.style as BoardStyle]
		: config.mode === 'text' && config.textFrame === 'strips' ? BOARD_STRIPS.strips : undefined);
	let shownBoard = $derived(!busy && result ? result.board ?? result.design.gridSize.x : undefined);
	/** The numbers of strips a frame on a board offers, as buttons. */
	const stripChoices = ({ min, max, step }: { min: number; max: number; step: number }) =>
		Array.from({ length: Math.floor((max - min) / step) + 1 }, (_, i) => min + i * step);
	const PICTURE_SIDE = Number(computeHeartViewBoxFromOverlap({ left: 0, top: 0, width: 100, height: 100 }).viewBox.split(' ')[3]);
	let dragging = $state<{ pointer: number; x: number; y: number; place: number; side: number; unitsPerPx: number } | null>(null);
	function startDrag(event: PointerEvent) {
		if (!draggable || event.button !== 0 || !sketch?.bounds) return;
		const art = event.currentTarget as HTMLElement, box = art.getBoundingClientRect();
		dragging = { pointer: event.pointerId, x: event.clientX, y: event.clientY, place: shownPlace, side: config.side ?? 0, unitsPerPx: PICTURE_SIDE / box.height };
		art.setPointerCapture(event.pointerId);
	}
	/** Moves the figure in the checks as near `place` and `side` as it keeps
	 * its size, in quarter steps, so moving back finds the hearts already made. */
	function moveTo(place: number, side: number) {
		if (!sketch?.bounds) return;
		const [nextPlace, nextSide] = clampPlace(sketch.bounds, place, side, .25);
		if (nextPlace !== config.place || nextSide !== (config.side ?? 0)) [config.place, config.side] = [nextPlace, nextSide];
	}
	function drag(event: PointerEvent) {
		if (!dragging || event.pointerId !== dragging.pointer) return;
		// On screen the heart's middle is vertical, its width horizontal.
		moveTo(dragging.place + (event.clientY - dragging.y) * dragging.unitsPerPx, dragging.side + (event.clientX - dragging.x) * dragging.unitsPerPx);
	}
	function endDrag(event: PointerEvent) {
		if (dragging?.pointer === event.pointerId) dragging = null;
	}
	/** Where the figure in the checks is shown, and how far up and down it can
	 * move at its side. */
	let shownPlace = $derived(config.place ?? (busy ? sketch?.place : displayed?.place ?? sketch?.place) ?? 0);
	let placeRange = $derived.by<[number, number]>(() => {
		if (!sketch?.bounds) return [0, 0];
		const { sum, difference } = sketch.bounds, side = config.side ?? 0;
		return [Math.max(sum[0] - side, difference[0] + side), Math.min(sum[1] - side, difference[1] + side)]
			.map(n => Math.round(n * 100) / 100) as [number, number];
	});
	/** The arrow keys move the figure a unit, five with Shift. */
	function nudgePlace(event: KeyboardEvent) {
		const step = ({ ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] } as Record<string, [number, number]>)[event.key];
		if (!draggable || !step || !sketch?.bounds) return;
		event.preventDefault();
		const by = event.shiftKey ? 5 : 1;
		moveTo(shownPlace + step[0] * by, (config.side ?? 0) + step[1] * by);
	}
	const currentDesign = () =>
		result
			? {
					...result.design,
					colors: toHexColors(colors, DEFAULT_COLORS_HEX)
				}
			: null;
	/** A job for the preview worker (see `$lib/generator/jobQueue`): every
	 * finished result is kept under its key, for moving back. */
	type Job = { request: GeneratorRequest; key: string; token: number; motif?: string };
	/** What the board circle's hearts said of each motif on each board: a size
	 * kept below the one asked for is the largest it takes (the touching
	 * circle, say, for one that cannot be divided), one kept above means it
	 * must be divided; and whether over the corner squares it sat on its
	 * enclosing circle. */
	const boardCircles = new Map<string, 'large' | number>();
	const boardEnclosed = new Map<string, boolean>();
	const boardWhole = new Map<string, boolean>();
	// Past the motif in four's reach a motif's circle is decided apart from
	// the sizes below (see `boardStage`).
	// A motif kept whole as asked (`keepWhole`) is apart from the sizes divided.
	const onBoard = (motif: string, board = 5, scale = .7, whole = false) => { const stage = boardStage(scale, board); return `${motif}|${board}${stage ? '|' + stage : ''}${whole ? '|whole' : ''}`; };
	function learn(job: Job, result: GeneratorResult) {
		if (!job.motif || job.request.mode !== 'figure' || job.request.style !== 'board') return;
		const key = onBoard(job.motif, job.request.board, job.request.scale, job.request.keepWhole);
		const asked = job.request.scale ?? .7, largest = boardCircles.get(key);
		if (result.scale !== undefined) boardCircles.set(key, result.scale < asked ? result.scale : 'large');
		else if (typeof largest === 'number' && asked > largest) boardCircles.delete(key);
		if ((job.request.scale ?? .7) > .85) boardEnclosed.set(key, !!result.enclosed);
		if ((job.request.scale ?? .7) > .7) boardWhole.set(key, !!result.whole);
	}
	let savedId: string | null = null;
	/** The preview worker's jobs. The worker is started once: by the first job, or while a text's font is read. */
	const jobs = createJobQueue<Job, GeneratorResult, { result?: GeneratorResult } & Partial<Failure>>(
		() => new Worker(new URL('../generator/worker.ts', import.meta.url), { type: 'module' }),
		{
			started() {
				refining = false;
			},
			/** A heart found on the way to the one asked for: its templates shown at
			 * once, while its cuts are still refined. */
			progress(heart) {
				displayed = heart;
				refining = true;
			},
			finished(data, job, current) {
				refining = false;
				if (!job) return;
				if (data.result) {
					cache.set(job.key, data.result);
					learn(job, data.result);
				} else failures.set(job.key, data as Failure);
				if (current) {
					busy = false;
					if (data.result) {
						result = data.result;
						displayed = data.result;
					} else {
						displayed = null;
						error = errorText(data as Failure, job.request.mode === 'figure' ? job.request.style : undefined, job.request.textFrame);
					}
					// A nearby value finished on the way shows while the newest is prepared.
				} else if (data.result && busy) displayed = data.result;
			},
			failed(_job, current) {
				if (current) {
					busy = false;
					error = t('generatorLoadError', lang);
					displayed = null;
				}
			}
		}
	);
	/** The glyphs of the text's characters, read from the font's files (and a symbol or emoji font's) in a worker. */
	const fontFor = (font: string, text: string) =>
		textFont(new URL(`${base}/generator/fonts/`, window.location.href).href, font, text);
	const requests = new Map<string, Promise<unknown>>();
	const asset = async <T,>(path: string): Promise<T> => {
		if (!requests.has(path))
			requests.set(
				path,
				fetch(`${base}/generator/${path}?v=20261014`)
					.then((r) => {
						if (!r.ok) throw new Error('Asset request failed');
						return r.json();
					})
					.catch((e) => {
						requests.delete(path);
						throw e;
					})
			);
		return requests.get(path)! as Promise<T>;
	};
	const requestFor = (snapshot: GeneratorState) =>
		generatorRequest(snapshot, lang, { asset, font: fontFor, made: cache, readingFont: () => jobs.warm() });
	const label = (item: CatalogItem) => (isUploadId(item.id) ? t('generatorOwnFigure', lang) : motifLabel(item, lang));
	/** A figure of the visitor's own: an SVG file outlined here, kept in this browser (see `uploadedFigure`). */
	let uploadError = $state(false);
	async function uploadFigure(input: HTMLInputElement) {
		const file = input.files?.[0];
		input.value = '';
		if (!file) return;
		uploadError = false;
		try {
			if (file.size > UPLOAD_LIMIT) throw new Error('too large');
			const { contours } = uploadOutline(await file.text());
			const id = keepUpload(contours);
			linked = { id, name: id, art: contourArt(contours), box: 100 };
			query = '';
			config.motif = id;
		} catch {
			uploadError = true;
		}
	}
	let matches = $derived(matchingMotifs(catalog, query));
	let groups = $derived(motifGroups(catalog));
	/**
	 * The chosen figure where the lists before a search do not hold it: one a
	 * link chose, or one found by a search since cleared. It leads the list, so
	 * the visitor sees what the heart is made of and that it is the one chosen.
	 */
	let linked = $state<CatalogItem | null>(null);
	let chosen = $derived.by(() => {
		if (groups.some(({ items }) => items.some((item) => item.id === config.motif))) return null;
		return catalog.find((item) => item.id === config.motif) ?? (linked?.id === config.motif ? linked : null);
	});
	$effect(() => {
		const id = config.motif;
		if (config.mode !== 'figure' || !isIconId(id) || linked?.id === id) return;
		let live = true;
		// A figure just found by a search is already drawn; any other is fetched.
		const known = found.find((item) => item.id === id);
		if (known) linked = known;
		else
			iconItem(id)
				.then((item) => {
					if (live) linked = item;
				})
				.catch(() => {});
		return () => {
			live = false;
		};
	});
	let fontMatches = $derived(googleIndex ? matchingFamilies(googleIndex, fontQuery) : []);
	/** A family found in the search chooses our own copy of the fonts we ship. */
	const familyChoice = (family: GoogleFamily) => SHIPPED[family[0]] ?? googleFontChoice(family);
	function loadIndex() {
		if (googleIndex) return;
		indexError = false;
		asset<GoogleFamily[]>('google-fonts.json')
			.then((index) => (googleIndex = index))
			.catch(() => (indexError = true));
	}

	$effect(() => {
		if (isGoogleFont(config.font)) googleChoice = config.font;
	});
	$effect(() => {
		if (googleChoice || fontQuery.trim()) untrack(loadIndex);
	});
	$effect(() => {
		const choice = googleChoice;
		if (!choice) return;
		let live = true;
		googleSample = null;
		fontFor(choice, 'Aa')
			.then((font) => {
				if (live) googleSample = fontSample(font) ?? null;
			})
			.catch(() => {
				/* The heart reports the font that cannot be fetched. */
			});
		return () => {
			live = false;
		};
	});
	// The chosen figure's author, set and licence, shown under the list: several
	// licences ask for the credit, and a tooltip is not showing it.
	let credit = $state<{ text: string; href: string } | null>(null);
	$effect(() => {
		const id = config.motif;
		credit = null;
		if (config.mode !== 'figure') return;
		if (isUploadId(id)) return;
		const href = isIconId(id) ? iconSetUrl(id) : `${base}/generator/SOURCES.txt`;
		if (!isIconId(id)) {
			const item = catalog.find((i) => i.id === id);
			if (item && item.package && item.package !== 'juleflet') credit = { text: motifSource(item), href };
			return;
		}
		let live = true;
		iconCredit(id)
			.then((text) => {
				if (live) credit = { text, href };
			})
			.catch(() => {
				if (live) credit = { text: id.split(':')[0], href };
			});
		return () => {
			live = false;
		};
	});
	// The open sets are asked once the visitor pauses, for a word of two letters or more.
	$effect(() => {
		const asked = query.trim();
		found = [];
		foundLimit = 24;
		const ask = config.mode === 'figure' && asked.length > 1;
		finding = ask;
		if (!ask) return;
		const stop = new AbortController();
		const timer = setTimeout(
			() =>
				findIcons(asked, stop.signal)
					.then((items) => {
						if (stop.signal.aborted) return;
						found = items;
						finding = false;
					})
					.catch(() => {
						if (!stop.signal.aborted) finding = false;
					}),
			400
		);
		return () => {
			clearTimeout(timer);
			stop.abort();
		};
	});
	// Each family found shows its name in its own letters.
	$effect(() => {
		for (const family of fontMatches.slice(0, fontLimit)) loadPreview(googleFontChoice(family));
	});

	onMount(() => {
		colors = getColors();
		const unsubscribe = subscribeColors((next) => {
			colors = next;
		});
		config = readGeneratorAddress(window.location.hash, window.location.search, pageMode);
		// A shared link pasted into an open generator changes only the hash.
		// The page's own replaceState below never fires this event.
		// Such a link names no mode (the address does): the page goes on making what it makes.
		const follow = () => (config = readGeneratorAddress(window.location.hash, '', config.mode === 'start' ? undefined : config.mode));
		window.addEventListener('hashchange', follow);
		mounted = true;
		return () => {
			window.removeEventListener('hashchange', follow);
			unsubscribe();
			jobs.stop();
		};
	});
	$effect(() => {
		if (!mounted || config.mode !== 'figure') return;
		void retry;
		let live = true;
		loadError = false;
		// The listed figures, from their own small file, so that the list is there at once. The whole
		// catalogue is forty times as large (300 KB as sent) and only a search reads it: see below.
		asset<CatalogItem[]>('featured.json')
			.then((items) => {
				if (live && !catalog.length) catalog = items;
			})
			.catch(() => {
				// Without the list's own file the whole catalogue has to do.
				if (live) wholeWanted = true;
			});
		return () => {
			live = false;
		};
	});
	// The whole catalogue, when it is wanted: the search field has taken focus or holds a word, or the chosen
	// figure (a link's, a saved heart's) is one of the catalogue's that the list does not show.
	$effect(() => {
		if (!mounted || config.mode !== 'figure' || catalogWhole) return;
		const unlisted = catalog.length > 0 && !isIconId(config.motif) && !catalog.some((item) => item.id === config.motif);
		if (query.trim() || unlisted) wholeWanted = true;
	});
	$effect(() => {
		if (!mounted || config.mode !== 'figure' || !wholeWanted || catalogWhole) return;
		void retry;
		let live = true;
		loadError = false;
		asset<CatalogItem[]>('catalog.json')
			.then((items) => {
				if (!live) return;
				catalog = items;
				catalogWhole = true;
			})
			.catch(() => {
				if (live) loadError = true;
			});
		return () => {
			live = false;
		};
	});
	// The list shows the chosen figure: a link may name one far down it. Only the list scrolls, never the page.
	$effect(() => {
		void config.motif;
		void groups;
		void query;
		const pressed = motifList?.querySelector('button[aria-pressed="true"]');
		if (!motifList || !pressed) return;
		const list = motifList.getBoundingClientRect(), button = pressed.getBoundingClientRect();
		if (button.top < list.top || button.bottom > list.bottom) motifList.scrollTop += button.top - list.top - (list.height - button.height) / 2;
	});
	$effect(() => {
		if (!mounted) return;
		const snapshot = { ...config };
		const url = new URL(window.location.href);
		url.searchParams.delete('mode');
		// The address names what the page makes: /design/figure/, /design/text/, or /design/ at the start.
		url.pathname = snapshot.mode === 'start' ? href('generator', lang) : generatorHref(lang, snapshot.mode);
		url.hash = snapshot.mode === 'start' ? '' : generatorLink(snapshot);
		// The router finishes mounting after this first effect. Defer one task so
		// direct links can initialise before synchronising their shareable state.
		const timer = setTimeout(() => replaceState(url, {}), 0);
		return () => clearTimeout(timer);
	});
	$effect(() => {
		if (!mounted) return;
		const key = geometryKey(config);
		const snapshot = untrack(() => ({ ...config }));
		void retry;
		// Keep the last preview while calculating, but disable export immediately.
		// Only the newest request may become the downloadable result.
		const token = jobs.next();
		result = null;
		sketch = null;
		notice = '';
		error = '';
		savedId = null;
		if (snapshot.mode === 'start' || snapshot.mode === 'text' && !snapshot.text.trim()) {
			displayed = null;
			busy = false;
			return;
		}
		const cached = cache.get(key), failed = cached ? undefined : failures.get(key);
		if (cached) {
			result = cached;
			displayed = cached;
			busy = false;
		} else if (failed) {
			displayed = null;
			error = errorText(failed, snapshot.mode === 'figure' ? snapshot.style : undefined, snapshot.mode === 'text' ? snapshot.textFrame : undefined);
			busy = false;
		} else busy = true;
		// The picture shows while the cuts are found, and tells a drag how far
		// the motif can go.
		requestFor(snapshot)
			.then((request) => {
				if (!jobs.isCurrent(token)) return;
				// What the default size's heart, once made, tells the picture.
				const made = cache.get(geometryKey({ ...snapshot, scale: defaults.scale, place: undefined, side: undefined }));
				const known = onBoard(snapshot.motif, stripCount(snapshot), request.scale, request.keepWhole);
				sketch = picture(request, { place: made?.place, board: made?.board ?? made?.design.gridSize.x, circle: boardCircles.get(known),
					enclosed: boardEnclosed.get(known), whole: boardWhole.get(known) ?? request.keepWhole }) ?? null;
				if (!cached && !failed) jobs.push({ request, key, token, motif: snapshot.motif });
			})
			.catch(() => {
				if (jobs.isCurrent(token) && !cached && !failed) {
					busy = false;
					error = t('generatorLoadError', lang);
					displayed = null;
				}
			});
	});
	// The thumbnails show every frame at the default size, space around the
	// figure and strips, so moving those sliders (or choosing a frame) leaves
	// them alone.
	let thumbnailState = $derived(
		JSON.stringify({
			...config,
			// With no text yet, the frames show the sample text rather than nothing.
			text: config.text.trim() ? config.text : defaults.text,
			frame: defaults.frame,
			style: defaults.style,
			textFrame: defaults.textFrame,
			frameSize: defaults.frameSize,
			scale: defaults.scale,
			spacing: defaults.spacing,
			room: defaults.room,
			strips: defaults.strips,
			board: undefined,
			place: undefined,
			side: undefined
		})
	);
	// A place dragged to belongs to its motif and board: another starts at its own.
	let placeKey: string | null = null;
	$effect(() => {
		if (!mounted) return;
		const key = [config.mode, config.motif, config.style, config.strips].join('|');
		if (placeKey !== null && key !== placeKey) untrack(() => [config.place, config.side] = [undefined, undefined]);
		placeKey = key;
	});
	$effect(() => {
		if (!mounted) return;
		const snapshot: GeneratorState = JSON.parse(thumbnailState);
		const variants = templateVariants(snapshot);
		// Each keeps its last heart until the new one is ready, which then fades in.
		const previous = untrack(() => thumbnails);
		const initial: Record<string, Thumbnail> = {};
		const pending = variants.filter((variant) => {
			const key = geometryKey(variant.state),
				result = cache.get(key),
				failure = failures.get(key);
			initial[variant.id] = result || failure ? { result, failure } : { result: previous[variant.id]?.result };
			return !result && !failure;
		});
		// Small motifs may try several boards; prepare them after the others.
		pending.sort((a, b) => Number(a.state.style === 'motifs') - Number(b.state.style === 'motifs'));
		thumbnails = initial;
		if (snapshot.mode === 'start' || !pending.length) return;
		let live = true;
		// Frames with a picture show it at once, needing no cuts, rather than
		// the last motif's heart; the hearts follow as they are made.
		requestFor(snapshot)
			.then((request) => {
				if (!live) return;
				const sketched = { ...thumbnails };
				for (const { id, state } of pending) {
					const rings = picture(variantRequest(request, state))?.rings;
					if (rings && !sketched[id]?.failure) sketched[id] = { sketch: rings };
				}
				thumbnails = sketched;
			})
			.catch(() => {
				/* Foreground reports asset errors. */
			});
		if (busy)
			return () => {
				live = false;
			};
		let background: Worker | null = null;
		const timer = setTimeout(async () => {
			try {
				const request = await requestFor(snapshot);
				if (!live) return;
				background = new Worker(
					new URL('../generator/worker.ts', import.meta.url),
					{ type: 'module' }
				);
				let index = 0;
				const next = () => {
					if (!live || index >= pending.length) {
						background?.terminate();
						return;
					}
					background!.postMessage(variantRequest(request, pending[index].state));
				};
				background.onmessage = (e) => {
					// The thumbnails wait for each heart as it is kept, not the ones on the way.
					if (!live || e.data.progress) return;
					const variant = pending[index++],
						key = geometryKey(variant.state);
					const thumb: Thumbnail = e.data.result
						? { result: e.data.result }
						: { failure: e.data };
					if (thumb.result) cache.set(key, thumb.result);
					else failures.set(key, thumb.failure!);
					thumbnails = { ...thumbnails, [variant.id]: thumb };
					next();
				};
				background.onerror = () => background?.terminate();
				next();
			} catch {
				/* Foreground reports asset errors; thumbnails remain neutral. */
			}
			// Once typing pauses and the main preview is done.
		}, 400);
		return () => {
			live = false;
			clearTimeout(timer);
			background?.terminate();
		};
	});
	/** Whether the heart's paper holds at the width its PDF prints, and the width its sheet takes where
	 * it would ($lib/geometry/paperNecks, $lib/pdf/designPrint): in a worker of its own once the heart
	 * is settled, as the thumbnails are.
	 * A thin neck there tears in cutting, which the generator's clearance (made for ~25 mm strips)
	 * lets through at 80 mm on about two hearts in five; the always-shown "fine details" note this
	 * replaces sat below the fold (round 2 of the user study, 22 Oct 2026). */
	let paper = $state<(PaperReport & { design: HeartDesign }) | null>(null);
	let paperFault = $derived(paper && paper.design === result?.design && (paper.faults.weak || paper.faults.loose) ? paper : null);
	$effect(() => {
		const design = busy ? undefined : result?.design;
		if (!design) return;
		let live = true,
			checker: Worker | null = null;
		const timer = setTimeout(async () => {
			const { designPrintRange } = await import('$lib/pdf/designPrint');
			if (!live) return;
			const plain = $state.snapshot(design);
			checker = new Worker(new URL('../generator/paperWorker.ts', import.meta.url), { type: 'module' });
			checker.onmessage = (e: MessageEvent<PaperReport>) => {
				if (live) paper = { ...e.data, design };
				checker?.terminate();
			};
			checker.onerror = () => checker?.terminate();
			checker.postMessage({ design: plain, ...designPrintRange(plain) });
		}, 400);
		return () => {
			live = false;
			clearTimeout(timer);
			checker?.terminate();
		};
	});
	/**
	 * The same page in the other language, making the same. The state joins it once the page is live:
	 * the prerender would read a `#motif=` in the HTML as an anchor it must find on that page.
	 */
	let languageUrl = $derived(
		generatorHref(otherLanguage(lang), config.mode === 'start' ? undefined : config.mode) +
			(config.mode === 'start' || !mounted || !generatorLink(config) ? '' : '#' + generatorLink(config))
	);
	function chooseMode(mode: GeneratorState['mode']) {
		config.mode = mode;
		query = '';
		limit = 24;
		if (mode === 'start' && mounted) replaceState(href('generator', lang), {});
	}
	/** The heart's PDF, at `widthMm` where its paper would tear at the visitor's width. */
	async function download(widthMm?: number) {
		if (!result || downloadBusy) return;
		const design = currentDesign()!;
		downloadBusy = true;
		notice = '';
		try {
			const { downloadDesignPDF } = await import('$lib/pdf/template');
			await downloadDesignPDF(design, lang, widthMm);
		} catch {
			notice = t('generatorFailedDownload', lang);
		} finally {
			downloadBusy = false;
		}
	}
	// A text the visitor has not typed (JUL, an example word's, a link's) is taken whole by the click into
	// the field, so what they type replaces it, as Tegn's name field does (a user tester's "JULHYGGE",
	// round 2). Safari puts the caret where the click let go, so that mouseup is kept back.
	let textJustTaken = false;
	let textTyped = false;
	function takeOfferedText(event: FocusEvent & { currentTarget: HTMLTextAreaElement }): void {
		if (textTyped) return;
		event.currentTarget.select();
		textJustTaken = true;
	}
	function keepTextTaken(event: MouseEvent): void {
		if (textJustTaken) event.preventDefault();
		textJustTaken = false;
	}

	function save() {
		if (!result) return;
		try {
			savedId ??= `user-${crypto.randomUUID()}`;
			const design = { ...currentDesign()!, id: savedId };
			saveUserDesign(design);
			// Said as Tegn says it, a moment over the page with a way to the heart's card, rather than a
			// line in the panel that pushed the heart down and led nowhere (user test round 2).
			notice = '';
			noteSaved(design.name || t('myHeart', lang), homeAnchorHref(makeHeartAnchorId(design.id), lang));
		} catch {
			notice = t('generatorFailedSave', lang);
		}
	}
	function edit() {
		if (result) {
			handoffToDraw(currentDesign()!);
			void goto(editorHref(lang, '?from=session'));
		}
	}
</script>

<svelte:head><title>{pageTitle('generator', lang, pageMode)}</title></svelte:head>
<PageHeader
	{lang}
	active="design"
	variant={config.mode === 'start' ? 'site' : 'editor'}
	{languageUrl}
></PageHeader>
{#if config.mode === 'start'}
	<DesignStart {lang} {art} onchoose={chooseMode} />
{:else}
	<main id="main-content" class="workbench" tabindex="-1">
		<section
			class="panel library"
			aria-label={t(
				config.mode === 'text' ? 'generatorText' : 'generatorFigure',
				lang
			)}
		>
			<div class="mode-tabs">
				<button
					aria-pressed={config.mode === 'figure'}
					onclick={() => chooseMode('figure')}
					>{t('generatorFigures', lang)}</button
				><button
					aria-pressed={config.mode === 'text'}
					onclick={() => chooseMode('text')}
					>{t('generatorLetters', lang)}</button
				>
			</div>
			<h1>
				{t(config.mode === 'text' ? 'generatorText' : 'generatorFigure', lang)}
			</h1>
			{#if config.mode === 'text'}
				<label for="heart-text">{t('generatorName', lang)}</label><textarea
					id="heart-text"
					class="name-input"
					rows={Math.max(3, config.text.split('\n').length)}
					value={config.text}
					placeholder={t('generatorTextPlaceholder', lang)}
					onfocus={takeOfferedText}
					onmouseup={keepTextTaken}
					oninput={(event) => {
						textTyped = true;
						const value = normalizeText(event.currentTarget.value);
						config.text = value;
						if (event.currentTarget.value !== value)
							event.currentTarget.value = value;
					}}
					autocomplete="off"
					spellcheck="false"></textarea>
				<p class="hint">{t('generatorNameHint', lang, { lines: TEXT_LINES, chars: TEXT_LINE_LENGTH })}</p>
				<div class="examples">
					{#each EXAMPLE_TEXTS as word (word)}<button
							onclick={() => (config.text = word)}>{word}</button
						>{/each}
				</div>
				<h2>{t('generatorFont', lang)}</h2>
				<div class="fonts">
					{#each fonts as [id, key] (id)}<button
							aria-pressed={config.font === id}
							onclick={() => (config.font = id)}
							><img
								src={`${base}/generator/fonts/${id}-sample.svg`}
								width="55"
								height="32"
								alt=""
							/>{t(key, lang)}</button
						>{/each}
					{#if googleChoice}{@const choice = googleChoice}<button
							aria-pressed={config.font === choice}
							onclick={() => (config.font = choice)}
							>{#if googleSample}<svg
									viewBox={googleSample.viewBox}
									width="55"
									height="32"
									aria-hidden="true"
									><path d={googleSample.d} fill="#40573c" fill-rule="evenodd" /></svg
								>{:else}<span class="sample-wait" aria-hidden="true"></span>{/if}<span class="family"
								>{familyName(choice, googleIndex ?? [])}</span
							></button
						>{/if}
				</div>
				<label class="search font-search" for="font-search"
					><SearchIcon size={18} /><input
						id="font-search"
						type="search"
						placeholder={t('generatorFontSearch', lang)}
						aria-label={t('generatorFontSearch', lang)}
						bind:value={fontQuery}
						onfocus={loadIndex}
						oninput={() => (fontLimit = 8)}
					/></label
				>
				{#if fontQuery.trim()}
					{#if indexError}<p role="alert">{t('generatorLoadError', lang)}</p>
						<button class="btn btn-outline" onclick={loadIndex}>{t('generatorRetry', lang)}</button>{/if}
					<div class="font-results">
						{#each fontMatches.slice(0, fontLimit) as family (family[0])}<button
								aria-pressed={config.font === familyChoice(family)}
								onclick={() => (config.font = familyChoice(family))}
								style:font-family={`"${previewFamily(googleFontChoice(family))}", system-ui, sans-serif`}
								>{family[1]}</button
							>{/each}
					</div>
					{#if googleIndex && !fontMatches.length}<p class="search-hint">
							{t('generatorFontNoMatches', lang)}
						</p>{/if}
					{#if fontMatches.length > fontLimit}<button class="more" onclick={() => (fontLimit += 8)}
							>{t('generatorMoreFonts', lang)} ({fontMatches.length})</button
						>{/if}
					<p class="search-hint">{t('generatorFontSearchHint', lang)}</p>
				{/if}
			{:else}
				<label class="search" for="motif-search"
					><SearchIcon size={18} /><input
						id="motif-search"
						type="search"
						placeholder={t('generatorSearch', lang)}
						aria-label={t('generatorSearch', lang)}
						bind:value={query}
						onfocus={() => (wholeWanted = true)}
						oninput={() => (limit = 24)}
					/></label
				>
				{#if loadError}<p role="alert">{t('generatorLoadError', lang)}</p>
					<button class="btn btn-outline" onclick={() => retry++}
						>{t('generatorRetry', lang)}</button
					>{/if}
				<label class="upload"
					><UploadIcon size={15} />{t('generatorUpload', lang)}<input
						type="file"
						accept=".svg,image/svg+xml"
						onchange={(event) => uploadFigure(event.currentTarget)}
					/></label
				>
				{#if uploadError}<p class="search-hint" role="alert">{t('generatorUploadError', lang)}</p>{/if}
				<!-- Shown when it takes focus: past the list's fifty figures, each a stop for the Tab key, to the frames. -->
				<button class="skip-figures" onclick={() => settingsPanel?.focus()}>{t('generatorSkipFigures', lang)}</button>
				<div class="motif-list" bind:this={motifList}>
					{#if query.trim()}<div class="motifs">
							{#each matches.slice(0, limit) as item (item.id)}{@render motifButton(
									item
								)}{/each}
						</div>
						{#if catalogWhole && !matches.length && !found.length && !finding}<p>
								{t('generatorNoMatches', lang)}
							</p>{/if}
						{#if matches.length > limit}<button
								class="more"
								onclick={() => (limit += 24)}
								>{t('generatorMore', lang)} ({matches.length})</button
							>{/if}
						{#if found.length}<h2 class="motif-heading">{t('generatorOpenSets', lang)}</h2>
							<div class="motifs">
								{#each found.slice(0, foundLimit) as item (item.id)}{@render motifButton(
										item
									)}{/each}
							</div>
							{#if found.length > foundLimit}<button
									class="more"
									onclick={() => (foundLimit += 24)}
									>{t('generatorMore', lang)} ({found.length})</button
								>{/if}
						{:else if finding}<p class="search-hint">
								{t('generatorOpenSetsSearching', lang)}
							</p>{/if}
					{:else}{#if chosen}<h2 class="motif-heading">{t('generatorChosen', lang)}</h2>
							<div class="motifs">{@render motifButton(chosen)}</div>{/if}
						{#each groups as { group, items } (group)}<h2 class="motif-heading">
								{t(GROUP_TITLES[group], lang)}
							</h2>
							<div class="motifs">
								{#each items as item (item.id)}{@render motifButton(item)}{/each}
							</div>{/each}
						{#if catalog.length}<p class="search-hint">
								{t('generatorSearchMore', lang)}
							</p>{/if}
					{/if}
				</div>
				{#if credit}<p class="figure-credit">
						{t('generatorFigureBy', lang)}
						<a href={credit.href} target="_blank" rel="noopener">{credit.text}</a>
					</p>{/if}
				<a
					class="credit"
					href={`${base}/generator/SOURCES.txt`}
					target="_blank"
					rel="noopener">{t('generatorLibraries', lang)}</a
				>
			{/if}
			<button class="back-start" onclick={() => chooseMode('start')}
				>← {t('generatorOtherStart', lang)}</button
			>
		</section>
		<section
			class="stage"
			aria-label={t('generatorPreview', lang)}
			aria-busy={busy}
		>
			<span class="eyebrow">{t('generatorPreview', lang)}</span>
			<div class="preview" aria-busy={busy}>
				{#if preview && draggable}<div
						class="heart-art draggable"
						class:dragging={!!dragging}
						role="slider"
						tabindex="0"
						aria-orientation="vertical"
						aria-label={t('generatorPlaceLabel', lang)}
						aria-valuemin={placeRange[0]}
						aria-valuemax={placeRange[1]}
						aria-valuenow={shownPlace}
						onkeydown={nudgePlace}
						onpointerdown={startDrag}
						onpointermove={drag}
						onpointerup={endDrag}
						onpointercancel={endDrag}
					>
						{@html preview}
					</div>{:else if preview}<div
						class="heart-art"
						role="img"
						aria-label={t('generatorPreview', lang) +
							': ' +
							(displayed?.design.name ?? config.text)}
					>
						{@html preview}
					</div>{:else}<div class="heart-art blank" aria-hidden="true">
						{@html blankHeart}
					</div>{/if}
			</div>
			<div class="stage-status" role="status">
				{emptyText
					? t('generatorEmptyText', lang)
					: busy
						? t(refining ? 'generatorRefining' : 'generatorWorking', lang)
						: result
							? t('generatorReady', lang)
							: ''}
			</div>
			{#if busy && !emptyText}<div class="working" aria-hidden="true"><span></span></div>{/if}
			{#if emptyText}<div class="examples start-examples">
					{#each EXAMPLE_TEXTS as word (word)}<button
							onclick={() => (config.text = word)}>{word}</button
						>{/each}
				</div>{/if}
			{#if error}<div class="error" role="alert">{error}</div>{/if}
			{#if result?.hardToCut || paperFault}<div class="warning" role="status">
					{result?.hardToCut ? hardToCutText(result.hardToCut.letters) : paperText(paperFault!)}
					{#if paperFault?.holdsMm}{@const width = paperFault.holdsMm}<button
							class="wider"
							disabled={busy || downloadBusy}
							onclick={() => download(width)}
							><DownloadIcon size={16} />{t('generatorPaperWider', lang, { width: String(width) })}</button
						>{/if}
				</div>{/if}
			{#if draggable && preview}<p class="drag-hint">
					{t('generatorDragFigure', lang)}{#if config.place !== undefined || config.side !== undefined}
						<button class="place-back" onclick={() => ([config.place, config.side] = [undefined, undefined])}>{t('generatorPlaceBack', lang)}</button>{/if}
				</p>{/if}
			<!-- The cutting templates of the heart shown, so the visitor can judge
			     how much cutting a design asks for, and simplify it if need be:
			     one when the two lobes share it. -->
			{#if displayed}{@const shared = lobesShareTemplate(displayed.design.fingers, displayed.design.gridSize)}
				<div class="templates" role="group" aria-label={t('generatorTemplates', lang)}>
					<span class="templates-label">{t('generatorTemplates', lang)}</span>
					<div class="template-row">
						{#each shared ? SHARED_LOBES : BOTH_LOBES as lobe (lobe)}
							<figure class="template">
								<TemplatePreview design={displayed.design} {lobe} size={220} marks={false} />
								<figcaption>{shared ? t('template', lang) : t(lobe === 'left' ? 'templateLeft' : 'templateRight', lang)}</figcaption>
							</figure>
						{/each}
					</div>
				</div>
				{#if difficulty}<p class="difficulty">
						<span class="templates-label">{t('difficulty', lang)}</span>
						<DifficultyDots level={difficulty} {lang} size={10} />
					</p>{/if}
				<p class="cut-note">
					{t('generatorPureWeave', lang)}
				</p>{/if}
		</section>
		<section
			class="panel settings"
			aria-label={t('generatorPersonalise', lang)}
			tabindex="-1"
			bind:this={settingsPanel}
		>
			<h2>{t('generatorPersonalise', lang)}</h2>
			<!-- The strips of a frame on a board, as buttons: the figure's frames on a board, and the letters in the checks. -->
			{#snippet stripButtons()}
				{#if boardStrips}{@const asked = stripCount(config)}{@const strips = asked ?? shownBoard ?? boardStrips.initial}
					<span class="range-label" id="board-strips">{t('generatorStripCount', lang)}</span>
					<div class="strip-choices" role="group" aria-labelledby="board-strips">
						{#each stripChoices(boardStrips) as n (n)}
							<button
								type="button"
								aria-pressed={strips === n}
								onclick={() => {
									if (config.mode === 'figure' && config.style === 'strips') config.strips = n;
									else config.board = n;
								}}>{n} × {n}</button
							>
						{/each}
					</div>
					{#if asked !== undefined && shownBoard !== undefined && shownBoard !== asked}<p class="hint" role="status">
							{t('generatorStripsKept', lang, { asked: String(asked), kept: String(shownBoard) })}
						</p>{/if}
				{/if}
			{/snippet}
			{#if config.mode === 'figure'}
				<h3>{t('generatorChooseTemplate', lang)}</h3>
				<div class="frame-options">
					{#each FIGURE_TEMPLATES as choice (choice.id)}
						<button
							aria-label={frameName(choice.style)}
							aria-pressed={config.style === choice.style}
							title={thumbnails[choice.id]?.failure
								? t('generatorTemplateUnavailable', lang)
								: undefined}
							onclick={() => {
								// The small motifs and equal squares choose their own boards again.
								if (choice.style !== config.style) config.board = undefined;
								config.frame = choice.frame;
								config.style = choice.style;
								config.scale = Math.min(config.scale, largestScale(choice.style));
							}}
						>
							<!-- Until the thumbnail is ready, frames without a circle show a square. -->
							<GeneratorFrameIcon
								frame={circled(choice.style) || choice.style === 'layers' ? choice.frame : 'checkered'}
								design={thumbnails[choice.id]?.result?.design}
								sketch={thumbnails[choice.id]?.sketch}
								{colors}
								unavailable={!!thumbnails[choice.id]?.failure}
							/>
							{#if circled(choice.style)}
								{t('generatorCircle', lang)}<small>{borderLabel(choice.style)}</small>
							{:else}
								{borderLabel(choice.style)}
							{/if}
							{#if thumbnails[choice.id]?.failure}<small class="unavailable-note">{t('generatorFrameUnavailable', lang)}</small>{/if}
						</button>
					{/each}
				</div>
				<!-- Every frame takes the motif's size, up to 100% where the frame has room for it (see largestScale), and all but the board frames, whose squares hold the motif, the space around it. -->
				<label class="range-label" for="motif-size"
					>{t('generatorSize', lang)}<output>{config.scale}%</output></label
				><input
					id="motif-size"
					type="range"
					min="45"
					max={largestScale(config.style)}
					step="1"
					bind:value={config.scale}
				/>
				{#if result?.scale !== undefined && Math.round(result.scale * 100) !== config.scale}<p class="hint" role="status">
						{t('generatorSizeKept', lang, { asked: String(config.scale), kept: String(Math.round(result.scale * 100)) })}
					</p>{/if}
				{@render stripButtons()}
				{#if SPACED_STYLES.includes(config.style)}
					<label class="range-label" for="frame-spacing"
						>{t('generatorSpacing', lang)}<output>{config.spacing}%</output></label
					><input
						id="frame-spacing"
						type="range"
						min="0"
						max="15"
						step="1"
						bind:value={config.spacing}
					/>
				{/if}
			{:else}
				<h3>{t('generatorTextFrame', lang)}</h3>
				<div class="frame-options">
					{#each TEXT_TEMPLATES as choice (choice.id)}
						<button
							aria-pressed={config.textFrame === choice.textFrame && (!choice.cells || config.cells === choice.cells)}
							onclick={() => {
								// The letters in the checks choose their own board again.
								if (choice.textFrame !== config.textFrame) config.board = undefined;
								config.textFrame = choice.textFrame;
								if (choice.cells) config.cells = choice.cells;
							}}
						>
							<GeneratorFrameIcon
								frame={choice.textFrame === 'layers' ? 'circle' : choice.textFrame}
								design={thumbnails[choice.id]?.result?.design}
								sketch={thumbnails[choice.id]?.sketch}
								{colors}
								unavailable={!!thumbnails[choice.id]?.failure}
							/>{choice.cells ? t(cellNames[choice.cells], lang) : t(textFrameNames[choice.textFrame], lang)}
							{#if thumbnails[choice.id]?.failure}<small class="unavailable-note">{t('generatorTextUnavailable', lang)}</small>{/if}
						</button>
					{/each}
				</div>
				{#if CELL_FRAMES.includes(config.textFrame)}
					<label class="range-label" for="text-room"
						>{t('generatorTextSpacing', lang)}<output>{config.room}%</output></label
					><input
						id="text-room"
						type="range"
						min={ROOM_RANGE[0]}
						max={ROOM_RANGE[1]}
						step="1"
						bind:value={config.room}
					/>
				{/if}
				{#if config.textFrame === 'checkered'}<p class="hint">{t('generatorCheckeredHint', lang)}</p>{/if}
				{@render stripButtons()}
			{/if}
			<div class="actions">
				<button
					class="btn btn-primary"
					disabled={!result || busy || downloadBusy}
					onclick={() => download()}
					><DownloadIcon size={18} />{t('generatorDownload', lang)}</button
				>
				<p class="hint">{t(result && printsOneTemplate(result.design) ? 'generatorPaperHintOne' : 'generatorPaperHint', lang)}</p>
				<button
					class="btn btn-outline"
					disabled={!result || busy}
					onclick={save}
					><SaveIcon size={18} />{t('generatorSave', lang)}</button
				>
				<button class="edit-button" disabled={!result || busy} onclick={edit}
					><PencilIcon size={16} />{t('generatorEdit', lang)}</button
				>
				{#if notice}<p role="status" class="notice">{notice}</p>{/if}
			</div>
		</section>
	</main>
	<div class="generator-credit">
		<a
			href="https://cs.au.dk/~gerth/julehjerter/slides.pdf"
			target="_blank"
			rel="noopener">{t('generatorCredits', lang)}</a
		>
		<a href={`${base}/generator/SOURCES.txt`} target="_blank" rel="noopener"
			>{t('generatorSources', lang)}</a
		>
	</div>
{/if}

{#snippet motifButton(item: CatalogItem)}<button
		aria-pressed={config.motif === item.id}
		aria-label={label(item)}
		title={`${label(item)} · ${motifSource(item)}`}
		onclick={() => (config.motif = item.id)}
		><svg viewBox={`0 0 ${item.box} ${item.box}`} aria-hidden="true"
			>{@html item.art}</svg
		><span>{label(item)}</span></button
	>{/snippet}

<style>
	:global(body) {
		background: #f6f5ef;
	}
	.eyebrow {
		text-transform: uppercase;
		letter-spacing: 0.13em;
		font-size: 11px;
		font-weight: 800;
		color: #62745d;
	}
	.workbench {
		display: grid;
		grid-template-columns: 290px minmax(240px, 1fr) 290px;
		gap: 25px;
		max-width: 1510px;
		margin: auto;
		padding: 28px 30px 40px;
		align-items: start;
	}
	.panel {
		background: #fffefa;
		border: 1px solid #dee2d6;
		border-radius: 20px;
		padding: 22px;
		box-shadow: 0 7px 28px #263c2607;
	}
	.panel h1 {
		font-size: 23px;
		line-height: 1.2;
		color: #2f4634;
		margin: 23px 0;
	}
	.panel h2 {
		font-size: 17px;
		margin: 0 0 19px;
		color: #2f4634;
	}
	.panel h3,
	.panel label:not(.search),
	.panel .range-label {
		font-size: 12px;
		font-weight: 800;
		color: #495944;
	}
	.panel h3 {
		margin: 21px 0 11px;
	}
	.mode-tabs,
	.mode-tabs {
		background: #edf0e6;
		padding: 4px;
		border-radius: 11px;
	}
	.mode-tabs button {
		flex: 1;
		border: 0;
		border-radius: 8px;
		background: transparent;
		padding: 9px;
		font-size: 12px;
		color: #607158;
		font-weight: 750;
	}
	.mode-tabs button[aria-pressed='true'] {
		background: #fffefa;
		color: #365943;
		box-shadow: 0 2px 7px #263c2610;
	}
	button {
		cursor: pointer;
	}
	button:disabled {
		cursor: default;
		opacity: 0.45;
	}
	button:focus-visible,
	a:focus-visible,
	input:focus-visible {
		outline: 3px solid #bd942b;
		outline-offset: 3px;
	}
	.search {
		display: flex;
		align-items: center;
		gap: 7px;
		border: 1px solid #d8dece;
		border-radius: 10px;
		padding: 9px;
		color: #64785f;
	}
	.search input {
		min-width: 0;
		width: 100%;
		font-size: 12px;
		background: transparent;
		border: 0;
		outline: none;
	}
	.upload {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		margin-top: 8px;
		font-size: 12px;
		font-weight: 700;
		color: #3f5a3c;
		cursor: pointer;
		border-radius: 6px;
	}
	.upload:hover {
		text-decoration: underline;
	}
	.upload input {
		position: absolute;
		width: 1px;
		height: 1px;
		opacity: 0;
	}
	.upload:focus-within {
		outline: 2px solid #3f5a3c;
		outline-offset: 2px;
	}
	/* Out of sight until the Tab key reaches it. */
	.skip-figures {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}
	.skip-figures:focus-visible {
		position: static;
		width: auto;
		height: auto;
		clip-path: none;
		margin-top: 12px;
		padding: 7px 12px;
		border: 1.5px solid var(--green);
		border-radius: 10px;
		background: #fff;
		color: var(--green);
		font-size: 13px;
		font-weight: 600;
	}
	.settings:focus-visible {
		outline: 3px solid #bd942b;
		outline-offset: 3px;
	}
	.motif-list {
		margin: 15px 0;
		max-height: 485px;
		overflow: auto;
		padding: 2px;
	}
	.motifs {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 7px;
	}
	.panel .motif-heading {
		font-size: 12px;
		font-weight: 800;
		color: #495944;
		margin: 17px 0 9px;
	}
	.panel .motif-heading:first-child {
		margin-top: 0;
	}
	.figure-credit {
		font-size: 11px;
		color: #6c7965;
		margin: 12px 0 0;
	}
	/* The small links keep their look and get a finger's height to press: padding that the margin takes back. */
	.figure-credit a {
		color: inherit;
		display: inline-block;
		padding-block: 7px;
		margin-block: -7px;
	}
	.search-hint {
		font-size: 11px;
		color: #6c7965;
		margin: 14px 0 0;
	}
	.motifs button {
		border: 1px solid #e4e7dc;
		border-radius: 11px;
		background: #fffefa;
		min-width: 0;
		min-height: 78px;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 5px;
		padding: 10px 4px;
		color: #475e45;
	}
	.motifs svg {
		width: 33px;
		height: 33px;
		fill: currentColor;
	}
	.motifs span {
		font-size: 10px;
		max-width: 100%;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.motifs button[aria-pressed='true'],
	.fonts button[aria-pressed='true'],
	.frame-options button[aria-pressed='true'] {
		border-color: #6d8b56;
		background: #edf3e4;
		color: #314a2c;
		box-shadow: inset 0 0 0 1px #6d8b56;
	}
	.more,
	.back-start,
	.edit-button {
		border: 0;
		background: transparent;
		color: #617c51;
		font-size: 12px;
		font-weight: 700;
		padding: 10px 0;
		display: flex;
		align-items: center;
		gap: 7px;
	}
	.credit {
		font-size: 10px;
		color: #6e7867;
		display: inline-block;
		padding-block: 7px;
		margin-block: -7px;
	}
	.back-start {
		border-top: 1px solid #e8eadd;
		margin-top: 18px;
		padding-top: 19px;
	}
	.name-input {
		resize: vertical;
		line-height: 1.3;
		font-size: 27px;
		letter-spacing: 0.03em;
		font-weight: 750;
		width: 100%;
		border: 1px solid #bdcaaa;
		border-radius: 10px;
		padding: 12px;
		margin: 8px 0;
		color: #354c31;
		background: white;
	}
	.hint {
		font-size: 11px;
		color: #6e7868;
		line-height: 1.6;
		margin: 8px 0 13px;
	}
	.examples {
		display: flex;
		gap: 6px;
		margin-bottom: 23px;
	}
	.examples button {
		background: #eef1e6;
		border: 0;
		border-radius: 6px;
		padding: 5px 10px;
		font-size: 11px;
		color: #5c744c;
	}
	.fonts {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 8px;
	}
	.fonts button {
		border: 1px solid #dce2d1;
		background: white;
		border-radius: 10px;
		display: flex;
		flex-direction: column;
		align-items: center;
		padding: 10px;
		gap: 3px;
		color: #4d6243;
		font-size: 11px;
	}
	.fonts img,
	.fonts svg,
	.sample-wait {
		width: 55px;
		height: 32px;
		object-fit: contain;
	}
	.fonts .family {
		max-width: 100%;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.font-search {
		margin-top: 10px;
	}
	.font-results {
		display: flex;
		flex-direction: column;
		gap: 6px;
		margin-top: 8px;
	}
	.font-results button {
		border: 1px solid #dce2d1;
		background: white;
		border-radius: 10px;
		padding: 8px 12px;
		text-align: left;
		font-size: 19px;
		line-height: 1.25;
		color: #354c31;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.font-results button[aria-pressed='true'] {
		border-color: #6d8b56;
		background: #edf3e4;
		box-shadow: inset 0 0 0 1px #6d8b56;
	}
	.stage {
		position: sticky;
		top: 26px;
		display: flex;
		flex-direction: column;
		align-items: center;
		text-align: center;
		padding-top: 28px;
		min-width: 0;
	}
	.preview {
		width: 100%;
		min-height: 340px;
		display: grid;
		place-items: center;
	}
	.heart-art {
		width: 100%;
		max-width: 540px;
		filter: drop-shadow(0 18px 15px #3b483118);
	}
	.heart-art :global(svg) {
		width: 100%;
		height: auto;
		display: block;
	}
	.heart-art.draggable {
		cursor: grab;
		touch-action: none;
		user-select: none;
	}
	.heart-art.dragging {
		cursor: grabbing;
	}
	.drag-hint {
		font-size: 12px;
		color: #66745e;
	}
	.place-back {
		margin-left: 6px;
		padding: 0;
		border: 0;
		background: none;
		color: #4c6542;
		font: inherit;
		font-weight: 700;
		text-decoration: underline;
		cursor: pointer;
	}
	.heart-art.blank {
		opacity: 0.55;
	}
	.start-examples {
		justify-content: center;
		margin: 10px 0 0;
	}
	.stage-status {
		font-size: 13px;
		font-weight: 700;
		color: #4c6542;
		min-height: 22px;
	}
	/* While the cuts are found: a bar running under the status, so a long wait is seen. */
	.working {
		width: min(240px, 60%);
		height: 4px;
		margin: 2px auto 10px;
		border-radius: 2px;
		background: #e3e8dc;
		overflow: hidden;
	}
	.working span {
		display: block;
		width: 35%;
		height: 100%;
		border-radius: 2px;
		background: #4c6542;
		animation: working 1.2s ease-in-out infinite;
	}
	@keyframes working {
		from { transform: translateX(-100%); }
		to { transform: translateX(290%); }
	}
	@media (prefers-reduced-motion: reduce) {
		.working span { animation: none; width: 100%; opacity: .5; }
	}
	.templates {
		width: 100%;
		max-width: 540px;
		margin: 18px 0 8px;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 6px;
	}
	.templates-label {
		font-size: 11px;
		font-weight: 700;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: #66745e;
	}
	.template-row {
		display: flex;
		justify-content: center;
		gap: 12px;
		width: 100%;
	}
	.template {
		margin: 0;
		flex: 0 1 220px;
		min-width: 0;
		background: #fffdf8;
		border: 1px solid #e3e0d4;
		border-radius: 12px;
	}
	.template :global(svg) {
		width: 100%;
		height: auto;
		display: block;
	}
	.template figcaption {
		font-size: 11px;
		color: #66745e;
		padding-bottom: 8px;
	}
	.difficulty {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 10px;
		margin: 6px 0 2px;
	}
	.cut-note {
		font-size: 12px;
		color: #66745e;
		line-height: 1.7;
		max-width: 350px;
	}
	.error,
	.warning {
		background: #fbefe5;
		border: 1px solid #e0cbb2;
		color: #7a4e30;
		border-radius: 12px;
		padding: 16px;
		font-size: 13px;
		line-height: 1.6;
		max-width: 420px;
	}
	.warning .wider {
		display: flex;
		align-items: center;
		gap: 6px;
		width: fit-content;
		min-height: 24px;
		margin: 10px auto 0;
		padding: 0;
		border: 0;
		background: none;
		color: inherit;
		font: inherit;
		font-weight: 700;
		text-decoration: underline;
		cursor: pointer;
	}
	.warning .wider:disabled {
		opacity: 0.6;
		cursor: default;
	}

	.range-label {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin: 22px 0 8px;
	}
	.range-label output {
		font-size: 11px;
		color: #6b7a5d;
	}
	/* A finger's height to drag by, in the room it had: the track stays in the middle. */
	input[type='range'] {
		width: 100%;
		min-height: 24px;
		margin-block: -4px;
		accent-color: #7a8d4d;
	}
	.frame-options {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 8px;
	}
	.frame-options button {
		border: 1px solid var(--line);
		border-radius: 10px;
		background: var(--cream);
		padding: 9px 3px;
		color: var(--ink);
		font: inherit;
		font-size: 12px;
		cursor: pointer;
	}
	.frame-options small {
		display: block;
		font-size: 10px;
		color: var(--ink-light);
		margin-top: 2px;
	}
	.frame-options button:hover {
		border-color: var(--green);
	}
	.frame-options .unavailable-note {
		color: #9a6a52;
	}
	/* The strips per side, as the Escher tab offers its sizes. */
	.strip-choices {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 6px;
	}
	.strip-choices button {
		padding: 7px 0;
		border: 1px solid var(--line);
		border-radius: 8px;
		background: var(--cream);
		color: var(--ink);
		font: inherit;
		font-size: 12px;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
		cursor: pointer;
	}
	.strip-choices button:hover {
		border-color: var(--green);
	}
	.strip-choices button:focus-visible {
		outline: 2px solid var(--green);
		outline-offset: 2px;
	}
	.strip-choices button[aria-pressed='true'] {
		border-color: #6d8b56;
		background: #edf3e4;
		color: #314a2c;
		box-shadow: inset 0 0 0 1px #6d8b56;
	}
	.frame-options button:focus-visible {
		outline: 2px solid var(--green);
		outline-offset: 3px;
	}

	.actions {
		border-top: 1px solid #e3e7d9;
		margin-top: 24px;
		padding-top: 0;
	}
	.actions .btn {
		width: 100%;
		margin-top: 13px;
		font-size: 12px;
		min-height: 43px;
		justify-content: center;
	}
	.notice {
		font-size: 12px;
		line-height: 1.6;
		color: #4d7145;
	}
	.generator-credit {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 8px 20px;
		max-width: 1100px;
		text-align: center;
		margin: 0 auto 30px;
		padding: 0 25px;
	}
	.generator-credit a {
		color: #6a7264;
		font-size: 10px;
		text-decoration: none;
		display: inline-block;
		padding-block: 6px;
		margin-block: -6px;
	}
	@media (min-width: 1150px) {
		.library {
			position: sticky;
			top: 25px;
		}
		.settings {
			position: sticky;
			top: 25px;
		}
	}
	@media (max-width: 1150px) {
		.workbench {
			grid-template-columns: 250px minmax(220px, 1fr);
			gap: 20px;
			padding: 24px 20px;
		}
		.library {
			grid-column: 1;
			grid-row: 1 / span 2;
		}
		.stage {
			grid-column: 2;
			grid-row: 1;
			position: static;
		}
		.settings {
			grid-column: 2;
			grid-row: 2;
		}
		.preview {
			min-height: 270px;
			max-height: 400px;
		}
		.heart-art {
			max-width: 400px;
		}
		.settings .actions {
			display: grid;
			grid-template-columns: 1fr;
		}
	}
	@media (max-width: 650px) {
		.workbench {
			display: flex;
			flex-direction: column;
			padding: 12px 14px;
			gap: 14px;
		}
		.stage {
			order: 0;
			width: 100%;
			padding-top: 14px;
		}
		.stage .eyebrow {
			display: none;
		}
		.preview {
			min-height: 0;
			height: 270px;
		}
		.heart-art {
			max-width: 285px;
		}
		.stage-status {
			font-size: 12px;
		}
		.templates {
			margin-top: 12px;
		}
		.template {
			flex-basis: 150px;
		}
		.cut-note {
			font-size: 11px;
			margin: 7px 12px;
		}
		.library {
			order: 1;
			width: 100%;
			padding: 18px;
		}
		.settings {
			order: 2;
			width: 100%;
			padding: 18px;
		}
		.motifs {
			grid-template-columns: repeat(4, 1fr);
		}
		.motif-list {
			max-height: 270px;
		}
		.panel h1 {
			font-size: 21px;
			margin: 17px 0;
		}
	}
</style>
