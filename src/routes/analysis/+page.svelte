<script>
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import CourtLines from '$lib/analysis/CourtLines.svelte';
	import Frame from '$lib/analysis/Frame.svelte';
	import Tooltip from '$lib/analysis/Tooltip.svelte';
	import { hideTip, showTip } from '$lib/analysis/tip.svelte.js';
	import { COURT, SHOT_TYPES, analysisFor, clock, matches } from '$lib/mock/matches.js';

	const ready = matches.filter((m) => m.status === 'ready');
	const data = $derived(analysisFor(page.url.searchParams.get('id')));
	const m = $derived(data.match);

	let current = $state(0);
	let hidden = $state(new Set());
	$effect(() => {
		data;
		current = 0;
	});

	const pct = (v) => `${Math.round(v * 100)}%`;
	const label = { forehand: 'Forehand', backhand: 'Backhand', serve: 'Serve', volley: 'Volley' };
	const ended = { winner: 'Winner', error: 'Forced error', unforced: 'Unforced error', unknown: '—' };

	const rally = $derived(data.rallies[current]);
	const maxLen = $derived(Math.max(...data.lengths));
	const bounces = $derived(data.bounces.filter((b) => !hidden.has(b.type)));

	function toggle(type) {
		const next = new Set(hidden);
		next.has(type) ? next.delete(type) : next.add(type);
		hidden = next;
	}

	function pick(e) {
		goto(resolve('/analysis') + `?id=${e.currentTarget.value}`, { replaceState: true, noScroll: true });
	}

	function seek(e) {
		const box = e.currentTarget.getBoundingClientRect();
		const t = ((e.clientX - box.left) / box.width) * m.duration;
		const i = data.rallies.findLastIndex((r) => r.start <= t);
		current = Math.max(0, i);
	}
</script>

<svelte:head>
	<title>{m.title} · Analysis · TennisPro</title>
	<link
		href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;1,400&display=swap"
		rel="stylesheet"
	/>
</svelte:head>

<Tooltip />

<div class="page">
	<div class="top">
		<div>
			<p class="eyebrow">Analysis</p>
			<h1>{m.title}</h1>
			<p class="meta">
				{new Date(m.date + 'T12:00').toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })}
				· {m.surface} · {clock(m.duration)}
			</p>
		</div>
		<div class="actions">
			<span class="sample">Sample data</span>
			<select value={m.id} onchange={pick} aria-label="Match">
				{#each ready as r}<option value={r.id}>{r.title}</option>{/each}
			</select>
		</div>
	</div>

	<!-- video + rallies -->
	<section class="player">
		<div class="card video">
			<Frame label="Video preview" overlay>
				<div class="now">
					<span>Rally {rally.n}</span>
					<span>{clock(rally.start)}</span>
				</div>
			</Frame>
			<div class="timeline" role="slider" tabindex="0" aria-label="Rally timeline" aria-valuemin="1"
				aria-valuemax={data.rallies.length} aria-valuenow={rally.n} onclick={seek}
				onkeydown={(e) => {
					if (e.key === 'ArrowRight') current = Math.min(data.rallies.length - 1, current + 1);
					if (e.key === 'ArrowLeft') current = Math.max(0, current - 1);
				}}>
				{#each data.rallies as r, i}
					<span class="seg" class:on={i === current}
						style="left: {(r.start / m.duration) * 100}%; width: max(2px, {(r.duration / m.duration) * 100}%)"></span>
				{/each}
				<span class="head" style="left: {(rally.start / m.duration) * 100}%"></span>
			</div>
			<div class="legend-row">
				<span><i class="sw clay"></i>Rally in play</span>
				<span>Click or use ← → to jump between rallies</span>
			</div>
		</div>

		<div class="card rallies">
			<div class="head-row">
				<h2>Rallies</h2>
				<span class="eyebrow">{data.rallies.length}</span>
			</div>
			<ol>
				{#each data.rallies as r, i}
					<li>
						<button class:on={i === current} onclick={() => (current = i)}>
							<span class="n">{r.n}</span>
							<span class="t">{clock(r.start)}</span>
							<span class="s">{r.shots} {r.shots === 1 ? 'shot' : 'shots'}</span>
							<span class="e">{ended[r.ended]}</span>
							<span class="w" class:you={r.wonBy === 'near'}>{r.wonBy === 'near' ? 'You' : 'Opp'}</span>
						</button>
					</li>
				{/each}
			</ol>
		</div>
	</section>

	<!-- headline numbers -->
	<section class="kpis">
		{#each [
			['Rallies', data.summary.rallies, ''],
			['Shots tracked', data.summary.shots, ''],
			['Avg rally', data.summary.avgRally.toFixed(1), 'shots'],
			['Longest rally', data.summary.longestRally, 'shots'],
			['Fastest serve', data.summary.serveSpeed, 'km/h est.'],
			['Distance (you)', data.summary.distance.near, 'km']
		] as [k, v, unit]}
			<div class="card kpi">
				<p class="eyebrow">{k}</p>
				<p class="big">{v}<small>{unit}</small></p>
			</div>
		{/each}
	</section>

	<section class="two">
		<!-- shot mix -->
		<div class="card pad">
			<h2>Shot mix</h2>
			<p class="sub">Share of each player's shots by type</p>
			<div class="legend">
				{#each SHOT_TYPES as t}<span><i class="sw" style="background: var(--color-{t})"></i>{label[t]}</span>{/each}
			</div>
			{#each ['near', 'far'] as side}
				{@const p = data.players[side]}
				<div class="mix">
					<p class="who">{p.label}</p>
					<div class="stack">
						{#each SHOT_TYPES as t}
							<span style="flex: {p.mix[t]}; background: var(--color-{t})"
								role="img" aria-label="{label[t]} {pct(p.mix[t])}"
								onpointermove={(e) => showTip(e, label[t], [`${pct(p.mix[t])} of shots`])}
								onpointerleave={hideTip}></span>
						{/each}
					</div>
					<div class="stack-labels">
						{#each SHOT_TYPES as t}<span style="flex: {p.mix[t]}">{p.mix[t] > 0.08 ? pct(p.mix[t]) : ''}</span>{/each}
					</div>
				</div>
			{/each}
		</div>

		<!-- rally length -->
		<div class="card pad">
			<h2>Rally length</h2>
			<p class="sub">Number of rallies by shots per rally</p>
			<div class="hist">
				<div class="bars">
					{#each data.lengths as n, i}
						<div class="col"
							onpointermove={(e) => showTip(e, `${i === 9 ? '10+' : i + 1} ${i ? 'shots' : 'shot'}`, [`${n} rallies`])}
							onpointerleave={hideTip}>
							<span class="bar" style="height: {(n / maxLen) * 100}%"></span>
						</div>
					{/each}
				</div>
				<div class="axis">
					{#each data.lengths as _, i}<span>{i === 9 ? '10+' : i + 1}</span>{/each}
				</div>
			</div>
		</div>
	</section>

	<section class="three">
		<!-- bounces -->
		<div class="card pad">
			<h2>Ball bounces</h2>
			<p class="sub">Where each shot landed · tap a type to hide it</p>
			<div class="legend">
				{#each SHOT_TYPES as t}
					<button class:off={hidden.has(t)} onclick={() => toggle(t)} aria-pressed={!hidden.has(t)}>
						<i class="sw dot" style="background: var(--color-{t})"></i>{label[t]}
					</button>
				{/each}
			</div>
			<svg class="court" viewBox="-1.5 -1.5 {COURT.w + 3} {COURT.l + 3}" role="img" aria-label="Bounce map">
				<rect x="-1.5" y="-1.5" width={COURT.w + 3} height={COURT.l + 3} fill="#e9cdb6" rx="0.6" />
				<CourtLines />
				{#each bounces as b}
					<circle cx={b.x} cy={b.y} r="0.24" fill="var(--color-{b.type})" stroke="#e9cdb6" stroke-width="0.07"
						onpointermove={(e) => showTip(e, label[b.type], [`${b.speed} km/h est.`])}
						onpointerleave={hideTip} />
				{/each}
			</svg>
		</div>

		<!-- positions -->
		<div class="card pad">
			<h2>Court position</h2>
			<p class="sub">Where each player spent the match</p>
			<div class="halves">
				{#each ['far', 'near'] as side}
					{@const h = data.players[side].heat}
					<figure>
						<svg viewBox="-1.5 {side === 'far' ? -1.5 : COURT.l / 2} {COURT.w + 3} {COURT.l / 2 + 1.5}" role="img" aria-label="{data.players[side].label} heatmap">
							<rect x="-1.5" y="-1.5" width={COURT.w + 3} height={COURT.l + 3} fill="#e9cdb6" />
							{#each h.cells as c}
								{@const cw = (COURT.w + 3) / h.cols}
								{@const ch = (COURT.l / 2 + 1.5) / h.rows}
								<rect x={-1.5 + c.c * cw} y={(side === 'far' ? -1.5 : COURT.l / 2) + c.r * ch} width={cw} height={ch}
									fill="#a8461f" opacity={c.v * 0.9}
									onpointermove={(e) => showTip(e, data.players[side].label, [`${pct(c.v * 0.12)} of time`])}
									onpointerleave={hideTip} />
							{/each}
							<CourtLines half={side} />
						</svg>
						<figcaption>{side === 'near' ? 'You' : 'Opponent'}</figcaption>
					</figure>
				{/each}
			</div>
			<div class="ramp"><span>Less</span><i></i><span>More time</span></div>
		</div>

		<!-- depth + quality -->
		<div class="stack-col">
			<div class="card pad">
				<h2>Shot depth</h2>
				<p class="sub">Where rally balls landed</p>
				<table>
					<thead><tr><th></th><th>Short</th><th>Mid</th><th>Deep</th></tr></thead>
					<tbody>
						{#each ['near', 'far'] as side}
							<tr>
								<th>{side === 'near' ? 'You' : 'Opponent'}</th>
								{#each ['short', 'mid', 'deep'] as z}<td>{pct(data.depth[side][z])}</td>{/each}
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
			<div class="card pad">
				<h2>Tracking quality</h2>
				<p class="sub">How much of the video the models could read</p>
				{#each [['Ball found', data.quality.ball], ['You tracked', data.quality.near], ['Opponent tracked', data.quality.far], ['Hits detected', data.quality.hits]] as [k, v]}
					<div class="meter">
						<span>{k}</span>
						<div><i style="width: {v * 100}%"></i></div>
						<b>{pct(v)}</b>
					</div>
				{/each}
			</div>
		</div>
	</section>
</div>

<style>
	.page {
		display: flex;
		flex-direction: column;
		gap: 16px;
		padding-block: 16px 48px;
		color: var(--color-chalk);
	}
	.top {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		justify-content: space-between;
		gap: 12px;
		margin-bottom: 4px;
	}
	h1 {
		margin-top: 4px;
		font-family: var(--font-display);
		font-size: 34px;
		line-height: 1.1;
	}
	.meta,
	.sub {
		color: var(--color-chalk-3);
		font-size: 13px;
	}
	.meta {
		margin-top: 4px;
	}
	.actions {
		display: flex;
		align-items: center;
		gap: 10px;
	}
	select {
		padding: 7px 34px 7px 12px;
		border: 1px solid rgb(240 235 221 / 0.12);
		border-radius: 10px;
		background-color: var(--color-court-900);
		color: var(--color-chalk);
		font-size: 13px;
	}
	.sample {
		padding: 3px 9px;
		border: 1px dashed rgb(240 235 221 / 0.5);
		border-radius: 999px;
		color: var(--color-chalk);
		font-size: 11px;
		letter-spacing: 1px;
		text-transform: uppercase;
		white-space: nowrap;
	}
	h2 {
		font-size: 15px;
		font-weight: 600;
	}
	.pad {
		padding: 16px 18px 18px;
	}

	.player {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 300px;
		gap: 16px;
	}
	.video {
		overflow: hidden;
	}
	.now {
		position: absolute;
		right: 10px;
		top: 10px;
		display: flex;
		gap: 8px;
		padding: 3px 8px;
		border-radius: 6px;
		background: rgb(0 0 0 / 0.45);
		color: #f6f1e7;
		font-size: 12px;
		font-variant-numeric: tabular-nums;
	}
	.timeline {
		position: relative;
		height: 22px;
		margin: 14px 16px 0;
		border-radius: 6px;
		background: var(--color-court-800);
		cursor: pointer;
	}
	.timeline:focus-visible {
		outline: 2px solid var(--color-clay);
		outline-offset: 2px;
	}
	.seg {
		position: absolute;
		top: 5px;
		bottom: 5px;
		border-radius: 2px;
		background: rgb(196 86 44 / 0.4);
	}
	.seg.on {
		top: 2px;
		bottom: 2px;
		background: var(--color-clay);
	}
	.timeline .head {
		position: absolute;
		top: -4px;
		bottom: -4px;
		width: 2px;
		background: var(--color-chalk);
	}
	.legend-row {
		display: flex;
		justify-content: space-between;
		gap: 12px;
		padding: 10px 16px 14px;
		color: var(--color-chalk-3);
		font-size: 12px;
	}
	.sw {
		display: inline-block;
		width: 10px;
		height: 10px;
		margin-right: 6px;
		border-radius: 3px;
		vertical-align: -1px;
	}
	.sw.dot {
		border-radius: 50%;
	}
	.sw.clay {
		background: var(--color-clay);
	}

	.rallies {
		display: flex;
		flex-direction: column;
		min-height: 0;
		max-height: 100%;
		overflow: hidden;
	}
	.head-row {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		padding: 14px 16px 8px;
	}
	ol {
		flex: 1;
		min-height: 0;
		max-height: 380px;
		overflow-y: auto;
		padding: 0 6px 8px;
	}
	ol button {
		display: grid;
		grid-template-columns: 22px 44px 58px 1fr 30px;
		gap: 6px;
		align-items: center;
		width: 100%;
		padding: 7px 10px;
		border-radius: 8px;
		color: var(--color-chalk-2);
		font-size: 12px;
		font-variant-numeric: tabular-nums;
		text-align: left;
		cursor: pointer;
	}
	ol button:hover {
		background: var(--color-court-800);
	}
	ol button.on {
		background: var(--color-court-700);
		color: var(--color-chalk);
	}
	.n {
		color: var(--color-chalk-3);
	}
	.e {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.w {
		text-align: right;
		color: var(--color-chalk-3);
	}
	.w.you {
		color: var(--color-clay);
	}

	.kpis {
		display: grid;
		grid-template-columns: repeat(6, minmax(0, 1fr));
		gap: 12px;
	}
	.kpi {
		padding: 14px 16px;
	}
	.big {
		margin-top: 6px;
		font-size: 26px;
		font-variant-numeric: tabular-nums;
		line-height: 1;
	}
	.big small {
		margin-left: 4px;
		color: var(--color-chalk-3);
		font-size: 12px;
	}

	.two {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 16px;
	}
	.three {
		display: grid;
		grid-template-columns: 1fr 1fr 1fr;
		gap: 16px;
		align-items: start;
	}
	.stack-col {
		display: flex;
		flex-direction: column;
		gap: 16px;
	}

	.legend {
		display: flex;
		flex-wrap: wrap;
		gap: 4px 14px;
		margin: 12px 0 6px;
		color: var(--color-chalk-2);
		font-size: 12px;
	}
	.legend button {
		color: inherit;
		cursor: pointer;
	}
	.legend button.off {
		opacity: 0.4;
		text-decoration: line-through;
	}
	.mix {
		margin-top: 14px;
	}
	.who {
		margin-bottom: 6px;
		color: var(--color-chalk-2);
		font-size: 13px;
	}
	.stack {
		display: flex;
		gap: 2px;
		height: 14px;
	}
	.stack span:first-child {
		border-radius: 4px 0 0 4px;
	}
	.stack span:last-child {
		border-radius: 0 4px 4px 0;
	}
	.stack-labels {
		display: flex;
		gap: 2px;
		margin-top: 4px;
		color: var(--color-chalk-2);
		font-size: 12px;
		font-variant-numeric: tabular-nums;
	}

	.hist {
		margin-top: 18px;
	}
	.bars {
		display: flex;
		align-items: flex-end;
		gap: 6px;
		height: 150px;
		border-bottom: 1px solid rgb(240 235 221 / 0.15);
	}
	.col {
		display: flex;
		flex: 1;
		align-items: flex-end;
		height: 100%;
	}
	.col .bar {
		width: 100%;
		border-radius: 4px 4px 0 0;
		background: var(--color-clay);
	}
	.col:hover .bar {
		background: var(--color-clay-dark);
	}
	.axis {
		display: flex;
		gap: 6px;
		margin-top: 6px;
		color: var(--color-chalk-3);
		font-size: 11px;
		text-align: center;
	}
	.axis span {
		flex: 1;
	}

	.court {
		display: block;
		width: 100%;
		max-width: 260px;
		margin: 10px auto 0;
	}
	.halves {
		display: flex;
		flex-direction: column;
		gap: 4px;
		max-width: 260px;
		margin: 14px auto 0;
	}
	.halves svg {
		display: block;
		width: 100%;
	}
	figure {
		position: relative;
	}
	figcaption {
		position: absolute;
		left: 6px;
		top: 4px;
		color: var(--color-chalk-2);
		font-size: 11px;
	}
	.ramp {
		display: flex;
		align-items: center;
		gap: 8px;
		margin-top: 10px;
		color: var(--color-chalk-3);
		font-size: 11px;
	}
	.ramp i {
		flex: 1;
		height: 6px;
		border-radius: 3px;
		background: linear-gradient(90deg, #e9cdb6, #a8461f);
	}

	table {
		width: 100%;
		margin-top: 10px;
		font-size: 13px;
		font-variant-numeric: tabular-nums;
	}
	th,
	td {
		padding: 6px 0;
		text-align: right;
	}
	th:first-child {
		text-align: left;
		color: var(--color-chalk-2);
		font-weight: 400;
	}
	thead th {
		color: var(--color-chalk-3);
		font-size: 11px;
		font-weight: 400;
		letter-spacing: 1px;
		text-transform: uppercase;
	}
	tbody tr {
		border-top: 1px solid rgb(240 235 221 / 0.08);
	}

	.meter {
		display: grid;
		grid-template-columns: 110px 1fr 38px;
		gap: 10px;
		align-items: center;
		margin-top: 10px;
		color: var(--color-chalk-2);
		font-size: 12px;
	}
	.meter div {
		height: 6px;
		border-radius: 3px;
		background: var(--color-court-700);
	}
	.meter i {
		display: block;
		height: 100%;
		border-radius: 3px;
		background: var(--color-chalk-2);
	}
	.meter b {
		font-weight: 400;
		font-variant-numeric: tabular-nums;
		text-align: right;
	}

	@media (max-width: 960px) {
		.player,
		.two,
		.three {
			grid-template-columns: 1fr;
		}
		.kpis {
			grid-template-columns: repeat(3, minmax(0, 1fr));
		}
	}
	@media (max-width: 520px) {
		.kpis {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
		.legend-row span:last-child {
			display: none;
		}
	}
</style>
