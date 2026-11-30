const KEY = 'demo';

export const demo = $state({ on: savedDemo() });

function savedDemo() {
	try {
		return localStorage.getItem(KEY) === 'on';
	} catch {
		return false;
	}
}

export function toggleDemo() {
	demo.on = !demo.on;
	try {
		localStorage.setItem(KEY, demo.on ? 'on' : 'off');
	} catch {
		return;
	}
}
