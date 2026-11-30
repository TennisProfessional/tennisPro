<script>
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { isNewUser, session, signOutUser } from '$lib/auth.svelte.js';
	import Icon from '$lib/ui/Icon.svelte';
	import Logo from '$lib/ui/Logo.svelte';
	import { uploadFromInput } from '$lib/stores/videos.svelte.js';
	import './layout.css';

	let { children } = $props();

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

	const nav = [
		{ href: '/', label: 'Overview', icon: 'home' },
		{ href: '/matches', label: 'Matches', icon: 'film' }
	];

	const name = $derived(session.user?.displayName ?? '');
	const initials = $derived(name.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase());
</script>

<svelte:head>
	<link rel="preconnect" href="https://fonts.googleapis.com" />
	<link href="https://fonts.googleapis.com/css2?family=Onest:wght@300;400;500;600&display=swap" rel="stylesheet" />
</svelte:head>

{#if gates.includes(page.route.id)}
	{#if allowed}{@render children()}{/if}
{:else}
	<div class="app">
		<header class="top">
			<a class="brand" href={resolve('/')}><Logo />TennisPro</a>
			{#if session.user}
				<div class="who">
					<label class="btn btn-accent upload">
						<input class="sr-file" type="file" accept=".mp4,video/mp4" onchange={uploadFromInput} />
						<Icon name="upload" size={18} />
						<span>Upload match</span>
					</label>
					{#if session.user.photoURL}
						<img class="avatar" src={session.user.photoURL} alt="" referrerpolicy="no-referrer" />
					{:else}
						<span class="avatar" aria-hidden="true">{initials}</span>
					{/if}
					<button class="signout" type="button" onclick={signOutUser} aria-label="Sign out" title="Sign out">
						<Icon name="logout" size={18} />
					</button>
				</div>
			{/if}
		</header>

		<nav class="rail" aria-label="Main">
			{#each nav as n}
				<a href={resolve(n.href)} aria-current={page.route.id === n.href ? 'page' : undefined}>
					<span class="ico"><Icon name={n.icon} /></span>
					{n.label}
				</a>
			{/each}
		</nav>

		<main>
			{#if allowed}{@render children()}{/if}
		</main>
	</div>
{/if}

<style>
	.app {
		display: grid;
		grid-template-columns: 84px minmax(0, 1fr);
		grid-template-rows: auto 1fr;
		min-height: calc(100vh - 24px);
		margin: 12px;
		border-radius: 10px;
		background: var(--color-canvas);
	}
	.top {
		grid-column: 1 / -1;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 16px;
		padding: 14px 24px 14px 26px;
		border-radius: 10px 10px 0 0;
		background: var(--color-page);
		color: var(--color-cream);
	}
	.brand {
		--color-green-700: var(--color-clay);
		display: inline-flex;
		align-items: center;
		gap: 10px;
		font-size: 18px;
		font-weight: 600;
		letter-spacing: -0.01em;
	}
	.who {
		display: flex;
		align-items: center;
		gap: 10px;
	}
	.avatar {
		display: grid;
		place-items: center;
		width: 36px;
		height: 36px;
		border-radius: 50%;
		background: var(--color-cream);
		color: var(--color-ink);
		font-size: 13px;
		font-weight: 600;
		object-fit: cover;
	}
	.signout {
		display: grid;
		place-items: center;
		width: 36px;
		height: 36px;
		border-radius: 6px;
		color: var(--color-tan);
		cursor: pointer;
	}
	.signout:hover {
		background: #2a5a3c;
		color: var(--color-cream);
	}
	.upload:focus-within {
		outline: 2px solid var(--color-cream);
		outline-offset: 2px;
	}
	.rail {
		display: flex;
		flex-direction: column;
		gap: 6px;
		padding: 18px 10px;
		border-right: 1px solid var(--color-line);
		background: var(--color-rail);
	}
	.rail a {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 5px;
		padding: 6px 0;
		color: var(--color-ink-3);
		font-size: 12px;
	}
	.ico {
		display: grid;
		place-items: center;
		width: 44px;
		height: 36px;
		border-radius: 6px;
		transition: background-color 0.15s;
	}
	.rail a:hover .ico {
		background: var(--color-surface);
	}
	.rail a[aria-current='page'] {
		color: var(--color-ink);
		font-weight: 500;
	}
	.rail a[aria-current='page'] .ico {
		background: var(--color-ink);
		color: #fff;
	}
	main {
		min-width: 0;
		padding: 24px 28px 40px;
	}

	@media (max-width: 760px) {
		.app {
			display: block;
			min-height: 100vh;
			margin: 0;
			border-radius: 0;
			padding-bottom: calc(68px + env(safe-area-inset-bottom));
		}
		.top {
			padding: 12px 16px;
			border-radius: 0;
		}
		.upload span {
			display: none;
		}
		.upload {
			width: 40px;
			padding: 0;
		}
		.rail {
			position: fixed;
			inset: auto 0 0;
			z-index: 40;
			flex-direction: row;
			justify-content: space-around;
			padding: 6px 8px calc(6px + env(safe-area-inset-bottom));
			border-top: 1px solid var(--color-line);
			border-right: 0;
			background: var(--color-rail);
		}
		main {
			padding: 18px 16px 28px;
		}
	}
</style>
