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
