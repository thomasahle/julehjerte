<!--
  "Matematikken bag julehjerterne" / the mathematics behind the hearts: how a motif becomes cuts in two
  sheets of paper (TopologyExamples), and whether every picture can be woven (WeavingMaths). It was the
  largest part of the about page until 2026-12-24; that page keeps a link to it.

  Same shape as HistoryPage.svelte: the addresses sit OUTSIDE the [[lang=lang]] tree, and the root
  layout supplies the <meta name="description"> (mathsMetaDescription).
-->
<script lang="ts">
	import PageHeader from '$lib/components/PageHeader.svelte';
	import TopologyExamples from '$lib/components/TopologyExamples.svelte';
	import { pageTitle } from '$lib/seo';
	import { t, type Language } from '$lib/i18n';

	interface Props {
		lang: Language;
	}

	let { lang }: Props = $props();
</script>

<svelte:head>
	<title>{pageTitle('maths', lang)}</title>
</svelte:head>

<PageHeader {lang} active="about" />

<main class="page" id="main-content" tabindex="-1">
	<div class="story">
		<h1>{t('mathsTitle', lang)}</h1>
		<TopologyExamples {lang} />
	</div>
</main>

<style>
	.page {
		box-sizing: border-box;
		width: 100%;
		max-width: 1280px;
		margin: 0 auto;
		padding: 48px 40px 56px;
	}

	.story {
		display: flex;
		flex-direction: column;
		gap: 22px;
		max-width: 720px;
	}

	h1 {
		margin: 0;
		font-size: 44px;
		font-weight: 600;
		line-height: 1.05;
		color: var(--deep);
		text-wrap: balance;
	}

	@media (max-width: 899px) {
		.page {
			padding: 32px 24px 40px;
		}

		h1 {
			font-size: 34px;
		}
	}

	@media (max-width: 599px) {
		.page {
			padding: 24px 16px 32px;
		}

		h1 {
			font-size: 30px;
		}
	}
</style>
