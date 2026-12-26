import * as T from "three";
import { height } from "./roads";
import type { Driver } from "./drive";
export function trails(group: T.Group) {
	const canvas = document.createElement("canvas");
	canvas.width = canvas.height = 96;
	const c = canvas.getContext("2d")!;
	const gradient = c.createRadialGradient(48, 48, 0, 48, 48, 48);
	gradient.addColorStop(0, "#fff");
	gradient.addColorStop(0.45, "#ffffff77");
	gradient.addColorStop(1, "#ffffff00");
	c.fillStyle = gradient;
	c.fillRect(0, 0, 96, 96);
	const tex = new T.CanvasTexture(canvas);
	const particles = Array.from({ length: 44 }, () => {
		const puff = new T.Sprite(
			new T.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }),
		);
		puff.visible = false;
		group.add(puff);
		return { puff, age: 2, strength: 0, spark: false, dx: 0, dz: 0 };
	});
	const marks = new T.InstancedMesh(
		new T.PlaneGeometry(1, 1),
		new T.MeshBasicMaterial({
			color: "#0a0810",
			transparent: true,
			opacity: 0.66,
			depthWrite: false,
			polygonOffset: true,
			polygonOffsetFactor: -2,
			side: T.DoubleSide,
		}),
		1800,
	);
	marks.frustumCulled = false;
	marks.count = 0;
	group.add(marks);
	const last = [new T.Vector3(), new T.Vector3()],
		obj = new T.Object3D();
	let writing = false,
		index = 0,
		particle = 0,
		elapsed = 0;
	function clear() {
		writing = false;
		index = marks.count = 0;
		for (const part of particles) {
			part.age = 2;
			part.puff.visible = false;
		}
	}
	function tick(p: Driver, dt: number, flat: boolean) {
		elapsed += dt;
		const intensity = Math.min(1, Math.abs(p.angle) / 36);
		const emit = p.slide || p.hp < 36 || p.hit > 0;
		for (const part of particles) {
			if (part.age > 1) continue;
			const { puff, spark } = part;
			part.age += dt * (spark ? 2.8 : 1.1);
			const t = part.age;
			puff.visible = t < 1;
			puff.position.y += dt * (spark ? 4 - 8 * t : 0.92);
			puff.position.x += dt * part.dx;
			puff.position.z += dt * part.dz;
			puff.scale.setScalar(spark ? 0.25 : 0.55 + t * 2.8);
			puff.material.opacity = (1 - t) * part.strength;
		}
		const release = elapsed > 0.042;
		if (release) elapsed = 0;
		for (let i = 0; i < 2; i++) {
			const s = i ? 1 : -1,
				x = p.x + s * Math.cos(p.a) - 1.46 * Math.sin(p.a),
				z = p.z + s * Math.sin(p.a) + 1.46 * Math.cos(p.a);
			const y = flat ? 0 : height(x, z);
			if (emit && release) {
				const part = particles[particle++ % particles.length];
				part.puff.position.set(x, y + 0.16, z);
				part.age = 0;
				part.spark = p.hit > 0;
				part.dx = (Math.random() - 0.5) * 1.8;
				part.dz = (Math.random() - 0.5) * 1.8;
				part.puff.material.color.set(
					part.spark ? "#ff923c" : p.hp < 36 ? "#262635" : "#d4def5",
				);
				part.strength = part.spark ? 1 : p.slide ? 0.65 * intensity : 0.44;
			}
			const a = last[i],
				b = new T.Vector3(x, y + 0.019, z),
				length = a.distanceTo(b);
			if (p.slide && writing && length < 4) {
				if (length < 0.32) continue;
				obj.position.lerpVectors(a, b, 0.5);
				obj.rotation.set(
					-Math.PI / 2 + Math.asin((b.y - a.y) / length),
					Math.atan2(b.x - a.x, b.z - a.z),
					0,
					"YXZ",
				);
				obj.scale.set(0.24, length + 0.045, 1);
				obj.updateMatrix();
				marks.setMatrixAt(index++ % marks.instanceMatrix.count, obj.matrix);
				marks.count = Math.min(index, marks.instanceMatrix.count);
				marks.instanceMatrix.needsUpdate = true;
			}
			a.copy(b);
		}
		writing = p.slide;
	}
	return { tick, clear };
}
