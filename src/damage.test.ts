import { afterEach, expect, test, vi } from "vitest";
import * as T from "three";
import { car } from "./car";
import { drive, spawn, step } from "./drive";
import {
	frontBumper,
	leftLamp,
	rightLamp,
	rearBumper,
	struts,
	strike,
	undamaged,
} from "./damage";
import { debris } from "./debris";
import { parse } from "./save";

afterEach(() => vi.unstubAllGlobals());

test("an offset impact tears the struck corner only, and practice impacts leave it intact", () => {
	const d = undamaged();
	strike(d, 0.8, -0.6, 1.25, 27);
	expect(d.parts).toBe(frontBumper | leftLamp | struts[0]);
	const other = undamaged();
	strike(other, -0.85, 0.5, -1.25, 30);
	expect(other.parts).toBe(rearBumper | struts[3]);
	const practice = undamaged();
	strike(practice, 1, 0, 1.25, 0);
	expect(practice).toEqual(undamaged());
});

test("a failed front strut causes drag and pulls the car toward the damaged side", () => {
	const road = (x: number, z: number) => ({ x, z, width: 12 });
	const good = spawn(),
		bad = spawn();
	good.v = bad.v = 38;
	bad.parts = struts[2];
	for (let t = 0; t < 2; t += step) {
		drive(good, {}, 0, 1, road);
		drive(bad, {}, 0, 1, road);
	}
	expect(good.a).toBe(0);
	expect(bad.x).toBeGreaterThan(1);
	expect(bad.v).toBeLessThan(good.v - 2);
	expect(bad.roll).toBeLessThan(-0.01);
});

function canvas() {
	vi.stubGlobal("document", {
		createElement: () => ({
			getContext: () => ({ fillRect() {}, fillText() {} }),
		}),
	});
}

test("all six models keep their tire and rim mesh inside the fender at both steering limits", () => {
	canvas();
	for (let id = 0; id < 6; id++) {
		const vehicle = car(id);
		for (const steer of [-1, -0.22, -0.1, 0, 0.1, 0.22, 1]) {
			vehicle.fit(0, steer, 9);
			vehicle.g.updateWorldMatrix(true, true);
			for (const wheel of vehicle.wheels) {
				const box = new T.Box3().setFromObject(wheel, true);
				expect(Math.max(Math.abs(box.min.x), Math.abs(box.max.x))).toBeLessThan(
					1.125,
				);
				if (steer === 0) {
					const tire = new T.Box3().setFromObject(wheel.children[0], true);
					expect(
						Math.max(Math.abs(tire.min.x), Math.abs(tire.max.x)),
					).toBeGreaterThan(1.09);
				}
				expect(box.min.y).toBeGreaterThan(-0.002);
			}
		}
		vehicle.fit(leftLamp | frontBumper | struts[0]);
		expect(vehicle.attachments.get(frontBumper)?.visible).toBe(false);
		expect((vehicle.light.children[0] as T.SpotLight).intensity).toBe(0);
		expect(
			(vehicle.light.children[2] as T.SpotLight).intensity,
		).toBeGreaterThan(0);
		expect(vehicle.wheels[0].parent?.rotation.z).toBeLessThan(-0.1);
		vehicle.fit(0);
		expect(vehicle.attachments.get(frontBumper)?.visible).toBe(true);
		expect(vehicle.wheels[0].parent?.rotation.z).toBe(0);
	}
});

test("detached bumper inherits motion and leaves the scene after settling", () => {
	canvas();
	const v = car(),
		scene = new T.Group(),
		fx = debris(scene),
		p = spawn(10, 0);
	v.g.position.set(10, 1, 0);
	p.v = 30;
	fx.shed(v.attachments.get(frontBumper)!, p);
	expect(scene.children).toHaveLength(1);
	const first = scene.children[0].position.clone();
	fx.tick(0.1);
	expect(scene.children[0].position.z).toBeLessThan(first.z);
	expect(scene.children[0].position.y).toBeGreaterThan(0);
	for (let i = 0; i < 90; i++) fx.tick(0.1);
	expect(scene.children).toHaveLength(0);
});

test("older profiles get all cars repaired without changing credits or progress", () => {
	const old = parse("{}");
	old.owned = [0, 1];
	old.car = 1;
	old.stage = 4;
	old.credits = 13;
	old.integrity = 0;
	old.vehicleHP[0] = 20;
	old.vehicleHP[1] = 0;
	old.brokenParts[0] = rightLamp;
	old.brokenParts[1] = rightLamp | struts[2];
	const repaired = parse(JSON.stringify(old));
	expect(repaired).toEqual({
		...old,
		integrity: 100,
		vehicleHP: old.vehicleHP.map(() => 100),
		brokenParts: old.brokenParts.map(() => 0),
	});
	old.brokenParts[1] = 1024;
	expect(() => parse(JSON.stringify(old))).toThrow();
});

test("wall damage and repairs preserve both shader light slots", () => {
	canvas();
	const vehicle = car();
	const lamps = vehicle.light.children.filter(
		(object): object is T.SpotLight => object instanceof T.SpotLight,
	);
	const power = lamps[0].intensity;
	expect(power).toBeGreaterThan(0);
	for (const bits of [
		leftLamp,
		rightLamp,
		leftLamp | rightLamp | frontBumper,
		0,
	]) {
		vehicle.fit(bits);
		const visible: T.SpotLight[] = [];
		vehicle.light.traverseVisible((object) => {
			if (object instanceof T.SpotLight) visible.push(object);
		});
		expect(visible.map((l) => l.id)).toEqual(lamps.map((l) => l.id));
		expect(visible.map((l) => l.intensity)).toEqual([
			bits & leftLamp ? 0 : power,
			bits & rightLamp ? 0 : power,
		]);
	}
});
