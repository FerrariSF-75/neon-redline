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
	const signs = palette.map((color, i) => {
		const canvas = document.createElement("canvas");
		canvas.width = 512;
		canvas.height = 128;
		const ctx = canvas.getContext("2d");
		if (ctx) {
			ctx.fillStyle = "#0a0920";
			ctx.fillRect(0, 0, 512, 128);
			ctx.fillStyle = color;
			ctx.font = "italic 900 76px sans-serif";
			ctx.fillText(
				["ARC", "APEX   //", "FORGE", "MARINA", "VANTA", "SUB   09"][i],
				24,
				86,
			);
			ctx.fillRect(0, 110, 512, 6);
		}
		const map = new T.CanvasTexture(canvas);
		map.colorSpace = T.SRGBColorSpace;
		return new T.MeshBasicMaterial({ map });
	});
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
		c.lineJoin = "round";
		c.lineCap = "round";
		const nearby = edges.filter((e) =>
			e.path.some(
				([u, v]) => Math.abs(u - x - 200) < 235 && Math.abs(v - z - 200) < 235,
			),
		);
		// Stroke the union in layers so junctions have one continuous driving surface.
		for (let pass = 0; pass < 5; pass++)
			for (const e of nearby) {
				c.beginPath();
				for (const [u, v] of e.path) c.lineTo(u, v);
				c.strokeStyle = [
					"#090b19",
					palette[d],
					"#50506a",
					"#292b41",
					"#c2c2d5",
				][pass];
				c.lineWidth = pass === 4 ? 0.44 : 2 * e.width + [8, 4, 2, -1][pass];
				if (pass === 4) c.setLineDash([5, 8]);
				c.stroke();
			}
		let seed = 7919 + (i + 8) * 701 + (j + 8) * 31;
		const random = () => {
			seed = (seed * 16807) % 2147483647;
			return seed / 2147483647;
		};
		c.globalAlpha = 0.13;
		c.fillStyle = "#8292b1";
		for (let n = 0; n < 8000; n++)
			c.fillRect(x + random() * 400, z + random() * 400, random() * 2, 0.4);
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
				roughness: 0.6,
				envMapIntensity: 0.08,
			}),
		);
		tile.add(ground);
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
		for (let u = x + 25; u < x + 400; u += 50)
			for (let v = z + 25; v < z + 400; v += 50) {
				const gap = nearest(u, v).clearance;
				if (gap < 32 || (d === 3 && u < -1300)) continue;
				const h = 12 + random() ** 2 * [44, 90, 25, 65, 185, 52][d];
				if (d === 0) {
					block(steel, u, v, 13, 3, 32, 3);
					block(light, u, v, 26, 19, 0.8, 1);
					continue;
				}
				block(towers[d % 3], u, v, h / 2, 35, h, 35);
				block(steel, u, v, 1, 37, 11, 37);
				block(light, u, v, 5, 37.2, 0.44, 37.2);
				block(light, u + 17.5, v + 17.5, h / 2, 0.6, h, 0.6);
				if (h > 28 && random() < 0.38) {
					block(signs[d], u, v, 13, 35.5, 8, 35.5);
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
				if (d === 5 && v > 890 && u > 1380)
					block(k % 5 ? steel : light, u, v, 10, 48, k % 5 ? 1 : 1.25, 7, a);
				if (d === 1 && k % 15 === 0) block(light, u, v, 18, 48, 0.55, 0.7, a);
				if (d === 3 || d === 1)
					for (const side of [-1, 1]) {
						const U = u + side * Math.cos(a) * (e.width + 2),
							V = v + side * Math.sin(a) * (e.width + 2);
						if (nearest(U, V).clearance > 1.5)
							block(light, U, V, 0.7, 0.3, 0.25, 6.3, a);
					}
				if (k % 5) return;
				for (const side of [-1, 1]) {
					const U = u + side * Math.cos(a) * (e.width + 3),
						V = v + side * Math.sin(a) * (e.width + 3);
					if (nearest(U, V).clearance < 2) continue;
					block(steel, U, V, 4, 0.35, 9, 0.35);
					block(light, U, V, 6, 0.42, 4, 0.42);
					if (d === 1 || d === 3) block(light, U, V, 10, 2, 21, 1, a);
				}
			});
		for (const [material, list] of batches) {
			const mesh = new T.InstancedMesh(cube, material, list.length);
			list.forEach((m, k) => {
				mesh.setMatrixAt(k, m);
			});
			tile.add(mesh);
		}
		return tile;
	}
	return (x: number, z: number, quality: number) => {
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
						obj.material.map.dispose();
						obj.material.dispose();
					}
				active.delete(id);
			}
	};
}
