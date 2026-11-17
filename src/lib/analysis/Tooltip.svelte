<script>
	import { tip } from './tip.svelte.js';
</script>

{#if tip.show}
	<div class="tip" style="left: {tip.x}px; top: {tip.y}px" role="status">
		<b>{tip.title}</b>
		{#each tip.lines as line}<span>{line}</span>{/each}
	</div>
{/if}

<style>
	.tip {
		position: fixed;
		z-index: 50;
		transform: translate(-50%, calc(-100% - 12px));
		display: flex;
		flex-direction: column;
		gap: 2px;
		padding: 7px 10px;
		border: 1px solid rgb(240 235 221 / 0.15);
		border-radius: 8px;
		background: #0a1a11;
		color: var(--color-chalk-2);
		font-size: 12px;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
		pointer-events: none;
	}
	b {
		color: var(--color-chalk);
		font-weight: 600;
	}
</style>
