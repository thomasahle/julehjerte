<!--
  "Det lavede I hjerter af" / what you made hearts of, on the statistics page: the figures visitors used most on
  the design page, each a link to make a heart with it, and the single letters and family words they wrote. The
  area of each follows the number of designs. Other texts are neither shown nor known (scripts/analytics/favourites.mjs).
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { t, type Language } from '$lib/i18n';
	import { generatorHref } from '$lib/i18n/routes';
	import { STATISTICS } from '$lib/statistics/statistics';

	let { lang }: { lang: Language } = $props();

	/** The figure joins its link once the page is live: the prerender would read `#motif=` as an anchor it must find. */
	let mounted = $state(false);
	onMount(() => (mounted = true));

	const { figures, letters, family } = STATISTICS.own.favourites;
	const shown = figures.slice(0, 12);
	/** The size of something with `n` designs, where the most used has `largest`: the area follows the number. */
	const size = (n: number, most: number, largest: number) => (largest * Math.sqrt(n / most)).toFixed(1);
	const mostOf = (items: { designs: number }[]) => Math.max(...items.map((item) => item.designs));
	const mostFigures = mostOf(figures);
	const mostLetters = mostOf(letters);
	const mostFamily = mostOf(family);
	const title = (name: string, count: number) => t('ownFavouritesCount', lang, { name, count });
</script>

<h3>{t('ownFavouritesTitle', lang)}</h3>
<p>{t('ownFavouritesText', lang)}</p>
<ul class="figures">
	{#each shown as figure (figure.id)}
		<li>
			<a href="{generatorHref(lang, 'figure')}{mounted ? `#motif=${figure.id}` : ''}" title={figure.source} data-sveltekit-preload-data="off">
				<span class="art">
					<svg viewBox="0 0 {figure.box} {figure.box}" style:width="{size(figure.designs, mostFigures, 100)}%" aria-hidden="true">
						<!-- eslint-disable-next-line svelte/no-at-html-tags -- the catalogue's own drawings -->
						{@html figure.art}
					</svg>
				</span>
				<span class="name">{figure[lang]}</span>
				<b>{figure.designs}</b>
			</a>
		</li>
	{/each}
</ul>
<div class="texts">
	<div>
		<h4>{t('ownFavouritesLetters', lang)}</h4>
		<ul class="letters">
			{#each letters as { letter, designs } (letter)}
				<li style:font-size="{size(designs, mostLetters, 60)}px" title={title(letter, designs)}>{letter}</li>
			{/each}
		</ul>
	</div>
	<div>
		<h4>{t('ownFavouritesFamily', lang)}</h4>
		<ul class="family" lang="da">
			{#each family as { word, designs } (word)}
				<li style:font-size="{size(designs, mostFamily, 34)}px" title={title(word, designs)}>{word}</li>
			{/each}
		</ul>
	</div>
</div>

<style>
	h3 {
		margin: 0 0 8px;
		font-size: 22px;
	}

	h4 {
		margin: 0 0 10px;
		font-size: 16px;
		font-weight: 600;
	}

	p {
		margin: 0 0 24px;
		font-size: 16px;
		line-height: 1.6;
		color: var(--muted);
	}

	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.figures {
		display: grid;
		grid-template-columns: repeat(6, minmax(0, 1fr));
		gap: 28px 20px;
	}

	.figures a {
		display: grid;
		justify-items: center;
		gap: 4px;
		font-size: 15px;
		line-height: 1.3;
		text-align: center;
		text-decoration: none;
		color: var(--muted);
	}

	.art {
		display: grid;
		place-items: center;
		width: 100%;
		max-width: 112px;
		aspect-ratio: 1;
		margin-bottom: 6px;
	}

	.figures svg {
		display: block;
		aspect-ratio: 1;
		color: var(--red);
		fill: currentColor;
		overflow: visible;
		transition: color 0.15s;
	}

	.figures a:hover svg,
	.figures a:focus-visible svg {
		color: var(--green);
	}

	b {
		font-weight: 600;
		color: var(--ink);
	}

	.texts {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 32px 64px;
		margin-top: 44px;
	}

	.letters,
	.family {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 4px 14px;
		font-weight: 700;
		line-height: 1.1;
		color: var(--green);
	}

	.family {
		gap: 4px 22px;
	}

	.family li::first-letter {
		text-transform: uppercase;
	}

	@media (max-width: 899px) {
		.figures {
			grid-template-columns: repeat(3, minmax(0, 1fr));
		}

		.texts {
			grid-template-columns: minmax(0, 1fr);
		}
	}
</style>
