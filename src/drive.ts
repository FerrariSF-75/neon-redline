export const step = 1 / 120;
export function spawn(x = 0, z = 80) {
	return {
		x,
		z,
		a: 0,
		v: 0,
		side: 0,
		steer: 0,
		n: 100,
		hp: 100,
		boost: false,
		slide: false,
	};
}
export type Driver = ReturnType<typeof spawn>;
export const offset = (x: number) => x - Math.round(x / 120) * 120;
export function drive(
	p: Driver,
	k: Record<string, boolean>,
	power = 0,
	grip = 1,
) {
	const v = Math.abs(p.v);
	p.boost = k.ShiftLeft && p.n > 0 && p.v > 5;
	p.n = Math.min(100, Math.max(0, p.n + step * (p.boost ? -29 : 8)));
	p.slide = k.Space && v > 7;
	const force = k.KeyW
		? p.v < 0
			? 32
			: 16 + power
		: k.KeyS
			? p.v > 0
				? -31
				: -8
			: 0;
	p.v +=
		step *
		(force +
			(p.boost ? 21 : 0) -
			p.v * v * 0.0045 -
			Math.sign(p.v) * Math.min(v * 10, p.slide ? 8 : 2));
	p.v = Math.max(-13, p.v);
	p.steer += (+!!k.KeyD - +!!k.KeyA - p.steer) * step * 10;
	const turn =
		((p.steer * Math.min(1, v / 6) * Math.sign(p.v) * 2.25) / (1 + v * 0.019)) *
		(p.slide ? 1.58 : 1) *
		grip;
	p.a += turn * step;
	p.side += (-turn * p.v * 0.7 - p.side * (p.slide ? 3 : 12)) * step;
	const x = p.x,
		z = p.z;
	p.x += step * (Math.sin(p.a) * p.v + Math.cos(p.a) * p.side);
	p.z += step * (-Math.cos(p.a) * p.v + Math.sin(p.a) * p.side);
	if (
		Math.max(Math.abs(p.x), Math.abs(p.z)) > 495 ||
		Math.min(Math.abs(offset(p.x)), Math.abs(offset(p.z))) > 15
	) {
		p.x = x;
		p.z = z;
		p.hp = Math.max(0, p.hp - v * 0.25);
		p.v *= -0.22;
		p.side = 0;
	}
}
