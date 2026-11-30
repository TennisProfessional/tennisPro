<script>
	import { session } from '$lib/auth.svelte.js';
	import { demo } from '$lib/analysis/demo.svelte.js';
	import { getDemoPlayers, getPlayerStats } from '$lib/mock/matches.js';
	import PlayerPicker from '$lib/PlayerPicker.svelte';
	import Chart from '$lib/analysis/Chart.svelte';
	import { token } from '$lib/analysis/highcharts.js';

	const COLORS = [token('--color-you'), token('--color-opp'), token('--color-serve'), token('--color-backhand')];
	const metrics = [
		{ key: 'won', label: 'Rallies won', unit: '%', max: 100 },
		{ key: 'firstServe', label: '1st serve in', unit: '%', max: 100 },
		{ key: 'winners', label: 'Winners per match', unit: '', max: 16 },
		{ key: 'unforced', label: 'Unforced errors per match', unit: '', max: 30 },
		{ key: 'avgRally', label: 'Avg rally length', unit: ' shots', max: 5 }
	];

	const isCoach = $derived(session.profile?.role === 'coach');
	const demoPlayers = $derived(getDemoPlayers());
	let selected = $state([]);
	let names = $state({});

	$effect(() => {
		selected = demo.on ? demoPlayers.map((p) => p.id) : [];
	});

	const picked = $derived(
		selected.map((id, i) => ({
			id,
			name: names[id] ?? demoPlayers.find((p) => p.id === id)?.name ?? 'Player',
			color: COLORS[i % COLORS.length],
			stats: getPlayerStats(id)
		}))
	);
	const shared = $derived(metrics.filter((m) => picked.every((p) => p.stats && p.stats[m.key] !== null)));
	const showTrend = $derived(picked.every((p) => p.stats && p.stats.trend && p.stats.trend.length >= 2));
	const lede = $derived.by(() => {
		if (picked.length < 2) {
			return 'Pick two or more players to compare.';
		}
		if (shared.length === 0) {
			return 'Comparisons appear once your players have analyzed matches.';
		}
		return 'Stats every picked player has, side by side';
	});

	function barMax(metric) {
		return Math.max(metric.max, ...picked.map((p) => p.stats[metric.key]));
	}

	const statsChart = $derived({
		chart: { type: 'bar' },
		xAxis: {
			categories: shared.map((metric) => metric.label),
			lineWidth: 0,
			labels: { style: { color: '#46584a', fontSize: '13px' } }
		},
		yAxis: { visible: false, max: 115 },
		plotOptions: {
			bar: { pointWidth: 8, borderRadius: 3, groupPadding: 0.18 },
			series: {
				dataLabels: {
					enabled: true,
					format: '{point.text}',
					style: { fontSize: '12px', fontWeight: '400', textOutline: 'none' }
				}
			}
		},
		tooltip: {
			headerFormat: '<b style="color:#fff">{point.key}</b><br/>',
			pointFormat: '{series.name} {point.text}'
		},
		series: picked.map((player) => ({
			name: player.name,
			color: player.color,
			data: shared.map((metric) => ({
				y: (player.stats[metric.key] / barMax(metric)) * 100,
				text: player.stats[metric.key] + metric.unit
			}))
		}))
	});

	const trendChart = $derived({
		chart: { type: 'line' },
		xAxis: {
			allowDecimals: false,
			labels: { format: 'Match {value}' }
		},
		yAxis: {
			labels: { format: '{value}%' },
			plotLines: [{ value: 50, color: '#b3a88f', width: 1, dashStyle: 'Dash', zIndex: 3 }]
		},
		plotOptions: {
			line: {
				pointStart: 1,
				lineWidth: 2.5,
				marker: { symbol: 'circle', radius: 4 }
			}
		},
		tooltip: {
			headerFormat: '<b style="color:#fff">Match {point.x}</b><br/>',
			pointFormat: '{series.name} {point.y}%'
		},
		series: picked.map((player) => ({
			name: player.name,
			color: player.color,
			data: player.stats?.trend ?? []
		}))
	});

	function change(ids, players = []) {
		selected = ids;
		for (const player of players) {
			names[player.id] = player.name;
		}
	}
</script>

<svelte:head><title>Compare players · TennisPro</title></svelte:head>

<div>
	{#if !isCoach}
		<h1 class="page-title">Compare players</h1>
		<p class="lede">This page is for coaches.</p>
	{:else}
		<div class="flex flex-wrap items-end justify-between gap-4">
			<div>
				<h1 class="page-title">Compare players</h1>
				<p class="lede">{lede}</p>
			</div>
			{#if demo.on && shared.length > 0}
				<div class="flex items-center gap-2.5">
					<button type="button" class="btn btn-outline">By player ▾</button>
					<button type="button" class="btn btn-primary">Export report</button>
				</div>
			{/if}
		</div>

		<div class="mt-4">
			<PlayerPicker multiple {selected} list={demo.on ? demoPlayers : null} onchange={change} />
		</div>

		{#if picked.length >= 2 && shared.length > 0}
			<div class="grid gap-5 mt-5 lg:grid-cols-2">
				<section class="card">
					<h2>Season stats</h2>
					<p class="sub">Average across each player's analyzed matches</p>
					<Chart options={statsChart} height={shared.length * (picked.length * 14 + 30)} label="Season stats for each picked player" />
					<div class="legend">
						{#each picked as player (player.id)}
							<span><i class="dot" style="background: {player.color}"></i>{player.name}</span>
						{/each}
					</div>
				</section>
				{#if showTrend}
				<section class="card">
					<h2>Rallies won over time</h2>
					<p class="sub">Each dot is one match; dashed line is 50%</p>
					<Chart options={trendChart} height={220} label="Rallies won per match for each picked player" />
					<div class="legend">
						{#each picked as player (player.id)}
							<span><i class="dot" style="background: {player.color}"></i>{player.name}</span>
						{/each}
					</div>
				</section>
				{/if}
			</div>
		{/if}
	{/if}
</div>

<style>
	h2 {
		font-size: 16px;
		font-weight: 600;
		letter-spacing: -0.015em;
		color: var(--ink);
	}
	.sub {
		font-size: 12px;
		color: var(--muted);
	}
	.btn:focus-visible {
		outline: 2px solid var(--court);
		outline-offset: 2px;
	}
	.legend {
		display: flex;
		flex-wrap: wrap;
		gap: 6px 12px;
		margin-top: 8px;
		font-size: 12px;
		color: var(--muted);
	}
	.dot {
		display: inline-block;
		width: 8px;
		height: 8px;
		margin-right: 5px;
		border-radius: 50%;
	}
</style>
