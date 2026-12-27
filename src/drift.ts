import type { Driver } from "./drive";
export const assists = ["Assisted", "Sport", "Expert"];
export const setups = ["Balanced", "Grip", "Drift"];
export const tuning = [
	{ turn: 1, angle: 1, returnRate: 1 },
	{ turn: 1.13, angle: 0.72, returnRate: 1.45 },
	{ turn: 0.94, angle: 1.21, returnRate: 0.75 },
];
type Phase = "Driving" | "Initiation" | "Sustained" | "Transition" | "Recovery";
export function driftState() {
	return {
		phase: "Driving" as Phase,
		slip: 0,
		slipRate: 0,
		blend: 0,
		hold: 0,
		opposite: 0,
		direction: 0,
		angle: 0,
		chain: 0,
		best: 0,
		points: 0,
		mult: 1,
		grace: 0,
		clean: 0,
		lastSign: 0,
		notice: "",
		flash: 0,
		earned: 0,
		scoring: false,
	};
}
const rad = Math.PI / 180;
export function control(
	p: Driver,
	dt: number,
	pressed: boolean,
	mode: number,
	setup: number,
	id: number,
	stability = true,
) {
	const steering = Math.abs(p.steer),
		sign = Math.sign(p.steer),
		was = p.slip;
	const eligible = p.v > 7 && !p.hit;
	const turning = steering > 0.17;
	const engaged = p.hold > 0 && eligible;
	const opposing = engaged && turning && sign !== p.direction;
	// A short opposite input trims angle. Commit to a transfer only after holding it.
	p.opposite = opposing ? p.opposite + dt : 0;
	const transfer = p.opposite > [0.19, 0.145, 0.105][mode];
	const powered = p.gas > 0.55 && p.brake < 0.2;
	const sustain = engaged && powered && steering > [0.1, 0.16, 0.23][mode];
	if (!eligible) p.hold = 0;
	else if (turning && (pressed || sustain)) {
		if (!engaged || transfer) {
			p.phase = transfer ? "Transition" : "Initiation";
			p.direction = sign;
			p.opposite = 0;
		}
		p.hold = [0.67, 0.46, 0.29][mode];
	} else p.hold = Math.max(0, p.hold - dt * (1 + 2 * p.brake));
	const active = eligible && p.hold > 0;
	if (!active && p.phase !== "Driving") p.phase = "Recovery";
	const rate = tuning[setup].returnRate * (stability ? 1 : 0.69);
	p.blend +=
		((active ? 1 : 0) - p.blend) *
		(1 - Math.exp(-dt * (active ? 8 : 3.6 * rate)));
	const peak =
		[36, 46, 52][mode] *
		tuning[setup].angle *
		[0.96, 1.06, 1.14, 0.88, 1, 0.93][id];
	// The angle scored below includes lateral velocity as well as chassis slip.
	const amplitude =
		Math.min(stability ? 60 : 65, peak + (stability ? 0 : 7)) * rad;
	const target = active
		? p.direction *
			amplitude *
			(0.36 + 0.34 * p.gas + 0.3 * steering * sign * p.direction) *
			Math.min(1, p.v / 13)
		: 0;
	// A damped angular spring controls attitude relative to the velocity frame.
	const speed = active ? [12, 10, 8][mode] : 5.6 * rate;
	p.slipRate +=
		(speed * speed * (target - p.slip) - 2 * speed * p.slipRate) * dt;
	p.slip += p.slipRate * dt;
	if (active && Math.abs(p.slip - target) < 0.085) p.phase = "Sustained";
	if (!active && Math.abs(p.slip) < 0.002 && p.blend < 0.01) {
		p.phase = "Driving";
		p.direction = p.slip = p.slipRate = p.blend = 0;
	}
	p.a += p.slip - was;
	p.slide = Math.abs(p.slip) > 0.105 && p.v > 6;
}
export function zoneBonus(p: Driver, amount: number) {
	if (!p.scoring) return;
	const extra = amount * p.mult;
	p.points += extra;
	p.chain += extra;
	p.earned += extra;
	p.best = Math.max(p.best, p.chain);
	p.notice = "ZONE +" + Math.round(extra);
	p.flash = 1.15;
}
export function score(p: Driver, dt: number, mode: number, contact: boolean) {
	p.earned = 0;
	p.flash = Math.max(0, p.flash - dt);
	p.angle = p.v > 2 ? (p.slip - Math.atan2(p.side, p.v)) / rad : 0;
	const degrees = Math.abs(p.angle);
	p.scoring =
		!contact &&
		!p.hit &&
		p.slide &&
		p.v > [8, 10, 14][mode] &&
		degrees > [10, 16, 24][mode] &&
		degrees < 85 &&
		Math.abs(p.yaw) > 0.09;
	if (contact || p.hit) {
		if (p.chain) {
			p.notice = "CHAIN LOST";
			p.flash = 0.85;
		}
		p.grace = 0;
	}
	if (p.scoring) {
		const sign = Math.sign(p.angle);
		if (sign !== p.lastSign && p.lastSign && p.clean > 0.48) {
			p.mult = Math.min(5, p.mult + 0.5);
			p.notice = "CLEAN SWITCH";
			p.flash = 1;
		}
		p.lastSign = sign;
		p.clean += dt;
		p.grace = [1.7, 1.25, 0.94][mode];
		p.mult = Math.min(5, p.mult + dt * 0.17);
		p.earned =
			dt * degrees * 2.4 * Math.min(1.5, p.v / 26) * p.mult * (1 + mode * 0.22);
		p.chain += p.earned;
		p.points += p.earned;
		p.best = Math.max(p.best, p.chain);
	} else {
		p.grace = Math.max(0, p.grace - dt);
		if (!p.grace) {
			p.chain = p.clean = p.lastSign = 0;
			p.mult = 1;
		}
	}
}
