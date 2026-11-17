<svelte:options namespace="svg" />

<script>
	// Top-down court in meters, inside a viewBox like "-1.5 -1.5 13.97 26.77"
	let { half = null } = $props();
	const W = 10.97, L = 23.77, alley = 1.37, svc = 6.4, net = L / 2;
</script>

<g class="lines" fill="none">
	<rect x="0" y={half === 'near' ? net : 0} width={W} height={half ? net : L} />
	<line x1={alley} y1="0" x2={alley} y2={L} />
	<line x1={W - alley} y1="0" x2={W - alley} y2={L} />
	<line x1={alley} y1={net - svc} x2={W - alley} y2={net - svc} />
	<line x1={alley} y1={net + svc} x2={W - alley} y2={net + svc} />
	<line x1={W / 2} y1={net - svc} x2={W / 2} y2={net + svc} />
	{#if !half}<line class="net" x1="-0.6" y1={net} x2={W + 0.6} y2={net} />{/if}
</g>

<style>
	.lines {
		stroke: #fff;
		stroke-width: 0.12;
	}
	.net {
		stroke: var(--color-ink);
		stroke-width: 0.12;
	}
</style>
