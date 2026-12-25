import { expect, test } from "vitest";
import { edges, navigate, nodes, nearest, dist } from "./roads";
test("all districts reachable and sampled without gaps", () => {
	for (const [i, n] of nodes.entries())
		expect(navigate(...nodes[24], i).at(-1)).toEqual(n);
	for (const { path, width } of edges)
		for (let i = 1; i < path.length; i++) {
			expect(dist(path[i - 1], path[i])).toBeLessThan(7);
			expect(nearest(...path[i]).clearance).toBeLessThanOrEqual(-width + 1e-8);
		}
});
