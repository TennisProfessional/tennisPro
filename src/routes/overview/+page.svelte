<script>
	import { resolve } from '$app/paths';
	import Frame from '$lib/analysis/Frame.svelte';
	import Chart from '$lib/analysis/Chart.svelte';
	import { token } from '$lib/analysis/highcharts.js';
	import Icon from '$lib/ui/Icon.svelte';
	import { clock, getAnalysis, getMatches } from '$lib/mock/matches.js';

	const matches = $derived(getMatches());
	const done = $derived(
		matches
			.filter((m) => m.status === 'ready')
			.map((m) => {
				const a = getAnalysis(m.id);
				const won = a.h2h.near.won;
				return { ...m, a, winPct: won === null ? null : won / a.summary.rallies };
			})
			.sort((x, y) => x.date.localeCompare(y.date))
	);
	const pending = $derived(matches.filter((m) => m.status !== 'ready'));
	const latest = $derived(done.at(-1));
	const scored = $derived(done.filter((m) => m.winPct !== null));

	const totals = $derived([
		['Matches analyzed', done.length],
		['Court time', hours(done.reduce((s, m) => s + m.duration, 0))],
		['Rallies tracked', done.reduce((s, m) => s + m.a.summary.rallies, 0).toLocaleString()],
		['Shots tracked', done.reduce((s, m) => s + m.a.summary.shots, 0).toLocaleString()],
		['Longest rally', `${Math.max(...done.map((m) => m.a.summary.longestRally))} shots`]
	]);

	function hours(s) {
		const h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60);
		return h ? `${h}h ${m}m` : `${m}m`;
	}

	function day(d, opts = { month: 'short', day: 'numeric' }) {
		return new Date(d + 'T12:00').toLocaleDateString(undefined, opts);
	}

	function pct(v) {
		return `${Math.round(v * 100)}%`;
	}

	const trendChart = $derived({
		chart: { type: 'column' },
		xAxis: { categories: scored.map((m) => day(m.date)) },
		yAxis: {
			min: 0,
			max: 100,
			tickInterval: 50,
			labels: { format: '{value}%' },
			plotLines: [{ value: 50, color: '#b3a88f', width: 1, dashStyle: 'Dash', zIndex: 3 }]
		},
		plotOptions: {
			column: {
				maxPointWidth: 64,
				dataLabels: {
					enabled: true,
					format: '{y}%',
					style: { fontSize: '12px', fontWeight: '400', textOutline: 'none' }
				}
			}
		},
		tooltip: {
			headerFormat: '<b style="color:#fff">{point.title}</b><br/>',
			pointFormat: '{point.y}% of rallies · {point.category}'
		},
		series: [{
			name: 'Rallies won',
			data: scored.map((m) => ({
				y: Math.round(m.winPct * 100),
				title: m.title,
				color: token(m === latest ? '--color-green-800' : '--color-green-300')
			}))
		}]
	});
</script>

<svelte:head>
	<title>Overview · TennisPro</title>
</svelte:head>

{#if !done.length}
	<h1 class="page-title">Overview</h1>
	<p class="lede">No matches analyzed yet</p>
{:else}
<div class="head">
	<div>
		<h1 class="page-title">Overview</h1>
		<p class="lede">{done.length} matches analyzed, {pending.length} in progress</p>
	</div>
</div>

<div class="grid">
	<div class="col">
		<section class="card latest" aria-labelledby="latest-h">
			<div class="thumb"><Frame overlay /></div>
			<div class="latest-body">
				<p class="meta">Latest match · {day(latest.date, { month: 'long', day: 'numeric' })}</p>
				<h2 id="latest-h">{latest.title}</h2>
				{#if latest.winPct !== null}
					<p class="result">
						You won <b class="num">{latest.a.h2h.near.won}</b> of <span class="num">{latest.a.summary.rallies}</span> rallies
					</p>
				{/if}
				<dl class="facts">
					<div><dt>Length</dt><dd class="num">{clock(latest.duration)}</dd></div>
					<div><dt>Shots</dt><dd class="num">{latest.a.summary.shots}</dd></div>
					{#if latest.a.summary.serveSpeed !== null}
						<div><dt>Top serve</dt><dd class="num">{latest.a.summary.serveSpeed}<small>km/h</small></dd></div>
					{/if}
				</dl>
				<a class="btn btn-quiet open" href="{resolve('/analysis')}?id={latest.id}">Open analysis <Icon name="arrow" size={16} /></a>
			</div>
		</section>

		{#if scored.length}
		<section class="card pad" aria-labelledby="trend-h">
			<div class="row">
				<h2 id="trend-h">Rallies won by match</h2>
				<p class="meta">Share of rallies you won</p>
			</div>
			<Chart options={trendChart} height={230} label="Share of rallies you won in each match" />
		</section>
		{/if}

		<section class="card" aria-labelledby="recent-h">
			<div class="row pad-x"><h2 id="recent-h">Recent matches</h2><a class="link" href={resolve('/library')}>View library</a></div>
			<table>
				<thead><tr><th>Match</th><th>Date</th><th class="r">Length</th><th class="r">Rallies</th><th class="r">Won</th></tr></thead>
				<tbody>
					{#each [...done].reverse() as m}
						<tr>
							<td><a href="{resolve('/analysis')}?id={m.id}">{m.title}</a></td>
							<td>{day(m.date)}</td>
							<td class="r num">{clock(m.duration)}</td>
							<td class="r num">{m.a.summary.rallies}</td>
							<td class="r num">{m.winPct === null ? '—' : pct(m.winPct)}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</section>
	</div>

	<div class="col">
		<section class="card pad" aria-labelledby="queue-h">
			<h2 id="queue-h">In progress</h2>
			<ul class="queue">
				{#each pending as m}
					<li>
						<div class="row">
							<span class="qt">{m.title}</span>
							<span class="meta num">{m.status === 'queued' ? 'Queued' : pct(m.progress)}</span>
						</div>
						<div class="progress"><span style="width: {(m.progress ?? 0) * 100}%"></span></div>
					</li>
				{/each}
			</ul>
		</section>

		<section class="card pad" aria-labelledby="totals-h">
			<h2 id="totals-h">All time</h2>
			<dl class="totals">
				{#each totals as [k, v]}
					<div><dt>{k}</dt><dd class="num">{v}</dd></div>
				{/each}
			</dl>
		</section>
	</div>
</div>
{/if}

<style>
	.head {
		display: flex;
		align-items: flex-end;
		justify-content: space-between;
		gap: 12px;
		margin-bottom: 20px;
	}
	h2 {
		font-size: 16px;
		font-weight: 500;
	}
	.meta {
		color: var(--color-ink-3);
		font-size: 13px;
	}
	.grid {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 320px;
		gap: 16px;
		align-items: start;
	}
	.col {
		display: flex;
		flex-direction: column;
		gap: 16px;
		min-width: 0;
	}
	.pad {
		padding: 20px;
	}
	.pad-x {
		padding: 18px 20px 6px;
	}
	.row {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 12px;
	}

	.latest {
		display: grid;
		grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
		overflow: hidden;
	}
	.thumb :global(.frame) {
		height: 100%;
		aspect-ratio: auto;
		min-height: 220px;
	}
	.latest-body {
		display: flex;
		flex-direction: column;
		padding: 22px 24px;
	}
	.latest h2 {
		margin-top: 4px;
		font-size: 20px;
	}
	.result {
		margin-top: 14px;
		color: var(--color-ink-2);
		font-size: 15px;
	}
	.result b {
		color: var(--color-ink);
		font-size: 34px;
		font-weight: 400;
		letter-spacing: -0.02em;
	}
	.facts {
		display: flex;
		gap: 24px;
		margin-top: 14px;
	}
	dt {
		color: var(--color-ink-3);
		font-size: 13px;
	}
	dd {
		font-size: 17px;
	}
	dd small {
		margin-left: 3px;
		color: var(--color-ink-3);
		font-size: 12px;
	}
	.open {
		align-self: flex-start;
		margin-top: auto;
	}
	.facts + .open {
		margin-top: 20px;
	}

	table {
		width: 100%;
		margin-bottom: 8px;
		border-collapse: collapse;
		font-size: 14px;
	}
	th {
		padding: 10px 20px;
		color: var(--color-ink-3);
		font-size: 13px;
		font-weight: 400;
		text-align: left;
	}
	td {
		padding: 11px 20px;
		border-top: 1px solid var(--color-line);
		color: var(--color-ink-2);
	}
	td a {
		color: var(--color-ink);
		font-weight: 500;
	}
	td a:hover,
	.link:hover {
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	.r {
		text-align: right;
	}
	.link {
		color: var(--color-green-800);
		font-size: 14px;
		font-weight: 500;
	}

	.queue {
		display: flex;
		flex-direction: column;
		gap: 16px;
		margin-top: 14px;
	}
	.qt {
		font-size: 14px;
	}
	.progress {
		height: 6px;
		margin-top: 8px;
		border-radius: 3px;
		background: var(--color-surface-2);
	}
	.progress span {
		display: block;
		height: 100%;
		border-radius: 3px;
		background: var(--color-green-500);
	}
	.totals {
		margin-top: 6px;
	}
	.totals div {
		display: flex;
		justify-content: space-between;
		padding: 11px 0;
		border-bottom: 1px solid var(--color-line);
	}
	.totals div:last-child {
		border-bottom: 0;
		padding-bottom: 0;
	}
	.totals dd {
		font-size: 15px;
		font-weight: 500;
	}

	@media (max-width: 1100px) {
		.grid {
			grid-template-columns: 1fr;
		}
		.grid > .col:last-child {
			display: grid;
			grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
			align-items: start;
		}
	}
	@media (max-width: 640px) {
		.latest {
			grid-template-columns: 1fr;
		}
		.thumb :global(.frame) {
			aspect-ratio: 16 / 9;
			min-height: 0;
		}
		th:nth-child(2),
		td:nth-child(2),
		th:nth-child(4),
		td:nth-child(4) {
			display: none;
		}
		th,
		td {
			padding-inline: 14px;
		}
	}
</style>
