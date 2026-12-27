import * as T from "three";
import type { Driver } from "./drive";
import { height } from "./roads";

export function debris(scene: T.Group) {
	type Fragment = {
		group: T.Group;
		velocity: T.Vector3;
		tumble: T.Vector3;
		age: number;
		radius: number;
	};
	const loose: Fragment[] = [],
		center = new T.Vector3();
	function discard(fragment: Fragment) {
		fragment.group.removeFromParent();
		fragment.group.traverse((o) => {
			if (o instanceof T.Mesh) o.geometry.dispose();
		});
	}
	function clear() {
		for (const f of loose) discard(f);
		loose.length = 0;
	}
	function shed(panel: T.Group, p: Driver) {
		if (loose.length === 18) discard(loose.shift()!);
		panel.updateWorldMatrix(true, true);
		const bounds = new T.Box3().setFromObject(panel, true);
		bounds.getCenter(center);
		const group = new T.Group();
		group.position.copy(center);
		for (const source of panel.children) {
			if (!(source instanceof T.Mesh)) continue;
			const mesh = new T.Mesh(source.geometry.clone(), source.material);
			mesh.geometry.applyMatrix4(source.matrixWorld);
			mesh.geometry.translate(-center.x, -center.y, -center.z);
			group.add(mesh);
		}
		scene.add(group);
		const a = p.a - p.slip,
			rx = center.x - p.x,
			rz = center.z - p.z;
		const velocity = new T.Vector3(
			0.5 * (p.v * Math.sin(a) + p.side * Math.cos(a)) + rx * 2.6,
			1.5,
			0.5 * (-p.v * Math.cos(a) + p.side * Math.sin(a)) + rz * 2.6,
		);
		loose.push({
			group,
			velocity,
			tumble: new T.Vector3(2.8, rx * 2, rz),
			age: 0,
			radius: Math.max(0.045, (bounds.max.y - bounds.min.y) * 0.42),
		});
	}
	function tick(dt: number) {
		for (let i = loose.length - 1; i >= 0; i--) {
			const f = loose[i],
				pos = f.group.position;
			f.age += dt;
			if (f.age > 7) {
				discard(f);
				loose.splice(i, 1);
				continue;
			}
			f.velocity.y -= 12 * dt;
			pos.addScaledVector(f.velocity, dt);
			const floor = height(pos.x, pos.z) + f.radius;
			if (pos.y <= floor) {
				pos.y = floor;
				f.velocity.y = Math.abs(f.velocity.y) > 0.8 ? -0.21 * f.velocity.y : 0;
				const friction = Math.exp(-3.6 * dt);
				f.velocity.x *= friction;
				f.velocity.z *= friction;
				f.tumble.multiplyScalar(friction);
			}
			f.group.rotation.x += dt * f.tumble.x;
			f.group.rotation.y += dt * f.tumble.y;
			f.group.rotation.z += dt * f.tumble.z;
		}
	}
	return { shed, tick, clear };
}
