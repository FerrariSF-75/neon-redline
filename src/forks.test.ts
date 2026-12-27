import { expect, test } from "vitest";
import { forkGuides } from "./forks";
import { events } from "./race";
import { edges, nodes, navigate, route, type Point } from "./roads";
import { loops } from "./pursuit";

function verify(line: Point[], loop = false) {
	const guides = forkGuides(line, loop);
	const indices = line.flatMap((p, i) =>
		i &&
		(loop || i + 1 < line.length) &&
		edges.filter((e) => nodes[e.a] === p || nodes[e.b] === p).length > 2
			? [i]
			: [],
	);
	expect(guides.map((g) => g.index)).toEqual(indices);
	for (const g of guides) {
		const entry = line[g.index - 1],
			chosen = line[g.index + 1] ?? line[1];
		const expected = edges
			.flatMap((e) =>
				nodes[e.a] === g.origin
					? [e.path[1]]
					: nodes[e.b] === g.origin
						? [e.path[e.path.length - 2]]
						: [],
			)
			.filter((p) => p !== entry && p !== chosen);
		expect(
			new Set(g.barriers.map((b) => b.exit)),
			"Junction " + nodes.indexOf(g.origin),
		).toEqual(new Set(expected));
	}
}
test("only unused exits get walls on race routes and GPS approaches", () => {
	for (const event of events) verify(event.line);
	for (const e of edges) verify(navigate(...e.path[6], 24));
});
test("guides span lap boundaries and reversed pursuit routes", () => {
	for (const ids of loops) {
		const line = route([...ids, ids[0]]);
		verify(line, true);
		verify(line.reverse(), true);
	}
});
test("GPS starting on a garage junction leaves only the departure street open", () => {
	const line = navigate(...nodes[24], 20);
	const first = forkGuides(line, false, 0)[0];
	expect(first.index).toBe(0);
	expect(first.barriers).toHaveLength(
		edges.filter((e) => e.a === 24 || e.b === 24).length - 1,
	);
	expect(first.barriers.some((b) => b.exit === line[1])).toBe(false);
	expect(forkGuides(line)[0]?.index).not.toBe(0);
});
