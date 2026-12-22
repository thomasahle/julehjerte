<!--
  The weaving film on a heart's page: the heart being cut, woven and hung, in 3D, as a
  recording the visitor can play, scrub and look around in.

  The recording (static/weave/<id>.jhb) is a simulation of the paper made offline
  (scripts/weave); the player that draws it (static/weave/film.js) and three.js are fetched
  with it, in the background by the heart's page (HeartStage) or at the latest when this view
  is first shown ($lib/weave/film). The film never waits for the recording: shown before it has
  arrived, it is the one worked out in the browser, and the recording is used the next time.
  While another view is on the stage the film stays as it is, paused and out of sight (`shown`),
  so coming back shows the same moment at once; after going on to another page and back it is
  opened again at that moment. A heart without a recording (a visitor's own, or one the
  simulator has not made) gets a film worked out in the browser from its cuts, with the same
  steps and simpler movements ($lib/weave/sketch).

  The heart lies on the page itself, with nothing behind it but its own shadow, as the page's
  other hearts do. Under it are play, on to the next step, the position, the speed and full screen, and the player
  keeps the heart clear of them (`insets`). The step and what happens in it are written out for
  screen readers only.
  The two papers have the colours the heart has on the page: the header's pair, or the heart's
  own pair in colourful mode, and they follow it when it changes. The film reads them where the
  page's hearts do, from --paper-left / --paper-right, and the captions name the strips by them
  ($lib/weave/papers).

  A drag turns the view (two fingers or shift: move it; pinch: zoom; a double click puts it
  back). Outside full screen a finger moving up or down scrolls the page, and the wheel zooms
  only with ctrl or cmd, so the film never traps the page's scrolling.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import ChevronsRightIcon from '@lucide/svelte/icons/chevrons-right';
	import MaximizeIcon from '@lucide/svelte/icons/maximize';
	import MinimizeIcon from '@lucide/svelte/icons/minimize';
	import PauseIcon from '@lucide/svelte/icons/pause';
	import PlayIcon from '@lucide/svelte/icons/play';
	import { t, type Language } from '$lib/i18n';
	import { DEFAULT_COLORS } from '$lib/stores/colors';
	import type { HeartDesign } from '$lib/types/heart';
	import { pairAttributes } from '$lib/utils/palette';
	import {
		canPlayWeaveFilm,
		createWeaveFilm,
		keepWeaveFilmPlace,
		preloadWeaveFilm,
		weaveFilmPlace,
		weaveFilmSeconds,
		weaveRecordingReady,
		type WeaveFilmEntry,
		type WeaveFilmPlayer,
		type WeaveStep
	} from '$lib/weave/film';
	import { paperNumber, paperWords, parsePaper, type Rgb } from '$lib/weave/papers';
	import { stepWords } from '$lib/weave/words';

	interface Props {
		/** The heart's id: its recording is static/weave/<id>.jhb. */
		id: string;
		/** The heart's recording; without one the film is worked out here from `design`. */
		entry: WeaveFilmEntry | null;
		design: HeartDesign | null;
		lang: Language;
		/** False while another view is on the stage: the film is kept, paused and out of sight, so coming back shows it at once. */
		shown?: boolean;
	}

	let { id, entry, design, lang, shown = true }: Props = $props();

	// The simulator's red half is the heart's right-hand paper, its white half the left-hand one.
	interface Papers {
		red: Rgb;
		white: Rgb;
	}
	const DEFAULT_PAPERS: Papers = {
		red: parsePaper(DEFAULT_COLORS.right) ?? [185, 19, 19],
		white: parsePaper(DEFAULT_COLORS.left) ?? [255, 255, 255]
	};
	// The simulated weaving is slow and careful; shown this many times faster it keeps the pace
	// of the cutting before it and the hanging after it.
	const WEAVE_PACE = 2.5;
	const SPEEDS = [1, 2, 4, 0.5];

	let stage: HTMLDivElement;
	let canvas: HTMLCanvasElement;
	let bar = $state<HTMLDivElement>();

	let status = $state<'loading' | 'ready' | 'failed' | 'no3d'>('loading');
	let steps = $state<WeaveStep[]>([]);
	let stepIndex = $state(0);
	let time = $state(0);
	let total = $state(0);
	let playing = $state(false);
	let speed = $state(SPEEDS[0]);
	let fullscreen = $state(false);
	let canFullscreen = $state(false);

	let papers = $state<Papers>(DEFAULT_PAPERS);

	let player: WeaveFilmPlayer | null = null;
	/** Whether the film shown is the heart's recording. */
	let recorded = false;
	/** The recording arrived and could not be read: the film is worked out from the cuts for the rest of the visit. */
	let unreadable = false;
	let gone = false;
	/** Whether the film goes on playing when it comes back into view. */
	let resume = false;
	/** The waiting bar only shows when the film takes a while: with everything fetched it is a flash. */
	let slow = $state(false);

	let paperNames = $derived(paperWords(papers.red, papers.white, lang));
	let words = $derived(steps[stepIndex] ? stepWords(steps[stepIndex], lang, paperNames) : null);

	/** The papers as the page has them now, to the film too if they are new. */
	function readPapers() {
		const style = getComputedStyle(stage);
		const red = parsePaper(style.getPropertyValue('--paper-right')) ?? DEFAULT_PAPERS.red;
		const white = parsePaper(style.getPropertyValue('--paper-left')) ?? DEFAULT_PAPERS.white;
		if (String(red) === String(papers.red) && String(white) === String(papers.white)) return;
		papers = { red, white };
		player?.papers(paperNumber(red), paperNumber(white));
	}

	const clock = (seconds: number) =>
		`${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

	async function load() {
		status = 'loading';
		slow = false;
		setTimeout(() => (slow = true), 600);
		// The recording if it is already here; the film never waits for it. Until it has arrived
		// (the page fetches it in the background) the film is worked out here from the cuts.
		const kept = entry && !unreadable && canPlayWeaveFilm(true) ? weaveRecordingReady(id, entry) : null;
		if (!canPlayWeaveFilm(!!kept) || (!kept && !design)) {
			status = 'no3d';
			return;
		}
		if (entry && !kept && !unreadable) preloadWeaveFilm(id, entry);
		recorded = !!kept;
		const drawn = design;
		const recording = kept
			? Promise.resolve(kept)
			: import('$lib/weave/sketch').then(({ designLines, sketchFilm }) =>
					sketchFilm(designLines(drawn!), drawn!.weaveParity ?? 0, WEAVE_PACE)
				);
		// Silenced here, heard below: the player may fail first.
		recording.catch(() => {});
		// A player from before a recording that did not arrive is kept: its canvas takes no second one.
		if (!player) {
			try {
				const made = await createWeaveFilm(
					canvas,
					stage,
					{
						step: (index) => (stepIndex = index),
						time: (seconds) => (time = seconds),
						playing: (now) => (playing = now)
					},
					{ red: paperNumber(papers.red), white: paperNumber(papers.white), weave: WEAVE_PACE }
				);
				if (gone) return made.destroy();
				player = made;
				// The colours may have changed while the player was on its way.
				made.papers(paperNumber(papers.red), paperNumber(papers.white));
			} catch {
				// No WebGL, or the player itself did not arrive.
				if (!gone) status = navigator.onLine === false ? 'failed' : 'no3d';
				return;
			}
		}
		const made = player;
		try {
			const film = await made.open(await recording);
			if (!film || gone) return;
			steps = film.steps;
			total = film.total;
			made.speed(speed);
			status = 'ready';
			// Back from another view: the film goes on from where it was left, playing or not.
			const left = weaveFilmPlace(id);
			const seconds = left ? weaveFilmSeconds(left, film, recorded) : 0;
			if (seconds > 0 && seconds < film.total) made.seek(seconds);
			const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
			const play = !still && (left?.playing ?? true);
			if (shown) made.play(play);
			else resume = play;
		} catch {
			if (gone) return;
			// A recording that was not read as it was written (damaged on the way, or a browser that reads it
			// otherwise than the packer wrote it): the film worked out from the cuts, as before it arrives.
			if (recorded && design && !unreadable) {
				unreadable = true;
				return load();
			}
			status = 'failed';
		}
	}

	/** Where the film is now, for coming back to. */
	function place() {
		const start = steps[stepIndex]?.start ?? 0;
		const end = steps[stepIndex + 1]?.start ?? total;
		return {
			seconds: time,
			playing,
			recorded,
			step: stepIndex,
			into: end > start ? Math.min(1, Math.max(0, (time - start) / (end - start))) : 0,
			steps: steps.length,
			total
		};
	}

	onMount(() => {
		canFullscreen = document.fullscreenEnabled === true;
		const onFullscreen = () => (fullscreen = document.fullscreenElement === stage);
		document.addEventListener('fullscreenchange', onFullscreen);
		// The header's colours and the colourful mode both reach the page through <html>'s class
		// and variables (src/routes/+layout.svelte, $lib/stores/colorMode).
		readPapers();
		const onColours = new MutationObserver(readPapers);
		onColours.observe(document.documentElement, {
			attributes: true,
			attributeFilter: ['class', 'style']
		});
		void load();
		return () => {
			gone = true;
			if (status === 'ready') keepWeaveFilmPlace(id, place());
			onColours.disconnect();
			document.removeEventListener('fullscreenchange', onFullscreen);
			player?.destroy();
			player = null;
		};
	});

	// Another view takes the stage: the film stops where it is, and goes on when it is back.
	let wasShown = true;
	$effect(() => {
		const now = shown;
		if (now === wasShown) return;
		wasShown = now;
		if (!now) {
			resume = playing;
			player?.play(false);
		} else if (resume) {
			player?.play(true);
		}
	});

	// The heart is kept clear of the transport, whatever its height is.
	$effect(() => {
		if (status !== 'ready' || !bar) return;
		const bottom = bar;
		const tell = () => player?.insets(0, bottom.offsetHeight + 8);
		const observer = new ResizeObserver(tell);
		observer.observe(bottom);
		tell();
		return () => observer.disconnect();
	});

	function nextSpeed() {
		speed = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length];
		player?.speed(speed);
	}

	function toggleFullscreen() {
		if (document.fullscreenElement) void document.exitFullscreen();
		else void stage.requestFullscreen().catch(() => {});
	}
</script>

<div class="film" class:is-away={!shown} class:is-fullscreen={fullscreen} bind:this={stage} {...pairAttributes(id)}>
	<!-- The canvas takes the keyboard itself (arrows turn, + and − zoom, space plays). -->
	<canvas
		bind:this={canvas}
		class:is-ready={status === 'ready'}
		tabindex={status === 'ready' ? 0 : -1}
		aria-label={t('weaveCanvasLabel', lang)}
	></canvas>

	{#if status === 'ready' && words}
		<p class="sr-only" aria-live="polite">
			{t('weaveStepOf', lang, { n: stepIndex + 1, total: steps.length })}: {words.title}. {words.text}
		</p>

		<div class="film-bar" bind:this={bar}>
			<button type="button" aria-label={t(playing ? 'weavePause' : 'weavePlay', lang)} onclick={() => player?.toggle()}>
				{#if playing}
					<PauseIcon size={18} fill="currentColor" aria-hidden="true" />
				{:else}
					<PlayIcon size={18} fill="currentColor" aria-hidden="true" />
				{/if}
			</button>
			<button type="button" aria-label={t('weaveNextStep', lang)} title={t('weaveNextStep', lang)} onclick={() => player?.step(1)}>
				<ChevronsRightIcon size={20} aria-hidden="true" />
			</button>
			<span class="film-clock">{clock(time)} / {clock(total)}</span>
			<input
				type="range"
				min="0"
				max={total}
				step="0.05"
				value={time}
				style="--played: {total ? (time / total) * 100 : 0}%"
				aria-label={t('weavePosition', lang)}
				aria-valuetext={`${clock(time)} / ${clock(total)}`}
				oninput={(event) => player?.seek(Number(event.currentTarget.value))}
			/>
			<button type="button" aria-label={`${t('weaveSpeed', lang)}: ${speed}×`} onclick={nextSpeed}>
				{speed === 0.5 ? '½' : speed}×
			</button>
			{#if canFullscreen}
				<button
					type="button"
					aria-label={t(fullscreen ? 'weaveExitFullscreen' : 'weaveFullscreen', lang)}
					onclick={toggleFullscreen}
				>
					{#if fullscreen}
						<MinimizeIcon size={18} aria-hidden="true" />
					{:else}
						<MaximizeIcon size={18} aria-hidden="true" />
					{/if}
				</button>
			{/if}
		</div>
	{:else if status === 'loading' && slow}
		<div class="film-wait" role="status">
			<progress aria-label={t('weaveLoading', lang)}></progress>
		</div>
	{:else if status === 'failed'}
		<div class="film-wait" role="alert">
			<p>{t('weaveLoadError', lang)}</p>
			<button type="button" class="film-retry" onclick={load}>{t('generatorRetry', lang)}</button>
		</div>
	{:else if status === 'no3d'}
		<div class="film-wait" role="alert">
			<p>{t('weaveNo3d', lang)}</p>
		</div>
	{/if}
</div>

<style>
	.film {
		position: absolute;
		inset: 0;
		color: var(--ink);
	}

	/* Out of sight but still laid out, so the picture keeps its size. */
	.film.is-away {
		visibility: hidden;
	}

	/* On its own the film has no page behind it: the page's ground. */
	.film.is-fullscreen {
		background: var(--sky);
	}

	.is-fullscreen .film-bar {
		margin: 12px;
	}

	canvas {
		position: absolute;
		inset: 0;
		display: block;
		width: 100%;
		height: 100%;
		touch-action: pan-y;
		cursor: grab;
		opacity: 0;
		transition: opacity 0.3s;
	}

	canvas.is-ready {
		opacity: 1;
	}

	canvas:active {
		cursor: grabbing;
	}

	.is-fullscreen canvas {
		touch-action: none;
	}

	canvas:focus-visible {
		border-radius: 12px;
		outline-offset: -4px;
		box-shadow: none;
	}

	.film-bar {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		display: flex;
		align-items: center;
		gap: 4px;
		padding: 2px 10px;
		/* The ground of the page's other small words: the trees behind are dark. */
		border-radius: 999px;
		background: rgb(255 255 255 / 0.8);
	}

	.film-bar input {
		flex: 1;
		min-width: 0;
		/* As tall as the buttons beside it: a finger's target, with the thin line drawn in its middle. */
		height: 36px;
		margin: 0 8px;
		background: none;
		appearance: none;
		-webkit-appearance: none;
		cursor: pointer;
	}

	.film-bar input::-webkit-slider-runnable-track {
		height: 2px;
		border-radius: 1px;
		background: linear-gradient(
			to right,
			var(--green) var(--played),
			rgb(30 42 37 / 0.25) var(--played)
		);
	}

	.film-bar input::-moz-range-track {
		height: 2px;
		border-radius: 1px;
		background: linear-gradient(
			to right,
			var(--green) var(--played),
			rgb(30 42 37 / 0.25) var(--played)
		);
	}

	.film-bar input::-webkit-slider-thumb {
		-webkit-appearance: none;
		width: 12px;
		height: 12px;
		margin-top: -5px;
		border: 0;
		border-radius: 50%;
		background: var(--green);
	}

	.film-bar input::-moz-range-thumb {
		width: 12px;
		height: 12px;
		border: 0;
		border-radius: 50%;
		background: var(--green);
	}

	.film-bar button {
		display: inline-flex;
		flex: none;
		align-items: center;
		justify-content: center;
		min-width: 36px;
		height: 36px;
		padding: 0 6px;
		border: 0;
		border-radius: 8px;
		background: none;
		color: inherit;
		font: inherit;
		font-size: 14px;
		font-weight: 600;
		cursor: pointer;
	}

	.film-bar button:hover {
		background: rgb(30 42 37 / 0.08);
	}

	.film-clock {
		margin-left: 4px;
		font-size: 13px;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}

	.film-wait {
		position: absolute;
		inset: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 12px;
		padding: 24px;
		text-align: center;
		font-size: 15px;
	}

	.film-wait p {
		margin: 0;
	}

	.film-wait progress {
		width: min(60%, 220px);
		height: 6px;
		accent-color: var(--green);
	}

	.film-retry {
		padding: 8px 16px;
		border: 1.5px solid var(--green);
		border-radius: 999px;
		background: none;
		color: inherit;
		font: inherit;
		font-weight: 600;
		cursor: pointer;
	}

	.film-retry:hover {
		background: rgb(30 42 37 / 0.08);
	}

	@media (max-width: 599px) {
		.film-bar {
			padding: 2px 6px;
		}
	}
</style>
