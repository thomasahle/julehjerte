<!--
  The detail page's right-hand text panel — docs/redesign/DESIGN.md §4.

  Name and credit, the paragraph about this heart, the two facts (difficulty and
  symmetry) and a link on to the illustrated guide. A translucent white card,
  because it sits on the scene's sky.

  The five weaving steps used to be repeated here; they now live only on
  /saadan-goer-du/ (the guide the link leads to), and every gallery heart has a
  written description of its own instead — $lib/data/heartDescriptions.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import DifficultyDots from '$lib/components/DifficultyDots.svelte';
	import { PencilIcon } from '$lib/components/icons';
	import { t, type Language } from '$lib/i18n';
	import type { HeartInfo } from '$lib/types/heart';
	import { parseDescription } from '$lib/utils/descriptionLinks';
	import { hasDefaultName } from '$lib/utils/defaultName';
	import type { TemplateSymmetry } from '$lib/utils/symmetry';

	/** One "Udgiver: …" row under the credit line, optionally a link. */
	interface MetaRow {
		label: string;
		value: string;
		url: string | null;
	}

	interface Props {
		lang: Language;
		info: HeartInfo;
		/** "af Thomas · 3 × 3 striber" — already formatted by stripsLabel(). */
		stripsLabel: string;
		description?: string | null;
		/** Publisher, source, date … whichever the heart carries. */
		extraMeta?: MetaRow[];
		/** One template for both lobes (and why), or null for one per side. */
		templateSymmetry: TemplateSymmetry;
		/** A heart someone sent by link, not one from the gallery. */
		isShared?: boolean;
		/**
		 * A heart of the visitor's own: its name, author and description are written here (the editor has
		 * no form for them), and this keeps what was written.
		 */
		onDetails?: (details: { name: string; author: string; description: string }) => void;
		/** Open the form as the heart arrives: it came from the editor under a name nobody typed. */
		askDetails?: boolean;
		/** Links to plain checks of more strips in Tegn, under the description (the classic 3 × 3). */
		moreStrips?: { strips: number; href: string }[];
		/** The small buttons beside the name, and the large ones at the card's foot; a phone has its own outside the card. */
		corner?: Snippet;
		foot?: Snippet;
	}

	let {
		lang,
		info,
		stripsLabel,
		description = null,
		extraMeta = [],
		templateSymmetry,
		isShared = false,
		onDetails,
		askDetails = false,
		moreStrips = [],
		corner,
		foot
	}: Props = $props();

	// The form the visitor's own heart is named in, opened from the line under the description.
	let editing = $state(false);
	let draft = $state({ name: '', author: '', description: '' });
	let nameInput = $state<HTMLInputElement | null>(null);
	function startEditing(focus = true): void {
		draft = { name: info.name, author: info.author ?? '', description: description ?? '' };
		editing = true;
		if (focus) queueMicrotask(() => nameInput?.select());
	}
	// Asked once, and without taking the focus from the page the visitor has just come to.
	let asked = false;
	$effect(() => {
		if (askDetails && onDetails && !asked) {
			asked = true;
			startEditing(false);
		}
	});
	function keepDetails(event: SubmitEvent): void {
		event.preventDefault();
		onDetails?.({ name: draft.name.trim() || info.name, author: draft.author.trim(), description: draft.description.trim() });
		editing = false;
	}
</script>

<div class="panel">
	{#if isShared}
		<p class="shared-note">{t('sharedHeart', lang)}</p>
	{/if}

	{#if corner}
		<div class="panel-corner">{@render corner()}</div>
	{/if}

	<div class="panel-head" class:has-corner={corner}>
		<h1>{info.name}</h1>
		<p class="credit">
			{#if info.author}
				{t('by', lang)}
				{#if info.authorUrl}
					<a href={info.authorUrl} target="_blank" rel="noopener noreferrer">{info.author}</a>
				{:else}
					{info.author}
				{/if}
				&middot;
			{/if}
			{stripsLabel}
		</p>
		{#if extraMeta.length}
			<p class="credit-extra">
				{#each extraMeta as row, i (row.label)}
					{#if i > 0}&middot;{/if}
					<span>
						{row.label}:
						{#if row.url}
							<a href={row.url} target="_blank" rel="noopener noreferrer">{row.value}</a>
						{:else}
							{row.value}
						{/if}
					</span>
				{/each}
			</p>
		{/if}
	</div>

	{#if description}
		<div class="about">
			<!-- A credit in the paragraph is a link ("[words](https://…)", $lib/utils/descriptionLinks). -->
			<p class="description">
				{#each parseDescription(description) as segment, i (i)}
					{#if segment.href}<a href={segment.href} rel="noopener noreferrer" target="_blank">{segment.text}</a>{:else}{segment.text}{/if}
				{/each}
			</p>
		</div>
	{/if}

	{#if moreStrips.length}
		<p class="more-strips">
			{t('moreStripsHint', lang)}
			{#each moreStrips as { strips, href } (strips)}
				<a {href}>{strips} × {strips}</a>
			{/each}
		</p>
	{/if}

	{#if onDetails && editing}
		<form class="details" onsubmit={keepDetails}>
			<label class="field">
				{t('name', lang)}
				<!-- A name nobody typed ("Mit hjerte") is selected when the field is entered, so typing replaces it:
				     typed after it, it gave "Mit hjerteBølger" (user test, December 2026). -->
				<input
					bind:this={nameInput}
					type="text"
					name="heart-name"
					autocomplete="off"
					bind:value={draft.name}
					onfocus={(e) => hasDefaultName(e.currentTarget.value) && e.currentTarget.select()}
				/>
			</label>
			<label class="field">
				{t('author', lang)}
				<input type="text" name="author" autocomplete="name" placeholder={t('yourName', lang)} bind:value={draft.author} />
			</label>
			<label class="field">
				{t('description', lang)}
				<textarea name="description" autocomplete="off" rows="3" placeholder={t('optionalDescription', lang)} bind:value={draft.description}></textarea>
			</label>
			<div class="details-actions">
				<button type="button" class="btn btn-sm btn-ghost" onclick={() => (editing = false)}>{t('cancel', lang)}</button>
				<button type="submit" class="btn btn-sm btn-dark">{t('saveHeartDetails', lang)}</button>
			</div>
		</form>
	{:else if onDetails}
		<button type="button" class="edit-details" onclick={() => startEditing()}>
			<PencilIcon size={15} />{t('editHeartDetails', lang)}
		</button>
	{/if}

	<div class="facts">
		<div class="fact">
			<span class="fact-label">{t('difficulty', lang)}</span>
			<DifficultyDots level={info.difficulty} {lang} size={10} />
		</div>
		<div class="fact">
			<span class="fact-label">{t('symmetry', lang)}</span>
			<span class="fact-value">
				{t(
					templateSymmetry === 'mirror'
						? 'symmetryOneTemplate'
						: templateSymmetry === 'rotation'
							? 'symmetryOneTemplateTurned'
							: 'symmetryTwoTemplates',
					lang
				)}
			</span>
		</div>
	</div>

	{#if foot}
		<div class="panel-foot">{@render foot()}</div>
	{/if}
</div>

<style>
	.panel {
		position: relative;
		display: flex;
		flex-direction: column;
		gap: 22px;
		padding: 24px 28px;
		border-radius: 16px;
		/* Frosted, not opaque, but at 55% the moon, the stag and the stars showed
		   through the paragraph. The darkest the drawing gets behind the panel is
		   a fir at about #324f3c (measured 1100–1920px over several hearts), and
		   --muted, the faintest text here, needs 90% white over that for 4.5:1
		   (4.6:1; 4.5:1 even over the drawing's darkest green, #203b2a). */
		background: rgb(255 255 255 / 0.9);
	}

	.shared-note {
		margin: 0;
		color: var(--green);
		font-size: 12px;
		font-weight: 600;
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}

	.panel-head {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}

	.panel h1 {
		margin: 0;
		font-size: 44px;
		font-weight: 600;
		line-height: 1.05;
		color: var(--deep);
	}

	/* Three glyph buttons and a little air: a long name breaks before them. */
	.panel-corner {
		position: absolute;
		top: 22px;
		right: 22px;
	}

	.has-corner h1 {
		padding-right: 144px;
	}

	.panel-foot {
		padding-top: 18px;
		border-top: 1px solid var(--line);
	}

	.credit {
		margin: 0;
		font-size: 16px;
		color: var(--muted);
	}

	.credit-extra {
		margin: 0;
		font-size: 14px;
		color: var(--muted);
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}

	.credit a,
	.credit-extra a {
		color: var(--green);
		text-decoration: none;
	}

	.credit a:hover,
	.credit-extra a:hover {
		color: var(--red);
		text-decoration: underline;
	}

	.about {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 12px;
	}

	.description a {
		color: var(--green);
		text-decoration: underline;
		text-underline-offset: 3px;
	}

	.description a:hover {
		color: var(--red);
	}

	.description {
		margin: 0;
		font-size: 17px;
		line-height: 1.5;
		color: var(--ink);
	}

	.more-strips {
		margin: 0;
		font-size: 17px;
		line-height: 1.5;
		color: var(--ink);
	}

	/* A little room round each, so a finger finds the right one. */
	.more-strips a {
		display: inline-block;
		padding: 4px 6px;
		margin: -4px 0;
		color: var(--green);
		white-space: nowrap;
		text-decoration: underline;
		text-underline-offset: 3px;
	}

	.more-strips a:hover {
		color: var(--red);
	}

	.edit-details {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		align-self: flex-start;
		min-height: 32px;
		margin: -8px 0;
		padding: 0;
		border: 0;
		background: none;
		color: var(--green);
		font: inherit;
		font-size: 14px;
		font-weight: 600;
		cursor: pointer;
	}

	.edit-details:hover {
		color: var(--red);
	}

	.details {
		display: flex;
		flex-direction: column;
		gap: 12px;
	}

	.field {
		display: flex;
		flex-direction: column;
		gap: 6px;
		font-size: 13px;
		font-weight: 600;
		color: var(--muted);
	}

	.field input,
	.field textarea {
		width: 100%;
		min-height: 40px;
		padding: 8px 10px;
		border: 1.5px solid var(--line);
		border-radius: 8px;
		background: var(--white);
		box-sizing: border-box;
		font: inherit;
		font-size: 16px;
		font-weight: 400;
		color: var(--ink);
	}

	.field textarea {
		min-height: 80px;
		resize: vertical;
	}

	.field input:focus,
	.field textarea:focus {
		border-color: var(--green);
	}

	.details-actions {
		display: flex;
		justify-content: flex-end;
		gap: 8px;
	}

	.facts {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 16px;
		/* No line under the list: the box's own edge ends it. */
		padding: 16px 0 0;
		border-top: 1px solid var(--line);
	}

	.fact {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}

	.fact-label {
		font-size: 12px;
		font-weight: 600;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--muted);
	}

	.fact-value {
		font-size: 15px;
		color: var(--ink);
	}



	/* Below 1100 the panel stacks under the stage and grows down into the
	   landscape drawing at the foot of the scene: firs, deer and gold stars came
	   through the then 55% white and sat between the lines of the paragraph. Over
	   plain sky the frosted card is the intended treatment, so only the widths
	   that share space with the drawing get an opaque ground. */
	@media (max-width: 1099px) {
		.panel {
			background: var(--white);
		}
	}

	@media (max-width: 899px) {
		.panel h1 {
			font-size: 36px;
		}
	}

	@media (max-width: 599px) {
		.panel {
			padding: 20px 18px;
			gap: 18px;
		}

		.panel-corner,
		.panel-foot {
			display: none;
		}

		/* A phone has the name above the picture (the heart page's .phone-title);
		   here it stays for screen readers only. */
		.panel h1 {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip-path: inset(50%);
			white-space: nowrap;
			padding: 0;
		}

		/* The credit line is in that box too. With nothing else to show, the
		   head takes no room. */
		.credit {
			display: none;
		}

		.panel-head:not(:has(.credit-extra)) {
			display: contents;
		}

		.description,
		.more-strips {
			font-size: 16px;
		}

		.facts {
			grid-template-columns: minmax(0, 1fr);
		}
	}
</style>
