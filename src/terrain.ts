import { cityArt, landmarks } from "./cityArt";
import { harborWater, landmarkSites } from "./cityLayout";
import { markings } from "./markings";
import { districtScenery, reservedLot } from "./districtScenery";
import * as T from "three";
import { edges, height, nearest, district } from "./roads";
import { flat } from "./car";
export const palette = [
	"#9c81ff",
	"#39f4ff",
	"#ff983e",
	"#40ffd4",
	"#ff3181",
	"#ef465e",
];
export function terrain(city: T.Group, towers: T.Material[]) {
	const art = cityArt(palette),
		scenery = districtScenery(),
		signs = art.ads.map((ad) => ad.mat);
	landmarks(city, palette);
	const water = new Path2D();
	for (const [u, v] of harborWater) water.lineTo(u, v);
	water.closePath();
	const wetness = { value: 0 };
	const active = new Map<number, T.Group>(),
		cube = new T.BoxGeometry(),
		steel = flat("#10142a"),
		lights = palette.map(flat);
	function build(i: number, j: number) {
		const x = i * 400,
			z = j * 400,
			d = district(x + 200, z + 200),
			tile = new T.Group();
		tile.position.set(x, 0, z);
		city.add(tile);
		const canvas = document.createElement("canvas");
		canvas.width = canvas.height = 1024;
		const c = canvas.getContext("2d")!;
		c.scale(2.56, 2.56);
		c.translate(-x, -z);
		c.fillStyle = [
			"#16142c",
			"#121733",
			"#261831",
			"#06415a",
			"#18122b",
			"#0c0a19",
		][d];
		c.fillRect(x, z, 400, 400);
		c.fillStyle = "#124054";
		c.fill(water);
		c.lineWidth = 3;
		c.strokeStyle = "#728586";
		c.stroke(water);
		c.lineJoin = "round";
		c.lineCap = "round";
		const nearby = edges.filter((e) =>
			e.path.some(
				([u, v]) => Math.abs(u - x - 200) < 235 && Math.abs(v - z - 200) < 235,
			),
		);
		// Stroke the union in layers so junctions have one continuous driving surface.
		for (let pass = 0; pass < 4; pass++)
			for (const e of nearby) {
				c.beginPath();
				for (const [u, v] of e.path) c.lineTo(u, v);
				c.strokeStyle = ["#151627", "#4a4a55", "#171a24", "#252833"][pass];
				c.lineWidth = 2 * e.width + [10, 9, 3, 2][pass];
				c.stroke();
			}
		tile.add(markings(x, z));
		let seed = 7919 + (i + 8) * 701 + (j + 8) * 31;
		const random = () => {
			seed = (seed * 16807) % 2147483647;
			return seed / 2147483647;
		};
		c.globalAlpha = 0.13;
		c.fillStyle = "#8292b1";
		for (let n = 0; n < 8000; n++)
			c.fillRect(x + random() * 400, z + random() * 400, random() * 2, 0.4);
		c.globalAlpha = 1;
		const tex = new T.CanvasTexture(canvas);
		tex.colorSpace = T.SRGBColorSpace;
		tex.anisotropy = 4;
		const geo = new T.PlaneGeometry(400, 400, 64, 64);
		geo.rotateX(-Math.PI / 2);
		geo.translate(200, 0, 200);
		const pos = geo.attributes.position;
		for (let k = 0; k < pos.count; k++)
			pos.setY(k, height(x + pos.getX(k), z + pos.getZ(k)));
		geo.computeVertexNormals();
		const ground = new T.Mesh(
			geo,
			new T.MeshStandardMaterial({
				map: tex,
				roughness: 0.88,
				envMapIntensity: 0.022,
			}),
		);
		// Break up the environment reflection with a tiled asphalt roughness mask.
		ground.material.onBeforeCompile = (shader) => {
			shader.uniforms.wetness = wetness;
			shader.fragmentShader =
				"uniform float wetness;\n" +
				shader.fragmentShader.replace(
					"#include <roughnessmap_fragment>",
					`#include <roughnessmap_fragment>
 vec2 roadUV=vMapUv*400.;
 float ripples=sin(roadUV.y*73.+sin(roadUV.x*31.))*0.07+sin(roadUV.x*7.+roadUV.y*15.)*0.04;
 float pool=smoothstep(-0.45,0.55,sin(roadUV.x*0.82)+sin(roadUV.y*0.56)+ripples*4.);
 roughnessFactor=mix(0.78,0.19+ripples,wetness*(0.63+pool*0.37));
 `,
				);
		};
		tile.userData.surface = ground.material;
		tile.add(ground);
		const vertices: number[] = [],
			uv: number[] = [];
		function decal(
			u: number,
			v: number,
			a: number,
			w: number,
			l: number,
			type: number,
		) {
			for (const [r, t] of [
				[0, 0],
				[0, 1],
				[1, 0],
				[1, 0],
				[0, 1],
				[1, 1],
			]) {
				const U = u + (r - 0.5) * w * Math.cos(a) - (t - 0.5) * l * Math.sin(a),
					V = v + (r - 0.5) * w * Math.sin(a) + (t - 0.5) * l * Math.cos(a);
				vertices.push(U - x, height(U, V) + 0.028, V - z);
				uv.push((type + r * (type === 2 ? 2 : 1)) / 4, 1 - t);
			}
		}

		const batches = new Map<T.Material, T.Matrix4[]>();
		function block(
			m: T.Material,
			u: number,
			v: number,
			y: number,
			w: number,
			h: number,
			l: number,
			a = 0,
		) {
			const mat = new T.Matrix4()
				.makeRotationY(-a)
				.scale(new T.Vector3(w, h, l))
				.setPosition(u - x, height(u, v) + y, v - z);
			if (!batches.has(m)) batches.set(m, []);
			batches.get(m)?.push(mat);
		}
		const light = lights[d];
		scenery(tile, x, z, random, block);
		for (let u = x + 25; u < x + 400; u += 50)
			for (let v = z + 25; v < z + 400; v += 50) {
				if (reservedLot(u, v)) continue;
				const gap = nearest(u, v).clearance;
				if (
					gap < 32 ||
					landmarkSites.some(
						(site) => Math.hypot(u - site.point[0], v - site.point[1]) < 63,
					)
				)
					continue;
				if (
					u < -500 &&
					v > 0 &&
					c.isPointInPath(water, (u - x) * 2.56, (v - z) * 2.56)
				)
					continue;
				const h = 12 + random() ** 2 * [44, 90, 25, 65, 185, 52][d];
				if (gap < 65 && random() < 0.18) {
					c.fillStyle = "#252939";
					c.fillRect(u - 20, v - 20, 40, 40);
					for (let m = -16; m <= 16; m += 4) {
						c.fillStyle = "#7c8491";
						c.fillRect(u + m, v - 18, 0.32, 11);
						if (random() < 0.58) {
							block(art.stone, u + m + 2, v - 12, 0.54, 2, 1, 4.4);
							block(steel, u + m + 2, v - 12, 1.22, 1.7, 0.6, 2.3);
						}
					}
					continue;
				}
				const width = [28, 30, 38, 31, 34, 36][d],
					H = d === 0 ? h * 0.54 + 7 : h;
				block(towers[d % 3], u, v, H / 2, width, H, width);
				block(steel, u, v, 1, width + 2, 11, width + 2);
				block(art.fronts[d], u, v, 2.75, width + 2.2, 4.8, width + 2.2);
				block(light, u, v, 5.3, width + 3, 0.24, width + 3);
				block(art.stone, u, v, H, width + 1, 1, width + 1);
				for (let n = 0; n < 3; n++)
					block(
						n === 0 ? steel : art.stone,
						u + n * 5 - 6,
						v - 4,
						H + 1.4,
						4,
						3,
						6,
					);
				if (d === 3 || d === 0) {
					for (let y = 8; y < H - 1; y += 5) {
						block(art.trim, u, v, y, width + 2, 0.5, width + 2);
						block(steel, u, v, y + 0.75, width + 1.95, 0.88, width + 1.95);
					}
				} else if (d === 1 || d === 4) {
					for (const s of [-1, 1]) {
						block(art.trim, u + (s * width) / 2, v, H / 2, 1.2, H, 1.3);
						block(
							light,
							u + (s * width) / 2,
							v + width / 2,
							H / 2,
							0.55,
							H,
							0.55,
						);
					}
					if (H > 45) {
						block(
							towers[(d + 1) % 3],
							u,
							v,
							H + 7,
							width * 0.63,
							16,
							width * 0.63,
						);
						block(light, u, v, H + 15, width * 0.64, 0.8, width * 0.64);
					}
				} else if (d === 5) {
					for (let y = 7; y < H; y += 10) {
						block(steel, u, v, y, width + 2, 3, width + 2);
						block(light, u, v, y + 1, width + 2.2, 0.29, width + 2.2);
					}
				}
				if (H > 20 && random() < 0.39) {
					block(signs[d], u, v, 12, width + 1.8, 7.5, width + 1.8);
					block(light, u, v, 16, width + 2, 0.24, width + 2);
				}
				if (gap < 90) {
					block(art.stone, u + width / 2 + 2, v, 1, 2, 2.2, 4);
					block(art.warm, u + width / 2 + 3.1, v, 1.2, 0.1, 0.18, 2.4);
				}
				if (d === 2) {
					block(steel, u, v, h, 5, 48, 5);
					block(light, u, v, h + 22, 6, 1, 6);
				}
			}
		for (const e of nearby)
			e.path.forEach(([u, v], k) => {
				if (u < x || u >= x + 400 || v < z || v >= z + 400 || !k) return;
				const a = Math.atan2(u - e.path[k - 1][0], e.path[k - 1][1] - v);
				// The two approaches to the sluice run through covered galleries.
				if (
					e.a === 29 &&
					(e.b === 53 || e.b === 54) &&
					k >= 5 &&
					k < e.path.length - 5
				) {
					const radius = e.width + 2.4;
					for (const side of [-1, 1]) {
						const sx = u + side * radius * Math.cos(a);
						const sz = v + side * radius * Math.sin(a);
						if (nearest(sx, sz).clearance < 0.8) continue;
						block(art.stone, sx, sz, 4, 1.2, 9, 7, a);
						block(
							lights[5],
							sx - side * 0.7 * Math.cos(a),
							sz - side * 0.7 * Math.sin(a),
							2.7,
							0.22,
							0.18,
							6.8,
							a,
						);
					}
					if (k % 7 !== 0) block(steel, u, v, 8.4, radius * 2 + 2, 1.1, 7.2, a);
					if (k % 5 === 0)
						block(art.warm, u, v, 7.77, radius * 1.6, 0.15, 0.55, a);
				}
				if (d === 1 && k % 15 === 0) block(light, u, v, 18, 48, 0.55, 0.7, a);
				if (d === 3 || d === 1)
					for (const side of [-1, 1]) {
						const U = u + side * Math.cos(a) * (e.width + 2),
							V = v + side * Math.sin(a) * (e.width + 2);
						if (nearest(U, V).clearance > 1.5)
							block(light, U, V, 0.7, 0.3, 0.25, 6.3, a);
					}
				if (k % 9 === 3)
					decal(u + Math.cos(a) * 2, v + Math.sin(a) * 2, a, 1.12, 1.12, 0);
				if (k % 4 === 1)
					decal(u - Math.cos(a) * 3, v - Math.sin(a) * 3, a, 5.8, 2.3, 2);
				if (k % 6 === 1)
					for (const sign of [-1, 1])
						decal(
							u + Math.cos(a) * (e.width - 0.55) * sign,
							v + Math.sin(a) * (e.width - 0.55) * sign,
							a,
							0.52,
							1.28,
							1,
						);
				if (k % 5) return;
				for (const side of [-1, 1]) {
					const U = u + side * Math.cos(a) * (e.width + 3),
						V = v + side * Math.sin(a) * (e.width + 3);
					if (nearest(U, V).clearance < 2) continue;
					block(steel, U, V, 4, 0.35, 9, 0.35);
					block(light, U, V, 6, 0.42, 4, 0.42);
					const C = Math.cos(a) * side,
						S = Math.sin(a) * side;
					block(art.trim, U - C * 1.4, V - S * 1.4, 8.32, 3.3, 0.18, 0.33, a);
					block(art.warm, U - C * 2.5, V - S * 2.5, 8.15, 1.4, 0.17, 0.56, a);
					if (k % 15 === 0) {
						block(art.stone, U + C, V + S, 0.83, 0.86, 1.72, 1.35, a);
						block(light, U + C * 0.53, V + S * 0.53, 1.1, 0.1, 0.12, 0.9, a);
					} else {
						const bx = U + Math.sin(a) * 3,
							bz = V - Math.cos(a) * 3;
						if (nearest(bx, bz).clearance > 1.4) {
							block(art.trim, bx, bz, 0.54, 0.9, 0.2, 3, a);
							block(
								steel,
								bx + C * 0.35,
								bz + S * 0.35,
								0.87,
								0.15,
								0.85,
								3,
								a,
							);
							block(steel, bx, bz, 0.23, 0.45, 0.46, 2, a);
						}
					}
					if (d === 2 || d === 5) {
						block(art.stone, U, V, 10, 0.24, 5, 0.24);
						block(steel, U, V, 12, 3, 0.22, 0.2, a);
					}
				}
			});
		if (vertices.length) {
			const geo = new T.BufferGeometry();
			geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
			geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
			tile.add(new T.Mesh(geo, art.wear));
		}
		for (const [material, list] of batches) {
			const mesh = new T.InstancedMesh(cube, material, list.length);
			list.forEach((m, k) => {
				mesh.setMatrixAt(k, m);
			});
			tile.add(mesh);
		}
		return tile;
	}
	return (x: number, z: number, quality: number, rain = false, now = 0) => {
		art.animate(now);
		wetness.value += (Number(rain) - wetness.value) * 0.035;
		for (const t of active.values())
			t.userData.surface.envMapIntensity = 0.026 + 0.53 * wetness.value;

		const pending: { u: number; v: number; id: number; distance: number }[] =
			[];
		const i = Math.floor(x / 400),
			j = Math.floor(z / 400),
			keep = new Set<number>();
		for (let u = i - 1; u <= i + 1; u++)
			for (let v = j - 1; v <= j + 1; v++) {
				if (
					quality === 0 &&
					Math.hypot(x - u * 400 - 200, z - v * 400 - 200) > 650
				)
					continue;
				const id = u * 100 + v;
				keep.add(id);
				if (!active.has(id))
					pending.push({
						u,
						v,
						id,
						distance: Math.hypot(x - u * 400 - 200, z - v * 400 - 200),
					});
			}
		// Load close tiles immediately, then budget one distant tile per frame.
		pending.sort((a, b) => a.distance - b.distance);
		for (const [index, item] of pending.entries())
			if (index === 0 || item.distance < 365)
				active.set(item.id, build(item.u, item.v));
		for (const [id, tile] of active)
			if (!keep.has(id)) {
				city.remove(tile);
				for (const obj of tile.children)
					if (obj instanceof T.InstancedMesh) obj.dispose();
					else if (obj instanceof T.Mesh) {
						obj.geometry.dispose();
						if (obj.material === art.wear) continue;
						obj.material.map?.dispose();
						obj.material.dispose();
					}
				active.delete(id);
			}
	};
}
