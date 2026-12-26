import * as T from "three";
import { edges, height, type Point } from "./roads";
// Vector paint follows the same centreline as contact and traffic. Split at
// junction setbacks and batch into one indexed-independent mesh per tile.
export function markings(x: number, z: number) {
	const positions: number[] = [],
		colors: number[] = [];
	const yellow = new T.Color("#ffbb42"),
		white = new T.Color("#dae2e7"),
		kerb = new T.Color("#9396a4");
	for (const e of edges) {
		const line = e.path;
		if (
			!line.some(
				([u, v]) => Math.abs(u - x - 200) < 224 && Math.abs(v - z - 200) < 224,
			)
		)
			continue;
		const end = line.length - 1;
		function sample(t: number, lateral: number): Point {
			const j = Math.min(end - 1, Math.floor(t)),
				a = line[j],
				b = line[j + 1],
				k = t - j;
			const prev = line[Math.max(0, j - 1)],
				next = line[Math.min(end, j + 2)];
			const dx = (b[0] - prev[0]) * (1 - k) + (next[0] - a[0]) * k,
				dz = (b[1] - prev[1]) * (1 - k) + (next[1] - a[1]) * k;
			const len = Math.hypot(dx, dz);
			return [
				a[0] + (b[0] - a[0]) * k - (dz / len) * lateral,
				a[1] + (b[1] - a[1]) * k + (dx / len) * lateral,
			];
		}
		function strip(
			t: number,
			to: number,
			l: number,
			r: number,
			color: T.Color,
		) {
			const a = sample(t, l),
				b = sample(t, r),
				c = sample(to, l),
				d = sample(to, r);
			for (const [u, v] of [a, b, c, c, b, d]) {
				positions.push(u - x, height(u, v) + 0.022, v - z);
				colors.push(color.r, color.g, color.b);
			}
		}
		for (let i = 3; i < end - 3; i++) {
			const [u, v] = line[i];
			if (u < x || u >= x + 400 || v < z || v >= z + 400) continue;
			for (const s of [-1, 1]) {
				const w = e.width;
				strip(i, i + 1, s * 0.1, s * 0.245, yellow);
				strip(i, i + 1, s * (w - 0.12), s * (w + 0.07), white);
				strip(i, i + 1, s * (w + 1.18), s * (w + 1.48), kerb);
				const lane = w > 10 ? w / 3 : w / 2;
				if (i % 2 === 0)
					strip(i, i + 0.62, s * (lane - 0.09), s * (lane + 0.09), white);
				if (w > 10 && i % 2 === 0)
					strip(
						i,
						i + 0.62,
						s * (lane * 2 - 0.09),
						s * (lane * 2 + 0.09),
						white,
					);
			}
			if (i === 3 || i === end - 4) {
				const s = i === 3 ? -1 : 1;
				strip(i + 0.42, i + 0.5, s * 0.32, s * (e.width - 0.2), white);
				if (e.width < 10 && e.width > 7) {
					const k = i === 3 ? i - 1 : i + 1;
					for (let j = -7; j <= 7; j++)
						strip(k + 0.17, k + 0.74, j - 0.26, j + 0.26, white);
				}
			}
		}
	}
	const geometry = new T.BufferGeometry();
	geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
	geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
	return new T.Mesh(
		geometry,
		new T.MeshBasicMaterial({
			vertexColors: true,
			side: T.DoubleSide,
			polygonOffset: true,
			polygonOffsetFactor: -1,
			polygonOffsetUnits: -1,
		}),
	);
}
