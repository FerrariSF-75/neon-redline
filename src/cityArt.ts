import * as T from "three";
import { height, nearest, nodes, route } from "./roads";
import { box, flat } from "./car";

function panel(w: number, h: number) {
	const canvas = document.createElement("canvas");
	canvas.width = w;
	canvas.height = h;
	const ctx = canvas.getContext("2d")!;
	const map = new T.CanvasTexture(canvas);
	map.colorSpace = T.SRGBColorSpace;
	map.anisotropy = 4;
	return { ctx, mat: new T.MeshBasicMaterial({ map }) };
}
export function cityArt(colors: string[]) {
	let seed = 4517;
	const rand = () => {
		seed = (seed * 16807) % 2147483647;
		return seed / 2147483647;
	};
	const fronts = colors.map((hue, d) => {
		const { ctx: c, mat } = panel(1024, 256);
		c.fillStyle = "#0d1022";
		c.fillRect(0, 0, 1024, 256);
		for (let i = 0; i < 16; i++) {
			const x = 64 * i + 4;
			const g = c.createLinearGradient(0, 87, 0, 228);
			g.addColorStop(0, i % 5 ? hue : "#ffdfad");
			g.addColorStop(1, "#15152b");
			c.fillStyle = g;
			c.fillRect(x, 87, 56, 143);
			c.fillStyle = "#131422";
			c.fillRect(x, 118, 56, 6);
			for (let j = 0; j < 8; j++)
				c.fillRect(x + rand() * 46, 198 - rand() * 33, 8, 57);
			c.fillStyle = "#fff6de";
			c.fillRect(x + 5, 93, 45, 3);
		}
		for (let i = 0; i < 4; i++) {
			c.fillStyle = i % 2 ? hue : "#191b36";
			c.fillRect(i * 256, 9, 252, 64);
			c.fillStyle = i % 2 ? "#09112d" : "#ffffff";
			c.font = "bold 34px sans-serif";
			c.fillText(
				["NOVA 24", "//  KIOSK", "VELO LAB", "STATION " + (d + 1)][i],
				i * 256 + 15,
				53,
				218,
			);
			c.fillStyle = "#171729";
			c.fillRect(i * 256, 75, 11, 181);
		}
		return mat;
	});
	const ads = colors.map(() => panel(512, 160));
	let last = -1;
	function animate(now: number) {
		const tick = Math.floor(now / 150);
		if (tick === last) return;
		last = tick;
		ads.forEach(({ ctx: c, mat }, d) => {
			c.fillStyle = "#090c20";
			c.fillRect(0, 0, 512, 160);
			c.fillStyle = colors[d];
			for (let j = -1; j < 9; j++)
				c.fillRect(j * 58 + ((tick * 6) % 58), 140, 38, 8);
			c.font = "bold italic 70px sans-serif";
			c.fillText(
				["ORBIT", "ALTITUDE", "IRON 08", "LAGOON", "VANTA", "DEEP 06"][d],
				17,
				95,
				405,
			);
			c.fillStyle = "#ffffff";
			c.font = "bold 21px monospace";
			c.fillText(
				[
					"VANTA  /  AFTER HOURS",
					"MIDNIGHT  /  SERIES",
					"LIVE  /  CITY SIGNAL",
				][Math.floor(tick / 24) % 3],
				21,
				125,
			);
			c.beginPath();
			c.arc(457, 71, 32, 0, Math.PI * 2);
			c.strokeStyle = colors[d];
			c.lineWidth = 8;
			c.stroke();
			c.fillRect(426, 54 + Math.sin(tick * 0.25) * 16, 62, 4);
			if (mat.map) mat.map.needsUpdate = true;
		});
	}
	animate(0);
	const stone = flat("#343951"),
		trim = flat("#616781"),
		warm = flat("#ffe5ac");
	const { ctx: c, mat: wear } = panel(1024, 256);
	wear.transparent = true;
	wear.depthWrite = false;
	wear.polygonOffset = true;
	wear.polygonOffsetUnits = -2;
	c.fillStyle = "#151824";
	c.beginPath();
	c.arc(128, 128, 112, 0, 7);
	c.fill();
	c.strokeStyle = "#656675";
	c.lineWidth = 6;
	for (const r of [85, 103]) {
		c.beginPath();
		c.arc(128, 128, r, 0, 7);
		c.stroke();
	}
	for (let i = -70; i <= 70; i += 14)
		c.fillRect(
			128 + i,
			128 - Math.sqrt(6400 - i * i),
			7,
			2 * Math.sqrt(6400 - i * i),
		);
	c.fillRect(263, 14, 242, 228);
	c.strokeRect(263, 14, 242, 228);
	c.fillStyle = "#626574";
	for (let i = 278; i < 498; i += 17) c.fillRect(i, 25, 6, 206);
	c.strokeStyle = "#090c16";
	c.lineWidth = 3;
	for (let j = 0; j < 9; j++) {
		c.beginPath();
		let u = 520 + rand() * 400,
			v = rand() * 200;
		c.moveTo(u, v);
		for (let i = 0; i < 12; i++) {
			u += rand() * 20;
			v += rand() * 34 - 15;
			c.lineTo(u, v);
		}
		c.stroke();
	}
	return { fronts, ads, animate, stone, trim, warm, wear };
}
export function landmarks(city: T.Group, colors: string[]) {
	const dark = flat("#20223c"),
		white = flat("#fff3d7");
	for (let i = 0; i < 6; i++) {
		const start = 5 * i + 4,
			[x, z] = route([start, start - 4])[26];
		const base = new T.Group(),
			accent = flat(colors[i]);
		city.add(base);
		const side = i % 2 ? 1 : -1;
		let u = x + side * 83,
			v = z;
		for (let k = 0; k < 9 && nearest(u, v).clearance < 34; k++) u += side * 14;
		base.position.set(u, height(u, v), v);
		function ring(y: number, r: number, t: number, tilt = 0) {
			const m = new T.Mesh(new T.TorusGeometry(r, t, 8, 72), accent);
			m.position.y = y;
			m.rotation.x = tilt;
			base.add(m);
			return m;
		}
		function column(
			x: number,
			y: number,
			z: number,
			w: number,
			h: number,
			m: T.Material = dark,
		) {
			return box(base, m, x, y, z, w, h, w);
		}
		if (i === 0) {
			column(0, 36, 0, 11, 86);
			const orb = new T.Mesh(new T.IcosahedronGeometry(24, 1), white);
			orb.position.y = 84;
			base.add(orb);
			ring(84, 37, 1.8, 1.12);
			ring(84, 33, 1.1, -0.9);
		} else if (i === 1) {
			for (const s of [-1, 1]) {
				column(s * 19, 75, 0, 19, 170);
				column(s * 19, 166, 0, 2, 47, accent);
				column(s * 19, 76, 10, 2, 154, white);
			}
			for (const y of [68, 125]) {
				box(base, dark, 0, y, 0, 47, 12, 14);
				box(base, accent, 0, y, 0, 47, 2, 15);
			}
		} else if (i === 2) {
			for (const x of [-18, 0, 18]) {
				const h = 85 + x;
				const stack = new T.Mesh(new T.CylinderGeometry(5, 8, h, 16), dark);
				stack.position.set(x, h / 2, 0);
				base.add(stack);
				for (let n = 0; n < 4; n++)
					ring(h - 4 - n * 7, 6, 1.25, Math.PI / 2).position.x = x;
			}
		} else if (i === 3) {
			ring(62, 52, 1.5);
			ring(62, 46, 0.6);
			for (let j = 0; j < 20; j++) {
				const a = (j * Math.PI) / 10;
				column(Math.sin(a) * 52, 62 + Math.cos(a) * 52, 0, 5, 4, white);
				box(base, accent, 0, 62, 0, 0.45, 96, 0.5).rotation.z = a;
			}
			for (const s of [-1, 1])
				column(s * 11, 29, 0, 4, 73).rotation.z = s * 0.34;
		} else if (i === 4) {
			column(0, 106, 0, 14, 222);
			for (let j = 0; j < 24; j++) {
				const w = 35 - j * 0.85;
				column(0, 26 + j * 7, 0, w, 6).rotation.y = j * 0.16;
				column(0, 29 + j * 7, 0, w + 1, 0.8, accent).rotation.y = j * 0.16;
			}
			ring(193, 20, 1.8, 1.4);
			column(0, 219, 0, 2, 52, white);
		} else {
			ring(61, 45, 5);
			ring(61, 32, 2);
			ring(61, 13, 1);
			for (let j = 0; j < 8; j++) {
				const a = (j * Math.PI) / 4;
				box(
					base,
					dark,
					Math.sin(a) * 25,
					61 + Math.cos(a) * 25,
					0,
					8,
					35,
					6,
				).rotation.z = -a;
			}
			column(0, 12, 0, 24, 35);
		}
	}
}
