import { test, expect } from "vitest";
import { spawn, drive, step } from "./drive";
test("boost and impact", () => {
	const p = spawn();
	for (let i = 0; i < 3 / step; i++) drive(p, { KeyW: true, ShiftLeft: true });
	expect(p.v).toBeGreaterThan(50);
	p.x = 15;
	p.z = 50;
	p.a = Math.PI / 2;
	drive(p, {});
	expect(p.v).toBeLessThan(0);
});
import { interpolate } from "./drive";
test("stationary and resting contact stay still", () => {
	const p = spawn(15, 40);
	for (let i = 0; i < 2000; i++) drive(p, {});
	expect(p).toEqual(spawn(15, 40));
});
test("interpolate without mutating solver", () => {
	const p = spawn(),
		q = spawn(0, 78);
	expect(interpolate(p, q, 0.25).z).toBe(79.5);
	expect(p.z).toBe(80);
});
test("glancing contact preserves along-road momentum", () => {
	const p = spawn(15, 50);
	p.v = 42;
	p.a = 0.2;
	drive(p, {});
	expect(p.v).toBeGreaterThan(39);
	expect(p.x).toBe(15);
});
test("fixed-step results agree at 30, 60 and 144 Hz", () => {
	function run(hz: number) {
		const p = spawn();
		let accumulator = 0;
		for (let i = 0; i < hz * 3; i++) {
			accumulator += 1 / hz;
			while (accumulator + 1e-10 >= step) {
				drive(p, { KeyW: true });
				accumulator -= step;
			}
		}
		return p;
	}
	expect(run(30)).toEqual(run(144));
	expect(run(60)).toEqual(run(144));
});
test("low condition reduces acceleration and suspension settles", () => {
	const a = spawn(),
		b = spawn();
	b.hp = 10;
	for (let i = 0; i < 120; i++) {
		drive(a, { KeyW: true });
		drive(b, { KeyW: true });
	}
	expect(b.v).toBeLessThan(a.v);
	expect(a.pitch).toBeGreaterThan(0);
	for (let i = 0; i < 2400; i++) drive(a, {});
	expect(Math.abs(a.pitch) + Math.abs(a.compression)).toBeLessThan(0.00001);
});
