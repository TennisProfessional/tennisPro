<!-- AI Assistance was used to create and implement the button functionality for this page -->
<script>
	import {addVideo} from '$lib/stores/videos.svelte.js';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { session } from '$lib/auth.svelte.js';
	import UploadDialog from '$lib/UploadDialog.svelte';
	import { matches, whatsNew, needsAttention, gettingStarted, homeStats } from '$lib/mock/matches.js';

	const isCoach = $derived(session.profile?.role === 'coach');
	const firstVisit = $derived(matches.length === 0);
	const cards = $derived(firstVisit ? gettingStarted : isCoach ? needsAttention : whatsNew);
	const stats = $derived(isCoach ? homeStats.coach : homeStats.player);
	const heading = $derived(firstVisit ? 'Getting started' : isCoach ? 'Needs your attention' : "What's new");
	const subheading = $derived(
		firstVisit ? 'Three steps to your first analysis' : isCoach ? 'New uploads and players to check on' : 'Since your last visit'
	);
	const tagClass = { ready: 'ready', note: 'coachnote', processing: 'queue' };
	const links = {
		'Open analysis': '/analysis',
		'Review': '/analysis',
		'Read notes': '/analysis',
		'See your analysis': '/analysis',
		"What you'll see": '/analysis'
	};

	let uploading = $state(false);

	// close the upload dialog
	function closeUpload() {
		uploading = false;
	}

	// home page upload handler
	function videoUpload(event) {
		const file = event.target.files[0];
		if (!file) return;

		addVideo(file);

		console.log("Video added to library:", file.name);
		event.target.value = "";
		goto(resolve('/library'));
	}
</script>


<svelte:head>
	<title>TennisPro</title>
</svelte:head>

<section class="court-box">
	<div class="hero-copy">
		<h1 class="home-title">Welcome, <i>{isCoach ? 'coach' : 'player'}</i></h1>
		<div class="hero-buttons">
			{#if isCoach && !firstVisit}
				<button type="button" class="upload-button solid" onclick={() => (uploading = true)}>
					<span>UPLOAD FOR A PLAYER</span>
					<svg aria-hidden="true" class="upload-arrow" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none">
						<path d="M12 19V5m0 0L6 11m6-6 6 6" />
					</svg>
				</button>
				<a class="upload-button ghost" href={resolve('/players')}><span>SEE PLAYERS</span><span aria-hidden="true">→</span></a>
			{:else}
				<label class="upload-button solid">
					<input class="upload-input" type="file" accept=".mp4,video/mp4" onchange={videoUpload}/>
					<span>{firstVisit ? 'UPLOAD YOUR FIRST MATCH' : 'UPLOAD MATCH'}</span>
					<svg
						aria-hidden="true"
						class="upload-arrow"
						xmlns="http://www.w3.org/2000/svg"
						viewBox="0 0 24 24"
						fill="none"
					>
						<path d="M12 19V5m0 0L6 11m6-6 6 6" />
					</svg>
				</label>
				{#if !firstVisit}
					<a class="upload-button ghost" href={resolve('/overview')}><span>SEE OVERVIEW</span><span aria-hidden="true">→</span></a>
				{/if}
			{/if}
		</div>
	</div>

	<aside class="glass-col">
		<p class="glass-head">
			{heading}{#if !firstVisit}<span class="count">{cards.length}</span>{/if}
			<small>{subheading}</small>
		</p>
		{#each cards as card}
			<div class="glass">
				<span class="tag {tagClass[card.kind]}">{card.tag}</span>
				<h3>{card.title}</h3>
				<p class:q={card.kind === 'note'}>{card.text}</p>
				{#if card.progress !== undefined}
					<div class="bar" role="progressbar" aria-valuenow={card.progress} aria-valuemin="0" aria-valuemax="100"><span style="width: {card.progress}%"></span></div>
				{:else if card.action === 'Upload match'}
					<label class="link cursor-pointer">
						<input class="upload-input" type="file" accept=".mp4,video/mp4" onchange={videoUpload}/>
						{card.action} →
					</label>
				{:else if card.action && links[card.action]}
					<a class="link" href={resolve(links[card.action])}>{card.action} →</a>
				{:else if card.action}
					<span class="link">{card.action} →</span>
				{/if}
			</div>
		{/each}
	</aside>
</section>

<div class="home-stats">
	{#each stats as [label, value]}
		<div><span>{label}</span><b>{value}</b></div>
	{/each}
</div>

<footer class="site-footer">
	<span class="brand">
		<img src="/favicon.svg" style="height: 25px" alt="" />
		<span class="wordmark">Tennis<i>Pro</i></span>
	</span>
	<nav><span>Help</span><span>Contact</span><span>Privacy</span><span>Terms</span></nav>
	<span class="copy">© 2026 TennisPro</span>
</footer>

<UploadDialog open={uploading} onclose={closeUpload} />

<style>
	.court-box {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: flex-start;
		height: calc(100vh - 57px);
		min-height: 560px;
		margin: -16px calc(-1 * var(--page)) 0;
		padding-left: clamp(56px, 7.5vw, 140px);
		background: url('/images/tenniscourt-blue.png') center / cover no-repeat;
	}

	.court-box::before {
		content: '';
		position: absolute;
		inset: 0;
		background:
			linear-gradient(180deg, rgb(30 72 47 / 0.06), rgb(30 72 47 / 0.28)),
			radial-gradient(ellipse 40% 42% at 30% 52%, var(--court) 0%, var(--court) 60%, rgb(72 107 138 / 0) 100%);
	}

	.hero-copy {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		text-align: left;
	}

	.hero-buttons {
		display: flex;
		gap: 12px;
		margin-top: clamp(26px, 2.6vw, 40px);
	}

	.upload-button {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 0.9rem 1.6rem;
		border-radius: var(--radius);
		background-color: var(--cream);
		color: var(--ink);
		font-family: 'Inter', sans-serif;
		font-size: 12px;
		letter-spacing: 2.6px;
		cursor: pointer;
	}

	.upload-button.solid {
		font-weight: 600;
	}

	.upload-button.solid:hover {
		background-color: #fff;
	}

	.upload-button.ghost {
		background: transparent;
		color: var(--cream);
		box-shadow: inset 0 0 0 1px rgb(240 235 221 / 0.6);
	}

	.upload-button.ghost:hover {
		background: rgb(240 235 221 / 0.15);
	}

	.upload-button:focus-visible,
	.upload-button:focus-within {
		outline: 2px solid #fff;
		outline-offset: 3px;
	}

	.upload-input {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0, 0, 0, 0);
		white-space: nowrap;
		clip-path: inset(50%);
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
		font-family: 'Playfair Display', serif;
		font-weight: 400;
		color: var(--cream);
		font-size: clamp(66px, 7.2vw, 124px);
		line-height: 1;
		letter-spacing: -0.02em;
	}

	.home-title i {
		font-style: italic;
	}

	.glass-col {
		position: absolute;
		top: clamp(24px, 2.5vw, 40px);
		right: var(--page);
		bottom: clamp(24px, 2.5vw, 40px);
		width: clamp(300px, 28vw, 440px);
		display: flex;
		flex-direction: column;
		gap: 12px;
	}

	.glass-head {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 4px 0;
		font-family: var(--font-display);
		font-size: clamp(22px, 2vw, 30px);
		color: var(--cream);
	}

	.glass-head small {
		width: 100%;
		font-family: var(--font-ui);
		font-size: 12px;
		color: rgb(240 235 221 / 0.8);
	}

	.count {
		display: inline-grid;
		place-items: center;
		min-width: 24px;
		height: 24px;
		margin-left: 10px;
		padding: 0 7px;
		border-radius: 999px;
		background: var(--sage);
		color: #fff;
		font-family: var(--font-ui);
		font-size: 12px;
		font-weight: 600;
	}

	.glass {
		display: flex;
		flex-direction: column;
		gap: 8px;
		flex: 1;
		padding: 18px;
		border-radius: var(--radius);
		text-align: left;
		background: rgb(255 255 255 / 0.72);
		backdrop-filter: blur(10px);
		box-shadow: inset 0 0 0 1px rgb(255 255 255 / 0.5), 0 12px 30px -16px rgb(15 38 24 / 0.5);
	}

	.glass .tag {
		align-self: flex-start;
		display: inline-flex;
		align-items: center;
		gap: 6px;
	}

	.glass .tag::before {
		content: '';
		width: 6px;
		height: 6px;
		border-radius: 50%;
		background: currentColor;
	}

	.tag.ready {
		background: #e6ecdc;
		color: #4f6236;
	}

	.tag.coachnote {
		background: #dde6ef;
		color: #34506b;
	}

	.tag.queue {
		background: #f3ead3;
		color: #7a5d12;
	}

	.glass h3 {
		font-size: 17px;
		font-weight: 600;
		color: var(--ink);
	}

	.glass p {
		font-size: 13px;
		line-height: 1.5;
		color: #3f4a42;
	}

	.glass p.q {
		font-family: var(--font-display);
		font-style: italic;
		font-size: 15px;
		color: var(--ink);
	}

	.glass .link {
		margin-top: auto;
		font-weight: 600;
		color: var(--ink);
	}

	.glass a.link:hover {
		text-decoration: underline;
	}

	.glass .bar {
		margin-top: auto;
		height: 6px;
		border-radius: 999px;
		background: rgb(30 72 47 / 0.12);
		overflow: hidden;
	}

	.glass .bar span {
		display: block;
		height: 100%;
		border-radius: 999px;
		background: var(--sage);
	}

	.home-stats {
		display: flex;
		justify-content: space-between;
		margin: 0 calc(-1 * var(--page));
		padding: clamp(20px, 2vw, 30px) calc(var(--page) + 40px);
	}

	.home-stats div {
		text-align: center;
	}

	.home-stats span {
		display: block;
		font-size: 10.5px;
		font-weight: 500;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: var(--muted);
	}

	.home-stats b {
		display: block;
		margin-top: 4px;
		font-size: clamp(24px, 2.2vw, 34px);
		font-weight: 400;
		letter-spacing: -0.03em;
		color: var(--ink);
	}

	.site-footer {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin: 0 calc(-1 * var(--page)) -16px;
		padding: 22px var(--page);
		border-top: 1px solid var(--line);
	}

	.brand {
		display: inline-flex;
		align-items: center;
		gap: 9px;
	}

	.wordmark {
		font-family: var(--font-display);
		font-size: 22px;
		color: var(--ink);
	}

	.site-footer nav {
		display: flex;
		gap: 28px;
		font-size: 13px;
		color: var(--muted);
	}

	.site-footer .copy {
		font-size: 12px;
		color: var(--muted);
	}
</style>
