import { loops } from "./pursuit";
import { begin } from "./race";
import { district, districts, nodes } from "./roads";
export function dailyCourse(index: number) {
	const loop = loops[index];
	const r = begin(4, 1, 1, false, () => 0.5, {
		ids: [...loop, loop[0]],
		name: "Daily · " + districts[district(...nodes[loop[0]])],
	});
	r.limit = 600;
	r.daily = true;
	return r;
}
