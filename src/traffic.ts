import * as T from "three";
import { chassisShadow } from "./surfaceMaps";
import {
	frontBumper,
	rearBumper,
	leftLamp,
	rightLamp,
	struts,
	strike,
	undamaged,
} from "./damage";
import { edges, height, nearest } from "./roads";
import { point, rival, type Race } from "./race";
import { dent, maxSpeed, step, type Driver } from "./drive";
function crashState() {
	return {
		vx: 0,
		vz: 0,
		spin: 0,
		timer: 0,
		damage: undamaged(),
		front: 0,
		rear: 0,
		side: 0,
	};
}
type Vehicle = {
	racer?: Driver;
	patrol?: Race["bots"][number];
	crash?: ReturnType<typeof crashState>;
	x: number;
	z: number;
	a: number;
	v: number;
};
// Resolve three overlapping contact circles per body so side swipes preserve speed.
export function contact(p: Driver, b: Vehicle, damage: number, police = false) {
	if (Math.abs(p.x - b.x) > 5 || Math.abs(p.z - b.z) > 5) return false;
	const sx = Math.sin(p.a),
		sz = -Math.cos(p.a),
		ux = Math.sin(b.a),
		uz = -Math.cos(b.a);
	let lever = 0,
		playerLever = 0,
		depth = 0,
		nx = 0,
		nz = 0;
	for (const f of [-1.25, 0, 1.25])
		for (const h of [-1.25, 0, 1.25]) {
			const dx = p.x + sx * f - b.x - ux * h,
				dz = p.z + sz * f - b.z - uz * h,
				d = Math.hypot(dx, dz);
			if (2.1 - d > depth) {
				lever = h;
				playerLever = f;
				depth = 2.1 - d;
				nx = d ? dx / d : uz;
				nz = d ? dz / d : -ux;
			}
		}
	if (!depth) return false;
	const a = p.a - p.slip,
		s = Math.sin(a),
		c = Math.cos(a);
	const forward = nx * s - nz * c,
		right = nx * c + nz * s;
	const body = b.crash;
	const vx = body?.timer ? body.vx : b.v * ux,
		vz = body?.timer ? body.vz : b.v * uz;
	const impact = Math.max(
		0,
		vx * nx + vz * nz - p.v * forward - p.side * right,
	);
	const patrol = b.patrol;
	const rear = patrol && forward > 0.55 && nx * ux + nz * uz > 0.55;
	// Absorb rear overlap in the patrol car's path position. Side contacts
	// split the displacement so neither car shoves the other across a lane.
	if (patrol && !rear) {
		const lateral = nx * Math.cos(b.a) + nz * Math.sin(b.a);
		const shift = depth * lateral * 0.55;
		patrol.lane -= shift;
		p.x -= Math.cos(b.a) * shift;
		p.z -= Math.sin(b.a) * shift;
	}
	if (!rear) {
		p.x += nx * depth;
		p.z += nz * depth;
	}
	const road = nearest(p.x, p.z);
	if (road.clearance > 0 && Number.isFinite(road.clearance)) {
		const ratio = road.width / (road.width + road.clearance);
		p.x = road.x + (p.x - road.x) * ratio;
		p.z = road.z + (p.z - road.z) * ratio;
	}
	// Strong frontal hits scrub momentum. Keep rear shoves from launching the player.
	const impulse = rear
		? 0
		: Math.min(
				impact * (body ? 0.66 : police ? 0.55 : 1.04),
				forward > 0 ? 16 : 105,
			);
	if (body && impact > 1) {
		// Inelastic impulse, with torque from the longitudinal contact arm.
		const normal = nx * ux + nz * uz,
			cross = nx * uz - nz * ux;
		body.vx = vx - nx * impulse * 0.86;
		body.vz = vz - nz * impulse * 0.86;
		body.spin = Math.max(
			-4.6,
			Math.min(4.6, body.spin + lever * cross * impulse * 0.16),
		);
		body.timer = Math.min(3.6, 0.45 + impact * 0.063);
		const panel =
			Math.abs(normal) < 0.58 ? "side" : normal > 0 ? "front" : "rear";
		strike(
			body.damage,
			normal,
			-cross,
			lever,
			Math.max(0, impact - 4) * damage,
		);
		body[panel] = Math.min(0.68, body[panel] + Math.max(0, impact - 3) * 0.016);
	}
	p.v = Math.max(-14, Math.min(maxSpeed, p.v + impulse * forward));
	p.side = Math.max(-24, Math.min(24, p.side + impulse * right));
	if (!p.hit && !patrol?.contactTime && impact > 1) {
		p.hit = 0.52;
		if (impact > 5) {
			p.v *= 1 - Math.min(rear ? 0.13 : 0.24, impact * 0.009);
			dent(p, nx, nz, impact, damage, playerLever);
			if (b.racer) {
				b.racer.a = b.a;
				dent(b.racer, -nx, -nz, impact, damage, lever);
				b.racer.hp = Math.max(
					0,
					b.racer.hp - Math.min(36, impact * 0.72) * damage,
				);
			}
			p.notice = police ? "POLICE HIT" : "IMPACT";
			p.flash = 0.85;
		}
		p.hp = Math.max(
			0,
			p.hp - Math.min(36, (impact - 1) * (police ? 0.72 : 0.81)) * damage,
		);
	}
	if (p.chain) {
		p.notice = "CHAIN LOST";
		p.flash = 1;
	}
	p.mult = 1;
	p.chain = p.clean = p.grace = p.earned = 0;
	p.scoring = false;
	return true;
}
const exits = Array.from(
	{ length: Math.max(...edges.map((e) => Math.max(e.a, e.b))) + 1 },
	(_, j) => edges.filter((e) => e.a === j || e.b === j),
);
export function spawnTraffic() {
	return edges.flatMap((edge, i) => {
		const n = 4 * Math.max(1, Math.floor(((edge.path.length - 1) * 6) / 34));
		return Array.from({ length: n }, (_, j) => {
			const dir = j % 2 ? 1 : -1,
				inner = j % 4 < 2,
				lane = inner ? 1.82 + 0.28 * Math.sin(i + j * 1.9) : 5.65,
				base = (inner ? 15 : 10) + ((i * 17 + j * 7) % 6),
				s =
					2 +
					((j + 0.5 + Math.sin(i + j * 2) * 0.16) / n) * (edge.path.length - 5);
			const pos = point(edge.path, s, dir * lane);
			return {
				...pos,
				a: pos.a + (dir < 0 ? Math.PI : 0),
				edge,
				dir,
				lane,
				s,
				seed: i * 1009 + j,
				base,
				v: base,
				range: Infinity,
				crash: crashState(),
				yielding: false,
			};
		});
	});
}
export function advanceCrash(b: ReturnType<typeof spawnTraffic>[number]) {
	const c = b.crash;
	c.timer = Math.max(0, c.timer - step);
	b.x += c.vx * step;
	b.z += c.vz * step;
	b.a += c.spin * step;
	const road = nearest(b.x, b.z);
	if (road.clearance > 0 && Number.isFinite(road.clearance)) {
		const nx = (b.x - road.x) / (road.width + road.clearance),
			nz = (b.z - road.z) / (road.width + road.clearance);
		const strike = Math.max(0, c.vx * nx + c.vz * nz);
		b.x -= nx * road.clearance;
		b.z -= nz * road.clearance;
		c.vx -= nx * strike * 1.26;
		c.vz -= nz * strike * 1.26;
	}
	const drag = Math.exp(-1.48 * step);
	c.vx *= drag;
	c.vz *= drag;
	c.spin *= Math.exp(-1.9 * step);
	b.v = Math.hypot(c.vx, c.vz);
	if (!c.timer) {
		let best = Infinity;
		for (const edge of edges)
			for (const [i, [x, z]] of edge.path.entries()) {
				const d = (b.x - x) ** 2 + (b.z - z) ** 2;
				if (d < best) {
					best = d;
					b.edge = edge;
					b.s = i;
				}
			}
		b.dir = Math.cos(point(b.edge.path, b.s).a - b.a) > 0 ? 1 : -1;
		b.base = Math.max(
			5,
			b.base * (1 - 0.45 * Math.max(c.front, c.rear, c.side)),
		);
	}
}
export function traffic(city: T.Group) {
	const cars = spawnTraffic(),
		cube = new T.BoxGeometry(),
		capacity = 144;
	const parts = [
		new T.MeshStandardMaterial({ metalness: 0.45, roughness: 0.42 }),
		new T.MeshStandardMaterial({ color: 0x0b1224 }),
		new T.MeshBasicMaterial({ color: 0xff244c }),
		new T.MeshBasicMaterial({ color: 0xe3ffff }),
		new T.MeshStandardMaterial({ color: 0x101018 }),
		chassisShadow(),
	].map((material, index) => {
		const m = new T.InstancedMesh(
			index === 5
				? new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
				: index === 4
					? new T.CylinderGeometry(0.5, 0.5, 1, 12).rotateZ(Math.PI / 2)
					: cube,
			material,
			capacity * 10,
		);
		m.frustumCulled = false;
		if (index === 5) m.layers.set(1);
		m.castShadow = index < 2;
		m.receiveShadow = index < 2;
		city.add(m);
		return m;
	});
	const colors = [
		"#cf493a",
		"#8a95aa",
		"#255da4",
		"#eef4ff",
		"#cd892b",
		"#322842",
		"#519182",
	].map((c) => new T.Color(c));
	const root = new T.Object3D(),
		part = new T.Object3D(),
		matrix = new T.Matrix4();
	function piece(
		i: number,
		x: number,
		y: number,
		z: number,
		w: number,
		h: number,
		d: number,
		color?: T.Color,
		camber = 0,
	) {
		const mesh = parts[i];
		part.position.set(x, y, z);
		part.scale.set(w, h, d);
		part.rotation.z = camber;
		part.updateMatrix();
		matrix.multiplyMatrices(root.matrix, part.matrix);
		mesh.setMatrixAt(mesh.count, matrix);
		if (color) mesh.setColorAt(mesh.count, color);
		mesh.count++;
	}
	let time = 0;
	let spawnAge = 0,
		launched = false;
	const close: ReturnType<typeof spawnTraffic> = [];
	const nearby: Vehicle[] = [];
	function reset() {
		spawnAge = 0;
		launched = false;
		for (const car of cars) car.range = Infinity;
		close.length = 0;
	}

	function tick(p: Driver, r: Race | null, damage: number) {
		if (r && r.time < 0) return;
		time += step;
		if (Math.abs(p.v) > 1) launched = true;
		if (launched) spawnAge += step;
		// Local following and intersection yielding only need a 10 Hz decision rate.
		const field = r && !r.hunt ? r.bots.map((_, i) => rival(r, i)) : [];
		const decide = Math.floor(time * 10) !== Math.floor((time - step) * 10);
		if (decide) {
			for (const b of close) {
				const sx = Math.sin(b.a),
					sz = -Math.cos(b.a);
				function ahead(o: { x: number; z: number }) {
					const dx = o.x - b.x,
						dz = o.z - b.z,
						gap = dx * sx + dz * sz;
					return (
						gap > 0 &&
						gap < 6 + b.v * 0.72 &&
						Math.abs(dx * sz - dz * sx) < 2.25
					);
				}
				b.yielding =
					ahead(p) ||
					field.some((o) => Math.cos(o.a - b.a) > 0.7 && ahead(o)) ||
					close.some(
						(o) =>
							o !== b &&
							ahead(o) &&
							(Math.cos(o.a - b.a) > 0.7 || o.seed < b.seed),
					);
			}
		}
		close.length = 0;

		if (r) rivalContacts(r, p, damage);
		nearby.length = 0;
		for (const b of cars) {
			if (r && (r.hunt || b.seed % 7 >= 3)) continue;
			if (b.crash.timer > 0) {
				advanceCrash(b);
				b.range = Math.hypot(b.x - p.x, b.z - p.z);
				if (b.range < 80) close.push(b);
				if (field.length) nearby.push(b);
				if (b.range < 5 && spawnAge > 1.25) contact(p, b, damage);
				continue;
			}
			b.v += ((b.yielding ? 0 : b.base) - b.v) * step * (b.yielding ? 4 : 0.66);
			b.s += (b.dir * b.v * step) / 6;
			if (b.s < 0 || b.s > b.edge.path.length - 1) {
				const j = b.dir === 1 ? b.edge.b : b.edge.a;
				const choices = exits[j].filter((e) => e !== b.edge);
				b.edge =
					choices[(b.seed + Math.floor(time)) % choices.length] || b.edge;
				b.dir = b.edge.a === j ? 1 : -1;
				b.s = b.dir === 1 ? 0 : b.edge.path.length - 1;
			}
			const j = Math.max(0, Math.min(b.edge.path.length - 2, Math.floor(b.s)));
			const [x, z] = b.edge.path[j];
			if (
				(Math.abs(x - p.x) > 330 || Math.abs(z - p.z) > 330) &&
				!field.some((o) => Math.abs(x - o.x) < 100 && Math.abs(z - o.z) < 100)
			) {
				b.yielding = false;
				b.x = b.range = Infinity;
				continue;
			}
			const pos = point(b.edge.path, b.s, b.dir * b.lane);
			const heading = pos.a + (b.dir < 0 ? Math.PI : 0);
			const delta = Math.hypot(pos.x - b.x, pos.z - b.z);
			if (delta > 15) {
				b.x = pos.x;
				b.z = pos.z;
				b.a = heading;
			} else {
				const ratio = Math.min(
					1,
					(step * Math.max(b.v * 1.45, 1)) / Math.max(0.001, delta),
				);
				b.x += (pos.x - b.x) * ratio;
				b.z += (pos.z - b.z) * ratio;
				b.a +=
					Math.atan2(Math.sin(heading - b.a), Math.cos(heading - b.a)) * 0.08;
			}
			const separation = Math.hypot(b.x - p.x, b.z - p.z);
			b.range = separation;
			const local =
				separation < 80 ||
				field.some((o) => Math.abs(b.x - o.x) < 80 && Math.abs(b.z - o.z) < 80);
			if (local) close.push(b);
			if (local && field.length) nearby.push(b);
			if (spawnAge > 1.25 && separation < 5) contact(p, b, damage);
		}
		if (r && field.length) raceTraffic(r, p, nearby, decide);
	}
	function render(_p: Driver, r: Race | null) {
		for (const m of parts) m.count = 0;

		if (!r?.hunt && !r?.daily)
			for (const b of cars
				.filter(
					(b) =>
						b.range < 268 &&
						(spawnAge > 1.25 || b.range > 4.6) &&
						(!r || b.seed % 7 < 3),
				)
				.sort((a, b) => a.range - b.range)
				.slice(0, capacity)) {
				const type = b.seed % 4,
					h = [0.7, 0.64, 0.74, 0.85][type],
					length = [4.25, 4.55, 4.7, 4.35][type] - b.crash.front - b.crash.rear;
				const shift = (b.crash.front - b.crash.rear) / 2;
				root.position.set(b.x, height(b.x, b.z), b.z);
				root.rotation.set(
					height(b.x + Math.sin(b.a), b.z - Math.cos(b.a)) - root.position.y,
					-b.a,
					0,
					"YXZ",
				);
				root.updateMatrix();
				const color = colors[b.seed % colors.length];
				piece(5, 0, 0.04, shift, 3.3, 1, length + 1.2);
				const broken = b.crash.damage.parts;
				const top = 0.59 + h / 2;
				piece(0, 0, (top + 0.63) / 2, shift, 1.98, top - 0.63, length, color);
				piece(0, 0, 0.45, shift, 1.92 - b.crash.side * 0.55, 0.36, 1.98, color);
				piece(1, 0, 0.41, shift, 1.36, 0.38, length - 0.2);
				const roof = [1.53, 1.27, 1.66, 1.96][type],
					back = [0.37, 0.07, 0.26, 0.55][type],
					depth = [2.82, 2.23, 3.16, 2.99][type];
				piece(1, 0, (roof + 0.83) / 2, back, 1.66, roof - 0.83, depth);
				piece(0, 0, roof, back, 1.7, 0.089, depth, color);
				if (!(broken & rearBumper))
					piece(0, 0, 0.46, shift + length / 2 - 0.14, 1.9, 0.36, 0.32, color);
				if (!(broken & frontBumper))
					piece(0, 0, 0.46, shift - length / 2 + 0.14, 1.9, 0.36, 0.32, color);
				for (const s of [-1, 1])
					piece(
						0,
						s * 0.84,
						(roof + 0.83) / 2,
						back,
						0.038,
						roof - 0.83,
						0.085,
						color,
					);
				for (const side of [-1, 1]) {
					piece(
						2,
						side * 0.65,
						0.78 - b.crash.rear * 0.4,
						shift + length / 2,
						0.48,
						0.105,
						0.04,
					);
					if (!(broken & (side < 0 ? leftLamp : rightLamp)))
						piece(
							3,
							side * 0.65,
							0.79 - b.crash.front * 0.4,
							shift - length / 2,
							0.5,
							0.11,
							0.04,
						);
					for (const z of [-1.4, 1.4]) {
						const bent = broken & struts[(side > 0 ? 2 : 0) + (z > 0 ? 1 : 0)];
						piece(
							4,
							side * 0.84,
							0.32,
							z,
							0.2,
							0.64,
							0.64,
							undefined,
							bent ? side * 0.22 : 0,
						);
					}
				}
			}
		for (const m of parts) {
			m.instanceMatrix.needsUpdate = true;
			if (m.instanceColor) m.instanceColor.needsUpdate = true;
		}
	}
	return { reset, render, tick, count: cars.length };
}

export function rivalContacts(r: Race, p: Driver, damage: number) {
	r.bots.forEach((bot, i) => {
		const pos = rival(r, i);
		const ready = !p.hit;
		const vehicle = {
			...pos,
			v: bot.v,
			racer: bot.body,
			patrol: r.hunt ? bot : undefined,
		};
		if (!contact(p, vehicle, damage, r.hunt)) return;
		if (r.hunt) {
			if (ready && p.hit)
				r.capture = Math.min(100, r.capture + 2.5 + r.heat * 0.35);
			bot.contactTime = 0.65;
			const dx = p.x - pos.x,
				dz = p.z - pos.z;
			const along = dx * Math.sin(pos.a) - dz * Math.cos(pos.a);
			const lateral = dx * Math.cos(pos.a) + dz * Math.sin(pos.a);
			if (along > 2 && Math.abs(lateral) < 2.1) {
				const separation = 2.5 + Math.sqrt(2.1 ** 2 - lateral ** 2);
				const index = Math.max(
					0,
					Math.min(r.legLengths.length - 1, Math.floor(bot.s)),
				);
				bot.s -= Math.max(0, separation - along) / r.legLengths[index];
				bot.v = Math.max(0, Math.min(bot.v, p.v));
			}
			return;
		}
		bot.v *= 0.95;
		bot.lane = Math.min(
			6,
			Math.max(-6, bot.lane + (bot.lane > 0 ? 0.11 : -0.11)),
		);
	});
}

// The same live traffic bodies remain active around competitors beyond the camera.
export function raceTraffic(
	r: Race,
	p: Driver,
	cars: Vehicle[],
	decide: boolean,
) {
	if (r.hunt || r.time < 0) return;
	const positions = r.bots.map((b, i) => ({ ...rival(r, i), v: b.v }));
	for (const [i, b] of r.bots.entries()) {
		if (b.s >= r.path.length - 1) continue;
		const pos = positions[i],
			sin = Math.sin(pos.a),
			cos = Math.cos(pos.a);
		const body = b.body;
		Object.assign(body, pos);
		body.hit = Math.max(0, body.hit - step);
		b.commit = Math.max(0, b.commit - step);
		if (decide) {
			const lanes = [-5.9, -2, 2, 5.9];
			const obstacles = [
				...cars,
				...positions.filter(
					(o, j) => o !== pos && r.bots[j].s < r.path.length - 1,
				),
				p,
			];
			const limits = lanes.map((lane) => {
				let speed = Infinity;
				for (const o of obstacles) {
					const dx = o.x - pos.x,
						dz = o.z - pos.z;
					const gap = dx * sin - dz * cos;
					if (gap < -7 || gap > 78) continue;
					const lateral = b.lane + dx * cos + dz * sin;
					const crossing = Math.abs(Math.sin(o.a - pos.a)) * 1.2;
					if (Math.abs(lateral - lane) > 2.18 + crossing) continue;
					if (gap < 0) {
						if (Math.abs(lane - b.lane) > 2) return -1;
						continue;
					}
					const along = o.v * Math.cos(o.a - pos.a);
					if (
						along < -2 &&
						Math.abs(lane - b.lane) > 2 &&
						gap < 6 + (b.v - along) * 0.88
					)
						return -1;
					const available = gap - 5.5 + Math.min(0, along) * 0.65;
					speed = Math.min(
						speed,
						Math.sqrt(Math.max(0, Math.max(0, along) ** 2 + 76 * available)),
					);
				}
				return speed;
			});
			const current = lanes.reduce(
				(best, l, j) =>
					Math.abs(l - b.lane) < Math.abs(lanes[best] - b.lane) ? j : best,
				0,
			);
			let chosen = current;
			if (!b.commit && limits[current] < b.pace) {
				for (const j of [current + 1, current - 1]) {
					if (limits[j] < 0 || j < 0 || j >= lanes.length) continue;
					const margin = j >= 2 && chosen < 2 ? 0 : 3;
					if (limits[j] > limits[chosen] + margin) chosen = j;
				}
				if (chosen !== current) b.commit = 0.39;
			}
			if (!b.commit || chosen !== current) b.desiredLane = lanes[chosen];
			const destination = lanes.indexOf(b.desiredLane);
			const passing =
				b.commit > 0 &&
				destination >= 0 &&
				destination !== current &&
				limits[destination] > limits[current];
			b.speedLimit = Math.max(
				0,
				passing
					? Math.min(limits[destination], limits[current] + 14)
					: limits[current],
			);
		}
		for (const car of cars) {
			if (Math.abs(car.x - body.x) > 5 || Math.abs(car.z - body.z) > 5)
				continue;
			if (!contact(body, car, r.difficulty)) continue;
			const lateral = (body.x - pos.x) * cos + (body.z - pos.z) * sin;
			b.lane = Math.max(
				-6.5,
				Math.min(6.5, b.lane + lateral + body.side * 0.04),
			);
			b.v = Math.max(0, body.v);
			b.commit = 0;
		}
		body.side *= Math.exp(-step * 7);
	}
}
