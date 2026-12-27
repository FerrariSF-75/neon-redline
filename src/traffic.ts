import { exits, signals, signalLights, signalFor } from "./signals";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import * as T from "three";
import { models, shell, roadWheel } from "./civilian";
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
import { outer } from "./curbs";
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
	if (road.clearance > outer && Number.isFinite(road.clearance)) {
		const ratio = (road.width + outer) / (road.width + road.clearance);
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
		body[panel] = Math.min(
			0.68,
			body[panel] + Math.max(0, impact - 3) * 0.016 * damage,
		);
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
// A stride of five rotates across all four lane and direction assignments.
export function inTraffic(seed: number, r: Race | null) {
	return r ? !r.hunt && !r.daily && seed % 7 < 3 : seed % 5 !== 0;
}
type Pose = ReturnType<typeof point>;
type Turn = { from: Pose; to: Pose; progress: number; length: number };
export function spawnTraffic() {
	return edges.flatMap((edge, i) => {
		const n = 4 * Math.max(1, Math.floor(((edge.path.length - 1) * 6) / 34));
		return Array.from({ length: n }, (_, j) => {
			const dir = j % 2 ? 1 : -1,
				inner = j % 4 < 2,
				lane = inner ? 1.82 + 0.28 * Math.sin(i + j * 1.9) : 5.65,
				base = (inner ? 15 : 10) + ((i * 17 + j * 7) % 6),
				fraction = (j + 0.5 + Math.sin(i + j * 2) * 0.16) / n;
			// Distribute both lanes outside the crossing, without stacking
			// the last two cars against the same stop line.
			const signal = signalFor(edge, dir);
			const safe = signal ? (signal.line + 4) / signal.step : 2;
			const start =
				(dir > 0 ? 2 : safe) + fraction * (edge.path.length - 3 - safe);
			const pos = point(edge.path, start, dir * lane);
			return {
				...pos,
				a: pos.a + (dir < 0 ? Math.PI : 0),
				edge,
				dir,
				lane,
				s: start,
				seed: i * 1009 + j,
				distance: 0,
				signalSpeed: Infinity,
				committed: false,
				base,
				v: base,
				range: Infinity,
				crash: crashState(),
				yielding: false,
				target: base,
				flashUntil: 0,
				lastHorn: -10,
				blockedSince: -1,
				turn: null as Turn | null,
			};
		});
	});
}
type Civilian = ReturnType<typeof spawnTraffic>[number];
function lanePose(b: Civilian) {
	const pos = point(b.edge.path, b.s, b.dir * b.lane);
	if (b.dir < 0) pos.a += Math.PI;
	return pos;
}
// Join offset lanes before reaching the intersection. Jumping directly to the
// next lane at the common center node can put the target 11 metres sideways.
export function followLane(b: Civilian, time: number) {
	const travel = b.v * step;
	if (!b.turn) {
		const last = b.edge.path.length - 1;
		const spacing = b.edge.length / last;
		const remaining = (b.dir > 0 ? last - b.s : b.s) * spacing;
		if (remaining > 13) {
			b.s += (b.dir * travel) / spacing;
			return;
		}
		const j = b.dir === 1 ? b.edge.b : b.edge.a;
		const choices = exits[j].filter((e) => e !== b.edge);
		const from = lanePose(b);
		b.edge = choices[(b.seed + Math.floor(time)) % choices.length] || b.edge;
		b.dir = b.edge.a === j ? 1 : -1;
		const next = b.edge.path.length - 1;
		const lead = Math.min(13, b.edge.length * 0.3);
		b.s = (b.dir > 0 ? lead / b.edge.length : 1 - lead / b.edge.length) * next;
		const to = lanePose(b);
		const chord = Math.hypot(to.x - from.x, to.z - from.z);
		b.turn = {
			from,
			to,
			progress: 0,
			length: Math.max(9, chord + (remaining + lead - chord) * 0.4),
		};
	}
	b.turn.progress += travel / b.turn.length;
	if (b.turn.progress >= 1) b.turn = null;
}
export function trafficPose(b: Civilian) {
	if (!b.turn) return lanePose(b);
	const { from, to, progress: t, length } = b.turn,
		u = 1 - t,
		h = length * 0.4;
	const dx = to.x - from.x,
		dz = to.z - from.z;
	const ax = h * Math.sin(from.a),
		az = -h * Math.cos(from.a);
	const bx = h * Math.sin(to.a),
		bz = -h * Math.cos(to.a);
	const blend = t * t * (3 - 2 * t);
	return {
		x: from.x + blend * dx + 3 * u * t * (u * ax - t * bx),
		z: from.z + blend * dz + 3 * u * t * (u * az - t * bz),
		a: Math.atan2(
			u * u * ax + 2 * u * t * (dx - ax - bx) + t * t * bx,
			-(u * u * az + 2 * u * t * (dz - az - bz) + t * t * bz),
		),
	};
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
		b.turn = null;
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
function flashPool() {
	const n = 48,
		data = new Uint8Array(n * n * 4);
	for (let i = 0; i < n * n; i++) {
		const x = ((i % n) + 0.5) / n - 0.5,
			t = (Math.floor(i / n) + 0.5) / n;
		const spread = 0.09 + 0.37 * t;
		const light =
			Math.max(0, 1 - (x / spread) ** 2) ** 2 *
			Math.sin(Math.PI * t) ** 1.3 *
			(1 - t);
		data.set([182, 226, 255, Math.round(195 * light)], i * 4);
	}
	const map = new T.DataTexture(data, n, n);
	map.magFilter = map.minFilter = T.LinearFilter;
	map.needsUpdate = true;
	return new T.MeshBasicMaterial({
		map,
		blending: T.AdditiveBlending,
		transparent: true,
		depthWrite: false,
	});
}
export function traffic(
	city: T.Group,
	honk?: (pan: number, seed: number) => void,
) {
	const schedule = signals(),
		lights = signalLights(city);
	const cars = spawnTraffic(),
		cube = new T.BoxGeometry(),
		capacity = 144;
	const parts: T.InstancedMesh[] = [];
	function batch(
		geometry: T.BufferGeometry,
		material: T.Material,
		perCar = 1,
		shadows = false,
	) {
		const mesh = new T.InstancedMesh(geometry, material, capacity * perCar);
		mesh.count = 0;
		mesh.frustumCulled = false;
		mesh.castShadow = mesh.receiveShadow = shadows;
		city.add(mesh);
		return parts.push(mesh) - 1;
	}

	const paint = new T.MeshStandardMaterial({
		metalness: 0.35,
		roughness: 0.32,
		side: T.DoubleSide,
	});
	const detail = new T.MeshStandardMaterial({
		vertexColors: true,
		metalness: 0.36,
		roughness: 0.29,
		side: T.DoubleSide,
	});
	const designs = models.map((m) => {
		const [body, trim] = shell(m);
		return {
			body: batch(body, paint, 1, true),
			trim: batch(trim, detail, 1, true),
		};
	});
	const bumper = batch(
		new RoundedBoxGeometry(1, 0.21, 0.29, 1, 0.07).scale(1, 1 / 0.21, 1 / 0.29),
		paint,
		2,
	);
	const tail = batch(cube, new T.MeshBasicMaterial({ color: 0xff283e }), 4);
	const head = batch(cube, new T.MeshBasicMaterial({ color: 0xe3ffff }), 4);
	const wheels = batch(roadWheel(), detail, 4);
	const farWheels = batch(
		new T.CylinderGeometry(1, 1, 0.61, 10).rotateZ(Math.PI / 2),
		new T.MeshStandardMaterial({ color: 0x17191e }),
		4,
	);
	const plane = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
	const shadow = batch(plane, chassisShadow());
	const beams = batch(plane, flashPool(), 2);
	parts[shadow].layers.set(1);
	parts[beams].layers.set(1);
	const colors = [
		"#d8dce1",
		"#626b72",
		"#304d68",
		"#902d33",
		"#d5d0be",
		"#395956",
		"#283040",
		"#f0eee6",
		"#838998",
		"#ad6440",
		"#c1c2c6",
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
		spin = 0,
	) {
		const mesh = parts[i];
		part.position.set(x, y, z);
		part.scale.set(w, h, d);
		part.rotation.set(spin, 0, camber, "ZXY");
		part.updateMatrix();
		matrix.multiplyMatrices(root.matrix, part.matrix);
		mesh.setMatrixAt(mesh.count, matrix);
		if (color) mesh.setColorAt(mesh.count, color);
		mesh.count++;
	}
	let time = 0,
		nextHorn = 0;
	let spawnAge = 0,
		launched = false;
	let activeCars = cars.filter((b) => inTraffic(b.seed, null));
	let mode: Race | null = null;
	const close: ReturnType<typeof spawnTraffic> = [];
	const nearby: Vehicle[] = [];
	function reset() {
		spawnAge = 0;
		launched = false;
		nextHorn = time + 2;
		for (const car of cars) {
			car.range = Infinity;
			car.flashUntil = 0;
			car.blockedSince = -1;
			car.target = car.base;
			car.yielding = false;
		}
		close.length = 0;
	}

	function tick(p: Driver, r: Race | null, damage: number) {
		if (r && (r.time < 0 || r.daily)) return;
		time += step;
		if (Math.abs(p.v) > 1) launched = true;
		if (launched) spawnAge += step;
		// Local following and intersection yielding only need a 10 Hz decision rate.
		const field =
			r && !r.hunt
				? r.bots.map((bot, i) => ({ ...rival(r, i), v: bot.v }))
				: [];
		const decide = Math.floor(time * 10) !== Math.floor((time - step) * 10);
		if (mode !== r) {
			mode = r;
			activeCars = cars.filter((b) => inTraffic(b.seed, r));
			close.length = 0;
			schedule(activeCars, time);
		}
		if (decide || time <= step) {
			schedule(activeCars, time);
			for (const b of close) {
				const sx = Math.sin(b.a),
					sz = -Math.cos(b.a);
				// Match a moving queue instead of alternating between full throttle
				// and a stop. Crossing cars take turns using a stable tie breaker.
				let target = b.base;
				function observe(
					o: { x: number; z: number; a: number; v: number },
					priority: boolean,
				) {
					const dx = o.x - b.x,
						dz = o.z - b.z;
					const gap = dx * sx + dz * sz;
					const lateral = dx * sz - dz * sx;
					if (gap <= 0 || gap > 24) return false;
					const aligned = Math.cos(o.a - b.a);
					const crossing = aligned < 0.7;
					if (crossing && !priority) return false;
					const closing = Math.sin(o.a - b.a) * o.v;
					const intercept = Math.abs(
						lateral - closing * Math.min(0.85, gap / Math.max(5, b.v)),
					);
					if (Math.abs(lateral) > 2.25 && !(crossing && intercept < 2.3))
						return false;
					const lead = crossing ? 0 : Math.max(0, o.v * aligned);
					const safeGap = 5.1 + Math.max(0, b.v - lead) * 0.36;
					target = Math.min(
						target,
						Math.max(
							0,
							Math.min(lead + (gap - safeGap) * 1.35, (gap - 4.9) * 4),
						),
					);
					return gap < 6 + b.v * 0.7 && (crossing || b.v - lead > 3 || gap < 7);
				}
				const blocked = observe(p, true);
				// Allow a cutoff just before the cooldown ends to produce one
				// reaction, without queuing stale honks in a stationary jam.
				if (!blocked) b.blockedSince = -1;
				else if (b.blockedSince < 0) b.blockedSince = time;
				if (
					blocked &&
					time - b.blockedSince < 0.45 &&
					spawnAge > 1.25 &&
					!b.crash.timer &&
					time >= nextHorn &&
					time - b.lastHorn > 8 &&
					b.range < 19
				) {
					b.flashUntil = time + 0.32;
					b.lastHorn = time;
					nextHorn = time + 2.8;
					honk?.(
						Math.max(
							-1,
							Math.min(
								1,
								((b.x - p.x) * Math.cos(p.a) + (b.z - p.z) * Math.sin(p.a)) /
									10,
							),
						),
						b.seed,
					);
				}

				for (const o of field) observe(o, false);
				for (const o of close)
					if (o !== b) observe(o, o.seed < b.seed || o.crash.timer > 0);
				b.target = target;
				b.yielding = target < b.base - 1;
			}
		}
		close.length = 0;

		if (r) rivalContacts(r, p, damage);
		nearby.length = 0;
		for (const b of activeCars) {
			b.distance += b.v * step;
			if (b.crash.timer > 0) {
				advanceCrash(b);
				b.range = Math.hypot(b.x - p.x, b.z - p.z);
				if (b.range < 80) close.push(b);
				if (field.length) nearby.push(b);
				if (b.range < 5 && spawnAge > 1.25) contact(p, b, damage);
				continue;
			}
			const target = Math.min(b.target, b.signalSpeed);
			b.v += (target - b.v) * step * (target < b.v ? 6 : 0.88);
			if (b.signalSpeed < 1) b.v = Math.min(b.v, b.signalSpeed);
			if (b.v < 0.05 && target < 0.05) b.v = 0;
			if (b.signalSpeed < b.base - 1) b.yielding = true;
			followLane(b, time);
			const j = Math.max(0, Math.min(b.edge.path.length - 2, Math.floor(b.s)));
			const [x, z] = b.edge.path[j];
			if (
				(Math.abs(x - p.x) > 330 || Math.abs(z - p.z) > 330) &&
				!field.some((o) => Math.abs(x - o.x) < 100 && Math.abs(z - o.z) < 100)
			) {
				b.yielding = false;
				b.target = b.base;
				b.blockedSince = -1;
				b.x = b.range = Infinity;
				continue;
			}
			const pos = trafficPose(b);
			const heading = pos.a;
			const delta = Math.hypot(pos.x - b.x, pos.z - b.z);
			if (!Number.isFinite(delta)) {
				b.x = pos.x;
				b.z = pos.z;
				b.a = heading;
			} else {
				const ratio = Math.min(
					1,
					(step * Math.max(b.v * 1.45, b.yielding ? 0 : 1)) /
						Math.max(0.001, delta),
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
	function render(_p: Driver, r: Race | null, reduced = false) {
		lights(time);
		for (const m of parts) m.count = 0;

		if (!r?.hunt && !r?.daily)
			for (const b of cars
				.filter(
					(b) =>
						b.range < 268 &&
						(spawnAge > 1.25 || b.range > 4.6) &&
						inTraffic(b.seed, r),
				)
				.sort((a, b) => a.range - b.range)
				.slice(0, capacity)) {
				// A hash independent of spawn lane and density filtering keeps each
				// class represented in both directions and across all modes.
				const hash = Math.imul(b.seed + 1, 0x9e3779b1) >>> 0;
				const type = (hash >>> 16) % models.length;
				const model = models[type],
					design = designs[type];
				root.position.set(b.x, height(b.x, b.z), b.z);
				root.rotation.set(
					height(b.x + Math.sin(b.a), b.z - Math.cos(b.a)) - root.position.y,
					-b.a,
					0,
					"YXZ",
				);
				root.updateMatrix();
				const color =
					colors[
						model.name === "van" && hash % 3 !== 0 ? 7 : hash % colors.length
					];
				const length = model.length;

				const broken = b.crash.damage.parts;
				const flash = !reduced && time < b.flashUntil;
				piece(shadow, 0, 0.04, 0, 3.1, 1, length + 1);
				piece(design.body, 0, 0, 0, 1, 1, 1, color);
				piece(design.trim, 0, 0, 0, 1, 1, 1);
				for (const side of [-1, 1]) {
					if (!(broken & (side < 0 ? frontBumper : rearBumper)))
						piece(
							bumper,
							0,
							0.38,
							side * (length / 2 - 0.085),
							model.width * 0.91,
							0.19,
							0.31,
							color,
						);
					const x = side * (model.width / 2 - 0.294);
					const tailY = model.belt - 0.19;
					const tall = model.name === "van" || model.name === "hatch";
					piece(
						tail,
						x,
						tailY,
						length / 2 + 0.02,
						tall ? 0.175 : 0.39,
						b.yielding ? 0.15 : 0.088,
						0.055,
					);
					piece(
						tail,
						x + side * 0.112,
						tailY + (tall ? 0.142 : -0.049),
						length / 2 + 0.014,
						0.074,
						tall ? 0.37 : 0.14,
						0.068,
					);
					if (!(broken & (side < 0 ? leftLamp : rightLamp))) {
						if (flash)
							piece(beams, side * 0.8, 0.055, -length / 2 - 4, 4.2, 1, 8);
						const y = model.belt - 0.295;
						piece(
							head,
							x,
							y,
							-length / 2 - 0.027,
							flash ? 0.45 : 0.355,
							flash ? 0.16 : 0.086,
							0.055,
						);
						piece(
							head,
							x + side * 0.156,
							y + 0.025,
							-length / 2 - 0.03,
							0.055,
							0.122,
							0.043,
						);
					}
					for (const end of [-1, 1]) {
						const bent =
							broken & struts[(side > 0 ? 2 : 0) + (end > 0 ? 1 : 0)];
						const r = model.radius;
						piece(
							b.range < 85 ? wheels : farWheels,
							side * (model.width / 2 - 0.13),
							r,
							end * model.axle,
							r,
							r,
							r,
							undefined,
							bent ? side * 0.24 : 0,
							b.range < 85 ? -b.distance / r : 0,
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
			// If both adjacent gaps are closed, find a route out of a stopped
			// queue one lane at a time. Check the entire sideways path at low speed.
			const stalled = b.v < 4 && limits[current] < 5;
			let chosen = current;
			if (stalled && !b.commit) {
				for (const target of [2, 3, 1, 0]) {
					if (limits[target] <= limits[chosen] + 1) continue;
					const shift = lanes[target] - b.lane;
					const blocked = obstacles.some((o) => {
						const dx = o.x - pos.x,
							dz = o.z - pos.z;
						const ahead = dx * sin - dz * cos;
						const offset = (dx * cos + dz * sin) * Math.sign(shift);
						return (
							Math.abs(ahead) < 4.6 &&
							offset > 0.65 &&
							offset < Math.abs(shift) + 2.1
						);
					});
					if (!blocked) chosen = target;
				}
				if (chosen !== current) {
					b.desiredLane = lanes[current + Math.sign(chosen - current)];
					b.commit = 0.5;
				}
			}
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
			// Reproject both components of the collision response onto the
			// route so the next tick cannot place the rival back inside a stopped car.
			const separation = (body.x - pos.x) * sin - (body.z - pos.z) * cos;
			const leg = Math.max(
				0,
				Math.min(Math.floor(b.s), r.legLengths.length - 1),
			);
			b.s = Math.max(0, b.s + Math.min(0, separation) / r.legLengths[leg]);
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
