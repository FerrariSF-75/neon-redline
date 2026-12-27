import * as T from "three";
import { height, nearest } from "./roads";

// Keep the ridge wooded except around the observatory and its hillside town.
function woodland(x: number, z: number) {
	return (
		x < -670 && z < -120 && Math.hypot((x + 1290) / 235, (z + 980) / 185) > 1
	);
}
const cranes = [
	[-1490, 674],
	[-1497, 865],
	[-1420, 1115],
];
function freightYard(x: number, z: number) {
	return x > -1490 && x < -1225 && z > 560 && z < 1180;
}
function tankFarm(x: number, z: number) {
	return x > 1460 && x < 1690 && z > -1370 && z < -640;
}
export function reservedLot(x: number, z: number) {
	return (
		woodland(x, z) ||
		freightYard(x, z) ||
		tankFarm(x, z) ||
		cranes.some(([cx, cz]) => Math.abs(x - cx) < 55 && Math.abs(z - cz) < 44)
	);
}
type Block = (
	material: T.Material,
	x: number,
	z: number,
	y: number,
	w: number,
	h: number,
	l: number,
	angle?: number,
) => void;

export function districtScenery() {
	const cone = new T.ConeGeometry(1, 1, 7),
		drum = new T.CylinderGeometry(1, 1, 1, 16);
	const material = (color: number) => new T.MeshLambertMaterial({ color });
	const pine = material(0x31584e),
		bark = material(0x44393e);
	// Thin foliage transmits warm light through its edges. Approximate diffusion
	// with a broad back-light lobe, attenuated along the longer paths.
	pine.onBeforeCompile = (shader) => {
		const direct = T.ShaderChunk.lights_lambert_pars_fragment.replace(
			"float dotNL =",
			`
			float backlight = max(0., -dot(geometryNormal,directLight.direction));
			float thickness = .35 + .65 * abs(dot(geometryNormal,geometryViewDir));
			vec3 transmission = exp(-thickness*vec3(3.1,1.1,2.3));
			float scatter = pow(max(0., dot(geometryViewDir, -directLight.direction)), 3.);
			reflectedLight.directDiffuse += directLight.color * transmission * backlight * (.07+.32*scatter);
			float dotNL =`,
		);
		shader.fragmentShader = shader.fragmentShader.replace(
			"#include <lights_lambert_pars_fragment>",
			direct,
		);
	};
	const cargo = [0x925447, 0x44717a, 0x525270, 0xa97b50].map(material);
	const gantry = material(0xda8353),
		dark = material(0x353341);
	const metal = material(0xad9e96),
		stripe = material(0xbf6f4d);
	const workLight = new T.MeshBasicMaterial({ color: 0xffdd90 });
	return (
		tile: T.Group,
		x: number,
		z: number,
		random: () => number,
		block: Block,
	) => {
		const trees: T.Matrix4[] = [],
			tanks: T.Matrix4[] = [],
			bands: T.Matrix4[] = [];
		function instance(
			list: T.Matrix4[],
			u: number,
			v: number,
			y: number,
			w: number,
			h: number,
			l: number,
			angle = 0,
		) {
			list.push(
				new T.Matrix4()
					.makeRotationY(angle)
					.scale(new T.Vector3(w, h, l))
					.setPosition(u - x, height(u, v) + y, v - z),
			);
		}
		for (let i = 0; x < -670 && z < -120 && i < 100; i++) {
			const u = x + random() * 400,
				v = z + random() * 400;
			if (!woodland(u, v) || nearest(u, v).clearance < 7) continue;
			const h = 8 + random() * 15,
				r = 2.2 + h * 0.14,
				twist = random() * Math.PI;
			block(bark, u, v, h * 0.18, 0.65, h * 0.36, 0.65);
			instance(trees, u, v, h * 0.47, r, h * 0.57, r, twist);
			instance(
				trees,
				u,
				v,
				h * 0.72,
				r * 0.78,
				h * 0.58,
				r * 0.78,
				twist + 0.44,
			);
		}
		for (let u = x + 25; u < x + 400; u += 50)
			for (let v = z + 25; v < z + 400; v += 50) {
				if (freightYard(u, v) && nearest(u, v).clearance > 20) {
					for (let row = 0; row < 3; row++)
						for (let level = 0; level < 2 + (row % 2); level++) {
							const cx = u + row * 4.1 - 4,
								cy = 1.48 + level * 2.92;
							block(
								cargo[Math.floor(random() * cargo.length)],
								cx,
								v,
								cy,
								3.45,
								2.88,
								14.4,
							);
							for (const side of [-1, 1])
								block(metal, cx + side * 1.66, v, cy + 1.37, 0.11, 0.14, 14.45);
						}
				}
				if (tankFarm(u, v) && nearest(u, v).clearance > 24) {
					const h = 16 + random() * 8;
					instance(tanks, u, v, h * 0.5, 12, h, 12);
					for (const y of [2, h - 3, h])
						instance(bands, u, v, y, 12.15, 0.6, 12.15);
					block(dark, u, v, h + 1.6, 2.3, 3.2, 2.3);
					block(workLight, u, v, h + 3.3, 1.1, 0.3, 1.1);
				}
			}
		for (const [u, v] of cranes) {
			if (u < x || u >= x + 400 || v < z || v >= z + 400) continue;
			const ground = height(u, v);
			for (const dx of [-7, 7])
				for (const dz of [-11, 11]) {
					const lift = ground - height(u + dx, v + dz);
					block(gantry, u + dx, v + dz, (30 + lift) / 2, 1.8, 30 + lift, 1.8);
				}
			block(dark, u, v, 30, 18, 3.2, 26);
			for (const dz of [-3.6, 3.6]) {
				block(gantry, u - 17, v + dz, 36, 66, 1.1, 1.0);
				block(gantry, u - 17, v + dz, 40, 66, 1.1, 1.0);
				for (let dx = -47; dx <= 15; dx += 6)
					block(gantry, u + dx, v + dz, 38, 0.64, 4, 0.68);
			}
			block(dark, u + 10, v, 34, 8.6, 7.5, 8.8);
			block(workLight, u + 5.55, v, 35, 0.2, 1.25, 6.6);
			for (const dz of [-2.2, 2.2])
				block(dark, u - 40, v + dz, 25, 0.2, 21, 0.2);
			block(gantry, u - 40, v, 14, 3.4, 1.1, 7);
		}
		for (const [list, geo, mat] of [
			[trees, cone, pine],
			[tanks, drum, metal],
			[bands, drum, stripe],
		] as const) {
			if (!list.length) continue;
			const mesh = new T.InstancedMesh(geo, mat, list.length);
			mesh.castShadow = mesh.receiveShadow = true;
			list.forEach((matrix, i) => {
				mesh.setMatrixAt(i, matrix);
			});
			tile.add(mesh);
		}
	};
}
