import { frontBumper, rearBumper, leftLamp, rightLamp, struts } from "./damage";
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
export function car(id = 0) {
	const [
		nose,
		roof,
		front,
		back,
		tail,
		waist,
		deck,
		roofWidth,
		wingHeight,
		spokes,
	] = [
		[0.52, 1.36, -0.38, 0.49, 1.68, 0.81, 0.96, 0.68, 1.136, 7],
		[0.49, 1.25, -0.54, 0.18, 1.97, 0.72, 0.9, 0.61, 1.38, 5],
		[0.72, 1.41, -0.12, 0.71, 1.48, 0.93, 1.04, 0.74, 1.06, 5],
		[0.66, 1.53, -0.66, 0.94, 1.88, 0.91, 0.98, 0.76, 0, 12],
		[0.38, 1.14, -0.84, 0.04, 1.44, 0.68, 1.02, 0.59, 0, 6],
		[0.44, 1.19, -0.97, 0.32, 2.06, 0.71, 0.86, 0.57, 1.02, 10],
	][id];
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
	const radius = [0.356, 0.342, 0.38, 0.365, 0.337, 0.346][id];
	const arch = radius + 0.06,
		axle = 1.46;
	const attachments = new Map<number, T.Group>();
	function attachment(bit: number) {
		const group = new T.Group();
		attachments.set(bit, group);
		g.add(group);
		return group;
	}
	const frontCover = attachment(frontBumper),
		rearCover = attachment(rearBumper);
	function shell(m: T.Material, rows: number[][], arches = false) {
		const pos: number[] = [],
			idx: number[] = [];
		const stations = new Set(rows.map((r) => r[0]));
		if (arches) {
			for (const center of [-axle, axle]) {
				for (let i = 0; i <= 16; i++)
					stations.add(center - arch * Math.cos((i * Math.PI) / 16));
				stations.add(center - arch - 0.025);
				stations.add(center + arch + 0.025);
			}
		}
		for (const z of [...stations].sort((a, b) => a - b)) {
			let j = 1;
			while (j < rows.length - 1 && rows[j][0] < z) j++;
			const r = rows[j - 1],
				t = rows[j];
			const u = (z - r[0]) / (t[0] - r[0]);
			const [w, b, top, k] = r.slice(1).map((v, i) => v + (t[i + 1] - v) * u);
			const d = Math.abs(Math.abs(z) - axle);
			const cut = arches && d <= arch + 1e-6;
			const lip = cut
				? radius + Math.sqrt(Math.max(0, arch * arch - d * d))
				: b;
			const flare = arches ? Math.max(0, 1 - Math.max(0, d - arch) / 0.22) : 0;
			const width = w + Math.max(0, 1.125 - w) * flare;
			const crown = Math.max(top, lip + (arches ? 0.078 : 0));
			const n = pos.length / 3;
			for (const [x, y] of [
				[-width * (cut ? 0.62 : 0.94), lip],
				[-width, lip + 0.012],
				[-width, crown - 0.05],
				[-w * k, crown],
				[0, top + 0.025],
				[w * k, crown],
				[width, crown - 0.05],
				[width, lip + 0.012],
				[width * (cut ? 0.62 : 0.94), lip],
			])
				pos.push(x, y, z);
			if (n)
				for (let i = n; i < n + 8; i++)
					idx.push(i - 9, i, i + 1, i - 9, i + 1, i - 8);
		}
		for (const n of [0, pos.length / 3 - 9])
			for (let j = 1; j < 8; j++) idx.push(n, n + j, n + j + 1);
		const geom = new T.BufferGeometry();
		geom.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
		geom.setIndex(idx);
		geom.computeVertexNormals();
		g.add(new T.Mesh(geom, m));
	}
	shell(
		paint,
		[
			[-2.34, 0.89, nose - 0.075, nose, 0.83],
			[-2.04, 1, nose - 0.095, nose + 0.17, 0.81],
			[-1.92, 1.02, 0.18, nose + 0.2, 0.8],
			[-1.45, 1.04, 0.19, waist + 0.05, 0.72],
			[0, 0.98, 0.18, waist, 0.84],
			[1.39, 1.09, 0.18, deck, 0.79],
			[1.94, 1.055, 0.19, deck - 0.02, 0.85],
			[2.07, 1.04, 0.54, deck - 0.04, 0.87],
			[2.29, 0.96, 0.54, 0.84, 0.87],
		],
		true,
	);
	// Recessed impact beams and wheel wells remain visible after a cover releases.
	box(g, rubber, 0, 0.35, -2.06, 1.77, 0.115, 0.15);
	box(g, rubber, 0, 0.375, 2.085, 1.79, 0.115, 0.13);
	for (const s of [-1, 1])
		for (const z of [-axle, axle])
			box(
				g,
				rubber,
				s * 0.655,
				radius + 0.06,
				z,
				0.06,
				radius * 1.53,
				2 * arch,
			);
	shell(glass, [
		[front - 0.95, 0.85, waist - 0.12, waist + 0.035, 0.85],
		[front, 0.84, waist - 0.06, roof - 0.025, roofWidth / 0.84],
		[back, 0.86, waist - 0.04, roof, roofWidth / 0.86],
		[tail, 0.91, waist - 0.02, deck - 0.045, 0.92],
	]);
	box(
		g,
		id >= 4 ? glass : paint,
		0,
		roof + 0.014,
		(front + back) / 2,
		roofWidth * 2,
		0.051,
		back - front + 0.04,
	);
	if (id === 2 || id === 1)
		for (const side of [-1, 1])
			box(
				g,
				dark,
				side * 0.14,
				roof + 0.043,
				(front + back) / 2,
				0.19,
				0.008,
				back - front,
			);
	if (id === 4)
		for (let j = 0; j < 6; j++)
			box(g, glass, 0, 1.03 - j * 0.013, 1.43 + j * 0.12, 1.12, 0.04, 0.068);
	if (id === 5) box(g, glass, 0, 1.02, 1.48, 0.06, 0.31, 1.2).rotation.x = 0.25;
	box(g, dark, 0, 0.656, 2.286, 1.94, 0.31, 0.046);
	if (id === 0 || id === 5)
		box(
			g,
			id === 5 ? flat("#84faff") : red,
			0,
			0.716,
			2.314,
			1.88,
			0.035,
			0.02,
		);
	box(rearCover, paint, 0, 0.41, 2.17, 1.96, 0.28, 0.28);
	box(rearCover, dark, 0, 0.245, 2.23, 1.92, 0.12, 0.22);
	box(frontCover, paint, 0, (nose + 0.1) / 2, -2.16, 1.94, nose - 0.215, 0.34);
	box(frontCover, dark, 0, 0.17, -2.23, 1.98, 0.08, 0.3);
	box(frontCover, dark, 0, nose * 0.61, -2.34, 1.48, nose * 0.22, 0.03);
	const wheels: T.Group[] = [];
	for (const s of [-1, 1]) {
		const dz = tail - back,
			dy = roof - deck + 0.045;
		box(
			g,
			paint,
			s * (roofWidth + 0.84) * 0.5,
			(roof + deck - 0.045) / 2,
			(back + tail) / 2,
			id === 2 ? 0.24 : 0.114,
			0.08,
			Math.hypot(dy, dz),
		).rotation.x = Math.atan2(dy, dz);
		if (id < 4)
			box(
				g,
				glass,
				s * 0.824,
				(roof + waist) / 2,
				(front + back) / 2,
				0.045,
				roof - waist,
				0.084,
			).rotation.z = s * 0.18;
		box(g, paint, s * 1.044, waist + 0.12, -0.75, 0.27, 0.1, 0.19);
		box(g, dark, s, 0.19, 0, 0.13, 0.13, 1.99);
		if (wingHeight)
			box(
				g,
				dark,
				s * 0.55,
				(deck + wingHeight) / 2,
				2,
				0.065,
				Math.max(0.1, wingHeight - deck + 0.18),
				0.11,
			);
		const lamp = attachment(s < 0 ? leftLamp : rightLamp);
		box(g, dark, s * 0.64, nose - 0.035, -2.342, 0.47, 0.091, 0.02);
		box(lamp, rim, s * 0.64, nose - 0.035, -2.353, 0.46, 0.081, 0.04);
		box(
			lamp,
			white,
			s * 0.64,
			nose - 0.035,
			-2.373,
			0.41,
			0.043,
			0.025,
		).rotation.z = id >= 4 ? s * 0.26 : 0;
		if (id === 0 || id === 2)
			for (let i = 0; i < 3; i++)
				box(
					g,
					red,
					s * (0.54 + i * 0.144),
					0.648,
					2.32,
					id === 2 ? 0.066 : 0.105,
					id === 2 ? 0.24 : 0.113,
					0.018,
				).rotation.z = id === 2 ? 0 : -0.37;
		if (id === 1)
			for (const u of [0.49, 0.765]) {
				const lens = new T.Mesh(new T.TorusGeometry(0.091, 0.028, 8, 24), red);
				lens.position.set(s * u, 0.655, 2.33);
				g.add(lens);
			}
		if (id === 3) {
			box(g, red, s * 0.69, 0.69, 2.32, 0.48, 0.09, 0.02);
			box(g, red, s * 0.89, 0.605, 2.32, 0.082, 0.17, 0.02);
			box(g, rim, s * 0.45, 0.53, 2.312, 0.86, 0.024, 0.022);
		}
		if (id === 4 || id === 5) {
			box(g, red, s * 0.67, 0.67, 2.33, 0.54, 0.055, 0.024).rotation.z =
				s * (id === 4 ? 0.32 : -0.24);
			box(g, red, s * 0.76, 0.56, 2.33, 0.29, 0.04, 0.024).rotation.z =
				-s * 0.31;
			box(g, glass, s * 0.96, 0.46, 0.32, 0.12, 0.4, 1.12).rotation.x = -0.2;
			for (let j = 1; j <= 4; j++)
				box(rearCover, dark, s * j * 0.19, 0.224, 2.31, 0.048, 0.26, 0.33);
		}
		for (const z of [-1.46, 1.46]) {
			const hub = new T.Group();
			g.add(hub);
			hub.position.set(s * (z < 0 ? 0.866 : 0.928), radius, z);
			const wheel = new T.Group();
			hub.add(wheel);
			wheels.push(wheel);
			function disc(r: number, d: number, x: number, m: T.Material) {
				const a = new T.Mesh(new T.CylinderGeometry(r, r, d, 40), m);
				a.rotation.z = Math.PI / 2;
				a.position.x = s * x;
				wheel.add(a);
			}
			wheel.scale.set(1, radius / 0.4, radius / 0.4);
			disc(0.4, 0.208, 0, rubber);
			disc(0.312, 0.016, 0.105, rim);
			disc(0.292, 0.019, 0.106, dark);
			disc(0.067, 0.04, 0.124, rim);
			for (let i = 0; i < spokes; i++) {
				const a = (i * Math.PI * 2) / spokes;
				box(
					wheel,
					rim,
					s * 0.125,
					0.163 * Math.cos(a),
					0.163 * Math.sin(a),
					0.032,
					0.26,
					id === 2 ? 0.089 : 0.035,
				).rotation.x = a + 0.21;
			}
		}
		if (id !== 5)
			for (const [r, z, m] of [
				[0.102, 2.345, rim],
				[0.078, 2.35, dark],
			] as const) {
				const pipe = new T.Mesh(new T.CylinderGeometry(r, r, 0.08, 24), m);
				pipe.rotation.x = Math.PI / 2;
				pipe.position.set(s * (id === 4 ? 0.16 : 0.74), 0.299, z);
				g.add(pipe);
			}
	}
	const wing = box(
		g,
		id === 2 ? paint : glass,
		0,
		wingHeight,
		2,
		id === 2 ? 1.91 : 2.22,
		0.065,
		id === 1 ? 0.36 : 0.267,
	);
	wing.visible = wingHeight > 0;
	if (id === 1)
		for (const s of [-1, 1])
			box(g, glass, s * 1.095, 1.38, 2, 0.04, 0.21, 0.48);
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
		rearCover,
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
	const light = new T.Group(),
		beams: T.SpotLight[] = [],
		headlightPower = 310;
	for (const s of [-1, 1]) {
		const beam = new T.SpotLight(
			0xe0f3ff,
			headlightPower,
			49,
			0.215,
			0.92,
			0.48,
		);
		beam.position.set(0.68 * s, 0.59, -2.36);
		beam.target.position.set(s * 1.26, -0.18, -19);
		light.add(beam, beam.target);
		beams.push(beam);
	}
	const body = new T.Group();
	for (const child of [...g.children])
		if (!wheels.some((w) => w.parent === child)) body.add(child);
	g.add(body, light);
	g.traverse((part) => {
		if (
			part instanceof T.Mesh &&
			part.material instanceof T.MeshStandardMaterial
		) {
			part.castShadow = true;
			part.receiveShadow = true;
		}
	});
	// Keep a rest mesh for every body panel. Apply dents in chassis space
	// only when the accumulated impact changes, leaving axles independent.
	const meshes: T.Object3D[] = [];
	body.traverse((o) => meshes.push(o));
	const panels = meshes
		.filter((o): o is T.Mesh => o instanceof T.Mesh)
		.map((o) => {
			o.updateMatrix();
			const attr = o.geometry.getAttribute("position");
			return {
				o,
				attr,
				original: attr.clone(),
				inverse: o.matrix.clone().invert(),
			};
		});
	let previous = "0,0,0,0";
	function deform(front: number, rear: number, left: number, right: number) {
		const key = [front, rear, left, right].join();
		if (key === previous) return;
		previous = key;
		const vertex = new T.Vector3();
		for (const { o, attr, original, inverse } of panels) {
			for (let i = 0; i < attr.count; i++) {
				vertex.fromBufferAttribute(original, i).applyMatrix4(o.matrix);
				const end = Math.max(0, Math.abs(vertex.z) - 1.36);
				const dent = end * (vertex.z < 0 ? front : rear);
				vertex.z -= Math.sign(vertex.z) * dent;
				vertex.y += dent * (vertex.y > 0.5 ? 0.22 : -0.09);
				vertex.x -=
					Math.sign(vertex.x) *
					Math.max(0, Math.abs(vertex.x) - 0.65) *
					(vertex.x < 0 ? left : right);
				vertex.applyMatrix4(inverse);
				attr.setXYZ(i, vertex.x, vertex.y, vertex.z);
			}
			attr.needsUpdate = true;
			o.geometry.computeVertexNormals();
		}
	}
	function fit(parts: number, steer = 0, travel = 0, lifts?: number[]) {
		for (const [bit, panel] of attachments) panel.visible = !(parts & bit);
		// Three.js specializes lit shaders for the number of visible lights.
		// Keep both slots present on impact so damage is only a uniform change.
		beams[0].intensity = parts & leftLamp ? 0 : headlightPower;
		beams[1].intensity = parts & rightLamp ? 0 : headlightPower;
		wheels.forEach((wheel, i) => {
			const hub = wheel.parent!;
			hub.position.y = radius + (lifts?.[i] ?? 0);
			const side = i < 2 ? -1 : 1;
			const broken = !!(parts & struts[i]);
			const frontWheel = i % 2 === 0;
			hub.position.x =
				side * ((frontWheel ? 0.866 : 0.928) - (broken ? 0.05 : 0));
			hub.rotation.set(
				0,
				(frontWheel ? T.MathUtils.clamp(steer, -0.4, 0.4) : 0) +
					(broken ? side * 0.07 : 0),
				broken ? side * 0.22 : 0,
				"YXZ",
			);
			wheel.rotation.x = -travel / radius;
		});
	}
	return {
		g,
		body,
		paint,
		wheels,
		wing,
		glow,
		light,
		deform,
		fit,
		attachments,
	};
}
