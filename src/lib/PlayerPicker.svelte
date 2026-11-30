<script>
	import { initials, watchMyPlayers } from '$lib/coach.js';
	import { demo } from '$lib/analysis/demo.svelte.js';
	import { getDemoPlayers } from '$lib/mock/matches.js';

	let { selected = [], all = false, multiple = false, onchange } = $props();
	let linked = $state([]);
	const players = $derived(demo.on ? getDemoPlayers() : linked);

	$effect(() => {
		return watchMyPlayers((found) => {
			linked = found;
		});
	});

	function pick(id) {
		if (!multiple) {
			return onchange?.([id]);
		}
		const next = selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id];
		onchange?.(next, players);
	}
</script>

<div class="flex flex-wrap items-center gap-2" role="group" aria-label={multiple ? 'Comparing' : 'Viewing'}>
	<span class="picker-label">{multiple ? 'Comparing' : 'Viewing'}</span>
	{#if all}
		<button type="button" class="chip chip-plain" aria-pressed={selected.includes('all')} onclick={() => pick('all')}>
			All players
		</button>
	{/if}
	{#each players as player (player.id)}
		<button type="button" class="chip" aria-pressed={selected.includes(player.id)} onclick={() => pick(player.id)}>
			<span class="avatar" style="background: var(--sage)">{initials(player.name ?? '?')}</span>
			{player.name}
		</button>
	{/each}
</div>

<style>
	.picker-label {
		font-size: 10.5px;
		font-weight: 600;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--muted);
		margin-right: 4px;
	}
	.chip {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		height: 36px;
		padding: 0 14px 0 5px;
		border-radius: 8px;
		background: var(--surface);
		color: var(--ink);
		font-size: 13.5px;
		font-weight: 500;
		cursor: pointer;
	}
	.chip-plain {
		padding-left: 14px;
	}
	.chip[aria-pressed='true'] {
		background: var(--ink);
		color: var(--white);
	}
	.chip:focus-visible {
		outline: 2px solid var(--court);
		outline-offset: 2px;
	}
	.avatar {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 26px;
		height: 26px;
		border-radius: 50%;
		color: #fff;
		font-size: 10.5px;
		font-weight: 600;
	}
</style>
