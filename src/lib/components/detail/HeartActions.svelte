<!--
  The row of buttons under the detail page's info panel — docs/redesign/DESIGN.md
  §4: get the template (the "Hent skabelon" dialog, for the printer PDF or a
  laser-cutter file — docs/redesign/DOWNLOAD.md), trace it from the screen
  (docs/redesign/TRACE.md), open the heart in the editor, share it, and for a
  heart someone sent by link, save it to "Mine hjerter".

  The note underneath reports how the last save or share went.
-->
<script lang="ts">
	import { CheckIcon, CloseIcon, DownloadIcon, PencilIcon, ShareIcon, TabletIcon } from '$lib/components/icons';
	import { onMount } from 'svelte';
	import { t, type Language } from '$lib/i18n';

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
		/**
		 * On a phone the row is in two parts (the heart page renders both): `top`, under the
		 * thumbnails, is a wide "Tegn af" with sharing beside it and shows on phones only;
		 * `rest`, under the heart's text, is the whole row, of which a phone shows what `top` lacks.
		 */
		part?: 'top' | 'rest';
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
		part = 'rest'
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

<!-- One row: the two ways to get the template (download it, or trace it from
     the screen) carry labels; editing and sharing are glyph-only, with their
     names as tooltips and for screen readers, so the four fit on one line (five with the
     link to the heart's Pin). On a phone it is two rows, see `part`. -->
<div class="actions" class:is-top={part === 'top'} class:is-rest={part === 'rest'}>
	{#if part === 'rest' && isShared && hasDesign}
		{#if savedShared}
			<a class="btn btn-dark" href={galleryHref}>{t('showInGallery', lang)}</a>
		{:else}
			<button class="btn btn-dark" type="button" onclick={onSaveShared}>
				{t('saveToMyHearts', lang)}
			</button>
		{/if}
	{/if}
	{#if part === 'rest'}
	{#snippet getLabel()}
		<DownloadIcon size={18} />
		{t('getTemplate', lang)}
	{/snippet}
	{#if pdfHref && hasDesign}
		<a class="btn btn-primary get" href={pdfHref} onclick={openDialog}>{@render getLabel()}</a>
	{:else}
		<button
			class="btn btn-primary get"
			type="button"
			onclick={onDownload}
			disabled={!hasDesign || !hydrated}
			title={waitTitle}
		>
			{@render getLabel()}
		</button>
	{/if}
	{/if}
	<button
		class="btn btn-outline trace"
		type="button"
		onclick={onTrace}
		disabled={!hasDesign || !hydrated}
		title={waitTitle}
	>
		<TabletIcon size={18} />
		<!-- A phone's wide button has room for the whole name; the guide's »Tegn af« is its start. -->
		<span class="wide">{t('traceFromScreen', lang)}</span>
		<span class="narrow">{t('traceFromScreenPhone', lang)}</span>
	</button>
	{#if part === 'rest'}
	<a
		class="btn btn-outline edit"
		href={editHref}
		onclick={onEdit}
		title={t('openInEditor', lang)}
		aria-label={t('openInEditor', lang)}
	>
		<PencilIcon size={18} />
		<!-- A glyph alone was not read as "edit" (user test, December 2026), so the word stands beside it. -->
		<span>{t('editShort', lang)}</span>
	</a>
	{/if}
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
</div>

{#if part === 'top'}
	<!-- The notes belong to the whole row. -->
{:else if isShared && savedShared}
	<p class="save-note" role="status">{t('savedToMyHearts', lang)}</p>
{:else if errorNote}
	<p class="save-note save-error" role="alert">{errorNote}</p>
{/if}

<style>
	/* The gap to whatever sits above is the parent column's, not ours. */
	.actions {
		display: flex;
		gap: 12px;
		flex-wrap: wrap;
	}

	/* Under the panel the row crosses the landscape drawing, and a fully
	   transparent ghost button lost its label wherever a dark fir came through.
	   The same translucent white the thumbnails' captions wear keeps it readable
	   without turning it into a second outline button. */
	.actions .btn-ghost {
		background: rgb(255 255 255 / 0.8);
	}

	.actions .btn-ghost:hover {
		background: var(--cream2);
	}

	.narrow {
		display: none;
	}

	.actions .edit {
		gap: 8px;
		padding: 0 14px;
	}

	.share {
		position: relative;
	}

	/* A small label over the share button for the moment its glyph is a tick. */
	.share-note {
		position: absolute;
		bottom: calc(100% + 6px);
		left: 50%;
		transform: translateX(-50%);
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

	/* At 600px and up the row fits as the shared .btn draws it. Below that the
	   two labelled buttons tighten (10px padding, 6px icon gap, 14px text) and
	   the row's gap drops to 8px, so all four still sit on one line on a 390px
	   or 412px phone (348px of the 358px a 390 screen leaves). The two glyph
	   buttons keep their 44px. */
	/* The phone's top part is not shown on wider screens. */
	.actions.is-top {
		display: none;
	}

	/* A phone (below 600px) has the row in two parts. Under the thumbnails:
	   "Tegn af", red and as wide as the row allows, since few phones have a
	   printer at hand and tracing from the screen needs none, with sharing
	   beside it. Under the heart's text: the PDF and the editor. */
	@media (max-width: 599px) {
		.actions {
			gap: 8px;
			flex-wrap: nowrap;
		}

		.actions.is-top {
			display: flex;
		}

		.actions.is-rest .trace,
		.actions.is-rest .share,
		.actions.is-rest .pin {
			display: none;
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
			width: 52px;
			height: 52px;
		}

		/* Sharing stands before "Tegn af". */
		.actions.is-top .share,
		.actions.is-top .pin {
			order: -1;
		}

		/* "Hent skabelon" and the editor share the row equally. */
		.actions .edit {
			flex: 1 1 0;
		}

		/* The share button is the row's first on a phone: its label opens to the right. */
		.share-note {
			left: 0;
			transform: none;
		}

		.actions .get,
		.actions .edit {
			min-width: 0;
			padding: 0 10px;
		}

		.actions .get {
			flex: 1 1 0;
			background: var(--white);
			border: 1.5px solid var(--green);
			color: var(--green);
		}

		.actions .get:hover:not(:disabled) {
			background: var(--cream2);
			color: var(--green);
		}

		.wide {
			display: none;
		}

		.narrow {
			display: inline;
		}
	}

	.save-note {
		margin: 0;
		color: var(--green);
		font-size: 14px;
	}

	.save-error {
		color: var(--red);
	}
</style>
