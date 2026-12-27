import { strike, suspension, undamaged } from "./damage";
import { control, driftState, score, tuning } from "./drift";
export const nitrousThreshold = 25,
	criticalHP = 35,
	maxSpeed = 104;
export const step = 1 / 120;
export const clamp = (x: number, min: number, max: number) =>
	Math.min(max, Math.max(min, x));
export function spawn(x = 0, z = 80) {
	return {
		...driftState(),
		x,
		z,
		a: 0,
		v: 0,
		side: 0,
		steer: 0,
		yaw: 0,
		gas: 0,
		brake: 0,
		roll: 0,
		pitch: 0,
		rollRate: 0,
		pitchRate: 0,
		travel: 0,
		compression: 0,
		spring: 0,
		n: 100,
		hp: 100,
		boost: false,
		slide: false,
		...undamaged(),
		hit: 0,
	};
}
export type Driver = ReturnType<typeof spawn>;
export const offset = (x: number) => x - Math.round(x / 120) * 120;
function grid(x: number, z: number) {
	const dx = offset(x),
		dz = offset(z);
	const vertical = Math.abs(dx) < Math.abs(dz);
	return { x: vertical ? x - dx : x, z: vertical ? z : z - dz, width: 15 };
}
export function interpolate(prev: Driver, current: Driver, t: number) {
	const out = { ...current };
	for (const key of [
		"x",
		"z",
		"a",
		"v",
		"roll",
		"pitch",
		"compression",
		"travel",
		"slip",
		"angle",
		"blend",
		"steer",
	] as const)
		out[key] = prev[key] + (current[key] - prev[key]) * t;
	return out;
}
const follow = (a: number, b: number, k: number) =>
	a + (b - a) * (1 - Math.exp(-k * step));
export function drive(
	p: Driver,
	k: Record<string, boolean | number>,
	power = 0,
	grip = 1,
	road = grid,
	id = 0,
	damage = 1,
	wet = false,
	assist = true,
	limited = false,
	mode = 1,
	setup = 0,
) {
	const mass = [1, 0.89, 1.23, 1.17, 0.95, 1.06][id],
		rear = [0.32, 0.68, 0.89, 0.4, 0.72, 0.5][id],
		v = Math.abs(p.v);
	const gas = +!!k.KeyW,
		reverse = +!!k.KeyS;
	p.boost = !!k.ShiftLeft && p.n > (p.boost ? 0 : nitrousThreshold) && p.v > 5;
	p.n = clamp(p.n + step * (p.boost ? -26 : limited ? 0 : 7), 0, 100);
	const steer = Number(k.axis || 0) || +!!k.KeyD - +!!k.KeyA;
	p.steer = follow(p.steer, steer, steer ? 10 : 15);
	control(p, step, !!k.Space, mode, setup, id, assist);
	p.gas = follow(p.gas, gas, gas ? 7 : 17);
	p.brake = follow(p.brake, reverse, 11);
	const surface = road(p.x, p.z);
	const wheelDamage = suspension(p.parts);
	const traction =
		(1 - 0.09 * wheelDamage.count) *
		grip *
		(wet ? 0.87 : 1) *
		(Math.hypot(p.x - surface.x, p.z - surface.z) > surface.width - 2
			? 0.76
			: 1);
	const health = p.hp < criticalHP ? 0.38 + (0.34 * p.hp) / criticalHP : 1;
	const highGear = clamp((v - 36) / 18, 0, 1);
	const thrust =
		health *
		(20 + power + 6 * highGear) *
		(1 - 0.38 * clamp(v / 65, 0, 1)) *
		(0.65 + 0.35 * Math.min(1, p.hp / 45));
	const acc =
		(p.gas * (p.v < 0 ? 30 : thrust) -
			p.brake * (p.v > 0.1 ? 32 * traction : 9) +
			(p.boost ? 34 * health : 0) -
			(0.0038 + 0.004 * (1 - health)) * p.v * v) /
		mass;
	p.v = clamp(p.v + step * acc, -14, maxSpeed);
	p.v =
		Math.sign(p.v) *
		Math.max(
			0,
			Math.abs(p.v) -
				step *
					(1.6 +
						wheelDamage.count * (0.75 + v * 0.075) +
						p.blend * (2.6 + 0.004 * v * v) +
						Math.abs(p.side) * 0.21),
		);
	const yaw =
		(p.steer * (1 - 0.49 * p.blend) * (1 - 0.13 * wheelDamage.front) +
			wheelDamage.imbalance * 0.042 +
			Math.sin(p.slip) * (0.51 - 0.17 * p.gas)) *
		Math.sign(p.v) *
		Math.min(v / 7, 1) *
		Math.min(2.18, 44 / (v + 4)) *
		traction *
		tuning[setup].turn;
	p.yaw = follow(p.yaw, yaw, (assist && !steer ? 16 : 9) / mass);
	p.a += step * p.yaw;
	p.side +=
		step *
		(-p.v * p.yaw -
			((assist ? 14 : 10) - rear * p.gas * 2) *
				(1 - 0.36 * p.blend) *
				tuning[setup].turn *
				traction *
				p.side);
	// Velocities live in the travel frame, so its normal component survives a change of chassis angle.
	const bearing = p.a - p.slip;
	const sin = Math.sin(bearing),
		cos = Math.cos(bearing);
	let vx = p.v * sin + p.side * cos,
		vz = -p.v * cos + p.side * sin;
	p.x += vx * step;
	p.z += vz * step;
	p.hit = Math.max(0, p.hit - step);
	const edge = road(p.x, p.z),
		dx = p.x - edge.x,
		dz = p.z - edge.z,
		d = Math.hypot(dx, dz);
	// Constrain the swept center to the road envelope. Preserve tangential momentum.
	if (d > edge.width) {
		const nx = dx / d,
			nz = dz / d,
			impact = Math.max(0, vx * nx + vz * nz);
		p.x = edge.x + nx * edge.width;
		p.z = edge.z + nz * edge.width;
		vx -= nx * impact * (impact > 18 ? 1.22 : 1.12);
		vz -= nz * impact * (impact > 18 ? 1.22 : 1.12);
		p.v = vx * sin - vz * cos;
		p.side = vx * cos + vz * sin;
		if (impact > 4 && !p.hit) {
			p.hit = 0.46;
			dent(p, -nx, -nz, impact, damage);
			p.v *= 1 - Math.min(0.38, Math.max(0, impact - 18) * 0.012);
			p.hp = Math.max(
				0,
				p.hp - (impact - 4) * damage * (impact > 18 ? 0.88 : 0.64),
			);
		}
	}
	score(p, step, mode, d > edge.width);
	p.travel += p.v * step;
	// Damped sprung body is separate from wheel contacts.
	p.rollRate +=
		step *
		(150 *
			(clamp(p.yaw * p.v * 0.002, -0.09, 0.09) -
				0.038 * wheelDamage.imbalance -
				p.roll) -
			22 * p.rollRate);
	p.pitchRate +=
		step *
		(135 * (clamp(acc * 0.0018, -0.06, 0.05) - p.pitch) - 21 * p.pitchRate);
	p.spring +=
		step *
		(185 *
			(Math.min(0.05, Math.abs(acc) * 0.0007 + p.hit * 0.09) - p.compression) -
			25 * p.spring);
	p.roll += step * p.rollRate;
	p.pitch += step * p.pitchRate;
	p.compression += step * p.spring;
}

export function dent(
	p: Driver,
	nx: number,
	nz: number,
	impact: number,
	damage: number,
	lever = 0,
) {
	const forward = nx * Math.sin(p.a) - nz * Math.cos(p.a),
		right = nx * Math.cos(p.a) + nz * Math.sin(p.a);
	strike(p, -forward, -right, lever, Math.max(0, impact - 4) * damage);
}
