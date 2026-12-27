import * as T from "three";
import { edges, nodes, height } from "./roads";
import { point } from "./race";

type Street = (typeof edges)[number];
export const exits = nodes.map((_, j) =>
	edges.filter((e) => e.a === j || e.b === j),
);
const slot = 10;
const approaches = exits.flatMap((roads, node) =>
	roads.length < 3
		? []
		: roads.map((edge, index) => {
				const dir = edge.b === node ? 1 : -1;
				const last = edge.path.length - 1;
				const step = edge.length / last;
				// Markings are 3.46 road samples back from the center. Leave space for the nose.
				const line = (dir === 1 ? 3.54 : 3.46) * step;
				const pos = point(
					edge.path,
					dir === 1 ? last - line / step : line / step,
				);
				return {
					node,
					edge,
					dir,
					index,
					count: roads.length,
					line,
					step,
					last,
					...pos,
					a: pos.a + (dir < 0 ? Math.PI : 0),
				};
			}),
);
type Approach = (typeof approaches)[number];
const forward = new Map<Street, Approach>(),
	reverse = new Map<Street, Approach>();
for (const s of approaches) (s.dir > 0 ? forward : reverse).set(s.edge, s);
export const signalFor = (edge: Street, dir: number) =>
	(dir > 0 ? forward : reverse).get(edge);
// Turns are unrestricted, so only one incoming street has right of way.
// Stagger intersections and leave an all-red interval for crossing vehicles.
export function lamp(s: Approach, t: number) {
	const phase = ((t + s.node * 7.17) % (slot * s.count)) - s.index * slot;
	return phase < 0 || phase >= 7.8 ? 0 : phase < 6.2 ? 2 : 1;
}
type Car = {
	edge: Street;
	dir: number;
	lane: number;
	s: number;
	v: number;
	signalSpeed: number;
	committed: boolean;
	turn: unknown;
	crash: { timer: number };
};
type Lane = { cars: Car[] };
export function signals() {
	const lanes = new Map<Approach, Lane[]>();
	for (const signal of approaches)
		lanes.set(signal, [{ cars: [] }, { cars: [] }]);
	return function schedule(cars: Car[], time: number) {
		for (const b of cars) {
			b.signalSpeed = Infinity;
			if (b.turn || b.crash.timer) {
				b.committed = false;
				continue;
			}
			const s = signalFor(b.edge, b.dir);
			if (!s) continue;
			const lane = lanes.get(s);
			if (lane) lane[b.lane > 4 ? 1 : 0].cars.push(b);
		}
		for (const [s, groups] of lanes) {
			const color = lamp(s, time);
			for (const { cars } of groups) {
				cars.sort((a, b) => s.dir * (b.s - a.s));
				let lead: Car | undefined;
				for (const b of cars) {
					const gap = (s.dir === 1 ? s.last - b.s : b.s) * s.step - s.line - 3;
					if (gap < -0.35 || (color === 1 && gap < b.v * 0.72))
						b.committed = true;
					if (color !== 2 && !b.committed) {
						b.signalSpeed = Math.max(
							0,
							Math.min(Math.sqrt(10 * Math.max(0, gap)), gap * 2),
						);
					}
					if (lead) {
						const room = (lead.s - b.s) * s.dir * s.step - 6.2;
						b.signalSpeed = Math.min(
							b.signalSpeed,
							Math.max(0, Math.min(lead.v + room, room * 2.5)),
						);
					}
					lead = b;
				}
				cars.length = 0;
			}
		}
	};
}

export function signalLights(city: T.Group) {
	const pole = new T.InstancedMesh(
		new T.BoxGeometry(),
		new T.MeshStandardMaterial({ color: 0x233040 }),
		approaches.length * 3,
	);
	const bulbs = new T.InstancedMesh(
		new T.CylinderGeometry(0.235, 0.235, 0.09, 12).rotateX(Math.PI / 2),
		new T.MeshBasicMaterial(),
		approaches.length * 3,
	);
	const colors = [0xff173d, 0xffbe32, 0x38ffae].map((n) =>
		new T.Color(n).multiplyScalar(2),
	);
	const dark = new T.Color(0x101622);
	const o = new T.Object3D();
	city.add(pole, bulbs);
	for (const [i, s] of approaches.entries()) {
		const x = s.x + Math.sin(s.a) * 2,
			z = s.z - Math.cos(s.a) * 2,
			y = height(x, z);
		const side = s.edge.width + 0.95;
		const arm = s.edge.width * 0.52;
		const place = (
			u: number,
			v: number,
			w: number,
			d: number,
			h: number,
			l: number,
		) => {
			o.position.set(
				x + u * Math.cos(s.a) - w * Math.sin(s.a),
				y + v,
				z + u * Math.sin(s.a) + w * Math.cos(s.a),
			);
			o.rotation.y = -s.a;
			o.scale.set(d, h, l);
			o.updateMatrix();
			return o.matrix;
		};
		pole.setMatrixAt(i * 3, place(side, 3.6, 0, 0.18, 7.2, 0.18));
		pole.setMatrixAt(
			i * 3 + 1,
			place((side + arm) / 2, 7, 0, side - arm + 0.2, 0.16, 0.16),
		);
		pole.setMatrixAt(i * 3 + 2, place(arm, 6.03, 0, 0.82, 2.13, 0.46));
		for (let j = 0; j < 3; j++)
			bulbs.setMatrixAt(i * 3 + j, place(arm, 6.66 - j * 0.63, 0.25, 1, 1, 1));
	}
	let frame = -1;
	return (time: number) => {
		if (frame === Math.floor(time * 10)) return;
		frame = Math.floor(time * 10);
		for (const [i, s] of approaches.entries()) {
			const lit = lamp(s, time);
			for (let j = 0; j < 3; j++)
				bulbs.setColorAt(i * 3 + j, j === lit ? colors[j] : dark);
		}
		if (bulbs.instanceColor) bulbs.instanceColor.needsUpdate = true;
	};
}
