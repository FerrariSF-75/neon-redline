import { test, expect } from "vitest";
import { loops, drawRoute } from "./pursuit";
import { route } from "./roads";
test("shuffled pursuits use connected circuits without recent repeats", () => {
	expect(loops.length).toBe(100);
	const recent: number[] = [];
	for (let i = 0; i < 100; i++) {
		const old = [...recent],
			c = drawRoute(recent);
		expect(old).not.toContain(recent[0]);
		const line = route(c.ids);
		expect(line[0]).toEqual(line.at(-1));
	}
});
import { begin, point, update } from "./race";
import { spawn, step } from "./drive";
test("red fields take speed, charge and HP once on contact and a wide pass stays clean", () => {
	for (const offset of [0, 7]) {
		const r = begin(16, 1, 2),
			p = spawn();
		r.time = 0;
		r.next = 2;
		r.zones[2].hazard = true;
		r.zones[2].lane = 0;
		Object.assign(p, point(r.path, 2, offset));
		p.v = 40;
		update(r, p, step);
		update(r, p, step);
		expect(r.fieldHits).toBe(offset ? 0 : 1);
		expect(p.hp).toBe(offset ? 100 : 91);
		expect(p.v).toBeCloseTo(offset ? 40 : 23.2);
		expect(p.n).toBe(offset ? 100 : 85);
		expect(r.capture).toBeCloseTo(offset ? 0 : 35, 1);
	}
});
test("every pursuit circuit fits the display pool and closes in gate order", () => {
	for (const loop of loops) {
		const r = begin(16, 1, 1, false, () => 0.9, {
			ids: [...loop, loop[0]],
			name: "Test",
		});
		const p = spawn();
		r.time = 0;
		expect(r.path.length).toBeLessThan(128);
		for (let j = 0; j < r.line.length; j++) {
			Object.assign(p, point(r.line, j));
			p.v = 36;
			update(r, p, step);
		}
		expect(r.next, loop.join("-")).toBe(1);
	}
});
test("a red barrier captures a driver at exactly 65 percent", () => {
	const r = begin(16),
		p = spawn();
	r.time = 0;
	r.next = 2;
	r.capture = 65;
	r.zones[2].hazard = true;
	Object.assign(p, point(r.path, 2, r.zones[2].lane));
	p.v = 40;
	update(r, p, step);
	expect(r.outcome).toBe("Captured");
	expect(r.capture).toBe(100);
});
