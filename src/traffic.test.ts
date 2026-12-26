import { expect, test } from "vitest";
import { spawn } from "./drive";
import { contact, traffic } from "./traffic";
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
