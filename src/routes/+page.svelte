<!-- AI Assistance was used to create and implement the button functionality for this page -->
<script>
	import {addVideo} from '$lib/stores/videos.svelte.js';
	import { resolve } from '$app/paths';
	import { session } from '$lib/auth.svelte.js';
	import UploadDialog from '$lib/UploadDialog.svelte';

	const isCoach = $derived(session.profile?.role === 'coach');

	let uploading = $state(false);

	function closeUpload() {
		uploading = false;
	}

	function videoUpload(event) {
		const file = event.target.files[0];
		if (!file) return;

		addVideo(file);

		console.log("Video added to library:", file.name);
		event.target.value = "";
	}
</script>


<svelte:head>
	<title>TennisPro</title>
</svelte:head>

<section class="court flex flex-1 flex-col items-center justify-center bg-center bg-no-repeat">
	<div class="hero-copy">
		<h1 class="home-title">Welcome, {isCoach ? 'coach' : 'player'}</h1>
		{#if isCoach}
			<a class="upload-button" href={resolve('/players')}><span>SEE PLAYERS</span><span aria-hidden="true">→</span></a>
		{:else}
			<button type="button" class="upload-button" onclick={() => (uploading = true)}>
				<span>UPLOAD MATCH</span>
				<svg
					aria-hidden="true"
					class="upload-arrow"
					xmlns="http://www.w3.org/2000/svg"
					viewBox="0 0 24 24"
					fill="none"
				>
					<path d="M12 19V5m0 0L6 11m6-6 6 6" />
				</svg>
			</button>
		{/if}
	</div>
</section>

<UploadDialog open={uploading} onclose={closeUpload} />

<style>
	.court {
		min-height: calc(100vh - 94px);
		background-image: url('/images/tenniscourt-blue.png');
		background-size: 67% auto;
	}

	.hero-copy {
		display: flex;
		flex-direction: column;
		align-items: center;
		text-align: center;
		transform: translateY(-.8rem);
	}

	.upload-button {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		margin-top: 1.5rem;
		padding: 0.9rem 1.6rem;
		border-radius: 9999px;
		background-color: var(--cream);
		color: var(--ink);
		font-family: var(--font-ui);
		font-size: 12px;
		letter-spacing: 2.6px;
		cursor: pointer;
	}

	.upload-button:hover {
		background-color: #fff;
	}

	.upload-button:focus-visible {
		outline: 2px solid #fff;
		outline-offset: 3px;
	}

	.upload-arrow {
		width: 1rem;
		height: 1rem;
		stroke: currentColor;
		stroke-width: 1.8;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	.home-title {
		font-family: var(--font-display);
		font-size: 66px;
		font-weight: 400;
		line-height: 76px;
		letter-spacing: -0.72px;
		color: var(--cream);
	}
</style>
