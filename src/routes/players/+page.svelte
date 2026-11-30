<script>
	import { resolve } from '$app/paths';
	import { session } from '$lib/auth.svelte.js';
	import { ensureCoachCode, initials, watchMyPlayers } from '$lib/coach.js';
	import { demo } from '$lib/analysis/demo.svelte.js';
	import { getDemoPlayers, getMatchesFor, getPlayerStats } from '$lib/mock/matches.js';

	const isCoach = $derived(session.profile?.role === 'coach');
	const code = $derived(session.profile?.coachCode ?? 'Creating…');
	let linked = $state([]);
	const players = $derived(demo.on ? getDemoPlayers() : linked);

	$effect(() => {
		if (isCoach) {
			ensureCoachCode();
		}
	});

	$effect(() => {
		if (!isCoach) {
			return;
		}
		return watchMyPlayers((list) => {
			linked = list;
		});
	});

	function lastMatch(playerId) {
		const dates = getMatchesFor(playerId).map((m) => m.date).sort();
		if (dates.length === 0) {
			return '—';
		}
		return new Date(dates.at(-1) + 'T12:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
	}

</script>

<svelte:head><title>Players · TennisPro</title></svelte:head>

<div>
	{#if !isCoach}
		<h1 class="page-title">Players</h1>
		<p class="lede">This page is for coaches.</p>
	{:else}
		<div class="flex flex-wrap items-end justify-between gap-4">
			<div>
				<h1 class="page-title">Players</h1>
				<p class="lede">
					{#if players.length}{players.length} {players.length === 1 ? 'player' : 'players'}{:else}No players yet. Players join by entering your coach code in their Account settings.{/if}
				</p>
			</div>
			<span class="code-pill">Your coach code <b>{code}</b></span>
		</div>

		{#if players.length}
			<div class="roster mt-6">
				{#each players as player (player.id)}
					{@const won = getPlayerStats(player.id)?.won ?? null}
					<div class="pcard">
						<div class="flex items-center gap-3">
							{#if player.photoURL}
								<img class="avatar" src={player.photoURL} alt="" referrerpolicy="no-referrer" />
							{:else}
								<span class="avatar" style="background: var(--sage)">{initials(player.name ?? '?')}</span>
							{/if}
							<div>
								<h2>{player.name}</h2>
								{#if player.email}<p class="meta">{player.email}</p>{/if}
							</div>
						</div>
						<dl>
							<div><dt>Matches</dt><dd>{getMatchesFor(player.id).length || '—'}</dd></div>
							<div><dt>Rallies won</dt><dd>{won === null ? '—' : `${won}%`}</dd></div>
							<div><dt>Last match</dt><dd>{lastMatch(player.id)}</dd></div>
						</dl>
						<div class="actions">
							<a class="btn btn-outline" href="{resolve('/library')}?player={player.id}">Library</a>
							<a class="btn btn-outline" href="{resolve('/analysis')}?player={player.id}">Analysis →</a>
						</div>
					</div>
				{/each}
			</div>
		{/if}
	{/if}
</div>

<style>
	.code-pill {
		display: flex;
		align-items: center;
		gap: 8px;
		height: 40px;
		padding: 0 14px;
		border-radius: var(--radius);
		background: var(--surface);
		font-size: 12px;
		color: var(--muted);
	}
	.code-pill b {
		font-size: 14px;
		font-weight: 600;
		letter-spacing: 0.14em;
		color: var(--ink);
	}
	.roster {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(clamp(250px, 21vw, 320px), 1fr));
		gap: clamp(16px, 1.9vw, 32px);
	}
	.pcard {
		padding: 20px;
		border-radius: var(--radius);
		background: var(--surface);
	}
	.avatar {
		display: grid;
		place-items: center;
		flex: none;
		width: 46px;
		height: 46px;
		border-radius: 50%;
		color: #fff;
		font-size: 16px;
		font-weight: 600;
		object-fit: cover;
	}
	.pcard h2 {
		font-size: 16px;
		font-weight: 600;
		letter-spacing: -0.01em;
	}
	.meta {
		margin-top: 2px;
		font-size: 12px;
		color: var(--muted);
	}
	dl {
		display: flex;
		justify-content: space-between;
		margin-top: 18px;
	}
	dt {
		font-size: 10.5px;
		font-weight: 500;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--muted);
	}
	dd {
		margin-top: 2px;
		font-size: 17px;
		font-weight: 400;
		letter-spacing: -0.02em;
	}
	.actions {
		display: flex;
		gap: 8px;
		margin-top: 14px;
	}
	.actions .btn {
		flex: 1;
		min-height: 36px;
		font-size: 13px;
	}
	.btn:focus-visible {
		outline: 2px solid var(--court);
		outline-offset: 2px;
	}
</style>
