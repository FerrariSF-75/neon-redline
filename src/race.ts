import { suspension, undamaged } from "./damage";
import { zoneBonus } from "./drift";
import { checkCurb, curbState } from "./curbs";
import { spawn, step, type Driver } from "./drive";
import { route, dist, nearest, type Point } from "./roads";
export const pursuitDuration = (heat: number) => 60 + heat * 10;
export const barrierPenalty = 35;
export const rivals = ["Juno", "Rook", "Nyx"];
export const modes = ["Rookie", "Street", "Pro", "Elite", "Nightmare"];
export const multipliers = [0.8, 1, 1.13, 1.25, 1.4];
export const heatNames = [
	"Patrol",
	"Alert",
	"Lockdown",
	"Overdrive",
	"Blackout",
];
export const bonus = [1, 1.5, 2, 3, 5];
type Kind =
	"Circuit" | "Sprint" | "Trial" | "Drift" | "Elimination" | "Manhunt";
function event(name: string, kind: Kind, ids: number[], rating: number) {
	const line = route(ids);
	const path = line.filter((_, i) => i % 10 === 0);
	if (dist(path[path.length - 1], line[line.length - 1]) < 22) path.pop();
	path.push(line[line.length - 1]);
	const distanceAlong = [0];
	for (let i = 1; i < line.length; i++)
		distanceAlong.push(distanceAlong[i - 1] + dist(line[i], line[i - 1]));
	const length = distanceAlong[line.length - 1];
	const legLengths = path
		.slice(1)
		.map(
			(_, i) =>
				(i === path.length - 2 ? length : distanceAlong[(i + 1) * 10]) -
				distanceAlong[i * 10],
		);
	return {
		name,
		kind,
		ids,
		line,
		path,
		legLengths,
		rating,
		rep: 0,
		limit:
			kind === "Trial" || kind === "Drift"
				? Math.ceil(length / (kind === "Drift" ? 18 : 27 + rating))
				: 0,
	};
}
export const events = [
	event("Pulse", "Sprint", [20, 47, 48, 49, 50, 22], 1),
	event("Glass halo", "Circuit", [5, 36, 38, 7, 8, 5], 2),
	event("Portside", "Sprint", [18, 15, 16, 23, 33, 30, 20], 2),
	event("Ironworks", "Circuit", [10, 39, 40, 41, 12, 13, 10], 3),
	event("Subzero", "Trial", [25, 26, 27, 29], 2),
	event("Switchback", "Drift", [3, 2, 1, 4], 3),
	event("Afterimage", "Elimination", [22, 23, 20, 21, 22], 2),
	event("Undertow", "Circuit", [16, 17, 18, 19, 16], 2),
	event("Red shift", "Sprint", [7, 20, 24, 21, 28, 29], 4),
	event("Foundry", "Drift", [13, 14, 10, 11, 12], 3),
	event("Zenith", "Trial", [8, 9, 6, 5], 3),
	event("Powerline", "Circuit", [0, 1, 2, 3, 0], 4),
	event("Night ferry", "Trial", [17, 45, 18, 44, 15, 19], 1),
	event("Spillway", "Drift", [27, 54, 29, 53, 26, 25], 3),
	event("Dead signal", "Elimination", [6, 13, 12, 25, 28, 21], 5),
	event("Crossfire", "Sprint", [2, 15, 16, 23, 24, 20, 7], 4),
	event("Prism vault", "Manhunt", [23, 20, 21, 22, 23], 3),
	event("Reactor", "Manhunt", [26, 25, 28, 27, 26], 5),
];
export function begin(
	id: number,
	difficulty = 1,
	heat = 1,
	hard = false,
	random = Math.random,
	course?: { ids: number[]; name: string },
) {
	const e = course
			? event(course.name, events[id].kind, course.ids, events[id].rating)
			: events[id],
		hunt = e.kind === "Manhunt",
		level = Math.max(0, multipliers.indexOf(difficulty));
	const racers = ["Sprint", "Circuit", "Elimination"].includes(e.kind);
	const bots = Array.from(
		{ length: hunt ? Math.min(5, heat + 1) : racers ? 3 : 0 },
		(_, i) => ({
			s: hunt ? -0.88 - i * 0.31 : 0,
			v: 0,
			slot: i,
			identity: -1,
			tier: 0,
			style: -1,
			body: spawn(),
			speedLimit: Infinity,
			desiredLane: [-3.6, 3.6, 6.5][i] ?? 0,
			commit: 0,
			contactTime: 0,
			reserve: 0,
			mergeTime: 0,
			burst: 0,
			burstDelay: 0,
			trackedSpeed: null as number | null,
			lane: hunt ? [-3.5, 3.5, 6.5, -6.5, 0][i] : [-3.6, 3.6, 6.5][i],
			pace:
				(59 + e.rating * 1.35 - i * 1.25 + random() * 3) *
				(0.35 + 0.65 * difficulty),
		}),
	);
	return {
		...e,
		id,
		bots,
		difficulty,
		level,
		heat,
		hard,
		hunt,
		limit: hunt ? pursuitDuration(heat) : e.limit / difficulty,
		time: -3,
		curb: curbState(),
		next: 1,
		rank: 1,
		won: false,
		done: false,
		outcome: "",
		progress: 0,
		score: 0,
		knockouts: 0,
		capture: 0,
		fieldHits: 0,
		calls: 0,
		nextCall: 8,
		radio: 0,
		warning: 0,
		daily: false,
		shuffled: !!course,
		tokens: 0,
		required: hunt ? 12 + heat + level + (hard ? 2 : 0) : 0,
		boxed: false,
		boxedSeconds: 0,
		pressure: 0,
		stale: 0,
		unbanked: 0,
		phase: random() * 6,
		quota: Math.ceil(e.line.length * (4 + e.rating) * difficulty),
		zones: e.path.map((_, i) => ({
			spent: false,
			lane: (random() - 0.5) * 10,
			hazard:
				i < e.path.length - 1 &&
				i > 1 &&
				i % 3 !== 0 &&
				random() < 0.12 + heat * 0.1,
			repair: i % Math.max(5, 5 + heat + level) === 0,
		})),
	};
}
export type Race = ReturnType<typeof begin>;
export function point(path: Point[], s: number, lane = 0) {
	const j = Math.min(Math.max(0, Math.floor(s)), path.length - 2),
		t = s - j;
	const [x, z] = path[j],
		[u, v] = path[j + 1],
		a = Math.atan2(u - x, z - v);
	return {
		x: x + (u - x) * t + lane * Math.cos(a),
		z: z + (v - z) * t + lane * Math.sin(a),
		a,
	};
}
export function rival(r: Race, i: number) {
	const b = r.bots[i];
	if (b.reserve) {
		const length = r.path.length - 1;
		const pos = roadPoint(r, (b.s + length) % length, b.lane);
		if (b.mergeTime > 0.62 && b.mergeTime < 2.3)
			pos.a -=
				b.reserve * 0.18 * Math.sin(((b.mergeTime - 0.62) * Math.PI) / 1.68);
		return pos;
	}
	return roadPoint(r, b.s, b.lane);
}
// Checkpoints are roughly 60 m apart. Use the intermediate asphalt samples
// for moving cars so an inside lane follows the bend through a hairpin.
function roadPoint(r: Race, s: number, lane = 0) {
	const leg = Math.min(Math.max(0, Math.floor(s)), r.path.length - 2);
	const start = leg * 10;
	const end = leg === r.path.length - 2 ? r.line.length - 1 : start + 10;
	return point(r.line, start + (s - leg) * (end - start), lane);
}
export function end(r: Race, outcome: string) {
	r.done = true;
	r.outcome = outcome;
	r.won = outcome === "Victory" || outcome === "Escaped";
}
// Each side of the formation advances in turn. A car that lacks space to
// pass shadows the rear quarter until a lane opens up.
function pursue(r: Race, p: Driver, i: number, dt: number, surge: boolean) {
	const b = r.bots[i];
	const pos = rival(r, i);
	const dx = p.x - pos.x,
		dz = p.z - pos.z;
	const along = dx * Math.sin(pos.a) - dz * Math.cos(pos.a);
	const across = dx * Math.cos(pos.a) + dz * Math.sin(pos.a);
	const gap = (r.progress - b.s) * r.legLengths[r.next - 1];
	const near = Math.abs(gap) < 24 && Math.hypot(dx, dz) < 26;
	const ahead = near ? along : gap;
	const side = i % 2 ? 1 : -1;
	const flanker = i < 2;
	const advance = Math.sin(r.time * (0.72 + r.heat * 0.06) + r.phase) * side;

	const lane = near ? b.lane + across : 0;
	const goal = flanker
		? lane + side * (4.85 - 0.65 * advance)
		: i === 2
			? lane * 0.8
			: side * 5.6;
	const targetLane = Math.max(-6.3, Math.min(6.3, goal));
	const change = Math.max(-5.6, Math.min(5.6, (targetLane - b.lane) * 3.4));
	b.lane += change * dt;
	const blocked = near && ahead > 2 && Math.abs(across) < 2.55;
	const follow = flanker
		? 0.9 - (4 + r.heat * 0.68) * advance
		: i === 2
			? 9.75
			: 16 + (i - 3) * 6;
	const spacing = surge
		? blocked
			? Math.max(follow, 5.7)
			: follow
		: 17 + i * 4;
	// Each interceptor estimates pace over time rather than copying every
	// throttle input. Its own engine and the road ahead bound the chase.
	const reaction = 0.52 + i * 0.055 - 0.03 * r.level;
	b.trackedSpeed ??= b.v;
	b.trackedSpeed +=
		(Math.max(0, p.v) - b.trackedSpeed) * (1 - Math.exp(-dt / reaction));
	const straight =
		57 + r.heat * 2 + r.level * 1.55 + (r.hard ? 3 : 0) - i * 0.75;
	const future = roadPoint(
		r,
		Math.min(r.path.length - 1, b.s + 0.35 + b.v * 0.009),
	);
	const turn = 1 - Math.cos(future.a - pos.a);
	// Short staggered runs close a lead on open streets. A bend or
	// catching the player ends a burst, with a cooldown before the next.
	b.burstDelay = Math.max(0, b.burstDelay - dt);
	if (!b.burstDelay && surge && ahead > 28 && turn < 0.025 && r.time > 5) {
		b.burst = 1.8;
		b.burstDelay = 8.5 + i * 0.55;
	}
	b.burst = turn > 0.055 || ahead < 16 ? 0 : Math.max(0, b.burst - dt);
	const extra = b.burst ? 11 : 0;
	const corner = Math.max(21 + r.heat, (straight + extra) / (1 + 2.25 * turn));
	const closing = Math.min(
		8 + r.heat * 0.65 + r.level * 0.4 + extra,
		(ahead - spacing) * 0.91,
	);
	const target = Math.min(corner, Math.max(0, b.trackedSpeed + closing));
	const thrust = 15 + extra + r.heat * 0.95 + r.level * 0.55;
	b.v += Math.max(-36 * dt, Math.min(thrust * dt, target - b.v));
	b.contactTime = Math.max(0, b.contactTime - dt);
}

function director(r: Race, p: Driver, dt: number, surge: boolean) {
	const { heat: h, time: t, level } = r;

	let near = 0,
		closest = Infinity,
		left = false,
		right = false;
	for (const i of r.bots.keys()) {
		const b = rival(r, i);
		const dx = b.x - p.x,
			dz = b.z - p.z;
		const d = Math.hypot(dx, dz);
		if (d < 15) near++;
		closest = Math.min(closest, d);
		if (d < 6.5) {
			const lateral = dx * Math.cos(p.a) + dz * Math.sin(p.a);
			if (lateral < -1.4) left = true;
			if (lateral > 1.4) right = true;
		}
	}
	r.boxed = left && right;
	r.boxedSeconds = r.boxed ? Math.min(3, r.boxedSeconds + dt) : 0;
	r.pressure = (surge ? 1 : 0.41) * (1 + t / 135) * (r.hard ? 1.25 : 1);
	r.stale += dt;
	const drone = h >= 3 && surge && Math.sin(t * 1.7 + r.phase) > 0.35;
	// A close patrol keeps applying pressure between surges. Use only
	// the nearest unit for this bonus so a whole convoy cannot stack it.
	const proximity = Math.max(0, Math.min(1, (15 - closest) / 10));
	const closeRate = 3 * proximity * proximity * (r.hard ? 1.25 : 1);
	// A moving driver with a genuine gap can shake pressure off. Checkpoint
	// misses, damage and slowing down still count independently.
	const breakaway =
		Math.min(1, Math.max(0, (closest - 18) / 14)) *
		Math.min(1, Math.max(0, (Math.abs(p.v) - 20) / 15));
	const risk =
		(Math.min(near, 2) * (1.32 + 0.08 * h) +
			(r.boxed ? 1.1 + r.boxedSeconds * 2.2 : 0) +
			(drone ? 1 : 0) +
			Math.max(0, r.stale - 3) * 2.6 +
			Math.max(0, 19 - Math.abs(p.v)) * 0.46 +
			(100 - p.hp) * 0.033) *
		r.pressure;
	r.capture = Math.min(
		100,
		Math.max(
			0,
			r.capture +
				dt *
					((risk + closeRate - 0.6) * (0.85 + level * 0.095) +
						0.17 * h -
						(p.boost ? 4.2 : 1.95) * breakaway),
		),
	);
	r.unbanked = Math.floor(
		(t * 18 + r.tokens * 105) *
			bonus[h - 1] *
			r.difficulty *
			(r.hard ? 1.4 : 1),
	);
	if (p.hp <= 0) end(r, "Disabled");
	else if (r.capture >= 100) end(r, "Captured");
	else if (t >= r.limit)
		end(r, r.tokens >= r.required ? "Escaped" : "Time expired");
}
// A reserve unit waits on the shoulder several checkpoints up the road.
// Reuse the regular bot list for radar, lights, contact and capture.
function dispatch(r: Race, p: Driver, dt: number) {
	r.radio = Math.max(0, r.radio - dt);
	const last = r.bots.at(-1);
	if (last?.reserve) {
		const pos = rival(r, r.bots.length - 1);
		if (
			(r.progress - last.s > 1.7 || last.s - r.progress > 6) &&
			Math.hypot(p.x - pos.x, p.z - pos.z) > 84
		) {
			r.bots.pop();
		}
		return;
	}
	if (r.time < r.nextCall || p.v < 14 || !last) return;
	const side = (r.calls + Math.floor(r.phase)) % 2 ? 1 : -1;
	const s = r.progress + 3.4;
	const pos = roadPoint(r, s % (r.path.length - 1), side * 7.7);
	if (Math.hypot(p.x - pos.x, p.z - pos.z) < 120) return;
	r.calls++;
	r.bots.push({
		...last,
		slot: r.bots.length,
		body: spawn(),
		reserve: side,
		mergeTime: 0,
		contactTime: 0,
		s,
		lane: side * 7.7,
		v: 0,
		trackedSpeed: null,
		burst: 0,
		burstDelay: 0,
	});
	r.nextCall =
		r.time + 17 - r.heat * 1.45 + Math.sin(r.calls * 3.73 + r.phase) * 1.8;
}
function intercept(r: Race, p: Driver, i: number, dt: number) {
	const b = r.bots[i],
		side = b.reserve;
	const gap = (b.s - r.progress) * 60;
	b.contactTime = Math.max(0, b.contactTime - dt);
	if (!b.mergeTime) {
		if (gap > Math.max(96, Math.min(154, p.v * 2.45))) return;
		r.radio = 2.2;
	}
	b.mergeTime += dt;
	const move = b.mergeTime - 0.62;
	if (move <= 0) return;
	// Commit to one lane. Leave the other side open, even if the player changes lanes.
	const end = move > 6.2;
	const lane = side * (end ? 6.8 : r.calls % 2 ? 3.5 : 1.2);
	const speed = end
		? 16
		: Math.min(56 + r.heat, Math.max(23, p.v + Math.min(6, -gap * 0.32)));
	b.v += Math.max(-12 * dt, Math.min(18 * dt, speed - b.v));
	const steer = Math.max(-4, Math.min(4, (lane - b.lane) * 1.85));
	if (!b.contactTime) b.lane += steer * dt;
	b.s +=
		(b.v * dt) /
		r.legLengths[Math.floor(b.s + r.path.length - 1) % (r.path.length - 1)];
}
function advanceField(
	r: Race,
	p: Driver,
	dt: number,
	segment: number,
	clock: number,
) {
	if (r.hunt) dispatch(r, p, dt);
	const surge = r.hunt && Math.sin(r.time * 0.67 + r.phase) > -0.35;
	for (const [i, b] of r.bots.entries()) {
		const index = Math.max(0, Math.min(r.path.length - 2, Math.floor(b.s)));
		if (b.reserve) {
			intercept(r, p, i, dt);
			continue;
		}
		if (r.hunt) {
			pursue(r, p, i, dt, surge);
			b.s = Math.min(r.path.length - 1, b.s + (dt * b.v) / r.legLengths[index]);
			continue;
		}
		const a = roadPoint(r, b.s),
			future = roadPoint(r, Math.min(r.path.length - 1, b.s + 1.4));
		const bend = 1 - Math.cos(future.a - a.a);
		const gap = (r.progress - b.s) * segment;
		// Spend a finite boost on clear straights when chasing or making a pass.
		const boost = b.body;
		boost.boost =
			bend < 0.065 &&
			b.v > 20 &&
			!boost.hit &&
			b.speedLimit > b.v + 4 &&
			(gap > 12 || b.commit > 0 || b.s > r.path.length - 3) &&
			boost.n > (boost.boost ? 0 : 25);
		boost.n = Math.max(
			0,
			Math.min(100, boost.n + dt * (boost.boost ? -26 : 7)),
		);
		const target = Math.min(
			b.speedLimit,
			(0.72 + 0.0028 * b.body.hp) *
				(1 - 0.09 * suspension(b.body.parts).count) *
				(((b.pace + (boost.boost ? 24 : 0)) *
					(b.style === 0 && bend < 0.05
						? 1.075
						: b.style === 2 && b.s > r.path.length * 0.6
							? 1.1
							: 1)) /
					(1 + bend * (b.style === 1 ? 1.7 : 2.4))) *
				(1 + 0.045 * Math.sin(clock * 0.9 + i * 3)),
		);
		const acceleration =
			24 + i + (b.style === 4 ? 3 : 0) + b.tier + (boost.boost ? 24 : 0);
		b.v += Math.max(-40 * dt, Math.min(acceleration * dt, target - b.v));
		b.s = Math.min(r.path.length - 1, b.s + (dt * b.v) / r.legLengths[index]);
		b.lane += (b.desiredLane - b.lane) * dt * (5.5 + b.tier * 0.4);
	}
	r.rank =
		1 +
		r.bots.filter((b) => b.s > r.progress || b.s === r.path.length - 1).length;
	return surge;
}
export function update(
	r: Race,
	p: Driver,
	dt: number,
	finishTraffic?: (absent: Driver) => void,
) {
	if (r.done) return;
	r.time += dt;
	if (r.time < 0) return;
	const [x, z] = r.path[r.next],
		distance = Math.hypot(p.x - x, p.z - z);
	const segment = dist(r.path[r.next - 1], r.path[r.next]);
	const gate = point(r.path, r.next - 0.5);
	const longitudinal =
		(x - p.x) * Math.sin(gate.a) - (z - p.z) * Math.cos(gate.a);
	r.progress = r.next - Math.max(0, Math.min(1, longitudinal / segment));
	const clock = r.time - r.curb.penalty;
	if (!r.hunt && r.kind !== "Drift") {
		r.time += checkCurb(
			r.curb,
			nearest(p.x, p.z).clearance,
			Math.hypot(p.v, p.side),
			dt,
		);
	}
	const surge = advanceField(r, p, dt, segment, clock);
	if (r.hunt) {
		r.warning = Math.max(0, r.warning - dt);
		hitFields(r, p);
		if (r.capture >= 100 && p.hp > 0) return end(r, "Captured");
		director(r, p, dt, surge);
	} else if (r.limit && r.time > r.limit) end(r, "Time expired");
	if (r.done) return;
	if (r.kind === "Drift" && r.stale < 6) r.score += p.earned;
	if (r.kind === "Drift") r.stale += dt;
	if (
		r.kind === "Elimination" &&
		r.knockouts < 2 &&
		Math.max(r.progress, ...r.bots.map((b) => b.s)) >=
			((r.knockouts + 1) * (r.path.length - 1)) / 3
	) {
		if (r.rank > r.bots.length) return end(r, "Eliminated");
		r.bots.sort((a, b) => b.s - a.s).pop();
		r.knockouts++;
	}
	const finish = !r.hunt && r.next === r.path.length - 1;
	if (distance > 21 || longitudinal > (finish ? 0.001 : r.hunt ? 2 : 8)) return;
	if (r.kind === "Drift" && p.scoring) {
		const before = p.points;
		zoneBonus(p, 80);
		r.score += p.points - before;
	}
	r.stale = 0;
	if (r.hunt) {
		const zone = r.zones[r.next],
			target = point(r.path, r.next, zone.lane);
		const hit =
			Math.abs(
				(target.x - p.x) * Math.cos(target.a) +
					(target.z - p.z) * Math.sin(target.a),
			) < (zone.hazard ? 5 : 8.6 - r.level * 0.1);

		if (!zone.hazard && hit) {
			r.tokens++;
			p.hp = Math.min(100, p.hp + 5 + Math.max(0, r.heat - 3) * 1.5);
			r.capture = Math.max(
				0,
				r.capture -
					(zone.repair ? 17 : 2.55 + r.heat * 2.6) -
					(r.heat - 1) * 2.6 -
					Math.max(0, r.heat - 3) * 2,
			);
			if (zone.repair) {
				Object.assign(p, undamaged());
				p.hp = Math.min(100, p.hp + 25);
				p.n = Math.min(100, p.n + 20);
			}
		} else if (!zone.hazard)
			r.capture = Math.min(100, r.capture + 3 + r.heat * 0.65);
		if (r.capture >= 100) return end(r, "Captured");
		if (!p.hp) return end(r, "Disabled");
	}
	// Classify against actual crossings during the penalty window. Remove
	// the finished car so it cannot block rivals still negotiating traffic.
	if (finish && r.curb.penalty && r.bots.length) {
		const absent = spawn(5000, 5000);
		r.progress = r.path.length - 1;
		for (let i = 0; i < r.curb.penalty / step && r.rank <= r.bots.length; i++) {
			finishTraffic?.(absent);
			advanceField(r, absent, step, segment, clock + i * step);
		}
	}
	if (++r.next === r.path.length) {
		if (r.hunt) {
			r.next = 1;
			for (const zone of r.zones) zone.spent = false;
			for (const b of r.bots) b.s -= r.path.length - 1;
		} else
			end(
				r,
				r.rank === 1 && (r.kind !== "Drift" || r.score >= r.quota)
					? "Victory"
					: "Finished",
			);
	}
}

// Search only the active checkpoint interval. A nearby crossing or later lap
// must never steal guidance from the current leg.
export function guidance(r: Race, p: Driver) {
	const end = r.next === r.path.length - 1 ? r.line.length - 1 : r.next * 10;
	let index = (r.next - 1) * 10,
		best = Infinity;
	for (let i = index; i <= end; i++) {
		const [x, z] = r.line[i],
			d = Math.hypot(x - p.x, z - p.z);
		if (d < best) {
			index = i;
			best = d;
		}
	}
	const [x, z] = r.path[r.next];
	const gate = point(r.path, r.next - 0.5);
	const missed =
		best > 19 ||
		(index === end && Math.hypot(x - p.x, z - p.z) > 21) ||
		(p.x - x) * Math.sin(gate.a) - (p.z - z) * Math.cos(gate.a) > 9;
	const [tx, tz] = missed
		? [x, z]
		: r.line[
				Math.min(
					r.line.length - 1,
					index + Math.min(7, 3 + Math.floor(Math.abs(p.v) / 10)),
				)
			];
	const angle = Math.atan2(tx - p.x, p.z - tz) - (p.a - p.slip);
	return { index, missed, angle };
}

// Test the front, centre and rear against the actual 10 m field, even before its gate is current.
function hitFields(r: Race, p: Driver) {
	for (let i = r.next; i < r.zones.length; i++) {
		const zone = r.zones[i];
		if (!zone.hazard || zone.spent) continue;
		const [x, z] = r.path[i];
		if (Math.abs(x - p.x) > 14 || Math.abs(z - p.z) > 14) continue;
		const target = point(r.path, i, zone.lane),
			sin = Math.sin(target.a),
			cos = Math.cos(target.a);
		for (const f of [1.3, 0, -1.3]) {
			const dx = p.x + Math.sin(p.a) * f - target.x,
				dz = p.z - Math.cos(p.a) * f - target.z;
			const side = Math.max(0, Math.abs(dx * cos + dz * sin) - 5);
			const depth = Math.max(0, Math.abs(dx * sin - dz * cos) - 0.25);
			if (side * side + depth * depth > 1.1) continue;
			zone.spent = true;
			r.warning = 1.35;
			r.fieldHits++;
			p.hp = Math.max(0, p.hp - 7 - r.heat);
			p.v *= 0.58;
			p.side *= 0.58;
			p.hit = Math.max(p.hit, 0.4);
			p.n = Math.max(0, p.n - 15);
			p.boost = false;
			r.capture = Math.min(100, r.capture + barrierPenalty);
			break;
		}
	}
}
