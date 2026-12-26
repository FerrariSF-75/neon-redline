import { expect, test } from "vitest";
import { spawn } from "./drive";
import { contact, traffic, spawnTraffic } from "./traffic";
import { Group } from "three";
test("traffic spans the graph and rear impact costs momentum and combo", () => {
	const flow = traffic(new Group());
	expect(flow.count).toBeGreaterThan(500);
	const p = spawn(0, 880);
	p.v = 34;
	p.chain = 220;
	expect(contact(p, { x: 0, z: 876, a: 0, v: 12 }, 1)).toBe(true);
	expect(p.v).toBeLessThan(20);
	expect(p.hp).toBeLessThan(100);
	expect(p.chain).toBe(0);
});
test("next lane stays clear", () => {
	const p = spawn(0, 880);
	p.v = 48;
	expect(contact(p, { x: 3.7, z: 880, a: 0, v: 25 }, 1)).toBe(false);
});
test("busy roads have staggered traffic in both lanes and both directions", () => {
	const cars = spawnTraffic();
	for (const edge of new Set(cars.map((b) => b.edge))) {
		const group = cars.filter((b) => b.edge === edge);
		expect(group.length).toBeGreaterThan(((edge.path.length - 1) * 6) / 11);
		for (const dir of [-1, 1]) {
			const lane = group.filter((b) => b.dir === dir);
			expect(lane.some((b) => b.lane < 3)).toBe(true);
			expect(lane.some((b) => b.lane > 4)).toBe(true);
			for (let i = 1; i < lane.length; i++)
				expect((lane[i].s - lane[i - 1].s) * 6).toBeGreaterThan(9);
		}
	}
});
import { nodes, route } from "./roads";
test("garage exits are safe while waiting to launch", () => {
	const flow = traffic(new Group());
	for (let i = 4; i < 30; i += 5) {
		flow.reset();
		const p = spawn(...nodes[i]),
			target = route([i, i - 4])[1];
		p.a = Math.atan2(target[0] - p.x, p.z - target[1]);
		p.x += 2.3 * Math.cos(p.a);
		p.z += 2.3 * Math.sin(p.a);
		for (let t = 0; t < 480; t++) flow.tick(p, null, 1);
		expect(p.hp, "garage " + i).toBe(100);
	}
});
import { advanceCrash } from "./traffic";
test("offset rear strike transfers linear and angular momentum and dents both cars", () => {
	const b = spawnTraffic()[0],
		p = spawn(
			b.x + Math.sin(b.a) * -3.9 + Math.cos(b.a) * 0.8,
			b.z + Math.cos(b.a) * 3.9 + Math.sin(b.a) * 0.8,
		);
	p.a = b.a;
	p.v = 42;
	b.v = 12;
	const x = b.x,
		z = b.z,
		a = b.a;
	expect(contact(p, b, 1)).toBe(true);
	expect(p.frontDent).toBeGreaterThan(0);
	expect(b.crash.rear).toBeGreaterThan(0);
	expect(Math.hypot(b.crash.vx, b.crash.vz)).toBeGreaterThan(12);
	expect(p.v).toBeLessThan(30);
	for (let i = 0; i < 36; i++) advanceCrash(b);
	expect(Math.abs(b.a - a)).toBeGreaterThan(0.2);
	expect(Math.hypot(b.x - x, b.z - z)).toBeGreaterThan(2);
	for (let i = 0; i < 480 && b.crash.timer; i++) advanceCrash(b);
	expect(b.crash.timer).toBe(0);
	expect(b.v).toBeLessThan(5);
});
