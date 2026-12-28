<!--
  "Statistik 2026" / the season's favourite hearts, linked from the about page: every heart of the gallery
  packed into one big heart that hangs in the winter scene, its area the number of times it was downloaded
  or opened. A third view puts the two against each other. Under it, what visitors made themselves (OwnDesigns). The numbers and places are in
  $lib/data/statistics-2026.json ($lib/statistics), the drawings, names and levels the gallery's own.

  Same shape as MathsPage.svelte: the addresses sit OUTSIDE the [[lang=lang]] tree, and the root layout
  supplies the <meta name="description"> (statisticsMetaDescription).

  A heart keeps its place between downloads and views and only grows or shrinks: moving a hundred hearts
  hid how little their sizes change.
-->
<script lang="ts">
	import OwnDesigns from '$lib/components/OwnDesigns.svelte';
	import DifficultyDots from '$lib/components/DifficultyDots.svelte';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import Scene from '$lib/components/Scene.svelte';
	import { loadPaperHeart } from '$lib/components/loadPaperHeart';
	import { ToggleGroup, ToggleGroupItem } from '$lib/components/ui/toggle-group';
	import heartCards from '$lib/data/heart-cards.json';
	import { t, type Language } from '$lib/i18n';
	import { heartHref } from '$lib/i18n/routes';
	import { pageTitle } from '$lib/seo';
	import type { StatisticsHearts } from '$lib/statistics/load';
	import {
		MIN_VIEWS,
		PLOT,
		STATISTICS,
		downloadShare,
		placeHeart,
		plotX,
		plotY,
		type HeartStatistics,
		type StatisticsMode
	} from '$lib/statistics/statistics';
	import { LEVELS, LEVEL_LABEL_KEYS, type DifficultyLevel } from '$lib/utils/difficulty';
	import { heartName, type Named } from '$lib/utils/heartName';
	import { pairAttributes } from '$lib/utils/palette';

	interface Props extends StatisticsHearts {
		lang: Language;
	}

	let { lang, markup, designs }: Props = $props();

	const CARDS = heartCards as Record<string, Named & { difficulty: DifficultyLevel }>;
	const { first, last } = STATISTICS;
	// The order of the tab key, and of a screen reader.
	const hearts = [...STATISTICS.hearts].sort((a, b) => b.downloads - a.downloads);

	let mode = $state<StatisticsMode>('downloads');
	let level = $state<DifficultyLevel | null>(null);
	let tip = $state<{ heart: HeartStatistics; x: number; y: number } | null>(null);
	let tipWidth = $state(0);
	let tipHeight = $state(0);

	const MODES = [
		{ value: 'downloads', label: 'statisticsDownloads', note: 'statisticsDownloadsNote' },
		{ value: 'views', label: 'statisticsViews', note: 'statisticsViewsNote' },
		{ value: 'compare', label: 'statisticsCompare', note: 'statisticsCompareNote' }
	] as const;
	let note = $derived(MODES.find((option) => option.value === mode)!.note);

	const number = (n: number) => n.toLocaleString(lang === 'en' ? 'en-GB' : 'da-DK');
	const day = (iso: string, year = false) =>
		new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'da-DK', {
			day: 'numeric',
			month: 'long',
			year: year ? 'numeric' : undefined,
			timeZone: 'UTC'
		}).format(new Date(iso));

	// PaperHeartSVG's readonly heart is a 400 px square with the heart's box in the middle. R is half
	// the side of the heart's square in it, and MIDDLE how far down that square has its middle.
	const R = 112.43;
	const MIDDLE = 200 + 0.1464 * R;
	const outline = (() => {
		const at = (u: number, v: number) =>
			`${(200 + (u - v) * Math.SQRT1_2 * R).toFixed(1)} ${(MIDDLE + (u + v) * Math.SQRT1_2 * R).toFixed(1)}`;
		return `M ${at(1, 1)} L ${at(-1, 1)} A ${R} ${R} 0 0 1 ${at(-1, -1)} A ${R} ${R} 0 0 1 ${at(1, -1)} Z`;
	})();

	function transform(heart: HeartStatistics, view: StatisticsMode): string {
		const { x, y, r } = placeHeart(heart, view);
		return `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${(r / R).toFixed(4)}) translate(-200px, ${(-MIDDLE).toFixed(2)}px)`;
	}

	const tooFew = (heart: HeartStatistics) => heart.views < MIN_VIEWS;

	function label(heart: HeartStatistics): string {
		const card = CARDS[heart.id]!;
		return `${heartName(card, lang)}: ${number(heart.downloads)} ${t('statisticsTimesDownloaded', lang)}, ${number(heart.views)} ${t('statisticsTimesOpened', lang)}, ${t(LEVEL_LABEL_KEYS[card.difficulty], lang)}`;
	}

	/** In the comparison the hearts lie over each other: the one pointed at comes to the front. */
	function enter(event: PointerEvent) {
		const item = event.currentTarget as Element;
		const group = item.parentNode!;
		// Moving it makes the browser report the pointer entering it again; moving it every time would
		// go on for ever and swallow the click.
		if (mode === 'compare' && group.lastElementChild !== item) group.append(item);
	}

	function focus(event: FocusEvent, heart: HeartStatistics) {
		const item = event.currentTarget as Element;
		if (!item.matches(':focus-visible')) return;
		const box = item.getBoundingClientRect();
		tip = { heart, x: box.right - 10, y: box.top + box.height / 2 };
	}

	const hide = () => (tip = null);
</script>

<svelte:head>
	<title>{pageTitle('statistics', lang)}</title>
</svelte:head>

<svelte:window onscroll={hide} />

<PageHeader {lang} active="about" />

<main id="main-content" tabindex="-1">
<Scene class="statistics">
	<div class="stage">
		<div class="text">
			<h1>{t('statisticsTitle', lang)}</h1>
			<p>{t('statisticsLead', lang, { count: hearts.length, from: day(first), to: day(last, true) })}</p>
			<div class="segmented">
				<ToggleGroup
					type="single"
					role="radiogroup"
					aria-label={t('statisticsShow', lang)}
					bind:value={
						() => mode,
						(value) => {
							if (value) mode = value as StatisticsMode;
							hide();
						}
					}
				>
					{#each MODES as option (option.value)}
						<ToggleGroupItem value={option.value}>{t(option.label, lang)}</ToggleGroupItem>
					{/each}
				</ToggleGroup>
			</div>
			<p aria-live="polite">{t(note, lang, { min: MIN_VIEWS })}</p>
			<div class="levels" role="group" aria-label={t('statisticsOneLevel', lang)}>
				{#each LEVELS as step (step)}
					<button
						type="button"
						class="pill"
						aria-pressed={level === step}
						onclick={() => (level = level === step ? null : step)}
					>
						<DifficultyDots level={step} {lang} decorative />
						{t(LEVEL_LABEL_KEYS[step], lang)}
					</button>
				{/each}
			</div>
		</div>

		<svg class="drawing" class:compare={mode === 'compare'} viewBox="0 0 1000 930" role="group" aria-label={t('statisticsTitle', lang)}>
			<!-- The ribbon is cut from the same paper as the heart in the middle, the most downloaded. -->
			<g {...pairAttributes(hearts[0]!.id)}>
				<rect class="ribbon" x="474" y="-900" width="52" height="1200" />
			</g>
			<g class="axes" aria-hidden="true">
				<rect class="card" x="-20" y="-20" width="1040" height="970" rx="16" />
				<text x="8" y={PLOT.top - 12}>{t('statisticsShareAxis', lang)}</text>
				{#each [0, 10, 20, 30, 40] as share (share)}
					<line x1={PLOT.left} x2={PLOT.right} y1={plotY(share)} y2={plotY(share)} />
					<text x={PLOT.left - 10} y={plotY(share) + 5} text-anchor="end">{share}</text>
				{/each}
				{#each [50, 100, 200, 500, 1000, 2000, 5000] as views (views)}
					<text x={plotX(views)} y={PLOT.bottom + 36} text-anchor="middle">{number(views)}</text>
				{/each}
				<text x={(PLOT.left + PLOT.right) / 2} y={PLOT.bottom + 66} text-anchor="middle">{t('statisticsViewsAxis', lang)}</text>
			</g>
			<g class="hearts">
				{#each hearts as heart (heart.id)}
					{@const off = mode === 'compare' && tooFew(heart)}
					{@const pair = pairAttributes(heart.id)}
					<a
						class="item"
						class:off
						class:dim={level !== null && CARDS[heart.id]!.difficulty !== level}
						href={heartHref(heart.id, lang)}
						aria-label={label(heart)}
						tabindex={off ? -1 : undefined}
						data-pair={pair['data-pair']}
						style="{pair.style} transform: {transform(heart, mode)};"
						onpointerenter={enter}
						onpointermove={(event) => (tip = { heart, x: event.clientX, y: event.clientY })}
						onpointerleave={hide}
						onfocus={(event) => focus(event, heart)}
						onblur={hide}
					>
						{#if markup}
							<!-- svelte-ignore hydration_html_changed -->
							{@html markup[heart.id]}
						{:else if designs?.[heart.id]}
							{@const design = designs[heart.id]!}
							{#await loadPaperHeart() then { default: Paper }}
								<Paper
									readonly
									idPrefix="stat-{heart.id}"
									initialFingers={design.fingers}
									initialGridSize={design.gridSize}
									initialWeaveParity={design.weaveParity ?? 0}
									size={400}
								/>
							{/await}
						{/if}
						<path class="edge" d={outline} vector-effect="non-scaling-stroke" />
					</a>
				{/each}
			</g>
		</svg>
	</div>
</Scene>
<OwnDesigns {lang} />
</main>

{#if tip}
	{@const card = CARDS[tip.heart.id]!}
		<div
			class="tip"
			aria-hidden="true"
			bind:offsetWidth={tipWidth}
			bind:offsetHeight={tipHeight}
			style:left="max(8px, min({tip.x + 16}px, calc(100vw - {tipWidth + 16}px)))"
			style:top="max(8px, min({tip.y + 16}px, calc(100vh - {tipHeight + 8}px)))"
		>
			<span class="name">{heartName(card, lang)}</span>
			<span><b>{number(tip.heart.downloads)}</b> {t('statisticsTimesDownloaded', lang)}</span>
			<span><b>{number(tip.heart.views)}</b> {t('statisticsTimesOpened', lang)}</span>
			{#if !tooFew(tip.heart)}
				<span><b>{Math.round(downloadShare(tip.heart))}</b> {t('statisticsPerHundred', lang)}</span>
			{/if}
			{#if tip.heart.added}
				<span>{t('statisticsAdded', lang, { day: day(tip.heart.added) })}</span>
			{/if}
			<DifficultyDots level={card.difficulty} {lang} />
		</div>
{/if}

<style>
	:global(.scene.statistics) {
		display: flex;
		min-height: calc(100svh - var(--nav-height));
	}

	/* The big heart takes the sky's place; behind the text the stars and the snow only got in the way. */
	:global(.statistics #stars),
	:global(.statistics #snowflakes) {
		display: none;
	}

	.stage {
		display: grid;
		grid-template-columns: 310px minmax(0, 1fr);
		align-content: start;
		gap: 48px;
		box-sizing: border-box;
		width: 100%;
		max-width: 1500px;
		margin: 0 auto;
		padding: 64px 80px 130px;
	}

	.text {
		padding-top: 32px;
	}

	h1 {
		margin: 0 0 20px;
		font-size: 46px;
		line-height: 1.08;
		color: var(--deep);
		text-wrap: balance;
	}

	p {
		margin: 0 0 22px;
		font-size: 16px;
		line-height: 1.6;
		color: var(--muted-on-sky);
	}

	.segmented {
		margin-bottom: 22px;
	}

	.segmented :global([data-slot='toggle-group']) {
		width: 100%;
	}

	.segmented :global([data-slot='toggle-group-item']) {
		min-height: 40px;
		font-size: 14px;
	}

	.levels {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}

	.levels .pill {
		min-height: 34px;
	}

	.levels .pill[aria-pressed='true'] {
		border-color: var(--green);
		box-shadow: inset 0 0 0 1px var(--green);
	}

	/* As large as the window leaves room for beside the text. */
	.drawing {
		display: block;
		justify-self: center;
		width: min(100%, calc((100svh - 170px) * 1.0753));
		min-width: min(100%, 560px);
		height: auto;
		overflow: visible;
	}

	.ribbon {
		fill: var(--paper-right);
	}

	.hearts {
		filter: drop-shadow(0 6px 7px var(--shadow-color-hover));
	}

	.item {
		outline: none;
		box-shadow: none;
		transition: transform 0.9s cubic-bezier(0.5, 0, 0.15, 1), opacity 0.4s;
	}

	/* The heart is an SVG in the SVG: it keeps its own 400 px whatever its component says of its width. */
	.item > :global(svg) {
		width: 400px;
		height: 400px;
		max-width: none;
	}

	/* A heart drawn while prerendering cannot repaint itself, so it follows the site's papers here (HangingHeart). */
	.item :global(.paper-l) {
		fill: var(--paper-left);
	}

	.item :global(.paper-r) {
		fill: var(--paper-right);
	}

	.item.dim.dim {
		--paper-left: #c5d3c1;
		--paper-right: #afc2b0;
	}

	.item.off {
		opacity: 0;
		pointer-events: none;
	}

	.edge {
		fill: transparent;
		stroke: rgb(var(--deep-rgb) / 0.16);
	}

	.dim .edge {
		stroke: none;
	}

	.item:hover .edge {
		stroke: var(--deep);
		stroke-width: 2.5px;
	}

	.item:focus-visible .edge {
		stroke: var(--blue);
		stroke-width: 4px;
	}

	.axes {
		opacity: 0;
		transition: opacity 0.5s;
	}

	.compare .axes {
		opacity: 1;
	}

	.card {
		fill: var(--page);
		stroke: var(--line);
	}

	.axes line {
		stroke: var(--line);
	}

	.axes text {
		font-size: 16px;
		fill: var(--muted);
	}

	.tip {
		position: fixed;
		z-index: 40;
		display: flex;
		flex-direction: column;
		gap: 2px;
		width: max-content;
		max-width: 270px;
		padding: 12px 16px;
		border: 1px solid var(--line);
		border-radius: 12px;
		background: var(--white);
		box-shadow: var(--shadow-panel);
		color: var(--muted);
		font-size: 14px;
		line-height: 1.5;
		pointer-events: none;
	}

	.tip .name {
		color: var(--deep);
		font-size: 16px;
		font-weight: 600;
	}

	.tip b {
		color: var(--ink);
		font-weight: 600;
		font-variant-numeric: tabular-nums;
	}

	@media (max-width: 999px) {
		.stage {
			grid-template-columns: minmax(0, 1fr);
			gap: 28px;
			padding: 28px 20px 170px;
		}

		.text {
			max-width: 620px;
			padding-top: 0;
		}

		h1 {
			font-size: 36px;
		}

		.drawing {
			width: 100%;
			max-width: 720px;
		}

		/* The text stands between the heart and the top of the page. */
		.ribbon {
			display: none;
		}

		.axes text {
			font-size: 24px;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.item,
		.axes {
			transition: none;
		}
	}
</style>
