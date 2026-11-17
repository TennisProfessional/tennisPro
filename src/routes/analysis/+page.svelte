<script>
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import CourtLines from '$lib/analysis/CourtLines.svelte';
	import Frame from '$lib/analysis/Frame.svelte';
	import Tooltip from '$lib/analysis/Tooltip.svelte';
	import Icon from '$lib/ui/Icon.svelte';
	import { hideTip, showTip } from '$lib/analysis/tip.svelte.js';
	import { COURT, SHOT_TYPES, analysisFor, clock, matches } from '$lib/mock/matches.js';

	const ready = matches.filter((m) => m.status === 'ready');
	const data = $derived(analysisFor(page.url.searchParams.get('id')));
	const m = $derived(data.match);

	const tabs = [
		['summary', 'Summary'],
		['shots', 'Shots'],
		['court', 'Court'],
		['rallies', 'Rallies']
	];
	const tab = $derived(tabs.some(([id]) => id === page.url.searchParams.get('tab')) ? page.url.searchParams.get('tab') : 'summary');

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
	const span = $derived(Math.max(m.duration, ...data.rallies.map((r) => r.start + r.duration)));
	const cw = $derived((COURT.w + 3) / data.players.near.heat.cols);
	const ch = $derived((COURT.l / 2 + 1.5) / data.players.near.heat.rows);
	const maxLen = $derived(Math.max(...data.lengths));
	const maxBlock = $derived(Math.max(1, ...data.momentum.flatMap((b) => [b.near, b.far])));
	const bounces = $derived(data.bounces.filter((b) => !hidden.has(b.type)));
	const h2h = $derived([
		['Winners', data.h2h.near.winners, data.h2h.far.winners, ''],
		['Unforced errors', data.h2h.near.unforced, data.h2h.far.unforced, ''],
		['1st serve in', data.h2h.near.firstServe, data.h2h.far.firstServe, '%'],
		['Avg shot speed', data.h2h.near.shotSpeed, data.h2h.far.shotSpeed, ''],
		['Net points', data.h2h.near.netPoints, data.h2h.far.netPoints, '']
	]);

	// a few plain-language takeaways for the summary tab
	const notes = $derived.by(() => {
		const best = data.momentum.reduce((a, b) => (b.near - b.far > a.near - a.far ? b : a));
		const short = (data.lengths[0] + data.lengths[1] + data.lengths[2]) / data.rallies.length;
		const fh = data.players.near.mix.forehand;
		return [
			`Your best stretch was ${Math.round(best.t / 60)}′–${Math.round((best.t + 300) / 60)}′, winning ${best.near} rallies to ${best.far}.`,
			`${pct(short)} of rallies were over within 3 shots, so serve and return decided most points.`,
			`${pct(fh)} of your shots were forehands.`
		];
	});

	function setTab(id) {
		const url = new URL(page.url);
		url.searchParams.set('tab', id);
		goto(url.pathname + url.search, { replaceState: true, noScroll: true, keepFocus: true });
	}

	function tabKeys(e) {
		const i = tabs.findIndex(([id]) => id === tab);
		const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
		if (!step) return;
		const next = tabs[(i + step + tabs.length) % tabs.length][0];
		setTab(next);
		document.getElementById(`tab-${next}`)?.focus();
	}

	function toggle(type) {
		const next = new Set(hidden);
		next.has(type) ? next.delete(type) : next.add(type);
		hidden = next;
	}

	function pick(e) {
		goto(resolve('/analysis') + `?id=${e.currentTarget.value}&tab=${tab}`, { replaceState: true, noScroll: true });
	}

	function seek(e) {
		const box = e.currentTarget.getBoundingClientRect();
		const t = ((e.clientX - box.left) / box.width) * span;
		current = Math.max(0, data.rallies.findLastIndex((r) => r.start <= t));
	}

	let list = $state();
	$effect(() => {
		current;
		list?.querySelector('tr.on')?.scrollIntoView({ block: 'nearest' });
	});

	const go = (d) => (current = Math.min(data.rallies.length - 1, Math.max(0, current + d)));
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

	<div class="tabs" role="tablist" aria-label="Analysis views">
		{#each tabs as [id, name]}
			<button type="button" role="tab" id="tab-{id}" aria-selected={tab === id} aria-controls="panel"
				tabindex={tab === id ? 0 : -1} onclick={() => setTab(id)} onkeydown={tabKeys}>{name}</button>
		{/each}
	</div>

	<div id="panel" role="tabpanel" aria-labelledby="tab-{tab}">
		{#if tab === 'summary'}
			<section class="card score">
				<div class="scoreline">
					<h2>Rallies won</h2>
					<div class="nums">
						<div><b class="num">{data.h2h.near.won}</b><span><i class="dot you"></i>You</span></div>
						<span class="colon">:</span>
						<div><b class="num">{data.h2h.far.won}</b><span><i class="dot opp"></i>Opponent</span></div>
					</div>
				</div>
				<dl class="facts">
					{#each [
						['Shots', data.summary.shots, ''],
						['Avg rally', data.summary.avgRally.toFixed(1), 'shots'],
						['Longest rally', data.summary.longestRally, 'shots'],
						['Top serve', data.summary.serveSpeed, 'km/h']
					] as [k, v, unit]}
						<div><dt>{k}</dt><dd class="num">{v}<small>{unit}</small></dd></div>
					{/each}
				</dl>
			</section>

			<div class="split">
				<section class="card pad">
					<div class="row">
						<h2>Match momentum</h2>
						<div class="key"><span><i class="dot you"></i>You</span><span><i class="dot opp"></i>Opponent</span></div>
					</div>
					<p class="sub">Rallies won in each 5-minute stretch</p>
					<div class="mom">
						{#each data.momentum as b}
							<div class="mcol" role="img" aria-label="{clock(b.t)}: you {b.near}, opponent {b.far}"
								onpointermove={(e) => showTip(e, `${clock(b.t)}–${clock(b.t + 300)}`, [`You ${b.near}`, `Opponent ${b.far}`])}
								onpointerleave={hideTip}>
								<div class="up"><span style="height: {(b.near / maxBlock) * 100}%"></span></div>
								<div class="down"><span style="height: {(b.far / maxBlock) * 100}%"></span></div>
							</div>
						{/each}
					</div>
					<div class="maxis">
						{#each data.momentum as b, i}<span>{i % 3 === 0 ? `${Math.round(b.t / 60)}′` : ''}</span>{/each}
					</div>
				</section>

				<div class="stack-col">
					<section class="card pad">
						<h2>What stood out</h2>
						<ul class="notes">
							{#each notes as n}<li>{n}</li>{/each}
						</ul>
					</section>
					<section class="card pad">
						<div class="row">
							<h2>Head to head</h2>
							<div class="key"><span><i class="dot you"></i>You</span><span><i class="dot opp"></i>Opp</span></div>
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
					</section>
				</div>
			</div>
		{:else if tab === 'shots'}
			<div class="split">
				<div class="stack-col">
					<section class="card pad">
						<h2>Shot mix</h2>
						<p class="sub">Share of each player's shots by type</p>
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
					</section>

					<section class="card pad">
						<h2>Rally length</h2>
						<p class="sub">Number of rallies by shots per rally</p>
						<div class="bars">
							{#each data.lengths as n, i}
								<div class="bcol" role="img" aria-label="{n} rallies of {i === 9 ? '10+' : i + 1} {i ? 'shots' : 'shot'}"
									onpointermove={(e) => showTip(e, `${i === 9 ? '10+' : i + 1} ${i ? 'shots' : 'shot'}`, [`${n} rallies`])}
									onpointerleave={hideTip}>
									<span style="height: {(n / maxLen) * 100}%"></span>
								</div>
							{/each}
						</div>
						<div class="axis">{#each data.lengths as _, i}<span>{i === 9 ? '10+' : i + 1}</span>{/each}</div>
					</section>
				</div>

				<section class="card pad">
					<h2>Ball bounces</h2>
					<p class="sub">Tap a shot type to hide it</p>
					<div class="legend">
						{#each SHOT_TYPES as t}
							<button type="button" class:off={hidden.has(t)} onclick={() => toggle(t)} aria-pressed={!hidden.has(t)}>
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
				</section>
			</div>
		{:else if tab === 'court'}
			<div class="split">
				<div class="stack-col">
					<section class="card pad">
						<h2>Shot depth</h2>
						<p class="sub">Where each player's rally balls landed</p>
						{#each ['near', 'far'] as side}
							{@const d = data.depth[side]}
							<div class="mix">
								<p class="who">{side === 'near' ? 'You' : 'Opponent'}</p>
								<div class="stack depthbar {side}">
									{#each ['short', 'mid', 'deep'] as z}
										<span style="flex: {d[z]}" role="img" aria-label="{z} {pct(d[z])}"></span>
									{/each}
								</div>
								<div class="stack-labels">
									{#each ['short', 'mid', 'deep'] as z}<span style="flex: {d[z]}">{z[0].toUpperCase() + z.slice(1)} {pct(d[z])}</span>{/each}
								</div>
							</div>
						{/each}
					</section>

					<section class="card pad">
						<h2>Movement</h2>
						<dl class="rows">
							<div><dt><i class="dot you"></i>You covered</dt><dd class="num">{data.summary.distance.near} km</dd></div>
							<div><dt><i class="dot opp"></i>Opponent covered</dt><dd class="num">{data.summary.distance.far} km</dd></div>
							<div><dt>Net points (you)</dt><dd class="num">{data.h2h.near.netPoints}</dd></div>
						</dl>
					</section>
				</div>

				<section class="card pad">
					<h2>Court position</h2>
					<p class="sub">Where each player spent the match</p>
					<svg class="court" viewBox="-1.5 -1.5 {COURT.w + 3} {COURT.l + 3}" role="img" aria-label="Position heatmap for both players">
						<defs>
							<filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="0.7" /></filter>
							<clipPath id="farclip"><rect x="-1.5" y="-1.5" width={COURT.w + 3} height={COURT.l / 2 + 1.5} /></clipPath>
							<clipPath id="nearclip"><rect x="-1.5" y={COURT.l / 2} width={COURT.w + 3} height={COURT.l / 2 + 1.5} /></clipPath>
						</defs>
						<rect x="-1.5" y="-1.5" width={COURT.w + 3} height={COURT.l + 3} rx="0.8" fill="var(--color-court)" />
						{#each [['far', -1.5, 'var(--color-opp)'], ['near', COURT.l / 2, 'var(--color-you)']] as [side, y0, fill]}
							<g clip-path="url(#{side}clip)"><g filter="url(#soft)">
								{#each data.players[side].heat.cells as c}
									<rect x={-1.5 + c.c * cw} y={y0 + c.r * ch} width={cw + 0.05} height={ch + 0.05} {fill} opacity={Math.min(1, c.v * 1.7)} />
								{/each}
							</g></g>
						{/each}
						<CourtLines />
					</svg>
					<div class="key centered"><span><i class="dot opp"></i>Opponent (far side)</span><span><i class="dot you"></i>You (near side)</span></div>
				</section>
			</div>
		{:else}
			<div class="split wide-main">
				<div class="stack-col">
					<section class="card video">
						<Frame label="Video preview" overlay>
							<div class="now">
								<span>Rally {rally.n}</span>
								<span>{clock(rally.start)}</span>
							</div>
						</Frame>
						<div class="timeline" role="slider" tabindex="0" aria-label="Rally timeline" aria-valuemin="1"
							aria-valuemax={data.rallies.length} aria-valuenow={rally.n} onclick={seek}
							onkeydown={(e) => {
								if (e.key === 'ArrowRight') go(1);
								if (e.key === 'ArrowLeft') go(-1);
							}}>
							{#each data.rallies as r, i}
								<span class="tseg" class:on={i === current}
									style="left: {(r.start / span) * 100}%; width: max(2px, {(r.duration / span) * 100}%)"></span>
							{/each}
							<span class="head" style="left: {(rally.start / span) * 100}%"></span>
						</div>
						<div class="nowline">
							<button class="btn btn-quiet step" type="button" onclick={() => go(-1)} disabled={current === 0} aria-label="Previous rally"><Icon name="back" size={18} /></button>
							<div class="nowtext">
								<b>Rally {rally.n} of {data.rallies.length}</b>
								<span>{rally.shots} {rally.shots === 1 ? 'shot' : 'shots'} · {ended[rally.ended]} ·
									<span class="who-won"><i class="dot {rally.wonBy === 'near' ? 'you' : 'opp'}"></i>{rally.wonBy === 'near' ? 'You won' : 'Opponent won'}</span>
								</span>
							</div>
							<button class="btn btn-quiet step" type="button" onclick={() => go(1)} disabled={current === data.rallies.length - 1} aria-label="Next rally"><Icon name="arrow" size={18} /></button>
						</div>
					</section>

					<section class="card pad quality">
						<h2>Tracking quality</h2>
						<p class="sub">How much of the video the models could read</p>
						<div class="meters">
							{#each [['Ball found', data.quality.ball], ['You tracked', data.quality.near], ['Opp tracked', data.quality.far], ['Hits detected', data.quality.hits]] as [k, v]}
								<div class="meter">
									<span>{k}</span>
									<div><i style="width: {v * 100}%"></i></div>
									<b class="num">{pct(v)}</b>
								</div>
							{/each}
						</div>
					</section>
				</div>

				<section class="card rallies">
					<div class="row pad-x">
						<h2>Rallies</h2>
						<span class="meta num">{data.rallies.length} total</span>
					</div>
					<div class="table-wrap" bind:this={list}>
						<table>
							<thead>
								<tr><th>#</th><th>Time</th><th>Shots</th><th>Won by</th></tr>
							</thead>
							<tbody>
								{#each data.rallies as r, i}
									<tr class:on={i === current} tabindex="0" aria-selected={i === current} onclick={() => (current = i)}
										onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), (current = i))}>
										<td class="muted">{r.n}</td>
										<td>{clock(r.start)}</td>
										<td>{r.shots}</td>
										<td><span class="who-won"><i class="dot {r.wonBy === 'near' ? 'you' : 'opp'}"></i>{r.wonBy === 'near' ? 'You' : 'Opponent'}</span></td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
				</section>
			</div>
		{/if}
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
		padding: 20px 22px 22px;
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

	/* tabs */
	.tabs {
		display: flex;
		gap: 4px;
		border-bottom: 1px solid var(--color-line);
		overflow-x: auto;
	}
	.tabs button {
		min-height: 44px;
		padding: 0 16px;
		border-bottom: 2px solid transparent;
		margin-bottom: -1px;
		color: var(--color-ink-3);
		font-size: 15px;
		cursor: pointer;
		white-space: nowrap;
	}
	.tabs button:hover {
		color: var(--color-ink);
	}
	.tabs button[aria-selected='true'] {
		border-color: var(--color-green-700);
		color: var(--color-ink);
		font-weight: 500;
	}
	.tabs button:focus-visible {
		outline-offset: -2px;
	}
	#panel {
		display: flex;
		flex-direction: column;
		gap: 16px;
		padding-top: 4px;
	}

	.split {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 380px;
		gap: 16px;
		align-items: start;
	}
	.split.wide-main {
		grid-template-columns: minmax(0, 1.6fr) minmax(300px, 1fr);
	}
	.stack-col {
		display: flex;
		flex-direction: column;
		gap: 16px;
		min-width: 0;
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
		flex-wrap: wrap;
		gap: 4px 14px;
		color: var(--color-ink-2);
		font-size: 13px;
	}
	.key .dot {
		margin-right: 6px;
	}
	.key.centered {
		justify-content: center;
		margin-top: 12px;
	}
	.who-won {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		white-space: nowrap;
	}

	/* summary */
	.score {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 20px 40px;
		padding: 22px 26px;
	}
	.nums {
		display: flex;
		align-items: flex-end;
		gap: 18px;
		margin-top: 8px;
	}
	.nums div {
		display: flex;
		flex-direction: column;
	}
	.nums b {
		font-size: 56px;
		font-weight: 300;
		letter-spacing: -0.03em;
		line-height: 1;
	}
	.nums div span {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		margin-top: 6px;
		color: var(--color-ink-2);
		font-size: 13px;
	}
	.colon {
		padding-bottom: 30px;
		color: var(--color-ink-3);
		font-size: 32px;
		font-weight: 300;
	}
	.facts {
		display: flex;
		flex-wrap: wrap;
		gap: 16px 40px;
	}
	.facts dt {
		color: var(--color-ink-3);
		font-size: 13px;
	}
	.facts dd {
		margin-top: 2px;
		font-size: 24px;
		font-weight: 400;
	}
	.facts small {
		margin-left: 4px;
		color: var(--color-ink-3);
		font-size: 13px;
	}
	.notes {
		display: flex;
		flex-direction: column;
		gap: 10px;
		margin-top: 12px;
		padding-left: 18px;
		color: var(--color-ink-2);
		font-size: 14px;
		line-height: 1.5;
		list-style: disc;
	}
	.notes li::marker {
		color: var(--color-green-700);
	}

	/* momentum */
	.mom {
		display: flex;
		gap: 4px;
		height: 260px;
		margin-top: 20px;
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
		gap: 4px;
		margin-top: 6px;
		color: var(--color-ink-3);
		font-size: 12px;
	}
	.maxis span {
		flex: 1;
		white-space: nowrap;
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

	/* shots */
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
		margin-top: 16px;
	}
	.who {
		margin-bottom: 6px;
		color: var(--color-ink-2);
		font-size: 13px;
	}
	.stack {
		display: flex;
		gap: 2px;
		height: 18px;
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
		margin-top: 6px;
		color: var(--color-ink-2);
		font-size: 12px;
		font-variant-numeric: tabular-nums;
	}
	.depthbar span:nth-child(1) {
		background: var(--color-green-100);
	}
	.depthbar span:nth-child(2) {
		background: var(--color-green-300);
	}
	.depthbar span:nth-child(3) {
		background: var(--color-green-700);
	}
	.depthbar.far span:nth-child(1) {
		background: #dbe4f3;
	}
	.depthbar.far span:nth-child(2) {
		background: #9fb5da;
	}
	.depthbar.far span:nth-child(3) {
		background: var(--color-opp);
	}
	.bars {
		display: flex;
		align-items: flex-end;
		gap: 10px;
		height: 160px;
		margin-top: 18px;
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
	.court {
		display: block;
		width: 100%;
		max-width: 300px;
		margin: 16px auto 0;
	}
	.rows div {
		display: flex;
		justify-content: space-between;
		padding: 12px 0;
		border-bottom: 1px solid var(--color-line);
	}
	.rows div:last-child {
		border-bottom: 0;
		padding-bottom: 0;
	}
	.rows dt {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		color: var(--color-ink-2);
		font-size: 14px;
	}
	.rows dd {
		font-size: 15px;
		font-weight: 500;
	}

	/* rallies */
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
		gap: 12px;
		padding: 14px 18px 18px;
	}
	.nowtext {
		display: flex;
		flex: 1;
		flex-direction: column;
		align-items: center;
		gap: 2px;
		color: var(--color-ink-2);
		font-size: 14px;
		text-align: center;
	}
	.nowtext b {
		color: var(--color-ink);
		font-weight: 500;
	}
	.step {
		width: 40px;
		padding: 0;
	}
	.step:disabled {
		color: var(--color-ink-3);
		cursor: default;
		opacity: 0.5;
	}
	.meters {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 0 28px;
	}
	.meter {
		display: grid;
		grid-template-columns: 96px 1fr 40px;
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
	.table-wrap {
		max-height: 560px;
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

	@media (max-width: 1000px) {
		.split,
		.split.wide-main {
			grid-template-columns: 1fr;
		}
		.table-wrap {
			max-height: 400px;
		}
		.wide-main > .stack-col {
			display: contents;
		}
		.quality {
			order: 1;
		}
	}
	@media (max-width: 640px) {
		.actions {
			flex-wrap: wrap;
		}
		.score {
			padding: 18px;
		}
		.nums b {
			font-size: 46px;
		}
		.facts {
			display: grid;
			grid-template-columns: 1fr 1fr;
			gap: 14px 20px;
		}
		.facts dd {
			font-size: 20px;
		}
		.mom {
			height: 180px;
		}
		.meters {
			grid-template-columns: 1fr;
		}
		.tabs button {
			padding: 0 12px;
		}
	}
</style>
