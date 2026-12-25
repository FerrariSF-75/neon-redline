import * as T from "three";
export const flat = (color: string) => new T.MeshBasicMaterial({ color });
export function box(
	g: T.Object3D,
	m: T.Material,
	x: number,
	y: number,
	z: number,
	w: number,
	h: number,
	d: number,
) {
	const o = new T.Mesh(new T.BoxGeometry(w, h, d), m);
	o.position.set(x, y, z);
	g.add(o);
	return o;
}
export function car() {
	const g = new T.Group(),
		paint = new T.MeshStandardMaterial({
			color: "#00bbc9",
			metalness: 0.64,
			roughness: 0.21,
			side: T.DoubleSide,
		}),
		glass = new T.MeshStandardMaterial({
			color: 0x080b18,
			metalness: 0.8,
			roughness: 0.18,
			side: T.DoubleSide,
		}),
		rubber = new T.MeshStandardMaterial({ color: 0x080810, roughness: 0.8 }),
		rim = new T.MeshStandardMaterial({ color: 0x798098, metalness: 0.8 }),
		red = flat("#ff1246"),
		white = flat("#dfffff"),
		dark = flat("#050612");
	function shell(m: T.Material, rows: number[][]) {
		const pos: number[] = [],
			idx: number[] = [];
		for (const [z, w, b, t, k] of rows) {
			const n = pos.length / 3;
			for (const [x, y] of [
				[-w * 0.94, b],
				[-w, b + 0.08],
				[-w, t - 0.07],
				[-w * k, t],
				[0, t + 0.025],
				[w * k, t],
				[w, t - 0.07],
				[w, b + 0.08],
				[w * 0.94, b],
			])
				pos.push(x, y, z);
			if (n)
				for (let j = n; j < n + 8; j++)
					idx.push(j - 9, j, j + 1, j - 9, j + 1, j - 8);
		}
		for (const n of [0, pos.length / 3 - 9])
			for (let j = 1; j < 8; j++) idx.push(n, n + j, n + j + 1);
		const geom = new T.BufferGeometry();
		geom.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
		geom.setIndex(idx);
		geom.computeVertexNormals();
		g.add(new T.Mesh(geom, m));
	}
	shell(paint, [
		[-2.34, 0.89, 0.17, 0.52, 0.83],
		[-2, 1, 0.15, 0.73, 0.81],
		[-1.45, 1.04, 0.19, 0.86, 0.72],
		[0, 0.98, 0.18, 0.81, 0.84],
		[1.39, 1.09, 0.18, 0.96, 0.79],
		[2.14, 1.04, 0.19, 0.91, 0.87],
		[2.29, 0.96, 0.26, 0.84, 0.87],
	]);
	shell(glass, [
		[-1.32, 0.85, 0.68, 0.82, 0.86],
		[-0.38, 0.83, 0.74, 1.34, 0.79],
		[0.49, 0.86, 0.76, 1.36, 0.78],
		[1.68, 0.91, 0.79, 0.92, 0.9],
	]);
	box(g, paint, 0, 1.377, 0.07, 1.35, 0.048, 0.91);
	box(g, dark, 0, 0.656, 2.286, 1.94, 0.31, 0.046);
	box(g, red, 0, 0.716, 2.314, 1.88, 0.035, 0.02);
	box(g, dark, 0, 0.245, 2.23, 1.92, 0.18, 0.22);
	box(g, dark, 0, 0.17, -2.23, 1.98, 0.08, 0.3);
	box(g, dark, 0, 0.347, -2.34, 1.48, 0.19, 0.03);
	const wheels: T.Group[] = [];
	for (const s of [-1, 1]) {
		box(g, paint, s * 0.79, 1.12, 1.02, 0.115, 0.076, 1.41).rotation.x = 0.374;
		box(g, glass, s * 0.824, 1, 0.25, 0.042, 0.52, 0.08).rotation.z = s * 0.27;
		box(g, paint, s * 1.044, 0.98, -0.75, 0.27, 0.1, 0.19);
		box(g, dark, s * 1, 0.19, 0, 0.13, 0.13, 2.23);
		box(g, dark, s * 0.55, 1.01, 2, 0.065, 0.22, 0.11);
		box(g, white, s * 0.68, 0.54, -2.336, 0.44, 0.057, 0.06);
		for (let i = 0; i < 3; i++)
			box(
				g,
				red,
				s * (0.54 + i * 0.144),
				0.648,
				2.32,
				0.105,
				0.113,
				0.018,
			).rotation.z = -0.37;
		for (const z of [-1.46, 1.46]) {
			const hub = new T.Group();
			g.add(hub);
			hub.position.set(s * 1.013, 0.399, z);
			const wheel = new T.Group();
			hub.add(wheel);
			wheels.push(wheel);
			function disc(r: number, d: number, x: number, m: T.Material) {
				const a = new T.Mesh(new T.CylinderGeometry(r, r, d, 40), m);
				a.rotation.z = Math.PI / 2;
				a.position.x = s * x;
				wheel.add(a);
			}
			disc(0.4, 0.208, 0, rubber);
			disc(0.312, 0.016, 0.105, rim);
			disc(0.292, 0.019, 0.106, dark);
			disc(0.067, 0.04, 0.124, rim);
			for (let i = 0; i < 7; i++) {
				const a = (i * Math.PI * 2) / 7;
				box(
					wheel,
					rim,
					s * 0.125,
					0.163 * Math.cos(a),
					0.163 * Math.sin(a),
					0.032,
					0.26,
					0.035,
				).rotation.x = a + 0.21;
			}
		}
		for (const [r, z, m] of [
			[0.102, 2.345, rim],
			[0.078, 2.35, dark],
		] as const) {
			const pipe = new T.Mesh(new T.CylinderGeometry(r, r, 0.08, 24), m);
			pipe.rotation.x = Math.PI / 2;
			pipe.position.set(s * 0.74, 0.299, z);
			g.add(pipe);
		}
	}
	const wing = box(g, glass, 0, 1.136, 2, 2.22, 0.065, 0.267);
	const c = document.createElement("canvas");
	c.width = 256;
	c.height = 70;
	const ctx = c.getContext("2d")!;
	ctx.fillStyle = "#141222";
	ctx.fillRect(0, 0, 256, 70);
	ctx.fillStyle = "white";
	ctx.font = "bold 47px monospace";
	ctx.fillText("REDLINE", 28, 50);
	box(
		g,
		new T.MeshBasicMaterial({ map: new T.CanvasTexture(c) }),
		0,
		0.453,
		2.32,
		0.49,
		0.132,
		0.016,
	);
	const glow = new T.PointLight(0xff0033, 3, 2);
	glow.position.set(0, 0.52, 2.58);
	g.add(glow);
	const light = new T.PointLight(0x67efff, 25, 12);
	light.position.set(0, 1, -3);
	g.add(light);
	const body = new T.Group();
	for (const child of [...g.children])
		if (!wheels.some((w) => w.parent === child)) body.add(child);
	g.add(body);
	return { g, body, paint, wheels, wing, glow, light };
}
