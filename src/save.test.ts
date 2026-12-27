import { expect, test } from "vitest";
import { parse } from "./save";
import { mapVersion } from "./mapVersion";
test("rerouted events start new records while the original records and career survive import", () => {
	const old = parse("{}");
	old.mapVersion = 2;
	old.best[3] = 71.25;
	old.stage = 11;
	old.owned.push(1);
	const updated = parse(JSON.stringify(old));
	expect(updated.mapVersion).toBe(mapVersion);
	expect(updated.best.every((entry) => entry === 0)).toBe(true);
	expect(updated.previousCityBest[3]).toBe(71.25);
	expect(updated.stage).toBe(11);
	expect(updated.owned).toEqual([0, 1]);
	expect(parse(JSON.stringify(updated))).toEqual(updated);
});
test("default new fields on older career", () => {
	expect(parse('{"credits":800}').engine).toEqual([0, 0, 0, 0, 0, 0]);
});
test("reject malformed career", () => {
	for (const raw of [
		"null",
		'{"quality":1.3}',
		'{"car":120}',
		'{"owned":[]}',
		'{"version":3}',
	])
		expect(() => parse(raw)).toThrow();
});
