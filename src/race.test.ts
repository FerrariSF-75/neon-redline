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
		expect(r.limit).toBe(36 + h * 7);
	}
});
test("successful objectives bank rewards, failure keeps owned cars", () => {
	const r = begin(17, 1, 1, false, () => 0.8),
		p = spawn(...r.path[0]);
	p.v = 42;
	for (let i = 0; i < 50 / step && !r.done; i++) {
		const a = point(r.path, Math.max(0, r.time) * 0.7, 4);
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
