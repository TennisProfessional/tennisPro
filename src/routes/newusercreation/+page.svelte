<script>
	import { saveProfile } from '$lib/auth.svelte.js';
	import Logo from '$lib/ui/Logo.svelte';

	let saving = $state('');
	async function pick(role) {
		saving = role;
		try {
			await saveProfile({ role });
		} finally {
			saving = '';
		}
	}

	const roles = [
		['player', 'Player', 'Review your own matches and track how your game changes.'],
		['coach', 'Coach', 'Upload matches for the players you work with and compare them.']
	];
</script>

<svelte:head>
	<title>Welcome · TennisPro</title>
</svelte:head>

<div class="wrap">
	<p class="brand"><Logo />TennisPro</p>
	<section>
		<h1>How will you use TennisPro?</h1>
		<p class="lede">This sets up your library. You can change it later.</p>
		<div class="roles">
			{#each roles as [id, name, blurb]}
				<button type="button" onclick={() => pick(id)} disabled={!!saving}>
					<b>{saving === id ? 'Saving…' : `I’m a ${name.toLowerCase()}`}</b>
					<span>{blurb}</span>
				</button>
			{/each}
		</div>
	</section>
</div>

<style>
	.wrap {
		display: flex;
		flex-direction: column;
		min-height: calc(100vh - 24px);
		margin: 12px;
		padding: 32px 40px;
		border-radius: 20px;
		background: var(--color-canvas);
	}
	.brand {
		display: flex;
		align-items: center;
		gap: 10px;
		font-size: 18px;
		font-weight: 600;
	}
	section {
		width: 100%;
		max-width: 560px;
		margin: auto;
	}
	h1 {
		font-size: 30px;
		font-weight: 500;
		letter-spacing: -0.02em;
		line-height: 1.2;
	}
	.lede {
		margin-top: 8px;
		color: var(--color-ink-2);
		font-size: 15px;
	}
	.roles {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 12px;
		margin-top: 28px;
	}
	button {
		display: flex;
		flex-direction: column;
		gap: 6px;
		padding: 20px;
		border-radius: 16px;
		background: var(--color-surface);
		text-align: left;
		cursor: pointer;
		transition: background-color 0.15s;
	}
	button:hover {
		background: var(--color-green-100);
	}
	button:disabled {
		cursor: wait;
	}
	b {
		font-size: 17px;
		font-weight: 500;
	}
	span {
		color: var(--color-ink-2);
		font-size: 14px;
		line-height: 1.45;
	}
	@media (max-width: 560px) {
		.wrap {
			margin: 0;
			min-height: 100vh;
			padding: 24px 16px;
			border-radius: 0;
		}
		.roles {
			grid-template-columns: 1fr;
		}
	}
</style>
