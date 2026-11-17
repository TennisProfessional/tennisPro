<script>
	// Stand-in for a video frame: broadcast-angle court, no footage yet
	let { label = '', overlay = false, children } = $props();
</script>

<div class="frame">
	<svg viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
		<defs>
			<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
				<stop offset="0" stop-color="#0e2418" />
				<stop offset="1" stop-color="#1d4a30" />
			</linearGradient>
		</defs>
		<rect width="160" height="90" fill="url(#sky)" />
		<polygon points="50,14 110,14 140,84 20,84" fill="#245a3a" opacity="0.55" />
		<g fill="none" stroke="rgb(240 235 221 / 0.35)" stroke-width="0.5">
			<polygon points="50,14 110,14 140,84 20,84" />
			<line x1="57.5" y1="14" x2="41" y2="84" />
			<line x1="102.5" y1="14" x2="119" y2="84" />
			<line x1="55" y1="30" x2="105" y2="30" />
			<line x1="47" y1="64" x2="113" y2="64" />
			<line x1="80" y1="30" x2="80" y2="64" />
		</g>
		<line x1="34" y1="44" x2="126" y2="44" stroke="rgb(240 235 221 / 0.7)" stroke-width="0.9" />
		{#if overlay}
			<rect x="74" y="8" width="8" height="12" fill="none" stroke="#3d84cc" stroke-width="0.5" stroke-dasharray="1.2 0.8" />
			<rect x="88" y="62" width="11" height="18" fill="none" stroke="#d0683c" stroke-width="0.5" stroke-dasharray="1.2 0.8" />
			{#each [[93, 64, 0.25], [90, 55, 0.35], [87, 46, 0.5], [85, 38, 0.65], [83, 31, 0.8], [81, 25, 1]] as [x, y, o]}
				<circle cx={x} cy={y} r="1" fill="#d4f04a" opacity={o} />
			{/each}
		{/if}
	</svg>
	{#if label}<span class="label">{label}</span>{/if}
	{@render children?.()}
</div>

<style>
	.frame {
		position: relative;
		aspect-ratio: 16 / 9;
		overflow: hidden;
		border-radius: inherit;
		background: #0e2418;
	}
	svg {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
	}
	.label {
		position: absolute;
		left: 10px;
		top: 10px;
		padding: 3px 7px;
		border-radius: 6px;
		background: rgb(0 0 0 / 0.45);
		color: var(--color-chalk-2);
		font-size: 10px;
		letter-spacing: 1.6px;
		text-transform: uppercase;
	}
</style>
