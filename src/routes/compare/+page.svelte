<script>
	import { session } from '$lib/auth.svelte.js';
	import { demo } from '$lib/analysis/demo.svelte.js';
	import { getDemoPlayers, getPlayerStats } from '$lib/mock/matches.js';
	import PlayerPicker from '$lib/PlayerPicker.svelte';

	const COLORS = ['var(--sage)', 'var(--court)', '#b8952a', '#c2571f'];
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
	const span = $derived(Math.max(2, ...picked.map((p) => (p.stats?.trend ?? []).length)) - 1);
	const lede = $derived.by(() => {
		if (picked.length < 2) {
			return 'Pick two or more players to compare.';
		}
		if (shared.length === 0) {
			return 'Comparisons appear once your players have analyzed matches.';
		}
		return 'Stats every picked player has, side by side';
	});

	// y position of a trend value in the chart
	function y(value) {
		return 180 - ((value - 40) / 30) * 160;
	}

	// x position of a match in the chart
	function x(i) {
		return 20 + (i / span) * 340;
	}

	// the widest bar for a stat is the bigger of its usual maximum and the best player
	function barMax(metric) {
		return Math.max(metric.max, ...picked.map((p) => p.stats[metric.key]));
	}

	// keep the names of real players so the bars can be labelled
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
					{#each shared as metric (metric.key)}
						<div class="cmp-row">
							<span>{metric.label}</span>
							<div class="cmp-bars">
								{#each picked as player (player.id)}
									<div class="cmp-bar">
										<i style="width: {(player.stats[metric.key] / barMax(metric)) * 100}%; background: {player.color}"></i>
										<b>{player.stats[metric.key]}{metric.unit}</b>
									</div>
								{/each}
							</div>
						</div>
					{/each}
				</section>
				{#if showTrend}
				<section class="card">
					<h2>Rallies won over time</h2>
					<p class="sub">Each dot is one match; dashed line is 50%</p>
					<svg viewBox="0 0 380 200" class="chart" role="img" aria-label="Rallies won per match for each selected player">
						<line x1="0" y1={y(50)} x2="380" y2={y(50)} stroke="var(--line)" stroke-dasharray="4 4" />
						{#each picked as player (player.id)}
							<polyline points={player.stats.trend.map((v, i) => `${x(i)},${y(v)}`).join(' ')} fill="none" stroke={player.color} stroke-width="2.5" stroke-linejoin="round" />
							{#each player.stats.trend as v, i (i)}
								<circle cx={x(i)} cy={y(v)} r="3.5" fill={player.color} />
							{/each}
						{/each}
					</svg>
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
	.cmp-row {
		display: grid;
		grid-template-columns: 170px 1fr;
		gap: 16px;
		align-items: center;
		padding: 12px 0;
		border-bottom: 1px solid var(--line);
	}
	.cmp-row:last-child {
		border-bottom: 0;
	}
	.cmp-row > span {
		font-size: 13px;
		color: var(--muted);
	}
	.cmp-bars {
		display: flex;
		flex-direction: column;
		gap: 5px;
	}
	.cmp-bar {
		display: grid;
		grid-template-columns: 1fr 64px;
		align-items: center;
		gap: 10px;
		font-size: 13px;
	}
	.cmp-bar i {
		display: block;
		height: 8px;
		border-radius: var(--radius);
	}
	.cmp-bar b {
		font-weight: 400;
		text-align: right;
	}
	.chart {
		display: block;
		width: 100%;
		height: 220px;
		margin-top: 12px;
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
