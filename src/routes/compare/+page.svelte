<script>
	import { session } from '$lib/auth.svelte.js';
	import { getPlayer } from '$lib/mock/matches.js';
	import PlayerPicker from '$lib/PlayerPicker.svelte';

	const stats = {
		maya: [54, 63, 10, 23, 3.7],
		jordan: [61, 58, 14, 17, 4.2],
		sam: [47, 66, 7, 26, 3.1],
		ava: [58, 61, 12, 20, 3.9]
	};
	const metrics = [
		{ label: 'Rallies won', unit: '%', max: 100 },
		{ label: '1st serve in', unit: '%', max: 100 },
		{ label: 'Winners per match', unit: '', max: 16 },
		{ label: 'Unforced errors per match', unit: '', max: 30 },
		{ label: 'Avg rally length', unit: ' shots', max: 5 }
	];

	const isCoach = $derived(session.profile?.role === 'coach');
	let selected = $state(['maya', 'jordan', 'sam']);
	const picked = $derived(selected.map((id) => getPlayer(id)).filter(Boolean));
	const span = $derived(Math.max(...picked.map((player) => player.trend.length), 2) - 1);

	// y position of a trend value in the chart
	function y(value) {
		return 180 - ((value - 40) / 30) * 160;
	}

	// x position of a match in the chart
	function x(i) {
		return 20 + (i / span) * 340;
	}

	// update the chosen players
	function change(ids) {
		selected = ids;
	}
</script>

<svelte:head><title>Compare players · TennisPro</title></svelte:head>

<main class="px-(--page) py-8">
	{#if !isCoach}
		<h1 class="page-title">Compare players</h1>
		<p class="lede">This page is for coaches.</p>
	{:else}
		<div class="flex flex-wrap items-end justify-between gap-4">
			<div>
				<h1 class="page-title">Compare players</h1>
				<p class="lede">{picked.length < 2 ? 'You need at least two players to compare.' : 'Pick two or more players to see them side by side'}</p>
			</div>
			{#if picked.length >= 2}
				<div class="flex items-center gap-2.5">
					<button type="button" class="btn btn-outline">By player ▾</button>
					<button type="button" class="btn btn-primary">Export report</button>
				</div>
			{/if}
		</div>

		<div class="mt-4">
			<PlayerPicker multiple {selected} onchange={change} />
		</div>

		{#if picked.length >= 2}
			<div class="grid gap-5 mt-5 lg:grid-cols-2">
				<section class="card">
					<h2>Season stats</h2>
					<p class="sub">Average across each player's analyzed matches</p>
					{#each metrics as metric, m (metric.label)}
						<div class="cmp-row">
							<span>{metric.label}</span>
							<div class="cmp-bars">
								{#each picked as player (player.id)}
									<div class="cmp-bar">
										<i style="width: {(stats[player.id][m] / metric.max) * 100}%; background: {player.color}"></i>
										<b>{stats[player.id][m]}{metric.unit}</b>
									</div>
								{/each}
							</div>
						</div>
					{/each}
				</section>
				<section class="card">
					<h2>Rallies won over time</h2>
					<p class="sub">Each dot is one match; dashed line is 50%</p>
					<svg viewBox="0 0 380 200" class="chart" role="img" aria-label="Rallies won per match for each selected player">
						<line x1="0" y1={y(50)} x2="380" y2={y(50)} stroke="var(--line)" stroke-dasharray="4 4" />
						{#each picked as player (player.id)}
							<polyline points={player.trend.map((v, i) => `${x(i)},${y(v)}`).join(' ')} fill="none" stroke={player.color} stroke-width="2.5" stroke-linejoin="round" />
							{#each player.trend as v, i (i)}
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
			</div>
		{/if}
	{/if}
</main>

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
