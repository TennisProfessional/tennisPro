<script>
	import { signInWithGoogle } from '$lib/auth.svelte.js';
	import Frame from '$lib/analysis/Frame.svelte';

	let pending = $state(false);
	let error = $state('');

	async function login() {
		pending = true;
		error = '';
		try {
			await signInWithGoogle();
		} catch (e) {
			if (e.code !== 'auth/popup-closed-by-user' && e.code !== 'auth/cancelled-popup-request') {
				error = e.message;
			}
		} finally {
			pending = false;
		}
	}
</script>

<svelte:head>
	<title>Sign in</title>
</svelte:head>

<section class="login">
	<div class="art" aria-hidden="true">
		<Frame overlay />
		<div class="stat top-left">
			<span class="stat-label">Top serve</span>
			<span class="stat-value">175 km/h</span>
		</div>
		<div class="stat right">
			<span class="stat-label">Rallies won</span>
			<span class="stat-value">67 : 70</span>
		</div>
		<div class="stat bottom-left">
			<span class="stat-label">Shot</span>
			<span class="stat-value">Forehand · deep</span>
		</div>
	</div>
	<div class="panel">
		<div class="brand">
			<img src="/favicon.svg" alt="" width="28" height="28" />
			<span class="brand-name">Tennis<i>Pro</i></span>
		</div>
		<div class="center">
			<h1 class="title">Sign In</h1>
			<p class="lede">Upload match video to see every rally, shot and bounce broken down.</p>
			<!-- Button from https://uiverse.io/OfficialRushO/thin-walrus-85 -->
			<button class="btn btn-primary google" onclick={login} disabled={pending}>
				<span class="g-circle">
					<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg" class="w-4">
						<path
							d="M43.611,20.083H42V20H24v8h11.303c-1.649,4.657-6.08,8-11.303,8c-6.627,0-12-5.373-12-12c0-6.627,5.373-12,12-12c3.059,0,5.842,1.154,7.961,3.039l5.657-5.657C34.046,6.053,29.268,4,24,4C12.955,4,4,12.955,4,24c0,11.045,8.955,20,20,20c11.045,0,20-8.955,20-20C44,22.659,43.862,21.35,43.611,20.083z"
							fill="#FFC107"
						></path>
						<path
							d="M6.306,14.691l6.571,4.819C14.655,15.108,18.961,12,24,12c3.059,0,5.842,1.154,7.961,3.039l5.657-5.657C34.046,6.053,29.268,4,24,4C16.318,4,9.656,8.337,6.306,14.691z"
							fill="#FF3D00"
						></path>
						<path
							d="M24,44c5.166,0,9.86-1.977,13.409-5.192l-6.19-5.238C29.211,35.091,26.715,36,24,36c-5.202,0-9.619-3.317-11.283-7.946l-6.522,5.025C9.505,39.556,16.227,44,24,44z"
							fill="#4CAF50"
						></path>
						<path
							d="M43.611,20.083H42V20H24v8h11.303c-0.792,2.237-2.231,4.166-4.087,5.571c0.001-0.001,0.002-0.001,0.003-0.002l6.19,5.238C36.971,39.205,44,34,44,24C44,22.659,43.862,21.35,43.611,20.083z"
							fill="#1976D2"
						></path>
					</svg>
				</span>
				Continue with Google
			</button>
			{#if error}
				<p class="error">{error}</p>
			{/if}
		</div>
	</div>
</section>

<style>
	.login {
		position: fixed;
		inset: 0;
		z-index: 50;
		display: flex;
		background: var(--white);
	}
	.art {
		position: relative;
		flex: 0 0 52%;
		overflow: hidden;
		background: var(--sage);
	}
	.art :global(.frame) {
		position: absolute;
		inset: 0;
		aspect-ratio: auto;
		border-radius: 0;
	}
	.stat {
		position: absolute;
		display: flex;
		flex-direction: column;
		gap: 4px;
		padding: 14px 18px;
		border-radius: var(--radius);
		background: var(--white);
		color: var(--ink);
		box-shadow: 0 8px 24px rgb(0 0 0 / 0.12);
	}
	.stat-label {
		font-size: 10.5px;
		font-weight: 600;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--muted);
	}
	.stat-value {
		font-family: var(--font-display);
		font-size: 22px;
	}
	.top-left {
		top: 10%;
		left: 8%;
	}
	.right {
		top: 42%;
		right: 8%;
	}
	.bottom-left {
		bottom: 12%;
		left: 8%;
	}
	.panel {
		flex: 1;
		display: flex;
		flex-direction: column;
		padding: var(--page);
		min-width: 0;
	}
	.brand {
		display: flex;
		align-items: center;
		gap: 10px;
	}
	.brand-name {
		font-family: var(--font-display);
		font-size: 24px;
		color: var(--ink);
	}
	.center {
		flex: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		text-align: center;
		max-width: 440px;
		width: 100%;
		margin: 0 auto;
	}
	.title {
		font-family: var(--font-display);
		font-weight: 400;
		font-size: clamp(46px, 4.4vw, 76px);
		line-height: 1.05;
		letter-spacing: -0.02em;
		color: var(--ink);
	}
	.lede {
		font-size: 15px;
		font-weight: 300;
		color: var(--muted);
		margin: 14px 0 32px;
	}
	.google {
		width: 100%;
		height: 46px;
	}
	.google:disabled {
		cursor: wait;
		opacity: 0.6;
	}
	.google:focus-visible {
		outline: 2px solid var(--sage);
		outline-offset: 2px;
	}
	.g-circle {
		display: grid;
		place-items: center;
		width: 26px;
		height: 26px;
		border-radius: 50%;
		background: var(--white);
	}
	.error {
		margin-top: 14px;
		font-size: 13px;
		color: #b3261e;
	}
	@media (max-width: 760px) {
		.art {
			display: none;
		}
	}
</style>
