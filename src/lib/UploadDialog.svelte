<script>
	import Icon from '$lib/ui/Icon.svelte';
	import PlayerPicker from '$lib/PlayerPicker.svelte';
	import { players } from '$lib/mock/matches.js';
	import { session } from '$lib/auth.svelte.js';

	let { open, onclose } = $props();

	const isCoach = $derived(session.profile?.role === 'coach');
	const steps = ['Choose video', 'Match details', 'Upload'];
	const surfaces = ['Hard', 'Clay', 'Grass'];
	const types = ['Singles', 'Doubles', 'Practice'];

	let step = $state(1);
	let file = $state(null);
	let name = $state('');
	let date = $state('');
	let surface = $state('Hard');
	let type = $state('Singles');
	let forPlayer = $state(['maya']);
	let dialog = $state();
	let opener = null;

	const firstName = $derived((players.find((p) => p.id === forPlayer[0])?.name ?? '').split(' ')[0]);

	$effect(() => {
		if (open) {
			opener = document.activeElement;
			dialog?.focus();
		} else {
			step = 1;
			file = null;
			opener?.focus?.();
			opener = null;
		}
	});

	// close on Esc
	function keydown(event) {
		if (open && event.key === 'Escape') {
			onclose?.();
		}
	}

	// close when the dim background is clicked
	function backdropClick(event) {
		if (event.target === event.currentTarget) {
			onclose?.();
		}
	}

	// take the chosen file to step 2
	function fileChosen(event) {
		const picked = event.target.files[0];
		if (!picked) {
			return;
		}
		file = picked;
		name = picked.name.replace(/\.[^.]+$/, '');
		step = 2;
		event.target.value = '';
	}

	// file size as text
	function sizeText(bytes) {
		return bytes > 1e9 ? `${(bytes / 1e9).toFixed(1)} GB` : `${Math.round(bytes / 1e6)} MB`;
	}
</script>

<svelte:window onkeydown={keydown} />

{#if open}
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
	<div class="backdrop" onclick={backdropClick}>
		<div class="dialog" role="dialog" aria-modal="true" aria-labelledby="upload-title" tabindex="-1" bind:this={dialog}>
			<button type="button" class="close" aria-label="Close" onclick={() => onclose?.()}>
				<Icon name="close" size={18} />
			</button>

			<ol class="stepper flex items-center gap-4">
				{#each steps as label, i}
					<li class="flex items-center gap-2" aria-current={step === i + 1 ? 'step' : undefined}>
						<span class="dot" class:on={step >= i + 1}>{i + 1}</span>
						<span class="step-label" class:on={step === i + 1}>{label}</span>
					</li>
				{/each}
			</ol>

			{#if step === 1}
				<h2 id="upload-title" class="title">Upload a match</h2>
				<div class="drop flex flex-col items-center gap-2">
					<Icon name="upload" size={32} />
					<p class="drop-main">Drag your match video here</p>
					<p class="drop-or">or</p>
					<label class="btn btn-primary choose">
						Choose file
						<input class="hidden-input" type="file" accept=".mp4,video/mp4" onchange={fileChosen} />
					</label>
				</div>
				<ul class="reqs">
					<li>MP4 video, up to 9 hours</li>
					<li>Filmed from behind one baseline, whole court in view</li>
					<li>You can save up to 5 matches</li>
				</ul>
			{:else}
				<h2 id="upload-title" class="title">Match details</h2>
				{#if isCoach}
					<p class="field-label">Which player is this for?</p>
					<div class="mb-4">
						<PlayerPicker selected={forPlayer} onchange={(ids) => (forPlayer = ids)} />
					</div>
				{/if}
				<div class="file-row flex items-center gap-3">
					<span class="tag mp4">MP4</span>
					<span class="file-name">{file?.name}</span>
					<span class="file-size">{file ? sizeText(file.size) : ''}</span>
				</div>
				<label class="field-label" for="match-name">Match name</label>
				<input id="match-name" class="input" type="text" bind:value={name} />
				<label class="field-label" for="match-date">Date played</label>
				<input id="match-date" class="input" type="date" bind:value={date} />
				<p class="field-label">Court surface</p>
				<div class="flex gap-2">
					{#each surfaces as option}
						<button type="button" class="seg-btn" aria-pressed={surface === option} onclick={() => (surface = option)}>{option}</button>
					{/each}
				</div>
				<p class="field-label">Match type</p>
				<div class="flex gap-2">
					{#each types as option}
						<button type="button" class="seg-btn" aria-pressed={type === option} onclick={() => (type = option)}>{option}</button>
					{/each}
				</div>
				<div class="actions flex justify-end gap-2">
					<button type="button" class="btn btn-outline" onclick={() => (step = 1)}>Back</button>
					<button type="button" class="btn btn-primary" disabled title="Coming soon">
						{isCoach && firstName ? `Upload for ${firstName}` : 'Upload match'}
					</button>
				</div>
			{/if}
		</div>
	</div>
{/if}

<style>
	.backdrop {
		position: fixed;
		inset: 0;
		z-index: 50;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 24px;
		background: color-mix(in srgb, var(--ink) 35%, transparent);
	}
	.dialog {
		position: relative;
		width: 600px;
		max-width: 100%;
		max-height: 100%;
		overflow-y: auto;
		padding: 28px 32px 32px;
		background: var(--white);
		border-radius: var(--radius);
		color: var(--ink);
		outline: none;
	}
	.close {
		position: absolute;
		top: 16px;
		right: 16px;
		display: grid;
		place-items: center;
		width: 32px;
		height: 32px;
		border-radius: 8px;
		color: var(--muted);
		cursor: pointer;
	}
	.close:hover {
		background: var(--surface);
	}
	.close:focus-visible,
	.seg-btn:focus-visible,
	.input:focus-visible,
	.choose:focus-within {
		outline: 2px solid var(--court);
		outline-offset: 2px;
	}
	.stepper {
		font-size: 12px;
		color: var(--muted);
		margin-bottom: 20px;
	}
	.dot {
		display: grid;
		place-items: center;
		width: 20px;
		height: 20px;
		border-radius: 50%;
		background: var(--surface);
		font-size: 11px;
		font-weight: 600;
	}
	.dot.on {
		background: var(--ink);
		color: var(--white);
	}
	.step-label.on {
		color: var(--ink);
		font-weight: 600;
	}
	.title {
		font-family: var(--font-display);
		font-size: 30px;
		font-weight: 400;
		letter-spacing: -0.02em;
		margin-bottom: 18px;
	}
	.drop {
		padding: 36px 24px;
		border: 1.5px dashed var(--sage);
		border-radius: var(--radius);
		background: var(--surface);
		text-align: center;
	}
	.drop-main {
		font-size: 16px;
		font-weight: 500;
	}
	.drop-or {
		font-size: 12px;
		color: var(--muted);
	}
	.choose {
		position: relative;
	}
	.hidden-input {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		opacity: 0;
	}
	.reqs {
		margin-top: 18px;
		padding-left: 18px;
		list-style: disc;
		font-size: 13px;
		color: var(--muted);
		line-height: 1.8;
	}
	.file-row {
		padding: 10px 14px;
		margin-bottom: 8px;
		border-radius: var(--radius);
		background: var(--surface);
		font-size: 14px;
	}
	.mp4 {
		background: var(--ink);
		color: var(--white);
	}
	.file-name {
		flex: 1;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.file-size {
		color: var(--muted);
		font-size: 12.5px;
	}
	.field-label {
		display: block;
		margin: 14px 0 6px;
		font-size: 10.5px;
		font-weight: 600;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--muted);
	}
	.input {
		width: 100%;
		height: 40px;
		padding: 0 12px;
		border-radius: var(--radius);
		background: var(--white);
		box-shadow: inset 0 0 0 1px var(--line);
		font-size: 14px;
	}
	.seg-btn {
		height: 36px;
		padding: 0 18px;
		border-radius: var(--radius);
		background: var(--surface);
		font-size: 13.5px;
		font-weight: 500;
		cursor: pointer;
	}
	.seg-btn[aria-pressed='true'] {
		background: var(--ink);
		color: var(--white);
	}
	.actions {
		margin-top: 24px;
	}
	.btn:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}
</style>
