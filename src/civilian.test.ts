import { expect, test } from "vitest";
import { models, shell, roadWheel } from "./civilian";

test("civilian bodies have distinct silhouettes and inset wheels", () => {
	const profiles = new Set<string>();
	const wheel = roadWheel();
	wheel.computeBoundingBox();
	const halfWidth = wheel.boundingBox?.max.x ?? Infinity;
	for (const model of models) {
		const [paint, trim] = shell(model);
		for (const geo of [paint, trim, wheel]) {
			for (const attr of ["normal", "position", "color"]) {
				expect(geo.getAttribute(attr).array.every(Number.isFinite)).toBe(true);
			}
		}
		paint.computeBoundingBox();
		const bounds = paint.boundingBox;
		if (!bounds) throw new Error(model.name);
		profiles.add([bounds.max.y, bounds.max.z - bounds.min.z].join("/"));
		expect(model.axle + model.radius).toBeLessThan(model.length / 2);
		expect(halfWidth * model.radius).toBeLessThanOrEqual(0.13);
	}
	expect(profiles.size).toBe(5);
});
