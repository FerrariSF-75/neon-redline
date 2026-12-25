export const step = 1 / 120;
export const clamp = (x: number, min: number, max: number) =>
	Math.min(max, Math.max(min, x));
export function spawn(x = 0, z = 80) {
	return {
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
) {
	const mass = [1, 0.89, 1.23, 1.17, 0.95, 1.06][id],
		rear = [0.32, 0.68, 0.89, 0.4, 0.72, 0.5][id],
		v = Math.abs(p.v);
	const gas = +!!k.KeyW,
		reverse = +!!k.KeyS;
	p.boost = !!k.ShiftLeft && p.n > (p.boost ? 0 : 4) && p.v > 5;
	p.n = clamp(p.n + step * (p.boost ? -26 : limited ? 0 : 7), 0, 100);
	p.slide = !!k.Space && v > 8;
	p.gas = follow(p.gas, gas, gas ? 7 : 17);
	p.brake = follow(p.brake, reverse, 11);
	const surface = road(p.x, p.z);
	const traction =
		grip *
		(wet ? 0.87 : 1) *
		(Math.hypot(p.x - surface.x, p.z - surface.z) > surface.width - 2
			? 0.76
			: 1);
	const thrust =
		(20 + power) *
		(1 - 0.38 * clamp(v / 65, 0, 1)) *
		(0.65 + 0.35 * Math.min(1, p.hp / 45));
	const acc =
		(p.gas * (p.v < 0 ? 30 : thrust) -
			p.brake * (p.v > 0.1 ? 32 * traction : 9) +
			(p.boost ? 24 : 0) -
			0.0038 * p.v * v) /
		mass;
	p.v = clamp(p.v + step * acc, -14, 91);
	p.v =
		Math.sign(p.v) *
		Math.max(
			0,
			Math.abs(p.v) -
				step * (1.6 + (p.slide ? 9 : 0) + Math.abs(p.side) * 0.21),
		);
	const steer = Number(k.axis || 0) || +!!k.KeyD - +!!k.KeyA;
	p.steer = follow(p.steer, steer, steer ? 10 : 15);
	const yaw =
		p.steer *
		Math.sign(p.v) *
		Math.min(v / 7, 1) *
		Math.min(2.18, 44 / (v + 4)) *
		traction *
		(p.slide ? 1.58 : 1);
	p.yaw = follow(p.yaw, yaw, (assist && !steer ? 16 : 9) / mass);
	p.a += step * p.yaw;
	p.side +=
		step *
		(-p.v * p.yaw -
			(p.slide ? 4 - rear * 1.6 : (assist ? 14 : 10) - rear * p.gas * 2) *
				traction *
				p.side);
	const sin = Math.sin(p.a),
		cos = Math.cos(p.a);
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
		vx -= nx * impact * 1.12;
		vz -= nz * impact * 1.12;
		p.v = vx * sin - vz * cos;
		p.side = vx * cos + vz * sin;
		if (impact > 4 && !p.hit) {
			p.hit = 0.35;
			p.hp = Math.max(0, p.hp - (impact - 4) * damage * 0.64);
		}
	}
	p.travel += p.v * step;
	// Damped sprung body is separate from wheel contacts.
	p.rollRate +=
		step *
		(150 * (clamp(p.yaw * p.v * 0.002, -0.09, 0.09) - p.roll) -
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
