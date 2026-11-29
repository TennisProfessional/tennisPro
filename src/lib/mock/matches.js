export const SHOT_TYPES = ['forehand', 'backhand', 'serve', 'volley'];
export const COURT = { w: 10.97, l: 23.77 };

function rng(seed) {
	let s = seed >>> 0;
	return () => {
		s = (s * 1664525 + 1013904223) >>> 0;
		return s / 2 ** 32;
	};
}

export const matches = [];

export function analysisFor(id) {
	const match = matches.find((m) => m.id === id) ?? matches.find((m) => m.status === 'ready');
	const rand = rng([...match.id].reduce((a, c) => a * 31 + c.charCodeAt(0), 7));

	const rallies = [];
	let t = 20;
	const count = Math.max(8, Math.round(match.duration / 32));
	for (let i = 0; i < count; i++) {
		const shots = Math.min(24, 1 + Math.floor(-Math.log(1 - rand()) * 3.2));
		const duration = shots * (1.1 + rand() * 0.5);
		rallies.push({
			n: i + 1,
			start: t,
			duration,
			shots,
			server: i % 2 ? 'far' : 'near',
			ended: ['winner', 'error', 'error', 'unforced', 'unknown'][Math.floor(rand() * 5)],
			wonBy: rand() < 0.53 ? 'near' : 'far'
		});
		t += duration + 18 + rand() * 20;
	}

	const mix = (bias) => {
		const raw = { forehand: 40 + bias * 8, backhand: 28 - bias * 4, serve: 22, volley: 6 + rand() * 6 };
		const total = Object.values(raw).reduce((a, b) => a + b, 0);
		return Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, v / total]));
	};
	const totalShots = rallies.reduce((a, r) => a + r.shots, 0);

	const bounces = Array.from({ length: 140 }, () => {
		const type = SHOT_TYPES[Math.floor(rand() ** 1.4 * 4)];
		const far = rand() < 0.5;
		const deep = type === 'serve' ? 5.2 + rand() * 1.2 : 1 + rand() ** 0.7 * 9.5;
		return {
			type,
			x: type === 'serve' ? 1.4 + rand() * 4 + (rand() < 0.5 ? 0 : 4.1) : 0.6 + rand() * 9.8,
			y: far ? 11.885 - deep : 11.885 + deep,
			speed: Math.round(type === 'serve' ? 140 + rand() * 50 : 80 + rand() * 50)
		};
	});

	const heat = (near) => {
		const cols = 10, rows = 12, out = [];
		for (let r = 0; r < rows; r++)
			for (let c = 0; c < cols; c++) {
				const baseline = near ? r / (rows - 1) : 1 - r / (rows - 1);
				const center = 1 - Math.abs(c - 4.5) / 5;
				out.push({ r, c, v: Math.min(1, baseline ** 2.2 * center ** 1.3 * 1.3 + rand() * 0.08) });
			}
		return { cols, rows, cells: out };
	};

	const block = 300;
	const momentum = Array.from({ length: Math.ceil(match.duration / block) }, (_, i) => {
		const inBlock = rallies.filter((r) => r.start >= i * block && r.start < (i + 1) * block);
		return { t: i * block, near: inBlock.filter((r) => r.wonBy === 'near').length, far: inBlock.filter((r) => r.wonBy === 'far').length };
	});

	const side = (who) => {
		const won = rallies.filter((r) => r.wonBy === who);
		const lost = rallies.filter((r) => r.wonBy !== who);
		return {
			won: won.length,
			winners: won.filter((r) => r.ended === 'winner').length,
			unforced: lost.filter((r) => r.ended === 'unforced').length,
			firstServe: Math.round(55 + rand() * 20),
			shotSpeed: Math.round(88 + rand() * 18),
			netPoints: Math.round(rallies.length * (0.05 + rand() * 0.1))
		};
	};
	const h2h = { near: side('near'), far: side('far') };

	const lengths = new Array(10).fill(0);
	for (const r of rallies) lengths[Math.min(9, r.shots - 1)]++;

	return {
		match,
		summary: {
			rallies: rallies.length,
			shots: totalShots,
			avgRally: totalShots / rallies.length,
			longestRally: Math.max(...rallies.map((r) => r.shots)),
			serveSpeed: Math.round(160 + rand() * 15),
			distance: { near: +(1.8 + rand() * 1.2).toFixed(1), far: +(1.6 + rand() * 1.2).toFixed(1) }
		},
		quality: { ball: 0.65, near: 0.75, far: 0.96, hits: 0.88 },
		players: {
			near: { label: 'You (near side)', mix: mix(1), heat: heat(true), won: rallies.filter((r) => r.wonBy === 'near').length },
			far: { label: 'Opponent (far side)', mix: mix(-1), heat: heat(false), won: rallies.filter((r) => r.wonBy === 'far').length }
		},
		depth: {
			near: { short: 0.22, mid: 0.41, deep: 0.37 },
			far: { short: 0.31, mid: 0.43, deep: 0.26 }
		},
		lengths,
		momentum,
		h2h,
		rallies,
		bounces
	};
}

export function clock(s) {
	const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = Math.floor(s % 60);
	const mm = String(m).padStart(h ? 2 : 1, '0'), ss = String(sec).padStart(2, '0');
	return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export const players = [];

export function getPlayer(id) {
	return players.find((p) => p.id === id);
}

export const whatsNew = [];

export const needsAttention = [];

const accountCard = { kind: 'ready', tag: 'Done', title: 'Create your account', text: "You're signed in and ready to go.", progress: 100 };

export const gettingStarted = [
	accountCard,
	{ kind: 'processing', tag: 'Next', title: 'Upload your first match', text: 'An MP4 filmed from behind one baseline works best.', action: 'Upload match' },
	{ kind: 'note', tag: 'Then', title: 'See your analysis', text: 'Rallies, shots and court position, about 10 minutes after uploading.', action: "What you'll see" }
];

export const gettingStartedUploaded = [
	accountCard,
	{ kind: 'ready', tag: 'Done', title: 'Upload your first match', text: 'Your match is saved in your library.', progress: 100 },
	{ kind: 'processing', tag: 'Next', title: 'See your analysis', text: 'Rallies, shots and court position, once your match is analyzed.', action: "What you'll see" }
];

export const coachGettingStarted = [
	accountCard,
	{ kind: 'processing', tag: 'Next', title: 'Share your coach code', text: 'Players enter it in their Account settings to join you.', action: 'See players' },
	{ kind: 'note', tag: 'Then', title: "See your players' matches", text: 'Watch the videos your players upload.', action: 'Open library' }
];

export const coachNotes = [];

export const homeStats = {
	player: [['Matches analyzed', '0'], ['Court time', '0m'], ['Rallies tracked', '0'], ['Shots tracked', '0'], ['Longest rally', '—']],
	coach: [['Players', '0'], ['Matches analyzed', '0'], ['Avg rallies won', '—'], ['Notes sent', '0'], ['New this week', '0']]
};
