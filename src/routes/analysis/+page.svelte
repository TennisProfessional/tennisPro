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
</svelte:head>

<Tooltip />

<div class="page">
	<header class="top">
		<div>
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
	</header>

	<div class="dash" id="overview">
		<!-- left column -->
		<div class="col">
			<div class="card pad score">
				<h2>Rallies won</h2>
				<div class="scoreline">
					<div><i class="dot you"></i><b>{data.h2h.near.won}</b><span>You</span></div>
					<span class="colon">:</span>
					<div><i class="dot opp"></i><b>{data.h2h.far.won}</b><span>Opponent</span></div>
				</div>
				<dl class="minis">
					{#each [
						['Shots', data.summary.shots, ''],
						['Avg rally', data.summary.avgRally.toFixed(1), 'shots'],
						['Longest', data.summary.longestRally, 'shots'],
						['Top serve', data.summary.serveSpeed, 'km/h']
					] as [k, v, unit]}
						<div>
							<dt>{k}</dt>
							<dd class="num">{v}<small>{unit}</small></dd>
						</div>
					{/each}
				</dl>
			</div>

			<div class="card pad">
				<h2>Court position</h2>
				<div class="row heat-head">
					<p class="sub">Where {heatSide === 'near' ? 'you' : 'your opponent'} spent the match</p>
					<div class="seg" role="group" aria-label="Player">
						<button type="button" aria-pressed={heatSide === 'near'} class:on={heatSide === 'near'} onclick={() => (heatSide = 'near')}>You</button>
						<button type="button" aria-pressed={heatSide === 'far'} class:on={heatSide === 'far'} onclick={() => (heatSide = 'far')}>Opponent</button>
					</div>
				</div>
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
					<rect x="-1.5" y="-1.5" width={COURT.w + 3} height={COURT.l + 3} rx="0.8" fill="var(--color-court)" />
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
			<div class="card pad late">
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
			<div class="card pad late">
				<h2>Tracking quality</h2>
				<p class="sub">How much of the video the models could read</p>
				{#each [['Ball found', data.quality.ball], ['You tracked', data.quality.near], ['Opp tracked', data.quality.far], ['Hits detected', data.quality.hits]] as [k, v]}
					<div class="meter">
						<span>{k}</span>
						<div><i style="width: {v * 100}%"></i></div>
						<b class="num">{pct(v)}</b>
					</div>
				{/each}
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
					<span class="who-won"><i class="dot {rally.wonBy === 'near' ? 'you' : 'opp'}"></i>{rally.wonBy === 'near' ? 'You won' : 'Opponent won'}</span>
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
						<div class="mcol" role="img" aria-label="{clock(b.t)}: you {b.near}, opponent {b.far}" onpointermove={(e) => showTip(e, `${clock(b.t)}–${clock(b.t + 300)}`, [`You ${b.near}`, `Opponent ${b.far}`])}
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
						<div class="bcol" role="img" aria-label="{n} rallies of {i === 9 ? '10+' : i + 1} {i ? 'shots' : 'shot'}" onpointermove={(e) => showTip(e, `${i === 9 ? '10+' : i + 1} ${i ? 'shots' : 'shot'}`, [`${n} rallies`])}
							onpointerleave={hideTip}>
							<span style="height: {(n / maxLen) * 100}%"></span>
						</div>
					{/each}
				</div>
				<div class="axis">{#each data.lengths as _, i}<span>{i === 9 ? '10+' : i + 1}</span>{/each}</div>
			</div>

			<div class="card" id="rallies">
				<div class="row pad-x">
					<h2>Rallies</h2>
					<span class="meta num">{data.rallies.length} total</span>
				</div>
				<div class="table-wrap">
					<table>
						<thead>
							<tr><th>#</th><th>Time</th><th>Server</th><th>Shots</th><th>Length</th><th>Ended</th><th>Won by</th></tr>
						</thead>
						<tbody>
							{#each data.rallies as r, i}
								<tr class:on={i === current} tabindex="0" aria-selected={i === current} onclick={() => (current = i)}
										onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), (current = i))}>
									<td class="muted">{r.n}</td>
									<td>{clock(r.start)}</td>
									<td>{r.server === 'near' ? 'You' : 'Opp'}</td>
									<td>{r.shots}</td>
									<td>{r.duration.toFixed(1)}s</td>
									<td>{ended[r.ended]}</td>
									<td><span class="who-won"><i class="dot {r.wonBy === 'near' ? 'you' : 'opp'}"></i>{r.wonBy === 'near' ? 'You' : 'Opponent'}</span></td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			</div>
		</div>

		<!-- right column -->
		<div class="col">
			<div class="card pad">
				<div class="row">
					<h2>Head to head</h2>
					<div class="key"><span><i class="dot you"></i>You</span><span><i class="dot opp"></i>Opponent</span></div>
				</div>
				<div class="h2h">
					{#each h2h as [k, a, b, unit]}
						{@const top = Math.max(a, b) || 1}
						<div class="hrow">
							<b class="num">{a}{unit}</b>
							<p>{k}</p>
							<b class="num">{b}{unit}</b>
							<div class="hbar left"><span style="width: {(a / top) * 100}%"></span></div>
							<div class="hbar right"><span style="width: {(b / top) * 100}%"></span></div>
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
					<rect x="-1.5" y="-1.5" width={COURT.w + 3} height={COURT.l + 3} fill="var(--color-court)" rx="0.8" />
					<CourtLines />
					{#each bounces as b}
						<circle cx={b.x} cy={b.y} r="0.26" fill="var(--color-{b.type})" stroke="#fff" stroke-width="0.08" role="presentation"
							onpointermove={(e) => showTip(e, label[b.type], [`${b.speed} km/h est.`])}
							onpointerleave={hideTip} />
					{/each}
				</svg>
			</div>
		</div>
	</div>
</div>

<style>
	.page {
		display: flex;
		flex-direction: column;
		gap: 16px;
	}
	.top {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		justify-content: space-between;
		gap: 14px;
		margin-bottom: 4px;
	}
	h1 {
		font-size: 30px;
		font-weight: 500;
		letter-spacing: -0.02em;
		line-height: 1.15;
	}
	h2 {
		font-size: 16px;
		font-weight: 500;
	}
	.meta,
	.sub {
		color: var(--color-ink-3);
		font-size: 13px;
	}
	.top .meta {
		margin-top: 4px;
		font-size: 15px;
	}
	.sub {
		margin-top: 2px;
	}
	.pad {
		padding: 18px 20px 20px;
	}
	.pad-x {
		padding: 18px 20px 10px;
	}
	.row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
	}
	.actions {
		display: flex;
		align-items: center;
		gap: 14px;
	}
	select {
		min-height: 40px;
		padding: 0 36px 0 12px;
		border: 0;
		border-radius: 10px;
		background-color: var(--color-surface);
		color: var(--color-ink);
		font-size: 14px;
	}
	select:focus {
		box-shadow: none;
		outline: 2px solid var(--color-green-700);
	}

	.dash {
		display: grid;
		grid-template-columns: 260px minmax(0, 1fr) 300px;
		gap: 16px;
		align-items: start;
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
		flex: none;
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
		gap: 12px;
		color: var(--color-ink-2);
		font-size: 13px;
	}
	.key .dot {
		margin-right: 6px;
	}
	.who-won {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		white-space: nowrap;
	}

	/* score */
	.scoreline {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin: 14px 0 18px;
	}
	.scoreline div {
		display: grid;
		grid-template-columns: auto auto;
		align-items: center;
		column-gap: 8px;
	}
	.scoreline b {
		font-size: 48px;
		font-weight: 300;
		font-variant-numeric: tabular-nums;
		letter-spacing: -0.03em;
		line-height: 1;
	}
	.scoreline span {
		grid-column: 2;
		color: var(--color-ink-3);
		font-size: 13px;
	}
	.scoreline .colon {
		grid-column: auto;
		color: var(--color-ink-3);
		font-size: 28px;
		font-weight: 300;
	}
	.minis {
		display: grid;
		grid-template-columns: 1fr 1fr;
		border-top: 1px solid var(--color-line);
	}
	.minis div {
		padding: 12px 0 0;
	}
	.minis div:nth-child(n + 3) {
		margin-top: 12px;
		border-top: 1px solid var(--color-line);
	}
	.minis dt {
		color: var(--color-ink-3);
		font-size: 12px;
	}
	.minis dd {
		font-size: 20px;
	}
	.minis small {
		margin-left: 3px;
		color: var(--color-ink-3);
		font-size: 12px;
	}

	.heat-head {
		flex-wrap: wrap;
		margin-top: 2px;
	}
	.heat-head .sub {
		flex: 1 1 100%;
		margin: 0 0 8px;
	}
	.heat,
	.court {
		display: block;
		width: 100%;
		max-width: 230px;
		margin: 14px auto 0;
	}
	.ramp {
		display: flex;
		align-items: center;
		gap: 8px;
		margin-top: 12px;
		color: var(--color-ink-3);
		font-size: 12px;
	}
	.ramp i {
		flex: 1;
		height: 6px;
		border-radius: 3px;
		background: linear-gradient(90deg, var(--color-court), var(--to));
	}

	/* video */
	.video {
		overflow: hidden;
	}
	.video :global(.frame) {
		border-radius: 16px 16px 0 0;
	}
	.now {
		position: absolute;
		right: 10px;
		top: 10px;
		display: flex;
		gap: 8px;
		padding: 3px 8px;
		border-radius: 6px;
		background: rgb(0 0 0 / 0.5);
		color: #fff;
		font-size: 12px;
		font-variant-numeric: tabular-nums;
	}
	.timeline {
		position: relative;
		height: 24px;
		margin: 14px 18px 0;
		border-radius: 6px;
		background: var(--color-surface-2);
		cursor: pointer;
	}
	.tseg {
		position: absolute;
		top: 7px;
		bottom: 7px;
		border-radius: 2px;
		background: var(--color-green-300);
	}
	.tseg.on {
		top: 3px;
		bottom: 3px;
		background: var(--color-green-700);
	}
	.timeline .head {
		position: absolute;
		top: -4px;
		bottom: -4px;
		width: 2px;
		background: var(--color-ink);
	}
	.nowline {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
		padding: 12px 18px 16px;
		color: var(--color-ink-2);
		font-size: 14px;
	}
	.nowline b {
		color: var(--color-ink);
		font-weight: 500;
	}

	/* momentum */
	.mom {
		display: flex;
		gap: 3px;
		height: 150px;
		margin-top: 16px;
	}
	.mcol {
		display: flex;
		flex: 1;
		flex-direction: column;
	}
	.mcol .up,
	.mcol .down {
		display: flex;
		flex: 1;
		justify-content: center;
	}
	.mcol .up {
		align-items: flex-end;
		border-bottom: 1px solid #b9bfb5;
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
		filter: brightness(1.15);
	}
	.maxis {
		display: flex;
		gap: 3px;
		margin-top: 6px;
		color: var(--color-ink-3);
		font-size: 12px;
	}
	.maxis span {
		flex: 1;
		white-space: nowrap;
	}

	/* rally length */
	.bars {
		display: flex;
		align-items: flex-end;
		gap: 10px;
		height: 130px;
		margin-top: 16px;
		border-bottom: 1px solid var(--color-line);
	}
	.bcol {
		display: flex;
		flex: 1;
		align-items: flex-end;
		height: 100%;
	}
	.bcol span {
		width: 100%;
		border-radius: 6px 6px 0 0;
		background: var(--color-green-500);
	}
	.bcol:hover span {
		background: var(--color-green-700);
	}
	.axis {
		display: flex;
		gap: 10px;
		margin-top: 6px;
		color: var(--color-ink-3);
		font-size: 12px;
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
		margin-top: 16px;
	}
	.hrow {
		display: grid;
		grid-template-columns: 1fr 1fr;
		grid-template-areas: 'a b';
		row-gap: 6px;
		column-gap: 4px;
		font-size: 14px;
	}
	.hrow b {
		grid-row: 1;
		font-weight: 500;
	}
	.hrow b:first-of-type {
		grid-column: 1;
	}
	.hrow b:last-of-type {
		grid-column: 2;
		text-align: right;
	}
	.hrow p {
		grid-row: 1;
		grid-column: 1 / -1;
		color: var(--color-ink-2);
		font-size: 13px;
		text-align: center;
	}
	.hrow .hbar {
		grid-row: 2;
	}
	.hbar {
		display: flex;
		height: 6px;
		border-radius: 3px;
		background: var(--color-surface-2);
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
		gap: 4px 14px;
		margin: 12px 0 4px;
		color: var(--color-ink-2);
		font-size: 13px;
	}
	.legend button {
		min-height: 28px;
		color: inherit;
		cursor: pointer;
	}
	.legend button.off {
		color: var(--color-ink-3);
		text-decoration: line-through;
	}
	.legend button.off .sw {
		opacity: 0.35;
	}
	.sw {
		display: inline-block;
		width: 10px;
		height: 10px;
		margin-right: 6px;
		border-radius: 3px;
	}
	.sw.round {
		border-radius: 50%;
	}
	.mix {
		margin-top: 14px;
	}
	.who {
		margin-bottom: 6px;
		color: var(--color-ink-2);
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
		color: var(--color-ink-2);
		font-size: 12px;
		font-variant-numeric: tabular-nums;
	}

	/* rallies table */
	.table-wrap {
		max-height: 340px;
		overflow: auto;
		padding: 0 8px 8px;
	}
	table {
		width: 100%;
		border-collapse: collapse;
		font-size: 14px;
		font-variant-numeric: tabular-nums;
	}
	thead th {
		position: sticky;
		top: 0;
		padding: 8px 12px;
		background: var(--color-surface);
		color: var(--color-ink-3);
		font-size: 13px;
		font-weight: 400;
		text-align: left;
	}
	tbody td {
		padding: 9px 12px;
		border-top: 1px solid var(--color-line);
		color: var(--color-ink-2);
	}
	tbody tr {
		cursor: pointer;
	}
	tbody tr:hover td {
		background: var(--color-surface-2);
	}
	tbody tr:focus-visible {
		outline-offset: -2px;
	}
	tbody tr.on td {
		background: var(--color-green-100);
		color: var(--color-ink);
	}
	.muted {
		color: var(--color-ink-3);
	}
	.depth {
		margin-top: 8px;
	}
	.depth th,
	.depth td {
		padding: 8px 0;
		text-align: right;
	}
	.depth thead th {
		position: static;
	}
	.depth th:first-child {
		color: var(--color-ink-2);
		font-weight: 400;
		text-align: left;
	}
	.depth tbody tr {
		cursor: default;
	}
	.depth tbody tr:hover td {
		background: none;
	}
	.meter {
		display: grid;
		grid-template-columns: 100px 1fr 40px;
		gap: 10px;
		align-items: center;
		margin-top: 12px;
		color: var(--color-ink-2);
		font-size: 13px;
	}
	.meter div {
		height: 6px;
		border-radius: 3px;
		background: var(--color-surface-2);
	}
	.meter i {
		display: block;
		height: 100%;
		border-radius: 3px;
		background: var(--color-green-500);
	}
	.meter b {
		font-weight: 400;
		text-align: right;
	}

	@media (max-width: 1100px) {
		.dash {
			grid-template-columns: 260px minmax(0, 1fr);
		}
		.dash > .col:last-child {
			grid-column: 1 / -1;
			display: grid;
			grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
			align-items: start;
		}
	}
	@media (max-width: 760px) {
		.dash {
			grid-template-columns: 1fr;
		}
		.dash > .col,
		.dash > .col:last-child {
			display: contents;
		}
		.late {
			order: 1;
		}
		th:first-child,
		td:first-child {
			display: none;
		}
		thead th,
		tbody td {
			padding-inline: 8px;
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
		.actions {
			flex-wrap: wrap;
		}
	}
</style>
