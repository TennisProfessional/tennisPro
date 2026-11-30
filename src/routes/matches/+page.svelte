<script>
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import Chart from '$lib/analysis/Chart.svelte';
	import CourtLines from '$lib/analysis/CourtLines.svelte';
	import Frame from '$lib/analysis/Frame.svelte';
	import Tooltip from '$lib/analysis/Tooltip.svelte';
	import { token } from '$lib/analysis/highcharts.js';
	import Icon from '$lib/ui/Icon.svelte';
	import { hideTip, showTip } from '$lib/analysis/tip.svelte.js';
	import { COURT, SHOT_TYPES, analysisFor, clock, matches } from '$lib/mock/matches.js';
	import { videoLibrary } from '$lib/stores/videos.svelte.js';

	const ready = matches.filter((m) => m.status === 'ready');
	const filters = ['All', 'Ready', 'Processing'];
	let filter = $state('All');
	let query = $state('');

	const found = (title) => title.toLowerCase().includes(query.trim().toLowerCase());
	const shown = $derived(
		matches.filter((m) => (filter === 'All' || (filter === 'Ready') === (m.status === 'ready')) && found(m.title))
	);
	const uploads = $derived(filter === 'Ready' ? [] : videoLibrary.videos.filter((v) => found(v.name)));

	const id = $derived(page.url.searchParams.get('id'));
	const upload = $derived(videoLibrary.videos.find((v) => v.id === id));
	const m = $derived(matches.find((x) => x.id === id) ?? ready[0]);
	const data = $derived(analysisFor(m.status === 'ready' ? m.id : ready[0].id));

	const tabs = [
		['summary', 'Summary'],
		['shots', 'Shots'],
		['court', 'Court'],
		['rallies', 'Rallies']
	];
	const tab = $derived(tabs.some(([t]) => t === page.url.searchParams.get('tab')) ? page.url.searchParams.get('tab') : 'summary');

	let current = $state(0);
	let hidden = $state(new Set());
	$effect(() => {
		data;
		current = 0;
	});

	const pct = (v) => `${Math.round(v * 100)}%`;
	const label = { forehand: 'Forehand', backhand: 'Backhand', serve: 'Serve', volley: 'Volley' };
	const ended = { winner: 'Winner', error: 'Forced error', unforced: 'Unforced error', unknown: '—' };
	const fmtDate = (d, month = 'short') => new Date(d + 'T12:00').toLocaleDateString(undefined, { month, day: 'numeric', year: 'numeric' });

	const rally = $derived(data.rallies[current]);
	const span = $derived(Math.max(m.duration, ...data.rallies.map((r) => r.start + r.duration)));
	const cw = $derived((COURT.w + 3) / data.players.near.heat.cols);
	const ch = $derived((COURT.l / 2 + 1.5) / data.players.near.heat.rows);
	const bounces = $derived(data.bounces.filter((b) => !hidden.has(b.type)));
	const h2h = $derived([
		['Winners', data.h2h.near.winners, data.h2h.far.winners, ''],
		['Unforced errors', data.h2h.near.unforced, data.h2h.far.unforced, ''],
		['1st serve in', data.h2h.near.firstServe, data.h2h.far.firstServe, '%'],
		['Avg shot speed', data.h2h.near.shotSpeed, data.h2h.far.shotSpeed, ''],
		['Net points', data.h2h.near.netPoints, data.h2h.far.netPoints, '']
	]);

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

	const c = {
		you: token('--color-you'),
		opp: token('--color-opp'),
		green: token('--color-green-500'),
		greens: [token('--color-green-100'), token('--color-green-300'), token('--color-green-700')],
		blues: ['#dbe4f3', '#9fb5da', token('--color-opp')],
		axis: '#b9bfb5'
	};
	const dot = (color) => `<span style="color:${color}">●</span>`;
	const stackLabel = { enabled: true, style: { fontSize: '11px', fontWeight: '500', textOutline: 'none' } };

	const momentumChart = $derived({
		chart: { type: 'column' },
		xAxis: {
			categories: data.momentum.map((b) => `${clock(b.t)}–${clock(b.t + 300)}`),
			labels: { step: 3, formatter: (ctx) => `${ctx.pos * 5}′` }
		},
		yAxis: {
			allowDecimals: false,
			labels: { formatter: (ctx) => Math.abs(ctx.value) },
			plotLines: [{ value: 0, color: c.axis, width: 1, zIndex: 3 }]
		},
		plotOptions: { column: { stacking: 'normal', groupPadding: 0.1, pointPadding: 0.04 } },
		tooltip: {
			shared: true,
			headerFormat: '<b style="color:#fff">{point.key}</b><br/>',
			pointFormatter() {
				return `${dot(this.color)} ${this.series.name} ${Math.abs(this.y)}<br/>`;
			}
		},
		series: [
			{ name: 'You', color: c.you, data: data.momentum.map((b) => b.near) },
			{ name: 'Opponent', color: c.opp, data: data.momentum.map((b) => -b.far) }
		]
	});

	const lengthChart = $derived({
		chart: { type: 'column' },
		xAxis: {
			categories: data.lengths.map((_, i) => (i === 9 ? '10+' : String(i + 1))),
			title: { text: 'Shots per rally', style: { color: '#5f675e', fontSize: '11px' } }
		},
		yAxis: { allowDecimals: false },
		tooltip: {
			headerFormat: '<b style="color:#fff">{point.key} shots</b><br/>',
			pointFormat: '{point.y} rallies'
		},
		series: [{ name: 'Rallies', color: c.green, data: data.lengths }]
	});

	// one horizontal 100% bar per player, split into segments
	function stackChart(segments, valueOf, colorOf, labelOf) {
		return {
			chart: { type: 'bar' },
			xAxis: { categories: ['You', 'Opponent'], lineWidth: 0, labels: { style: { color: '#4a524a', fontSize: '13px' } } },
			yAxis: { visible: false, reversedStacks: false, max: 100 },
			plotOptions: { bar: { stacking: 'percent', pointWidth: 22, borderRadius: 4, borderColor: '#f4f5f3', borderWidth: 2 } },
			tooltip: {
				pointFormatter() {
					return `${dot(this.color)} ${this.series.name} ${Math.round(this.percentage)}%`;
				},
				headerFormat: '<b style="color:#fff">{point.key}</b><br/>',
				valueSuffix: '%'
			},
			series: segments.map((s, i) => ({
				name: label[s] ?? s[0].toUpperCase() + s.slice(1),
				data: ['near', 'far'].map((side) => ({ y: Math.round(valueOf(side, s) * 1000) / 10, color: colorOf(side, s, i) })),
				dataLabels: { ...stackLabel, formatter: labelOf }
			}))
		};
	}

	const mixChart = $derived(
		stackChart(SHOT_TYPES, (side, t) => data.players[side].mix[t], (_, t) => token(`--color-${t}`),
			function () {
				return this.percentage > 9 ? `${Math.round(this.percentage)}%` : '';
			})
	);

	const depthChart = $derived(
		stackChart(['short', 'mid', 'deep'], (side, z) => data.depth[side][z], (side, _, i) => (side === 'near' ? c.greens : c.blues)[i],
			function () {
				return `${this.series.name} ${Math.round(this.percentage)}%`;
			})
	);

	function open(next) {
		goto(resolve('/matches') + `?id=${next}&tab=${tab}`, { replaceState: true, noScroll: true, keepFocus: true });
	}

	function setTab(next) {
		const url = new URL(page.url);
		url.searchParams.set('tab', next);
		goto(url.pathname + url.search, { replaceState: true, noScroll: true, keepFocus: true });
	}

	function tabKeys(e) {
		const i = tabs.findIndex(([t]) => t === tab);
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
	<title>{upload?.name ?? m.title} · Matches · TennisPro</title>
</svelte:head>

<Tooltip />

<div class="head">
	<div>
		<h1>Matches</h1>
		<p class="lede">{matches.length + videoLibrary.videos.length} matches · {ready.length} ready to review</p>
	</div>
	<span class="sample">Sample data</span>
</div>

<div class="layout">
	<aside class="browse" aria-label="Your matches">
		<div class="tools">
			<div class="seg" role="group" aria-label="Filter by status">
				{#each filters as f}
					<button type="button" aria-pressed={filter === f} class:on={filter === f} onclick={() => (filter = f)}>{f}</button>
				{/each}
			</div>
			<label class="search">
				<Icon name="search" size={18} />
				<input type="search" placeholder="Search matches" aria-label="Search matches" bind:value={query} />
			</label>
		</div>
		<ul class="items">
			{#each uploads as v (v.id)}
				<li>
					<button type="button" class="item" class:on={upload?.id === v.id} aria-current={upload?.id === v.id ? 'true' : undefined} onclick={() => open(v.id)}>
						<span class="thumb"><video src={v.url} muted preload="metadata"></video></span>
						<span class="text">
							<b>{v.name}</b>
							<span class="meta">Uploaded · not analyzed yet</span>
						</span>
					</button>
				</li>
			{/each}
			{#each shown as x (x.id)}
				{@const done = x.status === 'ready'}
				<li>
					<button type="button" class="item" class:dim={!done} class:on={!upload && m.id === x.id} aria-current={!upload && m.id === x.id ? 'true' : undefined} onclick={() => open(x.id)}>
						<span class="thumb"><Frame overlay={done} /></span>
						<span class="text">
							<b>{x.title}</b>
							<span class="meta">{fmtDate(x.date)} · {clock(x.duration)}</span>
							{#if !done}
								<span class="progress" aria-label={x.status === 'queued' ? 'Waiting to start' : `Analyzing, ${pct(x.progress)}`}><i style="width: {(x.progress ?? 0) * 100}%"></i></span>
							{/if}
						</span>
					</button>
				</li>
			{:else}
				{#if !uploads.length}
					<li class="empty">
						<p>{query ? `Nothing matches “${query}”.` : 'Nothing here yet.'}</p>
						<button class="btn btn-quiet" type="button" onclick={() => { query = ''; filter = 'All'; }}>Show all matches</button>
					</li>
				{/if}
			{/each}
		</ul>
	</aside>

	<div class="detail">
		{#if upload}
			<header class="top">
				<div>
					<h2 class="title">{upload.name}</h2>
					<p class="meta">Uploaded {upload.uploadedAt.toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })}</p>
				</div>
			</header>
			<section class="card waiting">
				<video src={upload.url} controls><track kind="captions" /></video>
				<p>Not analyzed yet. Rallies, shots and court position show up here once it's processed.</p>
			</section>
		{:else if m.status !== 'ready'}
			<header class="top">
				<div>
					<h2 class="title">{m.title}</h2>
					<p class="meta">{fmtDate(m.date, 'long')} · {m.surface} · {clock(m.duration)}</p>
				</div>
			</header>
			<section class="card waiting">
				<div class="still"><Frame /></div>
				<div class="state">
					<span>{m.status === 'queued' ? 'Waiting to start' : 'Analyzing'}</span>
					<span class="num">{m.status === 'queued' ? '' : pct(m.progress)}</span>
				</div>
				<div class="progress"><i style="width: {(m.progress ?? 0) * 100}%"></i></div>
				<p>An hour of video takes about ten minutes. The analysis opens here when it's done.</p>
			</section>
		{:else}
			<header class="top">
				<div>
					<h2 class="title">{m.title}</h2>
					<p class="meta">{fmtDate(m.date, 'long')} · {m.surface} · {clock(m.duration)}</p>
				</div>
			</header>

			<div class="tabs" role="tablist" aria-label="Analysis views">
				{#each tabs as [t, name]}
					<button type="button" role="tab" id="tab-{t}" aria-selected={tab === t} aria-controls="panel"
						tabindex={tab === t ? 0 : -1} onclick={() => setTab(t)} onkeydown={tabKeys}>{name}</button>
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
							<Chart options={momentumChart} height={260} label="Rallies won by you and your opponent in each 5-minute stretch" />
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
								<Chart options={mixChart} height={112} label="Share of each player's shots by type" />
							</section>

							<section class="card pad">
								<h2>Rally length</h2>
								<p class="sub">Number of rallies by shots per rally</p>
								<Chart options={lengthChart} height={200} label="Number of rallies by shots per rally" />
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
								<Chart options={depthChart} height={112} label="Where each player's rally balls landed" />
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
		{/if}
	</div>
</div>

<style>
	.top {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		justify-content: space-between;
		gap: 14px;
	}
	.head {
		display: flex;
		align-items: flex-end;
		justify-content: space-between;
		gap: 12px;
		margin-bottom: 20px;
	}
	h1 {
		font-size: 30px;
		font-weight: 500;
		letter-spacing: -0.02em;
		line-height: 1.15;
	}
	.lede {
		margin-top: 4px;
		color: var(--color-ink-3);
		font-size: 15px;
	}
	.title {
		font-size: 24px;
		font-weight: 500;
		letter-spacing: -0.015em;
		line-height: 1.2;
		overflow-wrap: anywhere;
	}

	.layout {
		display: grid;
		grid-template-columns: 300px minmax(0, 1fr);
		gap: 24px;
		align-items: start;
	}
	.browse {
		position: sticky;
		top: 16px;
		display: flex;
		flex-direction: column;
		gap: 12px;
		max-height: calc(100vh - 32px);
		min-width: 0;
	}
	.tools {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	.tools .seg {
		align-self: flex-start;
	}
	.search {
		display: flex;
		align-items: center;
		gap: 8px;
		min-height: 40px;
		padding: 0 12px;
		border-radius: 6px;
		background: var(--color-surface);
		color: var(--color-ink-3);
	}
	.search:focus-within {
		outline: 2px solid var(--color-green-700);
	}
	.search input {
		flex: 1;
		min-width: 0;
		padding: 0;
		border: 0;
		background: none;
		color: var(--color-ink);
		font-size: 14px;
	}
	.search input:focus {
		box-shadow: none;
		outline: none;
	}
	.search input::placeholder {
		color: var(--color-ink-3);
	}
	.items {
		display: flex;
		flex-direction: column;
		gap: 4px;
		overflow-y: auto;
	}
	.item {
		display: flex;
		align-items: center;
		gap: 12px;
		width: 100%;
		padding: 8px;
		border-radius: 8px;
		text-align: left;
		cursor: pointer;
		transition: background-color 0.15s;
	}
	.item:hover {
		background: var(--color-surface);
	}
	.item.on {
		background: var(--color-green-100);
	}
	.item:focus-visible {
		outline-offset: -2px;
	}
	.thumb {
		flex: none;
		width: 88px;
		overflow: hidden;
		border-radius: 5px;
	}
	.thumb video {
		display: block;
		width: 100%;
		aspect-ratio: 16 / 9;
		object-fit: cover;
		background: var(--color-ink);
	}
	.item.dim .thumb :global(svg) {
		filter: saturate(0.2) brightness(0.85);
	}
	.text {
		display: flex;
		flex: 1;
		flex-direction: column;
		min-width: 0;
		gap: 2px;
	}
	.text b {
		overflow: hidden;
		font-size: 14px;
		font-weight: 500;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.text .meta {
		font-size: 12px;
	}
	.progress {
		display: block;
		height: 4px;
		margin-top: 4px;
		border-radius: 2px;
		background: var(--color-surface-2);
	}
	.progress i {
		display: block;
		height: 100%;
		border-radius: 2px;
		background: var(--color-clay);
	}
	.empty {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 12px;
		padding: 8px;
		color: var(--color-ink-2);
		font-size: 14px;
	}

	.detail {
		display: flex;
		flex-direction: column;
		gap: 16px;
		min-width: 0;
	}
	.waiting {
		display: flex;
		flex-direction: column;
		gap: 12px;
		max-width: 640px;
		padding: 16px;
		color: var(--color-ink-2);
		font-size: 14px;
	}
	.waiting video,
	.still {
		width: 100%;
		overflow: hidden;
		border-radius: 6px;
		background: var(--color-ink);
	}
	.still :global(svg) {
		filter: saturate(0.2) brightness(0.85);
	}
	.waiting .progress {
		height: 6px;
		margin: 0;
	}
	.state {
		display: flex;
		justify-content: space-between;
		color: var(--color-ink);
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
		border-color: var(--color-clay);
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
		color: var(--color-clay);
	}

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

	.video {
		overflow: hidden;
	}
	.video :global(.frame) {
		border-radius: 8px 8px 0 0;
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
		background: #e8b9a1;
	}
	.tseg.on {
		top: 3px;
		bottom: 3px;
		background: var(--color-clay);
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

	@media (max-width: 1280px) {
		.split {
			grid-template-columns: minmax(0, 1fr) 320px;
		}
	}
	@media (max-width: 1100px) {
		.layout {
			grid-template-columns: minmax(0, 1fr);
			gap: 16px;
		}
		.browse {
			position: static;
			max-height: none;
		}
		.tools {
			flex-direction: row;
			flex-wrap: wrap;
		}
		.search {
			flex: 1 1 200px;
		}
		.items {
			flex-direction: row;
			overflow-x: auto;
			overflow-y: hidden;
			padding-bottom: 4px;
		}
		.items li {
			flex: none;
			width: 250px;
		}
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
		.meters {
			grid-template-columns: 1fr;
		}
		.tabs button {
			padding: 0 12px;
		}
	}
</style>
