<script>
	import { resolve } from '$app/paths';
	import Frame from '$lib/analysis/Frame.svelte';
	import { analysisFor, clock, matches } from '$lib/mock/matches.js';

	const filters = ['All', 'Ready', 'Processing'];
	let filter = $state('All');
	let query = $state('');

	const shown = $derived(
		matches.filter(
			(m) =>
				(filter === 'All' ||
					(filter === 'Ready' ? m.status === 'ready' : m.status !== 'ready')) &&
				m.title.toLowerCase().includes(query.trim().toLowerCase())
		)
	);

	const stats = Object.fromEntries(
		matches.filter((m) => m.status === 'ready').map((m) => [m.id, analysisFor(m.id).summary])
	);

	const fmtDate = (d) =>
		new Date(d + 'T12:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
</script>

<svelte:head>
	<title>Library · TennisPro</title>
</svelte:head>

<div class="page">
	<div class="top">
		<div>
			<p class="eyebrow">Library</p>
			<h1>Your matches</h1>
		</div>
		<label class="upload">
			<input type="file" accept=".mp4,video/mp4" />
			Upload match
		</label>
	</div>

	<div class="bar">
		<div class="chips" role="tablist">
			{#each filters as f}
				<button role="tab" aria-selected={filter === f} class:on={filter === f} onclick={() => (filter = f)}>
					{f}
				</button>
			{/each}
		</div>
		<input class="search" type="search" placeholder="Search matches" bind:value={query} />
		<span class="sample">Sample data</span>
	</div>

	<div class="grid">
		{#each shown as m (m.id)}
			{@const ready = m.status === 'ready'}
			<a class="card item" class:dim={!ready} href={ready ? resolve('/analysis') + `?id=${m.id}` : undefined}>
				<div class="thumb">
					<Frame overlay={ready} />
					<span class="dur">{clock(m.duration)}</span>
					{#if !ready}
						<span class="status">{m.status === 'queued' ? 'Queued' : `Processing · ${Math.round(m.progress * 100)}%`}</span>
					{/if}
				</div>
				<div class="body">
					<h2>{m.title}</h2>
					<p class="meta">{fmtDate(m.date)} · {m.surface}</p>
					{#if ready}
						<dl>
							<div><dt>Rallies</dt><dd>{stats[m.id].rallies}</dd></div>
							<div><dt>Shots</dt><dd>{stats[m.id].shots}</dd></div>
							<div><dt>Longest</dt><dd>{stats[m.id].longestRally}</dd></div>
						</dl>
					{:else}
						<div class="progress"><span style="width: {(m.progress ?? 0) * 100}%"></span></div>
					{/if}
				</div>
			</a>
		{:else}
			<p class="empty">No matches found.</p>
		{/each}
	</div>
</div>

<style>
	.page {
		display: flex;
		flex-direction: column;
		gap: 20px;
		padding-block: 16px 40px;
		color: var(--color-chalk);
	}
	.top {
		display: flex;
		align-items: flex-end;
		justify-content: space-between;
		gap: 16px;
	}
	h1 {
		margin-top: 4px;
		font-family: var(--font-display);
		font-size: 36px;
		line-height: 1.1;
	}
	.upload {
		padding: 10px 18px;
		border-radius: 999px;
		background: var(--color-clay);
		color: #fbf6ec;
		font-size: 12px;
		font-weight: 600;
		letter-spacing: 1.6px;
		text-transform: uppercase;
		white-space: nowrap;
		cursor: pointer;
	}
	.upload:hover {
		background: var(--color-clay-dark);
	}
	.upload:focus-within {
		outline: 2px solid var(--color-chalk);
		outline-offset: 3px;
	}
	.upload input {
		position: absolute;
		width: 1px;
		height: 1px;
		clip-path: inset(50%);
	}
	.bar {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 10px;
	}
	.chips {
		display: flex;
		gap: 4px;
		padding: 3px;
		border: 1px solid rgb(240 235 221 / 0.09);
		border-radius: 999px;
		background: var(--color-court-900);
	}
	.chips button {
		padding: 6px 14px;
		border-radius: 999px;
		color: var(--color-chalk-2);
		font-size: 13px;
		cursor: pointer;
	}
	.chips button.on {
		background: var(--color-court-700);
		color: var(--color-chalk);
	}
	.search {
		flex: 1 1 200px;
		max-width: 280px;
		padding: 7px 14px;
		border: 1px solid rgb(240 235 221 / 0.12);
		border-radius: 999px;
		background: var(--color-court-900);
		color: var(--color-chalk);
		font-size: 13px;
	}
	.search::placeholder {
		color: var(--color-chalk-3);
	}
	.search:focus {
		border-color: var(--color-clay);
		box-shadow: none;
	}
	.sample {
		margin-left: auto;
		padding: 3px 9px;
		border: 1px dashed rgb(240 235 221 / 0.5);
		border-radius: 999px;
		color: var(--color-chalk);
		font-size: 11px;
		letter-spacing: 1px;
		text-transform: uppercase;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
		gap: 16px;
	}
	.item {
		display: block;
		overflow: hidden;
		transition: border-color 0.15s, transform 0.15s;
	}
	a.item[href]:hover {
		border-color: rgb(196 86 44 / 0.4);
		transform: translateY(-2px);
	}
	.item.dim .thumb :global(svg) {
		filter: saturate(0.25) brightness(0.8);
	}
	.thumb {
		position: relative;
	}
	.dur,
	.status {
		position: absolute;
		bottom: 8px;
		padding: 2px 7px;
		border-radius: 6px;
		background: rgb(0 0 0 / 0.6);
		color: #f6f1e7;
		font-size: 11px;
		font-variant-numeric: tabular-nums;
	}
	.dur {
		right: 8px;
	}
	.status {
		left: 8px;
	}
	.body {
		padding: 12px 14px 14px;
	}
	h2 {
		font-size: 15px;
		font-weight: 600;
	}
	.meta {
		margin-top: 2px;
		color: var(--color-chalk-3);
		font-size: 12px;
	}
	dl {
		display: flex;
		gap: 18px;
		margin-top: 12px;
	}
	dt {
		color: var(--color-chalk-3);
		font-size: 10px;
		letter-spacing: 1.2px;
		text-transform: uppercase;
	}
	dd {
		font-size: 17px;
		font-variant-numeric: tabular-nums;
	}
	.progress {
		height: 4px;
		margin-top: 16px;
		border-radius: 4px;
		background: var(--color-court-700);
	}
	.progress span {
		display: block;
		height: 100%;
		border-radius: 4px;
		background: var(--color-clay);
	}
	.empty {
		color: var(--color-chalk-3);
	}
	@media (max-width: 560px) {
		.top {
			align-items: flex-start;
			flex-direction: column;
		}
		.sample {
			margin-left: 0;
		}
	}
</style>
