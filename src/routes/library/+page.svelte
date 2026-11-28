<script>
	import { resolve } from '$app/paths';
	import Icon from '$lib/ui/Icon.svelte';
	import Frame from '$lib/analysis/Frame.svelte';
	import { analysisFor, clock, matches } from '$lib/mock/matches.js';
	import { videoLibrary } from '$lib/stores/videos.svelte.js';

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

	let picked = $state(null);
	const video = $derived(videoLibrary.videos.find((v) => v.id === picked));

	const fmtDate = (d) =>
		new Date(d + 'T12:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
</script>

<svelte:head>
	<title>Library · TennisPro</title>
</svelte:head>

<div class="head">
	<div>
		<h1>Library</h1>
		<p class="lede">{matches.length} matches · {matches.filter((m) => m.status === 'ready').length} ready to review</p>
	</div>
	<span class="sample">Sample data</span>
</div>

{#if videoLibrary.videos.length}
	<section class="uploads" class:open={video} aria-labelledby="uploads-h">
		<div>
			<h2 id="uploads-h" class="section">Your uploads</h2>
			<div class="grid">
				{#each videoLibrary.videos as v (v.id)}
					<button type="button" class="card item" class:on={picked === v.id} aria-pressed={picked === v.id} onclick={() => (picked = v.id)}>
						<div class="thumb"><video src={v.url} muted preload="metadata"></video></div>
						<div class="body">
							<h3>{v.name}</h3>
							<p class="meta">Not analyzed yet</p>
						</div>
					</button>
				{/each}
			</div>
		</div>
		{#if video}
			<aside class="card detail" aria-label="Video details">
				<div class="detail-head">
					<h3>{video.name}</h3>
					<button type="button" class="close" onclick={() => (picked = null)} aria-label="Close details"><Icon name="close" size={18} /></button>
				</div>
				<video src={video.url} controls><track kind="captions" /></video>
				<p class="meta">Uploaded {video.uploadedAt.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</p>
			</aside>
		{/if}
	</section>
	<h2 class="section">Sample matches</h2>
{/if}

<div class="bar">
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

<div class="grid">
	{#each shown as m (m.id)}
		{@const ready = m.status === 'ready'}
		<a class="card item" class:dim={!ready} href={ready ? resolve('/analysis') + `?id=${m.id}` : undefined}>
			<div class="thumb">
				<Frame overlay={ready} />
				<span class="dur num">{clock(m.duration)}</span>
			</div>
			<div class="body">
				<h2>{m.title}</h2>
				<p class="meta">{fmtDate(m.date)} · {m.surface}</p>
				{#if ready}
					<dl>
						<div><dt>Rallies</dt><dd class="num">{stats[m.id].rallies}</dd></div>
						<div><dt>Shots</dt><dd class="num">{stats[m.id].shots}</dd></div>
						<div><dt>Longest</dt><dd class="num">{stats[m.id].longestRally}</dd></div>
					</dl>
				{:else}
					<div class="state">
						<span>{m.status === 'queued' ? 'Waiting to start' : 'Analyzing'}</span>
						<span class="num">{m.status === 'queued' ? '' : `${Math.round(m.progress * 100)}%`}</span>
					</div>
					<div class="progress"><span style="width: {(m.progress ?? 0) * 100}%"></span></div>
				{/if}
			</div>
		</a>
	{:else}
		<div class="empty">
			<p>{query ? `Nothing matches “${query}”.` : 'Nothing here yet.'}</p>
			<button class="btn btn-quiet" type="button" onclick={() => { query = ''; filter = 'All'; }}>Show all matches</button>
		</div>
	{/each}
</div>

<style>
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
	.section {
		margin-bottom: 12px;
		font-size: 16px;
		font-weight: 500;
	}
	.uploads {
		display: grid;
		gap: 16px;
		align-items: start;
		margin-bottom: 28px;
	}
	.uploads.open {
		grid-template-columns: minmax(0, 1fr) 340px;
	}
	button.item {
		width: 100%;
		text-align: left;
		cursor: pointer;
	}
	button.item:hover {
		background: var(--color-surface-2);
	}
	button.item.on {
		box-shadow: inset 0 0 0 2px var(--color-green-700);
	}
	.thumb video {
		display: block;
		width: 100%;
		aspect-ratio: 16 / 9;
		object-fit: cover;
		border-radius: 10px;
		background: var(--color-ink);
	}
	h3 {
		font-size: 15px;
		font-weight: 500;
		overflow-wrap: anywhere;
	}
	.detail {
		padding: 16px;
	}
	.detail-head {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 8px;
		margin-bottom: 12px;
	}
	.detail video {
		width: 100%;
		border-radius: 10px;
		background: var(--color-ink);
	}
	.close {
		display: grid;
		place-items: center;
		flex: none;
		width: 32px;
		height: 32px;
		border-radius: 8px;
		color: var(--color-ink-3);
		cursor: pointer;
	}
	.close:hover {
		background: var(--color-surface-2);
		color: var(--color-ink);
	}
	@media (max-width: 900px) {
		.uploads.open {
			grid-template-columns: 1fr;
		}
	}
	.bar {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 10px;
		margin-bottom: 18px;
	}
	.search {
		display: flex;
		flex: 1 1 220px;
		align-items: center;
		gap: 8px;
		max-width: 320px;
		min-height: 40px;
		padding: 0 12px;
		border-radius: 10px;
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
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
		gap: 16px;
	}
	.item {
		display: block;
		overflow: hidden;
		transition: background-color 0.15s;
	}
	a.item[href]:hover {
		background: var(--color-surface-2);
	}
	.item.dim .thumb :global(svg) {
		filter: saturate(0.2) brightness(0.85);
	}
	.thumb {
		position: relative;
		padding: 8px 8px 0;
	}
	.thumb :global(.frame) {
		border-radius: 10px;
	}
	.dur {
		position: absolute;
		right: 16px;
		bottom: 8px;
		padding: 2px 7px;
		border-radius: 6px;
		background: rgb(0 0 0 / 0.6);
		color: #fff;
		font-size: 12px;
	}
	.body {
		padding: 12px 16px 16px;
	}
	h2 {
		font-size: 15px;
		font-weight: 500;
	}
	.meta {
		margin-top: 2px;
		color: var(--color-ink-3);
		font-size: 13px;
	}
	dl {
		display: flex;
		gap: 22px;
		margin-top: 14px;
	}
	dt {
		color: var(--color-ink-3);
		font-size: 12px;
	}
	dd {
		font-size: 18px;
	}
	.state {
		display: flex;
		justify-content: space-between;
		margin-top: 14px;
		color: var(--color-ink-2);
		font-size: 13px;
	}
	.progress {
		height: 6px;
		margin-top: 8px;
		border-radius: 3px;
		background: var(--color-surface-2);
	}
	.progress span {
		display: block;
		height: 100%;
		border-radius: 3px;
		background: var(--color-green-500);
	}
	.empty {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 12px;
		color: var(--color-ink-2);
	}
</style>
