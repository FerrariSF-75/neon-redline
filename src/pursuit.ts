import { edges, nodes, district, districts } from "./roads";

// Enumerate undirected simple circuits once, independent of start and orientation.
function circuits() {
	const graph = nodes.map((_, i) =>
		edges
			.filter((e) => e.a === i || e.b === i)
			.map((e) => ({ to: e.a === i ? e.b : e.a, samples: e.path.length - 1 })),
	);
	const loops: number[][] = [];
	function walk(ids: number[], length: number) {
		const start = ids[0];
		for (const { to, samples } of graph[ids[ids.length - 1]]) {
			const total = length + samples;
			if (total > 1080 || to < start) continue;
			if (to === start) {
				if (ids.length >= 4 && total >= 420 && ids[1] < ids[ids.length - 1])
					loops.push(ids);
			} else if (ids.length < 10 && !ids.includes(to))
				walk([...ids, to], total);
		}
	}
	for (const i of nodes.keys()) walk([i], 0);
	// Spread the fixed daily roster across the full city catalogue.
	return Array.from(
		{ length: 100 },
		(_, i) => loops[Math.floor((i * loops.length) / 100)],
	);
}
export const loops = circuits();
export function drawRoute(recent: number[], random = Math.random) {
	const pool = loops.map((_, i) => i).filter((i) => !recent.includes(i));
	const index = pool[Math.floor(random() * pool.length)];
	const ids = [...loops[index]];
	if (random() < 0.5) ids.reverse();
	const options = ids.filter(
		(_, i) => ids[i] < 30 && ids[(i + 1) % ids.length] < 30,
	);
	const start = ids.indexOf(
		options[Math.floor(random() * options.length)] ?? ids[0],
	);
	const route = [...ids.slice(start), ...ids.slice(0, start), ids[start]];
	recent.unshift(index);
	recent.length = Math.min(recent.length, Math.min(40, loops.length - 1));
	return {
		ids: route,
		name:
			districts[district(...nodes[route[0]])] +
			" · " +
			String(index + 1).padStart(3, "0"),
	};
}
export function nextRoute() {
	const key = "neon-pursuit-history";
	let list: number[] = [];
	try {
		const raw = JSON.parse(localStorage.getItem(key) || "[]");
		if (Array.isArray(raw))
			list = raw
				.filter((n) => Number.isInteger(n) && !!loops[n])
				.slice(0, Math.min(40, loops.length - 1));
	} catch {}
	const route = drawRoute(list);
	try {
		localStorage.setItem(key, JSON.stringify(list));
	} catch {}
	return route;
}
