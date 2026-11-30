<script>
	import { theme } from '$lib/analysis/highcharts.js';

	let { options, height = 220, label } = $props();

	let el;

	$effect(() => {
		const Highcharts = theme();
		const chart = Highcharts.chart(el, Highcharts.merge(options, { chart: { height } }));
		const observer = new ResizeObserver(() => chart.reflow());
		observer.observe(el);
		return () => {
			observer.disconnect();
			chart.destroy();
		};
	});
</script>

<div class="chart" bind:this={el} role="figure" aria-label={label}></div>

<style>
	.chart {
		width: 100%;
		min-width: 0;
		margin-top: 12px;
	}
</style>
