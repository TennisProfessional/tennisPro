const BALL_GAP = 3;
const SMOOTH = 9;
const MIN_SWING = 60;
const MIN_HIT_GAP = 0.6;
const MAX_HIT_GAP = 2;
const MIN_SHOTS = 2;
const PATH_AFTER = 1;

export function videoRecords(ball) {
	return {
		match: {
			id: ball.video,
			title: ball.video,
			date: null,
			duration: ball.total_frames / ball.fps,
			surface: null,
			status: 'ready'
		},
		rallies: findRallies(ball),
		results: null,
		shots: null,
		bounces: null,
		positions: null,
		serves: null,
		tracking: { ball: ball.total_frames > 0 ? ball.n_detected / ball.total_frames : null }
	};
}

// data from the pipeline wins, the ball file only fills what is missing
export function fillFromVideo(records, ball) {
	const video = videoRecords(ball);
	const filled = { ...video };
	for (const key of Object.keys(records)) {
		// data check
		if (records[key] !== null && records[key] !== undefined) {
			filled[key] = records[key];
		}
	}
	// data check
	if (!records.rallies && records.shots) {
		filled.rallies = ralliesFromShots(records.shots);
	}
	filled.tracking = { ...video.tracking, ...records.tracking };
	return filled;
}

// when the pipeline gives shots but no rallies, group its shots by rally
function ralliesFromShots(shots) {
	const groups = new Map();
	for (const shot of [...shots].sort((a, b) => a.time - b.time)) {
		if (!groups.has(shot.rally)) {
			groups.set(shot.rally, []);
		}
		groups.get(shot.rally).push(shot.time);
	}
	return [...groups.entries()].map(([n, times]) => ({
		n,
		start: times[0],
		duration: times[times.length - 1] - times[0],
		shots: times.length,
		hitTimes: times
	}));
}

// a rally is a run of shots, it ends when no shot comes for MAX_HIT_GAP seconds
function findRallies(ball) {
	const rallies = [];
	for (const group of splitFrames(ball)) {
		let run = [];
		for (const hit of findHits(group, ball)) {
			if (run.length > 0 && (hit - run[run.length - 1]) / ball.fps > MAX_HIT_GAP) {
				addRally(rallies, run, group, ball);
				run = [];
			}
			run.push(hit);
		}
		addRally(rallies, run, group, ball);
	}
	return rallies;
}

function addRally(rallies, hits, group, ball) {
	if (hits.length >= MIN_SHOTS) {
		rallies.push(makeRally(rallies.length + 1, hits, group, ball));
	}
}

// frames are grouped, a new group starts wherever the ball is missing for a while
function splitFrames(ball) {
	const frames = Object.keys(ball.predicted).map(Number).sort((a, b) => a - b);
	const groups = [];
	let group = [];
	for (const frame of frames) {
		const last = group[group.length - 1];
		if (group.length > 0 && frame - last > BALL_GAP * ball.fps) {
			groups.push(group);
			group = [];
		}
		group.push(frame);
	}
	if (group.length > 0) {
		groups.push(group);
	}
	return groups;
}

// the ball's height on screen, averaged with its neighbours to remove jitter
function smoothY(group, ball) {
	const ys = group.map((frame) => ball.predicted[frame][1]);
	const half = Math.floor(SMOOTH / 2);
	return ys.map((_, i) => {
		const part = ys.slice(Math.max(0, i - half), i + half + 1);
		return part.reduce((a, b) => a + b, 0) / part.length;
	});
}

// a shot is where the ball turns around after moving at least MIN_SWING pixels
function findHits(group, ball) {
	const y = smoothY(group, ball);
	const turns = [];
	let goingDown = true;
	let best = 0;
	for (let i = 1; i < y.length; i++) {
		if (goingDown) {
			if (y[i] > y[best]) {
				best = i;
			} else if (y[best] - y[i] >= MIN_SWING) {
				turns.push(best);
				goingDown = false;
				best = i;
			}
		} else {
			if (y[i] < y[best]) {
				best = i;
			} else if (y[i] - y[best] >= MIN_SWING) {
				turns.push(best);
				goingDown = true;
				best = i;
			}
		}
	}
	const hits = [];
	for (const i of turns) {
		const frame = group[i];
		if (hits.length === 0 || (frame - hits[hits.length - 1]) / ball.fps >= MIN_HIT_GAP) {
			hits.push(frame);
		}
	}
	return hits;
}

function makeRally(n, hits, group, ball) {
	const first = hits[0];
	const last = hits[hits.length - 1];
	const frames = group.filter((frame) => frame >= first && frame <= last + PATH_AFTER * ball.fps);
	const seen = frames.filter((frame) => frame in ball.detected).length;
	return {
		n,
		start: first / ball.fps,
		duration: (last - first) / ball.fps,
		shots: hits.length,
		hitTimes: hits.map((frame) => frame / ball.fps),
		tracked: seen / frames.length,
		path: frames.map((frame) => ball.predicted[frame]),
		pathTimes: frames.map((frame) => frame / ball.fps)
	};
}
