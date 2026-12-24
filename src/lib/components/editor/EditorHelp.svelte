<!--
	Tegn's help, one window (the user's wish, 2026-12-24): first how to begin, a
	small heart where a pointer does the five things one does here beside the same
	five said in words, and under it the rest of the help. The page opens it by
	itself on the first visit, with that rest folded away; the help button opens
	it with the rest unfolded (`whole`).

	Everything drawn is a function of the time (`scene`), so a step can be played
	from its beginning by pressing its words. It plays through twice and rests on
	the finished heart; with reduced motion it stands still and each step shows
	how it ends.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import Modal from '$lib/components/Modal.svelte';
	import { CheckIcon, CloseIcon, SymmetryIcon } from '$lib/components/icons';
	import { LOBE_OUTLINE_COLORS } from '$lib/editor/outlineColors';
	import { t, tArray, type Language } from '$lib/i18n';
	import { generatorHref } from '$lib/i18n/routes';

	let { lang, open, whole = false, onClose }: { lang: Language; open: boolean; whole?: boolean; onClose: () => void } = $props();

	const STEPS = [
		{ title: 'introClick', text: 'introClickText', seconds: 2.4 },
		{ title: 'introDrag', text: 'introDragText', seconds: 3.9 },
		{ title: 'introSymmetry', text: 'introSymmetryText', seconds: 5 },
		{ title: 'introEdge', text: 'introEdgeText', seconds: 3.8 },
		{ title: 'introDone', text: 'introDoneText', seconds: 3.8 }
	] as const;
	const ROUNDS = 2;

	let step = $state(0);
	/** Seconds into the step. */
	let at = $state(0);
	let still = $state(false);
	let startEl = $state<HTMLButtonElement | null>(null);
	let round = 0;

	onMount(() => {
		still = matchMedia('(prefers-reduced-motion: reduce)').matches;
	});

	function play(from: number): void {
		step = from;
		at = still ? STEPS[from]!.seconds : 0;
		round = 0;
	}

	$effect(() => {
		if (!open) return;
		play(0);
		if (still) return;
		let last = performance.now();
		let frame = requestAnimationFrame(function tick(now) {
			// A tab left and come back to goes on from where it was.
			at += Math.min(0.1, (now - last) / 1000);
			last = now;
			if (at >= STEPS[step]!.seconds) {
				if (step < STEPS.length - 1) {
					step += 1;
					at = 0;
				} else if (round < ROUNDS - 1) {
					round += 1;
					step = 0;
					at = 0;
				} else at = STEPS[step]!.seconds;
			}
			frame = requestAnimationFrame(tick);
		});
		return () => cancelAnimationFrame(frame);
	});

	/** How far a movement from `a` to `b` has come at `s`, slow at both ends. */
	const ease = (s: number, a: number, b: number) => {
		const x = Math.min(1, Math.max(0, (s - a) / (b - a)));
		return x * x * (3 - 2 * x);
	};
	const between = (p: Point, q: Point, k: number): Point => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
	type Point = readonly [number, number];

	// The weave is a square 100 wide, turned a quarter of a half turn on a canvas 400 by 404, the buttons under it.
	const HEART = 'translate(100 78) rotate(45 100 100) scale(2)';
	const onCanvas = (u: number, v: number): Point => [200 + (u - v) * Math.SQRT2, 178 + (u + v - 100) * Math.SQRT2];
	const THIRD = 100 / 3;
	/** How far the handles of the cut are drawn aside; the cut itself goes three quarters as far. */
	const BEND = 18;
	/** How far in the outer edge is pulled: the width of the strip it makes. */
	const PULL = 10;

	const REST: Point = [330, 292];
	/** The two of the panel's three symmetry rows that this heart takes, each with its name and its button. */
	const CHIPS = [
		{ row: 'lobe', label: 'editorWithinLobe', x: 16 },
		{ row: 'lobes', label: 'editorBetweenLobes', x: 148 }
	] as const;
	const CHIP_AT: readonly Point[] = CHIPS.map(({ x }) => [x + 84, 376]);
	const DONE: Point = [340, 376];

	// What each step does is what the editor does: a handle bends its end of the cut, the
	// lobe's symmetry carries the bend to its other cut, the lobes' to the other lobe, and with both on, an edge pulled in makes a strip along all four.
	let scene = $derived.by(() => {
		const s = at;
		const during = (n: number, a: number, b: number) => (step < n ? 0 : step > n ? 1 : ease(s, a, b));
		const first = BEND * during(1, 0.8, 1.6);
		const last = BEND * during(1, 2.3, 3.1);
		const pull = PULL * during(3, 1.4, 2.3);
		const cutAt = onCanvas(50, THIRD);
		const handle = [onCanvas(33, THIRD - first), onCanvas(67, THIRD - last)] as const;
		const edge = onCanvas(50, 100 - pull);
		const pointer = step === 0 ? between(REST, cutAt, ease(s, 0.3, 1.3))
			: step === 1 ? (s < 1.7 ? between(cutAt, handle[0], ease(s, 0.1, 0.6)) : between(handle[0], handle[1], ease(s, 1.7, 2.2)))
			: step === 2 ? (s < 2.2 ? between(handle[1], CHIP_AT[0]!, ease(s, 0.1, 1)) : between(CHIP_AT[0]!, CHIP_AT[1]!, ease(s, 2.2, 2.8)))
			: step === 3 ? between(CHIP_AT[1]!, edge, ease(s, 0.1, 1))
			: between(edge, DONE, ease(s, 0.1, 1.1));
		// When the button goes down: a click, or, on a handle and the edge, a drag.
		const pressed = [1.45, -1, s < 2.2 ? 1.15 : 2.95, 1.2, 1.25][step]!;
		const pulling = step === 3 && s >= 1.2 && s < 2.45;
		return {
			first,
			last,
			second: during(2, 1.3, 1.9),
			other: during(2, 3.1, 3.8),
			pull,
			pointer,
			down: pulling || (step === 1 ? (s > 0.7 && s < 1.65) || (s > 2.25 && s < 3.2) : Math.abs(s - pressed) < 0.13),
			ring: step === 1 || s < pressed ? 0 : Math.min(1, (s - pressed) / 0.5),
			chosen: (step === 0 && s >= 1.45) || step === 1 || step === 2 || (step === 3 && s < 1.2),
			mirrored: [1.15, 2.95].map((from) => step > 2 || (step === 2 && s >= from)),
			pulling,
			finished: step === 4 ? ease(s, 1.35, 1.95) : 0
		};
	});

	/** A cut across the square at `y` for the lobe whose strips lie that way, its two handles drawn aside. */
	const cut = (lobe: 'left' | 'right', y: number, first = 0, last = first) =>
		lobe === 'left' ? `M0,${y}C33,${y + first} 67,${y + last} 100,${y}` : `M${y},0C${y + first},33 ${y + last},67 ${y},100`;
	const LOBES = ['left', 'right'] as const;
	let cuts = $derived([
		{ lobe: 'left', d: cut('left', THIRD, -scene.first, -scene.last) },
		{ lobe: 'left', d: cut('left', 2 * THIRD, BEND * scene.second) },
		{ lobe: 'right', d: cut('right', THIRD, -BEND * scene.other) },
		{ lobe: 'right', d: cut('right', 2 * THIRD, BEND * scene.other) }
	] as const);
	// The strips the pulled edge makes, one along each edge.
	let pulled = $derived(scene.pull > 0 ? LOBES.flatMap((lobe) => [0, 100].map((edge) => ({ lobe, edge, d: cut(lobe, Math.abs(edge - scene.pull)) }))) : []);
	const edges = LOBES.flatMap((lobe) => [0, 100].map((y) => ({ lobe, d: cut(lobe, y) })));
	/** What lies between a cut and the edge of the square at `edge`. */
	const beside = (lobe: 'left' | 'right', d: string, edge: number) => `${d}${lobe === 'left' ? `V${edge}H0Z` : `H${edge}V0Z`}`;
	// The colour changes at every cut: what lies beside an odd number of them.
	let picture = $derived([...cuts.map(({ lobe, d }) => beside(lobe, d, 0)), ...pulled.map(({ lobe, edge, d }) => beside(lobe, d, edge))].join(''));
	const outline = { left: LOBE_OUTLINE_COLORS.left, right: LOBE_OUTLINE_COLORS.right };
</script>

<!-- No history entry: on the first visit no press opened it, and the page rewrites its own address as it starts. -->
<Modal {open} labelledBy="help-title" width="min(820px, 100%)" maxHeight="92dvh" column initialFocus={startEl} closeOnBack={false} {onClose}>
	<div class="head">
		<h2 id="help-title">{t('introTitle', lang)}</h2>
		<button type="button" class="btn btn-sm btn-ghost btn-icon" onclick={onClose} aria-label={t('helpCloseAriaLabel', lang)}>
			<CloseIcon size={20} />
		</button>
	</div>
	<div class="body">
	<div class="intro">
		<svg viewBox="0 0 400 404" aria-hidden="true">
			<rect width="400" height="404" rx="12" class="canvas" />
			<path d="M192,0H208V44L200,52L192,44Z" class="dark" opacity={scene.finished} />
			<g transform={HEART}>
				<path d="M0.3,0H0A50,50 0 0 0 0,100H0.3Z" class="light" />
				<path d="M0,0A50,50 0 0 1 100,0Z" class="dark" />
				<rect width="100" height="100" class="light" />
				<path d={picture} class="dark" fill-rule="evenodd" />
				<g opacity={1 - scene.finished}>
					{#each [...edges, ...cuts, ...pulled] as { lobe, d }, i (i)}
						<path {d} class="cut under" />
						<path {d} class="cut" stroke={outline[lobe]} />
					{/each}
				</g>
				{#if scene.pulling}
					<path d={cut('left', 100 - scene.pull)} class="cut chosen" />
				{/if}
				{#if scene.chosen}
					{@const handles = [[0, 33, THIRD - scene.first], [100, 67, THIRD - scene.last]] as const}
					<path d={cuts[0].d} class="cut chosen" />
					{#each handles as [end, x, y] (end)}
						<path d="M{end},{THIRD}L{x},{y}" class="arm" />
						<circle cx={x} cy={y} r="2.5" class="handle" />
						<rect x={end - 2.3} y={THIRD - 2.3} width="4.6" height="4.6" class="end" />
					{/each}
				{/if}
			</g>
			{#each CHIPS as { row, label, x }, i (row)}
				<text {x} y="346" class="label">{t(label, lang)}</text>
				<g class="chip" class:on={scene.mirrored[i]}>
					<rect {x} y="354" width="120" height="36" rx="10" />
					<SymmetryIcon {row} mode="sym" size={24} x={x + 14} y={360} />
					<text x={x + 76} y="377">{t('editorSym', lang)}</text>
				</g>
			{/each}
			<g class="done">
				<rect x="288" y="354" width="96" height="36" rx="10" />
				<text x="336" y="377">{t('editorDone', lang)} ✓</text>
			</g>
			{#if !still}
				<g transform="translate({scene.pointer[0]} {scene.pointer[1]})">
					{#if scene.ring > 0 && scene.ring < 1}
						<circle r={6 + 18 * scene.ring} class="ring" opacity={1 - scene.ring} />
					{/if}
					<path d="M0,0V21L5.6,16.4L9.4,25L13.6,23.2L9.8,14.8H17Z" class="pointer" transform="scale({scene.down ? 1.05 : 1.25})" />
				</g>
			{/if}
		</svg>
		<ol>
			{#each STEPS as { title, text }, i (title)}
				<li>
					<button type="button" class="step" class:current={i === step} aria-current={i === step ? 'step' : undefined} onclick={() => play(i)}>
						<span class="number">{i + 1}</span>
						<span><strong>{t(title, lang)}</strong>{t(text, lang)}</span>
					</button>
				</li>
			{/each}
		</ol>
	</div>
	<p class="figure">{t('hintFigure', lang)} <a href={generatorHref(lang, 'figure')}>{t('hintFigureLink', lang)}</a></p>
	<details open={whole}>
		<summary>{t('helpMore', lang)}</summary>
		<section>
			<h3>{t('helpSectionWhatAreTitle', lang)}</h3>
			<p>{@html t('helpSectionWhatAreText', lang)}</p>
		</section>

		<section>
			<h3>{t('helpSectionBasicStructureTitle', lang)}</h3>
			<p>{@html t('helpSectionBasicStructureText', lang)}</p>
		</section>

		<section>
			<h3>{t('helpSectionEditingCurvesTitle', lang)}</h3>
			<ul>
				{#each tArray('helpSectionEditingCurvesBullets', lang) as item, i (i)}
					<li>{@html item}</li>
				{/each}
			</ul>
		</section>

		<section>
			<h3>{t('helpSectionShortcutsTitle', lang)}</h3>
			<ul>
				{#each tArray('helpSectionShortcutsBullets', lang) as item, i (i)}
					<li>{@html item}</li>
				{/each}
			</ul>
		</section>

		<section>
			<h3>{t('helpSectionSymmetryTitle', lang)}</h3>
			<p>{t('helpSectionSymmetryIntro', lang)}</p>
			<ul>
				{#each tArray('helpSectionSymmetryBullets', lang) as item, i (i)}
					<li>{@html item}</li>
				{/each}
			</ul>
			<p>{@html t('helpSectionSymmetryNote', lang)}</p>
		</section>

		<section>
			<h3>{t('helpSectionEscherTitle', lang)}</h3>
			<ul>
				{#each tArray('helpSectionEscherBullets', lang) as item, i (i)}
					<li>{@html item}</li>
				{/each}
			</ul>
		</section>

		<section>
			<h3>{t('helpSectionRequirementsTitle', lang)}</h3>
			<p>{t('helpSectionRequirementsIntro', lang)}</p>
			<ul>
				{#each tArray('helpSectionRequirementsBullets', lang) as item, i (i)}
					<li>{@html item}</li>
				{/each}
			</ul>
		</section>

		<section>
			<h3>{t('helpSectionTipsTitle', lang)}</h3>
			<ul>
				{#each tArray('helpSectionTipsBullets', lang) as item, i (i)}
					<li>{item}</li>
				{/each}
				<!-- A motif, such as a tree, is hard to draw cut by cut: the design page makes it. -->
				<li>{t('helpFigureTip', lang)} <a href={generatorHref(lang, 'figure')}>{t('hintFigureLink', lang)}</a></li>
			</ul>
		</section>
	</details>
	</div>
	<div class="foot">
		<button type="button" class="btn btn-primary" bind:this={startEl} onclick={onClose}>{t('introStart', lang)} <CheckIcon size={18} /></button>
	</div>
</Modal>

<style>
	h2 {
		margin: 0;
		font-size: 26px;
		font-weight: 600;
		line-height: 1.2;
		color: var(--deep);
	}

	.intro {
		display: grid;
		grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
		align-items: center;
		gap: 20px;
	}

	svg {
		display: block;
		width: 100%;
		height: auto;
	}

	.canvas {
		fill: #d6e1d0;
	}

	.light {
		fill: #fffdf6;
	}

	.dark {
		fill: #b82535;
	}

	.cut {
		fill: none;
		stroke-width: 1;
	}

	.cut.under {
		stroke: #000;
		stroke-width: 1.8;
	}

	.cut.chosen {
		stroke: #111;
		stroke-width: 2.4;
	}

	.arm {
		fill: none;
		stroke: #666;
		stroke-width: 0.6;
	}

	.handle,
	.end {
		fill: #eee;
		stroke: #111;
		stroke-width: 0.8;
	}

	.end {
		fill: #ffcc00;
	}

	.chip {
		color: var(--green);
	}

	.chip.on {
		color: #fff;
	}

	.chip rect {
		fill: var(--white);
		stroke: var(--line);
		stroke-width: 1.5;
	}

	.chip.on rect {
		fill: var(--green);
		stroke: var(--green);
	}

	.done rect {
		fill: var(--red);
	}

	text {
		font-size: 15px;
		font-weight: 600;
		text-anchor: middle;
		fill: var(--green);
	}

	.label {
		font-size: 12.5px;
		text-anchor: start;
	}

	.chip.on text,
	.done text {
		fill: #fff;
	}

	.pointer {
		fill: #111;
		stroke: #fff;
		stroke-width: 1.6;
		stroke-linejoin: round;
	}

	.ring {
		fill: none;
		stroke: #111;
		stroke-width: 2;
	}

	ol {
		display: grid;
		gap: 6px;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.step {
		display: flex;
		gap: 12px;
		width: 100%;
		padding: 10px 12px;
		border: 0;
		border-radius: 12px;
		background: none;
		color: var(--muted);
		font: inherit;
		font-size: 15px;
		line-height: 1.4;
		text-align: left;
		cursor: pointer;
	}

	.step.current {
		background: var(--cream2);
		color: var(--ink);
	}

	.step strong {
		display: block;
		font-weight: 600;
		color: var(--deep);
	}

	.number {
		flex: none;
		width: 26px;
		height: 26px;
		border-radius: 50%;
		background: #e7eede;
		color: var(--green);
		font-size: 14px;
		font-weight: 700;
		line-height: 26px;
		text-align: center;
	}

	.step.current .number {
		background: var(--green);
		color: #fff;
	}

	/* The window's head and its button stand still; what is between them scrolls. */
	.head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		margin-bottom: 14px;
	}

	.body {
		min-height: 0;
		overflow-y: auto;
	}

	.figure {
		margin: 16px 0 0;
		font-size: 14px;
		color: var(--muted);
	}

	.body :global(a) {
		color: var(--green);
		font-weight: 600;
	}

	.foot {
		display: flex;
		justify-content: flex-end;
		margin-top: 16px;
	}

	details {
		margin-top: 14px;
		border-top: 1px solid var(--line);
	}

	summary {
		padding: 12px 0;
		font-size: 15px;
		font-weight: 600;
		color: var(--green);
		cursor: pointer;
	}

	section {
		margin-bottom: 20px;
		font-size: 15px;
		line-height: 1.55;
		color: var(--ink);
	}

	h3 {
		margin: 0 0 6px;
		font-size: 16px;
		font-weight: 600;
		color: var(--deep);
	}

	section p {
		margin: 0;
	}

	section ul {
		margin: 6px 0;
		padding-left: 20px;
		list-style: disc;
	}

	section li {
		margin-bottom: 4px;
	}

	@media (max-width: 699px) {
		h2 {
			font-size: 21px;
		}

		.intro {
			grid-template-columns: 1fr;
			gap: 10px;
		}

		svg {
			max-width: 330px;
			margin: 0 auto;
		}

		ol {
			gap: 0;
		}

		.step {
			padding: 7px 8px;
			font-size: 14px;
		}

		.foot {
			margin-top: 12px;
		}

		.foot .btn {
			width: 100%;
		}
	}
</style>
