import * as T from "three";
import type { Driver } from "./drive";
import type { Race } from "./race";
import { height } from "./roads";
import { box, flat } from "./car";
export function effects(city: T.Group, body: T.Group) {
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
	const damage = new T.Group();
	body.add(damage);
	for (let i = 0; i < 6; i++)
		box(
			damage,
			flat("#81899d"),
			-0.7 + i * 0.038,
			0.51,
			2.332,
			0.012,
			0.14 + Math.random() * 0.18,
			0.012,
		).rotation.z = -0.6;
	const smoke = new T.InstancedMesh(
		new T.IcosahedronGeometry(0.24, 0),
		new T.MeshBasicMaterial({
			color: "#bdcde1",
			transparent: true,
			opacity: 0.15,
			depthWrite: false,
		}),
		32,
	);
	smoke.frustumCulled = false;
	city.add(smoke);
	const matrix = new T.Matrix4(),
		drone = new T.Group();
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
		damage.visible = p.hp < 70 && city.visible;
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
		smoke.visible = !reduced && (p.slide || p.hp < 36 || p.hit > 0);
		if (smoke.visible) {
			smoke.material.color.set(
				p.hit ? "#ff9821" : p.hp < 36 ? "#262230" : "#bcc8da",
			);
			for (let i = 0; i < 32; i++) {
				const f = (i / 32 + t * 0.0016) % 1,
					s = (i % 2 ? 1 : -1) * (1 + f),
					d = 1.7 + f * 5;
				const scale = p.hit ? 0.25 : 1 + f * 2;
				matrix
					.makeScale(scale, scale, scale)
					.setPosition(
						p.x + s * Math.cos(p.a) - d * Math.sin(p.a),
						height(p.x, p.z) + 0.35 + f * (p.hp < 36 ? 3 : 1),
						p.z + s * Math.sin(p.a) + d * Math.cos(p.a),
					);
				smoke.setMatrixAt(i, matrix);
			}
			smoke.instanceMatrix.needsUpdate = true;
		}
	};
}
