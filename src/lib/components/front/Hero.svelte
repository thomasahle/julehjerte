<!--
  The front page's hero — docs/redesign/DESIGN.md §3 "Hero".

  Hanging hearts over the winter landscape, with the descriptive heading and
  the two calls to action. <Scene band> under it draws the sky, the snow strip
  and the landscape (which is thereby inlined once for the whole page); the two
  overlay SVGs here are the stacked layout's starry sky and its corner firs, both
  <use>s of ids in that drawing's <defs>.

  Which hearts hang here is not decided in this component and not in the browser
  at all: the page is prerendered with a fixed set (HERO_HEART_IDS), and the
  inline script emitted after the gallery swaps in a random set cloned from the
  cards, while the page is still parsing. See $lib/front/heroBootstrap and
  front/HeroHearts. Nothing moves, because only *which* heart hangs in a slot
  changes, and the layer stays invisible until the swap has happened, so the
  fixed set is only ever seen by a visitor without JavaScript.
-->
<script lang="ts">
	import Fir from '$lib/components/Fir.svelte';
	import Scene from '$lib/components/Scene.svelte';
	import { FIR_FILLS } from '$lib/landscape';
	import { t, type Language } from '$lib/i18n';
	import { href as routeHref } from '$lib/i18n/routes';
	import { ArrowRightIcon, PencilIcon } from '$lib/components/icons';
	import type { HeroHeart } from '$lib/front/galleryHearts';
	import HeroHearts from './HeroHearts.svelte';
	import ScrollHint from './ScrollHint.svelte';
	import SkyDecor from './SkyDecor.svelte';
	import {
		HERO_SKY_DOTS,
		HERO_SKY_STARS,
		HERO_SLOTS_DESKTOP,
		HERO_SLOTS_MOBILE,
		HERO_SLOTS_WIDE
	} from './heroSlots';

	interface Props {
		lang: Language;
		/** The prerendered hearts, one per desktop slot, in slot order. */
		desktop: readonly (HeroHeart | undefined)[];
		/** The same for the wide hero's ten slots, five on each side of the text. */
		wide: readonly (HeroHeart | undefined)[];
		/** The same for the stacked hero's three slots. */
		mobile: readonly (HeroHeart | undefined)[];
		/**
		 * Show the hearts straight away, without waiting for the bootstrap script
		 * — true only when this render *is* the one that drew them, i.e. after a
		 * client-side navigation. See HeroHearts.
		 */
		revealed?: boolean;
		/** Height in px of the landscape band below 900px. */
		band?: number;
		/** Before a hero heart goes to its card: see HeroHearts. */
		onReveal?: (anchorId: string) => string | undefined;
	}

	let { lang, desktop, wide, mobile, revealed = false, band = 230, onReveal }: Props = $props();
</script>

<Scene {band}>
	<svg
		class="hero-sky-m"
		viewBox="0 0 420 300"
		preserveAspectRatio="xMidYMin meet"
		aria-hidden="true"
		focusable="false"
	>
		<SkyDecor stars={HERO_SKY_STARS} dots={HERO_SKY_DOTS} />
	</svg>

	<div class="hero-inner">
		<div class="hero-hearts hero-hearts-m">
			<HeroHearts
				{lang}
				slots={HERO_SLOTS_MOBILE}
				hearts={mobile}
				idPrefix="hero-m"
				{revealed}
				{onReveal}
			/>
		</div>

		<div class="hero-text">
			<h1>{t('heroTagline', lang)}</h1>
			<p>
				{t('heroIntro', lang)}
				<a href={routeHref('howTo', lang)}>{t('heroGuideLink', lang)}</a>{t('heroIntroEnd', lang)}
			</p>
			<div class="hero-btns">
				<a class="btn btn-primary" href="#skabeloner">
					<ArrowRightIcon size={18} />
					{t('heroSeeTemplates', lang)}
				</a>
				<a class="btn btn-outline" href={routeHref('generator', lang)}>
					<PencilIcon size={18} />
					{t('heroDesignHeart', lang)}
				</a>
			</div>
			<!-- Below 900px only: under the buttons, in the sky above the landscape
			     band. Inside .hero-text so it takes that column's 12px gap rather
			     than .hero-inner's 40px one. -->
			<ScrollHint {lang} />
		</div>

		<div class="hero-hearts hero-hearts-d">
			<HeroHearts
				{lang}
				slots={HERO_SLOTS_DESKTOP}
				hearts={desktop}
				idPrefix="hero-d"
				{revealed}
				{onReveal}
			/>
		</div>

		<div class="hero-hearts hero-hearts-w">
			<HeroHearts
				{lang}
				slots={HERO_SLOTS_WIDE}
				hearts={wide}
				idPrefix="hero-w"
				{revealed}
				{onReveal}
			/>
		</div>
	</div>

	<!-- After the hero's content, not before it: the firs are pinned to the foot of
	     the scene, and a page painted mid-parse would otherwise show them at the
	     foot of a scene that is still growing (Scene explains the same for the
	     landscape). -->
	<svg
		class="hero-tree-m"
		viewBox="0 0 390 230"
		preserveAspectRatio="xMinYMax meet"
		aria-hidden="true"
		focusable="false"
	>
		<Fir x={70} tipY={128} height={100} fill={FIR_FILLS[1]} symbol="pine-b" widthFactor={0.9} />
		<Fir x={20} tipY={52} height={178} fill={FIR_FILLS[0]} symbol="pine-c" widthFactor={0.85} />
	</svg>
</Scene>

<style>
	.hero-sky-m,
	.hero-tree-m {
		display: none;
		position: absolute;
		pointer-events: none;
	}

	/* The landscape paints under the whole scene anyway (z-index -1, see Scene);
	   this keeps the corner firs over the hero's own content whatever order the
	   markup puts them in. */
	.hero-tree-m {
		z-index: 1;
	}

	.hero-inner {
		position: relative;
		display: grid;
		grid-template-columns: minmax(0, 1fr) 640px;
		gap: 40px;
		align-items: start;
		height: 660px;
		padding: 0 40px 0 80px;
		box-sizing: border-box;
	}

	.hero-text {
		display: flex;
		flex-direction: column;
		gap: 18px;
		max-width: 560px;
		padding-top: 88px;
	}

	.hero-text h1 {
		margin: 0;
		font-size: 52px;
		text-wrap: balance;
		font-weight: 600;
		line-height: 1.08;
		color: var(--deep);
	}

	.hero-text p {
		margin: 0;
		max-width: 480px;
		font-size: 17px;
		line-height: 1.55;
		/* --muted is 4.02:1 on the hero's --sky, under the AA minimum for body text. */
		color: var(--muted-on-sky);
	}

	.hero-text p a {
		color: inherit;
		text-decoration: underline;
		text-underline-offset: 3px;
	}

	.hero-btns {
		display: flex;
		flex-wrap: wrap;
		gap: 12px;
		padding-top: 8px;
	}

	/* The drawing's two leftmost stars and its first five snow dots fall inside
	   the text column (heading, paragraph, buttons) somewhere between 900 and
	   1920px, where a gold star sat on "i editoren" and dots between the lines.
	   Only this page's copy loses them, and only on the desktop layout: below
	   900 the drawing is a band under the text, and the heart page lays its
	   panel out elsewhere. Hidden, not moved, so the drawing's box, and with it
	   the hill line the gallery follows, is the same. From 1400px the text
	   stands in the middle and other ones are behind it. */
	@media (min-width: 900px) and (max-width: 1399px) {
		.hero-inner ~ :global([data-scene-land] #stars > use:nth-child(-n + 2)),
		.hero-inner ~ :global([data-scene-land] #snowflakes > circle:nth-child(-n + 5)) {
			display: none;
		}
	}

	@media (min-width: 1400px) {
		.hero-inner ~ :global([data-scene-land] #stars > use:is(:nth-child(2), :nth-child(5))),
		.hero-inner ~ :global([data-scene-land] #snowflakes > circle:nth-child(n + 5):nth-child(-n + 8)) {
			display: none;
		}
	}

	.hero-hearts {
		position: relative;
	}

	.hero-hearts-d {
		height: 560px;
	}

	.hero-hearts-m,
	.hero-hearts-w {
		display: none;
	}

	/* On a wide screen the text and the five hearts at the right had the empty
	   sky between them. Here the text stands in the middle and the hearts hang
	   on both sides of it. */
	@media (min-width: 1400px) {
		.hero-inner {
			display: block;
			padding: 0;
		}

		.hero-text {
			align-items: center;
			max-width: 640px;
			margin: 0 auto;
			padding-top: 118px;
			text-align: center;
		}

		.hero-text h1 {
			font-size: 58px;
		}

		.hero-text p {
			font-size: 18px;
		}

		.hero-btns {
			justify-content: center;
		}

		.hero-hearts-d {
			display: none;
		}

		/* Over the whole hero, the text included, so only the hearts themselves
		   take the pointer. */
		.hero-hearts-w {
			--text-half: 320px;
			/* From the text to the window's edge, but no more than this: on a very
			   wide screen the hearts stay by the text. */
			--side: min(50% - var(--text-half), 700px);
			/* Smaller hearts while the sides are narrow, so they do not crowd. */
			--fit: 0.84;
			display: block;
			position: absolute;
			inset: 0;
			pointer-events: none;
		}

		.hero-hearts-w :global(.slot-link) {
			pointer-events: auto;
		}
	}

	@media (min-width: 1600px) {
		.hero-hearts-w {
			--fit: 1;
		}
	}

	@media (max-width: 1199px) {
		.hero-inner {
			grid-template-columns: minmax(0, 1fr) 480px;
			height: 600px;
			padding: 0 32px 0 56px;
		}

		.hero-hearts-d {
			width: 640px;
			height: 420px;
			transform: scale(0.75);
			transform-origin: 0 0;
		}

		.hero-text {
			padding-top: 72px;
		}

		.hero-text h1 {
			font-size: 44px;
		}

	}

	@media (max-width: 899px) {
		.hero-inner {
			display: flex;
			flex-direction: column;
			align-items: center;
			text-align: center;
			height: auto;
			padding: 0 24px 22px;
		}

		.hero-hearts-d {
			display: none;
		}

		.hero-hearts-m {
			display: block;
			width: 100%;
			max-width: 420px;
			height: 250px;
		}

		.hero-text {
			align-items: center;
			max-width: 520px;
			padding-top: 10px;
			gap: 12px;
		}

		.hero-text h1 {
			font-size: 44px;
		}

		.hero-text p {
			font-size: 15px;
		}

		.hero-btns {
			justify-content: center;
		}

		.hero-sky-m {
			display: block;
			left: 0;
			right: 0;
			top: 0;
			width: 100%;
			height: 300px;
		}
	}

	/* On a phone the whole hero is lower, so that the first row of templates is in sight under it. */
	@media (max-width: 599px) {
		.hero-inner {
			gap: 14px;
			padding-bottom: 8px;
		}

		.hero-hearts-m {
			height: 176px;
		}

		.hero-hearts-m :global(.slot) {
			scale: 0.76;
			transform-origin: 50% 0;
		}

		.hero-text h1 {
			font-size: 34px;
		}

		.hero-btns {
			gap: 8px;
		}

		.hero-btns .btn {
			padding-inline: clamp(9px, 3.6vw, 14px);
			white-space: nowrap;
		}

		.hero-btns .btn :global(svg) {
			display: none;
		}

		.hero-tree-m {
			display: block;
			left: 0;
			bottom: -1px;
			width: 100%;
			height: 150px;
		}
	}
</style>
