<!--
  "Jeres egne hjerter" / your own hearts, the statistics page's second part ($lib/pages/StatisticsPage): the
  designs visitors made themselves and downloaded. One little heart for each, together a heart again, with
  those drawn by hand as a smaller heart in the middle; a few numbers; what they were of (OwnFavourites); and the downloads week by week beside
  Klassisk 3×3's, which they passed once. Only counts are shown, and the drawings are never sent to the site.
-->
<script lang="ts">
	import OwnFavourites from '$lib/components/OwnFavourites.svelte';
	import { PencilIcon } from '$lib/components/icons';
	import heartCards from '$lib/data/heart-cards.json';
	import { t, type Language } from '$lib/i18n';
	import { heartHref, href } from '$lib/i18n/routes';
	import { STATISTICS, heartOfHearts } from '$lib/statistics/statistics';
	import { heartName, type Named } from '$lib/utils/heartName';

	let { lang }: { lang: Language } = $props();

	const CARDS = heartCards as Record<string, Named>;
	const { own, hearts, last } = STATISTICS;
	const total = own.designer + own.editor;

	const locale = $derived(lang === 'en' ? 'en-GB' : 'da-DK');
	const number = (n: number) => n.toLocaleString(locale);
	const day = (date: Date) => new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(date);
	const shortDay = (date: Date) => new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(date);
	const sunday = (monday: string) => new Date(Math.min(Date.parse(monday) + 6 * 864e5, Date.parse(last)));

	// The small hearts, each a square of half side 0.94 on its point under two half circles.
	const S = 0.94 * Math.SQRT2;
	const A = 0.94;
	const small = `l${(-S).toFixed(2)} ${(-S).toFixed(2)}a${A} ${A} 0 0 1 ${S.toFixed(2)} ${(-S).toFixed(2)}a${A} ${A} 0 0 1 ${S.toFixed(2)} ${S.toFixed(2)}z`;
	const middles = heartOfHearts(total);
	const draw = (some: [number, number][]) => some.map(([x, y]) => `M${x.toFixed(1)} ${(y + S).toFixed(1)}${small}`).join('');
	const inner = draw(middles.slice(0, own.editor));
	const outer = draw(middles.slice(own.editor));
	const box = (() => {
		const xs = middles.map(([x]) => x);
		const ys = middles.map(([, y]) => y);
		const left = Math.min(...xs) - 2;
		const top = Math.min(...ys) - 2;
		return `${left} ${top} ${Math.max(...xs) + 2 - left} ${Math.max(...ys) + 2 - top}`;
	})();

	// The weeks.
	const W = 640;
	const H = 250;
	const PAD = { left: 40, right: 14, top: 16, bottom: 34 };
	const weeks = own.weeks;
	const most = Math.ceil(Math.max(...weeks.flatMap((week) => [week.own, week.classic])) / 100) * 100;
	const step = (W - PAD.left - PAD.right) / (weeks.length - 1);
	const x = (i: number) => PAD.left + i * step;
	const y = (n: number) => H - PAD.bottom - (n / most) * (H - PAD.top - PAD.bottom);
	const line = (key: 'own' | 'classic') => weeks.map((week, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(week[key]).toFixed(1)}`).join('');
	const ticks = Array.from({ length: Math.floor(most / 100) + 1 }, (_, i) => i * 100);
	/** The week the own designs were furthest ahead of the classic, if they ever were. */
	const won = weeks.filter((week) => week.own > week.classic).sort((a, b) => b.own - b.classic - (a.own - a.classic))[0];
	const wonAt = won ? weeks.indexOf(won) : -1;
	let pointed = $state<number | null>(null);
	let shown = $derived(pointed ?? (wonAt >= 0 ? wonAt : weeks.length - 1));

	let facts = $derived([
		{ value: number(own.downloads), text: t('ownDesignsDownloads', lang) },
		{ value: t('ownDesignsOnceValue', lang, { part: Math.round((5 * own.once) / total) }), text: t('ownDesignsOnce', lang) },
		{
			value: number(own.starts[0]!.times),
			text: t('ownDesignsStart', lang, {
				first: heartName(CARDS[own.starts[0]!.id]!, lang),
				second: heartName(CARDS[own.starts[1]!.id]!, lang),
				times: own.starts[1]!.times
			})
		},
		{ value: number(own.random), text: t('ownDesignsRandom', lang) }
	]);
</script>

<section class="own" aria-labelledby="own-heading">
	<div class="picture">
		<svg viewBox={box} aria-hidden="true">
			<path class="designer" d={outer} />
			<path class="editor" d={inner} />
		</svg>
		<ul>
			<li><i class="designer"></i><span><b>{number(own.designer)}</b> {t('ownDesignsDesigner', lang)}</span></li>
			<li><i class="editor"></i><span><b>{number(own.editor)}</b> {t('ownDesignsEditor', lang)}</span></li>
		</ul>
	</div>

	<div class="words">
		<h2 id="own-heading">{t('ownDesignsTitle', lang)}</h2>
		<p>{t('ownDesignsLead', lang, { count: number(total), times: Math.floor(total / hearts.length) })}</p>
		<dl>
			{#each facts as fact (fact.text)}
				<div><dt>{fact.value}</dt><dd>{fact.text}</dd></div>
			{/each}
		</dl>
		<a class="btn btn-primary" href={href('generator', lang)}>
			<PencilIcon size={18} />
			{t('createNewHeart', lang)}
		</a>
	</div>

	<div class="favourites"><OwnFavourites {lang} /></div>

	{#if won}
		<div class="race">
			<h3>{t('ownDesignsWeekTitle', lang)}</h3>
			<p>{t('ownDesignsWeekText', lang, { from: day(new Date(won.monday)), to: day(sunday(won.monday)), own: won.own, classic: won.classic })}</p>
			<p class="key" aria-live="off">
				<span class="week">{t('ownDesignsWeekFrom', lang, { day: day(new Date(weeks[shown]!.monday)) })}</span>
				<span><i class="mine"></i>{t('ownDesignsOwn', lang)} <b>{weeks[shown]!.own}</b></span>
				<span><i class="classic"></i><a href={heartHref('classic-3x3', lang)}>{heartName(CARDS['classic-3x3']!, lang)}</a> <b>{weeks[shown]!.classic}</b></span>
			</p>
			<svg viewBox="0 0 {W} {H}" role="img" aria-label="{t('ownDesignsWeekAxis', lang)}: {weeks.map((week) => `${shortDay(new Date(week.monday))} ${week.own}/${week.classic}`).join(', ')}">
				{#each ticks as tick (tick)}
					<line class="grid" x1={PAD.left} x2={W - PAD.right} y1={y(tick)} y2={y(tick)} />
					<text x={PAD.left - 8} y={y(tick) + 4} text-anchor="end">{tick}</text>
				{/each}
				<line class="now" x1={x(shown)} x2={x(shown)} y1={PAD.top} y2={H - PAD.bottom} />
				<path class="line classic" d={line('classic')} />
				<path class="line mine" d={line('own')} />
				<circle class="dot classic" cx={x(shown)} cy={y(weeks[shown]!.classic)} r="5" />
				<circle class="dot mine" cx={x(shown)} cy={y(weeks[shown]!.own)} r="5" />
				{#each weeks as week, i (week.monday)}
					<text class="tick" class:narrow={i % 2 === 1} x={x(i)} y={H - 10} text-anchor="middle">{shortDay(new Date(week.monday))}</text>
					<rect
						class="hit"
						role="presentation"
						x={x(i) - step / 2}
						y="0"
						width={step}
						height={H}
						onpointerenter={() => (pointed = i)}
						onpointerleave={() => (pointed = null)}
					/>
				{/each}
			</svg>
		</div>
	{/if}
</section>

<style>
	.own {
		--mine: var(--red);
		--other: var(--green);
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		align-items: start;
		gap: 56px 64px;
		box-sizing: border-box;
		max-width: 1160px;
		margin: 0 auto;
		padding: 56px 40px 88px;
	}

	.picture svg {
		display: block;
		width: 100%;
		max-width: 520px;
		height: auto;
		margin: 0 auto;
	}

	path.designer {
		fill: var(--mine);
	}

	path.editor {
		fill: var(--other);
	}

	ul {
		display: grid;
		gap: 6px;
		width: fit-content;
		margin: 20px auto 0;
		padding: 0;
		list-style: none;
		font-size: 15px;
		color: var(--muted);
	}

	li {
		display: flex;
		align-items: baseline;
		gap: 10px;
	}

	i {
		flex: none;
		width: 12px;
		height: 12px;
		border-radius: 3px;
	}

	i.designer,
	i.mine {
		background: var(--mine);
	}

	i.editor,
	i.classic {
		background: var(--other);
	}

	b {
		color: var(--ink);
		font-weight: 600;
		font-variant-numeric: tabular-nums;
	}

	h2 {
		margin: 0 0 16px;
		font-size: 36px;
		line-height: 1.1;
	}

	h3 {
		margin: 0 0 8px;
		font-size: 22px;
	}

	p {
		margin: 0 0 24px;
		max-width: 62ch;
		font-size: 16px;
		line-height: 1.6;
		color: var(--muted);
	}

	dl {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 24px 28px;
		margin: 0 0 30px;
	}

	dt {
		font-size: 34px;
		font-weight: 600;
		line-height: 1.1;
		color: var(--red);
	}

	dd {
		margin: 4px 0 0;
		font-size: 15px;
		line-height: 1.5;
		color: var(--muted);
	}

	.favourites {
		grid-column: 1 / -1;
	}

	.race {
		grid-column: 1 / -1;
		width: 100%;
		max-width: 820px;
		justify-self: center;
	}

	.race p {
		margin-bottom: 12px;
	}

	.race .key {
		display: flex;
		flex-wrap: wrap;
		gap: 4px 20px;
		max-width: none;
		font-size: 15px;
	}

	.key span {
		display: inline-flex;
		align-items: center;
		gap: 7px;
	}

	.week {
		min-width: 11.5em;
	}

	.race svg {
		display: block;
		width: 100%;
		height: auto;
		overflow: visible;
	}

	.grid {
		stroke: var(--line);
	}

	.now {
		stroke: var(--sage-dark);
	}

	text {
		font-size: 13px;
		fill: var(--muted);
	}

	.line {
		fill: none;
		stroke-width: 2.5;
		stroke-linejoin: round;
		stroke-linecap: round;
	}

	.line.mine {
		stroke: var(--mine);
	}

	.line.classic {
		stroke: var(--other);
	}

	.dot {
		stroke: var(--page);
		stroke-width: 2;
	}

	.dot.mine {
		fill: var(--mine);
	}

	.dot.classic {
		fill: var(--other);
	}

	.hit {
		fill: transparent;
	}

	@media (max-width: 899px) {
		.own {
			grid-template-columns: minmax(0, 1fr);
			gap: 40px;
			padding: 40px 20px 64px;
		}

		.words {
			order: -1;
		}

		h2 {
			font-size: 30px;
		}
	}

	@media (max-width: 599px) {
		dl {
			gap: 20px;
		}

		dt {
			font-size: 28px;
		}

		text {
			font-size: 20px;
		}

		.narrow {
			display: none;
		}
	}
</style>
