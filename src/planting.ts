import * as T from "three";
import { district, type edges, height, nearest } from "./roads";
import type { occlusion } from "./roadLighting";

// One independent seed per roadside bed. Streaming in a different order
// must never shuffle the existing buildings or move a tree.
function seedAt(x: number, z: number) {
	let s =
		(Math.imul(Math.round(x * 100), 73856093) ^
			Math.imul(Math.round(z * 100), 19349663)) >>>
		0;
	return () => {
		s = (Math.imul(1664525, s) + 1013904223) >>> 0;
		return s / 4294967296;
	};
}

// Paint small sprays into the shared canopy texture so the close-up
// flower detail doesn't add any geometry or draw calls.
function clusters() {
	const canvas = document.createElement("canvas");
	canvas.width = canvas.height = 256;
	const c = canvas.getContext("2d");
	if (!c) throw Error("Missing canvas context");
	const random = seedAt(1, 2);
	c.fillStyle = "#d8d3db";
	c.fillRect(0, 0, 256, 256);
	for (let i = 0; i < 540; i++) {
		const x = random() * 256,
			y = random() * 256,
			r = 1.2 + random() * 4.1;
		c.fillStyle = ["#92759152", "#fff8f7ab", "#fffdfec4", "#caadc559"][i % 4];
		for (let j = 0; j < 5; j++) {
			const t = (j * 2 * Math.PI) / 5;
			c.beginPath();
			c.ellipse(
				x + r * Math.cos(t),
				y + r * Math.sin(t),
				r * 0.95,
				r * 0.63,
				t,
				0,
				Math.PI * 2,
			);
			c.fill();
		}
	}
	const texture = new T.CanvasTexture(canvas);
	texture.wrapS = texture.wrapT = T.RepeatWrapping;
	return texture;
}

export function planting() {
	const up = new T.Vector3(0, 1, 0);
	const wood = new T.CylinderGeometry(0.63, 1, 1, 6);
	const leaves = new T.DodecahedronGeometry(1);
	const bark = new T.MeshLambertMaterial({ color: 0x593947 });
	const foliage = new T.MeshLambertMaterial({
		map: clusters(),
		flatShading: true,
	});
	const time = { value: 0 };
	const petal = new T.OctahedronGeometry(0.085);
	const pink = new T.MeshBasicMaterial({ color: 0xffbedb });
	pink.onBeforeCompile = (shader) => {
		shader.uniforms.breeze = time;
		shader.vertexShader =
			"uniform float breeze;\n" +
			shader.vertexShader.replace(
				"#include <begin_vertex>",
				`
    vec3 seed=instanceMatrix[3].xyz;
    float phase=dot(seed,vec3(.87,1.,2.37))+breeze;
    float fall=fract(phase*.16);
    vec3 transformed=position*vec3(1.,.24+.58*abs(sin(phase*4.)),.72);
    transformed+=vec3(2.8*fall+sin(phase*2.),-4.8*fall,.85*cos(phase*1.8));
   `,
			);
	};
	// A soft arc of branches supports several overlapping tiers of flowers.
	function batch(tile: T.Group, ao: ReturnType<typeof occlusion>) {
		const limbs: T.Matrix4[] = [],
			crowns: T.Matrix4[] = [],
			colors: T.Color[] = [],
			petals: T.Matrix4[] = [];
		const dummy = new T.Object3D();
		function branch(start: T.Vector3, end: T.Vector3, radius: number) {
			const delta = end.clone().sub(start);
			dummy.position.lerpVectors(start, end, 0.5);
			dummy.scale.set(radius, delta.length() + 0.12, radius);
			dummy.quaternion.setFromUnitVectors(up, delta.normalize());
			dummy.updateMatrix();
			limbs.push(dummy.matrix.clone());
		}
		function add(
			u: number,
			v: number,
			a: number,
			e: (typeof edges)[number],
			k: number,
		) {
			if (
				k % 5 !== 2 ||
				k < 5 ||
				k >= e.path.length - 5 ||
				(e.a === 29 && (e.b === 53 || e.b === 54))
			)
				return;
			const random = seedAt(u, v),
				d = district(u, v);
			const avenue = d === 3 || d === 4;
			for (const side of [-1, 1]) {
				if (random() > [0.72, 0.58, 0.22, 0.87, 0.97, 0.38][d]) continue;
				const offset = side * (e.width + 5.8 + random() * 1.7);
				const x = u + Math.cos(a) * offset,
					z = v + Math.sin(a) * offset;
				if (nearest(x, z).clearance < 5.1) continue;
				const base = new T.Vector3(
					x - tile.position.x,
					height(x, z),
					z - tile.position.z,
				);
				const scale = 0.8 + random() * 0.38;
				function clump(
					p: T.Vector3,
					size: number,
					color: number,
					shade: number,
				) {
					dummy.position.copy(p);
					dummy.rotation.set(
						random() * 0.35,
						random() * 6,
						random() * 0.4 - 0.2,
					);
					dummy.scale.set(
						size,
						size * (0.48 + random() * 0.22),
						size * (0.71 + random() * 0.28),
					);
					dummy.updateMatrix();
					crowns.push(dummy.matrix.clone());
					colors.push(new T.Color(color).multiplyScalar(shade));
				}
				// Shrub beds follow the curb and stay below the driver's sightline.
				for (let j = -2; j <= 2; j++) {
					const t = j * 1.24;
					clump(
						base
							.clone()
							.add(new T.Vector3(t * Math.sin(a), 0.38, -t * Math.cos(a))),
						1 + random() * 0.55,
						j % 2 ? 0x24816a : 0x4ca57c,
						0.65 + random() * 0.45,
					);
				}
				if (random() > (avenue ? 0.94 : 0.78)) continue;
				const blossom = random() < (d === 4 ? 0.88 : d === 3 ? 0.67 : 0.16);
				const palette = blossom
					? [0xd44c86, 0xff91b8, 0xffd5df]
					: [0x105854, 0x24866a, 0x71c888];
				const at = (x: number, y: number, z: number) =>
					new T.Vector3(x, y, z).multiplyScalar(scale).add(base);
				const fork = at(random() - 0.5, 2.55, random() - 0.5);
				branch(at(0, -0.32, 0), fork, 0.37 * scale);
				ao.cast(x, z, 4.5, 4.5, 6);
				const yaw = random() * 6.28;
				for (let n = 0; n < 6; n++) {
					const angle = yaw + n * 2.4;
					const radius = n === 5 ? 0.55 : 2 + random() * 1.15;
					const dx = Math.cos(angle) * radius,
						dz = Math.sin(angle) * radius;
					const y = n === 5 ? 7.25 : 4.45 + n * 0.39 + random() * 0.58;
					const elbow = at(dx * 0.69, y * 0.68, dz * 0.69),
						tip = at(dx, y, dz);
					branch(fork, elbow, 0.21 * scale);
					branch(elbow, tip, 0.14 * scale);
					clump(tip, 2.25 * scale, palette[0], 0.72 + random() * 0.4);
					clump(
						at(dx, y + 0.73, dz),
						2.42 * scale,
						palette[1],
						0.83 + random() * 0.38,
					);
					for (let j = 0; j < 3; j++) {
						const t = angle + j * 2.1;
						clump(
							at(
								dx + Math.cos(t) * 1.55,
								y + 0.69 + random(),
								dz + Math.sin(t) * 1.55,
							),
							(0.85 + random() * 0.64) * scale,
							palette[j === 1 ? 2 : 1],
							0.78 + random() * 0.44,
						);
					}
					if (blossom)
						for (let j = 0; j < 5; j++) {
							petals.push(
								new T.Matrix4().makeTranslation(
									tip.x + random() * 4 - 2,
									base.y + 5 + random() * 1.4,
									tip.z + random() * 4 - 2,
								),
							);
						}
				}
			}
		}
		function flush() {
			for (const [geometry, material, instances] of [
				[wood, bark, limbs],
				[leaves, foliage, crowns],
				[petal, pink, petals],
			] as const) {
				if (!instances.length) continue;
				const mesh = new T.InstancedMesh(geometry, material, instances.length);
				instances.forEach((matrix, i) => {
					mesh.setMatrixAt(i, matrix);
					if (instances === crowns) mesh.setColorAt(i, colors[i]);
				});
				if (instances === petals) {
					mesh.layers.set(1);
					mesh.computeBoundingSphere();
					if (mesh.boundingSphere) mesh.boundingSphere.radius += 7;
				} else {
					mesh.receiveShadow = mesh.castShadow = true;
				}
				tile.add(mesh);
			}
		}
		return { add, flush };
	}
	return {
		batch,
		animate(now: number) {
			time.value = now * 0.001;
		},
	};
}
