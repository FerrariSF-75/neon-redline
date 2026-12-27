import { expect, test } from "vitest";
import { events, begin, update, point, rival } from "./race";
import { spawn, step } from "./drive";
import { save, parse, reward } from "./save";
test("18 distinct connected courses with bends", () => {
	expect(new Set(events.map((e) => e.ids.join())).size).toBe(18);
	for (const e of events) {
		expect(e.path.length).toBeGreaterThan(15);
		expect(
			e.path.some(
				(_, i) => Math.cos(point(e.path, i).a - point(e.path, 0).a) < 0.7,
			),
		).toBe(true);
	}
});
test("skip denied and rival completes first", () => {
	const r = begin(0),
		p = spawn(...r.path.at(-1)!);
	for (let i = 0; i < 150 / step; i++) update(r, p, step);
	expect(r.next).toBe(1);
	expect(r.rank).toBe(4);
	for (const [x, z] of r.path.slice(1)) {
		p.x = x;
		p.z = z;
		update(r, p, step);
	}
	expect(r.done && !r.won).toBe(true);
});
test("stationary capture, five heat levels and active opponents", () => {
	for (let h = 1; h <= 5; h++) {
		const r = begin(16, 1, h),
			p = spawn(...r.path[0]);
		const start = rival(r, 0);
		for (let i = 0; i < 80 / step && !r.done; i++) update(r, p, step);
		expect(r.outcome).toBe("Captured");
		expect(rival(r, 0).x).not.toEqual(start.x);
		expect(r.limit).toBe(60 + h * 10);
	}
});
test("successful objectives bank rewards, failure keeps owned cars", () => {
	const r = begin(17, 1, 1, false, () => 0.8),
		p = spawn(...r.path[0]);
	p.v = 42;
	for (let i = 0; i < (r.limit + 4) / step && !r.done; i++) {
		const a = point(
			r.path,
			(Math.max(0, r.time) * 0.7) % (r.path.length - 1),
			4,
		);
		p.x = a.x;
		p.z = a.z;
		update(r, p, step);
	}
	expect(r.won).toBe(true);
	reward(r);
	expect(save.credits).toBe(r.unbanked);
	const other = begin(16);
	other.unbanked = 100;
	other.done = true;
	reward(other);
	expect(save.credits).toBe(r.unbanked + 15);
	expect(save.owned).toEqual([0]);
});
test("legacy saves retain resources and archive unrelated times", () => {
	const data = parse('{"credits":80,"best":[12,0,0,0,0,0]}');
	expect(data.legacy[0]).toBe(12);
	expect(data.best[0]).toBe(0);
});
import { drive } from "./drive";
import { rivalContacts } from "./traffic";
import { nearest } from "./roads";
function simulate(
	id: number,
	heat: number,
	difficulty: number,
	vehicle: number,
	follow: boolean,
	seed = 15,
	physical = false,
	pace = 42,
) {
	const r = begin(id, difficulty, heat, false, () => {
		seed = (seed * 16807) % 2147483647;
		return seed / 2147483647;
	});
	const p = spawn(...r.path[0]);
	p.a = point(r.path, 0).a;
	for (let i = 0; i < 120 * step ** -1 && !r.done; i++) {
		if (r.time >= 0) {
			const zone = r.zones[r.next];
			const lane =
				r.hunt && follow
					? zone.hazard
						? zone.lane > 0
							? -8
							: 8
						: zone.lane * 0.72
					: 0;
			const goal = point(r.path, r.next, lane);
			const direction = Math.atan2(goal.x - p.x, p.z - goal.z) - p.a;
			const steer = Math.max(
				-1,
				Math.min(1, Math.sin(direction) * 3.4 - p.yaw * 0.26),
			);
			drive(
				p,
				{ axis: steer, KeyW: p.v < pace, KeyS: p.v > pace + 4 },
				vehicle * 1.05 + 6,
				1,
				nearest,
				vehicle,
				difficulty,
				false,
				true,
				r.hunt,
			);
		}
		if (physical && r.time >= 0) rivalContacts(r, p, difficulty);
		update(r, p, step);
	}
	return [r.outcome, r.tokens, Math.round(r.capture), r.next, Math.round(p.hp)];
}
test("Nightmare is possible with objective steering but punishes ignoring fields", () => {
	const results = Array.from({ length: 10 }, (_, i) =>
		simulate(17, 5, 1.4, 5, true, i + 1, false, 38),
	);
	expect(results.some((r) => r[0] === "Escaped")).toBe(true);
	expect(results.filter((r) => r[0] !== "Escaped").length).toBeGreaterThan(4);
	for (let i = 1; i <= 10; i++)
		expect(simulate(17, 5, 1.4, 5, false, i)[0]).not.toBe("Escaped");
});
test("multiple cars can reach the Patrol exit", () => {
	for (const id of [0, 2, 5])
		expect(simulate(16, 1, 0.8, id, true)[0]).toBe("Escaped");
});
test("races finish on the line, with rank independent of lateral offset", () => {
	const r = begin(0),
		p = spawn();
	r.time = 1;
	r.next = r.path.length - 1;
	const pos = point(r.path, r.next - 0.04, 5);
	Object.assign(p, pos);
	r.bots[0].s = r.next - 0.05;
	update(r, p, step);
	expect(r.rank).toBe(1);
	expect(r.done).toBe(false);
	Object.assign(p, point(r.path, r.next, 5));
	update(r, p, step);
	expect(r.outcome).toBe("Victory");
});
import { guidance } from "./race";
test("every race accepts the marked road through bends and junctions", () => {
	for (let id = 0; id < 16; id++) {
		const r = begin(id),
			p = spawn();
		r.time = 0;
		for (let j = 0; j < r.line.length && !r.done; j++) {
			Object.assign(p, point(r.line, j));
			update(r, p, step);
			if (!r.done) {
				const nav = guidance(r, p);
				expect(nav.missed, r.name + " sample " + j + " gate " + r.next).toBe(
					false,
				);
				p.slip = 0.75;
				p.a += p.slip;
				expect(guidance(r, p).angle).toBeCloseTo(nav.angle);
				p.slip = 0;
			}
		}
		expect(r.done, r.name).toBe(true);
	}
});

test("physical police contacts allow skilled escapes", () => {
	for (const heat of [1, 5]) {
		const outcomes = [38, 42].flatMap((pace) =>
			Array.from({ length: 12 }, (_, i) =>
				simulate(
					heat === 1 ? 16 : 17,
					heat,
					heat === 1 ? 0.8 : 1.4,
					5,
					true,
					i + 1,
					true,
					pace,
				),
			),
		);
		expect(outcomes.some((row) => row[0] === "Escaped")).toBe(true);
	}
});
test("a healthy field closes a 60 m lead on a 34 HP stock car on a clear straight", () => {
	const race = begin(0, 1, 1, false, () => 0.4);
	race.path = Array.from({ length: 32 }, (_, i) => [0, -60 * i]);
	race.line = Array.from({ length: 311 }, (_, i) => [0, -6 * i]);
	race.legLengths = race.path.slice(1).map(() => 60);
	race.next = 2;
	race.time = 0;
	const p = spawn(0, -60);
	p.hp = 34;
	p.v = 43;
	for (let i = 0; i < 120 * 9; i++) {
		drive(p, { KeyW: true }, 0, 1, (x, z) => ({ x, z, width: 10 }));
		update(race, p, step);
	}
	expect(race.rank).toBe(4);
	expect(race.bots.every((b) => b.body.n < 100)).toBe(true);
});
test("rivals follow the drawn street through every bend of the city races", () => {
	for (const event of events) {
		const r = begin(events.indexOf(event));
		const b = r.bots[0];
		if (!b) continue;
		b.lane = 0;
		for (let i = 0; i < (r.path.length - 2) * 10; i++) {
			b.s = i / 10;
			const pos = rival(r, 0);
			expect(
				Math.hypot(pos.x - r.line[i][0], pos.z - r.line[i][1]),
			).toBeLessThan(0.001);
		}
	}
});
