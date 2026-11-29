import { rng } from '$lib/mock/matches.js';

const SEED = 2026;
const NET_Y = 11.885;
const CENTER_X = 5.485;
const BASELINE = { you: 23.77, opp: 0 };
const BACK = { you: 1, opp: -1 };
const POINTS_PER_GAME = 6;
const WIN_CHANCE = 0.53;
const FIRST_SERVE_CHANCE = 0.62;
const ERRORS = [['forced', 0.43], ['unforced', 0.57]];
const TYPES = [['forehand', 0.58], ['backhand', 0.37], ['volley', 0.05]];
const ZONES = [[[1.5, 6.4], 0.25], [[6.4, 8.89], 0.43], [[8.89, 11.4], 0.32]];
const SERVE_ZONE = [3.5, 6.2];
const STEP_TIME = 0.5;
const MAX_STEP = 2.4;

// fills only the records that are missing, the same way on every load
export function fillWithSample(records) {
	const rand = rng(SEED);
	const results = records.results ?? makeResults(records.rallies, rand);
	const serves = records.serves ?? makeServes(results, rand);
	const shots = records.shots ?? makeShots(records.rallies, results, serves, rand);
	const bounces = records.bounces ?? makeBounces(records.rallies, shots, results, rand);
	const positions = records.positions ?? makePositions(records.rallies, shots, bounces, rand);
	const tracking = {
		you: 0.75 + rand() * 0.2,
		opp: 0.7 + rand() * 0.25,
		hits: 0.8 + rand() * 0.15,
		...records.tracking
	};
	return { ...records, results, shots, bounces, positions, serves, tracking };
}

function pickWeighted(list, rand) {
	let roll = rand();
	for (const [value, chance] of list) {
		if (roll < chance) {
			return value;
		}
		roll -= chance;
	}
	return list[list.length - 1][0];
}

function between(range, rand) {
	return range[0] + rand() * (range[1] - range[0]);
}

function other(player) {
	return player === 'you' ? 'opp' : 'you';
}

// the server changes every game; a winner is hit by the point winner, an error by the loser
function makeResults(rallies, rand) {
	return rallies.map((rally, i) => {
		const server = Math.floor(i / POINTS_PER_GAME) % 2 === 0 ? 'you' : 'opp';
		const lastHitter = rally.shots % 2 === 1 ? server : other(server);
		const wonBy = rand() < WIN_CHANCE ? 'you' : 'opp';
		const ended = lastHitter === wonBy ? 'winner' : pickWeighted(ERRORS, rand);
		return { rally: rally.n, wonBy, ended, server };
	});
}

// each player's 1st serve % is pulled back toward the average, so it stays realistic
function makeServes(results, rand) {
	const made = { you: [], opp: [] };
	return results.map((result) => {
		const own = made[result.server];
		const rate = own.length > 0 ? own.filter(Boolean).length / own.length : FIRST_SERVE_CHANCE;
		const first = rand() < FIRST_SERVE_CHANCE + (FIRST_SERVE_CHANCE - rate);
		own.push(first);
		return { rally: result.rally, player: result.server, first, in: true };
	});
}

function shotTimes(rally) {
	if (rally.hitTimes && rally.hitTimes.length === rally.shots) {
		return rally.hitTimes;
	}
	if (rally.shots === 1) {
		return [rally.start];
	}
	return Array.from({ length: rally.shots }, (_, k) => rally.start + (rally.duration * k) / (rally.shots - 1));
}

function shotSpeed(type, firstServe, rand) {
	if (type === 'serve') {
		return firstServe ? between([172, 196], rand) : between([138, 152], rand);
	}
	if (type === 'volley') {
		return between([60, 85], rand);
	}
	return between([100, 130], rand);
}

function makeShots(rallies, results, serves, rand) {
	const shots = [];
	for (const rally of rallies) {
		let player = results.find((r) => r.rally === rally.n).server;
		const serve = serves.find((s) => s.rally === rally.n);
		const times = shotTimes(rally);
		for (let k = 0; k < times.length; k++) {
			const type = k === 0 ? 'serve' : pickWeighted(TYPES, rand);
			const speed = shotSpeed(type, !serve || serve.first, rand);
			shots.push({ time: times[k], rally: rally.n, player, type, speed: Math.round(speed) });
			player = other(player);
		}
	}
	return shots;
}

// serves land in the service box on the diagonal, other shots short, mid or deep
function bounceSpot(shot, rallyIndex, rand) {
	let x;
	let d;
	if (shot.type === 'serve') {
		d = between(SERVE_ZONE, rand);
		x = rallyIndex % 2 === 0 ? between([1.6, 4], rand) : between([4, 6.9], rand);
		if (shot.player === 'opp') {
			x = 10.97 - x;
		}
	} else {
		d = between(pickWeighted(ZONES, rand), rand);
		x = between([0.8, 10.2], rand);
	}
	return { x, y: shot.player === 'you' ? NET_Y - d : NET_Y + d };
}

// every shot lands except the last one, which only lands when it was a winner
function makeBounces(rallies, shots, results, rand) {
	const bounces = [];
	rallies.forEach((rally, i) => {
		const own = shots.filter((s) => s.rally === rally.n);
		const winner = results.find((r) => r.rally === rally.n).ended === 'winner';
		own.forEach((shot, k) => {
			const next = own[k + 1];
			if (!next && !winner) {
				return;
			}
			const time = next ? (shot.time + next.time) / 2 : shot.time + 0.6;
			bounces.push({ time, rally: rally.n, ...bounceSpot(shot, i, rand) });
		});
	});
	return bounces;
}

// where a player heads: to the ball, back to the middle after hitting, or in to volley
function goalFor(player, shot, bounce, volleyLater, at, rand) {
	if (player === 'you' && volleyLater) {
		return { x: at.x, y: NET_Y + between([1.5, 2.8], rand) * BACK[player] };
	}
	if (shot.player === player) {
		return { x: CENTER_X + between([-1, 1], rand), y: BASELINE[player] + between([0.6, 1.6], rand) * BACK[player] };
	}
	if (bounce) {
		return { x: bounce.x, y: bounce.y + between([1, 2.5], rand) * BACK[player] };
	}
	return at;
}

function makePositions(rallies, shots, bounces, rand) {
	const positions = [];
	for (const rally of rallies) {
		const own = shots.filter((s) => s.rally === rally.n);
		const lands = bounces.filter((b) => b.rally === rally.n);
		const server = own[0].player;
		const at = {
			[server]: { x: CENTER_X + 0.8, y: BASELINE[server] + 0.3 * BACK[server] },
			[other(server)]: { x: CENTER_X - 3, y: BASELINE[other(server)] + 1.5 * BACK[other(server)] }
		};
		for (let t = rally.start; t <= rally.start + rally.duration; t += STEP_TIME) {
			const k = own.findLastIndex((s) => s.time <= t);
			for (const player of ['you', 'opp']) {
				const volleyLater = own.slice(k + 1).some((s) => s.player === player && s.type === 'volley');
				const goal = k < 0 ? at[player] : goalFor(player, own[k], lands[k], volleyLater, at[player], rand);
				at[player] = stepToward(at[player], goal, player, rand);
				positions.push({ time: t, player, x: at[player].x, y: at[player].y });
			}
		}
	}
	return positions;
}

// move part of the way to the goal, no faster than a player can run, staying on their own half
function stepToward(at, goal, player, rand) {
	let dx = goal.x - at.x;
	let dy = goal.y - at.y;
	const dist = Math.hypot(dx, dy);
	if (dist > MAX_STEP) {
		dx = (dx * MAX_STEP) / dist;
		dy = (dy * MAX_STEP) / dist;
	}
	const x = Math.min(11.8, Math.max(-0.8, at.x + dx * 0.8 + between([-0.15, 0.15], rand)));
	let y = at.y + dy * 0.8 + between([-0.15, 0.15], rand);
	if (player === 'you') {
		y = Math.min(26.5, Math.max(NET_Y + 0.8, y));
	} else {
		y = Math.max(-2.7, Math.min(NET_Y - 0.8, y));
	}
	return { x, y };
}
