import * as T from "three";
import { car } from "./car";
import { height } from "./roads";
import type { Driver } from "./drive";
import type { Race } from "./race";
import { dailyCourse } from "./dailyCourse";
import { mapVersion } from "./mapVersion";
type Board = {
	expires: number;
	index: number;
	day: number;
	page: number;
	more: boolean;
	me: string;
	pb?: number;
	rows: { racer: string; ms: number }[];
	leader?: string;
	trace: number[];
};
export const daily = { board: null as Board | null, status: "", ghost: true };
let serial = 0;
export function clockTime(ms: number) {
	return (
		Math.floor(ms / 60000) +
		":" +
		((ms % 60000) / 1000).toFixed(3).padStart(6, "0")
	);
}
export async function leaderboard(
	page = 0,
	run?: { day: number; ms: number; trace: number[] },
) {
	const request = ++serial;
	daily.status = run ? "Submitting time…" : "Loading times…";
	try {
		const res = await fetch(`/api/daily?city=${mapVersion}&page=${page}`, {
			signal: AbortSignal.timeout(12000),
			...(run
				? {
						method: "POST",
						headers: { "Content-Type": "application/json" },
						body: JSON.stringify(run),
					}
				: {}),
		});
		const data = await res.json();
		if (request !== serial) return;
		if (res.status === 409 || (res.ok && data.city !== mapVersion)) {
			daily.board = null;
			daily.status = "City updated · Reload for today’s trial";
			return;
		}
		if (!res.ok || !Array.isArray(data.rows)) throw Error();
		data.expires = Date.now() + data.remaining;
		daily.board = data;
		daily.status = run
			? data.pb === run.ms
				? "Personal best saved"
				: "Best " + clockTime(data.pb)
			: "";
	} catch {
		if (request !== serial) return;
		daily.status = run
			? "Time not saved · Check connection or daily reset"
			: "Leaderboard offline · Retry";
		if (!run) daily.board = null;
	}
}
let trace: number[] = [],
	day = 0;
function sample(p: Driver) {
	trace.push(
		Math.round(p.x * 10),
		Math.round(p.z * 10),
		Math.round(Math.atan2(Math.sin(p.a), Math.cos(p.a)) * 1000),
	);
}
export function startDaily() {
	const board = daily.board!;
	day = board.day;
	trace = [];
	return dailyCourse(board.index);
}
export function recordDaily(p: Driver, r: Race) {
	if (r.time < 0) return;
	// Keep the ghost at the curb for the penalty interval. Maintain the
	// same 10 Hz time base and valid displacement between consecutive frames.
	while (r.time + 0.00001 >= trace.length / 30) sample(p);
}
export function finishDaily(p: Driver, r: Race) {
	if (r.time > (trace.length / 3 - 1) * 0.1 + 0.001) sample(p);
	return leaderboard(0, { day, ms: Math.round(r.time * 1000), trace });
}
export function makeGhost(parent: T.Group) {
	const model = car(0),
		g = model.g;
	g.remove(model.light);
	model.body.remove(model.glow);
	g.traverse((o) => {
		if (o instanceof T.Mesh) {
			o.material = new T.MeshBasicMaterial({
				color: o.material === model.paint ? 0x53fffa : 0x5584cf,
				transparent: true,
				opacity: 0.29,
				depthWrite: false,
			});
		}
	});
	parent.add(g);
	g.visible = false;
	return (r: Race | null) => {
		const frames = daily.board?.trace;
		g.visible = false;
		if (!r?.daily || !daily.ghost || !frames?.length || r.time < 0) return;
		const f = r.time * 10,
			i = Math.floor(f) * 3,
			t = f % 1;
		if (i + 5 >= frames.length) return;
		const lerp = (k: number) =>
			(frames[i + k] * (1 - t) + frames[i + k + 3] * t) / 10;
		const x = lerp(0),
			z = lerp(1),
			a = frames[i + 2] / 1000,
			delta = frames[i + 5] / 1000 - a;
		g.visible = true;
		g.position.set(x, height(x, z) + 0.045, z);
		g.rotation.y = -a - Math.atan2(Math.sin(delta), Math.cos(delta)) * t;
	};
}
