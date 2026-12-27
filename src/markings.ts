import * as T from "three";
import { lip, outer, rise } from "./curbs";
import { edges, height, nearest, type Point } from "./roads";
// Vector paint follows the same centreline as contact and traffic. Split at
// junction setbacks and batch into one indexed-independent mesh per tile.
export function markings(x: number, z: number) {
	const positions: number[] = [],
		colors: number[] = [];
	const yellow = new T.Color("#ffbb42"),
		white = new T.Color("#dae2e7"),
		face = new T.Color("#777785"),
		bevel = new T.Color("#e4e0d9"),
		cap = new T.Color("#bab9c3"),
		joint = new T.Color("#303241"),
		slab = [0x515263, 0x56576a, 0x505363, 0x585869].map((n) => new T.Color(n));
	// Clip each cross section against adjoining streets. Where sidewalks
	// meet, divide the overlap along their equidistant line.
	type Vertex = { u: number; v: number; y: number; gap: number };
	function quad(a: Vertex, b: Vertex, c: Vertex, d: Vertex, color: T.Color) {
		const polygon: Vertex[] = [];
		let prior = d;
		for (const current of [a, b, c, d]) {
			if (current.gap >= 0 !== prior.gap >= 0) {
				const t = prior.gap / (prior.gap - current.gap);
				polygon.push({
					u: prior.u + (current.u - prior.u) * t,
					v: prior.v + (current.v - prior.v) * t,
					y: prior.y + (current.y - prior.y) * t,
					gap: 0,
				});
			}
			if (current.gap >= 0) polygon.push(current);
			prior = current;
		}
		for (let j = 2; j < polygon.length; j++)
			for (const p of [polygon[0], polygon[j - 1], polygon[j]]) {
				positions.push(p.u - x, p.y, p.v - z);
				colors.push(color.r, color.g, color.b);
			}
	}
	const profile = [
		[lip, -0.04],
		[lip, rise - 0.048],
		[lip + 0.052, rise],
		[lip + 0.39, rise],
		[lip + 0.43, rise - 0.018],
		[outer - 0.08, rise - 0.018],
		[outer, rise - 0.08],
		[outer, -0.04],
	];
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
		for (const sign of [-1, 1]) {
			function section(t: number) {
				return profile.map(([offset, dy]) => {
					const [u, v] = sample(t, sign * (e.width + offset));
					const gap = Math.min(30, nearest(u, v, line).clearance - offset);
					return { u, v, y: height(u, v) + dy, gap };
				});
			}
			let prev: Vertex[] | undefined;
			for (let i = 0; i < end; i++) {
				const [u, v] = line[i];
				if (u < x || u >= x + 400 || v < z || v >= z + 400) {
					prev = undefined;
					continue;
				}
				prev ??= section(i);
				for (const h of [0, 0.5]) {
					const last = section(i + h + 0.5);
					const start = prev;
					const seam = last.map((p, n) => ({
						u: p.u + (start[n].u - p.u) * 0.018,
						v: p.v + (start[n].v - p.v) * 0.018,
						y: p.y + (start[n].y - p.y) * 0.018,
						gap: p.gap + (start[n].gap - p.gap) * 0.018,
					}));
					const colors = [
						face,
						bevel,
						cap,
						joint,
						slab[(i * 3 + h * 2) % 4],
						face,
						joint,
					];
					for (let j = 0; j < colors.length; j++) {
						quad(prev[j], prev[j + 1], seam[j + 1], seam[j], colors[j]);
						quad(seam[j], seam[j + 1], last[j + 1], last[j], joint);
					}
					prev = last;
				}
			}
		}
		for (let i = 3; i < end - 3; i++) {
			const [u, v] = line[i];
			if (u < x || u >= x + 400 || v < z || v >= z + 400) continue;
			for (const s of [-1, 1]) {
				const w = e.width;
				strip(i, i + 1, s * 0.1, s * 0.245, yellow);
				strip(i, i + 1, s * (w - 0.12), s * (w + 0.07), white);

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
