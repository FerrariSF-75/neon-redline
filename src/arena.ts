import type { Driver } from "./drive";
import { zoneBonus } from "./drift";

export const clearColor = "#69ffb7";
export const gates = [
	[-173, 87],
	[-188, 32],
	[-173, -23],
	[-188, -78],
];
export const sweep = (x: number) => -194 + 0.0023 * x * x;
export const sweepLine = Array.from({ length: 77 }, (_, i) => [
	4 * i - 152,
	sweep(4 * i - 152),
]);
export const coursePath =
	"M0 184 C224 184 218 82 174 -80 C137 -210 -75 -234 -171 -130 C-222 -63 -192 90 -156 134 L-88 67 -40 143 C25 160 43 55 -14 21 C-80 -23 80 -56 38 -146";
export const activities = [
	{
		letter: "A",
		name: "Inner orbit",
		goal: "Slide 45 m between the pink lines",
		x: -89,
		z: -66,
		r: 58,
		color: "#ff558e",
		bonus: 500,
		start: [-31, 36, 0],
	},
	{
		letter: "B",
		name: "Outer orbit",
		goal: "Slide 45 m between the pink lines",
		x: 91,
		z: 60,
		r: 67,
		color: "#ff558e",
		bonus: 500,
		start: [24, 172, 0],
	},
	{
		letter: "C",
		name: "Slalom",
		goal: "Drift through gates 1–4 in 12 s",
		x: -173,
		z: 87,
		r: 14,
		color: "#ffbc50",
		bonus: 1000,
		start: [-175, 166, 0],
	},
	{
		letter: "D",
		name: "High angle",
		goal: "Hold a 35°+ slide for 1.5 s",
		x: 117,
		z: -94,
		r: 50,
		color: "#bd97ff",
		bonus: 700,
		start: [117, 13, 0],
	},
	{
		letter: "E",
		name: "North sweep",
		goal: "Slide 80 m along the blue arc",
		x: 0,
		z: -194,
		r: 16,
		color: "#50caff",
		bonus: 900,
		start: [-176, -124, 0.99],
	},
	{
		letter: "F",
		name: "Switchback",
		goal: "Link left and right slides in one chain",
		x: -91,
		z: 103,
		r: 59,
		color: "#f6ef62",
		bonus: 800,
		start: [-92, 206, 0],
	},
] as const;
export const distanceTo = (p: Driver, i: number) => {
	const a = activities[i];
	const range = Math.hypot(p.x - a.x, p.z - a.z);
	if (i < 2) return Math.max(0, Math.abs(range - a.r) - 11);
	if (i === 4)
		return Math.max(Math.abs(p.x) - 152, Math.abs(p.z - sweep(p.x)) - a.r, 0);
	return Math.max(0, range - a.r);
};
export function arenaChallenges() {
	const done = new Set<number>();
	const progress = activities.map(() => 0);
	let pinned = -1,
		gate = 0,
		gateTime = 0,
		side = 0,
		held = 0,
		message = "",
		flash = 0;
	let remaining = 0,
		result: number | null = null;
	function resetCombo() {
		progress.fill(0);
		gate = gateTime = side = held = flash = 0;
	}
	function complete(p: Driver, i: number) {
		done.add(i);
		if (pinned === i) pinned = -1;
		const a = activities[i];
		zoneBonus(p, a.bonus);
		message =
			(i < 2 ? "Ring " + a.letter : a.name) +
			" clear  ·  +" +
			Math.round(a.bonus * p.mult);
		flash = 2.4;
	}
	function target(p: Driver) {
		if (gate) return 2;
		let best = pinned,
			min = Infinity;
		if (pinned >= 0) return pinned;
		for (const i of activities.keys()) {
			if (done.has(i)) continue;
			const d = distanceTo(p, i);
			if (d === 0) return i;
			if (d < min) {
				best = i;
				min = d;
			}
		}
		return best;
	}
	return {
		done,
		progress,
		target,
		get gate() {
			return gate;
		},
		get remaining() {
			return remaining;
		},
		get result() {
			return result;
		},
		get pinned() {
			return pinned;
		},
		pin(i: number) {
			pinned = i;
		},
		reset(timed = false) {
			done.clear();
			resetCombo();
			pinned = -1;
			remaining = timed ? 60 : 0;
			result = null;
		},
		stage(i: number) {
			resetCombo();
			pinned = i;
		},
		tick(p: Driver, dt: number) {
			const before = done.size;
			flash = Math.max(0, flash - dt);
			const scoring = p.scoring && p.v > 0;
			for (const i of [0, 1, 4]) {
				if (done.has(i)) continue;
				const goal = i === 4 ? 80 : 45;
				progress[i] = scoring && !distanceTo(p, i) ? progress[i] + dt * p.v : 0;
				if (progress[i] >= goal) complete(p, i);
			}
			if (!done.has(2)) {
				if (gate) gateTime -= dt;
				if (p.hit || gateTime <= 0) gate = 0;
				const [x, z] = gates[gate];
				if (scoring && Math.hypot(p.x - x, p.z - z) < 14) {
					if (!gate) gateTime = 12;
					if (++gate === gates.length) {
						complete(p, 2);
						gate = 0;
					}
				}
				progress[2] = gate;
			}
			if (!done.has(3)) {
				progress[3] =
					scoring && !distanceTo(p, 3) && Math.abs(p.angle) >= 35
						? progress[3] + dt
						: 0;
				if (progress[3] >= 1.5 - 1e-8) complete(p, 3);
			}
			if (!done.has(5)) {
				if (distanceTo(p, 5) > 0 || (!scoring && !p.grace) || p.hit) {
					side = held = progress[5] = 0;
				} else if (scoring) {
					const sign = Math.sign(p.angle);
					if (side !== sign) {
						side = sign;
						held = 0;
					}
					held += dt;
					if (held >= 0.4 - 1e-8) {
						if (progress[5] && progress[5] !== side) complete(p, 5);
						progress[5] = side;
					}
				}
			}
			if (remaining > 0) {
				remaining -= dt;
				if (remaining < 1e-7) {
					remaining = 0;
					result = Math.floor(p.points);
				}
			}
			return done.size !== before;
		},
		label(p: Driver) {
			if (done.size === activities.length)
				return "All 6 clear  ·  Freestyle or T for score attack";
			if (flash) return message;
			const i = target(p);
			const a = activities[i];
			if (done.has(i)) return a.name + " clear · R to reset";
			let hint: string = a.goal;
			if (progress[i]) {
				if (i === 2) hint = gate + "/4 gates  ·  " + gateTime.toFixed(1) + " s";
				else if (i === 3) hint = progress[3].toFixed(1) + " / 1.5 s";
				else if (i === 5)
					hint = progress[5] > 0 ? "Switch left" : "Switch right";
				else
					hint = Math.floor(progress[i]) + " / " + (i === 4 ? 80 : 45) + " m";
			}
			return a.letter + "  /  " + a.name + "   ·   " + hint;
		},
	};
}
export type Arena = ReturnType<typeof arenaChallenges>;
