<script>
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import Chart from '$lib/analysis/Chart.svelte';
	import Frame from '$lib/analysis/Frame.svelte';
	import Highcharts from 'highcharts';
	import { token } from '$lib/analysis/highcharts.js';
	import 'highcharts/modules/heatmap';
	import PlayerPicker from '$lib/PlayerPicker.svelte';
	import Icon from '$lib/ui/Icon.svelte';
	import { session } from '$lib/auth.svelte.js';
	import { COURT, SHOT_TYPES, clock, getAnalysis, getDemoPlayers, getMatches, getMatchesFor } from '$lib/mock/matches.js';

	const W = COURT.w;
	const L = COURT.l;
	const NET = L / 2;
	const ALLEY = 1.37;
	const SERVICE = 6.4;
	const EDGE = 1.5;

	const isCoach = $derived(session.profile?.role === 'coach');
	const playerId = $derived(page.url.searchParams.get('player') ?? getDemoPlayers()[0]?.id);

	const matches = $derived(isCoach ? getMatchesFor(playerId) : getMatches());
	const ready = $derived(matches.filter((m) => m.status === 'ready'));
	const picked = $derived(ready.find((m) => m.id === page.url.searchParams.get('id')) ?? ready[0]);
	const data = $derived(picked ? getAnalysis(picked.id) : null);
	const m = $derived(data?.match);

	const has = $derived(data ? {
		momentum: data.momentum !== null,
		h2h: h2h.length > 0,
		mix: mixSides.length > 0,
		length: data.rallies.length > 0,
		bounces: data.bounces !== null,
		depth: depthSides.length > 0,
		movement: moves.length > 0,
		position: data.players.near.heat !== null,
		list: data.rallies.length > 0,
		quality: quality.length > 0
	} : {});

	let current = $state(0);
	$effect(() => {
		data;
		current = 0;
	});

	const minLeft = $derived(Math.max(1, Math.ceil((1 - (m?.progress ?? 0)) * 10)));
	const stepList = $derived([
		['Video uploaded', `${clock(m?.duration ?? 0)} of video`, 'done'],
		['Found the court', 'Lines and net located', 'done'],
		['Tracking the ball', `${Math.round((m?.progress ?? 0) * 100)}% complete`, 'now'],
		['Tracking players', 'Up next', ''],
		['Building your stats', 'Rallies, shots, court position', '']
	]);

	const pct = (v) => `${Math.round(v * 100)}%`;
	const label = { forehand: 'Forehand', backhand: 'Backhand', serve: 'Serve', volley: 'Volley' };
	const ended = { winner: 'Winner', error: 'Forced error', unforced: 'Unforced error', unknown: '—' };

	const rally = $derived(data.rallies[Math.min(current, data.rallies.length - 1)]);
	const span = $derived(Math.max(1, m.duration, ...data.rallies.map((r) => r.start + r.duration)));
	const h2h = $derived([
		['Winners', data.h2h.near.winners, data.h2h.far.winners, ''],
		['Unforced errors', data.h2h.near.unforced, data.h2h.far.unforced, ''],
		['1st serve in', data.h2h.near.firstServe, data.h2h.far.firstServe, '%'],
		['Avg shot speed', data.h2h.near.shotSpeed, data.h2h.far.shotSpeed, ' km/h'],
		['Net points', data.h2h.near.netPoints, data.h2h.far.netPoints, '']
	].filter(([, a, b]) => a !== null || b !== null));
	const moves = $derived.by(() => {
		const rows = [];
		if (data.summary.distance !== null) {
			rows.push(['you', 'You covered', `${data.summary.distance.near} km`]);
			rows.push(['opp', 'Opponent covered', `${data.summary.distance.far} km`]);
		}
		if (data.h2h.near.netPoints !== null) {
			rows.push(['', 'Net points (you)', data.h2h.near.netPoints]);
		}
		return rows;
	});
	const quality = $derived([
		['Ball found', data.quality.ball],
		['You tracked', data.quality.near],
		['Opp tracked', data.quality.far],
		['Hits detected', data.quality.hits]
	].filter(([, v]) => v !== null));
	const scored = $derived(data.players.near.won !== null);
	const hasTracked = $derived(data.rallies.every((r) => r.tracked !== null));

	const c = {
		you: token('--color-you'),
		opp: token('--color-opp'),
		green: token('--color-green-500'),
		greens: ['#dbe5d4', '#86a88f', token('--color-you')],
		clays: ['#f1dccf', '#d59878', token('--color-opp')],
		axis: '#b3a88f'
	};
	const dot = (color) => `<span style="color:${color}">●</span>`;
	const stackLabel = { enabled: true, style: { fontSize: '11px', fontWeight: '500', textOutline: 'none' } };
	const rowLabels = { style: { color: '#46584a', fontSize: '13px' } };

	const momentumChart = $derived({
		chart: { type: 'column' },
		xAxis: {
			categories: data.momentum?.map((b) => `${clock(b.t)}–${clock(b.t + 300)}`),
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
			{ name: 'You', color: c.you, data: data.momentum?.map((b) => b.near) },
			{ name: 'Opponent', color: c.opp, data: data.momentum?.map((b) => -b.far) }
		]
	});

	const lengthChart = $derived({
		chart: { type: 'column' },
		xAxis: {
			categories: data.lengths.map((_, i) => (i === 9 ? '10+' : String(i + 1))),
			title: { text: 'Shots per rally', style: { color: '#69705f', fontSize: '11px' } }
		},
		yAxis: { allowDecimals: false },
		tooltip: {
			headerFormat: '<b style="color:#fff">{point.key} shots</b><br/>',
			pointFormat: '{point.y} rallies'
		},
		series: [{ name: 'Rallies', color: c.green, data: data.lengths }]
	});

	// one horizontal 100% bar per player, split into segments
	function stackChart(sides, segments, valueOf, colorOf, labelOf) {
		return {
			chart: { type: 'bar' },
			xAxis: { categories: sides.map((side) => (side === 'near' ? 'You' : 'Opponent')), lineWidth: 0, labels: rowLabels },
			yAxis: { visible: false, reversedStacks: false, max: 100 },
			plotOptions: { bar: { stacking: 'percent', pointWidth: 22, borderRadius: 4, borderColor: '#ebe3d1', borderWidth: 2 } },
			tooltip: {
				pointFormatter() {
					return `${dot(this.color)} ${this.series.name} ${Math.round(this.percentage)}%`;
				},
				headerFormat: '<b style="color:#fff">{point.key}</b><br/>',
				valueSuffix: '%'
			},
			series: segments.map((s, i) => ({
				name: label[s] ?? s[0].toUpperCase() + s.slice(1),
				data: sides.map((side) => ({ y: Math.round(valueOf(side, s) * 1000) / 10, color: colorOf(side, s, i) })),
				dataLabels: { ...stackLabel, formatter: labelOf }
			}))
		};
	}

	const mixSides = $derived(['near', 'far'].filter((side) => data.players[side].mix));
	const mixChart = $derived(
		stackChart(mixSides, SHOT_TYPES, (side, t) => data.players[side].mix[t], (_, t) => token(`--color-${t}`),
			function () {
				return this.percentage > 9 ? `${Math.round(this.percentage)}%` : '';
			})
	);

	const depthSides = $derived(['near', 'far'].filter((side) => data.depth?.[side]));
	const depthChart = $derived(
		stackChart(depthSides, ['short', 'mid', 'deep'], (side, z) => data.depth[side][z], (side, _, i) => (side === 'near' ? c.greens : c.clays)[i],
			function () {
				return `${this.series.name} ${Math.round(this.percentage)}%`;
			})
	);

	function h2hBar(value, you, opp, direction, unit) {
		if (value === null) {
			return null;
		}
		const bigger = Math.max(you ?? 0, opp ?? 0) || 1;
		return {
			y: (direction * value * 100) / bigger,
			text: value + unit
		};
	}

	const h2hChart = $derived({
		chart: { type: 'bar' },
		xAxis: {
			categories: h2h.map(([name]) => name),
			lineWidth: 0,
			labels: rowLabels
		},
		yAxis: { visible: false, min: -130, max: 130 },
		plotOptions: {
			bar: { grouping: false, pointWidth: 12, borderRadius: 3 },
			series: {
				dataLabels: {
					enabled: true,
					crop: false,
					overflow: 'allow',
					format: '{point.text}',
					style: { ...stackLabel.style, color: '#46584a' }
				}
			}
		},
		tooltip: {
			headerFormat: '<b style="color:#fff">{point.key}</b><br/>',
			pointFormatter() {
				return `${dot(this.color)} ${this.series.name} ${this.text}`;
			}
		},
		series: [
			{
				name: 'You',
				color: c.you,
				data: h2h.map(([, you, opp, unit]) => h2hBar(you, you, opp, -1, unit))
			},
			{
				name: 'Opponent',
				color: c.opp,
				data: h2h.map(([, you, opp, unit]) => h2hBar(opp, you, opp, 1, unit))
			}
		]
	});

	const qualityChart = $derived({
		chart: { type: 'bar' },
		xAxis: {
			categories: quality.map(([name]) => name),
			lineWidth: 0,
			labels: rowLabels
		},
		yAxis: { visible: false, max: 100 },
		plotOptions: {
			bar: {
				pointWidth: 10,
				borderRadius: 3,
				dataLabels: { ...stackLabel, format: '{y}%' }
			}
		},
		tooltip: {
			headerFormat: '<b style="color:#fff">{point.key}</b><br/>',
			pointFormat: '{point.y}% of the video'
		},
		series: [{
			name: 'Tracked',
			color: c.green,
			data: quality.map(([, value]) => Math.round(value * 100))
		}]
	});

	const courtLines = [
		[[0, 0], [W, 0], [W, L], [0, L], [0, 0]],
		[[ALLEY, 0], [ALLEY, L]],
		[[W - ALLEY, 0], [W - ALLEY, L]],
		[[ALLEY, NET - SERVICE], [W - ALLEY, NET - SERVICE]],
		[[ALLEY, NET + SERVICE], [W - ALLEY, NET + SERVICE]],
		[[W / 2, NET - SERVICE], [W / 2, NET + SERVICE]]
	];
	const netLine = [[-0.6, NET], [W + 0.6, NET]];

	const hiddenAxis = {
		title: { text: null },
		labels: { enabled: false },
		lineWidth: 0,
		gridLineWidth: 0,
		tickLength: 0
	};

	function courtChart(outside, inside, series) {
		return {
			chart: {
				type: 'scatter',
				plotBackgroundColor: outside,
				spacing: [0, 0, 0, 0]
			},
			xAxis: {
				...hiddenAxis,
				min: -EDGE,
				max: W + EDGE,
				plotBands: [{ from: 0, to: W, color: inside }]
			},
			yAxis: {
				...hiddenAxis,
				min: -EDGE,
				max: L + EDGE,
				reversed: true,
				startOnTick: false,
				endOnTick: false,
				plotBands: [
					{ from: -EDGE, to: 0, color: outside, zIndex: 1 },
					{ from: L, to: L + EDGE, color: outside, zIndex: 1 }
				]
			},
			plotOptions: {
				line: {
					lineWidth: 1.5,
					marker: { enabled: false },
					enableMouseTracking: false,
					showInLegend: false,
					zIndex: 3
				}
			},
			series: [
				...series,
				...courtLines.map((line) => ({ type: 'line', data: line, color: '#fff' })),
				{ type: 'line', data: netLine, color: token('--color-ink') }
			]
		};
	}

	const bouncesChart = $derived.by(() => {
		const series = SHOT_TYPES.map((type) => ({
			name: label[type],
			color: token(`--color-${type}`),
			data: data.bounces.filter((b) => b.type === type),
			marker: { symbol: 'circle', radius: 4, lineColor: '#fff', lineWidth: 1 }
		}));
		const chart = courtChart(c.green, token('--color-clay'), series);
		chart.legend = {
			enabled: true,
			verticalAlign: 'top',
			itemStyle: { color: '#46584a', fontSize: '13px', fontWeight: '400' }
		};
		chart.tooltip = {
			headerFormat: '',
			pointFormatter() {
				if (this.speed === null) {
					return `${dot(this.color)} ${this.series.name}`;
				}
				return `${dot(this.color)} ${this.series.name} · ${this.speed} km/h est.`;
			}
		};
		return chart;
	});

	function heatSeries(side, top, color) {
		const heat = data.players[side].heat;
		const cellWidth = (W + 2 * EDGE) / heat.cols;
		const cellHeight = (NET + EDGE) / heat.rows;
		return {
			type: 'heatmap',
			colsize: cellWidth,
			rowsize: cellHeight,
			enableMouseTracking: false,
			data: heat.cells.map((cell) => ({
				x: -EDGE + (cell.c + 0.5) * cellWidth,
				y: top + (cell.r + 0.5) * cellHeight,
				color: Highcharts.color(color).setOpacity(Math.min(1, cell.v * 1.7)).get()
			}))
		};
	}

	const positionChart = $derived(courtChart(token('--color-canvas'), token('--color-court'), [
		heatSeries('far', -EDGE, c.opp),
		heatSeries('near', NET, c.you)
	]));

	function pick(e) {
		const url = new URL(page.url);
		url.searchParams.set('id', e.currentTarget.value);
		goto(url.pathname + url.search, { replaceState: true, noScroll: true });
	}

	function pickPlayer(ids) {
		const url = new URL(page.url);
		url.searchParams.set('player', ids[0]);
		goto(url.pathname + url.search, { replaceState: true, noScroll: true });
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
	<title>{m?.title ?? 'Analysis'} · Analysis · TennisPro</title>
</svelte:head>

<div class="page">
	{#if !data}
		<header class="top">
			<div>
				<h1 class="page-title">Analysis</h1>
				<p class="lede">No analyzed matches yet. Upload a match to see its analysis here.</p>
			</div>
		</header>
	{:else if m.status !== 'ready'}
		<header class="top">
			<div>
				<h1 class="page-title">{m.title}</h1>
				<p class="lede">
					Uploaded {new Date(m.date + 'T12:00').toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })}
					· {clock(m.duration)}
				</p>
			</div>
			<span class="tag proc-tag">Analyzing · about {minLeft} min left</span>
		</header>
		<div class="proc-grid">
			<section class="card pad">
				<h3>What's happening</h3>
				<p class="sub">You can leave this page; we'll let you know when it's ready.</p>
				<ol class="proc-steps">
					{#each stepList as [name, detail, state], i}
						<li class={state}>
							<i>{state === 'done' ? '✓' : state === 'now' ? '' : i + 1}</i>
							<div>
								<b>{name}</b>
								<span>{detail}</span>
								{#if state === 'now'}<div class="pbar"><span style="width: {Math.round((m.progress ?? 0) * 100)}%"></span></div>{/if}
							</div>
						</li>
					{/each}
				</ol>
			</section>
			<section class="card video">
				<Frame label="Live preview · ball tracking" />
			</section>
		</div>
	{:else}
	<header class="top">
		<div>
			<h1 class="page-title">{m.title}</h1>
			<p class="lede">
				{new Date(m.date + 'T12:00').toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })}
				· {clock(m.duration)}
			</p>
		</div>
		<div class="actions print-hide">
			<select value={m.id} onchange={pick} aria-label="Match">
				{#each ready as r}<option value={r.id}>{r.title}</option>{/each}
			</select>
			<button type="button" class="btn btn-primary" onclick={() => window.print()}>Generate report</button>
		</div>
	</header>

	{#if isCoach}
		<div class="print-hide">
			<PlayerPicker selected={[playerId]} onchange={pickPlayer} />
		</div>
	{/if}

	<section class="group" aria-labelledby="sec-summary">
		<h2 class="group-title" id="sec-summary">Summary</h2>
		<section class="card score">
			<div>
				<h3>{scored ? 'Rallies won' : 'Rallies'}</h3>
				<div class="nums">
					{#if scored}
						<div><b class="num">{data.h2h.near.won}</b><span><i class="dot you"></i>You</span></div>
						<span class="colon">:</span>
						<div><b class="num">{data.h2h.far.won}</b><span><i class="dot opp"></i>Opponent</span></div>
					{:else}
						<div><b class="num">{data.summary.rallies}</b></div>
					{/if}
				</div>
			</div>
			<dl class="facts">
				{#each [
					['Shots', data.summary.shots, ''],
					['Avg rally', data.summary.avgRally.toFixed(1), 'shots'],
					['Longest rally', data.summary.longestRally, 'shots'],
					['Top serve', data.summary.serveSpeed, 'km/h']
				].filter(([, v]) => v !== null) as [k, v, unit]}
					<div><dt>{k}</dt><dd class="num">{v}<small>{unit}</small></dd></div>
				{/each}
			</dl>
		</section>

		<div class="split">
			{#if has.momentum}
			<section class="card pad">
				<div class="row">
					<h3>Match momentum</h3>
					<div class="key"><span><i class="dot you"></i>You</span><span><i class="dot opp"></i>Opponent</span></div>
				</div>
				<p class="sub">Rallies won in each 5-minute stretch</p>
				<Chart options={momentumChart} height={260} label="Rallies won by you and your opponent in each 5-minute stretch" />
			</section>
			{/if}

			<div class="stack-col">
				<section class="card pad">
					<h3>What stood out</h3>
					<ul class="notes">
						{#each data.standOut.lines as n}<li>{n}</li>{/each}
					</ul>
					<p class="sub">{data.standOut.note}</p>
				</section>
				{#if has.h2h}
				<section class="card pad">
					<div class="row">
						<h3>Head to head</h3>
						<div class="key"><span><i class="dot you"></i>You</span><span><i class="dot opp"></i>Opp</span></div>
					</div>
					<Chart options={h2hChart} height={h2h.length * 44 + 20} label="Your stats next to your opponent's" />
				</section>
				{/if}
			</div>
		</div>
	</section>

	{#if has.mix || has.length || has.bounces}
	<section class="group" aria-labelledby="sec-shots">
		<h2 class="group-title" id="sec-shots">Shots</h2>
		<div class="split">
			<div class="stack-col">
				{#if has.mix}
				<section class="card pad">
					<h3>Shot mix</h3>
					<p class="sub">Share of each player's shots by type</p>
					<div class="legend">
						{#each SHOT_TYPES as t}<span><i class="sw" style="background: var(--color-{t})"></i>{label[t]}</span>{/each}
					</div>
					<Chart options={mixChart} height={mixSides.length * 56} label="Share of each player's shots by type" />
				</section>
				{/if}

				{#if has.length}
				<section class="card pad">
					<h3>Rally length</h3>
					<p class="sub">Number of rallies by shots per rally</p>
					<Chart options={lengthChart} height={200} label="Number of rallies by shots per rally" />
				</section>
				{/if}
			</div>

			{#if has.bounces}
			<section class="card pad">
				<h3>Ball bounces</h3>
				<p class="sub">Tap a shot type to hide it</p>
				<div class="courtbox">
					<Chart options={bouncesChart} height={610} label="Where the ball bounced, by shot type" />
				</div>
			</section>
			{/if}
		</div>
	</section>
	{/if}

	{#if has.depth || has.movement || has.position}
	<section class="group" aria-labelledby="sec-court">
		<h2 class="group-title" id="sec-court">Court</h2>
		<div class="split">
			<div class="stack-col">
				{#if has.depth}
				<section class="card pad">
					<h3>Shot depth</h3>
					<p class="sub">Where each player's rally balls landed</p>
					<Chart options={depthChart} height={depthSides.length * 56} label="Where each player's rally balls landed" />
				</section>
				{/if}

				{#if has.movement}
				<section class="card pad">
					<h3>Movement</h3>
					<dl class="rows">
						{#each moves as [side, k, v]}
							<div><dt>{#if side}<i class="dot {side}"></i>{/if}{k}</dt><dd class="num">{v}</dd></div>
						{/each}
					</dl>
				</section>
				{/if}
			</div>

			{#if has.position}
			<section class="card pad">
				<h3>Court position</h3>
				<p class="sub">Where each player spent the match</p>
				<div class="courtbox">
					<Chart options={positionChart} height={575} label="Where each player stood during the match" />
				</div>
				<div class="key centered"><span><i class="dot opp"></i>Opponent (far side)</span><span><i class="dot you"></i>You (near side)</span></div>
			</section>
			{/if}
		</div>
	</section>
	{/if}

	{#if has.list || has.quality}
	<section class="group" aria-labelledby="sec-rallies">
		<h2 class="group-title" id="sec-rallies">Rallies</h2>
		<div class="split wide-main">
			<div class="stack-col">
				{#if rally}
				<section class="card video print-hide">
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
							<span>{rally.shots} {rally.shots === 1 ? 'shot' : 'shots'}
								{#if rally.wonBy}
									· {ended[rally.ended]} ·
									<span class="who-won"><i class="dot {rally.wonBy === 'near' ? 'you' : 'opp'}"></i>{rally.wonBy === 'near' ? 'You won' : 'Opponent won'}</span>
								{/if}
							</span>
						</div>
						<button class="btn btn-quiet step" type="button" onclick={() => go(1)} disabled={current === data.rallies.length - 1} aria-label="Next rally"><Icon name="arrow" size={18} /></button>
					</div>
				</section>
				{/if}

				{#if has.quality}
				<section class="card pad">
					<h3>Tracking quality</h3>
					<p class="sub">How much of the video the models could read</p>
					<Chart options={qualityChart} height={quality.length * 36 + 10} label="How much of the video the models could read" />
				</section>
				{/if}
			</div>

			{#if has.list}
			<section class="card rallies">
				<div class="row pad-x">
					<h3>Rallies</h3>
					<span class="meta num">{data.rallies.length} total</span>
				</div>
				<div class="table-wrap" bind:this={list}>
					<table>
						<thead>
							<tr><th>#</th><th>Time</th><th>Shots</th>{#if scored}<th>Won by</th>{/if}{#if hasTracked}<th>Tracked</th>{/if}</tr>
						</thead>
						<tbody>
							{#each data.rallies as r, i}
								<tr class:on={i === current} tabindex="0" aria-selected={i === current} onclick={() => (current = i)}
									onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), (current = i))}>
									<td class="muted">{r.n}</td>
									<td>{clock(r.start)}</td>
									<td>{r.shots}</td>
									{#if scored}
										<td><span class="who-won"><i class="dot {r.wonBy === 'near' ? 'you' : 'opp'}"></i>{r.wonBy === 'near' ? 'You' : 'Opponent'}</span></td>
									{/if}
									{#if hasTracked}<td>{pct(r.tracked)}</td>{/if}
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			</section>
			{/if}
		</div>
	</section>
	{/if}
	{/if}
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
	.group {
		display: flex;
		flex-direction: column;
		gap: 16px;
		margin-top: 12px;
	}
	.group-title {
		color: var(--ink);
		font-size: 20px;
		font-weight: 500;
	}
	h3 {
		font-size: 16px;
		font-weight: 500;
	}
	.meta,
	.sub {
		color: var(--color-ink-3);
		font-size: 13px;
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
		border-radius: 6px;
		background-color: var(--color-surface);
		color: var(--color-ink);
		font-size: 14px;
	}
	select:focus {
		box-shadow: none;
		outline: 2px solid var(--color-green-700);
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
		gap: 20px clamp(40px, 4.4vw, 72px);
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
		font-size: clamp(54px, 5vw, 84px);
		font-weight: 400;
		letter-spacing: -0.04em;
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
		font-weight: 400;
	}
	.facts {
		display: flex;
		flex-wrap: wrap;
		gap: 16px clamp(40px, 4.4vw, 72px);
	}
	.facts dt {
		color: var(--color-ink-3);
		font-size: 10.5px;
		font-weight: 500;
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}
	.facts dd {
		margin-top: 2px;
		font-size: 26px;
		font-weight: 400;
		letter-spacing: -0.03em;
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
	.notes + .sub {
		margin-top: 12px;
	}

	.legend {
		display: flex;
		flex-wrap: wrap;
		gap: 4px 14px;
		margin: 12px 0 4px;
		color: var(--color-ink-2);
		font-size: 13px;
	}
	.sw {
		display: inline-block;
		width: 10px;
		height: 10px;
		margin-right: 6px;
		border-radius: 3px;
	}
	.courtbox {
		max-width: 300px;
		margin: 0 auto;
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
		background: var(--color-green-300);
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

	.proc-tag {
		background: #f3ead3;
		color: #7a5d12;
	}
	.proc-grid {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 16px;
		align-items: start;
		margin-top: 8px;
	}
	.proc-steps {
		margin-top: 16px;
		list-style: none;
	}
	.proc-steps li {
		display: grid;
		grid-template-columns: 28px 1fr;
		gap: 12px;
		padding: 12px 0;
		border-bottom: 1px solid var(--color-line);
	}
	.proc-steps li:last-child {
		border-bottom: 0;
	}
	.proc-steps i {
		display: grid;
		place-items: center;
		width: 26px;
		height: 26px;
		border-radius: 50%;
		box-shadow: inset 0 0 0 1px var(--color-line);
		color: var(--color-ink-2);
		font-size: 12px;
		font-style: normal;
		font-weight: 600;
	}
	.proc-steps .done i {
		background: var(--sage);
		box-shadow: none;
		color: var(--white);
	}
	.proc-steps .now i {
		box-shadow: inset 0 0 0 3px var(--ink);
	}
	.proc-steps b {
		display: block;
		font-size: 14px;
	}
	.proc-steps span {
		color: var(--color-ink-2);
		font-size: 12px;
	}
	.proc-steps li:not(.done):not(.now) b {
		color: var(--color-ink-2);
		font-weight: 500;
	}
	.pbar {
		height: 6px;
		margin-top: 8px;
		overflow: hidden;
		border-radius: var(--radius);
		background: var(--color-surface-2);
	}
	.pbar span {
		display: block;
		height: 100%;
		background: var(--sage);
	}

	@media print {
		.page {
			display: block;
			-webkit-print-color-adjust: exact;
			print-color-adjust: exact;
		}
		.actions,
		.step {
			display: none !important;
		}
		.split,
		.split.wide-main {
			display: block;
		}
		.group > *,
		.stack-col > *,
		.split > * {
			margin-bottom: 14px;
		}
		.group-title {
			break-after: avoid;
		}
		.card {
			break-inside: avoid;
		}
		.table-wrap {
			max-height: none;
			overflow: visible;
		}
	}

	@media screen and (max-width: 1000px) {
		.proc-grid,
		.split,
		.split.wide-main {
			grid-template-columns: 1fr;
		}
		.table-wrap {
			max-height: 400px;
		}
	}
	@media screen and (max-width: 640px) {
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
	}
</style>
