import { CatmullRomCurve3, Vector3 } from "three";
export type Point = [number, number];
export const districts = [
	"Outer District",
	"Skyline Expressway",
	"Industrial Sector",
	"Waterfront",
	"Neon Downtown",
	"Underground",
];
export const centers: Point[] = districts.map((_, i) => [
	((i % 3) - 1) * 1260,
	i < 3 ? -880 : 880,
]);
export const district = (x: number, z: number) =>
	(z < 0 ? 0 : 3) + (x < -630 ? 0 : x > 630 ? 2 : 1);
export const height = (x: number, z: number) =>
	9 * Math.sin(x / 230) * Math.cos(z / 250) +
	21 * Math.exp(-((x * x + (z + 880) ** 2) / 400000)) -
	17 * Math.exp(-(((x - 1260) ** 2 + (z - 880) ** 2) / 290000));
export const dist = (a: Point, b: Point) =>
	Math.hypot(a[0] - b[0], a[1] - b[1]);
export const nodes: Point[] = [],
	edges: { a: number; b: number; path: Point[]; width: number }[] = [];
const cells = new Map<number, { a: Point; b: Point; width: number }[]>();
const key = (x: number, z: number) =>
	Math.floor(x / 80) * 1000 + Math.floor(z / 80);
function connect(a: number, b: number, via: Point[], width = 8.2) {
	const spline = new CatmullRomCurve3(
		[nodes[a], ...via, nodes[b]].map(([x, z]) => new Vector3(x, 0, z)),
	);
	const path: Point[] = spline
		.getSpacedPoints(Math.ceil(spline.getLength() / 6))
		.map((p) => [p.x, p.z]);
	path[0] = nodes[a];
	path[path.length - 1] = nodes[b];
	edges.push({ a, b, path, width });
	for (let i = 1; i < path.length; i++) {
		const segment = { a: path[i - 1], b: path[i], width };
		for (let dx = -80; dx <= 80; dx += 80)
			for (let dz = -80; dz <= 80; dz += 80) {
				const index = key(segment.a[0] + dx, segment.a[1] + dz);
				if (!cells.has(index)) cells.set(index, []);
				cells.get(index)?.push(segment);
			}
	}
}
for (const [i, [x, z]] of centers.entries()) {
	const n = i * 5;
	nodes.push([x, z - 610], [x + 455, z], [x, z + 610], [x - 455, z], [x, z]);
	for (let j = 0; j < 4; j++) {
		const sx = j < 2 ? 1 : -1,
			sz = j === 0 || j === 3 ? -1 : 1;
		const way: Point[] = [
			[194, -565],
			[355, -425],
			[425, -205],
		];
		if ((i + j) % 3 === 0) way.splice(1, 1, [407, -490], [340, -318]);
		if (i === 0 && j === 2)
			way.splice(
				0,
				3,
				[240, -575],
				[420, -450],
				[160, -300],
				[190, -190],
				[390, -180],
			);
		const via = way.map(([u, v]): Point => [x + sx * u, z - sz * v]);
		connect(
			n + j,
			n + ((j + 1) % 4),
			j % 2 ? via.reverse() : via,
			i === 1 ? 11.1 : 8.2,
		);
	}
	for (const j of i === 0 || i === 3 ? [0, 1, 3] : [0, 1, 2, 3]) {
		const [u, v] = nodes[n + j];
		connect(n + j, n + 4, [
			[
				x + (u - x) * 0.52 + (j % 2 ? 0 : 67),
				z + (v - z) * 0.55 + (j % 2 ? 52 : 0),
			],
		]);
	}
	if (i % 3) connect(n - 4, n + 3, [[x - 630, z + 38]], 9.4);
	if (i >= 3)
		connect(
			n - 13,
			n,
			[
				[x - 72, -100],
				[x + 60, 122],
			],
			9.4,
		);
}
// A four-entry rotary fills the north-west quarter of downtown.
const rotary: Point = [-215, 620];
const ring = (a: number): Point => [
	rotary[0] + 96 * Math.sin(a),
	rotary[1] - 96 * Math.cos(a),
];
for (let i = 0; i < 4; i++) nodes.push(ring((i * Math.PI) / 2));
for (let i = 0; i < 4; i++)
	connect(
		30 + i,
		30 + ((i + 1) % 4),
		[1, 2, 3].map((j) => ring(((i + j / 4) * Math.PI) / 2)),
		7,
	);
connect(24, 32, [[-139, 810]]);
connect(23, 33, [[-405, 667]]);
connect(20, 30, [[-154, 410]]);
export function nearest(x: number, z: number) {
	let best = Infinity,
		X = x,
		Z = z,
		width = 8.2;
	for (const e of cells.get(key(x, z)) || []) {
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
	const points: Point[] = [nodes[ids[0]]];
	for (let i = 1; i < ids.length; i++) {
		const a = ids[i - 1],
			b = ids[i],
			edge = edges.find(
				(e) => (e.a === a && e.b === b) || (e.a === b && e.b === a),
			);
		if (!edge) throw Error("Disconnected route " + a + " " + b);
		points.push(
			...(edge.a === a ? edge.path : [...edge.path].reverse()).slice(1),
		);
	}
	return points;
}
export function navigate(x: number, z: number, end: number) {
	const costs = nodes.map(() => Infinity),
		paths = nodes.map((_, i) => [i]);
	let best = Infinity;
	for (const e of edges)
		for (const [u, v] of e.path) {
			const d = Math.hypot(x - u, z - v);
			if (d < best) {
				best = d;
				costs.fill(Infinity);
				for (const i of [e.a, e.b]) costs[i] = dist([x, z], nodes[i]);
			}
		}
	for (let j = 0; j < nodes.length; j++)
		for (const e of edges)
			for (const [a, b] of [
				[e.a, e.b],
				[e.b, e.a],
			]) {
				const d = costs[a] + e.path.length * 6;
				if (d < costs[b]) {
					costs[b] = d;
					paths[b] = [...paths[a], b];
				}
			}
	const line = route(paths[end]);
	let start: Point[] = [];
	for (const e of edges)
		if (e.a === paths[end][0] || e.b === paths[end][0]) {
			const p = e.a === paths[end][0] ? [...e.path].reverse() : e.path;
			const i = p.findIndex(
				([u, v]) => Math.hypot(x - u, z - v) <= best + 0.01,
			);
			if (i >= 0) start = p.slice(i);
		}
	return [...start, ...line];
}
