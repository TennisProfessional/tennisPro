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
	let heatSide = $state('near');
	$effect(() => {
		data;
		current = 0;
	});

	const pct = (v) => `${Math.round(v * 100)}%`;
	const label = { forehand: 'Forehand', backhand: 'Backhand', serve: 'Serve', volley: 'Volley' };
	const ended = { winner: 'Winner', error: 'Forced error', unforced: 'Unforced error', unknown: '—' };
	const tabs = [['overview', 'Overview'], ['momentum', 'Momentum'], ['shots', 'Shots'], ['rallies', 'Rallies']];

	const rally = $derived(data.rallies[current]);
	const maxLen = $derived(Math.max(...data.lengths));
	const maxBlock = $derived(Math.max(1, ...data.momentum.flatMap((b) => [b.near, b.far])));
	const bounces = $derived(data.bounces.filter((b) => !hidden.has(b.type)));
	const h2h = $derived([
		['Rallies won', data.h2h.near.won, data.h2h.far.won, ''],
		['Winners', data.h2h.near.winners, data.h2h.far.winners, ''],
		['Unforced errors', data.h2h.near.unforced, data.h2h.far.unforced, ''],
		['1st serve in', data.h2h.near.firstServe, data.h2h.far.firstServe, '%'],
		['Avg shot speed', data.h2h.near.shotSpeed, data.h2h.far.shotSpeed, ''],
		['Net points', data.h2h.near.netPoints, data.h2h.far.netPoints, ''],
		['Distance (km)', data.summary.distance.near, data.summary.distance.far, '']
	]);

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
		current = Math.max(0, data.rallies.findLastIndex((r) => r.start <= t));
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

<div class="panel wide page">
	<header class="top">
		<div>
			<p class="eyebrow">Analysis</p>
			<h1>{m.title}</h1>
			<p class="meta">
				{new Date(m.date + 'T12:00').toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })}
				· {m.surface} · {clock(m.duration)}
			</p>
		</div>
		<nav class="pills" aria-label="Sections">
			{#each tabs as [id, name], i}<a href="#{id}" class:on={i === 0}>{name}</a>{/each}
		</nav>
		<div class="actions">
			<span class="sample">Sample data</span>
			<select value={m.id} onchange={pick} aria-label="Match">
				{#each ready as r}<option value={r.id}>{r.title}</option>{/each}
			</select>
		</div>
	</header>

	<div class="dash" id="overview">
		<!-- left column -->
		<div class="col">
			<div class="card pad score">
				<p class="eyebrow">Rallies won</p>
				<div class="scoreline">
					<div><i class="dot you"></i><b>{data.h2h.near.won}</b><span>You</span></div>
					<span class="colon">:</span>
					<div><i class="dot opp"></i><b>{data.h2h.far.won}</b><span>Opponent</span></div>
				</div>
				<div class="minis">
					{#each [
						['Shots', data.summary.shots, ''],
						['Avg rally', data.summary.avgRally.toFixed(1), 'shots'],
						['Longest', data.summary.longestRally, 'shots'],
						['Top serve', data.summary.serveSpeed, 'km/h']
					] as [k, v, unit]}
						<div class="mini">
							<p>{k}</p>
							<b>{v}<small>{unit}</small></b>
						</div>
					{/each}
				</div>
			</div>

			<div class="card pad">
				<div class="row">
					<h2>Court position</h2>
					<div class="seg-toggle" role="group" aria-label="Player">
						<button class:on={heatSide === 'near'} onclick={() => (heatSide = 'near')}>You</button>
						<button class:on={heatSide === 'far'} onclick={() => (heatSide = 'far')}>Opp</button>
					</div>
				</div>
				<p class="sub">Where {heatSide === 'near' ? 'you' : 'they'} spent the match</p>
				{#key heatSide}
				{@const h = data.players[heatSide].heat}
				{@const y0 = heatSide === 'far' ? -1.5 : COURT.l / 2}
				{@const cw = (COURT.w + 3) / h.cols}
				{@const ch = (COURT.l / 2 + 1.5) / h.rows}
				<svg class="heat" viewBox="-1.5 -1.5 {COURT.w + 3} {COURT.l + 3}" role="img" aria-label="Position heatmap">
					<defs>
						<filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="0.7" /></filter>
						<clipPath id="courtclip"><rect x="-1.5" y="-1.5" width={COURT.w + 3} height={COURT.l + 3} rx="0.8" /></clipPath>
					</defs>
					<rect x="-1.5" y="-1.5" width={COURT.w + 3} height={COURT.l + 3} rx="0.8" fill="#ecd9c6" />
					<g clip-path="url(#courtclip)" filter="url(#soft)">
						{#each h.cells as c}
							<rect x={-1.5 + c.c * cw} y={y0 + c.r * ch} width={cw + 0.05} height={ch + 0.05}
								fill={heatSide === 'near' ? 'var(--color-you)' : 'var(--color-opp)'} opacity={Math.min(1, c.v * 1.7)} />
						{/each}
					</g>
					<CourtLines />
				</svg>
				<div class="ramp" style="--to: {heatSide === 'near' ? 'var(--color-you)' : 'var(--color-opp)'}"><span>Less</span><i></i><span>More time</span></div>
				{/key}
			</div>
		</div>

		<!-- center column -->
		<div class="col">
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
						<span class="tseg" class:on={i === current}
							style="left: {(r.start / m.duration) * 100}%; width: max(2px, {(r.duration / m.duration) * 100}%)"></span>
					{/each}
					<span class="head" style="left: {(rally.start / m.duration) * 100}%"></span>
				</div>
				<div class="nowline">
					<span><b>Rally {rally.n}</b> · {rally.shots} {rally.shots === 1 ? 'shot' : 'shots'} · {ended[rally.ended]}</span>
					<span class="chip {rally.wonBy === 'near' ? 'you' : 'opp'}">{rally.wonBy === 'near' ? 'You won' : 'Opp won'}</span>
				</div>
			</div>

			<div class="card pad" id="momentum">
				<div class="row">
					<h2>Match momentum</h2>
					<div class="key"><span><i class="dot you"></i>You</span><span><i class="dot opp"></i>Opponent</span></div>
				</div>
				<p class="sub">Rallies won in each 5-minute stretch</p>
				<div class="mom">
					{#each data.momentum as b}
						<div class="mcol" onpointermove={(e) => showTip(e, `${clock(b.t)}–${clock(b.t + 300)}`, [`You ${b.near}`, `Opponent ${b.far}`])}
							onpointerleave={hideTip}>
							<div class="up"><span style="height: {(b.near / maxBlock) * 100}%"></span></div>
							<div class="down"><span style="height: {(b.far / maxBlock) * 100}%"></span></div>
						</div>
					{/each}
				</div>
				<div class="maxis">
					{#each data.momentum as b, i}<span>{i % 3 === 0 ? `${Math.round(b.t / 60)}′` : ''}</span>{/each}
				</div>
			</div>

			<div class="card pad">
				<h2>Rally length</h2>
				<p class="sub">Number of rallies by shots per rally</p>
				<div class="bars">
					{#each data.lengths as n, i}
						<div class="bcol" onpointermove={(e) => showTip(e, `${i === 9 ? '10+' : i + 1} ${i ? 'shots' : 'shot'}`, [`${n} rallies`])}
							onpointerleave={hideTip}>
							<span style="height: {(n / maxLen) * 100}%"></span>
						</div>
					{/each}
				</div>
				<div class="axis">{#each data.lengths as _, i}<span>{i === 9 ? '10+' : i + 1}</span>{/each}</div>
			</div>
		</div>

		<!-- right column -->
		<div class="col">
			<div class="card pad">
				<div class="row">
					<h2>Head to head</h2>
					<div class="key"><span><i class="dot you"></i>You</span><span><i class="dot opp"></i>Opp</span></div>
				</div>
				<div class="h2h">
					{#each h2h as [k, a, b, unit]}
						{@const top = Math.max(a, b) || 1}
						<div class="hrow">
							<b>{a}{unit}</b>
							<div class="hbar left"><span style="width: {(a / top) * 100}%"></span></div>
							<p>{k}</p>
							<div class="hbar right"><span style="width: {(b / top) * 100}%"></span></div>
							<b>{b}{unit}</b>
						</div>
					{/each}
				</div>
			</div>

			<div class="card pad" id="shots">
				<h2>Shot mix</h2>
				<div class="legend">
					{#each SHOT_TYPES as t}<span><i class="sw" style="background: var(--color-{t})"></i>{label[t]}</span>{/each}
				</div>
				{#each ['near', 'far'] as side}
					{@const p = data.players[side]}
					<div class="mix">
						<p class="who">{side === 'near' ? 'You' : 'Opponent'}</p>
						<div class="stack">
							{#each SHOT_TYPES as t}
								<span style="flex: {p.mix[t]}; background: var(--color-{t})" role="img" aria-label="{label[t]} {pct(p.mix[t])}"
									onpointermove={(e) => showTip(e, label[t], [`${pct(p.mix[t])} of shots`])}
									onpointerleave={hideTip}></span>
							{/each}
						</div>
						<div class="stack-labels">
							{#each SHOT_TYPES as t}<span style="flex: {p.mix[t]}">{p.mix[t] > 0.09 ? pct(p.mix[t]) : ''}</span>{/each}
						</div>
					</div>
				{/each}
			</div>

			<div class="card pad">
				<h2>Ball bounces</h2>
				<div class="legend">
					{#each SHOT_TYPES as t}
						<button class:off={hidden.has(t)} onclick={() => toggle(t)} aria-pressed={!hidden.has(t)}>
							<i class="sw round" style="background: var(--color-{t})"></i>{label[t]}
						</button>
					{/each}
				</div>
				<svg class="court" viewBox="-1.5 -1.5 {COURT.w + 3} {COURT.l + 3}" role="img" aria-label="Bounce map">
					<rect x="-1.5" y="-1.5" width={COURT.w + 3} height={COURT.l + 3} fill="#ecd9c6" rx="0.8" />
					<CourtLines />
					{#each bounces as b}
						<circle cx={b.x} cy={b.y} r="0.26" fill="var(--color-{b.type})" stroke="#fff" stroke-width="0.08"
							onpointermove={(e) => showTip(e, label[b.type], [`${b.speed} km/h est.`])}
							onpointerleave={hideTip} />
					{/each}
				</svg>
			</div>
		</div>
	</div>

	<div class="bottom" id="rallies">
		<div class="card">
			<div class="row pad-x">
				<h2>Rallies</h2>
				<span class="eyebrow">{data.rallies.length} total</span>
			</div>
			<div class="table-wrap">
				<table>
					<thead>
						<tr><th>#</th><th>Time</th><th>Server</th><th>Shots</th><th>Length</th><th>Ended</th><th>Won by</th></tr>
					</thead>
					<tbody>
						{#each data.rallies as r, i}
							<tr class:on={i === current} onclick={() => (current = i)}>
								<td class="muted">{r.n}</td>
								<td>{clock(r.start)}</td>
								<td>{r.server === 'near' ? 'You' : 'Opp'}</td>
								<td>{r.shots}</td>
								<td>{r.duration.toFixed(1)}s</td>
								<td>{ended[r.ended]}</td>
								<td><span class="chip {r.wonBy === 'near' ? 'you' : 'opp'}">{r.wonBy === 'near' ? 'You' : 'Opp'}</span></td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</div>

		<div class="col">
			<div class="card pad">
				<h2>Shot depth</h2>
				<p class="sub">Where rally balls landed</p>
				<table class="depth">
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
				{#each [['Ball found', data.quality.ball], ['You tracked', data.quality.near], ['Opp tracked', data.quality.far], ['Hits detected', data.quality.hits]] as [k, v]}
					<div class="meter">
						<span>{k}</span>
						<div><i style="width: {v * 100}%"></i></div>
						<b>{pct(v)}</b>
					</div>
				{/each}
			</div>
		</div>
	</div>
</div>

<style>
	.page {
		display: flex;
		flex-direction: column;
		gap: 18px;
		margin-block: 16px 48px;
	}
	.top {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 14px;
	}
	h1 {
		margin-top: 2px;
		font-family: var(--font-display);
		font-size: 30px;
		line-height: 1.15;
	}
	h2 {
		font-size: 15px;
		font-weight: 600;
	}
	.meta,
	.sub {
		color: var(--color-chalk-3);
		font-size: 13px;
	}
	.sub {
		margin-top: 2px;
	}
	.pad {
		padding: 16px 18px 18px;
	}
	.pad-x {
		padding: 16px 18px 10px;
	}
	.row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
	}

	.pills {
		display: flex;
		gap: 6px;
	}
	.pills a {
		padding: 8px 16px;
		border-radius: 999px;
		background: #fff;
		color: var(--color-chalk-2);
		font-size: 13px;
		box-shadow: 0 1px 2px rgb(22 48 31 / 0.06);
	}
	.pills a:hover {
		color: var(--color-chalk);
	}
	.pills a.on {
		background: #1e482f;
		color: #f6f1e7;
	}
	.actions {
		display: flex;
		align-items: center;
		gap: 10px;
	}
	select {
		padding: 8px 34px 8px 14px;
		border: 0;
		border-radius: 999px;
		background-color: #fff;
		color: var(--color-chalk);
		font-size: 13px;
		box-shadow: 0 1px 2px rgb(22 48 31 / 0.06);
	}
	.sample {
		padding: 4px 10px;
		border-radius: 999px;
		background: rgb(201 90 46 / 0.1);
		color: #a8461f;
		font-size: 11px;
		letter-spacing: 1px;
		text-transform: uppercase;
		white-space: nowrap;
	}

	.dash {
		display: grid;
		grid-template-columns: 250px minmax(0, 1fr) 290px;
		gap: 16px;
		align-items: start;
		scroll-margin-top: 16px;
	}
	.col {
		display: flex;
		flex-direction: column;
		gap: 16px;
		min-width: 0;
	}
	#momentum,
	#shots,
	#rallies {
		scroll-margin-top: 16px;
	}

	.dot {
		display: inline-block;
		width: 8px;
		height: 8px;
		border-radius: 50%;
	}
	.dot.you {
		background: var(--color-you);
	}
	.dot.opp {
		background: var(--color-opp);
	}
	.key {
		display: flex;
		gap: 10px;
		color: var(--color-chalk-2);
		font-size: 12px;
	}
	.key .dot {
		margin-right: 5px;
	}

	/* score */
	.scoreline {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin: 10px 0 16px;
	}
	.scoreline div {
		display: grid;
		grid-template-columns: auto auto;
		align-items: center;
		column-gap: 6px;
	}
	.scoreline b {
		font-size: 40px;
		font-weight: 500;
		font-variant-numeric: tabular-nums;
		line-height: 1;
	}
	.scoreline span {
		grid-column: 2;
		color: var(--color-chalk-3);
		font-size: 12px;
	}
	.colon {
		color: var(--color-chalk-3);
		font-size: 28px;
	}
	.minis {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 8px;
	}
	.mini {
		padding: 10px 12px;
		border-radius: 12px;
		background: #f6f4ef;
	}
	.mini p {
		color: var(--color-chalk-3);
		font-size: 11px;
	}
	.mini b {
		font-size: 20px;
		font-weight: 500;
		font-variant-numeric: tabular-nums;
	}
	.mini small {
		margin-left: 3px;
		color: var(--color-chalk-3);
		font-size: 11px;
		font-weight: 400;
	}

	.seg-toggle {
		display: flex;
		padding: 3px;
		border-radius: 999px;
		background: #f1ede4;
	}
	.seg-toggle button {
		padding: 3px 12px;
		border-radius: 999px;
		color: var(--color-chalk-2);
		font-size: 12px;
		cursor: pointer;
	}
	.seg-toggle button.on {
		background: #fff;
		color: var(--color-chalk);
		box-shadow: 0 1px 2px rgb(22 48 31 / 0.1);
	}
	.heat,
	.court {
		display: block;
		width: 100%;
		max-width: 230px;
		margin: 12px auto 0;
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
		background: linear-gradient(90deg, #ecd9c6, var(--to));
	}

	/* video */
	.video {
		overflow: hidden;
	}
	.video :global(.frame) {
		border-radius: 18px 18px 0 0;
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
		background: #f1ede4;
		cursor: pointer;
	}
	.timeline:focus-visible {
		outline: 2px solid var(--color-clay);
		outline-offset: 2px;
	}
	.tseg {
		position: absolute;
		top: 6px;
		bottom: 6px;
		border-radius: 2px;
		background: rgb(201 90 46 / 0.35);
	}
	.tseg.on {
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
	.nowline {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
		padding: 10px 16px 14px;
		color: var(--color-chalk-2);
		font-size: 13px;
	}
	.nowline b {
		color: var(--color-chalk);
		font-weight: 600;
	}
	.chip {
		display: inline-block;
		padding: 2px 9px;
		border-radius: 999px;
		font-size: 11px;
		font-weight: 600;
		white-space: nowrap;
	}
	.chip.you {
		background: rgb(201 90 46 / 0.12);
		color: #a8461f;
	}
	.chip.opp {
		background: rgb(34 97 63 / 0.12);
		color: #1d5235;
	}

	/* momentum */
	.mom {
		display: flex;
		gap: 3px;
		height: 140px;
		margin-top: 14px;
	}
	.mcol {
		display: flex;
		flex: 1;
		flex-direction: column;
		cursor: default;
	}
	.mcol .up,
	.mcol .down {
		display: flex;
		flex: 1;
	}
	.mcol .up {
		align-items: flex-end;
		border-bottom: 1px solid rgb(22 48 31 / 0.25);
	}
	.mcol .up,
	.mcol .down {
		justify-content: center;
	}
	.mcol .up span,
	.mcol .down span {
		width: 62%;
	}
	.mcol .up span {
		border-radius: 4px 4px 0 0;
		background: var(--color-you);
	}
	.mcol .down span {
		border-radius: 0 0 4px 4px;
		background: var(--color-opp);
	}
	.mcol:hover span {
		filter: brightness(1.12);
	}
	.maxis {
		display: flex;
		gap: 3px;
		margin-top: 6px;
		color: var(--color-chalk-3);
		font-size: 11px;
	}
	.maxis span {
		flex: 1;
		overflow: visible;
		white-space: nowrap;
	}

	/* rally length */
	.bars {
		display: flex;
		align-items: flex-end;
		gap: 10px;
		height: 120px;
		margin-top: 14px;
		border-bottom: 1px solid rgb(22 48 31 / 0.15);
	}
	.bcol {
		display: flex;
		flex: 1;
		align-items: flex-end;
		height: 100%;
	}
	.bcol span {
		width: 100%;
		border-radius: 4px 4px 0 0;
		background: var(--color-clay);
	}
	.bcol:hover span {
		background: var(--color-clay-dark);
	}
	.axis {
		display: flex;
		gap: 10px;
		margin-top: 6px;
		color: var(--color-chalk-3);
		font-size: 11px;
		text-align: center;
	}
	.axis span {
		flex: 1;
	}

	/* head to head */
	.h2h {
		display: flex;
		flex-direction: column;
		gap: 12px;
		margin-top: 14px;
	}
	.hrow {
		display: grid;
		grid-template-columns: 34px 1fr auto 1fr 34px;
		align-items: center;
		gap: 6px;
		font-size: 12px;
	}
	.hrow b {
		font-weight: 600;
		font-variant-numeric: tabular-nums;
	}
	.hrow b:last-child {
		text-align: right;
	}
	.hrow p {
		min-width: 92px;
		padding: 2px 8px;
		border-radius: 999px;
		background: #f6f4ef;
		color: var(--color-chalk-2);
		font-size: 11px;
		text-align: center;
	}
	.hbar {
		display: flex;
		height: 6px;
		border-radius: 3px;
		background: #f1ede4;
	}
	.hbar.left {
		justify-content: flex-end;
	}
	.hbar span {
		border-radius: 3px;
	}
	.hbar.left span {
		background: var(--color-you);
	}
	.hbar.right span {
		background: var(--color-opp);
	}

	/* shot mix + bounces */
	.legend {
		display: flex;
		flex-wrap: wrap;
		gap: 4px 12px;
		margin: 10px 0 4px;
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
	.sw {
		display: inline-block;
		width: 9px;
		height: 9px;
		margin-right: 5px;
		border-radius: 3px;
	}
	.sw.round {
		border-radius: 50%;
	}
	.mix {
		margin-top: 12px;
	}
	.who {
		margin-bottom: 5px;
		color: var(--color-chalk-2);
		font-size: 12px;
	}
	.stack {
		display: flex;
		gap: 2px;
		height: 12px;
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
		font-size: 11px;
		font-variant-numeric: tabular-nums;
	}

	/* bottom */
	.bottom {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 290px;
		gap: 16px;
		align-items: start;
	}
	.table-wrap {
		max-height: 330px;
		overflow: auto;
		padding: 0 8px 8px;
	}
	table {
		width: 100%;
		border-collapse: collapse;
		font-size: 13px;
		font-variant-numeric: tabular-nums;
	}
	thead th {
		position: sticky;
		top: 0;
		padding: 8px 10px;
		background: #fff;
		color: var(--color-chalk-3);
		font-size: 11px;
		font-weight: 400;
		letter-spacing: 1px;
		text-align: left;
		text-transform: uppercase;
	}
	tbody td {
		padding: 8px 10px;
		border-top: 1px solid rgb(22 48 31 / 0.06);
		color: var(--color-chalk-2);
	}
	tbody tr {
		cursor: pointer;
	}
	tbody tr:hover td {
		background: #faf8f4;
	}
	tbody tr.on td {
		background: rgb(201 90 46 / 0.08);
		color: var(--color-chalk);
	}
	.muted {
		color: var(--color-chalk-3);
	}
	.depth {
		margin-top: 8px;
	}
	.depth th,
	.depth td {
		padding: 7px 0;
		text-align: right;
	}
	.depth thead th {
		position: static;
	}
	.depth th:first-child {
		color: var(--color-chalk-2);
		font-weight: 400;
		text-align: left;
		text-transform: none;
		letter-spacing: 0;
		font-size: 13px;
	}
	.depth thead th:first-child {
		font-size: 11px;
	}
	.depth tbody tr {
		cursor: default;
	}
	.depth tbody tr:hover td {
		background: none;
	}
	.meter {
		display: grid;
		grid-template-columns: 96px 1fr 36px;
		gap: 10px;
		align-items: center;
		margin-top: 10px;
		color: var(--color-chalk-2);
		font-size: 12px;
	}
	.meter div {
		height: 6px;
		border-radius: 3px;
		background: #f1ede4;
	}
	.meter i {
		display: block;
		height: 100%;
		border-radius: 3px;
		background: #1e482f;
	}
	.meter b {
		font-weight: 400;
		font-variant-numeric: tabular-nums;
		text-align: right;
	}

	@media (max-width: 1100px) {
		.dash {
			grid-template-columns: 250px minmax(0, 1fr);
		}
		.dash > .col:last-child {
			grid-column: 1 / -1;
			display: grid;
			grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
			align-items: start;
		}
	}
	.bottom > * {
		min-width: 0;
	}
	@media (max-width: 760px) {
		.dash,
		.bottom {
			grid-template-columns: 1fr;
		}
		th:nth-child(3),
		td:nth-child(3),
		th:nth-child(5),
		td:nth-child(5) {
			display: none;
		}
		.depth th,
		.depth td {
			display: table-cell;
		}
		.pills {
			order: 3;
			width: 100%;
			overflow-x: auto;
		}
		.actions {
			flex-wrap: wrap;
		}
	}
</style>
