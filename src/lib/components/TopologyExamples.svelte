<script lang="ts">
	/**
	 * How the cuts in two sheets make a picture, the first half of the maths page
	 * ($lib/pages/MathsPage): the one rule, that the colour changes at every cut;
	 * its consequence, that a cut made in both sheets cannot be seen; and three
	 * hearts whose figures hold together by such shared cuts.
	 */
	import { base } from '$app/paths';
	import { t, type Language } from '$lib/i18n';
	import WeavingMaths from './WeavingMaths.svelte';
	let { lang }: { lang: Language } = $props();

	// Each cut on the weave's square, 100 wide: one runs from the top to the
	// bottom, the other from side to side. The picture is what lies on one side
	// of exactly one of them, so an even-odd fill of the two paths, each closed
	// round the square's first corner, draws it from the cuts themselves.
	const plain = {
		down: 'M50,0C92,34 8,66 50,100',
		across: 'M0,50C34,8 66,92 100,50'
	};
	// Two quarter circles round opposite corners. Each sheet follows half of
	// each, and both cross from one to the other along the same line.
	const shared = {
		down: 'M50,0A50,50 0 0 1 35.36,35.36L64.64,64.64A50,50 0 0 0 50,100',
		across: 'M0,50A50,50 0 0 0 35.36,35.36L64.64,64.64A50,50 0 0 1 100,50',
		both: 'M35.36,35.36L64.64,64.64'
	};
	const picture = (cuts: { down: string; across: string }) => `${cuts.down}H0V0Z${cuts.across}V0H0Z`;

	const examples = [
		['star', 'aboutTopologyStar', 'aboutTopologyStarText'],
		['ring', 'aboutTopologyRing', 'aboutTopologyRingText'],
		['islands', 'aboutTopologyIslands', 'aboutTopologyIslandsText']
	] as const;
</script>

{#snippet sum(cuts: { down: string; across: string; both?: string })}
	<div class="sum">
		<figure>
			<svg viewBox="-3 -3 106 106" aria-hidden="true">
				<rect width="100" height="100" class="paper" />
				<path d={cuts.down} class="a" />
				{#if cuts.both}<path d={cuts.both} class="both" />{/if}
			</svg>
			<figcaption>{t('mathsOneSheet', lang)}</figcaption>
		</figure>
		<span class="sign" aria-hidden="true">+</span>
		<figure>
			<svg viewBox="-3 -3 106 106" aria-hidden="true">
				<rect width="100" height="100" class="paper" />
				<path d={cuts.across} class="b" />
				{#if cuts.both}<path d={cuts.both} class="both" />{/if}
			</svg>
			<figcaption>{t('mathsOtherSheet', lang)}</figcaption>
		</figure>
		<span class="sign" aria-hidden="true">=</span>
		<figure>
			<svg viewBox="-3 -3 106 106" aria-hidden="true">
				<rect width="100" height="100" class="paper" />
				<path d={picture(cuts)} class="colour" fill-rule="evenodd" />
			</svg>
			<figcaption>{t('mathsPicture', lang)}</figcaption>
		</figure>
	</div>
{/snippet}

<div class="topology">
	<h2>{t('mathsRuleTitle', lang)}</h2>
	<p>{t('aboutTopologyIntro', lang)}</p>
	{@render sum(plain)}

	<h2>{t('mathsSharedTitle', lang)}</h2>
	<p>{t('mathsSharedText', lang)}</p>
	{@render sum(shared)}
	<p>{t('mathsSharedExamples', lang)}</p>
	<ul class="examples">
		{#each examples as [id, title, description] (id)}
			<li>
				<img src="{base}/about/topology/{id}.svg" alt="" width="400" height="350" loading="lazy" />
				<img
					src="{base}/about/topology/{id}-cuts.svg"
					alt={t('aboutTopologyDiagramAlt', lang)}
					width="400"
					height="400"
					loading="lazy"
				/>
				<h3>{t(title, lang)}</h3>
				<p>{t(description, lang)}</p>
			</li>
		{/each}
	</ul>
	<p class="legend">{t('aboutTopologyLegend', lang)} {t('aboutTopologyCaution', lang)}</p>
	<WeavingMaths {lang} />
</div>

<style>
	h2 {
		margin: 56px 0 10px;
		font-size: 26px;
		font-weight: 600;
		line-height: 1.25;
		color: var(--deep);
	}

	h2:first-child {
		margin-top: 12px;
	}

	.topology > p {
		max-width: 680px;
		margin: 0;
		font-size: 17px;
		line-height: 1.55;
	}

	/* One sheet's cut and the other's, and the picture they make. */
	.sum {
		display: flex;
		align-items: center;
		gap: 16px;
		max-width: 680px;
		margin: 24px 0;
	}

	.sum figure {
		flex: 1;
		min-width: 0;
		margin: 0;
	}

	.sum svg {
		display: block;
		width: 100%;
		height: auto;
	}

	.sum figcaption {
		margin-top: 8px;
		font-size: 14px;
		line-height: 1.35;
		text-align: center;
		color: var(--muted);
	}

	/* Beside the squares, not beside the squares with their captions. */
	.sign {
		margin-bottom: 26px;
		font-size: 28px;
		color: var(--muted);
	}

	.paper {
		fill: #fffdf6;
		stroke: #b7c6b7;
		stroke-width: 0.6;
	}

	.colour {
		fill: #b82535;
	}

	.a,
	.b,
	.both {
		fill: none;
		stroke-width: 2.4;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	.a {
		stroke: #326ab3;
	}

	.b {
		stroke: #26734f;
	}

	.both {
		stroke: #b96813;
	}

	.examples {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 18px;
		margin: 24px 0 14px;
		padding: 0;
		list-style: none;
	}

	.examples li {
		display: grid;
		grid-template-columns: 1fr 1fr;
		align-content: start;
		align-items: center;
		gap: 0 10px;
		padding: 18px;
		border: 1px solid var(--line);
		border-radius: 16px;
		background: var(--white);
	}

	.examples img {
		width: 100%;
		height: auto;
	}

	.examples h3,
	.examples p {
		grid-column: 1 / -1;
	}

	.examples h3 {
		margin: 14px 0 6px;
		font-size: 17px;
		font-weight: 600;
		line-height: 1.35;
		color: var(--deep);
	}

	.examples p {
		margin: 0;
		font-size: 15px;
		line-height: 1.5;
		color: var(--muted);
	}

	.topology > .legend {
		font-size: 14px;
		color: var(--muted);
	}

	@media (max-width: 899px) {
		.examples {
			grid-template-columns: 1fr;
			max-width: 440px;
		}
	}

	@media (max-width: 599px) {
		h2 {
			margin-top: 44px;
			font-size: 23px;
		}

		.sum {
			gap: 6px;
		}

		.sum figcaption {
			min-height: 2.7em;
			font-size: 13px;
		}

		.sign {
			margin-bottom: 44px;
			font-size: 22px;
		}
	}
</style>
