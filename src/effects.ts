import * as T from "three";
import type { Driver } from "./drive";
import type { Race } from "./race";
import { height } from "./roads";
import { box, flat } from "./car";
export function effects(city: T.Group) {
	const rainGeo = new T.BufferGeometry(),
		lines = new Float32Array(420 * 6);
	rainGeo.setAttribute("position", new T.BufferAttribute(lines, 3));
	const rain = new T.LineSegments(
		rainGeo,
		new T.LineBasicMaterial({
			transparent: true,
			opacity: 0.24,
			color: "#97d9ff",
		}),
	);
	rain.frustumCulled = false;
	city.add(rain);
	// Airborne motes stay in world space as the player drives through them.
	const dust = new Float32Array(270 * 3);
	const motes = new T.BufferGeometry();
	motes.setAttribute("position", new T.BufferAttribute(dust, 3));
	const point = document.createElement("canvas");
	point.width = point.height = 32;
	const ctx = point.getContext("2d")!;
	const glow = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
	glow.addColorStop(0, "#fff");
	glow.addColorStop(1, "#ffffff00");
	ctx.fillStyle = glow;
	ctx.fillRect(0, 0, 32, 32);
	const mist = new T.Points(
		motes,
		new T.PointsMaterial({
			map: new T.CanvasTexture(point),
			color: 0xffe2c8,
			size: 0.047,
			transparent: true,
			opacity: 0.2,
			depthWrite: false,
			blending: T.AdditiveBlending,
		}),
	);
	mist.frustumCulled = false;
	city.add(mist);
	const drone = new T.Group();
	box(drone, flat("#0b1222"), 0, 0, 0, 3, 0.6, 1.2);
	box(drone, flat("#ff1547"), 0, 0, 0.62, 2, 0.22, 0.15);
	for (const s of [-1, 1]) {
		const ring = new T.Mesh(
			new T.TorusGeometry(0.81, 0.1, 6, 24),
			flat("#ff3367"),
		);
		ring.rotation.x = 1.57;
		ring.position.x = s * 1.9;
		drone.add(ring);
	}
	const pulse = new T.PointLight(0xff1244, 25, 14);
	drone.add(pulse);
	city.add(drone);
	return (
		p: Driver,
		r: Race | null,
		t: number,
		wet: boolean,
		reduced: boolean,
	) => {
		mist.visible = !reduced && !wet;
		if (mist.visible) {
			mist.position.y = height(p.x, p.z);
			const wrap = (u: number) => u - 48 * Math.floor(u / 48 + 0.5);
			for (let i = 0; i < dust.length; i += 3) {
				dust[i] = p.x + wrap(i * 19.61 + t * 0.00045 - p.x);
				dust[i + 2] = p.z + wrap(Math.sin(i) * 78 + t * 0.00018 - p.z);
				dust[i + 1] = 0.4 + ((i * 1.657 + t * 0.0004) % 7);
			}
			motes.attributes.position.needsUpdate = true;
		}
		rain.visible = wet && !reduced;
		if (rain.visible) {
			for (let i = 0; i < lines.length; i += 6) {
				lines[i] = p.x + Math.sin(i * 19) * 19;
				lines[i + 1] = height(p.x, p.z) + 18 - ((i * 3.73 + t * 0.019) % 18);
				lines[i + 2] = p.z + Math.cos(i * 73) * 18;
				lines[i + 3] = lines[i] + 0.06;
				lines[i + 4] = lines[i + 1] - 0.52;
				lines[i + 5] = lines[i + 2];
			}
			rainGeo.attributes.position.needsUpdate = true;
		}
		drone.visible = !!r?.hunt && r.heat >= 3 && !r.done;
		if (drone.visible) {
			const a = p.a + 0.6 * Math.sin(t * 0.0017);
			drone.position.set(
				p.x + Math.sin(a) * 13,
				height(p.x, p.z) + 5.3,
				p.z - Math.cos(a) * 13,
			);
			drone.rotation.y = -a;
			pulse.intensity = reduced ? 12 : 30 + 18 * Math.sin(t * 0.008);
		}
	};
}
