// Wheel order follows the two axles on each side of the car.
export const frontBumper = 1,
	rearBumper = 2,
	leftLamp = 4,
	rightLamp = 8;
export const struts = [16, 32, 64, 128] as const;
export const allParts = 255;

export interface BodyDamage {
	parts: number;
	frontDent: number;
	rearDent: number;
	leftDent: number;
	rightDent: number;
}

export function undamaged(): BodyDamage {
	return { parts: 0, frontDent: 0, rearDent: 0, leftDent: 0, rightDent: 0 };
}

// Contact direction points into the obstacle in the car's frame.
// The three contact circles also identify which axle a side impact reached.
export function strike(
	body: BodyDamage,
	ahead: number,
	lateral: number,
	lever: number,
	severity: number,
) {
	if (severity <= 0) return;
	const end = Math.abs(ahead) >= 0.58;
	const key = end
		? ahead > 0
			? "frontDent"
			: "rearDent"
		: lateral < 0
			? "leftDent"
			: "rightDent";
	body[key] = Math.min(0.63, body[key] + severity * 0.016);
	if (end && body[key] >= 0.36)
		body.parts |= ahead > 0 ? frontBumper : rearBumper;
	if (ahead > 0.35 && severity >= 13) {
		if (lateral < -0.16 || (Math.abs(lateral) <= 0.16 && severity >= 29))
			body.parts |= leftLamp;
		if (lateral > 0.16 || (Math.abs(lateral) <= 0.16 && severity >= 29))
			body.parts |= rightLamp;
	}
	const wheelEnd = lever + ahead;
	if (Math.abs(lateral) >= 0.34 && Math.abs(wheelEnd) >= 0.56 && severity >= 20)
		body.parts |= struts[(lateral > 0 ? 2 : 0) + (wheelEnd < 0 ? 1 : 0)];
}

export function suspension(parts: number) {
	const left = +!!(parts & struts[0]) + +!!(parts & struts[1]);
	const right = +!!(parts & struts[2]) + +!!(parts & struts[3]);
	const front = +!!(parts & struts[0]) + +!!(parts & struts[2]);
	return { count: left + right, imbalance: right - left, front };
}
