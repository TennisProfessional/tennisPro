import { COURT, clock } from '$lib/mock/matches.js';

const NET_Y = 11.885;
const BLOCK = 300;
const HEAT_COLS = 10;
const HEAT_ROWS = 12;
const NET_ZONE = 3;
const JUMP_DISTANCE = 3;
const JUMP_TIME = 1;
const SHORT_ZONE = 6.4;
const MID_ZONE = 8.89;
const MAX_BREAK = 90;
const BREAK_RULE = 25;
const SHORT_SHOTS = 3;
const PRO_BAND = [1.2, 1.35];
const PRO_TEMPO = 1.3;
const TEMPO_BINS = [0.5, 1, 1.5, 2, 2.5, 3];
const MAX_LINES = 3;
const TOP_COUNT = 3;

// names of ready-made numbers the pipeline can send in records.stats
const PIPELINE = { distance: 'distance', depth: 'depth', heat: 'heat', netPoints: 'netPoints' };

export function buildCharts(records) {
	const { match, rallies, results, shots, bounces } = records;
	const tracking = records.tracking ?? {};
	const lengths = lengthsFor(rallies);
	const momentum = momentumFor(rallies, results, match.duration);
	const betweenPoints = betweenPointsFor(rallies);
	const tempo = tempoFor(rallies);
	const ballInPlay = shareOf(rallies.reduce((a, r) => a + r.duration, 0), match.duration);
	const players = {
		near: playerFor('you', 'You', records),
		far: playerFor('opp', 'Opponent', records)
	};
	const quality = {
		ball: tracking.ball ?? null,
		near: tracking.you ?? null,
		far: tracking.opp ?? null,
		hits: tracking.hits ?? null
	};
	const facts = { rallies, lengths, momentum, players, betweenPoints, tempo, ballInPlay, duration: match.duration };
	return {
		match,
		duration: match.duration,
		summary: summary(records),
		quality,
		players,
		depth: depthFor(shots, bounces, records.stats),
		lengths,
		momentum,
		h2h: { near: h2hFor('you', records), far: h2hFor('opp', records) },
		rallies: rallyList(rallies, results),
		bounces: bounceList(shots, bounces),
		ballInPlay,
		betweenPoints,
		tempo,
		lengthVsTime: rallies.map((r) => ({ n: r.n, shots: r.shots, duration: r.duration })),
		topRallies: topRallies(rallies),
		standOut: {
			lines: standOut(facts),
			note: quality.ball === null ? 'These numbers are estimates.' : `Ball tracked ${pct(quality.ball)} of the clip, so these numbers are estimates.`
		}
	};
}

function fromPipeline(stats, name) {
	return stats ? stats[PIPELINE[name]] ?? null : null;
}

// a 0–1 share, or null when the total is zero or not a number
function shareOf(part, total) {
	if (!(total > 0)) {
		return null;
	}
	return Math.min(1, Math.max(0, part / total));
}

function pct(value) {
	return `${Math.round(value * 100)}%`;
}

function round(value, places) {
	return +value.toFixed(places);
}

function summary(records) {
	const { rallies, shots, positions, stats } = records;
	const total = rallies.reduce((a, r) => a + r.shots, 0);
	const serveSpeeds = shots ? shots.filter((s) => s.type === 'serve' && s.speed != null).map((s) => s.speed) : [];
	return {
		rallies: rallies.length,
		shots: total,
		avgRally: rallies.length > 0 ? total / rallies.length : 0,
		longestRally: Math.max(0, ...rallies.map((r) => r.shots)),
		serveSpeed: serveSpeeds.length > 0 ? Math.max(...serveSpeeds) : null,
		distance: distanceFor(positions, stats),
		estimated: true
	};
}

function distanceFor(positions, stats) {
	// data check
	const given = fromPipeline(stats, 'distance');
	if (given) {
		return { near: given.you, far: given.opp };
	}
	if (!positions) {
		return null;
	}
	return { near: distanceKm(positions, 'you'), far: distanceKm(positions, 'opp') };
}

// steps over 3 m in under a second are tracking jumps, so they are skipped
function distanceKm(positions, player) {
	const own = positions.filter((p) => p.player === player).sort((a, b) => a.time - b.time);
	let meters = 0;
	for (let i = 1; i < own.length; i++) {
		const step = Math.hypot(own[i].x - own[i - 1].x, own[i].y - own[i - 1].y);
		const dt = own[i].time - own[i - 1].time;
		if (step > JUMP_DISTANCE && dt < JUMP_TIME) {
			continue;
		}
		meters += step;
	}
	return round(meters / 1000, 1);
}

function playerFor(player, label, records) {
	const { shots, positions, results, stats } = records;
	return {
		label,
		mix: shots ? mixFor(shots.filter((s) => s.player === player)) : null,
		heat: heatFor(positions, player, stats),
		won: results ? results.filter((r) => r.wonBy === player).length : null
	};
}

// shot types we don't chart, like smash, are left out
function mixFor(shots) {
	const mix = { forehand: 0, backhand: 0, serve: 0, volley: 0 };
	let counted = 0;
	for (const shot of shots) {
		if (shot.type in mix) {
			mix[shot.type]++;
			counted++;
		}
	}
	if (counted === 0) {
		return null;
	}
	for (const type of Object.keys(mix)) {
		mix[type] = mix[type] / counted;
	}
	return mix;
}

function heatFor(positions, player, stats) {
	// data check
	const given = fromPipeline(stats, 'heat');
	if (given) {
		return given[player];
	}
	if (!positions) {
		return null;
	}
	return heatGrid(positions.filter((p) => p.player === player), player);
}

// each player is drawn on their own half of the court
function heatGrid(positions, player) {
	const cw = (COURT.w + 3) / HEAT_COLS;
	const ch = (COURT.l / 2 + 1.5) / HEAT_ROWS;
	const counts = new Array(HEAT_ROWS * HEAT_COLS).fill(0);
	for (const p of positions) {
		let row;
		if (player === 'you') {
			const y = p.y < COURT.l / 2 ? COURT.l - p.y : p.y;
			row = Math.floor((y - COURT.l / 2) / ch);
		} else {
			const y = p.y > COURT.l / 2 ? COURT.l - p.y : p.y;
			row = Math.floor((y + 1.5) / ch);
		}
		const col = Math.floor((p.x + 1.5) / cw);
		const r = Math.min(HEAT_ROWS - 1, Math.max(0, row));
		const c = Math.min(HEAT_COLS - 1, Math.max(0, col));
		counts[r * HEAT_COLS + c]++;
	}
	const max = Math.max(1, ...counts);
	const cells = counts.map((count, i) => ({ r: Math.floor(i / HEAT_COLS), c: i % HEAT_COLS, v: count / max }));
	return { cols: HEAT_COLS, rows: HEAT_ROWS, cells };
}

// the pipeline may say who hit the ball to this bounce, otherwise use the last shot before it
function shotFor(bounce, shots) {
	// data check
	if (bounce.player && bounce.type) {
		return { player: bounce.player, type: bounce.type, speed: bounce.speed ?? null };
	}
	return shots ? shotBefore(bounce, shots) : null;
}

// the shot that sent the ball to this bounce is the last one before it in the same rally
function shotBefore(bounce, shots) {
	let last = null;
	for (const shot of shots) {
		if (shot.rally === bounce.rally && shot.time <= bounce.time) {
			last = shot;
		}
	}
	return last;
}

function zoneOf(bounce) {
	const d = Math.abs(bounce.y - NET_Y);
	if (d < SHORT_ZONE) {
		return 'short';
	}
	if (d <= MID_ZONE) {
		return 'mid';
	}
	return 'deep';
}

function depthFor(shots, bounces, stats) {
	// data check
	const given = fromPipeline(stats, 'depth');
	if (given) {
		return { near: given.you, far: given.opp };
	}
	if (!bounces) {
		return null;
	}
	const counts = {
		you: { short: 0, mid: 0, deep: 0 },
		opp: { short: 0, mid: 0, deep: 0 }
	};
	for (const bounce of bounces) {
		const shot = shotFor(bounce, shots);
		if (shot) {
			if (counts[shot.player]) {
				counts[shot.player][zoneOf(bounce)]++;
			}
		}
	}
	return { near: sharesOf(counts.you), far: sharesOf(counts.opp) };
}

function sharesOf(counts) {
	const total = counts.short + counts.mid + counts.deep;
	if (total === 0) {
		return null;
	}
	return { short: counts.short / total, mid: counts.mid / total, deep: counts.deep / total };
}

function bounceList(shots, bounces) {
	if (!bounces) {
		return null;
	}
	const list = [];
	for (const bounce of bounces) {
		const shot = shotFor(bounce, shots);
		if (shot) {
			list.push({ type: shot.type, x: bounce.x, y: bounce.y, speed: shot.speed });
		}
	}
	return list;
}

function lengthsFor(rallies) {
	const lengths = new Array(10).fill(0);
	for (const rally of rallies) {
		lengths[Math.min(Math.max(rally.shots - 1, 0), 9)]++;
	}
	return lengths;
}

// rallies won in each 5-minute block, only when the match is long enough to have two blocks
function momentumFor(rallies, results, duration) {
	if (!results || duration < 2 * BLOCK) {
		return null;
	}
	const blocks = [];
	for (let i = 0; i < Math.ceil(duration / BLOCK); i++) {
		blocks.push({ t: i * BLOCK, near: 0, far: 0 });
	}
	for (const rally of rallies) {
		const result = results.find((r) => r.rally === rally.n);
		const block = blocks[Math.floor(rally.start / BLOCK)];
		if (!result || !block) {
			continue;
		}
		if (result.wonBy === 'you') {
			block.near++;
		} else {
			block.far++;
		}
	}
	return blocks;
}

function h2hFor(player, records) {
	const { rallies, results, shots, positions, serves, stats } = records;
	const won = results ? results.filter((r) => r.wonBy === player) : null;
	const lost = results ? results.filter((r) => r.wonBy !== player) : null;
	const ownServes = serves ? serves.filter((s) => s.player === player) : [];
	const ownShots = shots ? shots.filter((s) => s.player === player && s.speed != null) : [];
	return {
		won: won ? won.length : null,
		winners: won ? won.filter((r) => r.ended === 'winner').length : null,
		unforced: lost ? lost.filter((r) => r.ended === 'unforced').length : null,
		firstServe: ownServes.length > 0 ? Math.round((ownServes.filter((s) => s.first).length / ownServes.length) * 100) : null,
		shotSpeed: ownShots.length > 0 ? Math.round(ownShots.reduce((a, s) => a + s.speed, 0) / ownShots.length) : null,
		netPoints: netPointsFor(rallies, positions, player, stats)
	};
}

function netPointsFor(rallies, positions, player, stats) {
	// data check
	const given = fromPipeline(stats, 'netPoints');
	if (given) {
		return given[player];
	}
	if (!positions) {
		return null;
	}
	return netPoints(rallies, positions, player);
}

// rallies where the player came within 3 m of the net
function netPoints(rallies, positions, player) {
	const own = positions.filter((p) => p.player === player && Math.abs(p.y - NET_Y) < NET_ZONE);
	return rallies.filter((rally) => {
		return own.some((p) => p.time >= rally.start && p.time <= rally.start + rally.duration);
	}).length;
}

function sideOf(player) {
	return player === 'you' ? 'near' : 'far';
}

function rallyList(rallies, results) {
	return rallies.map((rally) => {
		const item = {
			n: rally.n,
			start: rally.start,
			duration: rally.duration,
			shots: rally.shots,
			tracked: rally.tracked ?? null,
			hitTimes: rally.hitTimes ?? [],
			path: rally.path ?? [],
			pathTimes: rally.pathTimes ?? []
		};
		const result = results ? results.find((r) => r.rally === rally.n) : null;
		if (result) {
			item.server = sideOf(result.server);
			item.ended = result.ended === 'forced' ? 'error' : result.ended;
			item.wonBy = sideOf(result.wonBy);
		}
		return item;
	});
}

// the gaps between the end of one rally and the start of the next
function betweenPointsFor(rallies) {
	const gaps = [];
	for (let i = 1; i < rallies.length; i++) {
		const gap = rallies[i].start - (rallies[i - 1].start + rallies[i - 1].duration);
		if (gap <= MAX_BREAK) {
			gaps.push(gap);
		}
	}
	if (gaps.length === 0) {
		return null;
	}
	return {
		avg: round(gaps.reduce((a, b) => a + b, 0) / gaps.length, 1),
		longest: round(Math.max(...gaps), 1),
		over25: gaps.filter((gap) => gap > BREAK_RULE).length
	};
}

// seconds from one hit to the next, grouped into half-second bins
function tempoFor(rallies) {
	const gaps = [];
	for (const rally of rallies) {
		const times = rally.hitTimes ?? [];
		for (let i = 1; i < times.length; i++) {
			gaps.push(times[i] - times[i - 1]);
		}
	}
	if (gaps.length === 0) {
		return null;
	}
	const bins = TEMPO_BINS.map((from, i) => {
		const to = TEMPO_BINS[i + 1];
		const label = to ? `${from}–${to}` : `${from}+`;
		const count = gaps.filter((gap) => gap >= from && (!to || gap < to)).length;
		return { label, from, to: to ?? null, count };
	});
	return {
		avg: round(gaps.reduce((a, b) => a + b, 0) / gaps.length, 2),
		count: gaps.length,
		bins,
		proBand: PRO_BAND
	};
}

function topRallies(rallies) {
	const sorted = [...rallies].sort((a, b) => b.shots - a.shots || a.n - b.n);
	return sorted.slice(0, TOP_COUNT).map((r) => ({ n: r.n, start: r.start, shots: r.shots }));
}

// the first three sentences that can be written from the data we have
function standOut(facts) {
	const { rallies, lengths, momentum, players, betweenPoints, tempo, ballInPlay, duration } = facts;
	const lines = [];
	if (momentum) {
		let best = momentum[0];
		for (const block of momentum) {
			if (block.near - block.far > best.near - best.far) {
				best = block;
			}
		}
		if (best.near > best.far) {
			const from = Math.round(best.t / 60);
			const to = Math.round(Math.min(best.t + BLOCK, duration) / 60);
			lines.push(`Your best stretch was ${from}′–${to}′, winning ${best.near} rallies to ${best.far}.`);
		}
	}
	if (players.near.mix) {
		lines.push(`${pct(players.near.mix.forehand)} of your shots were forehands.`);
	}
	if (rallies.length > 0) {
		const short = (lengths[0] + lengths[1] + lengths[2]) / rallies.length;
		if (short >= 0.5) {
			lines.push(`${pct(short)} of rallies were over within ${SHORT_SHOTS} shots, so serve and return decided most points.`);
		} else {
			lines.push(`${pct(1 - short)} of rallies lasted more than ${SHORT_SHOTS} shots, so most points were played out from the baseline.`);
		}
		const longest = rallies.reduce((a, r) => (r.shots > a.shots ? r : a), rallies[0]);
		lines.push(`The longest rally was ${longest.shots} shots, at ${clock(longest.start)}.`);
	}
	if (tempo) {
		const shown = +tempo.avg.toFixed(1);
		if (shown === PRO_TEMPO) {
			lines.push(`Shots came every ${shown} s on average, right at the pro pace.`);
		} else {
			const speed = shown < PRO_TEMPO ? 'faster' : 'slower';
			lines.push(`Shots came every ${shown} s on average, ${speed} than the pro pace of about ${PRO_TEMPO} s.`);
		}
	}
	if (betweenPoints) {
		lines.push(`Breaks between points averaged ${betweenPoints.avg} s; ${betweenPoints.over25} went over the 25-second rule.`);
	}
	if (ballInPlay !== null) {
		lines.push(`The ball was in play ${pct(ballInPlay)} of the clip.`);
	}
	return lines.slice(0, MAX_LINES);
}
