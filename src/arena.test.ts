import { expect, test } from "vitest";
import { arenaChallenges, gates, sweep, activities } from "./arena";
import { spawn, step } from "./drive";

test("each area has a damage-free staging point and unique challenge", () => {
	const arena = arenaChallenges();
	const p = spawn();
	const slide = (x: number, z: number, frames: number, angle = 44) => {
		Object.assign(p, { x, z, v: 28, angle, scoring: true });
		for (let j = 0; j < frames; j++) arena.tick(p, step);
	};
	for (const {
		start: [x, z],
	} of activities) {
		expect(Math.max(Math.abs(x), Math.abs(z))).toBeLessThan(215);
	}
	slide(-31, -66, 200);
	slide(158, 60, 200);
	slide(...(gates[1] as [number, number]), 1);
	expect(arena.gate).toBe(0);
	for (const [x, z] of gates) slide(x, z, 1);
	slide(117, -94, 200, 34);
	expect(arena.done.has(3)).toBe(false);
	slide(117, -94, 180);
	for (let x = -50; x < 50; x += 28 * step) slide(x, sweep(x), 1);
	slide(-91, 103, 60);
	Object.assign(p, { scoring: false, grace: 0.5 });
	arena.tick(p, step);
	slide(-91, 103, 60, -47);
	expect(arena.done.size).toBe(6);
	expect(p.points).toBe(activities.reduce((s, a) => s + a.bonus, 0));
	expect(arena.label(p)).toContain("All 6 clear");
	arena.reset();
	expect(arena.done.size).toBe(0);
});
test("slalom times out, switching after losing the chain earns nothing", () => {
	const arena = arenaChallenges();
	const p = Object.assign(spawn(gates[0][0], gates[0][1]), {
		v: 30,
		scoring: true,
	});
	arena.tick(p, step);
	p.scoring = false;
	for (let j = 0; j < 13 / step; j++) arena.tick(p, step);
	expect(arena.gate).toBe(0);
	Object.assign(p, { x: -91, z: 103, scoring: true, angle: 38 });
	arena.tick(p, 0.5);
	p.scoring = false;
	arena.tick(p, step);
	Object.assign(p, { scoring: true, angle: -42 });
	arena.tick(p, 0.5);
	expect(arena.done.size).toBe(0);
});
test("score attack ends at 60 seconds, freezes its score and resets independently", () => {
	const arena = arenaChallenges();
	const p = Object.assign(spawn(), { points: 1256.1 });
	arena.reset(true);
	for (let i = 0; i < 7199; i++) arena.tick(p, step);
	expect(arena.result).toBeNull();
	arena.tick(p, step);
	p.points = 2000;
	arena.tick(p, step);
	expect(arena.result).toBe(1256);
	arena.reset();
	expect(arena.result).toBeNull();
	expect(arena.remaining).toBe(0);
});
