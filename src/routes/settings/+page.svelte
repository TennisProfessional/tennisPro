<script>
	import { session } from '$lib/auth.svelte.js';
	import { createCoachCode, linkCoach } from '$lib/coach.js';

	const isCoach = $derived(session.profile?.role === 'coach');
	const name = $derived(session.user?.displayName ?? '');
	const email = $derived(session.user?.email ?? '');
	const photo = $derived(session.user?.photoURL ?? '');
	const initial = $derived((name || email || '?').charAt(0).toUpperCase());

	let units = $state('kmh');
	let code = $state('');
	let pending = $state(false);
	let error = $state('');
	let askedForCode = false;

	$effect(() => {
		if (isCoach && session.profile && !session.profile.coachCode && !askedForCode) {
			askedForCode = true;
			createCoachCode();
		}
	});

	// keeps the coach code to uppercase letters only
	function onCodeInput(e) {
		code = e.currentTarget.value.toUpperCase().replace(/[^A-Z]/g, '');
		e.currentTarget.value = code;
		error = '';
	}

	// link coach button
	async function onLinkCoach() {
		pending = true;
		error = '';
		try {
			await linkCoach(code);
		} catch (e) {
			error = e.message;
		} finally {
			pending = false;
		}
	}
</script>

<svelte:head>
	<title>Account settings</title>
</svelte:head>

<main class="py-4">
	<h1 class="page-title">Account settings</h1>
	<p class="lede">Manage your profile, coach and preferences</p>

	<div class="settings">
		<section id="profile" class="set-section">
			<h3>Profile</h3>
			<p class="sub lede">Your name and photo come from your Google account.</p>
			<div class="set-row">
				<div class="flex items-center gap-[14px]">
					{#if photo}
						<img class="avatar" src={photo} alt="" referrerpolicy="no-referrer" />
					{:else}
						<span class="avatar">{initial}</span>
					{/if}
					<div>
						<div class="v font-semibold">{name}</div>
						<div class="k">{email}</div>
					</div>
				</div>
				<a
					class="btn btn-outline"
					href="https://myaccount.google.com"
					target="_blank"
					rel="noopener">Manage in Google</a
				>
			</div>
			<div class="set-row">
				<span class="k">Account type</span>
				<span class="role-fixed">
					{isCoach ? 'Coach' : 'Player'}
					<small>Set when you signed up and can't be changed</small>
				</span>
			</div>
		</section>

		<section id="coach" class="set-section">
			<h3>Coach</h3>
			{#if isCoach}
				<p class="sub lede">Your coach code</p>
				<div class="set-row">
					<span class="coach-code">{session.profile?.coachCode ?? 'Creating…'}</span>
				</div>
				<p class="sub lede mt-[10px]">Players enter this code in their Account settings to join you.</p>
			{:else if session.profile?.coachId}
				<p class="sub lede">Your coach can see your matches and leave notes.</p>
				<div class="set-row">
					<span class="v font-semibold">Linked to {session.profile.coachName ?? 'your coach'}</span>
				</div>
			{:else}
				<p class="sub lede">
					Enter your coach's 6-letter code to share your matches with them. This is the only
					place to link a coach.
				</p>
				<div class="set-row">
					<input
						class="code-input"
						type="text"
						maxlength="6"
						placeholder="Coach code, e.g. KPRXTM"
						aria-label="Coach code"
						value={code}
						oninput={onCodeInput}
					/>
					<button
						class="btn btn-primary"
						type="button"
						onclick={onLinkCoach}
						disabled={code.length !== 6 || pending}
					>
						{pending ? 'Linking…' : 'Link coach'}
					</button>
				</div>
				{#if error}
					<p class="code-message error" role="alert">{error}</p>
				{/if}
			{/if}
		</section>

		<section id="preferences" class="set-section last">
			<h3>Preferences</h3>
			<div class="set-row">
				<span class="k" id="units-label">Speed units</span>
				<div class="seg-sm" role="group" aria-labelledby="units-label">
					<button
						type="button"
						class:on={units === 'kmh'}
						aria-pressed={units === 'kmh'}
						onclick={() => (units = 'kmh')}>km/h</button
					>
					<button
						type="button"
						class:on={units === 'mph'}
						aria-pressed={units === 'mph'}
						onclick={() => (units = 'mph')}>mph</button
					>
				</div>
			</div>
		</section>
	</div>
</main>

<style>
	.settings {
		max-width: 640px;
		margin-top: 28px;
	}
	.set-section {
		padding: 22px 0;
		border-bottom: 1px solid var(--line);
		scroll-margin-top: 24px;
	}
	.set-section:first-child {
		padding-top: 0;
	}
	.set-section.last {
		border-bottom: 0;
	}
	.set-section h3 {
		font-size: 16px;
		font-weight: 600;
		color: var(--ink);
	}
	.set-section .sub {
		margin-top: 2px;
	}
	.set-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 16px;
		margin-top: 16px;
	}
	.set-row .k {
		font-size: 13px;
		color: var(--muted);
	}
	.set-row .v {
		font-size: 14px;
		color: var(--ink);
	}
	.avatar {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 56px;
		height: 56px;
		border-radius: 50%;
		object-fit: cover;
		background: var(--sage);
		color: var(--white);
		font-size: 20px;
	}
	.role-fixed {
		display: flex;
		flex-direction: column;
		align-items: flex-end;
		font-size: 14px;
		font-weight: 600;
		color: var(--ink);
	}
	.role-fixed small {
		font-size: 11.5px;
		font-weight: 400;
		color: var(--muted);
	}
	.code-input {
		flex: 1;
		max-width: 260px;
		height: 40px;
		padding: 0 14px;
		border: 0;
		border-radius: var(--radius);
		background: var(--white);
		box-shadow: inset 0 0 0 1px var(--line);
		font-size: 14px;
		color: var(--ink);
		letter-spacing: 0.08em;
	}
	.code-input::placeholder {
		letter-spacing: normal;
		color: var(--muted);
	}
	.code-message {
		margin-top: 8px;
		font-size: 13px;
		color: var(--ink);
	}

	.code-message.error {
		color: #b3261e;
	}

	.coach-code {
		font-size: 28px;
		font-weight: 600;
		letter-spacing: 0.18em;
		color: var(--ink);
	}
	.btn:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}
	.seg-sm {
		display: inline-flex;
		gap: 2px;
		padding: 3px;
		border-radius: var(--radius);
		background: var(--surface);
	}
	.seg-sm button {
		padding: 6px 14px;
		border-radius: 9px;
		font-size: 13px;
		color: var(--muted);
		cursor: pointer;
	}
	.seg-sm button.on {
		background: var(--white);
		color: var(--ink);
		box-shadow: 0 1px 2px rgb(0 0 0 / 0.08);
	}
	.seg-sm button:focus-visible,
	.code-input:focus-visible {
		outline: 2px solid var(--court);
		outline-offset: 2px;
	}
</style>
