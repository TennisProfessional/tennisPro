<script>
	import { resolve } from '$app/paths';
	import { session } from '$lib/auth.svelte.js';
	import { createCoachCode, watchMyPlayers } from '$lib/coach.js';

	const isCoach = $derived(session.profile?.role === 'coach');
	const code = $derived(session.profile?.coachCode ?? 'Creating…');
	let players = $state([]);
	let askedForCode = false;

	$effect(() => {
		if (isCoach && session.profile && !session.profile.coachCode && !askedForCode) {
			askedForCode = true;
			createCoachCode();
		}
	});

	$effect(() => {
		if (!isCoach) {
			return;
		}
		return watchMyPlayers((list) => {
			players = list;
		});
	});

	// initials for an avatar
	function initials(name) {
		return name.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase();
	}

</script>

<svelte:head><title>Players · TennisPro</title></svelte:head>

<main class="px-(--page) py-8">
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
					<div class="pcard">
						<div class="flex items-center gap-3">
							{#if player.photoURL}
								<img class="avatar" src={player.photoURL} alt="" referrerpolicy="no-referrer" />
							{:else}
								<span class="avatar" style="background: var(--sage)">{initials(player.name ?? '?')}</span>
							{/if}
							<div>
								<h2>{player.name}</h2>
								<p class="meta">{player.email}</p>
							</div>
						</div>
						<dl>
							<div><dt>Matches</dt><dd>—</dd></div>
							<div><dt>Rallies won</dt><dd>—</dd></div>
							<div><dt>Last match</dt><dd>—</dd></div>
						</dl>
						<div class="actions">
							<a class="btn btn-outline" href="{resolve('/library')}?player={player.id}">Library</a>
							<a class="btn btn-outline" href="{resolve('/analysis')}?player={player.id}">Analysis →</a>
						</div>
					</div>
				{/each}
				<div class="add-card">
					<b>Add a player</b>
					Players join by entering your coach code in their Account settings.
				</div>
			</div>
		{/if}
	{/if}
</main>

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
	.add-card {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 8px;
		padding: 20px;
		border: 1.5px dashed var(--line);
		border-radius: var(--radius);
		text-align: center;
		font-size: 13px;
		color: var(--muted);
	}
	.add-card b {
		font-size: 15px;
		color: var(--ink);
	}
</style>
