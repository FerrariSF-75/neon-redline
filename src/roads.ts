import { CatmullRomCurve3, Vector3 } from "three";
import { junctions, streets, type Point } from "./cityLayout";
export type { Point } from "./cityLayout";
export const districts = [
	"Outer District",
	"Skyline Expressway",
	"Industrial Sector",
	"Waterfront",
	"Neon Downtown",
	"Underground",
];
export const nodes = junctions;
export const centers = districts.map((_, i) => nodes[i * 5 + 4]);
export const district = (x: number, z: number) =>
	(z < 0 ? 0 : 3) + (x < -630 ? 0 : x > 630 ? 2 : 1);
export const height = (x: number, z: number) =>
	6 * Math.sin(x / 240) * Math.cos(z / 280) +
	64 * Math.exp(-(((x + 1520) / 500) ** 2 + ((z + 1250) / 580) ** 2)) +
	28 * Math.exp(-(((x + 140) / 525) ** 2 + ((z + 1060) / 695) ** 2)) -
	26 * Math.exp(-(((x - 1260) / 470) ** 2 + ((z - 880) / 465) ** 2));
export const dist = (a: Point, b: Point) =>
	Math.hypot(a[0] - b[0], a[1] - b[1]);

type Edge = {
	a: number;
	b: number;
	path: Point[];
	length: number;
	width: number;
};
export const edges: Edge[] = [];
const streetsByEnds = new Map<number, Point[]>();
const pair = (a: number, b: number) => a * nodes.length + b;
function remember(a: number, b: number, path: Point[]) {
	streetsByEnds.set(pair(a, b), path);
	streetsByEnds.set(pair(b, a), [...path].reverse());
}

const cells = new Map<
	number,
	{ a: Point; b: Point; width: number; path: Point[] }[]
>();
const key = (x: number, z: number) =>
	Math.floor(x / 80) * 1000 + Math.floor(z / 80);
function addEdge(
	a: number,
	b: number,
	path: Point[],
	width: number,
	length: number,
) {
	edges.push({ a, b, path, width, length });
	remember(a, b, path);
	for (let i = 1; i < path.length; i++) {
		const segment = { a: path[i - 1], b: path[i], width, path };
		for (let dx = -80; dx <= 80; dx += 80)
			for (let dz = -80; dz <= 80; dz += 80) {
				const index = key(segment.a[0] + dx, segment.a[1] + dz);
				if (!cells.has(index)) cells.set(index, []);
				cells.get(index)!.push(segment);
			}
	}
}

function connect(
	a: number,
	b: number,
	width: number,
	controls: (Point | number)[],
) {
	const anchors = [a, ...controls, b];
	const spline = new CatmullRomCurve3(
		anchors.map((item) => {
			const [x, z] = typeof item === "number" ? nodes[item] : item;
			return new Vector3(x, 0, z);
		}),
	);
	// Keep road markings, route sampling and traffic continuous through a junction.
	const divisions = (anchors.length - 1) * 64;
	spline.arcLengthDivisions = divisions;
	const lengths = spline.getLengths(divisions);
	const total = lengths[divisions];
	const full = [nodes[a]];
	let from = 0;
	for (let i = 1; i < anchors.length; i++) {
		const id = anchors[i];
		if (typeof id !== "number") continue;
		const start = lengths[from * 64],
			length = lengths[i * 64] - start;
		const steps = Math.ceil(length / 6);
		const prior = anchors[from] as number;
		const section = [nodes[prior]];
		for (let k = 1; k < steps; k++) {
			const p = spline.getPointAt((start + (length * k) / steps) / total);
			section.push([p.x, p.z]);
		}
		section.push(nodes[id]);
		addEdge(prior, id, section, width, length);
		full.push(...section.slice(1));
		from = i;
	}
	// Career routes refer to both ends of a continuous street; the navigation
	// graph uses every intermediate junction so drivers can turn off anywhere.
	if (controls.some((c) => typeof c === "number")) remember(a, b, full);
}
for (const [a, b, w, ...controls] of streets) connect(a, b, w, controls);
for (let i = 0; i < 4; i++) {
	const radius = 76;
	const controls = [1, 2, 3].map((j): Point => {
		const a = ((i + j / 4) * Math.PI) / 2;
		return [-235 + radius * Math.sin(a), 630 - radius * Math.cos(a)];
	});
	connect(30 + i, 30 + ((i + 1) % 4), 7.4, controls);
}

export function nearest(x: number, z: number, exclude?: Point[]) {
	let best = Infinity,
		X = x,
		Z = z,
		width = 8.2;
	for (const e of cells.get(key(x, z)) || []) {
		if (e.path === exclude) continue;
		const [u, v] = e.a,
			dx = e.b[0] - u,
			dz = e.b[1] - v,
			t = Math.max(
				0,
				Math.min(1, ((x - u) * dx + (z - v) * dz) / (dx * dx + dz * dz)),
			);
		const px = u + dx * t,
			pz = v + dz * t,
			d = Math.hypot(x - px, z - pz) - e.width;
		if (d < best) {
			best = d;
			X = px;
			Z = pz;
			width = e.width;
		}
	}
	return { x: X, z: Z, width, clearance: best };
}

export function route(ids: number[]) {
	const line = [nodes[ids[0]]];
	for (let i = 1; i < ids.length; i++) {
		const part = streetsByEnds.get(pair(ids[i - 1], ids[i]));
		if (!part) throw Error("Disconnected route " + ids[i - 1] + " " + ids[i]);
		line.push(...part.slice(1));
	}
	return line;
}

const exits = nodes.map((_, n) => edges.filter((e) => e.a === n || e.b === n));
export function navigate(x: number, z: number, end: number) {
	let nearestEdge = edges[0],
		sample = 0,
		best = Infinity;
	for (const e of edges)
		for (let i = 0; i < e.path.length; i++) {
			const [u, v] = e.path[i],
				squared = (x - u) ** 2 + (z - v) ** 2;
			if (squared < best) {
				best = squared;
				nearestEdge = e;
				sample = i;
			}
		}
	const e = nearestEdge;
	const distanceFromA = (e.length * sample) / (e.path.length - 1);
	const costs = nodes.map(() => Infinity),
		via = nodes.map(() => -1);
	costs[e.a] = distanceFromA;
	costs[e.b] = e.length - distanceFromA;
	const visited = new Set<number>();
	while (!visited.has(end)) {
		let current = -1;
		for (let i = 0; i < nodes.length; i++)
			if (
				!visited.has(i) &&
				costs[i] < (current < 0 ? Infinity : costs[current])
			)
				current = i;
		if (current < 0) throw Error("Unreachable destination " + end);
		visited.add(current);
		for (const street of exits[current]) {
			const next = street.a === current ? street.b : street.a;
			const cost = costs[current] + street.length;
			if (cost < costs[next]) {
				costs[next] = cost;
				via[next] = current;
			}
		}
	}
	const ids = [end];
	for (let n = end; via[n] >= 0; n = via[n]) ids.unshift(via[n]);
	const start =
		ids[0] === e.a
			? e.path.slice(0, sample + 1).reverse()
			: e.path.slice(sample);
	return start.concat(route(ids).slice(1));
}
