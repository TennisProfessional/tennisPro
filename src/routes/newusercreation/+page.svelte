<script>
	import { saveProfile } from '$lib/auth.svelte.js';

	let saving = $state('');

	// save the chosen role
	async function pick(role) {
		saving = role;
		try {
			await saveProfile({ role });
		} finally {
			saving = '';
		}
	}
</script>

<section class="role">
	<h1 class="page-title">Are you a player or a coach?</h1>
	<p class="lede">This can't be changed later.</p>
	<div class="choices">
		<button class="btn btn-primary" onclick={() => pick('player')} disabled={!!saving}>{saving === 'player' ? 'Saving…' : 'Player'}</button>
		<button class="btn btn-primary" onclick={() => pick('coach')} disabled={!!saving}>{saving === 'coach' ? 'Saving…' : 'Coach'}</button>
	</div>
</section>

<style>
	.role {
		flex: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		padding: 0 var(--page) 8vh;
		text-align: center;
	}
	.choices {
		display: flex;
		gap: 16px;
		margin-top: 48px;
	}
	.choices .btn {
		width: 160px;
		height: 50px;
	}
	.choices .btn:disabled {
		opacity: 0.6;
		cursor: wait;
	}
</style>
