import { expect, test } from "vitest";
import { begin, rival, update } from "./race";
import { drive, step, spawn } from "./drive";
test("straight sprint reachable on starter throttle", () => {
	const p = spawn(0, 360),
		r = begin(0);
	for (let i = 0; i < 40 / step && !r.done; i++) {
		if (r.time >= 0) drive(p, { KeyW: true });
		update(r, p, step);
	}
	expect(r.won).toBe(true);
});
test("sequence and loss", () => {
	const p = spawn(0, -480),
		r = begin(0);
	update(r, p, 30);
	expect(r.next).toBe(1);
	for (const [x, z] of r.path.slice(1)) {
		p.x = x;
		p.z = z;
		update(r, p, 0.1);
	}
	expect(r.done).toBe(true);
	expect(r.won).toBe(false);
	expect(rival(r, 0).z).toBe(-480);
});
test("security deadline", () => {
	const r = begin(3);
	update(r, spawn(), 21);
	expect(r.done && !r.won).toBe(true);
});
