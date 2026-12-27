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
import { drive, spawn, step } from "./drive";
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

import { rival } from "./race";
import { rivalContacts } from "./traffic";

test("rear contact matches patrol speed, clears overlap and leaves the unit in pursuit", () => {
	const r = begin(16, 1, 2, false, () => 0.5);
	r.time = 1;
	r.bots.length = 1;
	const bot = r.bots[0];
	bot.s = 0;
	bot.lane = 0;
	bot.v = 48;
	const at = rival(r, 0);
	const p = spawn(at.x + 4 * Math.sin(at.a), at.z - 4 * Math.cos(at.a));
	p.a = at.a;
	p.v = 40;
	rivalContacts(r, p, 1);
	expect(bot.v).toBeCloseTo(p.v);
	expect(bot.v).toBeGreaterThan(35);
	expect(p.v).toBeLessThanOrEqual(40);
	const pos = rival(r, 0);
	expect(Math.hypot(pos.x - p.x, pos.z - p.z)).toBeCloseTo(4.6, 1);
	const charge = r.capture;
	expect(charge).toBeGreaterThan(0);
	rivalContacts(r, p, 1);
	expect(r.capture).toBe(charge);
	for (let i = 0; i < 120; i++) {
		Object.assign(p, point(r.line, 1 + i * step * 6));
		rivalContacts(r, p, 1);
		update(r, p, step);
	}
	const after = rival(r, 0);
	expect(Math.hypot(after.x - p.x, after.z - p.z)).toBeLessThan(12);
	expect(Math.abs(bot.lane)).toBeGreaterThan(2);
});

test("two flanks build capture faster than a clear road at the same pace", () => {
	function capture(close: boolean) {
		const r = begin(16, 1, 1, false, () => 0.5);
		const p = spawn(...r.path[0]);
		p.a = point(r.line, 0).a;
		p.v = 40;
		r.time = 1;
		if (close) for (const b of r.bots) b.s = 0;
		update(r, p, step);
		expect(r.boxed).toBe(close);
		return r.capture;
	}
	expect(capture(true)).toBeGreaterThan(capture(false));
});

test("sustained containment increases pressure until one flank opens", () => {
	const r = begin(16, 1, 1, false, () => 0.5);
	const p = spawn(...r.path[0]);
	p.a = point(r.line, 0).a;
	p.v = 40;
	r.time = 1;
	for (const b of r.bots) b.s = 0;
	r.boxedSeconds = 2;
	update(r, p, step);
	expect(r.boxedSeconds).toBeGreaterThan(2);
	r.bots[0].s = -1;
	update(r, p, step);
	expect(r.boxedSeconds).toBe(0);
});

function patrolStraight(gap: number) {
	const r = begin(16, 1, 1, false, () => 0.5);
	r.path = Array.from({ length: 31 }, (_, i) => [0, -60 * i]);
	r.line = Array.from({ length: 301 }, (_, i) => [0, -6 * i]);
	r.legLengths = r.path.slice(1).map(() => 60);
	r.next = 3;
	r.time = 1;
	r.bots.length = 1;
	const b = r.bots[0];
	b.s = (120 - gap) / 60;
	b.lane = 0;
	b.v = 40;
	const p = spawn(0, -120);
	p.v = 40;
	r.capture = 40;
	for (const zone of r.zones) zone.hazard = false;
	return { r, p, b };
}
test("capture rises fastest at close range and falls with a clear lead", () => {
	function rate(gap: number) {
		const { r, p } = patrolStraight(gap);
		update(r, p, step);
		return (r.capture - 40) / step;
	}
	expect(rate(4.8)).toBeGreaterThan(rate(10) + 1);
	expect(rate(10)).toBeGreaterThan(rate(14));
	expect(rate(35)).toBeLessThan(-2);
});
test("a two-second boost opens space against a trailing Patrol unit", () => {
	const { r, p } = patrolStraight(10);
	for (let j = 0; j < 240; j++) {
		drive(p, { KeyW: true, ShiftLeft: true }, 0, 1, (x, z) => ({
			x,
			z,
			width: 12,
		}));
		update(r, p, step);
	}
	const gap = rival(r, 0).z - p.z;
	expect(gap).toBeGreaterThan(35);
});
test("a patrol brakes before a sharp turn", () => {
	const { r, p, b } = patrolStraight(15);
	r.line = r.line.map((v, i) => (i > 20 ? [(i - 20) * 6, -120] : v));
	r.path = r.line.filter((_, i) => i % 10 === 0);
	b.v = 45;
	update(r, p, step);
	expect(b.v).toBeLessThan(45);
});
test("a reserve enters from the shoulder with warning and never spawns on top of the player", () => {
	const { r, p } = patrolStraight(40);
	r.time = r.nextCall;
	update(r, p, step);
	const b = r.bots.at(-1)!;
	expect(Math.abs(b.reserve)).toBe(1);
	expect(Math.abs(b.lane)).toBeGreaterThan(7);
	expect(p.z - rival(r, 1).z).toBeGreaterThan(120);
	let seen = false;
	for (let i = 0; i < 480; i++) {
		p.z -= 40 * step;
		update(r, p, step);
		if (!seen && r.radio > 0) {
			expect(b.v).toBe(0);
			seen = true;
		}
	}
	expect(seen).toBe(true);
	expect(b.v).toBeGreaterThan(10);
	expect(Math.abs(b.lane)).toBeLessThan(5);
});
