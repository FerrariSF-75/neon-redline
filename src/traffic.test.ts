import { expect, test } from "vitest";
import { spawn } from "./drive";
import { contact, traffic, spawnTraffic } from "./traffic";
import { Group, InstancedMesh } from "three";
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
import { raceTraffic } from "./traffic";
import { begin, rival, update } from "./race";
import { step } from "./drive";
test("rival changes lane around a slower car, brakes in a queue and transfers impacts", () => {
	const r = begin(0),
		p = spawn(4000, 4000);
	r.time = 3;
	r.bots.length = 1;
	const b = r.bots[0];
	b.lane = b.desiredLane = 2;
	b.v = 38;
	const pos = rival(r, 0);
	function obstacle(gap: number, lane: number) {
		return {
			...spawnTraffic()[0],
			a: pos.a,
			v: 9,
			x: pos.x + gap * Math.sin(pos.a) + lane * Math.cos(pos.a),
			z: pos.z - gap * Math.cos(pos.a) + lane * Math.sin(pos.a),
		};
	}
	const leader = obstacle(17, 0);
	raceTraffic(r, p, [leader], true);
	expect(b.desiredLane).not.toBe(2);
	b.commit = 0;
	raceTraffic(r, p, [leader, obstacle(12, -4), obstacle(12, 4)], true);
	expect(b.desiredLane).toBe(2);
	update(r, p, step);
	expect(b.v).toBeLessThan(38);
	const car = obstacle(4, 0);
	raceTraffic(r, p, [car], false);
	expect(b.v).toBeLessThan(24);
	expect(b.body.hp).toBeLessThan(100);
	expect(car.crash.timer).toBeGreaterThan(0);
});
test("opponents encounter traffic outside the player render radius", () => {
	const r = begin(0, 1, 1, false, () => 0.4),
		flow = traffic(new Group()),
		p = spawn(3500, 3500);
	r.time = 0;
	let slowed = false;
	const finish = [0, 0, 0];
	for (let i = 0; i < 120 * 75 && finish.includes(0); i++) {
		flow.tick(p, r, 1);
		update(r, p, step);
		slowed ||= r.bots.some((b) => b.speedLimit < b.pace);
		r.bots.forEach((b, i) => {
			if (!finish[i] && b.s === r.path.length - 1) finish[i] = r.time;
		});
	}
	expect(Math.max(...finish)).toBeLessThan(75);
	expect(slowed).toBe(true);
	expect(r.bots.every((b) => b.s === r.path.length - 1)).toBe(true);
	expect(r.bots.some((b) => b.body.hp < 100)).toBe(true);
});

import { followLane, inTraffic, trafficPose } from "./traffic";
test("free roam thins traffic evenly while race and pursuit rules stay independent", () => {
	const fleet = spawnTraffic();
	const race = begin(0),
		hunt = begin(16);
	const visible = fleet.filter((b) => inTraffic(b.seed, null));
	expect(visible.length / fleet.length).toBeCloseTo(0.8, 1);
	expect(fleet.every((b) => inTraffic(b.seed, race) === b.seed % 7 < 3)).toBe(
		true,
	);
	expect(fleet.some((b) => inTraffic(b.seed, hunt))).toBe(false);
	race.daily = true;
	expect(fleet.some((b) => inTraffic(b.seed, race))).toBe(false);
	for (const dir of [-1, 1])
		for (const outer of [true, false]) {
			const lane = fleet.filter((b) => b.dir === dir && b.lane > 4 === outer);
			expect(
				lane.filter((b) => inTraffic(b.seed, null)).length / lane.length,
			).toBeCloseTo(0.8, 1);
		}
});
test("traffic follows a continuous turning path between offset lanes", () => {
	const cars = spawnTraffic();
	const checked = new Set();
	for (const b of cars) {
		if (checked.has(b.edge)) continue;
		checked.add(b.edge);
		b.v = 17;
		b.s = b.dir === 1 ? b.edge.path.length - 3 : 2;
		let last = trafficPose(b);
		for (let tick = 0; tick < 300; tick++) {
			followLane(b, 1);
			const next = trafficPose(b);
			if (b.turn)
				expect(Math.hypot(next.x - last.x, next.z - last.z)).toBeLessThan(0.4);
			last = next;
			if (!b.turn) break;
		}
		expect(b.turn).toBeNull();
	}
});

test("a close cutoff triggers a single horn, with a global cooldown", () => {
	const calls: number[] = [];
	const scene = new Group();
	const flow = traffic(scene, (pan) => calls.push(pan));
	flow.reset();
	const p = spawn(3000, 3000);
	p.v = 10;
	const car = spawnTraffic().find(
		(b) =>
			inTraffic(b.seed, null) &&
			b.dir === 1 &&
			b.edge.path.length > 70 &&
			b.s < 9,
	);
	if (!car) throw Error("missing test vehicle");
	for (let i = 0; i < 222; i++) {
		flow.tick(p, null, 1);
		followLane(car, i * step);
	}
	const pos = trafficPose(car);
	p.x = pos.x + Math.sin(pos.a) * 10;
	p.z = pos.z - Math.cos(pos.a) * 10;
	p.a = pos.a;
	p.v = 0;
	// Cut in roughly 150 ms before the initial two-second quiet period ends.
	for (let i = 0; i < 35; i++) flow.tick(p, null, 1);
	const beams = scene.children.at(-1);
	if (!(beams instanceof InstancedMesh)) throw Error("missing flash pool");
	flow.render(p, null);
	expect(beams.count).toBe(2);
	flow.render(p, null, true);
	expect(beams.count).toBe(0);
	for (let i = 0; i < 205; i++) flow.tick(p, null, 1);
	flow.render(p, null);
	expect(beams.count).toBe(0);
	expect(calls).toHaveLength(1);
	expect(Math.abs(calls[0])).toBeLessThanOrEqual(1);
});

import { exits, signalFor, signals, lamp } from "./signals";
test("all signaled junctions rotate green and leave clearance between approaches", () => {
	for (const [node, roads] of exits.entries()) {
		const heads = roads.map((e) => signalFor(e, e.b === node ? 1 : -1));
		if (roads.length < 3) {
			expect(heads.every((s) => !s)).toBe(true);
			continue;
		}
		const seen = new Set<number>();
		let amber = false,
			clear = false,
			conflicts = 0;
		for (let i = 0; i < roads.length * 100; i++) {
			let open = 0;
			for (const s of heads) {
				if (!s) throw Error("missing light");
				const state = lamp(s, i / 10);
				if (state === 2) seen.add(s.index);
				if (state === 1) amber = true;
				if (state > 0) open++;
			}
			if (!open) clear = true;
			if (open > 1) conflicts++;
		}
		expect([seen.size, amber, clear, conflicts]).toEqual([
			roads.length,
			true,
			true,
			0,
		]);
	}
});
test("red holds a queue, green releases the leader first and committed cars clear", () => {
	const b = spawnTraffic().find((b) => signalFor(b.edge, b.dir)?.node === 0);
	if (!b) throw Error("no approach");
	const s = signalFor(b.edge, b.dir)!;
	const stop = (s.line + 3) / s.step;
	b.s = s.dir === 1 ? s.last - stop : stop;
	b.v = 0;
	const follower = { ...b, s: b.s - (b.dir * 6.2) / s.step, v: 0 };
	const schedule = signals();
	const now = s.index * 10;
	schedule([follower, b], now + 8);
	expect(b.signalSpeed).toBeCloseTo(0);
	expect(follower.signalSpeed).toBeCloseTo(0);
	schedule([follower, b], now + 1);
	expect(b.signalSpeed).toBe(Infinity);
	expect(follower.signalSpeed).toBeCloseTo(0);
	b.s += (s.dir * 2) / s.step;
	schedule([b], now + 8);
	expect(b.signalSpeed).toBe(Infinity);
});
test("free roam keeps impact momentum but no part damage", () => {
	const b = spawnTraffic()[0];
	const p = spawn(0, 50);
	Object.assign(b, { x: 0, z: 46, v: 10, a: 0 });
	p.v = 65;
	expect(contact(p, b, 0)).toBe(true);
	expect(p.v).toBeLessThan(65);
	expect(p.hp).toBe(100);
	expect(p.parts | b.crash.damage.parts).toBe(0);
	expect(b.crash.timer).toBeGreaterThan(0);
});
