import type { Driver } from "./drive";
export type Point = [number, number];
const loop: Point[] = [
	[0, 240],
	[0, 120],
	[0, 0],
	[120, 0],
	[240, 0],
	[240, 120],
	[240, 240],
	[120, 240],
	[0, 240],
];
export const events: {
	name: string;
	path: Point[];
	pace: number;
	rep: number;
	limit: number;
}[] = [
	{
		name: "Pulse sprint",
		path: Array.from({ length: 8 }, (_, i) => [0, 360 - i * 120]),
		pace: 33,
		rep: 0,
		limit: 0,
	},
	{ name: "Prism circuit", path: loop, pace: 21, rep: 0, limit: 0 },
	{
		name: "Axis time trial",
		path: [
			[120, 360],
			[120, 240],
			[120, 120],
			[0, 120],
			[-120, 120],
			[-240, 120],
		],
		pace: 0,
		rep: 0,
		limit: 25,
	},
	{
		name: "Security blackout",
		path: [
			[-120, 240],
			[-120, 120],
			[-120, 0],
			[-120, -120],
			[-120, -240],
			[-120, -360],
		],
		pace: 0,
		rep: 50,
		limit: 17,
	},
	{
		name: "Double voltage",
		path: [...loop, ...loop.slice(1)],
		pace: 25,
		rep: 100,
		limit: 0,
	},
];
export function begin(id: number, difficulty = 1) {
	const event = events[id];
	return {
		...event,
		id,
		time: -3,
		next: 1,
		rank: 1,
		done: false,
		won: false,
		speeds: event.pace
			? [1, 0.93, 0.85].map((n) => n * event.pace * difficulty)
			: [],
	};
}
export type Race = ReturnType<typeof begin>;
export function rival(r: Race, i: number) {
	const d = Math.max(0, r.time) * r.speeds[i];
	const j = Math.min(Math.floor(d / 120), r.path.length - 2);
	const [x, z] = r.path[j],
		[u, v] = r.path[j + 1],
		a = Math.atan2(u - x, z - v);
	const t = Math.min(1, d / 120 - j),
		lane = [-6, 4, 9][i];
	return {
		x: x + (u - x) * t + lane * Math.cos(a),
		z: z + (v - z) * t + lane * Math.sin(a),
		a,
		d,
	};
}
export function update(r: Race, p: Driver, dt: number) {
	if (r.done) return;
	r.time += dt;
	if (r.time < 0) return;
	const [x, z] = r.path[r.next];
	const distance = Math.hypot(p.x - x, p.z - z);
	r.rank =
		1 + r.speeds.filter((s) => s * r.time > r.next * 120 - distance).length;
	if (r.limit && r.time > r.limit) {
		r.done = true;
		return;
	}
	if (distance < 14 && ++r.next === r.path.length) {
		r.done = true;
		r.won = r.rank === 1;
	}
}
