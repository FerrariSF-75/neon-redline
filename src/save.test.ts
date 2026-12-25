import { expect, test } from "vitest";
import { parse } from "./save";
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
