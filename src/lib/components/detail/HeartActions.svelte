<!--
  The heart page's buttons — docs/redesign/DESIGN.md §4: get the template (the
  "Hent skabelon" dialog, for the printer PDF or a laser-cutter file —
  docs/redesign/DOWNLOAD.md), trace it from the screen (docs/redesign/TRACE.md),
  open the heart in the editor, share it, comment on its Pin, and for a heart
  someone sent by link, save it to "Mine hjerter".

  They stand in four places, and the page renders all four; CSS shows two of them.
  On a wider screen both are in the heart's card (HeartPanel): `card`, at its foot,
  has the two ways to get the template, each with what it takes, and the way to the
  guide; `corner`, beside the name, has the rest as glyphs. On a phone, `top`, under
  the thumbnails, is a wide "Tegn af" with sharing beside it, and `rest`, under the
  heart's text, has the template and the editor.
-->
<script lang="ts">
	import { CheckIcon, CloseIcon, DownloadIcon, PencilIcon, ShareIcon, TabletIcon } from '$lib/components/icons';
	import { onMount, type Snippet } from 'svelte';
	import { t, type Language } from '$lib/i18n';
	import { href as routeHref } from '$lib/i18n/routes';

	interface Props {
		lang: Language;
		/** False until the design has loaded; the download and tracing buttons wait for it. */
		hasDesign: boolean;
		/** Link target for "Rediger i editor". */
		editHref: string;
		/** A heart someone sent by link, which can be saved to this browser. */
		isShared?: boolean;
		savedShared?: boolean;
		/** Message from a failed save; shown in red. */
		errorNote?: string | null;
		/** Where "Vis i galleriet" goes once a shared heart has been saved. */
		galleryHref?: string;
		shareStatus: 'idle' | 'copied' | 'error';
		/** The heart's Pin on Pinterest, where it can be commented on; null for a heart without one. */
		pinHref?: string | null;
		/**
		 * The template as a PDF file ($lib/templatePdf), for a gallery heart. "Hent skabelon" is then a
		 * link to it, which works without the page's script and gives a reader of the HTML the file's
		 * address; with the script the click opens the dialog instead.
		 */
		pdfHref?: string | null;
		/** Opens the "Hent skabelon" dialog. */
		onDownload: (event: MouseEvent) => void;
		onEdit: () => void;
		onShare: () => void;
		onSaveShared: () => void;
		/** Gets the click, so the page knows which button to return focus to. */
		onTrace: (event: MouseEvent) => void;
		/** Where these buttons stand (above). */
		part: 'card' | 'corner' | 'top' | 'rest';
	}

	let {
		lang,
		hasDesign,
		editHref,
		isShared = false,
		savedShared = false,
		errorNote = null,
		galleryHref = '',
		shareStatus,
		pinHref = null,
		pdfHref = null,
		onDownload,
		onEdit,
		onShare,
		onSaveShared,
		onTrace,
		part
	}: Props = $props();

	// Both buttons open something the page's script draws (the dialog, the
	// tracing view), so in the prerendered HTML, and for a visitor without
	// JavaScript, they are disabled with a short reason rather than enabled
	// and dead. Hydration renders the same, then this turns them on.
	let hydrated = $state(false);
	onMount(() => {
		hydrated = true;
	});
	let waitTitle = $derived(hydrated ? undefined : t('needsJavaScript', lang));

	function openDialog(event: MouseEvent) {
		if (!hydrated) return;   // the link is followed: the file itself
		event.preventDefault();
		onDownload(event);
	}
</script>

{#snippet getButton(kind: string, label: Snippet)}
	{#if pdfHref && hasDesign}
		<a class="{kind} get" href={pdfHref} onclick={openDialog}>{@render label()}</a>
	{:else}
		<button class="{kind} get" type="button" onclick={onDownload} disabled={!hasDesign || !hydrated} title={waitTitle}>
			{@render label()}
		</button>
	{/if}
{/snippet}

{#snippet saveButton()}
	{#if isShared && hasDesign}
		{#if savedShared}
			<a class="btn btn-dark" href={galleryHref}>{t('showInGallery', lang)}</a>
		{:else}
			<button class="btn btn-dark" type="button" onclick={onSaveShared}>
				{t('saveToMyHearts', lang)}
			</button>
		{/if}
	{/if}
{/snippet}

{#snippet notes()}
	{#if isShared && savedShared}
		<p class="save-note" role="status">{t('savedToMyHearts', lang)}</p>
	{:else if errorNote}
		<p class="save-note save-error" role="alert">{errorNote}</p>
	{/if}
{/snippet}

{#snippet sharing()}
	<button
		class="btn btn-ghost btn-icon share"
		type="button"
		onclick={onShare}
		title={t('share', lang)}
		aria-label={t('share', lang)}
	>
		{#if shareStatus === 'copied'}
			<CheckIcon size={18} />
		{:else if shareStatus === 'error'}
			<CloseIcon size={18} />
		{:else}
			<ShareIcon size={18} />
		{/if}
		<!-- Where the browser has no share sheet the link is copied, which a tick alone did not say. -->
		{#if shareStatus !== 'idle'}
			<span class="share-note" class:is-error={shareStatus === 'error'} aria-hidden="true">
				{t(shareStatus === 'copied' ? 'linkCopied' : 'failed', lang)}
			</span>
		{/if}
	</button>
	{#if pinHref}
		<!-- The heart's Pin: the place to leave a comment on it. -->
		<a
			class="btn btn-ghost btn-icon pin"
			href={pinHref}
			target="_blank"
			rel="noopener"
			title={t('commentOnPinterest', lang)}
			aria-label={t('commentOnPinterest', lang)}
		>
			<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
				<path
					d="M12 0C5.37 0 0 5.37 0 12c0 5.08 3.16 9.42 7.62 11.17-.1-.95-.2-2.4.04-3.44.22-.94 1.4-5.96 1.4-5.96s-.35-.72-.35-1.78c0-1.66.97-2.9 2.17-2.9 1.02 0 1.52.77 1.52 1.69 0 1.03-.66 2.57-1 4-.28 1.2.6 2.17 1.78 2.17 2.13 0 3.77-2.25 3.77-5.5 0-2.87-2.06-4.88-5.01-4.88-3.41 0-5.42 2.56-5.42 5.2 0 1.03.4 2.14.9 2.74.1.12.11.22.08.34-.09.38-.3 1.2-.34 1.36-.05.22-.17.27-.4.16-1.5-.7-2.43-2.88-2.43-4.64 0-3.77 2.74-7.24 7.9-7.24 4.15 0 7.38 2.96 7.38 6.91 0 4.12-2.6 7.44-6.21 7.44-1.21 0-2.35-.63-2.74-1.37l-.75 2.84c-.27 1.04-1 2.35-1.49 3.14C9.57 23.81 10.76 24 12 24c6.63 0 12-5.37 12-12S18.63 0 12 0z"
				/>
			</svg>
		</a>
	{/if}
	<!-- The share button is a glyph, so its outcome is announced here. -->
	<span class="sr-only" role="status">
		{#if shareStatus === 'copied'}{t('linkCopied', lang)}{:else if shareStatus === 'error'}{t('failed', lang)}{/if}
	</span>
{/snippet}

{#if part === 'card'}
	{#snippet printLabel()}
		<DownloadIcon size={24} />
		<span class="choice-text">{t('printTemplate', lang)}<small>{t('printTemplateHint', lang)}</small></span>
	{/snippet}
	<div class="card">
		{@render saveButton()}
		{@render notes()}
		<div class="choices">
			{@render getButton('choice is-main', printLabel)}
			<button class="choice trace" type="button" onclick={onTrace} disabled={!hasDesign || !hydrated} title={waitTitle}>
				<TabletIcon size={24} />
				<span class="choice-text">{t('traceTheScreen', lang)}<small>{t('traceTheScreenHint', lang)}</small></span>
			</button>
		</div>
		<!-- For the visitor who has the template and not yet the craft. -->
		<a class="guide" href={routeHref('howTo', lang)}>{t('heartGuideLink', lang)} →</a>
	</div>
{:else if part === 'corner'}
	<div class="corner">
		<a class="btn btn-ghost btn-icon" href={editHref} onclick={onEdit} title={t('openInEditor', lang)} aria-label={t('openInEditor', lang)}>
			<PencilIcon size={18} />
		</a>
		{@render sharing()}
	</div>
{:else if part === 'top'}
	<div class="actions is-top">
		<button class="btn btn-outline trace" type="button" onclick={onTrace} disabled={!hasDesign || !hydrated} title={waitTitle}>
			<TabletIcon size={18} />
			{t('traceFromScreenPhone', lang)}
		</button>
		{@render sharing()}
	</div>
{:else}
	{#snippet getLabel()}
		<DownloadIcon size={18} />
		{t('getTemplate', lang)}
	{/snippet}
	<div class="actions">
		{@render saveButton()}
		{@render getButton('btn btn-primary', getLabel)}
		<a class="btn btn-outline edit" href={editHref} onclick={onEdit} title={t('openInEditor', lang)} aria-label={t('openInEditor', lang)}>
			<PencilIcon size={18} />
			<!-- A glyph alone was not read as "edit" (user test, December 2026), so the word stands beside it. -->
			<span>{t('editShort', lang)}</span>
		</a>
	</div>
	{@render notes()}
{/if}

<style>
	/* ---- a wider screen: in the heart's card ---- */
	.card {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 14px;
	}

	.choices {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 12px;
		width: 100%;
	}

	.choice {
		display: flex;
		align-items: center;
		gap: 12px;
		min-height: 66px;
		padding: 10px 15px;
		border: 1.5px solid var(--green);
		border-radius: 12px;
		box-sizing: border-box;
		background: var(--white);
		color: var(--green);
		font: inherit;
		font-size: 16px;
		font-weight: 700;
		line-height: 1.25;
		text-align: left;
		text-decoration: none;
		cursor: pointer;
	}

	.choice :global(svg) {
		flex: none;
	}

	.choice small {
		display: block;
		margin-top: 2px;
		font-size: 13px;
		font-weight: 500;
		color: var(--muted);
	}

	.choice:hover:not(:disabled) {
		background: var(--cream2);
	}

	.choice.is-main {
		background: var(--red);
		border-color: var(--red);
		color: var(--white);
	}

	.choice.is-main small {
		color: inherit;
	}

	.choice.is-main:hover:not(:disabled) {
		background: var(--red-hover);
		border-color: var(--red-hover);
	}

	.choice:disabled {
		opacity: 0.55;
		cursor: default;
	}

	.guide {
		padding: 3px 0;
		color: var(--green);
		font-size: 15px;
		font-weight: 600;
		text-decoration: none;
	}

	.guide:hover {
		color: var(--red);
	}

	.corner {
		display: flex;
		gap: 6px;
	}

	.share {
		position: relative;
	}

	/* A small label by the share button for the moment its glyph is a tick. */
	.share-note {
		position: absolute;
		top: calc(100% + 6px);
		right: 0;
		z-index: 1;
		padding: 5px 10px;
		border-radius: 8px;
		background: var(--deep);
		color: var(--white);
		font-size: 13px;
		font-weight: 600;
		line-height: 1.2;
		white-space: nowrap;
		pointer-events: none;
	}

	.share-note.is-error {
		background: var(--red);
	}

	.save-note {
		margin: 0;
		color: var(--green);
		font-size: 14px;
	}

	.save-error {
		color: var(--red);
	}

	/* ---- a phone (below 600px) ---- */
	.actions {
		display: none;
	}

	/* Under the thumbnails: "Tegn af", red and as wide as the row allows, since few
	   phones have a printer at hand and tracing from the screen needs none, with
	   sharing before it. Under the heart's text: the PDF and the editor, in equal
	   halves. */
	@media (max-width: 599px) {
		.card,
		.corner {
			display: none;
		}

		.actions {
			display: flex;
			gap: 8px;
		}

		/* On the landscape a see-through button lost its glyph where a fir came through. */
		.actions .btn-ghost {
			background: rgb(255 255 255 / 0.8);
		}

		.actions .btn-ghost:hover {
			background: var(--cream2);
		}

		.actions .trace {
			flex: 1;
			height: 52px;
			font-size: 17px;
			background: var(--red);
			border-color: var(--red);
			color: var(--white);
		}

		.actions .trace:hover:not(:disabled) {
			background: var(--red-hover);
			border-color: var(--red-hover);
			color: var(--white);
		}

		.actions.is-top .btn-icon {
			order: -1;
			width: 52px;
			height: 52px;
		}

		/* The share button is the row's first: its label opens above it, to the right. */
		.actions .share-note {
			top: auto;
			bottom: calc(100% + 6px);
			right: auto;
			left: 0;
		}

		.actions .get,
		.actions .edit {
			flex: 1 1 0;
			gap: 8px;
			min-width: 0;
			padding: 0 10px;
		}

		.actions .get {
			background: var(--white);
			border: 1.5px solid var(--green);
			color: var(--green);
		}

		.actions .get:hover:not(:disabled) {
			background: var(--cream2);
			color: var(--green);
		}
	}
</style>
