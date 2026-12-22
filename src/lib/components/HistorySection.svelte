<!--
  The history page's sources ($lib/pages/HistoryPage, which has the heading and the lead): H.C. Andersen's heart, the oldest known, then the
  old printed pages some gallery hearts are drawn after, each with our
  versions of its hearts beside it.

  Andersen's heart is shown in Museum Odense's photograph, credited and linked
  as the museum asks; our copy, with the metadata stripped, is the one
  hcandersen-homepage.dk publishes. Of the printed pages only those free to show
  are pictured: Hans H. Koch died in 1922, the 1922 Familie-Journal page names
  no designer, and the designer of Alfred Jacobsen's 1924 sheet signed only
  "ThLL" (Jacobsen himself died in 1924). Their scans are copies, with the
  metadata stripped, of the ones aldus.dk and the Papermatrix blog publish,
  credited and linked under each picture.

  After 1924 come two later pictures, each with a line under it saying where it
  is from, as the site's owner chose: the cover of Jes Lottrup Knudsen's book
  of 1975 (papirfoldning.dk's scan) and one of Papermatrix's own hearts (their
  photograph, from the post it links to). Both are in copyright, shown small,
  with the metadata stripped.
-->
<script lang="ts">
	import { base } from '$app/paths';
	import heartCards from '$lib/data/heart-cards.json';
	import { heartImagePath } from '$lib/heartImage';
	import { t, type Language, type TranslationKey } from '$lib/i18n';
	import { heartHref } from '$lib/i18n/routes';
	import { smallSrcset } from '$lib/smallImages';
	import { parseDescription } from '$lib/utils/descriptionLinks';
	import { heartName, type Named } from '$lib/utils/heartName';

	let { lang }: { lang: Language } = $props();

	const CARDS = heartCards as Record<string, Named>;

	interface Source {
		id: string;
		image: string;
		width: number;
		height: number;
		/** Shown small, beside its text: a single heart, not a page to read. */
		small?: boolean;
		title: TranslationKey;
		text: TranslationKey;
		alt: TranslationKey;
		/** Under the picture: whose scan it is, or where the original is; may hold a link. */
		caption: TranslationKey;
		/** How the page's own numbering of a heart reads, "Kochs nr. 3". */
		number?: TranslationKey;
		/** What the hearts below are, where they are not our versions of the page's own. */
		heartsTitle?: TranslationKey;
		/** Our hearts drawn after the page, with the source's own number (3, or 365e) where it has one. */
		hearts: { id: string; number?: number | string }[];
	}

	const SOURCES: Source[] = [
		{
			id: 'andersen',
			image: 'hca-hjerte.jpg',
			width: 550,
			height: 531,
			small: true,
			title: 'historyAndersenTitle',
			text: 'historyAndersenText',
			alt: 'historyAndersenAlt',
			caption: 'historyAndersenCaption',
			hearts: []
		},
		{
			id: 'koch-1916',
			image: 'boernenes-magasin-1916.jpg',
			width: 1024,
			height: 710,
			title: 'historyKochTitle',
			text: 'historyKochText',
			alt: 'historyKochAlt',
			caption: 'historyKochCaption',
			number: 'historyKochNumber',
			hearts: [
				{ id: 'boelger', number: 1 },
				{ id: 'andreaskors', number: 2 },
				{ id: 'permo-cirkler', number: 3 },
				{ id: 'ni-firkanter', number: 4 },
				{ id: 'stjerneblomst', number: 5 },
				{ id: 'potteplante', number: 6 },
			]
		},
		{
			id: 'familie-journal-1922',
			image: 'familie-journal-1922.jpg',
			width: 801,
			height: 1065,
			title: 'historyFamilieJournalTitle',
			text: 'historyFamilieJournalText',
			alt: 'historyFamilieJournalAlt',
			caption: 'historyFamilieJournalCaption',
			number: 'historyHeartNumber',
			hearts: [
                              { id: 'andreaskors', number: 2 },
                              { id: 'kronblade', number: 3 },
                              { id: 'kompasrose', number: 4 }
                        ]
		},
		{
			id: 'jacobsen-1924',
			image: 'hjerter-til-juletraeet-1924.jpg',
			width: 1613,
			height: 1013,
			title: 'historyJacobsenTitle',
			text: 'historyJacobsenText',
			alt: 'historyJacobsenAlt',
			caption: 'historyJacobsenCaption',
			number: 'historyHeartNumber',
			hearts: [
				{ id: 'kirkevindue', number: '365b' },
				{ id: 'kors-i-ramme', number: '365d' },
				{ id: 'blomster-hjerte', number: '365e' },
				{ id: 'explosion', number: '365f' },
				{ id: 'superellipser', number: '365g' },
				{ id: 'plus', number: '365h' },
				{ id: 'uret', number: '366b' },
				{ id: 'circle', number: '366b' },
				{ id: 'firkant-i-firkant', number: '366g' },
				{ id: 'flower', number: '366h' }
			]
		},
		{
			id: 'knudsen-1975',
			image: 'julehjerter-1975.jpg',
			width: 450,
			height: 689,
			small: true,
			title: 'historyKnudsenTitle',
			text: 'historyKnudsenText',
			alt: 'historyKnudsenAlt',
			caption: 'historyKnudsenCaption',
			// The gallery's hearts from Per V. Mortensen's site, which the text names.
			heartsTitle: 'historyPermoHearts',
			hearts: [{ id: 'sun' }, { id: 'permo-sol' }, { id: 'permo-kroge' }, { id: 'permo-draaber' }]
		},
		{
			id: 'papermatrix',
			image: 'papermatrix-heart-043.jpg',
			width: 900,
			height: 1172,
			small: true,
			title: 'historyPapermatrixTitle',
			text: 'historyPapermatrixText',
			alt: 'historyPapermatrixAlt',
			caption: 'historyPapermatrixCaption',
			hearts: []
		}
	];
</script>

{#snippet linked(text: string)}
	{#each parseDescription(text) as segment, i (i)}
		{#if segment.href}<a href={segment.href} target="_blank" rel="noopener">{segment.text}</a
			>{:else}{segment.text}{/if}
	{/each}
{/snippet}

<div class="history">

	{#each SOURCES as source (source.id)}
		{@const src = `${base}/about/history/${source.image}`}
		{@const srcset = smallSrcset(`/about/history/${source.image}`, source.width, base)}
		<article class="source" class:floated={source.small} aria-labelledby={`history-${source.id}`}>
			<h2 id={`history-${source.id}`}>{t(source.title, lang)}</h2>
			<figure class:portrait={source.height > source.width} class:small={source.small}>
				{#if source.small}
					<img
						{src}
						{srcset}
						sizes="200px"
						alt={t(source.alt, lang)}
						width={source.width}
						height={source.height}
						loading="lazy"
					/>
				{:else}
					<a href={src} target="_blank" rel="noopener">
						<img
							{src}
							{srcset}
							sizes={source.height > source.width ? '(max-width: 480px) 92vw, 420px' : '(max-width: 760px) 92vw, 720px'}
							alt={t(source.alt, lang)}
							width={source.width}
							height={source.height}
							loading="lazy"
						/>
					</a>
				{/if}
				<figcaption>{@render linked(t(source.caption, lang))}</figcaption>
			</figure>
			<p>{@render linked(t(source.text, lang))}</p>
			{#if source.hearts.length}
				{@const number = source.number}
				<h3>{t(source.heartsTitle ?? 'historyOurVersions', lang)}</h3>
				<ul class="hearts">
					{#each source.hearts as heart (heart.id)}
						<li>
							<a href={heartHref(heart.id, lang)}>
								<img
									src={`${base}${heartImagePath(heart.id)}`}
									alt=""
									width="800"
									height="800"
									loading="lazy"
								/>
								<span class="name">{heartName(CARDS[heart.id]!, lang)}</span>
								{#if number && heart.number !== undefined}
									<span class="number">{t(number, lang, { n: String(heart.number) })}</span>
								{/if}
							</a>
						</li>
					{/each}
				</ul>
			{/if}
		</article>
	{/each}

</div>

<style>
	.history {
		display: flex;
		flex-direction: column;
		gap: 16px;
	}

	p {
		margin: 0;
		font-size: 16px;
		line-height: 1.55;
		color: var(--ink);
	}

	p a,
	figcaption a {
		color: var(--green);
		font-weight: 600;
		/* A finger's height, 24 px: padding on a link in running text moves no line, and the link still breaks with it. */
		padding-block: 4px;
	}

	.source {
		display: flex;
		flex-direction: column;
		gap: 12px;
		padding-top: 20px;
		border-top: 1px solid var(--line);
	}

	h2 {
		margin: 0;
		font-size: 21px;
		font-weight: 600;
		color: var(--deep);
	}

	h3 {
		margin: 4px 0 0;
		font-size: 14px;
		font-weight: 600;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--green);
	}

	figure {
		display: flex;
		flex-direction: column;
		gap: 6px;
		margin: 0;
	}

	figure img {
		display: block;
		width: 100%;
		height: auto;
		border: 1px solid var(--line);
		border-radius: 8px;
		background: var(--white);
	}

	/* A tall page would fill the screen at the column's full width. */
	figure.portrait {
		max-width: 420px;
	}

	/* One heart: not much bigger than the real one. */
	figure.small {
		max-width: 240px;
	}

	/* A small picture stands beside its text, which wraps round it. */
	.source.floated {
		display: flow-root;
	}

	.source.floated > * + * {
		margin-top: 12px;
	}

	.source.floated figure {
		float: left;
		width: 200px;
		margin-right: 24px;
		margin-bottom: 8px;
	}

	@media (max-width: 480px) {
		.source.floated figure {
			width: 140px;
			margin-right: 16px;
		}
	}

	figcaption {
		font-size: 13px;
		color: var(--muted);
	}

	.hearts {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(110px, 1fr));
		gap: 12px;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	/* Beside a small picture the row is narrower: four hearts still stand in it. */
	.source.floated .hearts {
		grid-template-columns: repeat(auto-fill, minmax(90px, 1fr));
	}

	.hearts a {
		display: flex;
		flex-direction: column;
		gap: 2px;
		color: var(--ink);
		text-decoration: none;
	}

	.hearts img {
		display: block;
		width: 100%;
		height: auto;
		border-radius: 8px;
	}

	.hearts .name {
		font-size: 14px;
		font-weight: 600;
		color: var(--green);
	}

	.hearts a:hover .name {
		color: var(--red);
	}

	.hearts .number {
		font-size: 12px;
		color: var(--muted);
	}
</style>
