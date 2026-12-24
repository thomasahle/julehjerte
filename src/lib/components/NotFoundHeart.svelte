<!--
  What a page that is not there shows in place of a bare number: "404" woven, a heart of the
  generator's ("Skriv et navn"), with its template to take home and a few of the gallery's to go on to.

  StatusPage fetches it only when it is needed: the error page's own code is loaded on every page of the site.
-->
<script lang="ts">
	import { base } from '$app/paths';
	import HangingHeart from '$lib/components/HangingHeart.svelte';
	import PaperHeartSVG from '$lib/components/PaperHeartSVG.svelte';
	import { DownloadIcon } from '$lib/components/icons';
	import heartCards from '$lib/data/heart-cards.json';
	import source from '$lib/data/not-found-heart.json';
	import { heartImagePath } from '$lib/heartImage';
	import { t, type Language } from '$lib/i18n';
	import { heartHref } from '$lib/i18n/routes';
	import { normalizeHeartDesign } from '$lib/utils/heartDesign';
	import { heartName } from '$lib/utils/heartName';
	import type { Snippet } from 'svelte';

	/** `children`: what is said between the heart and the others. */
	let { lang, children }: { lang: Language; children: Snippet } = $props();

	const design = normalizeHeartDesign(source)!;
	const OTHERS = ['classic-3x3', 'stjerne', 'tulipan', 'juletrae'] as const;

	let open = $state(false);
	let opener = $state<HTMLButtonElement>();
	const loadDialog = () => import('$lib/components/detail/DownloadDialog.svelte');
</script>

<div class="heart"><HangingHeart {design} paper={PaperHeartSVG} size={260} ribbon={70} idPrefix="not-found" /></div>
{@render children()}
<button type="button" class="btn btn-ghost" bind:this={opener} onclick={() => (open = true)}>
	<DownloadIcon size={18} />{t('notFoundTemplate', lang)}
</button>
<h2>{t('notFoundOthers', lang)}</h2>
<ul>
	{#each OTHERS as id (id)}
		<li>
			<a href={heartHref(id, lang)}>
				<img src="{base}{heartImagePath(id)}" alt="" width="800" height="800" />
				{heartName(heartCards[id], lang)}
			</a>
		</li>
	{/each}
</ul>
{#if open}
	{#await loadDialog() then { default: DownloadDialog }}
		<div class="dialog"><DownloadDialog designs={[design]} {lang} {open} onClose={() => { open = false; opener?.focus({ preventScroll: true }); }} /></div>
	{/await}
{/if}

<style>
	.heart {
		display: flex;
		justify-content: center;
		/* The ribbon hangs from the page's bar. */
		margin-top: -2rem;
	}

	/* The page's words are centred; the dialog's are not. */
	.dialog {
		text-align: start;
	}

	h2 {
		margin: 40px 0 14px;
		font-size: 15px;
		font-weight: 600;
		color: var(--deep);
	}

	ul {
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: 12px;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	a {
		display: flex;
		flex-direction: column;
		gap: 6px;
		color: var(--green);
		font-size: 14px;
		font-weight: 600;
		text-decoration: none;
	}

	a:hover {
		color: var(--red);
	}

	img {
		width: 100%;
		height: auto;
		border-radius: 10px;
	}

	@media (max-width: 479px) {
		ul {
			grid-template-columns: repeat(2, 1fr);
		}
	}
</style>
