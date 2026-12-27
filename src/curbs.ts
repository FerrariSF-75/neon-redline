import { nearest } from "./roads";

// All offsets are metres beyond the painted lane edge.
export const lip = 1.18,
	outer = 4.52,
	rise = 0.17;
export function roadEnvelope(x: number, z: number) {
	const surface = nearest(x, z);
	surface.width += outer;
	return surface;
}
export function curbLift(clearance: number) {
	const ramp = Math.min(1, Math.max(0, (clearance - lip + 0.19) / 0.44));
	return rise * ramp * ramp * (3 - 2 * ramp);
}
export function wheelHeights(x: number, z: number, a: number) {
	const s = Math.sin(a),
		c = Math.cos(a);
	function wheel(side: number, f: number) {
		return curbLift(
			nearest(x + side * c + f * s, z + side * s - f * c).clearance,
		);
	}
	return [
		wheel(-0.87, 1.46),
		wheel(-0.93, -1.46),
		wheel(0.87, 1.46),
		wheel(0.93, -1.46),
	];
}
export function curbState() {
	return { distance: 0, clear: 0, charged: false, penalty: 0, notice: 0 };
}
export function checkCurb(
	state: ReturnType<typeof curbState>,
	clearance: number,
	speed: number,
	dt: number,
) {
	state.notice = Math.max(0, state.notice - dt);
	// A single outside tire may skim the lip for a few metres at an apex.
	// Once the center passes it, at least half the car is on the pavement.
	if (clearance < lip - 0.9) {
		state.clear = clearance < lip - 1.1 ? state.clear + dt : 0;
		if (state.clear >= 0.25) {
			state.charged = false;
			state.distance = 0;
		}
		return 0;
	}
	state.clear = 0;
	state.distance += Math.abs(speed) * dt;
	if (state.charged || (clearance < lip && state.distance < 9)) return 0;
	state.charged = true;
	state.notice = 2;
	state.penalty += 5;
	return 5;
}
