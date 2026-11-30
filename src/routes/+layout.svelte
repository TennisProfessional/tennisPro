<script>
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { isNewUser, session } from '$lib/auth.svelte.js';
	import './layout.css';
	import { signOutUser } from '$lib/auth.svelte.js';
	import { demo, toggleDemo } from '$lib/analysis/demo.svelte.js';
	import Logo from '$lib/Logo.svelte';

	let { children } = $props();

	const isCoach = $derived(session.profile?.role === 'coach');
	const links = $derived(isCoach
		? [['/', 'Dashboard'], ['/players', 'Players'], ['/library', 'Library'], ['/analysis', 'Analysis'], ['/compare', 'Compare']]
		: [['/', 'Dashboard'], ['/overview', 'Overview'], ['/library', 'Library'], ['/analysis', 'Analysis']]);
	let menuOpen = $state(false);
	const onHome = $derived(page.route.id === '/');

	const gates = ['/login', '/newusercreation'];
	const gate = $derived(!session.user ? '/login' : isNewUser() ? '/newusercreation' : null);

	const allowed = $derived(session.ready && (gate
		? page.route.id === gate
		: !gates.includes(page.route.id)));

	$effect(() => {
		if (!session.ready) return;
		if (gate && page.route.id !== gate) goto(resolve(gate));
		else if (!gate && gates.includes(page.route.id)) goto(resolve('/'));
	});

	function closeMenu(e) {
		if (!e.target.closest('.profile')) {
			menuOpen = false;
		}
	}
</script>

<svelte:window onclick={closeMenu} />

<svelte:head>
	<link href="https://fonts.googleapis.com/css2?family=Onest:wght@300;400;500;600&display=swap" rel="stylesheet"/>
	<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400&display=swap" rel="stylesheet"/>
</svelte:head>

<div class="flex min-h-screen flex-col {onHome ? 'text-zinc-900' : 'text-[var(--ink)]'}">
	{#if page.route.id !== '/login'}
	<nav class="navbar relative flex items-center justify-between px-6 py-3">
		<a href={resolve('/')} aria-label="TennisPro home"><Logo /></a>

		<ul class="app-header absolute top-1/2 left-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center gap-8">
			{#each links as [href, label] (href)}
				<li><a href={resolve(href)} class:on={page.route.id === href}>{label}</a></li>
			{/each}
		</ul>

		{#if session.user}
			<div class="profile relative flex items-center gap-3">
				{#if isCoach}
					<span class="tag" style="background: var(--surface); color: var(--muted);">Coach</span>
				{/if}
				<button type="button" aria-label="Profile menu" aria-expanded={menuOpen} class="flex cursor-pointer items-center gap-1" onclick={() => (menuOpen = !menuOpen)}>
					{#if session.user.photoURL}
						<img src={session.user.photoURL} class="h-8 w-8 rounded-full object-cover" alt="" referrerpolicy="no-referrer"/>
					{:else}
						<span class="flex h-8 w-8 items-center justify-center rounded-full text-sm font-medium" style="background: var(--surface);">{(session.user.displayName || '?').charAt(0).toUpperCase()}</span>
					{/if}
					<svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M3 4.5 6 7.5 9 4.5" /></svg>
				</button>
				{#if menuOpen}
					<div class="profile-menu">
						<a href={resolve('/settings')} onclick={() => (menuOpen = false)}>Account settings</a>
						<button type="button" class="demo-row" role="switch" aria-checked={demo.on} onclick={toggleDemo}>Demo<span class="switch" class:on={demo.on}></span></button>
					</div>
				{/if}
				<button type="button" onclick={signOutUser} class="signout app-header cursor-pointer">Sign out</button>
			</div>
		{/if}
	</nav>
	{/if}

	<main class="flex w-full flex-1 flex-col py-4" style="padding-inline: var(--page);">
		{#if allowed}
			{@render children()}
		{/if}
	</main>
</div>

<style>
	.navbar {
		border-bottom: 1px solid rgb(255 255 255 / 0.2);
		color: var(--cream);
	}
	.navbar .app-header {
		font-family: 'Inter', sans-serif;
	}
	.navbar a.on {
		font-weight: 700;
	}
	.signout:hover {
		color: #fff;
	}
	.profile-menu {
		position: absolute;
		top: calc(100% + 8px);
		right: 0;
		z-index: 20;
		width: 250px;
		padding: 6px;
		border: 1px solid var(--line);
		border-radius: 8px;
		background: var(--white);
		box-shadow: 0 12px 32px rgb(30 72 47 / 0.14);
	}
	.profile-menu a,
	.profile-menu button {
		display: block;
		width: 100%;
		padding: 8px 10px;
		border-radius: 5px;
		font-size: 14px;
		text-align: left;
		color: var(--ink);
		cursor: pointer;
	}
	.profile-menu a:hover,
	.profile-menu button:hover {
		background: var(--surface);
	}
	.profile-menu .demo-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}
	.switch {
		position: relative;
		flex: none;
		width: 40px;
		height: 22px;
		border-radius: 999px;
		background: var(--line);
		transition: background 0.2s;
	}
	.switch::after {
		content: '';
		position: absolute;
		top: 2px;
		left: 2px;
		width: 18px;
		height: 18px;
		border-radius: 50%;
		background: var(--white);
		transition: transform 0.2s;
	}
	.switch.on {
		background: var(--sage);
	}
	.switch.on::after {
		transform: translateX(18px);
	}
</style>
