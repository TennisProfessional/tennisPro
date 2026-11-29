export const tip = $state({ show: false, x: 0, y: 0, title: '', lines: [] });

export function showTip(e, title, lines = []) {
	Object.assign(tip, { show: true, x: e.clientX, y: e.clientY, title, lines });
}

export function hideTip() {
	tip.show = false;
}
