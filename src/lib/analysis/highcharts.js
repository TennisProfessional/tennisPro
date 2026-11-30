import Highcharts from 'highcharts';
import 'highcharts/modules/accessibility';

// highcharts writes colours into svg attributes, where css vars don't work
export function token(name) {
	return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

let themed = false;

export function theme() {
	if (themed) return Highcharts;
	themed = true;
	const line = token('--color-line');
	const muted = token('--color-ink-3');
	const label = { color: muted, fontSize: '11px' };
	Highcharts.setOptions({
		chart: {
			backgroundColor: 'transparent',
			spacing: [12, 4, 4, 0],
			style: { fontFamily: 'Onest, ui-sans-serif, system-ui, sans-serif' }
		},
		title: { text: null },
		credits: { enabled: false },
		legend: { enabled: false },
		exporting: { enabled: false },
		xAxis: { lineColor: line, tickLength: 0, labels: { style: label } },
		yAxis: {
			title: { text: null },
			gridLineColor: line,
			gridLineDashStyle: 'Dash',
			labels: { style: label }
		},
		tooltip: {
			backgroundColor: token('--color-ink'),
			borderWidth: 0,
			borderRadius: 5,
			shadow: false,
			padding: 10,
			style: { color: '#d5dad3', fontSize: '12px' }
		},
		plotOptions: {
			series: { animation: { duration: 500 } },
			column: { borderWidth: 0, borderRadius: 4, groupPadding: 0.12, pointPadding: 0.06 },
			bar: { borderWidth: 0 }
		}
	});
	return Highcharts;
}
