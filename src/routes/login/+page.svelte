<script>
	import Frame from '$lib/analysis/Frame.svelte';
	import Logo from '$lib/ui/Logo.svelte';
	import { signInWithGoogle } from '$lib/auth.svelte.js';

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
	<title>Sign in · TennisPro</title>
</svelte:head>

<div class="wrap">
	<section class="form">
		<p class="brand"><Logo />TennisPro</p>
		<div class="copy">
			<h1>Sign in to review your matches</h1>
			<p>Upload match video and see every rally, shot and bounce broken down.</p>
			<!-- Button from https://uiverse.io/OfficialRushO/thin-walrus-85 -->
			<button class="google" onclick={login} disabled={pending}>
				<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg" width="20" height="20" aria-hidden="true">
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
				{pending ? 'Opening Google…' : 'Continue with Google'}
			</button>
			{#if error}
				<p class="error" role="alert">Sign-in didn’t finish: {error}</p>
			{/if}
		</div>
	</section>

	<aside class="show" aria-hidden="true">
		<div class="preview">
			<Frame overlay label="Rally 14" />
			<div class="stats">
				<div><span>Rallies won</span><b>71 : 65</b></div>
				<div><span>Longest rally</span><b>19 shots</b></div>
				<div><span>Top serve</span><b>172 km/h</b></div>
			</div>
		</div>
	</aside>
</div>

<style>
	.wrap {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr);
		gap: 12px;
		min-height: 100vh;
		padding: 12px;
	}
	.form {
		display: flex;
		flex-direction: column;
		padding: 32px 40px;
		border-radius: 10px;
		background: var(--color-canvas);
	}
	.brand {
		display: flex;
		align-items: center;
		gap: 10px;
		font-size: 18px;
		font-weight: 600;
	}
	.copy {
		width: 100%;
		max-width: 380px;
		margin: auto;
	}
	h1 {
		font-size: 30px;
		font-weight: 500;
		letter-spacing: -0.02em;
		line-height: 1.2;
	}
	.copy > p {
		margin-top: 10px;
		color: var(--color-ink-2);
		font-size: 15px;
		line-height: 1.5;
	}
	.google {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 10px;
		width: 100%;
		min-height: 46px;
		margin-top: 28px;
		border-radius: 6px;
		background: var(--color-ink);
		color: #fff;
		font-size: 15px;
		font-weight: 500;
		cursor: pointer;
	}
	.google svg {
		padding: 2px;
		border-radius: 50%;
		background: #fff;
		box-sizing: content-box;
	}
	.google:hover {
		background: var(--color-green-800);
	}
	.google:disabled {
		cursor: wait;
		opacity: 0.7;
	}
	.error {
		margin-top: 12px;
		color: #b3261e;
		font-size: 14px;
	}
	.show {
		display: grid;
		place-items: center;
		padding: 40px;
		border-radius: 10px;
		background: var(--color-green-700);
	}
	.preview {
		width: min(100%, 520px);
		overflow: hidden;
		border-radius: 8px;
		background: var(--color-canvas);
		box-shadow: 0 24px 48px -12px rgb(0 0 0 / 0.35);
	}
	.stats {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		padding: 16px 18px;
	}
	.stats span {
		display: block;
		color: var(--color-ink-3);
		font-size: 12px;
	}
	.stats b {
		font-size: 18px;
		font-weight: 500;
		font-variant-numeric: tabular-nums;
	}
	@media (max-width: 860px) {
		.wrap {
			grid-template-columns: 1fr;
		}
		.form {
			padding: 24px;
		}
		.show {
			display: none;
		}
	}
</style>
