<script lang="ts">
	import { base } from '$app/paths';
	import { t, type Language } from '$lib/i18n';
	import { href } from '$lib/i18n/routes';
	import WeavingMaths from './WeavingMaths.svelte';
	let { lang }: { lang: Language } = $props();
	const examples = [
		['star', 'aboutTopologyStar', 'aboutTopologyStarText'],
		['ring', 'aboutTopologyRing', 'aboutTopologyRingText'],
		['islands', 'aboutTopologyIslands', 'aboutTopologyIslandsText']
	] as const;
</script>

<div class="topology">
	<p>{t('aboutTopologyIntro', lang)}</p>
	<div class="examples">
		{#each examples as [id, title, description] (id)}
			<figure>
				<div class="diagrams">
					<img
						src={`${base}/about/topology/${id}.svg`}
						alt={t(title, lang)}
						width="400"
						height="350"
						loading="lazy"
					/><img
						src={`${base}/about/topology/${id}-cuts.svg`}
						alt={t('aboutTopologyDiagramAlt', lang)}
						width="400"
						height="400"
						loading="lazy"
					/>
				</div>
				<figcaption>
					<h2>{t(title, lang)}</h2>
					<p>{t(description, lang)}</p>
				</figcaption>
			</figure>
		{/each}
	</div>
	<p class="legend">{t('aboutTopologyLegend', lang)}</p>
	<p class="caution">{t('aboutTopologyCaution', lang)}</p>
	<WeavingMaths {lang} />
	<a class="btn btn-outline" href={href('generator', lang)}
		>{t('aboutTopologyTry', lang)} →</a
	>
</div>

<style>
	.topology > p {
		margin: 0;
		font-size: 17px;
		line-height: 1.55;
	}
	.examples {
		display: grid;
		gap: 18px;
		margin: 24px 0;
	}
	figure {
		margin: 0;
		padding: 18px;
		border: 1px solid #dce3d5;
		border-radius: 16px;
		background: #fffefa;
		display: grid;
		grid-template-columns: 1.2fr 1fr;
		gap: 19px;
		align-items: center;
	}
	.diagrams {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.diagrams img {
		width: 50%;
		height: auto;
		min-width: 0;
	}
	h2 {
		font-size: 17px;
		line-height: 1.4;
		margin: 0 0 8px;
		color: #375033;
	}
	figcaption p {
		font-size: 15px;
		line-height: 1.55;
		margin: 0;
		color: #67745c;
	}
	.topology > .legend {
		font-size: 14px;
		color: #637659;
	}
	.topology > .caution {
		margin-top: 8px;
		font-size: 14px;
		/* 4.6:1 on the page's ground: small text asks 4.5 (docs/redesign/DESIGN.md). */
		color: #6c7563;
	}
	.btn {
		margin-top: 20px;
	}
	@media (max-width: 650px) {
		figure {
			grid-template-columns: 1fr;
			gap: 12px;
		}
		.diagrams {
			max-width: 340px;
			margin: auto;
		}
		.diagrams img {
			max-width: 160px;
		}
	}
</style>
