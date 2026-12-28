<!--
  The "Om" / "About" page — docs/redesign/DESIGN.md §6, following `om()` in the
  mockup generator: who made Juleflet.dk and why, with a photo of him at the table, who drew the
  templates, open source, one heart
  from each of the other designers, links to the history ($lib/pages/HistoryPage) and to the maths of the cuts
  ($lib/pages/MathsPage, here until 2026-12-24) and to the season's numbers ($lib/pages/StatisticsPage),
  "Mangler der et hjerte?", contact, and the credits list of other
  good sites about woven hearts in the right-hand column (the books are on the history page). The text of the
  first four paragraphs is the site owner's own, of 2026-12-04.

  Same shape as HowToPage.svelte: /om/ and /en/about/ sit OUTSIDE the
  [[lang=lang]] tree because their slugs differ per language, so `lang` is a
  prop and every internal link goes through $lib/i18n/routes.

  The root layout supplies this page's <meta name="description"> from the route
  table (aboutMetaDescription), so <svelte:head> here carries only the title.
-->
<script lang="ts">
	import { base } from '$app/paths';
	import GitHubLink from '$lib/components/GitHubLink.svelte';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import { ExternalIcon, PencilIcon, PlusIcon } from '$lib/components/icons';
	import { pageTitle } from '$lib/seo';
	import { t, type Language } from '$lib/i18n';
	import { href, heartHref } from '$lib/i18n/routes';
	import { heartImagePath } from '$lib/heartImage';
	import heartCards from '$lib/data/heart-cards.json';
	import { heartName, type Named } from '$lib/utils/heartName';

	interface Props {
		lang: Language;
	}

	let { lang }: Props = $props();

	// The sentence about the code, around the word that links to it.
	const openSource = $derived(t('aboutOpenSource', lang).split('GitHub'));

	// Prefilled GitHub issue for a new heart — the same template the gallery links to.
	const SUGGEST_URL =
		'https://github.com/thomasahle/julehjerte/issues/new?title=Heart%20suggestion&body=%23%23%20Heart%20Design%20Suggestion%0A%0A**Name%3A**%20%0A**Description%3A**%20%0A**Grid%20size%3A**%20%0A%0A**Reference%20image%20or%20description%3A**%0A%0A%3C!--%20Please%20attach%20an%20image%20or%20describe%20the%20pattern%20--%3E';

	const REPO_URL = 'https://github.com/thomasahle/julehjerte';
	const ISSUES_URL = 'https://github.com/thomasahle/julehjerte/issues';
	const AUTHOR_URL = 'https://thomasahle.com';

	const CARDS = heartCards as Record<string, Named>;

	// One heart from each of the others who drew the gallery's, the oldest first.
	const DESIGNERS = [
		{ by: 'Hans H. Koch, 1916', id: 'boelger' },
		{ by: 'Per V. Mortensen', id: 'sun' },
		{ by: 'Amy Young', id: 'amy-rosette' },
		{ by: 'Niels Thygesen', id: 'lilje1' },
		{ by: 'Torben Ægidius Mogensen', id: 'alhambra' },
		{ by: 'Gerth Stølting Brodal', id: 'jul' },
		{ by: 'Bjørn Friese', id: 'nihon' },
		{ by: 'Susanne Dybdahl Ahle', id: 'fire-stjerner' }
	] as const;

	// Other sites worth knowing about. The names are proper nouns and stay the
	// same in both languages; the one-line descriptions come from translations.
	const CREDITS = [
		{
			name: 'Majbrit og Erik Ginnerskov',
			url: 'http://ginnerskov.dk/hjerter.php',
			key: 'creditGinnerskov'
		},
		{
			name: 'Alt Om Hobby',
			url: 'https://www.altomhobby.dk/e-bog/Julehjerte-skabeloner.pdf',
			key: 'creditAltOmHobby'
		},
		{
			name: 'Gerth Stølting Brodal',
			url: 'https://cs.au.dk/~gerth/julehjerter/',
			key: 'creditBrodal'
		},
		{
			name: 'Papermatrix',
			url: 'https://papermatrix.wordpress.com/links/',
			key: 'creditPapermatrix'
		},
		{
			name: 'Johan’s Hjerter',
			url: 'https://johansjulehjerter.dk/',
			key: 'creditJohansHjerter'
		},
		{
			name: 'flettedehjerter.dk',
			url: 'https://flettedehjerter.dk/',
			key: 'creditFlettedeHjerter'
		}
	] as const;

</script>

<svelte:head>
	<title>{pageTitle('about', lang)}</title>
</svelte:head>

<PageHeader {lang} active="about" />

<main class="about" id="main-content" tabindex="-1">
	<div class="story">
		<h1>{t('aboutTitle', lang)}</h1>
		<!-- The maker at the table, beside the first lines; under the title on a phone. -->
		<img
			class="photo"
			src="{base}/about/ved-klippebordet-1280.webp"
			srcset="{base}/about/ved-klippebordet-640.webp 640w, {base}/about/ved-klippebordet-1280.webp 1280w"
			sizes="(max-width: 599px) calc(100vw - 32px), 300px"
			alt={t('aboutPhotoAlt', lang)}
			width="1280"
			height="1138"
		/>
		<p>{t('aboutIntro', lang)}</p>
		<p>{t('aboutWhy', lang)}</p>
		<p>{t('aboutDesigners', lang)}</p>
		<p>{openSource[0]}<a class="inline" href={REPO_URL} target="_blank" rel="noopener">GitHub</a>{openSource[1]}</p>
		<section class="designers" aria-labelledby="designers-heading">
			<h2 id="designers-heading" class="section-title">{t('aboutDesignerHearts', lang)}</h2>
			<ul>
				{#each DESIGNERS as { by, id } (id)}
					<li>
						<a href={heartHref(id, lang)}>
							<img src="{base}{heartImagePath(id)}" alt="" width="800" height="800" loading="lazy" />
							<span class="name">{heartName(CARDS[id]!, lang)}</span>
							<span class="by">{by}</span>
						</a>
					</li>
				{/each}
			</ul>
		</section>

		<section class="more">
			<a href={href('history', lang)}>
				<img src="{base}/about/history/hca-hjerte.jpg" alt="" width="550" height="531" loading="lazy" />
				<span><span class="name">{t('historyTitle', lang)}</span>{t('aboutHistoryTeaser', lang)}</span>
			</a>
			<a href={href('maths', lang)}>
				<img src="{base}/about/topology/star-cuts.svg" alt="" width="400" height="400" loading="lazy" />
				<span><span class="name">{t('aboutMathsTeaserTitle', lang)}</span>{t('aboutMathsTeaser', lang)}</span>
			</a>
			<a href={href('statistics', lang)}>
				<img src="{base}/about/statistik-2026.webp" alt="" width="252" height="252" loading="lazy" />
				<span><span class="name">{t('aboutStatisticsTeaserTitle', lang)}</span>{t('aboutStatisticsTeaser', lang)}</span>
			</a>
		</section>

		<section class="callout" aria-labelledby="missing-heading">
			<h2 id="missing-heading">{t('aboutMissingTitle', lang)}</h2>
			<p>{t('aboutMissingText', lang)}</p>
			<div class="actions">
				<a class="btn btn-outline" href={href('generator', lang)}>
					<PencilIcon size={18} />
					{t('createNewHeart', lang)}
				</a>
				<a class="btn btn-ghost" href={SUGGEST_URL} target="_blank" rel="noopener">
					<PlusIcon size={18} />
					{t('suggestHeart', lang)}
				</a>
			</div>
		</section>

		<section class="contact" aria-labelledby="contact-heading">
			<h2 id="contact-heading" class="section-title">{t('aboutContactTitle', lang)}</h2>
			<p>{t('aboutContactText', lang)}</p>
			<div class="contact-links">
				<!-- "Skriv på GitHub" means the issue tracker, not the repo root the
				     open-source pill above points at. -->
				<GitHubLink href={ISSUES_URL} variant="plain" showCount={false} />
				<a class="site-link" href={AUTHOR_URL} target="_blank" rel="noopener">
					thomasahle.com
					<ExternalIcon size={14} />
				</a>
			</div>
		</section>
	</div>

	<aside class="links" aria-labelledby="links-heading">
		<h2 id="links-heading" class="section-title">{t('aboutLinksTitle', lang)}</h2>
		<ul>
			{#each CREDITS as credit (credit.url)}
				<li>
					<a href={credit.url} target="_blank" rel="noopener">
						{credit.name}
						<ExternalIcon size={14} />
					</a>
					<span>{t(credit.key, lang)}</span>
				</li>
			{/each}
		</ul>
	</aside>
</main>

<style>
	.about {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 420px;
		gap: 64px;
		align-items: start;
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
		max-width: 640px;
	}

	.designers ul {
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: 16px 14px;
		margin: 14px 0 0;
		padding: 0;
		list-style: none;
	}

	.designers a {
		display: block;
		font-size: 14px;
		line-height: 1.35;
		text-decoration: none;
	}

	.designers img {
		display: block;
		width: 100%;
		height: auto;
		margin-bottom: 8px;
		border-radius: 10px;
	}

	.name {
		display: block;
		color: var(--green);
		font-weight: 600;
	}

	a:hover .name {
		color: var(--red);
	}

	.by {
		display: block;
		color: var(--muted);
		font-size: 13px;
	}

	/* The longer stories, each on its own page. */
	.more {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 14px;
	}

	.more a {
		display: flex;
		align-items: center;
		gap: 14px;
		padding: 12px;
		border: 1px solid var(--line);
		border-radius: 12px;
		background: var(--white);
		color: var(--muted);
		font-size: 14px;
		line-height: 1.4;
		text-decoration: none;
	}

	/* An odd one out has a row to itself. */
	.more a:last-child:nth-child(odd) {
		grid-column: 1 / -1;
	}

	.more img {
		flex: none;
		width: 84px;
		height: 84px;
		border-radius: 8px;
		object-fit: cover;
	}

	.more .name {
		margin-bottom: 4px;
		font-size: 16px;
	}

	@media (max-width: 599px) {
		.designers ul {
			grid-template-columns: 1fr 1fr;
		}

		.more {
			grid-template-columns: 1fr;
		}
	}

	.photo {
		display: block;
		width: 100%;
		height: auto;
		border-radius: 12px;
	}

	.inline {
		color: var(--green);
		font-weight: 600;
	}

	.inline:hover {
		color: var(--red);
	}

	/* The photo stands to the right of the first paragraphs: taken out of the column's flow, and room kept for it. */
	@media (min-width: 600px) {
		.story {
			display: block;
		}

		/* (Said twice over to outweigh the paragraphs' own margin of none.) */
		.story.story > :global(* + *) {
			margin-top: 22px;
		}

		.story.story > .photo {
			float: right;
			width: 300px;
			max-width: 48%;
			margin: 6px 0 16px 28px;
		}

		.story > :global(section) {
			clear: both;
		}
	}

	h1 {
		margin: 0;
		font-size: 44px;
		font-weight: 600;
		line-height: 1.05;
		color: var(--deep);
	}

	.story > p {
		margin: 0;
		font-size: 17px;
		line-height: 1.55;
		color: var(--ink);
	}



	.callout {
		display: flex;
		flex-direction: column;
		gap: 8px;
		padding: 18px;
		border: 1px solid var(--line);
		border-radius: 12px;
		background: var(--white);
	}

	.callout h2 {
		margin: 0;
		font-size: 16px;
		font-weight: 600;
		color: var(--deep);
	}

	.callout p {
		margin: 0;
		font-size: 15px;
		line-height: 1.5;
		color: var(--muted);
	}

	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
		padding-top: 6px;
	}

	.contact {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 12px;
	}

	.contact .section-title {
		align-self: stretch;
	}

	.contact p {
		margin: 0;
		font-size: 15px;
		line-height: 1.55;
		color: var(--muted);
	}

	.contact-links {
		display: flex;
		flex-wrap: wrap;
		gap: 20px;
	}

	.site-link {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		color: var(--green);
		font-size: 14px;
		font-weight: 600;
		text-decoration: none;
		/* A finger's height, 24 px. */
		min-height: 24px;
		margin-block: -1.5px;
	}

	.site-link:hover {
		color: var(--red);
	}

	/* Shared by the contact heading and the links column. */
	.section-title {
		margin: 0;
		padding-bottom: 8px;
		border-bottom: 1px solid var(--line);
		font-size: 15px;
		font-weight: 600;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--green);
	}

	.links {
		display: flex;
		flex-direction: column;
		gap: 12px;
	}

	.links ul {
		display: flex;
		flex-direction: column;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.links li {
		display: flex;
		flex-direction: column;
		gap: 2px;
		padding: 12px 0;
		border-bottom: 1px solid var(--line);
	}

	.links a {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		font-size: 16px;
		font-weight: 600;
		color: var(--green);
		text-decoration: none;
	}

	.links a:hover {
		color: var(--red);
	}

	.links span {
		font-size: 14px;
		color: var(--muted);
	}

	@media (max-width: 1199px) {
		.about {
			grid-template-columns: minmax(0, 1fr);
			gap: 40px;
		}

		.links {
			max-width: 640px;
		}
	}

	@media (max-width: 899px) {
		.about {
			padding: 32px 24px 40px;
		}

		h1 {
			font-size: 34px;
		}

		.story > p {
			font-size: 16px;
		}
	}

	@media (max-width: 599px) {
		.about {
			padding: 24px 16px 32px;
		}

		h1 {
			font-size: 30px;
		}
	}
</style>
