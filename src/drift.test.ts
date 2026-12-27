import { expect, test } from "vitest";
import { drive, spawn, step } from "./drive";
const arena = (x: number, z: number) => ({ x, z, width: 200 });
function run(hz = 60, mode = 1, setup = 0, id = 0, stability = true) {
	const p = spawn();
	p.v = 28;
	let remainder = 0;
	const advance = (
		seconds: number,
		right = false,
		left = false,
		space = false,
	) => {
		for (let i = 0; i < seconds * hz; i++) {
			remainder += 1 / hz;
			while (remainder >= step - 1e-10) {
				drive(
					p,
					{ KeyW: true, Space: space, KeyD: right, KeyA: left },
					0,
					1,
					arena,
					id,
					0,
					false,
					stability,
					false,
					mode,
					setup,
				);
				remainder -= step;
			}
		}
		return { ...p };
	};
	const start = advance(3, true, false, true),
		switching = advance(0.3, false, true, true),
		end = advance(1, false, true, true),
		release = advance(0.2),
		rest = advance(3);
	return { start, switching, end, release, rest };
}
test("long keyboard arc, smooth switch, linked score and gradual recovery", () => {
	const { start, switching, end, release, rest } = run();
	expect(start.phase).toBe("Sustained");
	expect(start.angle).toBeGreaterThan(34);
	expect(Math.abs(start.x)).toBeGreaterThan(30);
	expect(start.v).toBeGreaterThan(25);
	expect(switching.phase).toBe("Transition");
	expect(end.angle).toBeLessThan(-30);
	expect(end.mult).toBeGreaterThan(2);
	expect(end.notice).toBe("CLEAN SWITCH");
	expect(Math.abs(release.angle)).toBeGreaterThan(10);
	expect(rest.phase).toBe("Driving");
	expect(Math.abs(rest.angle)).toBeLessThan(0.1);
});
test("presets and car change the actual slip", () => {
	const a = run(60, 1, 1).start,
		b = run(60, 1, 2).start;
	expect(b.angle - a.angle).toBeGreaterThan(12);
	expect(run(60, 2).start.angle).toBeGreaterThan(run(60, 0).start.angle);
	expect(run(60, 1, 0, 2).start.angle).toBeGreaterThan(
		run(60, 1, 0, 3).start.angle,
	);
});
test("drift input is stable across render rates", () => {
	for (const hz of [30, 60, 120, 144])
		expect(run(hz).start).toEqual(run(60).start);
});
test("stationary steering earns nothing and contact breaks a chain", () => {
	const p = spawn();
	for (let i = 0; i < 600; i++) drive(p, { Space: true, KeyD: true });
	expect(p.points).toBe(0);
	const q = run().start;
	q.hit = 0.35;
	drive(q, { Space: true, KeyD: true }, 0, 1, arena);
	expect(q.mult).toBe(1);
	expect(q.chain).toBe(0);
});
test("a tap initiates, throttle carries, countersteer trims, lift unwinds", () => {
	const p = spawn();
	p.v = 29;
	function tick(count: number, gas: boolean, right: boolean, space = false) {
		for (let i = 0; i < count; i++)
			drive(
				p,
				{ KeyW: gas, KeyD: right, KeyA: !right, Space: space },
				0,
				1,
				arena,
			);
	}
	tick(18, true, true, true);
	tick(270, true, true);
	expect(p.scoring).toBe(true);
	const angle = p.angle;
	tick(22, true, false);
	expect(p.direction).toBe(1);
	expect(p.angle).toBeLessThan(angle);
	tick(160, false, true);
	expect(p.slide).toBe(false);
});
import { arenaChallenges } from "./arena";
test("ring goals stay complete and award only once until restart", () => {
	const c = arenaChallenges(),
		p = spawn(-31, -66);
	p.scoring = true;
	p.v = 25;
	for (let i = 0; i < 500; i++) c.tick(p, step);
	expect(c.done.has(0)).toBe(true);
	expect(p.points).toBe(500);
	p.x = 158;
	p.z = 60;
	for (let i = 0; i < 500; i++) c.tick(p, step);
	p.scoring = false;
	p.x = 0;
	p.z = 0;
	c.tick(p, step);
	expect(c.done.size).toBe(2);
	expect(p.points).toBe(1000);
	c.reset();
	expect(c.done.size).toBe(0);
});

test("sport opens up with stability off and stays controllable at multiple frame rates", () => {
	const normal = run();
	const free = run(60, 1, 0, 0, false);
	expect(normal.start.angle).toBeGreaterThan(46);
	expect(free.start.angle).toBeGreaterThan(normal.start.angle + 6);
	expect(free.start.scoring).toBe(true);
	expect(Math.abs(free.release.angle)).toBeGreaterThan(
		Math.abs(normal.release.angle),
	);
	for (const hz of [30, 144])
		expect(run(hz, 1, 0, 0, false).start.angle).toBeCloseTo(
			free.start.angle,
			3,
		);
});
